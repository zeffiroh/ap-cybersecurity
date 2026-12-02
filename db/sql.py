#!/usr/bin/env python3
USAGE = """Run SQL on the database from the command line (no psql needed).

    python db/sql.py db/schema.sql                       run a file
    python db/sql.py "select * from unlock_codes"        run a statement and print the rows

The database is the cascade's current leader (db/cascade.py: DATABASE_URLS, or DATABASE_URL_NAME lines in .env),
otherwise DATABASE_URL, otherwise NEON_DATABASE_URL in .env.
Needs:  pip install "psycopg[binary]==3.2.3"
"""
import os
import sys
import time
from pathlib import Path

import psycopg


ROOT = Path(__file__).resolve().parent.parent


def env_file():
    env = ROOT / ".env"
    out = {}
    for line in env.read_text(encoding="utf-8").splitlines() if env.exists() else []:
        key, _, value = line.partition("=")
        if value:
            out[key.strip()] = value.strip().strip('"')
    return out


def url():
    if os.environ.get("DATABASE_URLS", "").strip() or (not os.environ.get("DATABASE_URL") and
                                                       any(k.startswith("DATABASE_URL_") for k in env_file())):
        import cascade
        return cascade.leader_url()
    if os.environ.get("DATABASE_URL"):
        return os.environ["DATABASE_URL"]
    env = env_file()
    if env.get("NEON_DATABASE_URL"):
        return env["NEON_DATABASE_URL"]
    sys.exit("No DATABASE_URL, no DATABASE_URL_NAME lines and no NEON_DATABASE_URL in .env")


def main():
    if len(sys.argv) != 2:
        sys.exit(USAGE)
    arg = sys.argv[1]
    sql = Path(arg).read_text(encoding="utf-8") if arg.endswith(".sql") else arg
    with psycopg.connect(url(), autocommit=True) as db:
        cur = db.execute(sql)
        if cur.description:
            names = [d.name for d in cur.description]
            print(" | ".join(names))
            for row in cur.fetchall():
                print(" | ".join("" if v is None else str(v) for v in row))
        else:
            print("done" + (f", {cur.rowcount} row(s)" if cur.rowcount >= 0 else ""))
        if arg.endswith(".sql"):
            time.sleep(3)
            db.execute("notify pgrst, 'reload schema'")


if __name__ == "__main__":
    main()
