const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const THEME = path.join(ROOT, "source", "static", "assets", "theme");
const S05 = path.join(ROOT, "source", "seminars", "s05-incident-response", "files");
const BENCH = path.join(ROOT, "source", "benches", "memory-champak", "files");

function load() {
  const store = new Map();
  const sandbox = { console, URL, TextEncoder, TextDecoder, document: { currentScript: null },
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const n of ["tools.js", "tool-proctree.js", "tool-edr.js", "tool-hex.js", "tool-ioc.js", "tool-disk.js", "tool-memory.js"]) vm.runInContext(fs.readFileSync(path.join(THEME, n), "utf8"), sandbox);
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

test("the saved Volatility output of seminar 5 works with no new evidence", () => {
  const M = load().get("memory");
  const img = M.captured(fs.readFileSync(path.join(S05, "captured", "volatility-eng-ws14.txt"), "utf8"), "captured/volatility-eng-ws14.txt");
  assert.strictEqual(img.host, "eng-ws14");
  assert.strictEqual(img.procs.length, 9);
  const px = img.procs.find((p) => p.pid === 6790);
  assert.strictEqual(px.ppid, 6344);
  assert.ok(px.cmdline.includes("WinUpdSvc"));
  assert.strictEqual(img.net[0].remote, "10.50.1.12:445");
  const out = M.run(img, "windows.pslist").text;
  assert.ok(out.startsWith("PID") && out.includes("px.exe") && out.includes("2026-11-06 23:19:50.000000"));
  assert.ok(M.run(img, "windows.malfind").bad);
});

test("seminar 5: the JSON image wins over the saved output, and the three challenges are answerable", () => {
  const T = load(), M = T.get("memory"), files = tree(S05), imgs = M.images(files);
  assert.strictEqual(imgs.length, 1);
  const img = imgs[0].img;
  const smb = img.net.filter((c) => c.remote === "10.50.1.12:445");
  assert.strictEqual(smb.length, 1);
  assert.strictEqual(smb[0].pid, 6790);
  assert.strictEqual(img.procs.find((p) => p.pid === 6790).ppid, 6344);
  assert.strictEqual(JSON.stringify(M.hidden(img)), "[6511]");
  assert.ok(!M.run(img, "windows.pslist").text.includes("6511"));
  assert.ok(M.run(img, "windows.psscan").text.includes("6511"));
  const outside = img.net.filter((c) => !/^(10\.|0\.0\.0\.0)/.test(c.remote));
  assert.strictEqual(JSON.stringify(outside.map((c) => c.pid)), "[6511]");
  const d = M.run(img, "windows.dumpfiles --pid 6790").dumps;
  assert.strictEqual(d.length, 1);
  assert.ok(/\\Users\\Public\\r\\px\.exe$/.test(M.confirm(files, "eng-ws14", d[0].sha256)));
  const fl = M.flags(img);
  assert.ok(fl[6630] && fl[6630].join(" ").includes("T1003.001"), "the EDR rules flag the lsass dump");
  assert.ok(M.run(img, "windows.malfind").text.includes("solidcad.exe"));
});

test("the plugin console: real names, refusals and errors", () => {
  const M = load().get("memory"), img = M.images(tree(S05))[0].img;
  assert.ok(M.run(img, "vol -f eng-ws14.raw windows.cmdline --pid 6630").text.includes("comsvcs.dll, MiniDump 724"));
  assert.ok(M.run(img, "windows.hashdump").refused);
  assert.ok(M.run(img, "windows.nothing").bad);
  assert.ok(M.run(img, "linux.bash").bad);
  assert.ok(M.run(img, "windows.netscan").text.split("\n")[0].startsWith("Offset"));
  assert.ok(M.run(img, "help").text.includes("windows.malfind"));
});

test("the Champak bench: one injected process, one honest oddity, the dump hash is in the intel", () => {
  const T = load(), M = T.get("memory"), files = tree(BENCH), img = M.images(files)[0].img;
  const mz = img.malfind.filter((m) => /^4d 5a/i.test(m.hex));
  assert.strictEqual(mz.length, 1);
  assert.strictEqual(mz[0].pid, 4402);
  const intel = T.get("ioc").intel(files);
  const d = M.run(img, "windows.malfind --pid 4402 --dump").dumps[0];
  assert.strictEqual(intel[d.sha256].verdict, "malicious");
  const honest = M.run(img, "windows.malfind --pid 2210 --dump").dumps[0];
  assert.ok(!intel[honest.sha256]);
  const bench = JSON.parse(fs.readFileSync(path.join(BENCH, "..", "bench.json"), "utf8"));
  assert.strictEqual(bench.program, "memory");
  assert.strictEqual(JSON.stringify(M.hidden(img)), "[4388]");
  assert.ok(M.run(img, "windows.cmdline --pid 4388").text.includes("Remittance_Advice_2241.js"));
  assert.ok(M.run(img, "windows.info").text.includes("2026-11-24 05:00:00"));
});
