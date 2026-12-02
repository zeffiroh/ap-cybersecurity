const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SRC = fs.readFileSync(path.resolve(__dirname, "..", "source", "static", "assets", "shared", "neon.js"), "utf8");

function storage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

function load(databases, answer) {
  const calls = [];
  const sandbox = {
    console, setTimeout: (f) => setTimeout(f, 0),
    localStorage: storage(), sessionStorage: storage(),
    Event: class { constructor(t) { this.type = t; } }, dispatchEvent: () => {},
    APCYBER_CONFIG: { databases },
    fetch: (url, opts) => {
      calls.push({ url, opts });
      const r = answer(url, opts);
      if (r instanceof Error) return Promise.reject(r);
      return Promise.resolve({ ok: r.status < 300, status: r.status, json: () => Promise.resolve(r.body), text: () => Promise.resolve(JSON.stringify(r.body)) });
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox);
  return { Neon: sandbox.Neon, calls };
}

const DBS = [
  { name: "supa1", url: "https://one.supabase.co", key: "sb_publishable_one" },
  { name: "supa2", url: "https://two.supabase.co", key: "sb_publishable_two" },
  { name: "neon", authUrl: "https://n.neonauth.test/auth", dataApiUrl: "https://n.apirest.test/rest/v1" }
];
const DENIED = { status: 401, body: { code: "42501", message: "permission denied for function api_x" } };

test("a copy that refuses sends the call to the next database, which is then remembered", async () => {
  const { Neon, calls } = load(DBS, (url) => (url.startsWith("https://one") ? DENIED : { status: 200, body: { ok: true } }));
  assert.deepStrictEqual(await Neon.rpc("api_x", {}), { ok: true });
  assert.strictEqual(Neon.current(), "supa2");
  calls.length = 0;
  await Neon.rpc("api_x", {});
  assert.strictEqual(calls.length, 1);
  assert.ok(calls[0].url.startsWith("https://two"));
  assert.strictEqual(calls[0].opts.headers.apikey, "sb_publishable_two");
  assert.strictEqual(calls[0].opts.headers.Authorization, undefined);
});

test("a database that is down or over quota is skipped, down to Neon with its token", async () => {
  const { Neon, calls } = load(DBS, (url) => {
    if (url.startsWith("https://one")) return new TypeError("Failed to fetch");
    if (url.startsWith("https://two")) return { status: 503, body: { message: "project restricted: exceeded quota" } };
    if (url.endsWith("/token/anonymous")) return { status: 200, body: { token: "tok", expires_at: Date.now() / 1000 + 3600 } };
    return { status: 200, body: { ok: "neon" } };
  });
  assert.deepStrictEqual(await Neon.rpc("api_x", {}, { attempts: 1 }), { ok: "neon" });
  const last = calls[calls.length - 1];
  assert.strictEqual(last.opts.headers.Authorization, "Bearer tok");
  assert.strictEqual(Neon.current(), "neon");
});

test("a real answer from the leader, even an error, is never retried on a copy", async () => {
  const { Neon, calls } = load(DBS, () => ({ status: 400, body: { message: "sign in required" } }));
  await assert.rejects(Neon.rpc("api_x", {}), /HTTP 400/);
  assert.strictEqual(calls.length, 1);
});

test("when the remembered database turns into a copy, the leader is found again from the top", async () => {
  let leader = "two";
  const { Neon } = load(DBS, (url) => (url.startsWith("https://" + leader) ? { status: 200, body: { at: leader } } : DENIED));
  assert.deepStrictEqual(await Neon.rpc("api_x", {}), { at: "two" });
  leader = "one";
  assert.deepStrictEqual(await Neon.rpc("api_x", {}), { at: "one" });
  assert.strictEqual(Neon.current(), "supa1");
});

test("empty entries are skipped and the old single-database config still works", async () => {
  const { Neon } = load([{ name: "supa1", url: "", key: "" }, DBS[1]], () => ({ status: 200, body: 1 }));
  assert.strictEqual(Neon.databases().map((d) => d.name).join(","), "supa2");
  const sandbox = load(undefined, () => ({ status: 200, body: 2 }));
  assert.strictEqual(sandbox.Neon.isConfigured(), false);
});
