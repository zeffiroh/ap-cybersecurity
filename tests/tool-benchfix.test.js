const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const THEME = path.join(ROOT, "source", "static", "assets", "theme");
const BENCH = path.join(ROOT, "source", "benches");

function load(names) {
  const sb = { console, URL, TextEncoder, TextDecoder, document: { currentScript: null } };
  sb.window = sb;
  vm.createContext(sb);
  for (const n of ["tools.js"].concat(names)) vm.runInContext(fs.readFileSync(path.join(THEME, n), "utf8"), sb);
  return sb.AayatTools;
}
function files(id) {
  const base = path.join(BENCH, id, "files"), out = {};
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else out[path.relative(base, p).split(path.sep).join("/")] = fs.readFileSync(p, "utf8");
    }
  })(base);
  return out;
}
function passes(c, data) {
  let v = data;
  (Array.isArray(c.at) ? c.at : [c.at]).forEach((k) => { v = v == null ? undefined : v[k]; });
  const list = Array.isArray(v) ? v.map(String) : v && typeof v === "object" ? Object.keys(v) : [];
  const want = (a) => (a || []).map(String);
  if (c.has && !want(c.has).every((x) => list.includes(x))) return false;
  if (c.lacks && want(c.lacks).some((x) => list.includes(x))) return false;
  if (c.only && !list.every((x) => want(c.only).includes(x))) return false;
  if (c.eq !== undefined) {
    if (c.eq && typeof c.eq === "object") { if (!v || typeof v !== "object" || !Object.keys(c.eq).every((k) => v[k] === c.eq[k])) return false; }
    else if (v !== c.eq) return false;
  }
  return true;
}
function checks(id) { return JSON.parse(fs.readFileSync(path.join(BENCH, id, "bench.json"), "utf8")).fix.checks; }
function failing(id, data) { return checks(id).filter((c) => !passes(c, data)).map((c) => JSON.stringify(c.at)); }

test("log parser: the walk pattern passes, GREEDYDATA alone fails", () => {
  const P = load(["tool-parse.js"]).get("parse"), t = files("parse-annapurna")["orders-api.log"];
  const good = String.raw`%{TIMESTAMP_ISO8601:time} %{HOSTNAME:host} %{NOTSPACE:app}\[%{INT:pid}\]: level=%{WORD:level} ip=%{IP:ip} user=%{USER:user} action=%{WORD:action}(?: code=%{NOTSPACE:code})? result=%{WORD:result} ms=%{INT:ms}`;
  const r = P.parse(t, good), g = P.parse(t, "%{GREEDYDATA:x}");
  assert.deepStrictEqual(failing("parse-annapurna", { file: "orders-api.log", n: r.rows.length, fields: r.fields, miss: r.miss.length }), []);
  assert.ok(failing("parse-annapurna", { file: "orders-api.log", n: g.rows.length, fields: g.fields, miss: g.miss.length }).length > 0);
});

test("code scanner: triage ids match the bench, environment reads are not secrets", () => {
  const C = load(["tool-codescan.js"]).get("codescan"), f = files("codescan-narmada");
  const s = C.secrets(f).map((x) => x.file + ":" + x.line + "|" + x.what), d = C.deps(f).list.map((x) => x.file + "|" + x.pkg.split(" ")[0] + "|" + x.id);
  const real = s.filter((k) => /config\.py|git-history/.test(k)).concat(d), fp = s.filter((k) => /example\.env|setup\.md/.test(k));
  assert.deepStrictEqual(failing("codescan-narmada", { counts: { secrets: s.length, deps: d.length, iac: 0 }, n: s.length + d.length, real, fp }), []);
  assert.ok(failing("codescan-narmada", { counts: { secrets: s.length, deps: d.length, iac: 0 }, n: s.length + d.length, real: [], fp: [] }).length > 0);
  assert.strictEqual(C.secrets({ "a.py": 'SMS_API_KEY = os.environ["SMS_API_KEY"]\nT = process.env.TOKEN\npassword = "${DB_PASS}"' }).length, 0);
});

test("hardening audit: sshd keeps the first value of a repeated keyword", () => {
  const H = load(["tool-harden.js"]).get("harden");
  const a = H.audit("sshd_config", "PermitRootLogin yes\nPermitRootLogin no\n"), row = a.filter((x) => /root/i.test(JSON.stringify(x)))[0];
  assert.ok(row && !row.ok, JSON.stringify(row));
});

test("IDS: tls.sni reads the Client Hello's site name", () => {
  const I = load(["tool-packets.js", "tool-ids.js"]).get("ids");
  const c = I.compile('alert tls any any -> any 443 (msg:"x"; tls.sni; content:"dropzone-share.example"; sid:9;)', { HOME_NET: "any", EXTERNAL_NET: "any" });
  assert.strictEqual(c.errors.length, 0);
  const p = { proto: "TLSv1.3", l4: "tcp", src: "10.0.0.5", sp: 50000, dst: "198.51.100.9", dp: 443, info: "Client Hello (SNI=files.dropzone-share.example)" };
  assert.ok(I.hit(c.rules[0], p));
  assert.ok(!I.hit(c.rules[0], Object.assign({}, p, { info: "Client Hello (SNI=example.org)" })));
  const t = I.compile('alert http any any -> any any (msg:"y"; http.host; content:"a.example"; nocase; sid:2;)', {});
  assert.strictEqual(t.tips.length, 1);
});

test("indicators: domain intel applies to an email at that domain", () => {
  const I = load(["tool-ioc.js"]).get("ioc");
  assert.ok(I.lookup({ "tatva-grantmakers.example": { verdict: "malicious" } }, { type: "email", value: "csr-desk@tatva-grantmakers.example" }));
});

test("number lists in a check compare with the program's numbers", () => {
  assert.ok(passes({ at: "lines", only: [63, 64] }, { lines: [63, 64] }));
  assert.ok(!passes({ at: "hits", only: [1, 9] }, { hits: [1, 9, 12] }));
});
