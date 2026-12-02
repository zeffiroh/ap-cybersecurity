(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var BASE = [
    'SecRule REQUEST_HEADERS:User-Agent "@pm sqlmap nikto nmap masscan dirbuster" "id:913100,phase:1,block,t:lowercase,msg:\'Security scanner in the User-Agent\',severity:CRITICAL,tag:\'paranoia-level/1\'"',
    'SecRule REQUEST_URI "@rx (?:\\.\\./|\\.\\.\\\\|%2e%2e%2f)" "id:930100,phase:1,block,t:lowercase,msg:\'Path traversal\',severity:CRITICAL,tag:\'paranoia-level/1\'"',
    'SecRule ARGS "@rx (?:[;|`]|\\$\\()\\s*(?:id|wget|curl|cat|crontab|sh|bash|nc|whoami)\\b|^(?:id|wget|curl|crontab|whoami|uname)(?:\\s|$)" "id:932100,phase:2,block,t:lowercase,msg:\'Unix command injection\',severity:CRITICAL,tag:\'paranoia-level/1\'"',
    'SecRule ARGS "@detectSQLi" "id:942100,phase:2,block,msg:\'SQL injection detected\',severity:CRITICAL,tag:\'paranoia-level/1\'"',
    'SecRule ARGS "@detectXSS" "id:941100,phase:2,block,t:htmlEntityDecode,msg:\'Cross-site scripting detected\',severity:CRITICAL,tag:\'paranoia-level/1\'"',
    'SecRule ARGS "@rx (?:[\\"\'`;=()].*){4,}" "id:942430,phase:2,block,msg:\'Restricted SQL character anomaly (args)\',severity:WARNING,tag:\'paranoia-level/2\'"',
    'SecRule ARGS "@rx ^.{41,}$" "id:920272,phase:2,block,msg:\'Very long argument\',severity:WARNING,tag:\'paranoia-level/3\'"',
    'SecRule ARGS "@rx \'" "id:942490,phase:2,block,msg:\'Single quote in an argument\',severity:CRITICAL,tag:\'paranoia-level/3\'"'
  ].join("\n");
  var STARTER = "# my-rules.conf: our own rules, loaded before the base rules.\n# Example: stop one parameter that must only be a number.\nSecRule ARGS:id \"!@rx ^[0-9]+$\" \"id:1000,phase:2,deny,status:403,log,msg:'Shop id must be a number'\"\n";
  var VARS = ["ARGS", "ARGS_GET", "ARGS_POST", "ARGS_NAMES", "REQUEST_URI", "REQUEST_FILENAME", "REQUEST_METHOD", "REQUEST_HEADERS", "REQUEST_BODY", "FILES", "FILES_NAMES", "REMOTE_ADDR"];
  var OPS = ["rx", "contains", "streq", "beginsWith", "endsWith", "pm", "detectSQLi", "detectXSS", "eq", "gt", "lt", "within", "ipMatch"];
  var TS = ["none", "lowercase", "urlDecode", "urlDecodeUni", "htmlEntityDecode", "compressWhitespace", "removeWhitespace", "trim"];
  var SCORE = { CRITICAL: 5, ERROR: 4, WARNING: 3, NOTICE: 2 };
  var LIMIT = 5;
  var CSS = ".wf-box textarea{width:100%;min-height:170px;font:12px/1.4 ui-monospace,Consolas,monospace}.wf-box .wf-b{color:#a11;font-weight:bold}.wf-box .wf-ok{color:#1a7a3a;font-weight:bold}" +
    ".wf-box .wf-m{font:12px ui-monospace,Consolas,monospace;word-break:break-all}.wf-box .wf-cnt{display:flex;gap:16px;margin:6px 0}.wf-box .wf-cnt b{font-size:20px;display:block}.wf-box pre.wf-base{max-height:160px;overflow:auto;background:#f6f6f6;border:1px solid #ccc;padding:6px;font-size:11px;white-space:pre-wrap}";

  function dec(s) { try { return decodeURIComponent(String(s).replace(/\+/g, " ")); } catch (e) { return String(s); } }
  function form(s, into, list) {
    String(s || "").split("&").forEach(function (kv) { if (!kv) return; var i = kv.indexOf("="), k = dec(i < 0 ? kv : kv.slice(0, i)), v = i < 0 ? "" : dec(kv.slice(i + 1)); into.push([k, v]); if (list) list.push([k, v]); });
  }
  function request(line) {
    var m = /^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) (\S+)[^"]*" (\d{3}) \S+ "[^"]*" "([^"]*)"(?: "([^"]*)")?/.exec(String(line || "").trim());
    if (!m) return null;
    var uri = m[4], q = uri.indexOf("?"), body = m[7] && m[7] !== "-" ? m[7] : "", r = { ip: m[1], time: m[2], method: m[3], uri: uri, path: q < 0 ? uri : uri.slice(0, q), ua: m[6], body: body, get: [], post: [], args: [], files: [], line: line };
    form(q < 0 ? "" : uri.slice(q + 1), r.args, r.get);
    if (/^FILE:/.test(body)) body.slice(5).split("&").forEach(function (kv) { var i = kv.indexOf("="); r.files.push([kv.slice(0, i), kv.slice(i + 1)]); });
    else form(body, r.args, r.post);
    return r;
  }
  function quick(text) {
    var m = /^\s*(GET|POST|PUT|DELETE|HEAD)\s+(\S+)(?:\s+(.+))?$/i.exec(String(text || ""));
    if (!m) return null;
    return request('127.0.0.1 - - [01/Dec/2026:00:00:00 +0000] "' + m[1].toUpperCase() + " " + m[2] + ' HTTP/1.1" 200 0 "-" "Mozilla/5.0" "' + (m[3] || "-").replace(/"/g, "%22") + '"');
  }

  function sqli(v) {
    var s = String(v).toLowerCase();
    return /union(?:\s|\/\*.*?\*\/)+(?:all\s+)?select\b/.test(s) || /['"`]\s*(?:or|and|\|\||&&)\s*['"\w]+\s*(?:=|like|<|>)/.test(s) || /['"`]\s*(?:--|#|\/\*)/.test(s) ||
      /\b(?:or|and)\s+\d+\s*=\s*\d+/.test(s) || /;\s*(?:drop|delete|insert|update|shutdown|exec)\s/.test(s) || /\b(?:sleep|benchmark|pg_sleep)\s*\(/.test(s) || /^\s*\d+\s*['"`]\s*$/.test(s) || /\bwaitfor\s+delay\b/.test(s);
  }
  function xss(v) { return /<\s*script\b|javascript\s*:|\bon(?:error|load|mouseover|focus|click)\s*=|<\s*(?:svg|iframe|img|body)\b[^>]*(?:on\w+|src)\s*=/i.test(String(v)); }
  function tf(v, ts) {
    ts.forEach(function (t) {
      if (t === "lowercase") v = v.toLowerCase();
      else if (t === "urlDecode" || t === "urlDecodeUni") v = dec(v);
      else if (t === "htmlEntityDecode") v = v.replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#0*39;|&apos;/gi, "'").replace(/&amp;/gi, "&");
      else if (t === "compressWhitespace") v = v.replace(/\s+/g, " ");
      else if (t === "removeWhitespace") v = v.replace(/\s+/g, "");
      else if (t === "trim") v = v.trim();
    });
    return v;
  }

  function tokens(s) {
    var out = [], i = 0;
    while (i < s.length) {
      while (i < s.length && /\s/.test(s[i])) i++;
      if (i >= s.length) break;
      if (s[i] === '"') {
        var j = i + 1, t = "";
        while (j < s.length && s[j] !== '"') { if (s[j] === "\\" && s[j + 1] === '"') { t += '"'; j += 2; } else t += s[j++]; }
        if (j >= s.length) return { error: "Unterminated quote" };
        out.push(t); i = j + 1;
      } else { var k = i; while (k < s.length && !/\s/.test(s[k])) k++; out.push(s.slice(i, k)); i = k; }
    }
    return { list: out };
  }
  function actions(s) {
    var out = [], cur = "", q = false;
    for (var i = 0; i < s.length; i++) { var c = s[i]; if (c === "'") q = !q; if (c === "," && !q) { out.push(cur.trim()); cur = ""; } else cur += c; }
    if (cur.trim()) out.push(cur.trim());
    return out.map(function (a) { var i = a.indexOf(":"); return i < 0 ? [a, ""] : [a.slice(0, i).trim(), a.slice(i + 1).trim().replace(/^'(.*)'$/, "$1")]; });
  }
  function parse(text, file) {
    var src = String(text || "").replace(/\r/g, "").split("\n"), rules = [], errors = [], updates = [], engine = "", buf = "", start = 0;
    function err(line, m) { errors.push("Rules error. File: " + (file || "my-rules.conf") + ". Line: " + line + ". Column: 1. " + m); }
    src.forEach(function (l, n) {
      if (!buf) start = n + 1;
      if (/\\\s*$/.test(l)) { buf += l.replace(/\\\s*$/, " "); return; }
      var s = (buf + l).trim(); buf = "";
      if (!s || s[0] === "#") return;
      var tk = tokens(s);
      if (tk.error) { err(start, tk.error); return; }
      var t = tk.list, d = t[0];
      if (d === "SecRuleEngine") { if (!/^(On|Off|DetectionOnly)$/.test(t[1] || "")) err(start, "Invalid input: SecRuleEngine takes On, Off or DetectionOnly"); else engine = t[1]; return; }
      if (d === "SecRuleUpdateTargetById") {
        if (t.length < 3) { err(start, "Missing argument"); return; }
        t[2].split("|").forEach(function (x) { if (x[0] === "!") updates.push({ id: t[1], target: x.slice(1) }); });
        return;
      }
      if (d === "SecRuleRemoveById") { if (!t[1]) err(start, "Missing argument"); else updates.push({ id: t[1], target: "*" }); return; }
      if (d !== "SecRule") { err(start, "Invalid command: " + d); return; }
      if (t.length < 3) { err(start, "Missing argument. SecRule takes VARIABLES \"OPERATOR\" \"ACTIONS\""); return; }
      var rule = { line: start, vars: [], not: [], neg: false, op: "rx", arg: "", ts: [], id: "", phase: 2, act: "pass", status: 403, msg: "", sev: "", pl: 0, ctl: [], text: s, file: file || "my-rules.conf" };
      var bad = "";
      t[1].split("|").forEach(function (v) {
        var ex = v[0] === "!", x = ex ? v.slice(1) : v, i = x.indexOf(":"), name = i < 0 ? x : x.slice(0, i), sel = i < 0 ? "" : x.slice(i + 1);
        if (VARS.indexOf(name) < 0) { bad = bad || "Unknown variable: " + name; return; }
        (ex ? rule.not : rule.vars).push({ name: name, sel: sel });
      });
      var o = t[2], mm = /^(!?)@(\w+)\s?([\s\S]*)$/.exec(o);
      if (mm) { rule.neg = !!mm[1]; rule.op = mm[2]; rule.arg = mm[3]; } else { rule.neg = o[0] === "!"; rule.arg = rule.neg ? o.slice(1) : o; }
      if (OPS.indexOf(rule.op) < 0) bad = bad || "Failed to parse operator: @" + rule.op;
      if (rule.op === "rx") { try { rule.re = new RegExp(rule.arg); } catch (e) { bad = bad || "Failed to compile the regular expression: " + rule.arg; } }
      actions(t[3] || "").forEach(function (a) {
        var k = a[0], v = a[1];
        if (k === "id") rule.id = v; else if (k === "phase") rule.phase = +v || 2; else if (/^(deny|block|pass|allow|drop)$/.test(k)) rule.act = k === "drop" ? "deny" : k;
        else if (k === "status") rule.status = +v || 403; else if (k === "msg") rule.msg = v; else if (k === "severity") rule.sev = v.toUpperCase();
        else if (k === "t") { if (TS.indexOf(v) < 0) bad = bad || "Unknown transformation: " + v; else if (v === "none") rule.ts = []; else rule.ts.push(v); }
        else if (k === "tag") { var p = /paranoia-level\/(\d)/.exec(v); if (p) rule.pl = +p[1]; }
        else if (k === "ctl") { var c = /^ruleRemoveTargetById=(\d+);(.+)$/.exec(v); if (c) rule.ctl.push({ id: c[1], target: c[2] }); else if (/^ruleRemoveById=(\d+)$/.test(v)) rule.ctl.push({ id: v.split("=")[1], target: "*" }); else bad = bad || "Unsupported ctl: " + v; }
        else if (!/^(log|nolog|auditlog|noauditlog|capture|chain|rev|ver|maturity|accuracy|setvar|logdata|multiMatch)$/.test(k)) bad = bad || "Unknown action: " + k;
      });
      if (!rule.id) bad = bad || "Rules must have an ID. File: " + (file || "my-rules.conf");
      if (bad) { err(start, bad); return; }
      if (rules.some(function (r) { return r.id === rule.id; })) { err(start, "Found another rule with the same id: " + rule.id); return; }
      rules.push(rule);
    });
    return { rules: rules, errors: errors, updates: updates, engine: engine };
  }

  function values(req, v) {
    var pairs = [];
    function sel(list) { return list.filter(function (p) { if (!v.sel) return true; if (v.sel[0] === "/") { try { return new RegExp(v.sel.slice(1, -1), "i").test(p[0]); } catch (e) { return false; } } return p[0].toLowerCase() === v.sel.toLowerCase(); }); }
    if (v.name === "ARGS") pairs = sel(req.args).map(function (p) { return ["ARGS:" + p[0], p[1], p[0]]; });
    else if (v.name === "ARGS_GET") pairs = sel(req.get).map(function (p) { return ["ARGS_GET:" + p[0], p[1], p[0]]; });
    else if (v.name === "ARGS_POST") pairs = sel(req.post).map(function (p) { return ["ARGS_POST:" + p[0], p[1], p[0]]; });
    else if (v.name === "ARGS_NAMES") pairs = req.args.map(function (p) { return ["ARGS_NAMES:" + p[0], p[0], p[0]]; });
    else if (v.name === "FILES") pairs = sel(req.files).map(function (p) { return ["FILES:" + p[0], p[1], p[0]]; });
    else if (v.name === "FILES_NAMES") pairs = req.files.map(function (p) { return ["FILES_NAMES:" + p[0], p[0], p[0]]; });
    else if (v.name === "REQUEST_URI") pairs = [["REQUEST_URI", req.uri]];
    else if (v.name === "REQUEST_FILENAME") pairs = [["REQUEST_FILENAME", req.path]];
    else if (v.name === "REQUEST_METHOD") pairs = [["REQUEST_METHOD", req.method]];
    else if (v.name === "REQUEST_BODY") pairs = [["REQUEST_BODY", req.body]];
    else if (v.name === "REMOTE_ADDR") pairs = [["REMOTE_ADDR", req.ip]];
    else if (v.name === "REQUEST_HEADERS") pairs = !v.sel || /^user-agent$/i.test(v.sel) ? [["REQUEST_HEADERS:User-Agent", req.ua]] : [];
    return pairs;
  }
  function test(rule, val) {
    var a = rule.arg, s = String(val), ok;
    if (rule.op === "rx") ok = rule.re.test(s);
    else if (rule.op === "contains") ok = s.indexOf(a) >= 0;
    else if (rule.op === "streq") ok = s === a;
    else if (rule.op === "beginsWith") ok = s.indexOf(a) === 0;
    else if (rule.op === "endsWith") ok = a.length <= s.length && s.slice(-a.length) === a;
    else if (rule.op === "pm") ok = a.split(/\s+/).filter(Boolean).some(function (w) { return s.toLowerCase().indexOf(w.toLowerCase()) >= 0; });
    else if (rule.op === "within") ok = a.indexOf(s) >= 0;
    else if (rule.op === "detectSQLi") ok = sqli(s);
    else if (rule.op === "detectXSS") ok = xss(s);
    else if (rule.op === "eq") ok = +s === +a; else if (rule.op === "gt") ok = +s > +a; else if (rule.op === "lt") ok = +s < +a;
    else if (rule.op === "ipMatch") ok = a.split(",").some(function (x) { return s === x.trim() || x.indexOf("/") > 0 && s.indexOf(x.split("/")[0].split(".").slice(0, Math.floor(+x.split("/")[1] / 8)).join(".") + ".") === 0; });
    return rule.neg ? !ok : ok;
  }
  function config(userText, pl) {
    var u = parse(userText, "my-rules.conf"), b = parse(BASE, "base-rules.conf");
    var rules = u.rules.concat(b.rules.filter(function (r) { return r.pl <= (pl || 1); }));
    rules = rules.map(function (r, i) { return { r: r, i: i }; }).sort(function (x, y) { return x.r.phase - y.r.phase || x.i - y.i; }).map(function (x) { return x.r; });
    return { rules: rules, updates: u.updates, errors: u.errors, engine: u.engine, pl: pl || 1, user: u.rules };
  }
  function removed(list, id, name) { return list.some(function (x) { return x.id === id && (x.target === "*" || x.target.toUpperCase() === name.toUpperCase() || x.target.toUpperCase() === name.split(":")[0].toUpperCase()); }); }
  function inspect(conf, req, engine) {
    var hits = [], score = 0, deny = null, ctl = conf.updates.slice(), allow = false;
    conf.rules.forEach(function (r) {
      if (deny || allow) return;
      var vs = [];
      r.vars.forEach(function (v) { vs = vs.concat(values(req, v)); });
      vs = vs.filter(function (p) { return !r.not.some(function (n) { return p[0].toUpperCase() === (n.name + (n.sel ? ":" + n.sel : "")).toUpperCase() || !n.sel && p[0].split(":")[0] === n.name; }) && !removed(ctl, r.id, p[0]); });
      if (r.vars.some(function (v) { return /^ARGS/.test(v.name) && v.sel; }) && !vs.length && r.neg) return;
      var hit = null;
      vs.some(function (p) { var v = tf(String(p[1]), r.ts); if (test(r, v)) { hit = { target: p[0], value: p[1] }; return true; } return false; });
      if (!hit) return;
      if (r.ctl.length) ctl = ctl.concat(r.ctl);
      var sc = r.act === "block" ? (SCORE[r.sev] || 0) : 0;
      score += sc;
      hits.push({ id: r.id, msg: r.msg, target: hit.target, value: hit.value, act: r.act, score: sc, file: r.file });
      if (r.act === "deny") deny = { id: r.id, status: r.status };
      if (r.act === "allow") allow = true;
    });
    var block = !!deny || !allow && score >= LIMIT;
    var e = engine || conf.engine || "DetectionOnly";
    return { hits: hits, score: score, block: block && e !== "Off", status: block && e === "On" ? (deny ? deny.status : 403) : null, by: deny ? deny.id : block ? "anomaly score " + score + " (limit " + LIMIT + ")" : "", engine: e };
  }
  function replay(conf, lines, engine) {
    var reqs = String(lines || "").split(/\r?\n/).map(request).filter(Boolean);
    var rows = reqs.map(function (q) { return { req: q, res: inspect(conf, q, engine) }; });
    return { rows: rows, n: rows.length, blocked: rows.filter(function (x) { return x.res.block; }).length };
  }
  function top(rep, k) {
    var by = {};
    rep.rows.filter(function (x) { return x.res.block; }).forEach(function (x) { var id = x.res.hits.map(function (h) { return h.id + " " + h.target; })[0] || "?"; (by[id] = by[id] || []).push(x.req.method + " " + x.req.uri); });
    return Object.keys(by).sort(function (a, b) { return by[b].length - by[a].length; }).slice(0, k || 3).map(function (id) { return { rule: id, n: by[id].length, example: by[id][0] }; });
  }

  function mount(el, ctx) {
    K.css("tool-waf-css", CSS);
    var files = {}, good = "", attacks = "", last = { good: null, attacks: null }, checked = false, warnedOn = false, warnedFp = false, sv = F0();
    function F0() { return (ctx.saved) || {}; }
    var F = K.frame(el, ctx, {
      title: "WAF rules", cls: "wf-box",
      body: '<div class="tl-row"><label>Mode <select data-r="engine"><option value="DetectionOnly">Detection only</option><option value="On">Blocking</option><option value="Off">Off</option></select></label>' +
        '<label>Paranoia level <select data-r="pl"><option>1</option><option>2</option><option>3</option></select></label><span data-r="state"></span></div>' +
        '<div class="tl-tabs"><button type="button" data-t="rules" class="on">Rules</button><button type="button" data-t="rep">Replay</button><button type="button" data-t="try">Test a request</button><button type="button" data-t="ex">Exclusions</button><button type="button" data-t="exp">Export</button></div>' +
        '<div data-r="rules"><textarea data-r="text" spellcheck="false"></textarea><div class="tl-row"><button type="button" class="btn dark" data-r="chk">Check syntax and load</button></div><div data-r="errs"></div><details><summary>Base rules (read only)</summary><pre class="wf-base" data-r="base"></pre></details></div>' +
        '<div data-r="rep" hidden><div class="tl-row"><label>Traffic <select data-r="src"><option value="good">good.log: real customers</option><option value="attacks">attacks.log: known attacks</option></select></label><button type="button" class="btn dark" data-r="replay">Replay</button></div><div class="wf-cnt" data-r="cnt"></div><div data-r="out"></div></div>' +
        '<div data-r="try" hidden><div class="tl-row"><label class="tl-grow">Request <input data-r="req" placeholder="POST /login user=admin%27--&amp;pass=x"></label><button type="button" class="btn dark" data-r="send">Send through the WAF</button></div><div data-r="tout"></div></div>' +
        '<div data-r="ex" hidden><p>Exclude one argument from one rule instead of lowering the paranoia level for everything.</p><div class="tl-row"><label>Rule id <input data-r="exid" size="8" placeholder="942490"></label><label>Argument <input data-r="exarg" size="12" placeholder="surname"></label><button type="button" class="btn" data-r="exadd">Add exclusion</button></div><div data-r="exlist"></div></div>' +
        '<div data-r="exp" hidden><label>Change note<textarea data-r="cn"></textarea></label><div class="tl-row"><button type="button" class="btn" data-r="fill">Fill the change note</button><button type="button" class="btn" data-r="dl">Download my-rules.conf</button><button type="button" class="btn" data-r="dln">Download the note</button></div></div>',
      actions: '<button type="button" class="btn dark" data-r="done">Save my rules</button>',
      showLabel: "Show the recorded rule",
      show: function (a) { if (a.rule) F.msg("Recorded: " + a.rule); }
    });
    var conf = null;
    function engine() { return F.r("engine").value; }
    function pl() { return +F.r("pl").value || 1; }
    function load() {
      conf = config(F.r("text").value, pl());
      F.r("errs").innerHTML = conf.errors.length ? conf.errors.map(function (e) { return '<p class="wf-b wf-m">' + K.esc(e) + "</p>"; }).join("") : '<p class="wf-ok">Syntax OK: ' + conf.user.length + " rule" + (conf.user.length === 1 ? "" : "s") + " of ours, " + (conf.rules.length - conf.user.length) + " base rules at paranoia level " + pl() + ".</p>";
      if (conf.engine && conf.engine !== engine()) F.r("engine").value = conf.engine;
      F.r("state").innerHTML = " <small>" + (engine() === "On" ? "<b>Blocking</b>" : engine() === "Off" ? "Off" : "Detection only: logs what it would block") + "</small>";
      exList();
      F.remember({ text: F.r("text").value, engine: engine(), pl: pl() });
      return conf;
    }
    function exclusions() {
      var out = [];
      (conf ? conf.updates : []).forEach(function (u) { if (u.target !== "*") out.push(u.id + ";" + u.target); });
      (conf ? conf.user : []).forEach(function (r) { r.ctl.forEach(function (c) { if (c.target !== "*") out.push(c.id + ";" + c.target); }); });
      return out;
    }
    function exList() { var x = exclusions(); F.r("exlist").innerHTML = x.length ? "<p>In force: " + x.map(function (e) { return '<code class="wf-m">' + K.esc(e) + "</code>"; }).join(", ") + "</p>" : "<p>No exclusions yet.</p>"; }
    function show(t) {
      el.querySelectorAll(".tl-tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-t") === t); });
      ["rules", "rep", "try", "ex", "exp"].forEach(function (k) { F.r(k).hidden = k !== t; });
    }
    function counters() {
      var a = last.attacks, g = last.good;
      F.r("cnt").innerHTML = "<div><b>" + (a ? a.blocked + " of " + a.n : "-") + "</b>attacks stopped</div><div><b class=\"" + (g && g.blocked ? "wf-b" : "") + "\">" + (g ? g.blocked + " of " + g.n : "-") + "</b>customers blocked</div>";
    }
    function table(rep) {
      return '<div class="tl-scroll"><table class="tl-table"><tr><th>Request</th><th>Matched rules</th><th>Score</th><th>Result</th></tr>' + rep.rows.map(function (x) {
        var r = x.res;
        return '<tr><td class="wf-m">' + K.esc(x.req.method + " " + x.req.uri) + (x.req.body ? "<br><small>" + K.esc(x.req.body) + "</small>" : "") + "</td><td>" + r.hits.map(function (h) { return "<b>" + K.esc(h.id) + "</b> " + K.esc(h.msg) + " <small>(" + K.esc(h.target) + ")</small>"; }).join("<br>") +
          "</td><td>" + r.score + "</td><td>" + (r.block ? '<span class="wf-b">' + (r.status ? r.status + " blocked" : "would block") + "</span>" : "passes") + "</td></tr>";
      }).join("") + "</table></div>";
    }
    function doReplay(src) {
      if (!load() || conf.errors.length) { F.msg("Fix the rule errors first.", true); show("rules"); return null; }
      var text = src === "good" ? good : attacks;
      if (!text) { F.msg("No " + src + ".log in this case.", true); return null; }
      var rep = replay(conf, text, engine());
      rep.engine = engine();
      last[src] = rep;
      if (src === "good" && engine() === "DetectionOnly") checked = true;
      F.r("out").innerHTML = table(rep);
      counters();
      var pct = rep.n ? rep.blocked * 100 / rep.n : 0, label = engine() === "On" ? "blocking" : engine() === "Off" ? "off" : "detection only";
      if (src === "good" && pct > 1) {
        F.msg("Wait. " + rep.blocked + " of " + rep.n + " customer requests (" + pct.toFixed(1) + "%) would be blocked. Top false positives: " + top(rep).map(function (t) { return t.rule + " (" + t.n + ", e.g. " + t.example + ")"; }).join("; ") + ". Add an exclusion for that rule and argument, not a lower paranoia level for everything.", true);
      } else F.msg("Replay (" + label + ") of " + src + ".log: " + rep.blocked + " of " + rep.n + (src === "good" ? " customer requests blocked." : " attacks " + (engine() === "On" ? "blocked with 403." : "would be blocked.")) + (src === "attacks" ? " " + rep.rows.filter(function (x) { return /login/.test(x.req.path); }).map(function (x) { return "Login bypass: " + (x.res.hits.map(function (h) { return h.id; }).join(", ") || "not caught"); }).join("") : ""));
      return rep;
    }
    function state() {
      var a = last.attacks, g = last.good, up = a && a.rows.filter(function (x) { return x.req.files.some(function (f) { return /\.php\d?$/i.test(f[1]); }); })[0];
      var upBlocked = !!(up && up.res.block && a.engine === "On"), fp = g ? g.blocked : null;
      return { engine: engine(), pl: pl(), errors: conf ? conf.errors.length : 0, custom_ids: conf ? conf.user.map(function (r) { return r.id; }) : [], exclusions: exclusions(),
        stopped: a ? a.blocked : null, attacks: a ? a.n : null, fp: fp, good: g ? g.n : null, upload_blocked: upBlocked,
        proof: upBlocked && g && g.engine === "On" && fp === 0 ? "upload blocked, 0 customers blocked" : "", rule: conf ? conf.user.map(function (r) { return r.text; }).join("\n") : "", blank: ["custom_ids"] };
    }
    function note() {
      var s = state();
      return "Change note: WAF rules for the shop\n\nWhat: " + s.custom_ids.length + " rule(s) of ours (" + s.custom_ids.join(", ") + "), base rules at paranoia level " + s.pl + ", mode " + s.engine + "." + (s.exclusions.length ? " Exclusions: " + s.exclusions.join(", ") + "." : "") +
        "\nWhy: a virtual patch while the code is fixed. The finding stays open until the code is fixed.\nHow tested: replayed attacks.log (" + (s.stopped == null ? "not run" : s.stopped + " of " + s.attacks + " stopped") + ") and good.log (" + (s.fp == null ? "not run" : s.fp + " of " + s.good + " customers blocked") + ").\nRollback: set SecRuleEngine DetectionOnly, or remove the rule ids above and reload.\n";
    }
    el.querySelector(".tl-tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-t]"); if (b) show(b.getAttribute("data-t")); });
    F.r("text").addEventListener("input", function () { checked = false; });
    F.r("pl").addEventListener("change", function () { checked = false; warnedFp = false; load(); F.msg("Paranoia level " + pl() + ": " + (pl() === 1 ? "few false positives." : pl() === 2 ? "more rules, some false positives." : "strict: expect false positives on names and long fields; replay good.log.")); });
    F.r("engine").addEventListener("change", function () {
      if (engine() === "On" && !checked && !warnedOn) { warnedOn = true; F.r("engine").value = "DetectionOnly"; load(); F.msg("Wait. You haven't replayed good.log in Detection only since your last change. Blocking now could stop real customers. Replay it first, or choose Blocking again to switch anyway.", true); return; }
      load(); F.msg(engine() === "On" ? "Blocking: matching requests get 403." : engine() === "Off" ? "Off: nothing is checked." : "Detection only: requests pass, and the log shows what would be blocked.");
    });
    el.addEventListener("click", function (e) {
      var id = e.target.getAttribute && e.target.getAttribute("data-r");
      if (id === "chk") { load(); F.msg(conf.errors.length ? conf.errors[0] : "Syntax OK. " + conf.user.length + " rules of ours loaded.", !!conf.errors.length); }
      else if (id === "replay") doReplay(F.r("src").value);
      else if (id === "send") {
        load();
        var q = quick(F.r("req").value);
        if (!q) { F.msg("Type a request like: GET /shop?id=1 or POST /login user=a&pass=b", true); return; }
        var r = inspect(conf, q, engine());
        F.r("tout").innerHTML = r.status ? '<div class="tl-lock"><b>403 Forbidden</b><p>The request was blocked by the web application firewall (rule ' + K.esc(r.by) + ").</p></div>" : "<p>" + (r.block ? "Would block (" + K.esc(r.by) + "), passes in Detection only." : "Passes.") + "</p>" +
          (r.hits.length ? '<table class="tl-table"><tr><th>Rule</th><th>Matched</th><th>Value</th><th>Score</th></tr>' + r.hits.map(function (h) { return "<tr><td>" + K.esc(h.id) + " " + K.esc(h.msg) + "</td><td>" + K.esc(h.target) + '</td><td class="wf-m">' + K.esc(h.value) + "</td><td>" + h.score + "</td></tr>"; }).join("") + "</table>" : "");
        F.msg(q.method + " " + q.uri + ": " + (r.status ? r.status + " blocked by " + r.by : r.block ? "would block (" + r.by + ")" : "passes") + ".");
      } else if (id === "exadd") {
        var rid = F.r("exid").value.trim(), arg = F.r("exarg").value.trim();
        if (!/^\d+$/.test(rid) || !/^[\w.\-\[\]]+$/.test(arg)) { F.msg("Give a rule id and one argument name, like 942490 and surname.", true); return; }
        F.r("text").value = F.r("text").value.replace(/\s*$/, "\n") + 'SecRuleUpdateTargetById ' + rid + ' "!ARGS:' + arg + '"\n';
        checked = false; load();
        F.msg("Excluded ARGS:" + arg + " from rule " + rid + ". The rule still checks every other argument. Replay good.log to see the false positive go.");
      } else if (id === "fill") F.r("cn").value = note();
      else if (id === "dl") K.download("my-rules.conf", F.r("text").value, "text/plain");
      else if (id === "dln") K.download("waf-change-note.txt", F.r("cn").value || note(), "text/plain");
      else if (id === "done") {
        load();
        if (conf.errors.length) { F.msg("Fix the rule errors first: " + conf.errors[0], true); return; }
        var s = state();
        K.shared("waf", "live", { engine: s.engine, pl: s.pl, text: F.r("text").value });
        F.msg("Saved: mode " + s.engine + ", paranoia " + s.pl + ", " + s.custom_ids.length + " rules of ours" + (s.stopped != null ? ", " + s.stopped + " of " + s.attacks + " attacks stopped" : "") + (s.fp != null ? ", " + s.fp + " customers blocked" : "") + ". A WAF rule is a virtual patch: don't mark the finding fixed until the code is fixed.");
        F.ready(s, "WAF rules: " + s.engine + ", paranoia " + s.pl + (s.custom_ids.length ? ", rules " + s.custom_ids.join(", ") : "") + (s.exclusions.length ? ", exclusions " + s.exclusions.join(", ") : "") + (s.proof ? "; " + s.proof : ""));
      }
    });

    F.r("base").textContent = BASE;
    F.note("Loading…");
    F.files().then(function (fs) {
      files = K.textFiles(fs);
      Object.keys(files).forEach(function (n) { if (/(^|\/)good\.log$/.test(n)) good = files[n]; else if (/(^|\/)attacks\.log$/.test(n)) attacks = files[n]; });
      if (!attacks) Object.keys(files).forEach(function (n) { if (/(^|\/)access\.log$/.test(n)) attacks = files[n]; });
      var st = ctx.state || {}, s = F0();
      F.r("text").value = s.text != null ? s.text : st.rules || STARTER;
      F.r("engine").value = s.engine || st.engine || "DetectionOnly";
      F.r("pl").value = String(s.pl || st.pl || 1);
      load();
      F.note((good ? "good.log " + replay(conf, good).n + " requests" : "no good.log") + ", " + (attacks ? "attacks " + replay(conf, attacks).n + " requests" : "no attack log") + "; limit " + LIMIT);
      if (!good && !attacks) F.msg("No web traffic in this case. WAF rules replays waf\\good.log and waf\\attacks.log (or access.log); you can still test single requests.");
      counters();
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "waf", title: "WAF rules", console: true, group: "Security engineer", mount: mount, base: BASE, parse: parse, config: config, inspect: inspect, replay: replay, request: request, quick: quick, sqli: sqli, xss: xss, top: top });
})(window);
