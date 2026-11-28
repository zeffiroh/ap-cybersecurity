import hashlib
import json

from . import seminars
from .paths import ASSETS, SRC, STATIC_SRC
from .util import emit, emit_bytes, rd

BENCHES = SRC / "benches"
NET_INDEX = STATIC_SRC / "assets" / "bench" / "index.json"
LEVELS = ("walk", "practice", "solo")
OPS = ("has", "lacks", "only", "eq")


def digest(text):
    return hashlib.sha256(seminars.norm(text).encode("utf-8")).hexdigest()


def problems(name, b, files):
    out = []
    for k in ("program", "title", "level", "org", "intro", "levels", "steps", "fix"):
        if k not in b:
            out.append(f"{name}: no {k}")
    if out:
        return out
    out += [f"{name}: no {lv} level text" for lv in LEVELS if not str(b["levels"].get(lv, "")).strip()]
    if not files:
        out.append(f"{name}: no evidence in files\\")
    seen = set()
    for s in b["steps"]:
        sid = s.get("id", "")
        if not sid or sid in seen:
            out.append(f"{name}: every step needs its own id ({sid!r})")
        seen.add(sid)
        for k in ("title", "walk", "task"):
            if not str(s.get(k, "")).strip():
                out.append(f"{name}: step {sid} has no {k}")
        if not s.get("ask") and not s.get("check"):
            out.append(f"{name}: step {sid} has no question and no check")
        for q in s.get("ask", []):
            if len(q) != 2 or not str(q[0]).strip() or not q[1]:
                out.append(f"{name}: step {sid} has a question without an answer")
    fix = b["fix"]
    for k in ("title", "walk", "task", "done", "checks"):
        if not fix.get(k):
            out.append(f"{name}: fix and prove has no {k}")
    for c in fix.get("checks", []):
        if not c.get("at") or not c.get("why") or not any(op in c for op in OPS):
            out.append(f"{name}: a fix check needs at, why and one of {', '.join(OPS)}")
    return out


def publish():
    index = [dict(e, program=e.get("program", "bench")) for e in json.loads(rd(NET_INDEX))]
    errors = []
    if BENCHES.is_dir():
        for d in sorted(x for x in BENCHES.iterdir() if x.is_dir() and (x / "bench.json").exists()):
            b = json.loads(rd(d / "bench.json"))
            root = d / "files"
            files = sorted(p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()) if root.is_dir() else []
            bad = problems(d.name, b, files)
            if bad:
                errors += bad
                continue
            for f in files:
                emit_bytes(ASSETS / "bench" / d.name / f, (root / f).read_bytes())
            steps = []
            for s in b["steps"]:
                n = {k: v for k, v in s.items() if k != "ask"}
                n["ask"] = [{"q": q, "h": sorted({digest(x) for x in (a if isinstance(a, list) else [a])})} for q, a in s.get("ask", [])]
                steps.append(n)
            out = dict(b, id=d.name, files=files, steps=steps)
            emit(ASSETS / "bench" / f"{d.name}.json", json.dumps(out, ensure_ascii=False, indent=1) + "\n")
            index.append({k: out[k] for k in ("id", "program", "title", "level", "org", "levels", "files")} | {"free": bool(b.get("free"))})
    if errors:
        raise ValueError("Practice benches:\n  " + "\n  ".join(errors))
    emit(ASSETS / "bench" / "index.json", json.dumps(index, ensure_ascii=False, indent=1) + "\n")
