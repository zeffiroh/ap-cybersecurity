import contextlib
import io
import os
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

import psycopg

from test_schema_pg import BIN, free_port

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "db"))

import cascade

T0 = datetime(2026, 12, 1, 10, 2, tzinfo=timezone.utc)
SUPA = """create schema if not exists extensions;
create extension if not exists pgcrypto schema extensions;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;"""


class Config(unittest.TestCase):
    def test_config_lists_databases_with_public_keys_only(self):
        dbs = cascade.config_dbs()
        self.assertTrue(dbs, "config.js has no databases list")
        self.assertEqual(len({d["name"] for d in dbs}), len(dbs))
        for d in dbs:
            if d.get("key"):
                self.assertEqual(cascade.key_problem(d["key"]), "", d["name"])
            self.assertFalse(any("postgres" in v for v in d.values()), d["name"])

    def test_secret_key_and_service_role_are_refused(self):
        self.assertIn("SECRET", cascade.key_problem("sb_secret_abc"))
        jwt = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.x"
        self.assertIn("service_role", cascade.key_problem(jwt))
        self.assertEqual(cascade.key_problem("sb_publishable_abc"), "")


@unittest.skipUnless(BIN, "PostgreSQL isn't installed")
class Cascade(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="aayat-cascade-")
        cls.port = free_port()
        exe = lambda n: str(BIN / (n + (".exe" if os.name == "nt" else "")))
        subprocess.run([exe("initdb"), "-D", cls.tmp + "/d", "-U", "postgres", "-A", "trust", "-E", "UTF8"], check=True, capture_output=True)
        cls.server = subprocess.Popen([exe("postgres"), "-D", cls.tmp + "/d", "-p", str(cls.port), "-k", cls.tmp if os.name != "nt" else ""],
                                      stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(60):
            if subprocess.run([exe("pg_isready"), "-h", "127.0.0.1", "-p", str(cls.port)], capture_output=True).returncode == 0:
                break
            time.sleep(0.5)
        with cls.connect("postgres") as c:
            c.execute("create role anon nologin; create role authenticated nologin; create role anonymous nologin")
        cls.out = Path(cls.tmp) / "github_output"
        cls.saved = {k: os.environ.get(k) for k in ("DATABASE_URLS", "CASCADE_NOW", "CASCADE_SLOT", "GITHUB_OUTPUT", "DATABASE_URL")}

    @classmethod
    def tearDownClass(cls):
        for k, v in cls.saved.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        cls.server.terminate()
        cls.server.wait(timeout=30)
        shutil.rmtree(cls.tmp, ignore_errors=True)

    @classmethod
    def url(cls, db):
        return f"postgresql://postgres@127.0.0.1:{cls.port}/{db}"

    @classmethod
    def connect(cls, db):
        return psycopg.connect(cls.url(db), autocommit=True)

    def fresh(self, prefix):
        names = {"supa1": f"{prefix}_s1", "supa2": f"{prefix}_s2", "neon": f"{prefix}_neon"}
        with self.connect("postgres") as c:
            for db in names.values():
                c.execute(f"create database {db}")
        for key in ("supa1", "supa2"):
            with self.connect(names[key]) as c:
                c.execute(SUPA)
        with self.connect(names["neon"]) as c:
            c.execute((ROOT / "db" / "schema.sql").read_text(encoding="utf-8"))
            c.execute("""do $$ declare t text; begin
                           for t in select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
                                     where n.nspname = 'public' and c.relkind = 'r' and relname not like '\\_%' loop
                             execute format('drop trigger if exists _cascade_row on %I', t);
                             execute format('drop trigger if exists _cascade_truncate on %I', t);
                           end loop; end $$;
                         drop table _changes, _cascade;""")
            c.execute("set role anonymous")
            c.execute("select api_sign_up('old.student@example.com', 'a-long-pass-phrase-9')")
            c.execute("reset role")
            c.execute("insert into unlocks (email, via) values ('old.student@example.com', 'manual')")
            c.execute("update settings set value = '799900' where key = 'min_amount'")
            c.execute("insert into submissions (email, topic_id, kind, item_id) values ('old.student@example.com', '1.1', 'quiz', 'q1')")
        self.names = names
        self.down = set()
        self.env()
        return names

    def env(self):
        lines = []
        for key, db in self.names.items():
            lines.append(f"{key}=" + (f"postgresql://postgres@127.0.0.1:1/{db}" if key in self.down else self.url(db)))
        os.environ["DATABASE_URLS"] = "\n".join(lines)
        os.environ["CASCADE_SLOT"] = "yes"
        os.environ["GITHUB_OUTPUT"] = str(self.out)

    def run_cmd(self, fn, *args, at=None):
        os.environ["CASCADE_NOW"] = (at or T0).isoformat()
        self.out.write_text("", encoding="utf-8")
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            fn(*args)
        got = dict(line.split("=", 1) for line in self.out.read_text(encoding="utf-8").splitlines() if "=" in line)
        return buf.getvalue(), got

    def one(self, key, sql, role=None):
        with self.connect(self.names[key]) as c:
            if role:
                c.execute(f"set role {role}")
            return c.execute(sql).fetchone()[0]

    def role(self, key):
        return self.one(key, "select _cascade_get('role', 'leader')")

    def visitor(self, key):
        role = "anonymous" if key == "neon" else "anon"
        with self.connect(self.names[key]) as c:
            c.execute(f"set role {role}")
            try:
                c.execute("select api_unlock_status('old.student@example.com')")
                return True
            except psycopg.errors.InsufficientPrivilege:
                return False

    def test_whole_life(self):
        n = self.fresh("a")
        log, _ = self.run_cmd(cascade.setup, set())
        self.assertEqual([self.role(k) for k in ("supa1", "supa2", "neon")], ["leader", "follower", "follower"], log)
        self.assertEqual([self.visitor(k) for k in ("supa1", "supa2", "neon")], [True, False, False])
        self.assertEqual(self.one("supa1", "select value from settings where key = 'min_amount'"), "799900")
        self.assertEqual(self.one("supa1", "select (api_sign_in('old.student@example.com', 'a-long-pass-phrase-9'))->>'ok'", "anon"), "true")
        self.assertEqual(self.one("supa1", "select api_ping()->>'role'", "anon"), "leader")
        self.assertEqual(self.one("supa2", "select api_ping()->>'role'", "anon"), "follower")

        self.one("supa1", "select (api_sign_up('new.one@example.com', 'a-long-pass-phrase-9'))->>'ok'", "anon")
        log, out = self.run_cmd(cascade.tick, at=T0 + timedelta(minutes=5))
        self.assertEqual(out.get("go"), "yes", log)
        for k in ("supa2", "neon"):
            self.assertEqual(self.one(k, "select count(*) from accounts where email = 'new.one@example.com'"), 1, k)

        self.one("supa1", "select (api_sign_up('unsent@example.com', 'a-long-pass-phrase-9'))->>'ok'", "anon")
        self.down.add("supa1")
        self.env()
        log, out = self.run_cmd(cascade.tick, at=T0 + timedelta(minutes=10))
        self.assertEqual((out.get("go"), self.role("supa2")), ("no", "follower"), log)
        log, out = self.run_cmd(cascade.tick, at=T0 + timedelta(minutes=21))
        self.assertEqual((out.get("go"), out.get("alert"), out.get("leader")), ("yes", "yes", "supa2"), log)
        self.assertTrue(self.visitor("supa2"))
        self.assertFalse(self.visitor("neon"))
        self.assertGreater(self.one("supa2", "select last_value from submissions_id_seq"), 1_000_000)
        self.one("supa2", "select (api_sign_up('during.outage@example.com', 'a-long-pass-phrase-9'))->>'ok'", "anon")

        self.down.clear()
        self.env()
        log, out = self.run_cmd(cascade.tick, at=T0 + timedelta(minutes=26))
        self.assertEqual((self.role("supa1"), self.role("supa2"), out.get("alert")), ("follower", "leader", "yes"), log)
        self.assertEqual(self.one("supa2", "select count(*) from accounts where email = 'unsent@example.com'"), 1, log)
        self.assertEqual(self.one("supa1", "select count(*) from accounts where email = 'during.outage@example.com'"), 1, log)
        self.assertFalse(self.visitor("supa1"))

        self.run_cmd(cascade.tick, at=T0 + timedelta(minutes=31))
        log, out = self.run_cmd(cascade.tick, at=T0 + timedelta(minutes=95))
        self.assertEqual((self.role("supa1"), self.role("supa2"), out.get("leader")), ("leader", "follower", "supa1"), log)
        self.assertEqual([self.visitor(k) for k in ("supa1", "supa2", "neon")], [True, False, False])
        for k in ("supa1", "supa2", "neon"):
            self.assertEqual(self.one(k, "select count(*) from accounts"), 4, k)

        log, _ = self.run_cmd(cascade.status)
        self.assertIn("LEADER", log)

    def test_start_empty_then_merge_old_neon(self):
        self.fresh("b")
        self.down.add("neon")
        self.env()
        with self.assertRaises(SystemExit):
            self.run_cmd(cascade.setup, set())
        log, _ = self.run_cmd(cascade.setup, {"--fresh"})
        self.assertEqual(self.role("supa1"), "leader", log)
        self.assertEqual(self.one("supa1", "select value from settings where key = 'min_amount'"), "0")
        self.one("supa1", "select (api_sign_up('old.student@example.com', 'new-password-chosen-1'))->>'ok'", "anon")

        self.down.clear()
        os.environ["CASCADE_SLOT"] = "no"
        log, out = self.run_cmd(cascade.tick, at=T0 + timedelta(minutes=5))
        self.assertIn("not checked", log)
        self.env()
        log, out = self.run_cmd(cascade.tick, at=T0 + timedelta(minutes=30))
        self.assertEqual((self.role("neon"), self.role("supa1")), ("follower", "leader"), log)
        self.assertEqual(self.one("supa1", "select value from settings where key = 'min_amount'"), "799900", log)
        self.assertEqual(self.one("supa1", "select count(*) from unlocks where email = 'old.student@example.com'"), 1)
        self.assertEqual(self.one("supa1", "select count(*) from submissions"), 1)
        self.assertEqual(self.one("supa1", "select (api_sign_in('old.student@example.com', 'new-password-chosen-1'))->>'ok'", "anon"), "true")
        self.assertFalse(self.visitor("neon"))


if __name__ == "__main__":
    unittest.main()
