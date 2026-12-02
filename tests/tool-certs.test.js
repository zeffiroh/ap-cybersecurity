const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const THEME = path.join(ROOT, "source", "static", "assets", "theme");
const CASES = path.join(ROOT, "source", "static", "assets", "linux", "cases");

function load() {
  const sandbox = { console, URL, TextEncoder, TextDecoder, document: { currentScript: null }, localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const n of ["tools.js", "tool-certs.js"]) vm.runInContext(fs.readFileSync(path.join(THEME, n), "utf8"), sandbox);
  return sandbox.AayatTools.get("certs");
}
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "");
function phish(C) { const n = path.join(CASES, "phish", "net"); return C.load(read(path.join(n, "certs.txt")), read(path.join(n, "tls.json")), read(path.join(n, "ct.csv")), read(path.join(n, "hosts.txt"))); }

test("phish: the lookalike verifies fine, which is the point", () => {
  const C = load(), db = phish(C);
  const r = C.sclient(db, "openssl s_client -connect kestrel-logistlcs.com:443 -servername kestrel-logistlcs.com");
  assert.strictEqual(r.code, 0);
  assert.ok(/Verify return code: 0 \(ok\)/.test(r.text) && /i:C = US, O = Example Free CA, CN = Example DV E7/.test(r.text));
  assert.ok(/^CONNECTED\(00000003\)/.test(r.text));
  const x = C.sclient(db, "openssl x509 -in kestrel-logistlcs.com.pem -text -noout").text;
  assert.ok(/Not Before: Oct 30 07:14:02 2026 GMT/.test(x) && /DNS:kestrel-logistlcs\.com/.test(x) && /NIST CURVE: P-256/.test(x));
});

test("phish: intranet expires in 3 days, mail misses its intermediate, the C2 is self-signed", () => {
  const C = load(), db = phish(C);
  const i = C.check(db, "intranet.kestrel.lan");
  assert.strictEqual(i.days, 2);
  assert.ok(i.flags.some((f) => f.k === "soon" && f.lvl === "bad"));
  const m = C.sclient(db, "openssl s_client -connect mail.kestrel-logistics.com:443 -servername mail.kestrel-logistics.com");
  assert.strictEqual(m.code, 20);
  assert.ok(/verify error:num=21:unable to verify the first certificate/.test(m.text));
  assert.strictEqual(C.check(db, "cdn-update-check.net").code, 18);
  const w = C.sclient(db, "openssl s_client -connect www.kestrel-logistics.com:443 -servername www.kestrel-logistics.com -verify_hostname kestrel-logistlcs.com");
  assert.strictEqual(w.code, 62);
  assert.ok(/Name or service not known/.test(C.sclient(db, "openssl s_client -connect nosuch.example:443").text));
});

test("CT search finds the lookalikes, including the 1-for-l swap", () => {
  const C = load(), db = phish(C);
  const d = C.ctSearch(db, "kestrel").map((r) => r.domain);
  assert.ok(d.includes("kestrel-logistlcs.com") && d.includes("kestrel-logistics-billing.com") && d.includes("kestrellogistics.in") && d.length === 7);
});

test("small CA: root and intermediate, warnings, install and reconnect", () => {
  const C = load(), db = phish(C), ca = C.newCa();
  assert.ok(!C.caAct(db, ca, "inter").ok);
  assert.ok(C.caAct(db, ca, "root").ok && C.caAct(db, ca, "inter").ok);
  assert.ok(C.caAct(db, ca, "csr", { cn: "intranet.kestrel.lan", san: "intranet" }).ok);
  assert.ok(/root key/.test(C.caAct(db, ca, "sign", { cn: "intranet.kestrel.lan", by: "root", days: 397 }).msg));
  assert.ok(/200 days/.test(C.caAct(db, ca, "sign", { cn: "intranet.kestrel.lan", by: "inter", days: 1825 }).msg));
  const s = C.caAct(db, ca, "sign", { cn: "intranet.kestrel.lan", by: "inter", days: 397 });
  assert.ok(s.ok);
  const pub = C.caAct(db, ca, "install", { serial: s.serial, host: "www.kestrel-logistics.com" });
  assert.ok(pub.warn && /public site/.test(pub.msg));
  const r = C.caAct(db, ca, "install", { serial: s.serial, host: "intranet.kestrel.lan" });
  assert.ok(r.ok && r.r.ok && r.r.days === 397);
  assert.strictEqual(C.sclient(db, "openssl s_client -connect intranet.kestrel.lan:443 -servername intranet.kestrel.lan").code, 0);
  assert.ok(/Refused/.test(C.caAct(db, ca, "delroot", { retire: false }).msg));
  assert.ok(C.caAct(db, ca, "revoke", { serial: s.serial }).ok && C.check(db, "intranet.kestrel.lan").flags.some((f) => f.k === "revoked"));
});

test("every case's certs.txt loads with chains and no crash", () => {
  const C = load();
  for (const c of fs.readdirSync(CASES)) {
    const p = path.join(CASES, c, "net", "certs.txt");
    if (!fs.existsSync(p)) continue;
    const db = C.load(read(p), read(path.join(CASES, c, "net", "tls.json")), "", "");
    const hs = Object.keys(db.hosts);
    assert.ok(hs.length > 0, c);
    for (const h of hs) { const r = C.check(db, h); assert.ok(r && typeof r.days === "number", c + " " + h); assert.ok(/CONNECTED/.test(C.sclient(db, "openssl s_client -connect " + h + ":443 -servername " + h).text)); }
  }
});

test("the Sahyadri bench: one fine, four problems", () => {
  const C = load(), db = C.load("", read(path.join(ROOT, "source", "benches", "certs-sahyadri", "files", "tls.json")), "", "");
  const k = (h) => C.check(db, h + ".sahyadri.lan").flags.map((f) => f.k).join();
  assert.strictEqual(k("www"), "");
  assert.ok(k("results").includes("expired"));
  assert.ok(k("library").includes("name"));
  assert.ok(k("admissions").includes("chain"));
  assert.ok(k("admin").includes("self"));
});
