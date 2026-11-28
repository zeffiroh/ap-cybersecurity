(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var ME = document.currentScript && document.currentScript.src;
  var CHECKS_URL = ME ? ME.replace(/theme\/tool-vulnscan\.js.*$/, "vulnscan/checks.json") : "";
  var CSS = ".vs-box textarea.vs-t{min-height:52px;font:12.5px/1.5 ui-monospace,Consolas,monospace}.vs-box .vs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px 12px;margin-top:6px}" +
    ".vs-box .vs-grid label{font-size:12px}.vs-box .vs-log{font:12px/1.55 ui-monospace,Consolas,monospace;background:var(--m-pane);border:1px solid var(--m-line);padding:6px 8px;max-height:320px;overflow:auto;white-space:pre-wrap;margin:6px 0 0}" +
    ".vs-box tr[data-k]{cursor:pointer}.vs-box tr[data-k].on td{background:var(--m-line)}.vs-box tr.gone td{opacity:.6;text-decoration:line-through}" +
    ".vs-box .vs-card{border:1px solid var(--m-line);padding:8px 10px;margin-top:8px;font-size:12.5px}.vs-box .vs-card h4{margin:0 0 4px;font-size:13.5px}.vs-box .vs-card pre{font:12px/1.5 ui-monospace,Consolas,monospace;background:var(--m-pane);border:1px solid var(--m-line);padding:5px 7px;white-space:pre-wrap;margin:4px 0}" +
    ".vs-box .vs-card dl{display:grid;grid-template-columns:max-content 1fr;gap:3px 10px;margin:6px 0}.vs-box .vs-card dt{font-weight:600}.vs-box .vs-card dd{margin:0}" +
    ".vs-box .vs-tri{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:end;margin-top:8px}.vs-box .vs-tri label{font-size:12px}.vs-box .vs-tri input[data-r=why]{min-width:260px}" +
    ".vs-box .vs-warn{color:#b42318}.vs-box .vs-ok{color:#256b3d}.vs-box .vs-tag{display:inline-block;font-size:11px;border:1px solid var(--m-line);border-radius:3px;padding:0 4px;margin-left:4px}";
  var RANK = { Critical: 4, High: 3, Medium: 2, Low: 1, Info: 0 }, PILL = { Critical: "hi", High: "hi", Medium: "mid", Low: "ok", Info: "" };
  var STATUS = { "": "Not triaged", confirmed: "Confirmed", fp: "False positive", accepted: "Accepted risk", fixed: "Fixed (waiting for rescan)" };
  var EXT = "198.18.0.25", SERVERISH = /^(dc|fs|db|sql|srv|web|mail|file|app|backup|build|erp|pay)[-\d.]|^(dc|fs|db)\d*\.|server/i;
  var catalog = null;

  function loadChecks() {
    if (!catalog) catalog = fetch(CHECKS_URL).then(function (r) { if (!r.ok) throw new Error("checks"); return r.json(); }).catch(function () { catalog = null; return { checks: [], backports: {} }; });
    return catalog;
  }
  function vparts(v) { return String(v || "").split(/[^0-9]+/).filter(Boolean).map(Number); }
  function vcmp(a, b) {
    var x = vparts(a), y = vparts(b);
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0 ? -1 : 1; }
    return 0;
  }
  function inRange(v, r) { return vcmp(v, r[0]) >= 0 && vcmp(v, r[1]) < 0; }
  function upstream(v) { return String(v || "").replace(/^\d+:/, "").replace(/-[^-]*$/, ""); }
  function ipNum(s) {
    var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(s || "").trim());
    if (!m) return null;
    var n = 0;
    for (var i = 1; i < 5; i++) { if (+m[i] > 255) return null; n = n * 256 + (+m[i]); }
    return n;
  }
  function isPrivate(n) { return n != null && ((n >= 167772160 && n <= 184549375) || (n >= 2886729728 && n <= 2887778303) || (n >= 3232235520 && n <= 3232301055)); }
  function short(h) { return (h.name || h.ip).split(".")[0]; }
  function pl(n, w) { return n + " " + (n === 1 ? w : w + "s"); }

  function parseHosts(text) {
    var by = {}, order = [];
    function host(ip) { if (!by[ip]) { by[ip] = { ip: ip, name: "", os: "", ports: [] }; order.push(ip); } return by[ip]; }
    String(text || "").replace(/\r/g, "").split("\n").forEach(function (l) {
      if (!l.trim() || /^\s*#/.test(l)) return;
      var p = l.split("|");
      if (p[0] === "os") { if (ipNum(p[1]) != null) host(p[1]).os = (p[3] || p[2] || "").trim(); return; }
      if (p.length < 6 || ipNum(p[0]) == null) return;
      var h = host(p[0].trim());
      if (p[1] && p[1].trim()) h.name = p[1].trim();
      h.ports.push({ port: +p[2], proto: (p[3] || "tcp").trim(), svc: (p[4] || "").replace(/\?$/, "").trim(), ver: (p[5] || "").trim(), flag: +p[6] || 0, banner: (p[7] || "").trim() });
    });
    return order.map(function (ip) { return by[ip]; }).sort(function (a, b) { return ipNum(a.ip) - ipNum(b.ip); });
  }
  function parseCreds(text) {
    var out = {};
    String(text || "").replace(/\r/g, "").split("\n").forEach(function (l) {
      if (!l.trim() || /^\s*#/.test(l)) return;
      var p = l.split("|");
      if (ipNum(p[0]) == null) return;
      var c = { folder: (p[2] || "").trim(), pkg: {}, where: {}, kb: {}, extra: {} };
      String(p[3] || "").trim().split(/\s+/).filter(Boolean).forEach(function (kv) {
        var m = /^(kb:)?([^=]+)=(.*)$/.exec(kv);
        if (!m) return;
        if (m[1]) { c.kb[m[2]] = m[3]; return; }
        var at = m[3].split("@");
        if (/^(smb1)$/.test(m[2])) c.extra[m[2]] = m[3]; else { c.pkg[m[2]] = at[0]; if (at[1]) c.where[m[2]] = at[1]; }
      });
      out[p[0].trim()] = c;
    });
    return out;
  }
  function ours(h, extra) { return isPrivate(ipNum(h.ip)) || /\.(lan|local|corp|internal|intra)$/i.test(h.name) || !!extra[h.ip]; }
  function scopeOf(text, hosts) {
    var want = [], bad = [];
    String(text || "").split(/[\s,;]+/).filter(Boolean).forEach(function (t) {
      var m, lo, hi;
      if ((m = /^(\d+\.\d+\.\d+\.\d+)\/(\d{1,2})$/.exec(t)) && ipNum(m[1]) != null && +m[2] <= 32) {
        var size = Math.pow(2, 32 - +m[2]); lo = Math.floor(ipNum(m[1]) / size) * size; hi = lo + size - 1;
      } else if ((m = /^(\d+\.\d+\.\d+\.)(\d+)-(\d+)$/.exec(t)) && ipNum(m[1] + m[2]) != null) { lo = ipNum(m[1] + m[2]); hi = ipNum(m[1] + m[3]); }
      else if ((m = /^(\d+\.\d+\.\d+\.\d+)-(\d+\.\d+\.\d+\.\d+)$/.exec(t)) && ipNum(m[1]) != null && ipNum(m[2]) != null) { lo = ipNum(m[1]); hi = ipNum(m[2]); }
      else if (ipNum(t) != null) { lo = hi = ipNum(t); }
      else {
        var hs = hosts.filter(function (h) { return h.name && (h.name.toLowerCase() === t.toLowerCase() || short(h).toLowerCase() === t.toLowerCase()); });
        if (hs.length) hs.forEach(function (h) { want.push([ipNum(h.ip), ipNum(h.ip)]); }); else bad.push(t);
        return;
      }
      if (lo == null || hi == null || hi < lo) { bad.push(t); return; }
      want.push([lo, hi]);
    });
    return { want: want, bad: bad, has: function (ip) { var n = ipNum(ip); return want.some(function (r) { return n >= r[0] && n <= r[1]; }); } };
  }

  function effective(files, name) { var e = K.shared("cfg", files[name]); return typeof e === "string" ? e : files[name]; }
  function hostConfig(files, cred) {
    var out = {};
    if (!cred || !cred.folder) return out;
    Object.keys(files).forEach(function (n) { if (n.indexOf(cred.folder) === 0) out[n] = effective(files, n); });
    return out;
  }
  function auditRows(cfg) {
    var H = global.AayatTools.get("harden"), rows = [];
    if (!H || !H.audit) return rows;
    Object.keys(cfg).sort().forEach(function (n) { rows = rows.concat(H.audit(n, cfg[n])); });
    return rows;
  }
  function row(rows, key) { return rows.filter(function (r) { return r.check.key === key; })[0] || null; }
  function probe(name, h, p, rows) {
    if (!rows.length) return null;
    var r;
    if (name === "ssh-password") { r = row(rows, "passwordauthentication"); return r && !r.ok ? "publickey,password,keyboard-interactive" : null; }
    if (/http/.test(p.svc) && name === "upload-php") { r = row(rows, "uploads run code"); return r && !r.ok ? "Uploaded a harmless test file (probe-7731.php) to /uploads/ through the shop's upload form, then requested it: the server ran it and answered \"aayat-probe-7731\". The test file was deleted." : null; }
    if (/ssl|https/.test(p.svc) && name === "tls-old") { r = row(rows, "ssl_protocols"); return r && !r.ok ? String(r.value).split(/\s+/).filter(function (x) { return /^TLS/.test(x); }).join(", ") : null; }
    if (/http/.test(p.svc) && name === "autoindex") { r = row(rows, "autoindex"); return r && !r.ok ? "GET / returned an \"Index of /\" page listing the site's files." : null; }
    if (/http/.test(p.svc) && name === "server-tokens") { r = row(rows, "server_tokens"); return r && !r.ok ? (p.ver.replace(/^(\S+) ([\d.]+)/, "$1/$2") || "version shown") : null; }
    return null;
  }
  function fill(t, o) { return String(t || "").replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? "" : o[k]; }); }
  function sevOf(vector, fallback) {
    var P = global.AayatTools.get("patch");
    if (!vector) return { sev: fallback || "Info", score: null };
    try { var s = P.score(vector); return { sev: s.severity === "None" ? "Info" : s.severity, score: s.base }; } catch (e) { return { sev: fallback || "Info", score: null }; }
  }
  function backportFix(cat, name, text) {
    var list = (cat.backports || {})[name] || [];
    for (var i = 0; i < list.length; i++) {
      var m = new RegExp(list[i].banner).exec(String(text || ""));
      if (m) return { entry: list[i], fixed: (m[1] == null ? 0 : +m[1]) >= list[i].minor };
    }
    return null;
  }

  function scan(cat, files, hosts, creds, o) {
    var log = [], found = [], notAffected = [], fw = null, F = global.AayatTools.get("firewall");
    var rules = Object.keys(files).filter(function (n) { return /(firewall|fw).*rules|rules.*\.txt$/i.test(n) && /^(zone|allow|deny|default)\b/m.test(files[n]); })[0];
    if (rules && F && F.parse) { fw = F.parse(effective(files, rules)); if (fw.errors.length) fw = null; }
    function reach(ip, port) {
      if (o.where !== "internet") return true;
      if (!fw) return !isPrivate(ipNum(ip));
      return F.decide(fw, { proto: "tcp", src: EXT, dst: ip, dport: port, sport: null }).action === "allow";
    }
    function facing(ip, port) { return fw ? F.decide(fw, { proto: "tcp", src: EXT, dst: ip, dport: port, sport: null }).action === "allow" : !isPrivate(ipNum(ip)); }
    log.push("Scan started " + (o.when === "window" ? "22:00 (agreed window)" : "14:00 Wednesday (business hours)") + " from " + (o.where === "internet" ? "the internet (" + EXT + ")" : "the scan appliance on the office network") + ".");
    log.push("Policy: " + ({ discovery: "host and port discovery only", safe: "safe checks, no sign-in", cred: "safe checks plus local checks with the svc-scan account" })[o.type] + ". " + pl(cat.checks.length, "check") + " loaded (list " + (cat.version || "?") + ").");
    if (o.where === "internet") log.push(fw ? "Traffic passes the edge firewall rules in " + rules + "." : "No firewall rules in this case: only public addresses answer from the internet.");
    var live = hosts.filter(function (h) { return o.scope.has(h.ip) && !o.excl.has(h.ip); });
    live.forEach(function (h) {
      var open = h.ports.filter(function (p) { return reach(h.ip, p.port); }), cred = o.type === "cred" ? creds[h.ip] : null;
      log.push("");
      if (!open.length) { log.push(h.ip + " (" + (h.name || "no name") + "): no answer" + (o.where === "internet" ? ", filtered by the firewall." : ".")); return; }
      log.push(h.ip + " (" + (h.name || "no name") + ") is up. " + (h.os ? "OS guess: " + h.os + "." : ""));
      h.ports.forEach(function (p) { if (open.indexOf(p) < 0) log.push("  " + p.port + "/" + p.proto + " filtered"); else log.push("  " + p.port + "/" + p.proto + " open  " + p.svc + (p.ver ? "  " + p.ver : "")); });
      if (o.type === "discovery") return;
      if (o.type === "cred") log.push(cred ? "  Signed in with svc-scan: local checks run." : "  svc-scan can't sign in here: network checks only.");
      var rows = cred ? auditRows(hostConfig(files, cred)) : auditRows(hostConfig(files, creds[h.ip]));
      cat.checks.forEach(function (c) {
        var on = c.on || {};
        if (on.pkg || on.kb || on.audit) return;
        open.forEach(function (p) {
          if (on.svc && !new RegExp(on.svc, "i").test(p.svc)) return;
          if (on.port && on.port.indexOf(p.port) < 0) return;
          if (on.flag != null && p.flag !== on.flag) return;
          if (on.host && !new RegExp(on.host, "i").test(h.name || h.ip)) return;
          if (on.banner && !new RegExp(on.banner, "i").test(p.banner)) return;
          var v = "", pr = null;
          if (on.ver) { var m = new RegExp(on.ver, "i").exec(p.ver); if (!m) return; v = m[1] || m[0]; if (on.range && !inRange(v, on.range)) return; }
          if (on.probe) { pr = probe(on.probe, h, p, rows); if (!pr) return; }
          if (c.backport && cred && cred.pkg[c.backport]) {
            var bp = backportFix(cat, c.backport, cred.pkg[c.backport]);
            if (bp && bp.fixed) { notAffected.push({ key: c.id + "@" + h.ip + ":" + p.port, id: c.id, host: h, port: p.port, why: "Installed package " + c.backport + " " + cred.pkg[c.backport] + " is at or after " + bp.entry.fixed + ". " + bp.entry.note }); return; }
          }
          found.push(make(c, h, p.port, fill(c.output, { ver: p.ver, v: v, port: p.port, banner: p.banner, ip: h.ip, probe: pr }), facing(h.ip, p.port), { banner: p.ver }));
        });
      });
      if (!cred) return;
      cat.checks.forEach(function (c) {
        var on = c.on || {};
        if (on.pkg && cred.pkg[on.pkg] && inRange(upstream(cred.pkg[on.pkg]), on.range)) {
          found.push(make(c, h, 0, fill(c.output, { have: cred.pkg[on.pkg], where: cred.where[on.pkg] || "the package list" }), facing(h.ip, 0), {}));
        }
        if (on.kb && cred.kb[on.kb] === "missing") found.push(make(c, h, 0, fill(c.output, { smb1: cred.extra.smb1 === "on" ? "on" : "off" }), facing(h.ip, 445), {}));
        if (on.audit) rows.filter(function (r) { return !r.ok; }).forEach(function (r) {
          var f = make(c, h, 0, fill(c.output, { file: r.file, key: r.check.key, value: r.value, want: r.check.want }), false, {});
          f.key = c.id + ":" + r.check.key + "@" + h.ip + ":0";
          f.title = "Baseline: " + r.check.key + " (" + K.base(r.file) + ")";
          f.sev = r.check.sev.charAt(0).toUpperCase() + r.check.sev.slice(1);
          f.fix = r.check.fix;
          f.why = r.check.why;
          found.push(f);
        });
      });
    });
    var seen = {};
    found = found.filter(function (f) { if (seen[f.key]) return false; seen[f.key] = 1; return true; });
    found.sort(function (a, b) { return (b.kev - a.kev) || (RANK[b.sev] - RANK[a.sev]) || ((b.score || 0) - (a.score || 0)) || (ipNum(a.host.ip) - ipNum(b.host.ip)) || (a.port - b.port); });
    log.push("");
    log.push("Scan finished: " + pl(live.length, "host") + ", " + pl(found.length, "finding") + ".");
    return { log: log, found: found, notAffected: notAffected, hosts: live, rules: rules || "" };
  }
  function make(c, h, port, out, internet, extra) {
    var s = sevOf(c.vector);
    return { key: c.id + "@" + h.ip + ":" + port, id: c.id, c: c, title: c.title, host: h, port: port, out: out, sev: s.sev, score: s.score, vector: c.vector, kev: !!c.kev, epss: c.epss || 0,
      internet: !!internet, fix: c.fix, why: "", banner: extra.banner || "" };
  }

  function mount(el, ctx) {
    K.css("tool-vulnscan-css", CSS);
    var files = {}, hosts = [], creds = {}, cat = { checks: [], backports: {} }, extraScope = {}, R = null, cur = "", S = { st: {}, sel: {}, gone: [], sent: 0 }, timer = null;
    var F = K.frame(el, ctx, {
      title: "Vulnerability scanner", cls: "vs-box",
      body: '<div class="tl-tabs"><button type="button" data-t="scope" class="on">Scope</button><button type="button" data-t="log">Scan log</button><button type="button" data-t="findings">Findings</button></div>' +
        '<div data-r="scope"><label style="display:block;font-size:12px">Targets: addresses, ranges (10.0.0.0/24, 10.0.0.1-20) or host names<textarea class="vs-t tl-area" data-r="targets" spellcheck="false"></textarea></label>' +
        '<div class="vs-grid"><label>Exclude <input data-r="excl" spellcheck="false" placeholder="for example 10.0.0.1"></label>' +
        '<label>Scan type <select data-r="type"><option value="discovery">Discovery: hosts and ports</option><option value="safe">Safe scan, no sign-in</option><option value="cred">Credentialed scan (svc-scan account)</option></select></label>' +
        '<label>Scan from <select data-r="where"><option value="inside">The office network (scan appliance)</option><option value="internet">The internet (what outsiders see)</option></select></label>' +
        '<label>When <select data-r="when"><option value="now">Now: Wednesday 14:00</option><option value="window">Tonight 22:00, the agreed window</option></select></label></div>' +
        '<div data-r="known"></div></div>' +
        '<div data-r="log" hidden><pre class="vs-log" data-r="logtext">No scan yet. Set the scope, then press Scan.</pre></div>' +
        '<div data-r="findings" hidden><div class="tl-row"><label>Severity <select data-r="min"><option value="0">All</option><option value="2">Medium and up</option><option value="3">High and critical</option><option value="4">Critical only</option></select></label>' +
        '<label>Status <select data-r="sf"><option value="">Any</option><option value="new">Not triaged</option><option value="confirmed">Confirmed</option><option value="fp">False positive</option><option value="accepted">Accepted risk</option><option value="fixed">Fixed</option></select></label>' +
        '<label>Host <select data-r="hf"><option value="">All</option></select></label></div><div data-r="flist"></div><div data-r="detail"></div></div>',
      actions: '<button type="button" class="btn dark" data-r="go">Scan</button><button type="button" class="btn" data-r="rescan">Rescan</button>' +
        '<button type="button" class="btn" data-r="send">Send chosen to patch priority</button><button type="button" class="btn" data-r="csv">Export CSV</button>',
      showLabel: "Show the recorded triage",
      show: function (a) { F.msg("Recorded: " + (a.fp && a.fp.length ? "false positives " + a.fp.join(", ") + ". " : "") + (typeof a.crit === "number" ? a.crit + " critical. " : "") + (a.kev && a.kev.length ? "Known exploited: " + a.kev.join(", ") + "." : "")); }
    });
    var init = F.saved || {};
    if (init.st && typeof init.st === "object") S.st = init.st;
    if (Array.isArray(init.gone)) S.gone = init.gone;
    function opts() { return { targets: F.r("targets").value, excl: F.r("excl").value, type: F.r("type").value, where: F.r("where").value, when: F.r("when").value }; }
    function keep() { F.remember({ o: opts(), st: S.st, gone: S.gone.slice(-100), last: R ? R.found.map(function (f) { return f.key; }) : init.last || [] }); }
    function tab(t) { el.querySelectorAll(".tl-tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-t") === t); }); ["scope", "log", "findings"].forEach(function (x) { F.r(x).hidden = x !== t; }); }
    el.querySelector(".tl-tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-t]"); if (b) tab(b.getAttribute("data-t")); });
    ["targets", "excl", "type", "where", "when"].forEach(function (k) { F.r(k).addEventListener("change", keep); });

    function drawKnown() {
      F.r("known").innerHTML = hosts.length ? '<div class="tl-scroll" style="margin-top:8px"><table class="tl-table"><tr><th>Address</th><th>Name</th><th>OS</th><th>Open ports</th><th>Ours?</th><th>Scan account</th></tr>' + hosts.map(function (h) {
        var mine = ours(h, extraScope);
        return "<tr><td>" + K.esc(h.ip) + "</td><td>" + K.esc(h.name || "") + "</td><td>" + K.esc(h.os || "") + "</td><td>" + K.esc(h.ports.map(function (p) { return p.port; }).join(", ")) + "</td><td>" +
          (mine ? "yes" : '<span class="vs-warn">no: not in scope</span>') + "</td><td>" + (creds[h.ip] ? "yes" : "") + "</td></tr>";
      }).join("") + "</table></div><small>From the asset list (hosts.txt). Only scan what the organisation owns and the rules of engagement allow.</small>" : "";
    }
    function status(k) { return (S.st[k] || {}).s || ""; }
    function rowsShown() {
      if (!R) return [];
      var min = +F.r("min").value || 0, sf = F.r("sf").value, hf = F.r("hf").value;
      return R.found.filter(function (f) { var s = status(f.key); return RANK[f.sev] >= min && (!hf || f.host.ip === hf) && (!sf || (sf === "new" ? !s : s === sf)); });
    }
    function drawList() {
      if (!R) { F.r("flist").innerHTML = "<p>No scan yet.</p>"; return; }
      var rows = rowsShown();
      F.r("flist").innerHTML = (rows.length ? '<div class="tl-scroll"><table class="tl-table"><tr><th></th><th>Severity</th><th>Host</th><th>Port</th><th>Check</th><th>Title</th><th>CVSS</th><th>Exploited</th><th>EPSS</th><th>Status</th></tr>' + rows.map(function (f) {
        var s = S.st[f.key] || {};
        return '<tr data-k="' + K.esc(f.key) + '"' + (f.key === cur ? ' class="on"' : "") + '><td><input type="checkbox" data-sel="' + K.esc(f.key) + '"' + (S.sel[f.key] ? " checked" : "") + (f.vector ? "" : " disabled title=\"No CVSS vector: fix it in the Hardening audit instead\"") + ' aria-label="Choose"></td><td><span class="tl-pill ' + PILL[f.sev] + '">' + f.sev + "</span></td><td>" + K.esc(short(f.host)) +
          "</td><td>" + (f.port || "local") + "</td><td>" + K.esc(f.id) + "</td><td>" + K.esc(f.title) + (f.internet ? '<span class="vs-tag">internet</span>' : "") + "</td><td>" + (f.score == null ? "" : f.score.toFixed(1)) + "</td><td>" + (f.kev ? "yes" : "") + "</td><td>" +
          (f.epss ? f.epss.toFixed(2) : "") + "</td><td>" + K.esc(STATUS[s.s || ""]) + (s.s === "fp" && !s.proof ? ' <span class="vs-warn" title="No proof yet">!</span>' : "") + "</td></tr>";
      }).join("") + "</table></div>" : "<p>No findings match.</p>") +
        (S.gone.length ? '<p style="font-size:12px">Gone on the last rescan: ' + K.esc(S.gone.slice(-12).join(", ")) + "</p>" : "") +
        (R.notAffected.length ? '<p style="font-size:12px" class="vs-ok">Not affected (proved by local checks): ' + R.notAffected.map(function (x) { return K.esc(x.id + " on " + short(x.host) + ":" + x.port); }).join(", ") + "</p>" : "");
    }
    function find(k) { return R && R.found.filter(function (f) { return f.key === k; })[0] || null; }
    function shareRisks() {
      var IMP = { Critical: 5, High: 4, Medium: 3, Low: 2, Info: 1 };
      var rows = Object.keys(S.st).filter(function (k) { return S.st[k].s === "accepted" && find(k); }).map(function (k) {
        var f = find(k), s = S.st[k];
        return { ref: k, asset: short(f.host) + (f.port ? ":" + f.port : ""), threat: "Attacker exploits " + f.title, weakness: f.id + (f.c.cve && f.c.cve.length ? " (" + f.c.cve.join(", ") + ")" : "") + " found by the vulnerability scan",
          likelihood: f.kev ? 5 : f.epss >= 0.5 ? 4 : f.epss >= 0.1 ? 3 : 2, impact: IMP[f.sev] || 1, treatment: "accept", control: s.why || "", owner: s.owner || "", due: s.until || "" };
      });
      K.shared("risk", K.caseKey(files), rows.length ? { rows: rows, at: new Date().toISOString() } : null);
    }
    function drawDetail() {
      var f = cur && find(cur), d = F.r("detail");
      if (!f) { d.innerHTML = R && R.found.length ? "<p>Click a finding to read it and triage it.</p>" : ""; return; }
      var c = f.c, s = S.st[f.key] || {}, bp = c.backport ? backportFix(cat, c.backport, f.banner) : null;
      var how = { banner: "From the version in the service's banner only. Banners don't show fixes that a distribution has back-ported.", probe: "By talking to the service the way a client would.", local: "Read on the host with the svc-scan account (a local check).", audit: "Read from the host's config file with the svc-scan account." }[c.via] || "";
      d.innerHTML = '<div class="vs-card"><h4>' + K.esc(f.id + " " + f.title) + ' <span class="tl-pill ' + PILL[f.sev] + '">' + f.sev + "</span></h4>" +
        "<dl><dt>Host</dt><dd>" + K.esc((f.host.name || f.host.ip) + " (" + f.host.ip + ")") + (f.port ? ", port " + f.port + "/tcp" : ", the host itself") + (f.internet ? ", <b>reachable from the internet</b>" : "") + "</dd>" +
        (f.vector ? "<dt>CVSS 3.1</dt><dd>" + (f.score == null ? "" : f.score.toFixed(1) + " ") + "<code>" + K.esc(f.vector) + "</code></dd>" : "<dt>CVSS</dt><dd>none: this is a setting, not a software flaw</dd>") +
        "<dt>Exploited</dt><dd>" + (f.kev ? (c.cve && c.cve.length ? "Yes: in CISA's Known Exploited Vulnerabilities list." : "Yes: attackers use this kind of flaw now (lab rating).") : "Not known to be exploited") + (f.epss ? ". EPSS " + f.epss.toFixed(2) + " (lab figure: chance of use in the next 30 days)" : "") + "</dd>" +
        (c.cve && c.cve.length ? "<dt>References</dt><dd>" + K.esc(c.cve.join(", ")) + "</dd>" : "") +
        "<dt>How it was found</dt><dd>" + K.esc(how) + "</dd></dl>" +
        "<b>Plugin output</b><pre>" + K.esc(f.out) + "</pre>" +
        (f.why ? "<p>" + K.esc(f.why) + "</p>" : "") +
        "<p><b>Fix:</b> " + K.esc(f.fix) + "</p><p><b>False positive?</b> " + K.esc(c.fp) + "</p>" +
        (bp ? '<p class="' + (bp.fixed ? "vs-ok" : "vs-warn") + '">The banner carries the ' + K.esc(bp.entry.distro) + " package suffix. " + (bp.fixed ? "That suffix is at or after the fixed package " + K.esc(bp.entry.fixed) + ": very likely a false positive. Prove it with a credentialed scan or the package list (dpkg -l " + K.esc(c.backport) + ")." : "That suffix is before the fixed package " + K.esc(bp.entry.fixed) + ": the host is likely vulnerable.") + "</p>" : "") +
        "<p><b>Next:</b> " + K.esc(c.next || "") + "</p>" +
        '<div class="vs-tri"><label>Status <select data-r="ts">' + Object.keys(STATUS).map(function (k) { return '<option value="' + k + '"' + ((s.s || "") === k ? " selected" : "") + ">" + K.esc(STATUS[k]) + "</option>"; }).join("") + "</select></label>" +
        '<label>Reason <input data-r="why" value="' + K.esc(s.why || "") + '" placeholder="what proves it, or why"></label><label>Owner <input data-r="owner" value="' + K.esc(s.owner || "") + '" size="12"></label>' +
        '<label>Review by <input type="date" data-r="until" value="' + K.esc(s.until || "") + '"></label><button type="button" class="btn dark" data-r="tri">Save triage</button></div>' +
        (s.note ? '<p class="vs-warn">' + K.esc(s.note) + "</p>" : "") + "</div>";
    }
    function counts() {
      var c = { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 };
      (R ? R.found : []).forEach(function (f) { c[f.sev]++; });
      return c;
    }
    function lists() {
      var out = { fp: [], accepted: [], fixed: [], confirmed: [] };
      Object.keys(S.st).forEach(function (k) { var s = S.st[k].s; if (out[s]) out[s].push(k); });
      return out;
    }
    function ready() {
      if (!R) return;
      var c = counts(), l = lists(), kev = R.found.filter(function (f) { return f.kev; }).map(function (f) { return f.key; }), o = opts();
      F.ready({ type: o.type, where: o.where, targets: o.targets, hosts: R.hosts.length, findings: R.found.length, crit: c.Critical, high: c.High, kev: kev, fp: l.fp, accepted: l.accepted, fixed: l.fixed, confirmed: l.confirmed,
        gone: S.gone.slice(), notAffected: R.notAffected.map(function (x) { return x.key; }), sent: S.sent, n: R.found.length, blank: ["fp", "accepted", "fixed", "confirmed"] },
        "Vulnerability scan (" + o.type + ", from " + (o.where === "internet" ? "the internet" : "inside") + ") of " + pl(R.hosts.length, "host") + ": " + pl(R.found.length, "finding") + ", " + c.Critical + " critical, " + c.High + " high" +
        (kev.length ? "; known exploited: " + kev.join(", ") : "") + (l.fp.length ? "; false positives: " + l.fp.join(", ") : "") + (l.accepted.length ? "; accepted risks: " + l.accepted.join(", ") : ""));
    }
    function summary() {
      var c = counts(), kev = R.found.filter(function (f) { return f.kev; });
      var msg = "Scan of " + pl(R.hosts.length, "host") + " finished: " + pl(R.found.length, "finding") + ", " + ["Critical", "High", "Medium", "Low", "Info"].map(function (k) { return c[k] + " " + k.toLowerCase(); }).join(", ") + "." +
        (kev.length ? " " + kev.length + " known to be exploited: start there." : "");
      if (F.answer && typeof F.answer.crit === "number") msg += c.Critical === F.answer.crit ? " Same number of critical findings as the recorded scan." : " The recorded scan found " + F.answer.crit + " critical.";
      return msg;
    }
    function run(again) {
      if (timer) return;
      var o = opts(), scope = scopeOf(o.targets, hosts), excl = scopeOf(o.excl, hosts);
      if (!o.targets.trim()) { F.msg("Write at least one target: an address, a range or a host name.", true); tab("scope"); return; }
      if (scope.bad.length) { F.msg("I can't read these targets: " + scope.bad.join(", ") + ". Use 10.0.0.5, 10.0.0.0/24, 10.0.0.1-20 or a host name from the list.", true); tab("scope"); return; }
      var outside = hosts.filter(function (h) { return scope.has(h.ip) && !excl.has(h.ip) && !ours(h, extraScope); }).map(function (h) { return h.ip + (h.name ? " (" + h.name + ")" : ""); });
      scope.want.forEach(function (r) { if (r[0] === r[1] && !isPrivate(r[0]) && !hosts.some(function (h) { return ipNum(h.ip) === r[0]; })) { var n = r[0]; outside.push([n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255].join(".")); } });
      if (outside.length) { F.msg("Not in scope: " + outside.join(", ") + ". These aren't the organisation's systems. Scanning a system you have no written permission for can break the law and the rules of engagement. Take them out of the targets.", true); tab("scope"); return; }
      var hit = hosts.filter(function (h) { return scope.has(h.ip) && !excl.has(h.ip); });
      if (!hit.length) { F.msg("No known host is inside those targets. Check the addresses against the list below.", true); tab("scope"); return; }
      var prod = o.when === "now" && o.type !== "discovery" ? hit.filter(function (h) { return SERVERISH.test(h.name || "") || h.ports.some(function (p) { return /postgresql|mysql|ms-sql/.test(p.svc); }); }) : [];
      var before = R ? R.found.map(function (f) { return f.key; }) : (init.last || []);
      R = scan(cat, files, hosts, creds, { scope: scope, excl: excl, type: o.type, where: o.where, when: o.when });
      if (prod.length) R.log.splice(2, 0, "WARNING: " + prod.map(short).join(", ") + (prod.length === 1 ? " is a production server" : " are production servers") + ". A full scan at 14:00 on a weekday can slow them down for staff. Agree a window with the owner and say so in the change ticket.");
      var now = R.found.map(function (f) { return f.key; }), gone = before.filter(function (k) { return now.indexOf(k) < 0; });
      if (again || before.length) {
        S.gone = S.gone.filter(function (k) { return now.indexOf(k) < 0; }).concat(gone.filter(function (k) { return S.gone.indexOf(k) < 0; }));
        gone.forEach(function (k) { if (S.st[k] && S.st[k].s === "fixed") S.st[k].note = ""; });
        now.forEach(function (k) {
          var s = S.st[k];
          if (!s) return;
          if (s.s === "fixed") s.note = "Still there on the rescan: the fix didn't work, or it wasn't applied to this host.";
          else if (s.s === "fp") s.note = s.proof ? "" : "Marked as a false positive without proof. Add the installed package version or the config line to the reason, or prove it with a credentialed scan.";
        });
      }
      R.notAffected.forEach(function (x) { if (S.st[x.key] && S.st[x.key].s === "fp") { S.st[x.key].proof = true; S.st[x.key].note = ""; } });
      F.r("hf").innerHTML = '<option value="">All</option>' + R.hosts.map(function (h) { return '<option value="' + K.esc(h.ip) + '">' + K.esc(short(h)) + "</option>"; }).join("");
      var lines = R.log.slice(), shown = [];
      tab("log");
      F.r("logtext").textContent = "";
      F.msg("Scanning…");
      (function step() {
        var n = Math.min(lines.length, Math.max(1, Math.ceil(lines.length / 30)));
        shown = shown.concat(lines.splice(0, n));
        F.r("logtext").textContent = shown.join("\n");
        F.r("logtext").scrollTop = F.r("logtext").scrollHeight;
        if (lines.length) { timer = setTimeout(step, 25); return; }
        timer = null;
        cur = "";
        drawList(); drawDetail(); keep();
        var m = summary();
        if (again && gone.length) m = "Rescan: " + pl(gone.length, "finding") + " gone (" + gone.join(", ") + "). " + m;
        if (prod.length) m = "Warning: you scanned production servers in business hours. " + m;
        F.msg(m, !!prod.length);
        F.note(pl(R.found.length, "finding") + " on " + pl(R.hosts.length, "host"));
        ready();
        if (R.found.length) tab("findings");
      })();
    }
    F.r("go").addEventListener("click", function () { run(false); });
    F.r("rescan").addEventListener("click", function () { if (!R && !(init.last || []).length) { F.msg("Scan first, then rescan after a fix to prove it worked."); return; } run(true); });
    ["min", "sf", "hf"].forEach(function (k) { F.r(k).addEventListener("change", drawList); });
    F.r("flist").addEventListener("click", function (e) {
      if (e.target.closest("input[data-sel]")) { var k = e.target.getAttribute("data-sel"); if (e.target.checked) S.sel[k] = 1; else delete S.sel[k]; return; }
      var tr = e.target.closest("tr[data-k]");
      if (!tr) return;
      cur = tr.getAttribute("data-k");
      drawList(); drawDetail();
      var f = find(cur);
      if (f) F.msg(f.id + " on " + short(f.host) + (f.port ? ":" + f.port : "") + ": " + f.sev + (f.score == null ? "" : " " + f.score.toFixed(1)) + "." + (f.kev ? " Known exploited: fix it first." : "") + " " + (f.c.next || ""));
    });
    F.r("detail").addEventListener("click", function (e) {
      if (!e.target.closest("[data-r=tri]")) return;
      var f = find(cur);
      if (!f) return;
      var s = F.r("ts").value, why = F.r("why").value.trim(), owner = F.r("owner").value.trim(), until = F.r("until").value;
      if (!s) { delete S.st[f.key]; keep(); drawList(); drawDetail(); shareRisks(); F.msg("Triage cleared for " + f.key + "."); ready(); return; }
      if (s === "fp" && why.length < 12) { F.msg("A false positive needs a reason someone else can check: what proves it?", true); return; }
      if (s === "accepted" && (!owner || !until)) { F.msg("An accepted risk needs an owner who signs it off and a date to review it.", true); return; }
      var proof = s === "fp" && (R.notAffected.some(function (x) { return x.key === f.key; }) || /package|dpkg|rpm|backport|fixed in|\d+ubuntu\d|deb\d+u\d|config|line|setting/i.test(why));
      S.st[f.key] = { s: s, why: why, owner: owner, until: until, proof: proof, at: new Date().toISOString(), note: "" };
      var tip = "";
      if (s === "accepted" && f.kev) tip = " Warning: attackers are using this one now. Accepting it should need the security lead's sign-off, a stop-gap control and a short review date.";
      else if (s === "fp" && f.c.via === "banner" && !proof) tip = " Say what proves it: the installed package version or the config line. A rescan will bring it back with a note otherwise.";
      else if (s === "fp" && f.kev) tip = " Careful: this one is known to be exploited. Be sure before you close it.";
      else if (s === "fixed") tip = " Rescan to prove it.";
      else if (s === "confirmed") tip = " " + (f.c.next || "");
      else if (s === "accepted") tip = " It's in the Risk register now: open it from the Start menu (Governance and risk) and press Add from the scanner.";
      keep(); drawList(); drawDetail(); shareRisks();
      F.msg(STATUS[s] + ": " + f.key + "." + tip, /^ (Warning|Say|Careful)/.test(tip));
      ready();
    });
    F.r("send").addEventListener("click", function () {
      if (!R) { F.msg("Scan first."); return; }
      var pick = R.found.filter(function (f) { return S.sel[f.key] && f.vector; });
      if (!pick.length) { F.msg("Tick the findings you want ranked (the boxes at the left), then send them."); tab("findings"); return; }
      var q = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var csv = "asset,id,title,vector,internet_facing,known_exploited,epss,fix,owner\n" + pick.map(function (f) {
        return [short(f.host), f.id, f.title + (f.port ? " (port " + f.port + ")" : ""), f.vector, f.internet ? "yes" : "no", f.kev ? "yes" : "no", f.epss, f.fix, (S.st[f.key] || {}).owner || ""].map(q).join(",");
      }).join("\n") + "\n";
      K.shared("scan", K.caseKey(files), { csv: csv, at: new Date().toISOString() });
      S.sent = pick.length;
      F.msg("Sent " + pl(pick.length, "finding") + " to CVSS and patch priority. Open it from the Start menu (Security engineer) and press Rank: they're ranked with the case's own list.");
      ready();
    });
    F.r("csv").addEventListener("click", function () {
      if (!R || !R.found.length) { F.msg("Nothing to export yet."); return; }
      var q = function (v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      K.download("scan-findings.csv", "host,ip,port,check,title,severity,cvss,vector,known_exploited,epss,internet,status,reason,owner,review_by\n" + R.found.map(function (f) {
        var s = S.st[f.key] || {};
        return [f.host.name, f.host.ip, f.port, f.id, f.title, f.sev, f.score == null ? "" : f.score, f.vector || "", f.kev ? "yes" : "no", f.epss, f.internet ? "yes" : "no", STATUS[s.s || ""], s.why || "", s.owner || "", s.until || ""].map(q).join(",");
      }).join("\n") + "\n", "text/csv");
    });

    var st = F.st || {}, o = init.o || {};
    F.r("type").value = st.type || o.type || "safe";
    F.r("where").value = st.where || o.where || "inside";
    F.r("when").value = o.when || "now";
    F.r("excl").value = o.excl || "";
    F.note("Loading…");
    Promise.all([F.files(), loadChecks()]).then(function (r) {
      files = K.textFiles(r[0]); cat = r[1];
      var hn = Object.keys(files).filter(function (n) { return K.base(n) === "hosts.txt"; })[0], cn = Object.keys(files).filter(function (n) { return K.base(n) === "scan_creds.txt"; })[0];
      var sn = Object.keys(files).filter(function (n) { return K.base(n) === "scope.txt"; })[0];
      return Promise.all([hn ? files[hn] : F.net("hosts.txt"), cn ? files[cn] : F.net("scan_creds.txt"), sn ? files[sn] : F.net("scope.txt")]);
    }).then(function (t) {
      hosts = parseHosts(t[0]); creds = parseCreds(t[1]);
      String(t[2] || "").split(/\s+/).forEach(function (ip) { if (ipNum(ip) != null) extraScope[ip] = 1; });
      if (!hosts.length) { F.note(""); F.msg("This case has no asset list to scan (hosts.txt). Try the practice bench: File, Practice bench."); F.r("go").disabled = true; F.r("rescan").disabled = true; return; }
      var nets = [];
      hosts.filter(function (h) { return ours(h, extraScope); }).forEach(function (h) { var n = h.ip.replace(/\.\d+$/, ".0/24"); if (nets.indexOf(n) < 0) nets.push(n); });
      F.r("targets").value = st.targets || o.targets || nets.join(", ");
      drawKnown();
      F.note(pl(hosts.length, "host") + " in the asset list, " + pl(cat.checks.length, "check") + (Object.keys(creds).length ? ", scan account on " + pl(Object.keys(creds).length, "host") : ""));
      F.msg("Check the scope against the asset list, pick a scan type, then press Scan.");
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "vulnscan", title: "Vulnerability scanner", console: true, group: "Security engineer", mount: mount, parseHosts: parseHosts, parseCreds: parseCreds, scopeOf: scopeOf, ours: ours, scan: scan, vcmp: vcmp });
})(window);
