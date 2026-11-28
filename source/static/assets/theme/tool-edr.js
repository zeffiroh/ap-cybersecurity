(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var CSS = ".ed-box .ed-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#2e7d4f;margin-right:5px}.ed-box .ed-dot.iso{background:#c0392b}" +
    ".ed-box .ed-tree{font:12.5px/1.6 ui-monospace,Consolas,monospace;border:1px solid var(--m-line);background:var(--m-pane);padding:6px;max-height:340px;overflow:auto;margin-top:6px}" +
    ".ed-box .ed-tree ul{list-style:none;margin:0;padding-left:18px;border-left:1px dotted var(--m-line)}.ed-box .ed-tree>ul{border-left:0;padding-left:0}" +
    ".ed-box .ed-n{cursor:pointer;padding:0 3px;border-radius:3px}.ed-box .ed-n:hover{background:var(--m-line)}.ed-box .ed-n.on{outline:2px solid var(--m-acc)}.ed-box .ed-n.dead{text-decoration:line-through;opacity:.7}" +
    ".ed-box .ed-card{border:1px solid var(--m-line);padding:6px 8px;margin-top:8px;font-size:12.5px}.ed-box .ed-card code{word-break:break-all}.ed-box .ed-card ul{margin:4px 0;padding-left:18px}" +
    ".ed-box .ed-hh{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}.ed-box .ed-log{font:12.5px/1.6 ui-monospace,Consolas,monospace;margin:8px 0 0;padding-left:20px}" +
    ".ed-box tr[data-k],.ed-box tr[data-h]{cursor:pointer}.ed-box .ed-warn{color:#b42318}";
  var SEV = ["", "Low", "Medium", "High", "Critical"], PILL = ["", "ok", "mid", "hi", "hi"];
  var TECH = {
    "runs from a folder any user can write to": ["T1204.002", "User Execution: Malicious File", 2],
    "an Office or PDF program started a shell": ["T1566.001", "Phishing: Spearphishing Attachment", 3],
    "PowerShell with an encoded command": ["T1027", "Obfuscated Files or Information", 3],
    "PowerShell hiding its window or skipping the profile": ["T1564.003", "Hide Artifacts: Hidden Window", 2],
    "creates a scheduled task": ["T1053.005", "Scheduled Task/Job: Scheduled Task", 3],
    "deletes backups or recovery options": ["T1490", "Inhibit System Recovery", 4],
    "downloads a file": ["T1105", "Ingress Tool Transfer", 2],
    "adds a user or group member": ["T1136.001", "Create Account: Local Account", 3],
    "has a system process name in an unusual place": ["T1036.005", "Masquerading: Match Legitimate Name or Location", 3]
  };
  var MORE = [
    [/comsvcs(\.dll)?[\s,]+#?\s*(24|minidump)|procdump.*lsass|sekurlsa|lsass\S*\.dmp/i, "reads the memory of lsass, where Windows keeps sign-in secrets", "T1003.001", "OS Credential Dumping: LSASS Memory", 4],
    [/--ext\s+\.\S+|\.locked\b/i, "renames or encrypts files in bulk, like ransomware", "T1486", "Data Encrypted for Impact", 4],
    [/\bnet1?(\.exe)?\s+use\s+\S+\s+\\\\/i, "maps a network share", "T1021.002", "Remote Services: SMB/Windows Admin Shares", 1]
  ];
  var LINUX = [
    [function (p) { return /^\/(var\/tmp|tmp|dev\/shm)\/|\/\.[^\/]+\//.test(p.image); }, "runs from a temporary or hidden folder", "T1564.001", "Hide Artifacts: Hidden Files and Directories", 3],
    [function (p) { return /^(kswapd\d*|kworker\S*|kthreadd|ksoftirqd\S*|migration\S*)$/.test(p.image.split("/").pop()) && p.image.charAt(0) === "/"; }, "has a kernel thread's name but is a file on disk", "T1036.005", "Masquerading: Match Legitimate Name or Location", 3],
    [function (p) { return p.cpu >= 80; }, "uses most of the CPU, like a coin miner", "T1496", "Resource Hijacking", 3],
    [function (p) { return p.pool; }, "talks to a mining-pool port", "T1496", "Resource Hijacking", 4]
  ];
  var POOL = { 3333: 1, 4444: 1, 5555: 1, 7777: 1, 14444: 1, 45700: 1 };
  var SERVER = /^(dc|fs|srv|sql|db|mail|file|web|app|backup|build)[-\d]|^(dc|fs)\d*$|server/i;
  var SYSFILE = /^c:\\windows\\|^\/(usr\/)?s?bin\//i;

  function low(s) { return String(s || "").toLowerCase(); }
  function pl(n, w) { return n + " " + (n === 1 ? w : /s$/.test(w) ? w + "es" : w + "s"); }
  function stamp(t) { return String(t || "").replace("T", " ").replace(/(\.\d+)?Z$/, ""); }
  function linuxHost(files) {
    var names = Object.keys(files);
    for (var i = 0; i < names.length; i++) {
      var m = /^\S+ on (\S+) at /m.exec(files[names[i]]) || (/(^|\/)auth\.log$/.test(names[i]) && /^\w{3}\s+\d+\s+[\d:]+\s+(\S+)\s/m.exec(files[names[i]]));
      if (m) return m[1];
    }
    return "linux-host";
  }
  function linux(files) {
    var host = linuxHost(files), out = [], conns = [];
    Object.keys(files).forEach(function (n) {
      var lines = String(files[n]).replace(/\r/g, "").split("\n");
      if (/^USER\s+PID\s+%CPU\s+%MEM\s+COMMAND/.test(lines[0] || "")) lines.slice(1).forEach(function (l) {
        var m = /^(\S+)\s+(\d+)\s+([\d.]+)\s+([\d.]+)\s+(.+)$/.exec(l.trim());
        if (!m || /^ps\s/.test(m[5])) return;
        var cmd = m[5], img = /^\[.*\]$/.test(cmd) ? cmd : cmd.split(/\s+/)[0];
        out.push({ src: n, time: "", host: host, pid: +m[2], ppid: null, user: m[1], image: img, cmd: cmd, cpu: +m[3] });
      });
      lines.forEach(function (l) {
        var m = /^ESTAB\s+\d+\s+\d+\s+(\S+)\s+(\S+)\s+users:\(\("([^"]+)",pid=(\d+)/.exec(l.trim());
        if (m) conns.push({ pid: +m[4], dst: m[2], port: +m[2].split(":").pop() });
      });
    });
    return out.map(function (p) {
      var mine = conns.filter(function (c) { return c.pid === p.pid; });
      p.pool = mine.some(function (c) { return POOL[c.port]; });
      return { p: p, key: p.host + "|" + p.pid, kids: [], flags: [], net: mine.map(function (c) { return { dst: c.dst }; }) };
    });
  }
  function telemetry(files) {
    var out = { dns: [], net: [], made: [] };
    Object.keys(files).forEach(function (n) {
      if (!/\.jsonl$/i.test(n)) return;
      String(files[n]).split("\n").forEach(function (l) {
        var o = l.trim() && K.json(l);
        if (!o || !o.Data || !/sysmon/i.test(String(o.Provider))) return;
        var d = o.Data, host = String(o.Computer || "").split(".")[0], img = d.Image || "";
        if (o.EventID === 22) out.dns.push({ host: host, image: img, q: d.QueryName || "", time: o.TimeCreated || "" });
        else if (o.EventID === 3) out.net.push({ host: host, image: img, dst: (d.DestinationHostname || d.DestinationIp || "") + ":" + (d.DestinationPort || ""), time: o.TimeCreated || "" });
        else if (o.EventID === 11) out.made.push({ host: host, image: img, file: d.TargetFilename || "", time: o.TimeCreated || "" });
      });
    });
    return out;
  }
  function tunnels(dns) {
    var by = {};
    dns.forEach(function (q) {
      var labels = String(q.q).split(".");
      if (!(labels.slice(0, -2).join(".").length >= 40 || labels.some(function (x) { return x.length >= 30; }))) return;
      var k = q.host + "|" + low(q.image);
      by[k] = by[k] || { host: q.host, image: q.image, n: 0, doms: {} };
      by[k].n++;
      by[k].doms[labels.slice(-2).join(".")] = 1;
    });
    return Object.keys(by).map(function (k) { return by[k]; }).filter(function (t) { return t.n >= 5; });
  }
  function build(files) {
    var P = global.AayatTools.get("proctree"), T = P ? P.trees(P.procs(files)) : { roots: [], all: [] }, tel = telemetry(files);
    function mine(n, list) { return list.filter(function (e) { return e.host === n.p.host && low(e.image) === low(n.p.image); }); }
    if (!T.all.length) { var lx = linux(files); T = { roots: lx, all: lx }; }
    T.all.forEach(function (n) {
      n.p.time = stamp(n.p.time);
      n.hits = n.flags.map(function (f) { var t = TECH[f] || ["", "", 1]; return { what: f, id: t[0], name: t[1], sev: t[2] }; });
      MORE.forEach(function (m) { if (m[0].test(" " + n.p.cmd + " ")) n.hits.push({ what: m[1], id: m[2], name: m[3], sev: m[4] }); });
      if (n.p.image.charAt(0) === "/" || n.p.ppid == null) LINUX.forEach(function (m) { if (m[0](n.p)) n.hits.push({ what: m[1], id: m[2], name: m[3], sev: m[4] }); });
      n.dns = mine(n, tel.dns);
      n.net = (n.net || []).concat(mine(n, tel.net));
      n.made = mine(n, tel.made);
    });
    tunnels(tel.dns).forEach(function (t) {
      var n = T.all.filter(function (x) { return x.p.host === t.host && low(x.p.image) === low(t.image); })[0];
      if (n) n.hits.push({ what: "sends data out hidden in DNS lookups: " + t.n + " long lookups to " + Object.keys(t.doms).join(", "), id: "T1071.004", name: "Application Layer Protocol: DNS", sev: 4 });
    });
    var dets = T.all.filter(function (n) { return n.hits.length; }).map(function (n) {
      return { n: n, key: n.key, sev: Math.max.apply(null, n.hits.map(function (h) { return h.sev; })) };
    }).sort(function (a, b) { return b.sev - a.sev || (String(a.n.p.time) < String(b.n.p.time) ? -1 : 1); });
    var hosts = T.all.map(function (n) { return n.p.host; }).concat(tel.dns.map(function (q) { return q.host; }))
      .filter(function (h, i, a) { return h && a.indexOf(h) === i; }).sort();
    return { T: T, dets: dets, hosts: hosts };
  }
  function kids(n) { var out = []; n.kids.forEach(function (k) { out.push(k); out = out.concat(kids(k)); }); return out; }

  function mount(el, ctx) {
    K.css("tool-edr-css", CSS);
    var M = { T: { roots: [], all: [] }, dets: [], hosts: [] }, S = { isolate: {}, kill: {}, quarantine: {}, verdicts: {} }, log = [], host = "", cur = null;
    var F = K.frame(el, ctx, {
      title: "EDR console", cls: "ed-box",
      body: '<div class="tl-tabs"><button type="button" data-t="det" class="on">Detections</button><button type="button" data-t="hosts">Hosts</button><button type="button" data-t="log">Response log</button></div>' +
        '<div data-r="det"><div class="tl-row"><label>Severity <select data-r="min"><option value="1">All</option><option value="3">High and critical</option><option value="4">Critical only</option></select></label>' +
        '<label>Verdict <select data-r="vf"><option value="">Any</option><option value="new">Not triaged</option><option value="tp">True positive</option><option value="fp">False positive</option></select></label></div><div data-r="dlist"></div></div>' +
        '<div data-r="hosts" hidden><div data-r="hlist"></div><div data-r="hview"></div></div>' +
        '<div data-r="log" hidden><ol class="ed-log" data-r="loglist"></ol></div>',
      actions: '<button type="button" class="btn dark" data-r="done">Save my response</button>',
      showLabel: "Show the recorded response",
      show: function (a) { load(a, true); keep(); draw(); F.msg("The recorded response is applied. Compare it with yours in the Response log."); }
    });

    function load(s, recorded) {
      if (!s || typeof s !== "object") return;
      ["isolate", "kill", "quarantine"].forEach(function (k) {
        (Array.isArray(s[k]) ? s[k] : []).forEach(function (v) { if (!S[k][v]) { S[k][v] = 1; if (recorded) log.push("recorded  " + k + " " + v); } });
      });
      if (s.verdicts && typeof s.verdicts === "object" && !Array.isArray(s.verdicts)) Object.keys(s.verdicts).forEach(function (k) { S.verdicts[k] = s.verdicts[k]; });
      if (!recorded && Array.isArray(s.log)) log = s.log.slice(-200);
    }
    function lists() { return { isolate: Object.keys(S.isolate), kill: Object.keys(S.kill), quarantine: Object.keys(S.quarantine) }; }
    function keep() { var l = lists(); F.remember({ isolate: l.isolate, kill: l.kill, quarantine: l.quarantine, verdicts: S.verdicts, log: log }); }
    function clock() { var d = new Date(); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (x) { return ("0" + x).slice(-2); }).join(":"); }
    function act(text, tip, bad) { log.push(clock() + "  " + text); keep(); draw(); F.msg(text + (tip ? " " + tip : ""), !!bad); }
    function node(k) { return M.T.all.filter(function (n) { return n.key === k; })[0] || null; }
    function name(n) { return String(n.p.image).split(/[\\/]/).pop() || "?"; }
    function qkey(n) { return n.p.host + "|" + n.p.image; }
    function worst(n) { return n.hits.length ? Math.max.apply(null, n.hits.map(function (h) { return h.sev; })) : 0; }
    function pill(sev) { return sev ? '<span class="tl-pill ' + PILL[sev] + '">' + SEV[sev] + "</span>" : ""; }
    function verdictSel(k) {
      var v = S.verdicts[k] || "";
      return '<select data-v="' + K.esc(k) + '" aria-label="Verdict"><option value=""' + (v ? "" : " selected") + '>Not triaged</option><option value="tp"' + (v === "tp" ? " selected" : "") + '>True positive</option><option value="fp"' + (v === "fp" ? " selected" : "") + ">False positive</option></select>";
    }

    function drawDets() {
      var min = +F.r("min").value || 1, vf = F.r("vf").value;
      var rows = M.dets.filter(function (d) { var v = S.verdicts[d.key] || ""; return d.sev >= min && (!vf || (vf === "new" ? !v : v === vf)); });
      F.r("dlist").innerHTML = rows.length ? '<div class="tl-scroll"><table class="tl-table"><tr><th>Severity</th><th>Time</th><th>Host</th><th>Process</th><th>What it saw</th><th>ATT&amp;CK</th><th>Verdict</th></tr>' + rows.map(function (d) {
        var n = d.n;
        return '<tr data-k="' + K.esc(d.key) + '"><td>' + pill(d.sev) + "</td><td>" + K.esc(n.p.time) + "</td><td>" + (S.isolate[n.p.host] ? '<span class="ed-dot iso"></span>' : "") + K.esc(n.p.host) + "</td><td>" +
          (S.kill[d.key] ? "<s>" + K.esc(name(n)) + "</s>" : K.esc(name(n))) + " <small>(" + n.p.pid + ")</small></td><td>" + n.hits.map(function (h) { return K.esc(h.what); }).join("; ") + "</td><td>" +
          n.hits.filter(function (h, i, a) { return h.id && a.map(function (x) { return x.id; }).indexOf(h.id) === i; }).map(function (h) { return '<span class="tl-pill" title="' + K.esc(h.name) + '">' + K.esc(h.id) + "</span>"; }).join("") + "</td><td>" + verdictSel(d.key) + "</td></tr>";
      }).join("") + "</table></div>" : "<p>No detections match.</p>";
    }
    function drawHosts() {
      F.r("hlist").innerHTML = M.hosts.length ? '<div class="tl-scroll"><table class="tl-table"><tr><th>Host</th><th>Status</th><th>Users</th><th>Programs</th><th>Detections</th><th>Worst</th></tr>' + M.hosts.map(function (h) {
        var ns = M.T.all.filter(function (n) { return n.p.host === h; }), ds = M.dets.filter(function (d) { return d.n.p.host === h; });
        var users = ns.map(function (n) { return n.p.user; }).filter(function (u, i, a) { return u && !/^nt authority\\/i.test(u) && a.indexOf(u) === i; });
        var w = ds.length ? Math.max.apply(null, ds.map(function (d) { return d.sev; })) : 0;
        return '<tr data-h="' + K.esc(h) + '"' + (h === host ? ' style="outline:2px solid var(--m-acc)"' : "") + "><td><b>" + K.esc(h) + "</b></td><td>" + (S.isolate[h] ? '<span class="ed-dot iso"></span>Isolated' : '<span class="ed-dot"></span>Online') + "</td><td>" +
          K.esc(users.join(", ")) + "</td><td>" + ns.length + "</td><td>" + ds.length + "</td><td>" + pill(w) + "</td></tr>";
      }).join("") + "</table></div>" : "<p>No hosts.</p>";
      var v = F.r("hview");
      if (!host) { v.innerHTML = "<p>Click a host to see its programs and act on it.</p>"; return; }
      var roots = M.T.roots.filter(function (n) { return n.p.host === host; });
      function li(n) {
        var cls = "ed-n" + (cur === n.key ? " on" : "") + (S.kill[n.key] ? " dead" : "");
        return '<li><span class="' + cls + '" data-k="' + K.esc(n.key) + '">' + K.esc(name(n)) + " <small>(" + n.p.pid + ")</small> " + pill(worst(n)) + (S.quarantine[qkey(n)] ? ' <span class="tl-pill">quarantined</span>' : "") + "</span>" +
          (n.kids.length ? "<ul>" + n.kids.map(li).join("") + "</ul>" : "") + "</li>";
      }
      v.innerHTML = '<div class="ed-hh"><b>' + K.esc(host) + "</b> " + (S.isolate[host] ? '<span class="ed-dot iso"></span>Isolated from the network' : '<span class="ed-dot"></span>Online') +
        ' <button type="button" class="btn" data-a="iso">' + (S.isolate[host] ? "Release from isolation" : "Isolate host") + "</button></div>" +
        '<div class="ed-tree">' + (roots.length ? "<ul>" + roots.map(li).join("") + "</ul>" : "No process data for this host.") + "</div>" + card();
    }
    function card() {
      var n = cur && node(cur);
      if (!n || n.p.host !== host) return "";
      var q = S.quarantine[qkey(n)], uniq = n.dns.map(function (x) { return x.q; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
      return '<div class="ed-card"><b>' + K.esc(n.p.image) + "</b><div>Process " + n.p.pid + ", parent " + n.p.ppid + ", " + K.esc(n.p.user) + ", started " + K.esc(n.p.time) + "</div>" +
        "<div>Command line: <code>" + K.esc(n.p.cmd) + "</code></div>" +
        (n.hits.length ? "<ul>" + n.hits.map(function (h) { return "<li>" + pill(h.sev) + " " + K.esc(h.what) + (h.id ? " <small>" + K.esc(h.id + " " + h.name) + "</small>" : "") + "</li>"; }).join("") + "</ul>" : "<p>No detections. That doesn't make it safe.</p>") +
        (uniq.length ? "<div>DNS lookups: " + n.dns.length + ", for example <code>" + K.esc(uniq.slice(0, 3).join("  ")) + "</code></div>" : "") +
        (n.net.length ? "<div>Connections: " + K.esc(n.net.slice(0, 5).map(function (x) { return x.dst; }).join(", ")) + "</div>" : "") +
        (n.made.length ? "<div>Files it wrote: <code>" + K.esc(n.made.slice(0, 5).map(function (x) { return x.file; }).join("  ")) + "</code></div>" : "") +
        '<div class="tl-row">' + (S.kill[n.key] ? "<span>Killed.</span>" : '<button type="button" class="btn" data-a="kill">Kill process</button>' + (n.kids.length ? '<button type="button" class="btn" data-a="killtree">Kill it and its children</button>' : "")) +
        '<button type="button" class="btn" data-a="' + (q ? "unquar" : "quar") + '">' + (q ? "Restore file" : "Quarantine file") + "</button><label>Verdict " + verdictSel(n.key) + "</label></div></div>";
    }
    function drawLog() { F.r("loglist").innerHTML = log.length ? log.map(function (l) { return "<li>" + K.esc(l) + "</li>"; }).join("") : "<li>Nothing done yet.</li>"; }
    function draw() {
      drawDets(); drawHosts(); drawLog();
      var l = lists();
      F.note(pl(M.hosts.length, "host") + ", " + pl(M.dets.length, "detection") + ", " + l.isolate.length + " isolated, " + l.kill.length + " killed, " + l.quarantine.length + " quarantined");
    }
    function persistence(h) { return M.dets.some(function (d) { return d.n.p.host === h && d.n.hits.some(function (x) { return x.id === "T1053.005"; }); }); }

    el.querySelector(".tl-tabs").addEventListener("click", function (e) {
      var b = e.target.closest("[data-t]");
      if (!b) return;
      el.querySelectorAll(".tl-tabs button").forEach(function (x) { x.classList.toggle("on", x === b); });
      ["det", "hosts", "log"].forEach(function (t) { F.r(t).hidden = t !== b.getAttribute("data-t"); });
    });
    function openHost(h, k) {
      host = h; cur = k || null;
      el.querySelector('.tl-tabs [data-t="hosts"]').click();
      draw();
    }
    el.addEventListener("change", function (e) {
      var s = e.target.closest("[data-v]");
      if (s) {
        var k = s.getAttribute("data-v");
        if (s.value) S.verdicts[k] = s.value; else delete S.verdicts[k];
        var n = node(k);
        act("verdict " + (s.value === "tp" ? "true positive" : s.value === "fp" ? "false positive" : "cleared") + " on " + (n ? name(n) + " (" + n.p.pid + ") on " + n.p.host : k));
        return;
      }
      if (e.target === F.r("min") || e.target === F.r("vf")) drawDets();
    });
    el.addEventListener("click", function (e) {
      if (e.target.closest("select,button[data-r]")) return;
      var row = e.target.closest("tr[data-k]");
      if (row) { var d = node(row.getAttribute("data-k")); if (d) openHost(d.p.host, d.key); return; }
      var hr = e.target.closest("tr[data-h]");
      if (hr) { host = hr.getAttribute("data-h"); cur = null; draw(); return; }
      var t = e.target.closest(".ed-n[data-k]");
      if (t) { cur = t.getAttribute("data-k"); draw(); return; }
      var a = e.target.closest("[data-a]");
      if (!a) return;
      var kind = a.getAttribute("data-a"), n = cur && node(cur);
      if (kind === "iso") {
        if (S.isolate[host]) { delete S.isolate[host]; act("released " + host + " from isolation", "It can talk to the network again."); return; }
        S.isolate[host] = 1;
        act("isolated " + host, SERVER.test(host) ? host + " is a server: isolating it cuts off everyone who uses it. Agree it with the service owner first and say so in the ticket." :
          host + " can now talk only to this console. You can still kill processes and quarantine files on it.", SERVER.test(host));
        return;
      }
      if (!n) return;
      if (kind === "kill" || kind === "killtree") {
        var all = [n].concat(kind === "killtree" ? kids(n) : []).filter(function (x) { return !S.kill[x.key]; });
        all.forEach(function (x) { S.kill[x.key] = 1; });
        var normal = !n.hits.length && /^nt authority\\|^root$/i.test(n.p.user);
        var tip = normal ? "That was a normal system process with no detections. Killing it can crash the computer or stop a service people need." :
          S.quarantine[qkey(n)] ? "" : persistence(n.p.host) ? "The file is still on disk, and the scheduled task on " + n.p.host + " will start it again at the next sign-in. Quarantine the file too." :
          "The file is still on disk. Quarantine it if it's malicious.";
        act("killed " + all.map(function (x) { return name(x) + " (" + x.p.pid + ")"; }).join(", ") + " on " + n.p.host, tip, normal);
        return;
      }
      if (kind === "quar") {
        S.quarantine[qkey(n)] = 1;
        act("quarantined " + n.p.image + " on " + n.p.host, SYSFILE.test(n.p.image) ? "That's a Windows system file. Quarantining it can stop the computer from working. Restore it unless you're sure." :
          S.kill[n.key] ? "" : "The file is locked away, but the running copy is still in memory. Kill the process too.", SYSFILE.test(n.p.image));
        return;
      }
      if (kind === "unquar") { delete S.quarantine[qkey(n)]; act("restored " + n.p.image + " on " + n.p.host); }
    });
    F.r("done").addEventListener("click", function () {
      var l = lists(), nv = Object.keys(S.verdicts).length, total = l.isolate.length + l.kill.length + l.quarantine.length;
      if (!total && !nv) { F.msg("Act first: give each detection a verdict, then isolate, kill or quarantine only what is really malicious.", true); return; }
      var msg = total ? "Isolated " + pl(l.isolate.length, "host") + ", killed " + pl(l.kill.length, "process") + ", quarantined " + pl(l.quarantine.length, "file") + "." :
        "No containment: " + pl(nv, "verdict") + " given, nothing isolated, killed or quarantined.";
      if (F.answer) {
        ["isolate", "kill", "quarantine"].forEach(function (k) {
          var want = Array.isArray(F.answer[k]) ? F.answer[k] : [];
          if (!want.length && !l[k].length) return;
          var hit = l[k].filter(function (v) { return want.indexOf(v) >= 0; }).length;
          msg += " " + ({ isolate: "Hosts", kill: "Processes", quarantine: "Files" })[k] + ": " + hit + " of the " + want.length + " recorded, plus " + (l[k].length - hit) + " others.";
        });
        var wv = F.answer.verdicts && typeof F.answer.verdicts === "object" && !Array.isArray(F.answer.verdicts) ? F.answer.verdicts : {}, wk = Object.keys(wv);
        if (wk.length) msg += " Verdicts: " + wk.filter(function (k) { return S.verdicts[k] === wv[k]; }).length + " of the " + wk.length + " recorded match.";
      }
      var open = M.dets.filter(function (d) { return d.sev >= 3 && !S.verdicts[d.key]; }).length;
      if (open) msg += " " + pl(open, "high or critical detection") + (open === 1 ? " has" : " have") + " no verdict yet.";
      F.msg(msg);
      F.ready({ isolate: l.isolate, kill: l.kill, quarantine: l.quarantine, verdicts: S.verdicts, n: total + nv, blank: ["isolate", "kill", "quarantine", "verdicts"] },
        "EDR console: isolated " + (l.isolate.join(", ") || "no hosts") + ", killed " + pl(l.kill.length, "process") + ", quarantined " + pl(l.quarantine.length, "file") +
        (nv ? ", " + pl(nv, "verdict") : ""));
    });

    load(F.saved || F.st, false);
    F.note("Loading…");
    F.files().then(function (fs) {
      M = build(K.textFiles(fs));
      if (!M.hosts.length) { F.note(""); F.msg("No endpoint data here. The EDR console reads process lists (CSV files with pid and ppid columns) and Windows or Sysmon event logs."); return; }
      draw();
      var c = M.dets.filter(function (d) { return d.sev === 4; }).length;
      F.msg(M.dets.length ? pl(M.dets.length, "detection") + " on " + pl(M.hosts.length, "host") + (c ? ", " + c + " critical" : "") + ". Start with the worst: click a detection to open its host." :
        "No detections on " + pl(M.hosts.length, "host") + ". That doesn't mean nothing happened: read the hosts' programs.");
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "edr", title: "EDR console", console: true, group: "SOC analyst", mount: mount, build: build, tunnels: tunnels });
})(window);
