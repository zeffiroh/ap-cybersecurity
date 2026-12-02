const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const THEME = path.join(ROOT, "source", "static", "assets", "theme");
const S05 = path.join(ROOT, "source", "seminars", "s05-incident-response", "files");

function load() {
  const store = new Map();
  const sandbox = { console, URL, TextEncoder, TextDecoder, document: { currentScript: null },
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const n of ["tools.js", "tool-siem.js", "tool-timeline.js", "tool-hex.js", "tool-disk.js"]) vm.runInContext(fs.readFileSync(path.join(THEME, n), "utf8"), sandbox);
  return sandbox.AayatTools;
}

function s05() {
  const out = {};
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else {
        const t = fs.readFileSync(p, "utf8");
        if (t.indexOf("\u0000") < 0) out[path.relative(S05, p).split(path.sep).join("/")] = t;
      }
    }
  })(S05);
  return out;
}

test("the seminar 5 disk image loads with its host and time zone", () => {
  const D = load().get("disk"), imgs = D.images(s05());
  assert.strictEqual(imgs.length, 1);
  assert.strictEqual(imgs[0].img.host, "eng-ws14");
  assert.strictEqual(D.offsetOf(imgs[0].img), 330);
  assert.strictEqual(D.offsetOf({ tz: "India Standard Time" }), 330);
  assert.strictEqual(D.offsetOf({ tz: "UTC" }), 0);
});

test("only locker.exe has times that disagree, and its note says timestomping", () => {
  const D = load().get("disk"), img = D.images(s05())[0].img;
  const bad = img.files.filter((f) => D.stomped(f)).map((f) => f.path);
  assert.strictEqual(bad.join("|"), "C:\\Users\\Public\\r\\locker.exe");
  const f = img.files.find((x) => x.path.endsWith("locker.exe"));
  assert.ok(D.notes(f)[0].startsWith("Timestomping"));
  const it = D.items(img).find((x) => x.id === "eng-ws14|f:C:\\Users\\Public\\r\\locker.exe");
  assert.strictEqual(it.t, "2026-11-06T22:58:16Z", "a timestomped file is placed at its $FILE_NAME time");
});

test("the deleted lsass dump is flagged and the Startup script says it runs at every sign-in", () => {
  const D = load().get("disk"), img = D.images(s05())[0].img;
  const dmp = img.files.find((x) => x.path.endsWith("lsass.dmp"));
  const n = D.notes(dmp).join(" ");
  assert.ok(dmp.deleted && /Deleted/.test(n) && /sign-in secrets/.test(n));
  const st = D.notes(img.files.find((x) => x.path.endsWith("\\Startup\\WinUpdCheck.cmd"))).join(" ");
  assert.ok(/every sign-in/.test(st) && /any user can write to/.test(st));
  assert.strictEqual(D.notes(img.files.find((x) => x.path.endsWith("cmd.exe"))).length, 0);
});

test("the two Run keys are the company's own, and the only autostart in a user folder is the attacker's", () => {
  const D = load().get("disk"), img = D.images(s05())[0].img;
  const run = img.registry.filter((r) => /\\Run$/.test(r.key));
  assert.strictEqual(run.map((r) => r.name).join("|"), "SecurityHealth|SolidCAD Licence");
  const auto = img.files.filter((f) => /\\Start Menu\\Programs\\Startup\\/.test(f.path));
  assert.strictEqual(auto.length, 1);
  assert.ok(/locker\.exe --path D:\\Projects/.test(auto[0].content));
});

test("nothing on the disk needs a program that the EDR export doesn't show that night", () => {
  const files = s05(), img = load().get("disk").images(files)[0].img;
  const night = (t) => t >= "2026-11-06T20:14:40Z" && t <= "2026-11-07T01:10:00Z";
  assert.strictEqual(img.browser.filter((b) => night(b.time)).length, 0, "no msedge.exe ran that night, so no browsing");
  const ran = new Set(files["process.csv"].split("\n").slice(1).filter((l) => l.includes(",eng-ws14,")).map((l) => l.split(",")[5].replace(/"/g, "").split("\\").pop().toUpperCase()));
  for (const p of img.prefetch) for (const t of p.last.filter(night)) assert.ok(ran.has(p.exe), p.exe + " ran at " + t + " but isn't in process.csv");
});

test("the recycle bin entry, its content and the USN rename agree on 23:26:30", () => {
  const D = load().get("disk"), img = D.images(s05())[0].img;
  const rb = img.recycle.find((r) => r.original.endsWith("steps.ps1"));
  assert.strictEqual(rb.deleted, "2026-11-06T23:26:30Z");
  assert.ok(img.files.some((f) => f.path.endsWith("\\" + rb.file) && /Expand-Archive/.test(f.content)));
  assert.ok(img.usn.some((u) => u.time === rb.deleted && /RENAME_OLD_NAME/.test(u.reason) && u.file.endsWith("steps.ps1")));
});

test("the disk image agrees with the other seminar 5 evidence", () => {
  const files = s05(), img = load().get("disk").images(files)[0].img;
  const locker = img.files.find((x) => x.path.endsWith("locker.exe"));
  assert.ok(files["suspect/locker.strings.txt"].includes(locker.sha256), "locker.exe on eng-ws14 has the hash of the copy on fs02");
  assert.ok(files["eventlogs/eng-ws14-Sysmon.jsonl"].split("\n").some((l) => l.includes("2026-11-06T23:05:52Z") && l.includes("lsass.dmp")));
  assert.strictEqual(img.files.find((x) => x.path.endsWith("lsass.dmp")).si.b, "2026-11-06T23:05:52Z");
  assert.ok(files["process.csv"].includes("2026-11-06 22:58:12,eng-ws14") && img.files.find((x) => x.path.endsWith("r.zip")).si.b === "2026-11-06T22:58:14Z");
});

test("hash verification passes on the real image and fails on a changed copy", () => {
  const D = load().get("disk"), img = D.images(s05())[0].img;
  assert.ok(D.verify(img).ok);
  assert.ok(!D.verify(Object.assign({}, img, { now_sha256: "00" + img.sha256.slice(2) })).ok);
  assert.ok(!D.verify(Object.assign({}, img, { sha256: "" })).ok);
});

test("tags reach the merged timeline as disk:HOST and the SIEM ignores the image", () => {
  const T = load(), D = T.get("disk"), files = s05(), img = D.images(files)[0].img;
  const before = T.get("timeline").events(files);
  assert.ok(!before.some((e) => /disk\//.test(e.src)), "the image file isn't read as a log");
  const it = D.items(img).find((x) => x.id === "eng-ws14|rb:C:\\Users\\s.kale\\Desktop\\steps.ps1");
  T.kit.shared("disk", T.kit.caseKey(files), { tags: [it] });
  const after = T.get("timeline").events(files);
  assert.strictEqual(after.length, before.length + 1);
  const e = after.find((x) => x.src === "disk:eng-ws14");
  assert.strictEqual(new Date(e.t).toISOString(), "2026-11-06T23:26:30.000Z");
  assert.ok(/^Recycle Bin: s\.kale deleted/.test(e.raw));
  const i = after.indexOf(e);
  assert.ok(after[i - 1].t <= e.t && (i === after.length - 1 || after[i + 1].t >= e.t), "the tag sits in time order among the logs");
});

test("a case with no disk image gives no images", () => {
  const D = load().get("disk");
  assert.strictEqual(D.images({ "proxy.log": "x", "disk/notes.json": "{\"a\":1}" }).length, 0);
});

test("the Kanchan bench: every checked tag exists, the right tags pass and a decoy fails", () => {
  const D = load().get("disk"), dir = path.join(ROOT, "source", "benches", "disk-kanchan");
  const bench = JSON.parse(fs.readFileSync(path.join(dir, "bench.json"), "utf8"));
  const img = D.images({ "disk/dsn-lt07.json": fs.readFileSync(path.join(dir, "files", "disk", "dsn-lt07.json"), "utf8") })[0].img;
  const ids = new Set(D.items(img).map((x) => x.id));
  const checks = bench.fix.checks;
  for (const c of checks.filter((x) => x.at === "tags")) for (const id of [].concat(c.has || [], c.lacks || [])) assert.ok(ids.has(id), "no such item: " + id);
  const passes = (c, data) => {
    const list = (Array.isArray(data[c.at]) ? data[c.at] : []).map(String);
    if (c.has && !c.has.every((x) => list.includes(x))) return false;
    if (c.lacks && c.lacks.some((x) => list.includes(x))) return false;
    return true;
  };
  const right = [].concat(...checks.filter((c) => c.at === "tags" && c.has).map((c) => c.has));
  const good = { verified: ["dsn-lt07"], tags: right };
  assert.ok(checks.every((c) => passes(c, good)));
  const decoy = checks.find((c) => c.lacks).lacks[0];
  assert.ok(!checks.every((c) => passes(c, { verified: ["dsn-lt07"], tags: right.concat([decoy]) })));
  assert.ok(!checks.every((c) => passes(c, { verified: [], tags: right })));
  assert.strictEqual(img.files.filter((f) => D.stomped(f)).length, 0, "the bench has no timestomped files to confuse it");
  const lnk = img.files.find((f) => f.path.endsWith("price-list-2026.xlsx.lnk"));
  assert.ok(lnk.content.includes("Target: E:\\kanchan\\price-list-2026.xlsx") && lnk.content.includes("Volume label: TRAVEL"));
});

test("the insider, quietdns and phish cases each carry one disk image that agrees with their logs", () => {
  const D = load().get("disk"), CASES = path.join(ROOT, "source", "static", "assets", "linux", "cases");
  const want = { insider: ["eng-ws57", null], quietdns: ["fin-lt04", "msteams-update.exe"], phish: ["hr-pc07", "svchost-upd.exe"] };
  for (const [c, [host, stomp]] of Object.entries(want)) {
    const dir = path.join(CASES, c, "case"), files = {};
    for (const n of fs.readdirSync(path.join(dir, "disk"))) files["disk/" + n] = fs.readFileSync(path.join(dir, "disk", n), "utf8");
    const imgs = D.images(files);
    assert.strictEqual(imgs.length, 1, c);
    const img = imgs[0].img;
    assert.strictEqual(img.host, host);
    assert.ok(D.verify(img).ok);
    const st = img.files.filter((f) => D.stomped(f)).map((f) => f.path.split("\\").pop());
    assert.strictEqual(JSON.stringify(st), JSON.stringify(stomp ? [stomp] : []), c);
    for (const f of img.files) if (/^[a-z_]+\/[^\s]+\.[a-z]+$/i.test(f.content || "")) assert.ok(fs.existsSync(path.join(dir, f.content)), f.content);
  }
  const ins = D.images({ "disk/eng-ws57.json": fs.readFileSync(path.join(CASES, "insider", "case", "disk", "eng-ws57.json"), "utf8") })[0].img;
  const usb = fs.readFileSync(path.join(CASES, "insider", "case", "usb.log"), "utf8");
  assert.ok(ins.registry.some((r) => r.key.includes("4C530001230918112345")) && usb.includes("4C530001230918112345"));
});
