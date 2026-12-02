import json
import os
import shutil
import subprocess
import tempfile
import time
import unittest
from pathlib import Path

from test_schema_pg import BIN, SCHEMA, free_port

SUPABASE_LIKE = """
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema extensions;
create extension pgcrypto schema extensions;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
"""


@unittest.skipUnless(BIN, "PostgreSQL isn't installed")
class SupabaseShape(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="aayat-sb-")
        data = Path(cls.tmp) / "data"
        cls.port = free_port()
        exe = lambda n: str(BIN / (n + (".exe" if os.name == "nt" else "")))
        cls.exe = exe
        subprocess.run([exe("initdb"), "-D", str(data), "-U", "postgres", "-A", "trust", "-E", "UTF8"], check=True, capture_output=True)
        cls.server = subprocess.Popen([exe("postgres"), "-D", str(data), "-p", str(cls.port), "-k", cls.tmp if os.name != "nt" else ""],
                                      stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(60):
            if subprocess.run([exe("pg_isready"), "-h", "127.0.0.1", "-p", str(cls.port)], capture_output=True).returncode == 0:
                break
            time.sleep(0.5)
        cls.sql(SUPABASE_LIKE, stop=True)
        for _ in range(2):
            cls.sql(SCHEMA.read_text(encoding="utf-8"), stop=True)

    @classmethod
    def tearDownClass(cls):
        cls.server.terminate()
        cls.server.wait(timeout=30)
        shutil.rmtree(cls.tmp, ignore_errors=True)

    @classmethod
    def sql(cls, text, stop=False):
        r = subprocess.run([cls.exe("psql"), "-h", "127.0.0.1", "-p", str(cls.port), "-U", "postgres", "-d", "postgres", "-qAt",
                            "-v", "ON_ERROR_STOP=1" if stop else "ON_ERROR_STOP=0"],
                           input=text, capture_output=True, text=True, encoding="utf-8")
        if stop and r.returncode != 0:
            raise AssertionError(r.stderr[-2000:])
        return r.stdout.strip(), r.stderr.strip()

    def as_role(self, role, q, session=""):
        head = f"set role {role};\n"
        if session:
            head += "set request.headers = '" + json.dumps({"x-session": session}) + "';\n"
        return self.sql(head + q)

    def test_sign_up_and_sign_in_find_pgcrypto_in_extensions(self):
        out, err = self.as_role("anon", "select api_sign_up('sb.learner@example.com', 'a-long-pass-phrase-9');")
        self.assertNotIn("ERROR", err, err)
        self.assertTrue(json.loads(out.splitlines()[-1]).get("ok"), out)
        out, err = self.as_role("anon", "select api_sign_in('sb.learner@example.com', 'a-long-pass-phrase-9');")
        self.assertNotIn("ERROR", err, err)
        res = json.loads(out.splitlines()[-1])
        self.assertTrue(res.get("ok") and res.get("token"), out)
        out, err = self.as_role("anon", "select api_whoami();", session=res["token"])
        self.assertNotIn("ERROR", err, err)
        self.assertIn("sb.learner@example.com", out)

    def test_visitors_run_only_api_functions(self):
        for role in ("anon", "authenticated"):
            out, _ = self.sql(f"""select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                                  where n.nspname = 'public' and p.prokind = 'f' and p.proname not like 'api\\_%'
                                    and has_function_privilege('{role}', p.oid, 'execute');""")
            self.assertEqual(out.splitlines()[-1], "0", role)
            _, err = self.as_role(role, "select _me();")
            self.assertIn("permission denied", err, role)
        out, _ = self.sql("select has_function_privilege('anon', 'api_pay_info()', 'execute');")
        self.assertEqual(out.splitlines()[-1], "t")

    def test_visitors_cannot_touch_tables(self):
        for role in ("anon", "authenticated"):
            out, err = self.sql(f"""select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
                                    where n.nspname = 'public' and c.relkind in ('r', 'p')
                                      and (has_table_privilege('{role}', c.oid, 'select')
                                           or has_table_privilege('{role}', c.oid, 'insert')
                                           or has_table_privilege('{role}', c.oid, 'truncate'));""")
            self.assertEqual(out.splitlines()[-1] if out else err, "0", role)
            _, err = self.as_role(role, "select * from accounts;")
            self.assertIn("permission denied", err, role)


if __name__ == "__main__":
    unittest.main()
