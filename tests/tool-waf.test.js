const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const THEME = path.join(ROOT, "source", "static", "assets", "theme");
const WAF = path.join(ROOT, "source", "static", "assets", "linux", "cases", "web01", "case", "waf");
const BENCH = path.join(ROOT, "source", "benches", "waf-kaveri", "files");

function load() {
  const sandbox = { console, URL, TextEncoder, TextDecoder, document: { currentScript: null }, localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const n of ["tools.js", "tool-waf.js"]) vm.runInContext(fs.readFileSync(path.join(THEME, n), "utf8"), sandbox);
  return sandbox.AayatTools.get("waf");
}
const good = () => fs.readFileSync(path.join(WAF, "good.log"), "utf8");
const attacks = () => fs.readFileSync(path.join(WAF, "attacks.log"), "utf8");
const UPLOAD = 'SecRule FILES "@rx \\.php\\d?$" "id:1001,phase:2,deny,status:403,log,msg:\'No PHP uploads\'"';

test("real syntax: errors in the ModSecurity style", () => {
  const W = load();
  assert.ok(/^Rules error\. File: my-rules\.conf\. Line: 1\. Column: 1\. Rules must have an ID/.test(W.parse('SecRule ARGS "@rx x" "phase:2,deny"').errors[0]));
  assert.ok(/Missing argument/.test(W.parse("SecRule ARGS").errors[0]));
  assert.ok(/Unknown variable: ARG/.test(W.parse('SecRule ARG "@rx x" "id:1"').errors[0]));
  assert.ok(/Failed to parse operator: @foo/.test(W.parse('SecRule ARGS "@foo x" "id:1"').errors[0]));
  assert.ok(/same id/.test(W.parse('SecRule ARGS "x" "id:1"\nSecRule ARGS "y" "id:1"').errors[0]));
  const ok = W.parse('SecRule REQUEST_FILENAME "@streq /checkout" \\\n  "id:1002,phase:1,pass,nolog,ctl:ruleRemoveTargetById=942490;ARGS:surname"');
  assert.strictEqual(ok.errors.length, 0);
  assert.strictEqual(ok.rules[0].ctl[0].id, "942490");
  assert.strictEqual(W.parse(W.base, "base-rules.conf").errors.length, 0);
});

test("paranoia 1: every web01 attack is caught except the upload, and no customer is blocked", () => {
  const W = load(), c = W.config("", 1);
  const a = W.replay(c, attacks(), "DetectionOnly"), g = W.replay(c, good(), "DetectionOnly");
  assert.strictEqual(a.n, 10);
  const missed = a.rows.filter((x) => !x.res.block).map((x) => x.req.path);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(missed)), ["/admin/upload"]);
  const login = a.rows.find((x) => x.req.path === "/login");
  assert.ok(login.res.hits.some((h) => h.id === "942100"));
  assert.strictEqual(g.n, 120);
  assert.strictEqual(g.blocked, 0);
  assert.strictEqual(a.rows[0].res.status, null);
});

test("paranoia 3 blocks O'Brien; an exclusion fixes that one argument only", () => {
  const W = load();
  const g = W.replay(W.config("", 3), good(), "DetectionOnly");
  assert.ok(g.blocked * 100 / g.n > 1);
  assert.ok(W.top(g)[0].rule.startsWith("942490"));
  assert.ok(g.rows.some((x) => x.res.block && /O'Brien/.test(x.req.args.map((p) => p[1]).join())));
  const ex = 'SecRuleUpdateTargetById 942490 "!ARGS:surname"';
  const g2 = W.replay(W.config(ex, 3), good(), "DetectionOnly");
  assert.ok(!g2.rows.some((x) => x.res.block && /O'Brien|D'Souza/.test(x.req.args.map((p) => p[1]).join())));
  assert.ok(W.inspect(W.config(ex, 3), W.quick("GET /shop?id=1%27"), "On").block);
});

test("the upload rule in blocking mode: 403 for img.php, the avatar still passes", () => {
  const W = load(), c = W.config(UPLOAD, 1);
  const a = W.replay(c, attacks(), "On"), g = W.replay(c, good(), "On");
  const up = a.rows.find((x) => x.req.path === "/admin/upload");
  assert.strictEqual(up.res.status, 403);
  assert.strictEqual(up.res.by, "1001");
  assert.strictEqual(a.blocked, 10);
  assert.strictEqual(g.blocked, 0);
  assert.ok(!W.inspect(c, W.quick("POST /account/avatar FILE:avatar=me.png"), "On").block);
});

test("detectors: union jack and select-a-size pass, real injection does not", () => {
  const W = load();
  for (const s of ["union jack cushion", "select a size guide", "O'Brien", "1=1 matching set", "Tea&Toast2026"]) assert.ok(!W.sqli(s), s);
  for (const s of ["12 UNION SELECT user,pass FROM users--", "admin'--", "7 AND SLEEP(5)", "x' or 'a'='a", "12'"]) assert.ok(W.sqli(s), s);
  assert.ok(W.xss("<script>alert(1)</script>") && !W.xss("Lovely fabric <3 will order again") && !W.xss("javascript for kids book"));
});

test("the Kaveri bench: three attacks, five tricky customers", () => {
  const W = load();
  const g = fs.readFileSync(path.join(BENCH, "good.log"), "utf8"), a = fs.readFileSync(path.join(BENCH, "attacks.log"), "utf8");
  const c1 = W.config("", 1);
  assert.strictEqual(W.replay(c1, a).n, 3);
  assert.strictEqual(W.replay(c1, g).n, 5);
  assert.strictEqual(W.replay(c1, g).blocked, 0);
  assert.strictEqual(W.replay(c1, a).blocked, 2);
  const c3 = W.config(UPLOAD, 3);
  assert.ok(W.replay(c3, g).blocked >= 2);
});
