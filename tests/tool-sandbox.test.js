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
  for (const n of ["tools.js", "tool-hex.js", "tool-ioc.js", "tool-sandbox.js"]) vm.runInContext(fs.readFileSync(path.join(THEME, n), "utf8"), sandbox);
  return sandbox.AayatTools;
}
function tree(dir) {
  const out = {};
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else { const t = fs.readFileSync(p, "utf8"); if (t.indexOf("\u0000") < 0) out[path.relative(dir, p).split(path.sep).join("/")] = t; }
    }
  })(dir);
  return out;
}
const RIGHT = { os: "win10", time: 180, network: true, clicks: true };

test("phish: the docm run right shows the macro chain, the domain and agrees with the case", () => {
  const S = load().get("sandbox"), files = tree(path.join(CASES, "phish", "case"));
  const list = S.samples(files);
  const d = list.find((x) => x.name === "INV-30412.docm");
  assert.ok(d && list.some((x) => x.name === "svchost-upd.strings.txt" && !x.beh));
  const r = S.detonate(d.beh, RIGHT, {});
  assert.ok(r.full && r.verdict === "Malicious");
  assert.strictEqual(r.procs[1].image, "cmd.exe");
  assert.ok(r.dns.some((x) => x.q === "cdn-update-check.net" && x.a === "198.51.100.140"));
  const proc = files["process.csv"];
  for (const p of r.procs.slice(1, 4)) assert.ok(proc.includes(p.image.replace("svchost-upd.exe", "svchost-upd.exe")), p.image);
  assert.ok(files["suspect/svchost-upd.strings.txt"].includes(r.mutex[0]));
  const ioc = S.iocs(d.beh, r).map((x) => x.value);
  assert.ok(ioc.includes("ec6403a4f2d1847613e3a324e35b536c6114e288245b2ff94afaff3e6a074f37"));
});

test("wrong settings give a thin report that says why", () => {
  const S = load().get("sandbox"), d = S.samples(tree(path.join(CASES, "phish", "case"))).find((x) => x.beh);
  assert.ok(/no Office/.test(S.detonate(d.beh, { ...RIGHT, os: "win10bare" }).thin[0]));
  assert.ok(/Enable Content/.test(S.detonate(d.beh, { ...RIGHT, clicks: false }).thin[0]));
  const off = S.detonate(d.beh, { ...RIGHT, network: false });
  assert.ok(!off.full && off.dns.length === 0 && !off.procs.some((p) => p.image === "svchost-upd.exe"));
  assert.ok(/Linux|Windows/.test(S.detonate(d.beh, { ...RIGHT, os: "ubuntu" }).thin[0]));
});

test("blocking the domain stops the second stage on the rerun", () => {
  const S = load().get("sandbox"), d = S.samples(tree(path.join(CASES, "phish", "case"))).find((x) => x.beh);
  const r = S.detonate(d.beh, RIGHT, { "cdn-update-check.net": 1 });
  assert.ok(r.blockedHit && r.http.every((h) => /blocked/.test(h.status)));
  assert.ok(!r.procs.some((p) => p.image === "svchost-upd.exe"));
});

test("s05 locker needs its arguments; the bench has one malicious, one adware and one clean sample", () => {
  const S = load().get("sandbox");
  const s05 = S.samples(tree(path.join(ROOT, "source", "seminars", "s05-incident-response", "files")));
  const lk = s05.find((x) => x.name === "locker.exe");
  assert.ok(/arguments/.test(S.detonate(lk.beh, { os: "win10", time: 60 }).thin[0]));
  const ok = S.detonate(lk.beh, { os: "win10", time: 60, args: "--path D:\\Projects --note RESTORE-FILES.txt --ext .garnet-locked" });
  assert.ok(ok.full && ok.mutex[0] === "Global\\gpe-lk-0x51");
  const b = S.samples(tree(path.join(ROOT, "source", "benches", "sandbox-mogra", "files"))).filter((x) => x.beh);
  const v = {};
  for (const x of b) v[x.name] = S.detonate(x.beh, { os: "win10", time: 300, network: true, clicks: true }).verdict;
  assert.strictEqual(JSON.stringify(v), JSON.stringify({ "PDFeasy_Setup.exe": "Suspicious", "Shipping_Label_7731.js": "Malicious", "TallyPrime_Update_6.2.exe": "No threat seen" }));
  const js = b.find((x) => x.name === "Shipping_Label_7731.js");
  assert.ok(/sleeps about 150/.test(S.detonate(js.beh, { os: "win10", time: 60, network: true }).thin[0]));
});
