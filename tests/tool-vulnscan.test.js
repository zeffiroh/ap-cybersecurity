const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const THEME = path.join(ROOT, "source", "static", "assets", "theme");
const CASES = path.join(ROOT, "source", "static", "assets", "linux", "cases");
const CHECKS = JSON.parse(fs.readFileSync(path.join(ROOT, "source", "static", "assets", "vulnscan", "checks.json"), "utf8"));

function load() {
  const store = new Map();
  const sandbox = { console, URL, TextEncoder, TextDecoder, document: { currentScript: null },
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const n of ["tools.js", "tool-firewall.js", "tool-harden.js", "tool-patch.js", "tool-vulnscan.js"]) vm.runInContext(fs.readFileSync(path.join(THEME, n), "utf8"), sandbox);
  return sandbox.AayatTools;
}

function caseFiles(id) {
  const base = path.join(CASES, id, "case"), out = {};
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else {
        const t = fs.readFileSync(p, "utf8");
        if (t.indexOf("\u0000") < 0) out[path.relative(base, p).split(path.sep).join("/")] = t;
      }
    }
  })(base);
  return out;
}

function web01(T) {
  const V = T.get("vulnscan");
  const files = caseFiles("web01");
  const hosts = V.parseHosts(fs.readFileSync(path.join(CASES, "web01", "net", "hosts.txt"), "utf8"));
  const creds = V.parseCreds(fs.readFileSync(path.join(CASES, "web01", "net", "scan_creds.txt"), "utf8"));
  const run = (type, where, targets) => V.scan(CHECKS, files, hosts, creds, { scope: V.scopeOf(targets || "10.0.0.0/24", hosts), excl: V.scopeOf("", hosts), type, where: where || "inside", when: "window" });
  return { V, files, hosts, creds, run };
}
const keys = (r) => r.found.map((f) => f.key);
const same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);

test("every check is well formed", () => {
  const T = load(), P = T.get("patch"), ids = new Set();
  for (const c of CHECKS.checks) {
    assert.ok(/^AV-\d{4}$/.test(c.id), c.id);
    assert.ok(!ids.has(c.id), "duplicate " + c.id);
    ids.add(c.id);
    if (c.vector) assert.doesNotThrow(() => P.parseVector(c.vector), c.id);
    for (const k of ["svc", "ver", "banner", "host"]) if (c.on[k]) assert.doesNotThrow(() => new RegExp(c.on[k], "i"), c.id + " " + k);
    for (const k of ["output", "fix", "fp", "title"]) assert.ok(c[k], c.id + " needs " + k);
  }
  assert.ok(CHECKS.checks.length >= 30);
});

test("versions compare like packages, not like text", () => {
  const V = load().get("vulnscan");
  assert.ok(V.vcmp("8.9p1", "9.8p1") < 0);
  assert.ok(V.vcmp("8.9p1", "8.5p1") > 0);
  assert.ok(V.vcmp("1.9.9", "1.9.5p2") > 0);
  assert.ok(V.vcmp("2.14.1", "2.15.0") < 0);
  assert.strictEqual(V.vcmp("8.9", "8.9.0"), 0);
});

test("a safe scan of web01's network finds the backdoor, the known-exploited upload bug and the OpenSSH banner match", () => {
  const { run } = web01(load());
  const r = run("safe");
  const ks = keys(r);
  assert.strictEqual(r.hosts.length, 4);
  assert.strictEqual(r.found.filter((f) => f.sev === "Critical").map((f) => f.key).join(), "AV-1401@10.0.0.5:31337");
  same(r.found.filter((f) => f.kev).map((f) => f.key), ["AV-1501@10.0.0.5:80", "AV-1501@10.0.0.5:443"]);
  assert.ok(r.found[0].kev, "known exploited sorts first");
  for (const k of ["AV-1001@10.0.0.5:22", "AV-1003@10.0.0.5:22", "AV-1105@10.0.0.5:443", "AV-1107@10.0.0.5:80", "AV-1001@10.0.0.9:22", "AV-1301@10.0.0.9:5432", "AV-1202@10.0.0.12:445", "AV-1203@10.0.0.12:3389", "AV-1101@10.0.0.1:80"]) assert.ok(ks.includes(k), k);
  assert.ok(!ks.some((k) => /198\.51|203\.0/.test(k)), "nothing outside scope");
  assert.ok(!ks.includes("AV-1003@10.0.0.9:22"), "no config for db01, so no password probe there");
  assert.strictEqual(r.notAffected.length, 0);
  assert.strictEqual(r.found.length, 18);
});

test("discovery runs no checks", () => {
  const { run } = web01(load());
  const r = run("discovery");
  assert.strictEqual(r.found.length, 0);
  assert.ok(r.log.some((l) => /31337\/tcp open/.test(l)));
});

test("a credentialed scan proves the OpenSSH back-port and finds what the network can't see", () => {
  const { run } = web01(load());
  const r = run("cred");
  const ks = keys(r);
  assert.ok(!ks.includes("AV-1001@10.0.0.5:22") && !ks.includes("AV-1001@10.0.0.9:22"));
  same(r.notAffected.map((x) => x.key).sort(), ["AV-1001@10.0.0.5:22", "AV-1001@10.0.0.9:22"]);
  const log4 = r.found.find((f) => f.key === "AV-2001@10.0.0.9:0");
  assert.ok(log4 && log4.sev === "Critical" && log4.kev && /log4j-core-2\.14\.1\.jar/.test(log4.out));
  assert.ok(ks.includes("AV-2002@10.0.0.12:0"));
  assert.ok(ks.includes("AV-2100:permitrootlogin@10.0.0.5:0"), "baseline items from the Hardening audit");
  assert.ok(!ks.some((k) => /^AV-2003/.test(k)), "sudo 1.9.9 is past the fix");
});

test("a fix made in the Hardening audit disappears on rescan", () => {
  const T = load(), K = T.kit, { files, run } = web01(T);
  const ssh = files["config/sshd_config"];
  K.shared("cfg", ssh, ssh.replace("PasswordAuthentication yes", "PasswordAuthentication no"));
  const r = run("safe");
  assert.ok(!keys(r).includes("AV-1003@10.0.0.5:22"));
  assert.ok(keys(r).includes("AV-1001@10.0.0.5:22"));
  K.shared("cfg", ssh, null);
  assert.ok(keys(run("safe")).includes("AV-1003@10.0.0.5:22"));
});

test("from the internet only what the edge firewall lets through is seen, and a firewall change shows on rescan", () => {
  const T = load(), K = T.kit, { files, run } = web01(T);
  let r = run("safe", "internet");
  assert.ok(r.found.length > 0 && r.found.every((f) => f.host.ip === "10.0.0.5" && [80, 443].includes(f.port) && f.internet));
  assert.ok(!keys(r).includes("AV-1401@10.0.0.5:31337"), "the backdoor port is filtered from outside");
  const rules = files["firewall/rules.txt"];
  K.shared("cfg", rules, rules.replace("allow tcp internet -> dmz:80,443", "allow tcp internet -> dmz:443"));
  r = run("safe", "internet");
  assert.ok(r.found.every((f) => f.port === 443));
});

test("findings sent to patch priority are ranked with the case's own list", () => {
  const T = load(), K = T.kit, { files } = web01(T), P = T.get("patch");
  const csv = "asset,id,title,vector,internet_facing,known_exploited,epss,fix,owner\nweb01,AV-1501,Uploaded files run as PHP (port 443),CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H,yes,yes,0.82,Fix,web team\n";
  K.shared("scan", K.caseKey(files), { csv });
  const sent = K.shared("scan", K.caseKey(files));
  const rows = P.list(Object.assign({}, files, { "scanner/sent-findings.csv": sent.csv }));
  const mine = rows.find((x) => x.file === "scanner/sent-findings.csv");
  assert.ok(mine && mine.prio === 1 && mine.cvss === 8.8);
});

test("scope parsing", () => {
  const { V, hosts } = web01(load());
  const s = V.scopeOf("10.0.0.1-9, db01, 203.0.113.7", hosts);
  same(s.bad, []);
  assert.ok(s.has("10.0.0.5") && s.has("10.0.0.9") && !s.has("10.0.0.12") && s.has("203.0.113.7"));
  assert.ok(!V.ours(hosts.find((h) => h.ip === "203.0.113.7"), {}));
  assert.ok(V.ours(hosts.find((h) => h.ip === "10.0.0.5"), {}));
  same(V.scopeOf("web99 10.0.0.0/33", hosts).bad, ["web99", "10.0.0.0/33"]);
});
