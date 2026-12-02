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
  for (const n of ["tools.js", "tool-identity.js", "tool-directory.js"]) vm.runInContext(fs.readFileSync(path.join(THEME, n), "utf8"), sandbox);
  return sandbox.AayatTools.get("directory");
}
function tree(dir) {
  const out = {};
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(csv|json|txt)$/.test(e.name)) out[path.relative(dir, p).split(path.sep).join("/")] = fs.readFileSync(p, "utf8");
    }
  })(dir);
  return out;
}
const J = (x) => JSON.parse(JSON.stringify(x));
const insider = () => tree(path.join(CASES, "insider", "case", "identity"));

test("insider: users, nested groups, OUs and the GPO order", () => {
  const D = load(), d = D.load(insider());
  assert.strictEqual(d.domain, "halcyon.lan");
  assert.ok(Object.keys(d.users).length === 11 && d.computers["eng-ws57"] && d.computers["it-img01"]);
  assert.ok(D.memberOf(d, "p.iyer").includes("Domain-Admins"));
  assert.ok(D.people(d, "Domain-Admins").includes("p.iyer"));
  assert.deepStrictEqual(J(D.rsop(d, d.computers["eng-ws57"].ou, "C").order.map((x) => x.gpo)), ["Default Domain Policy", "Workstation baseline"]);
  assert.deepStrictEqual(J(D.blocked(d)), []);
  assert.ok(D.settings.length >= 40);
});

test("disable the leaver writes 4725 and explains why not delete; delete warns first", () => {
  const D = load(), d = D.load(insider());
  const r = D.act(d, "disable", { user: "r.menon" });
  assert.ok(r.ok && /^Disabled r\.menon\./.test(r.msg) && /don't delete/.test(r.msg) && /incident timeline/.test(r.msg));
  assert.strictEqual(d.log[0].EventID, 4725);
  assert.strictEqual(d.log[0].Data.TargetUserName, "r.menon");
  const x = D.act(d, "delete", { user: "j.rao" });
  assert.ok(!x.ok && x.warn && /can't be undone/.test(x.msg));
  assert.ok(D.act(d, "delete", { user: "j.rao" }, true).ok && !d.users["j.rao"]);
  assert.strictEqual(d.log[1].EventID, 4726);
});

test("service account warning, own account and last admin refusals", () => {
  const D = load(), d = D.load(insider());
  const w = D.act(d, "disable", { user: "svc-backup" });
  assert.ok(w.warn && /nightly backup/.test(w.msg) && /Rotate its password/.test(w.msg));
  assert.ok(/own account/.test(D.act(d, "disable", { user: "p.iyer" }).msg));
  assert.ok(/own admin rights/.test(D.act(d, "remove", { group: "Domain-Admins", member: "IT-Admins" }).msg));
  const r = D.act(d, "remove", { group: "Domain-Admins", member: "m.khan" });
  assert.ok(r.ok && d.log[0].EventID === 4729);
  const l = D.act(d, "remove", { group: "Repo-All-Read", member: "r.menon" });
  assert.ok(l.ok && d.log[1].EventID === 4733);
});

test("USB block at the root warns about the imaging PC; at Engineering it is Engineering only", () => {
  const D = load(), d = D.load(insider());
  const root = "DC=halcyon,DC=lan", eng = "OU=Engineering,OU=Workstations,DC=halcyon,DC=lan";
  assert.ok(D.act(d, "gponew", { gpo: "Engineering USB block" }).ok);
  assert.ok(D.act(d, "gposet", { gpo: "Engineering USB block", setting: "usball", value: "Enabled" }).ok);
  const w = D.act(d, "link", { gpo: "Engineering USB block", ou: root });
  assert.ok(w.warn && /it-img01/.test(w.msg));
  assert.ok(D.act(d, "link", { gpo: "Engineering USB block", ou: eng }).ok);
  assert.deepStrictEqual(J(D.blocked(d)), ["eng-ws31", "eng-ws57"]);
  assert.strictEqual(D.usbVerdict(d), "Engineering only");
  assert.ok(d.log.map((e) => e.EventID).join() === "5137,5136,5136");
  const W = D.load(insider());
  D.act(W, "gposet", { gpo: "Workstation baseline", setting: "usball", value: "Enabled" }, true);
  assert.strictEqual(D.usbVerdict(W), "partial");
});

test("enforced wins over lower links and block inheritance", () => {
  const D = load(), d = D.load(insider());
  const ws = "OU=Workstations,DC=halcyon,DC=lan", eng = "OU=Engineering,OU=Workstations,DC=halcyon,DC=lan";
  D.act(d, "gponew", { gpo: "Eng allow" });
  D.act(d, "gposet", { gpo: "Eng allow", setting: "usball", value: "Disabled" });
  D.act(d, "link", { gpo: "Eng allow", ou: eng });
  D.act(d, "gposet", { gpo: "Workstation baseline", setting: "usball", value: "Enabled" }, true);
  assert.strictEqual(D.rsop(d, eng, "C").settings.find((s) => s.id === "usball").gpo, "Eng allow");
  D.act(d, "enforce", { gpo: "Workstation baseline" });
  assert.strictEqual(D.rsop(d, eng, "C").settings.find((s) => s.id === "usball").gpo, "Workstation baseline");
  D.act(d, "enforce", { gpo: "Workstation baseline" });
  d.ous[eng].block = true;
  assert.ok(!D.rsop(d, eng, "C").settings.some((s) => s.id === "fw"));
  assert.ok(D.rsop(d, ws, "C").settings.some((s) => s.id === "fw"));
});

test("attack paths recompute after a fix", () => {
  const D = load(), d = D.load(insider());
  const before = D.reach(d);
  assert.ok(before.includes("k.das") && before.includes("m.khan") && before.includes("admin.old"));
  D.act(d, "remove", { group: "Domain-Admins", member: "m.khan" });
  D.act(d, "disable", { user: "admin.old" });
  D.act(d, "remove", { group: "Workstation-Admins", member: "k.das" });
  assert.deepStrictEqual(J(D.reach(d)), []);
});

test("the Neelgiri school bench: leaver, stale admin and a nested path", () => {
  const D = load(), d = D.load(tree(path.join(ROOT, "source", "benches", "directory-neelgiri", "files")));
  assert.strictEqual(Object.keys(d.users).length, 30);
  const r = D.reach(d);
  assert.deepStrictEqual(J(r), ["admin.ravi", "lab.hemant", "lab.sneha"]);
  assert.ok(D.memberOf(d, "lab.hemant").includes("Domain-Admins") && !d.groups["Domain-Admins"].members.includes("lab.hemant"));
  D.act(d, "remove", { group: "IT-Support", member: "Lab-Helpers" });
  D.act(d, "disable", { user: "admin.ravi" });
  D.act(d, "disable", { user: "t.dsouza" });
  assert.deepStrictEqual(J(D.reach(d)), []);
  assert.ok(D.act(d, "disable", { user: "svc-sims" }).warn);
});
