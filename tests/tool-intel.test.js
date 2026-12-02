const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const THEME = path.join(ROOT, "source", "static", "assets", "theme");
const CASES = path.join(ROOT, "source", "static", "assets", "linux", "cases");

function load() {
  const store = new Map();
  const sandbox = { console, URL, TextEncoder, TextDecoder, document: { currentScript: null },
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const n of ["tools.js", "tool-intel.js"]) vm.runInContext(fs.readFileSync(path.join(THEME, n), "utf8"), sandbox);
  return sandbox.AayatTools.get("intel");
}
function tree(dir, prefix) {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else { const t = fs.readFileSync(p, "utf8"); if (t.indexOf("\u0000") < 0) out[(prefix || "") + path.relative(dir, p).split(path.sep).join("/")] = t; }
    }
  })(dir);
  return out;
}
function phish() { return Object.assign(tree(path.join(CASES, "phish", "case")), tree(path.join(CASES, "phish", "net"), "net/")); }

test("kinds: hashes, IP, domain, URL and email", () => {
  const I = load();
  assert.strictEqual(I.kind("a".repeat(64)), "sha256");
  assert.strictEqual(I.kind("a".repeat(40)), "sha1");
  assert.strictEqual(I.kind("a".repeat(32)), "md5");
  assert.strictEqual(I.kind("198.51.100.9"), "ip");
  assert.strictEqual(I.kind("999.1.1.1"), "");
  assert.strictEqual(I.kind("http://kestrel-logistlcs.com/x"), "url");
  assert.strictEqual(I.kind("billing@kestrel-logistlcs.com"), "email");
  assert.strictEqual(I.kind("kestrel-logistlcs.com"), "domain");
});

test("phish: the lookalike is malicious from three sources, the URL and email lead to it", () => {
  const I = load(), db = I.load(phish());
  const r = I.lookup(db, "http://kestrel-logistlcs.com/invoices/INV-30412.docm");
  assert.strictEqual(r.value, "kestrel-logistlcs.com");
  assert.strictEqual(r.verdict, "Malicious");
  assert.strictEqual(r.first, "2026-10-30");
  assert.ok(r.sources.length >= 3 && r.sources.some((e) => e.source === "CERT-In advisory"));
  assert.ok(r.attack.includes("T1566.001"));
  assert.ok(/BUDGET NAMES|Budget Names/.test(r.item.whois));
  assert.strictEqual(I.lookup(db, "billing@kestrel-logistlcs.com").value, "kestrel-logistlcs.com");
});

test("the CDN address is shared, conflicting and refuses an easy block; a known good is refused", () => {
  const I = load(), db = I.load(phish());
  const cdn = I.lookup(db, "198.51.100.9");
  assert.ok(cdn.shared && cdn.sources.some((e) => e.stale));
  assert.ok(cdn.item.pdns.length >= 3);
  assert.ok(/FastEdge/.test(cdn.item.whois));
  assert.strictEqual(I.decide(cdn, "block", "").ok, false);
  const w = I.decide(cdn, "block", "a feed said so");
  assert.ok(!w.ok && w.warn && /shared infrastructure/.test(w.msg));
  assert.ok(I.decide(cdn, "none", "shared CDN, one old low report").ok);
  const good = I.lookup(db, "intranet.kestrel.lan");
  assert.ok(/Refused/.test(I.decide(good, "block", "x").msg));
  const old = I.lookup(db, "185.220.101.7");
  assert.ok(old.verdict.startsWith("Stale") && old.age > 90);
});

test("pivots: C2 domain to its IP and the payload hash, within two hops; blocks are only suggestions", () => {
  const I = load(), db = I.load(phish());
  const g = I.graph(db, "cdn-update-check.net").one.map((x) => x.value);
  assert.ok(g.includes("198.51.100.140") && g.includes("ec6403a4f2d1847613e3a324e35b536c6114e288245b2ff94afaff3e6a074f37"));
  const c2 = I.lookup(db, "cdn-update-check.net");
  const d = I.decide(c2, "block", "vendor feed 85, beacons in the proxy log");
  assert.ok(d.ok && /suggestion/.test(d.msg) && /Firewall/.test(d.to));
  const h = I.decide(I.lookup(db, "ec6403a4f2d1847613e3a324e35b536c6114e288245b2ff94afaff3e6a074f37"), "block", "known loader config");
  assert.ok(/EDR/.test(h.to));
  assert.ok(!I.share("RED", "chat").ok && I.share("AMBER", "report").ok);
  const n = I.note({ tlp: "AMBER", asof: db.asof, summary: "s", rows: [{ type: "domain", value: "cdn-update-check.net", verdict: "Malicious", act: "block", attack: ["T1071.001"] }] });
  assert.ok(n.startsWith("TLP:AMBER") && /T1071\.001/.test(n));
});

test("works on every existing intel.json", () => {
  const I = load();
  const dirs = ["phish", "web01", "quietdns", "trial"].map((c) => path.join(CASES, c, "case"))
    .concat(["s03-soc-triage", "s04-capstone-night-shift", "s08-cloud-devsecops"].map((s) => path.join(ROOT, "source", "seminars", s, "files")))
    .concat([path.join(ROOT, "source", "benches", "intel-chameli", "files")]);
  for (const d of dirs) {
    const db = I.load(tree(d));
    const known = Object.keys(db.map).filter((k) => db.map[k].entries.length);
    assert.ok(known.length > 0, d);
    for (const k of known) assert.ok(I.lookup(db, k).verdict !== "Unknown", d + " " + k);
  }
});

test("the Chameli bench: 4 bad, 3 stale, 2 shared, 3 clean", () => {
  const I = load(), db = I.load(tree(path.join(ROOT, "source", "benches", "intel-chameli", "files")));
  const keys = Object.keys(db.map).filter((k) => db.map[k].entries.length);
  assert.strictEqual(keys.length, 12);
  const r = keys.map((k) => I.lookup(db, k));
  const n = (f) => r.filter(f).length;
  assert.strictEqual(n((x) => x.verdict === "Malicious"), 4);
  assert.strictEqual(n((x) => x.verdict.startsWith("Stale")), 3);
  assert.strictEqual(n((x) => x.shared), 2);
  assert.strictEqual(n((x) => x.verdict === "Known good" && !x.shared), 3);
});
