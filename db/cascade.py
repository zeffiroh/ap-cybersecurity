#!/usr/bin/env python3
USAGE = """The database cascade: several free databases, one leader, the rest ready copies (P38).

    python db/cascade.py status          every database: up or down, leader or copy, how far behind
    python db/cascade.py setup           schema on every database, copies made, the first in the list becomes leader
    python db/cascade.py tick            what the ledger robot runs every 5 minutes: copy changes, switch if the leader is down
    python db/cascade.py check           check each Supabase database answers browsers from the site's address
    python db/cascade.py secret | gh secret set DATABASE_URLS      give the robots the connection strings from .env

The order and the browser addresses are the "databases" list in source/static/assets/config.js.
The connection strings (with passwords) are DATABASE_URLS on GitHub (lines NAME=URL), or in .env as
DATABASE_URL_NAME=... (NAME in capitals, e.g. DATABASE_URL_SUPA1); NEON_DATABASE_URL also works for "neon".
Neon is only woken in the first 6 minutes of each half hour unless it is the leader's only way out.
"""
import base64
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

import psycopg

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "db"))
sys.path.insert(0, str(ROOT))

import backup
from sql import env_file

CONFIG = ROOT / "source" / "static" / "assets" / "config.js"
SCHEMA = ROOT / "db" / "schema.sql"
GRACE = timedelta(minutes=10)
HOLD = timedelta(minutes=60)
KEEP = timedelta(days=7)
GAP = 1_000_000
BATCH = 2000
PREFER_OLD = {"settings", "seminars", "ctf_challenges"}


def now():
    t = os.environ.get("CASCADE_NOW", "")
    return datetime.fromisoformat(t) if t else datetime.now(timezone.utc)


def stamp(t):
    return t.isoformat(timespec="seconds")


def in_slot():
    if os.environ.get("CASCADE_SLOT") in ("yes", "no"):
        return os.environ["CASCADE_SLOT"] == "yes"
    return now().minute % 30 < 6


class Db:
    def __init__(self, name, rest, url):
        self.name, self.rest, self.url = name, rest, url
        self.neon = "neon.tech" in url or "authUrl" in rest or name == "neon"
        self.conn = None
        self.error = ""
        self.state = {}
        self.has_table = False

    @property
    def up(self):
        return self.conn is not None

    @property
    def role(self):
        return self.state.get("role", "leader")

    @property
    def epoch(self):
        try:
            return int(self.state.get("epoch", "0"))
        except ValueError:
            return 0

    def probe(self):
        if self.conn is not None or self.error:
            return self.up
        try:
            self.conn = psycopg.connect(self.url, autocommit=True, connect_timeout=15)
        except psycopg.Error as e:
            self.error = (str(e).strip().splitlines() or ["unreachable"])[-1]
            return False
        self.reload()
        return True

    def reload(self):
        self.has_table = self.conn.execute("select to_regclass('public._cascade') is not null").fetchone()[0]
        self.state = dict(self.conn.execute("select key, value from _cascade").fetchall()) if self.has_table else {}

    def set(self, **kv):
        for k, v in kv.items():
            self.conn.execute("select _cascade_set(%s, %s)", (k.replace("__", ":"), "" if v is None else str(v)))
        self.reload()

    def top_seq(self):
        if not self.has_table:
            return 0
        return self.conn.execute("select coalesce(max(seq), 0) from _changes").fetchone()[0]

    def schema(self):
        self.conn.execute(SCHEMA.read_text(encoding="utf-8"))
        self.reload()

    def close(self):
        if self.conn is not None:
            self.conn.close()
            self.conn = None


def config_dbs():
    text = CONFIG.read_text(encoding="utf-8")
    m = re.search(r"databases:\s*\[(.*?)\]\s*,?\s*\n", text, re.S)
    if not m:
        return []
    out = []
    for body in re.findall(r"\{([^{}]*)\}", m.group(1)):
        fields = dict(re.findall(r'(\w+):\s*"([^"]*)"', body))
        if fields.get("name"):
            out.append(fields)
    return out


def sql_urls():
    urls = {}
    for line in os.environ.get("DATABASE_URLS", "").splitlines():
        name, _, url = line.strip().partition("=")
        if url:
            urls[name.strip().lower()] = url.strip()
    if urls:
        return urls
    env = env_file()
    for key, value in env.items():
        if key.startswith("DATABASE_URL_") and value:
            urls[key[len("DATABASE_URL_"):].lower()] = value
    if "neon" not in urls and env.get("NEON_DATABASE_URL"):
        urls["neon"] = env["NEON_DATABASE_URL"]
    return urls


def load():
    urls = sql_urls()
    dbs = [Db(c["name"], c, urls[c["name"].lower()]) for c in config_dbs() if urls.get(c["name"].lower())]
    named = {d.name.lower() for d in dbs}
    dbs += [Db(n, {}, u) for n, u in urls.items() if n not in named]
    return dbs


def configured():
    return bool(sql_urls()) and bool(load())


def say(*parts):
    print(" ".join(str(p) for p in parts), flush=True)


def rows_of(conn, table):
    return [r[0] for r in conn.execute(f'select to_jsonb(t) from public."{table}" t')]


def apply(dst, changes, mode, log):
    if not changes:
        return 0
    return dst.conn.execute("select _apply_changes(%s::jsonb, %s, %s)", (json.dumps(changes, default=str), mode, log)).fetchone()[0]


def full_copy(src, dst, epoch, leader):
    with psycopg.connect(src.url, connect_timeout=15) as s:
        s.execute("set transaction isolation level repeatable read, read only")
        seq = s.execute("select coalesce(max(seq), 0) from _changes").fetchone()[0] if src.has_table else 0
        names = backup.tables(s)
        data = []
        for t in names:
            cols = backup.columns(s, t)
            with s.cursor() as cur:
                with cur.copy(f'copy public."{t}" ({backup.quoted(cols)}) to stdout') as cp:
                    data.append((t, cols, b"".join(bytes(chunk) for chunk in cp)))
    with psycopg.connect(dst.url, connect_timeout=15) as d:
        d.execute("set local aayat.replaying = 'on'")
        have = set(backup.tables(d))
        d.execute("truncate " + ", ".join(f'public."{t}"' for t, _, _ in data if t in have) + " restart identity cascade")
        for t, cols, blob in data:
            if t not in have or not blob:
                continue
            if not set(cols) <= set(backup.columns(d, t)):
                say(f"  {t}: {dst.name} lacks some of its columns, not copied (run the schema there)")
                continue
            with d.cursor() as cur:
                with cur.copy(f'copy public."{t}" ({backup.quoted(cols)}) from stdin') as cp:
                    cp.write(blob)
        d.execute("select _cascade_bump_sequences(0)")
        d.execute("delete from _changes")
        for k, v in (("role", "follower"), ("epoch", epoch), ("leader", leader), (f"cursor:{src.name}", seq)):
            d.execute("select _cascade_set(%s, %s)", (k, str(v)))
        d.execute("select _cascade_apply_role()")
        d.commit()
    dst.reload()
    rows = sum(blob.count(b"\n") for _, _, blob in data)
    say(f"  full copy {src.name} -> {dst.name}: {rows} rows")


def make_follower(dst, leader):
    dst.schema()
    dst.set(role="follower")
    dst.conn.execute("select _cascade_apply_role()")
    full_copy(leader, dst, leader.epoch, leader.name)


def absorb(stale, leader):
    cursor = leader.state.get(f"cursor:{stale.name}")
    added = 0
    if cursor is not None and stale.has_table:
        last = int(cursor)
        while True:
            batch = stale.conn.execute("select seq, tbl, op, row from _changes where seq > %s order by seq limit %s", (last, BATCH)).fetchall()
            if not batch:
                break
            added += apply(leader, [{"tbl": t, "op": o, "row": r} for _, t, o, r in batch], "merge", True)
            last = batch[-1][0]
    else:
        for t in backup.tables(stale.conn):
            rows = rows_of(stale.conn, t)
            for i in range(0, len(rows), BATCH):
                added += apply(leader, [{"tbl": t, "op": "I", "row": r} for r in rows[i:i + BATCH]],
                               "mirror" if t in PREFER_OLD else "merge", True)
    say(f"  merged {added} change(s) from {stale.name} into {leader.name} (rows it already had are kept as they are)")


def replicate(f, leader):
    cursor = f.state.get(f"cursor:{leader.name}")
    if f.epoch != leader.epoch or f.state.get("leader") != leader.name or cursor is None:
        make_follower(f, leader)
        return
    last = int(cursor)
    if int(leader.state.get("pruned_to", "0") or 0) > last:
        make_follower(f, leader)
        return
    n = 0
    while True:
        batch = leader.conn.execute("select seq, tbl, op, row from _changes where seq > %s order by seq limit %s", (last, BATCH)).fetchall()
        if not batch:
            break
        with f.conn.transaction():
            n += apply(f, [{"tbl": t, "op": o, "row": r} for _, t, o, r in batch], "mirror", False)
            last = batch[-1][0]
            f.conn.execute("select _cascade_set(%s, %s)", (f"cursor:{leader.name}", str(last)))
    f.reload()
    if n:
        say(f"  {f.name}: {n} change(s) copied")


def _pruned(leader, last):
    return leader.conn.execute("select coalesce(min(seq), 0) from _changes").fetchone()[0] > last + 1 and \
        leader.conn.execute("select exists (select 1 from _cascade where key = 'pruned_to' and value::bigint > %s)", (last,)).fetchone()[0]


def promote(d, epoch):
    d.schema()
    d.set(role="leader", epoch=epoch, leader=d.name, down_since="")
    d.schema()
    d.conn.execute("select _cascade_bump_sequences(%s)", (GAP,))
    d.reload()
    say(f"  {d.name} is now the leader (epoch {epoch})")


def prune(leader):
    cut = now() - KEEP
    top = leader.conn.execute("select max(seq) from _changes where ts < %s", (cut,)).fetchone()[0]
    if top:
        leader.conn.execute("delete from _changes where seq <= %s", (top,))
        leader.set(pruned_to=top)


def output(**kv):
    path = os.environ.get("GITHUB_OUTPUT")
    if path:
        with open(path, "a", encoding="utf-8") as f:
            for k, v in kv.items():
                f.write(f"{k}={v}\n")


def probe_all(dbs, slot):
    for d in dbs:
        if not d.neon:
            d.probe()
    if slot:
        for d in dbs:
            if d.neon:
                d.probe()


def leader_of(up):
    if not up:
        return None, 0
    top = max(d.epoch for d in up)
    current = [d for d in up if d.role == "leader" and d.epoch == top]
    return (current[0] if current else None), top


def tick():
    dbs = load()
    if not dbs:
        say("No databases set up for the cascade (config.js databases + DATABASE_URLS).")
        output(go="no", alert="no")
        return
    try:
        run_tick(dbs)
    finally:
        for d in dbs:
            d.close()


def run_tick(dbs):
    slot = in_slot()
    probe_all(dbs, slot)
    up = [d for d in dbs if d.up]
    for d in dbs:
        say(f"{d.name}: " + (f"up, {d.role}, epoch {d.epoch}" if d.up else ("not checked (Neon's half-hour slot)" if d.neon and not slot and not d.error else f"DOWN ({d.error})")))
    alert = []
    current, top = leader_of(up)
    if current is None:
        named = next((d.state.get("leader") for d in up if d.epoch == top and d.state.get("leader")), "")
        lead = next((d for d in dbs if d.name == named), None)
        if lead is not None and lead.neon and not slot:
            output(go="no", alert="no")
            return
        if not up:
            say("No database answers.")
            output(go="no", alert="yes")
            return
        stale = [d for d in up if d.role == "leader"]
        if not named and stale:
            current = max(stale, key=lambda d: (d.epoch, -dbs.index(d)))
        else:
            since = min((datetime.fromisoformat(d.state["down_since"]) for d in up if d.state.get("down_since")), default=None)
            if since is None:
                for d in up:
                    if d.has_table:
                        d.set(down_since=stamp(now()))
                say(f"The leader ({named or 'unknown'}) is not answering; switching over if it is still down in {int(GRACE.total_seconds() // 60)} minutes.")
                output(go="no", alert="no")
                return
            if now() - since < GRACE:
                say(f"The leader ({named}) has been down since {stamp(since)}; waiting before switching over.")
                output(go="no", alert="no")
                return
            followers = [d for d in up if d.role != "leader"] or up
            current = sorted(followers, key=lambda d: (d.neon, dbs.index(d)))[0]
            promote(current, top + 1)
            alert.append(f"{named or 'the leader'} was down since {stamp(since)}: {current.name} took over")
    top = current.epoch
    for d in up:
        if d is current:
            continue
        if d.role == "leader":
            absorb(d, current)
            make_follower(d, current)
            alert.append(f"{d.name} came back and was turned into a copy after its extra rows were merged")
    for d in up:
        if d is not current and d.role != "leader":
            replicate(d, current)
    for d in up:
        if d.conn is not None and d.has_table:
            d.conn.execute("select _cascade_set('seen', %s)", (stamp(now()),))
    if current.state.get("down_since"):
        current.set(down_since="")
    preferred = sorted([d for d in dbs], key=lambda d: (d.neon, dbs.index(d)))[0]
    if preferred is not current and preferred.up and preferred.role == "follower" and \
            int(preferred.state.get(f"cursor:{current.name}", "-1")) >= current.top_seq():
        key = f"healthy:{preferred.name}"
        since = current.state.get(key)
        if not since:
            current.set(**{f"healthy__{preferred.name}": stamp(now())})
        elif now() - datetime.fromisoformat(since) >= HOLD:
            switch(current, preferred, up)
            alert.append(f"{preferred.name} is healthy again and is the leader again")
            current = preferred
    elif current.state.get(f"healthy:{preferred.name}"):
        current.set(**{f"healthy__{preferred.name}": ""})
    prune(current)
    say(f"Leader: {current.name}")
    output(go="no" if current.neon and not slot else "yes", alert="yes" if alert else "no", leader=current.name)
    if alert:
        say("ALERT: " + "; ".join(alert))


def switch(old, new, up):
    replicate(new, old)
    epoch = max(d.epoch for d in up) + 1
    mark = new.top_seq()
    promote(new, epoch)
    old.set(role="follower", epoch=epoch, leader=new.name)
    old.conn.execute("select _cascade_apply_role()")
    absorb(old, new)
    old.set(**{f"cursor__{new.name}": mark})
    for d in up:
        if d not in (old, new):
            make_follower(d, new)


def leader_url():
    dbs = load()
    if not dbs:
        return None
    probe_all(dbs, slot=False)
    current, _ = leader_of([d for d in dbs if d.up])
    if current is None:
        probe_all(dbs, slot=True)
        current, _ = leader_of([d for d in dbs if d.up])
    url = current.url if current else None
    for d in dbs:
        d.close()
    if url is None:
        sys.exit("No database in the cascade is answering as the leader. Run: python db/cascade.py status")
    return url


def status():
    dbs = load()
    if not dbs:
        sys.exit("No databases set up for the cascade.\n\n" + USAGE)
    probe_all(dbs, slot=True)
    current, _ = leader_of([d for d in dbs if d.up])
    top = current.top_seq() if current else 0
    for d in dbs:
        if not d.up:
            say(f"  {d.name:<8} DOWN    {d.error}")
            continue
        if d is current:
            say(f"  {d.name:<8} LEADER  epoch {d.epoch}, {top} change(s) logged")
            continue
        cur = d.state.get(f"cursor:{current.name}") if current else None
        lag = "not a copy yet" if cur is None or d.epoch != (current.epoch if current else -1) else f"{max(0, top - int(cur))} change(s) behind"
        say(f"  {d.name:<8} {d.role:<7} epoch {d.epoch}, {lag}")
    for d in dbs:
        d.close()
    return current is not None


def setup(flags):
    dbs = load()
    if not dbs:
        sys.exit("No databases set up for the cascade.\n\n" + USAGE)
    probe_all(dbs, slot=True)
    up = [d for d in dbs if d.up]
    if not up:
        sys.exit("No database answers.")
    for d in dbs:
        say(f"{d.name}: " + ("up" if d.up else f"DOWN ({d.error})"))
    fresh = []
    for d in up:
        had = d.has_table and d.state.get("role")
        rows = 0
        if not had:
            names = backup.tables(d.conn)
            for t in ("accounts", "submissions", "unlocks", "payments", "teacher_emails"):
                if t in names:
                    rows += d.conn.execute(f'select count(*) from public."{t}"').fetchone()[0]
        d.schema()
        if not had and rows == 0:
            d.set(role="follower", epoch=0)
            d.conn.execute("select _cascade_apply_role()")
            fresh.append(d)
        d.conn.execute((ROOT / "db" / "seminars.sql").read_text(encoding="utf-8"))
        ctf = ROOT / "db" / "ctf_challenges.sql"
        if ctf.exists() and d not in fresh:
            d.conn.execute(ctf.read_text(encoding="utf-8"))
        d.reload()
    current, top = leader_of(up)
    preferred = sorted(dbs, key=lambda d: (d.neon, dbs.index(d)))[0]
    if current is None:
        down = [d.name for d in dbs if not d.up]
        if down and "--fresh" not in flags:
            sys.exit(f"{', '.join(down)} did not answer and may hold the old data. Run setup again when it answers, or\n"
                     "  python db/cascade.py setup --fresh   to start empty now (its data is merged in by itself when it comes back).")
        if not preferred.up:
            sys.exit(f"{preferred.name} is down and no other database holds data; nothing to start from.")
        promote(preferred, top + 1)
        ctf = ROOT / "db" / "ctf_challenges.sql"
        if ctf.exists():
            preferred.conn.execute(ctf.read_text(encoding="utf-8"))
        current = preferred
        say("  (no database with data answered: the old data is merged in automatically when it comes back)")
    for d in up:
        if d is not current:
            make_follower(d, current)
    if preferred.up and preferred is not current:
        switch(current, preferred, up)
        current = preferred
    say(f"\nLeader: {current.name}. Copies: " + ", ".join(d.name for d in up if d is not current))
    for d in dbs:
        d.close()


def site_origin():
    from builder.course import SITE_URL
    return re.match(r"https?://[^/]+", SITE_URL).group(0)


def key_problem(key):
    if key.startswith("sb_secret_"):
        return "is the SECRET key; use the publishable one"
    if key.startswith("eyJ"):
        try:
            part = key.split(".")[1]
            role = json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))).get("role")
        except Exception:
            role = None
        return "" if role == "anon" else f"is a '{role}' key; use the anon / publishable one"
    return "" if key.startswith("sb_publishable_") else "doesn't look like a publishable or anon key"


def rest_check(c):
    url, key = c["url"].rstrip("/"), c["key"]
    problem = key_problem(key)
    if problem:
        return False, f"key {problem}"
    headers = {"Content-Type": "application/json", "apikey": key, "Origin": site_origin()}
    if key.startswith("eyJ"):
        headers["Authorization"] = "Bearer " + key
    try:
        req = urllib.request.Request(f"{url}/rest/v1/rpc/api_ping", data=b"{}", headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=30) as r:
            body = json.loads(r.read().decode() or "null")
    except urllib.error.HTTPError as e:
        return False, f"api_ping HTTP {e.code} {e.read().decode(errors='replace')[:200]}"
    except OSError as e:
        return False, f"api_ping: {e}"
    req = urllib.request.Request(f"{url}/rest/v1/rpc/api_ping", method="OPTIONS", headers={
        "Origin": site_origin(), "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "apikey,authorization,content-type,x-session,x-teacher-key"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            h = {k.lower(): v for k, v in r.headers.items()}
    except urllib.error.HTTPError as e:
        h = {k.lower(): v for k, v in e.headers.items()}
    allow = h.get("access-control-allow-headers", "").lower()
    origin = h.get("access-control-allow-origin", "")
    if not ("*" in allow or all(x in allow for x in ("x-session", "x-teacher-key", "apikey"))) or origin not in ("*", site_origin()):
        return False, f"browsers from {site_origin()} are refused (allow-origin={origin}, allow-headers={allow})"
    return True, f"{body.get('role')} (epoch {body.get('epoch')})"


def check():
    ok = True
    for c in config_dbs():
        if c.get("url") and c.get("key"):
            good, detail = rest_check(c)
            ok = ok and good
            say(("[ok] " if good else "[!!] ") + f"{c['name']}: {detail}")
        elif c.get("url") or c.get("key"):
            ok = False
            say(f"[!!] {c['name']}: needs both url and key in config.js")
    return ok


def secret():
    if sys.stdout.isatty():
        sys.exit("This prints passwords, so it only runs into a pipe:\n  python db/cascade.py secret | gh secret set DATABASE_URLS")
    urls = sql_urls()
    order = [c["name"].lower() for c in config_dbs() if c["name"].lower() in urls]
    order += [n for n in urls if n not in order]
    sys.stdout.write("\n".join(f"{n}={urls[n]}" for n in order) + "\n")


def main(argv):
    if not argv or argv[0] not in ("status", "setup", "tick", "check", "secret"):
        sys.exit(USAGE)
    if argv[0] == "secret":
        return secret()
    if argv[0] == "tick":
        tick()
    elif argv[0] == "status":
        sys.exit(0 if status() else 1)
    elif argv[0] == "setup":
        setup(set(argv[1:]))
    elif argv[0] == "check":
        sys.exit(0 if check() else 1)


if __name__ == "__main__":
    main(sys.argv[1:])
