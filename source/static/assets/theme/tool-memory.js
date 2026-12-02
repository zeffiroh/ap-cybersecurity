(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var CSS = ".mf-box .mf-con{background:#0f1720;color:#d7e3ea;font:12.5px/1.45 ui-monospace,Consolas,monospace;border:1px solid var(--m-line);padding:6px 8px;height:300px;overflow:auto;white-space:pre;margin-top:6px}" +
    ".mf-box .mf-con .mf-cmd{color:#8fd19e}.mf-box .mf-con .mf-hint{color:#f2c46d;white-space:pre-wrap}.mf-box .mf-in{display:flex;gap:6px;margin-top:4px}.mf-box .mf-in input{flex:1;font:13px ui-monospace,Consolas,monospace}" +
    ".mf-box .mf-tree{font:12.5px/1.6 ui-monospace,Consolas,monospace;border:1px solid var(--m-line);background:var(--m-pane);padding:6px;max-height:320px;overflow:auto;margin-top:6px}" +
    ".mf-box .mf-tree ul{list-style:none;margin:0;padding-left:18px;border-left:1px dotted var(--m-line)}.mf-box .mf-tree>ul{border-left:0;padding-left:0}" +
    ".mf-box .mf-n{cursor:pointer;padding:0 3px;border-radius:3px}.mf-box .mf-n:hover{background:var(--m-line)}.mf-box .mf-n.on{outline:2px solid var(--m-acc)}.mf-box .mf-n.dead{opacity:.7}.mf-box .mf-n.hid{color:#b42318;font-weight:600}" +
    ".mf-box .mf-card{border:1px solid var(--m-line);padding:6px 8px;margin-top:8px;font-size:12.5px}.mf-box .mf-card code{word-break:break-all}.mf-box .mf-card ul{margin:4px 0;padding-left:18px}" +
    ".mf-box .mf-warn{color:#b42318}.mf-box pre.mf-str{margin:6px 0 0;padding:6px;border:1px solid var(--m-line);background:var(--m-win);font:12px/1.45 ui-monospace,Consolas,monospace;max-height:200px;overflow:auto;white-space:pre-wrap;word-break:break-all}" +
    ".mf-box tr[data-pid],.mf-box tr[data-ip]{cursor:pointer}";
  var PLUGINS = ["windows.info", "windows.pslist", "windows.pstree", "windows.psscan", "windows.cmdline", "windows.netscan", "windows.malfind", "windows.dlllist", "windows.handles", "windows.svcscan", "windows.sessions", "windows.dumpfiles", "linux.pslist", "linux.bash", "linux.sockstat"];
  var REFUSE = /^windows\.(hashdump|lsadump|cachedump)|^windows\.registry\.(hashdump|lsadump)/i;
  var PRIVATE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|0\.0\.0\.0|::|\*)/;

  function arr(v) { return Array.isArray(v) ? v : []; }
  function low(s) { return String(s == null ? "" : s).toLowerCase(); }
  function vt(t) { if (!t) return "N/A"; var s = String(t).replace("T", " ").replace(/Z$/, ""); return /\.\d+$/.test(s) ? s : s + ".000000"; }
  function isImage(n) { return /(^|\/)memory\/[^\/]+\.json$/i.test(n); }
  function isCaptured(n) { return /(^|\/)volatility-[^\/]+\.txt$/i.test(n); }
  function ipOf(a) { var s = String(a || ""), i = s.lastIndexOf(":"); return i > 0 ? s.slice(0, i) : s; }
  function portOf(a) { var s = String(a || ""), i = s.lastIndexOf(":"); return i > 0 ? s.slice(i + 1) : ""; }
  function outside(ip) { return !!ip && !PRIVATE.test(ip); }

  function norm(j, name) {
    var img = {};
    Object.keys(j).forEach(function (k) { img[k] = j[k]; });
    img.host = j.host || K.base(name).replace(/\.json$/i, "");
    ["procs", "net", "malfind", "services", "sessions", "filecache", "bash"].forEach(function (k) { img[k] = arr(j[k]); });
    img.procs.forEach(function (p) { p.dlls = arr(p.dlls); p.handles = arr(p.handles); if (p.in_list == null) p.in_list = true; });
    img.profile = j.profile || (img.bash.length ? "linux" : "windows");
    img.file = name;
    return img;
  }
  function toks(line) {
    var t = line.trim().split(/\s+/), out = [];
    for (var i = 0; i < t.length; i++) {
      if (/^\d{4}-\d\d-\d\d$/.test(t[i]) && /^\d\d:\d\d:\d\d/.test(t[i + 1] || "")) { out.push(t[i] + "T" + t[i + 1].replace(/\.\d+$/, "") + "Z"); i++; }
      else out.push(t[i]);
    }
    return out;
  }
  function captured(text, name) {
    var img = { host: "", image: "", procs: [], net: [], malfind: [], services: [], sessions: [], filecache: [], bash: [], profile: "windows", captured_only: true, file: name };
    var by = {}, cur = null, head = false;
    function proc(pid) { return by[pid] || (by[pid] = { pid: pid, dlls: [], handles: [], in_list: true }); }
    String(text).split(/\r?\n/).forEach(function (l) {
      var m = /^\$\s*vol(?:\.py)?\s+-f\s+(\S+)\s+(\S+)/.exec(l);
      if (m) { img.image = img.image || m[1]; cur = m[2]; head = true; return; }
      if (/^#/.test(l) || !l.trim() || !cur) return;
      if (head) { head = false; return; }
      var t = toks(l);
      if (cur === "windows.pslist" && t.length >= 10) {
        var p = proc(+t[0]);
        p.ppid = +t[1]; p.name = t[2]; p.offset = t[3]; p.threads = +t[4]; p.session = t[6] === "N/A" ? null : +t[6];
        p.created = t[8] === "N/A" ? null : t[8]; p.exited = t[9] === "N/A" ? null : t[9];
      } else if (cur === "windows.cmdline" && t.length >= 2) {
        var q = proc(+t[0]), rest = l.trim().replace(/^\d+\s+\S+\s*/, "");
        q.name = q.name || t[1]; q.cmdline = rest;
      } else if (cur === "windows.netscan" && t.length >= 9) {
        img.net.push({ offset: t[0], proto: t[1], local: t[2] + ":" + t[3], remote: t[4] + ":" + t[5], state: t[6], pid: +t[7], created: t[9] || null });
      } else if (cur === "windows.sessions" && t.length >= 6) {
        img.sessions.push({ type: t[0], id: +t[1], pid: +t[2], name: t[3], user: t[4], created: t[5] });
      }
    });
    img.procs = Object.keys(by).map(function (k) { return by[k]; }).filter(function (p) { return p.name; }).sort(function (a, b) { return a.pid - b.pid; });
    var hm = /^([a-z0-9-]+?)-\d{8}/i.exec(img.image);
    img.host = hm ? hm[1] : K.base(name).replace(/^volatility-|\.txt$/gi, "");
    return img;
  }
  function images(files) {
    var out = [], hosts = {};
    Object.keys(files || {}).sort().forEach(function (n) {
      if (!isImage(n)) return;
      var j = K.json(files[n]);
      if (j && Array.isArray(j.procs)) { var img = norm(j, n); hosts[img.host] = 1; out.push({ file: n, img: img }); }
    });
    Object.keys(files || {}).sort().forEach(function (n) {
      if (!isCaptured(n)) return;
      var img = captured(files[n], n);
      if (img.procs.length && !hosts[img.host]) out.push({ file: n, img: img });
    });
    return out;
  }
  function pad(rows) {
    var w = [];
    rows.forEach(function (r) { r.forEach(function (c, i) { w[i] = Math.max(w[i] || 0, String(c).length); }); });
    return rows.map(function (r) { return r.map(function (c, i) { return i === r.length - 1 ? String(c) : String(c) + new Array(w[i] - String(c).length + 3).join(" "); }).join("").replace(/\s+$/, ""); }).join("\n");
  }
  function table(head, rows) { return pad([head]) + "\n\n" + (rows.length ? pad(rows) : ""); }
  function pids(args) {
    var i = args.indexOf("--pid"), out = [];
    if (i < 0) return null;
    for (var k = i + 1; k < args.length && /^\d+$/.test(args[k]); k++) out.push(+args[k]);
    return out;
  }
  function pick(list, want) { return want ? list.filter(function (x) { return want.indexOf(+x.pid) >= 0; }) : list; }
  function byPid(img, pid) { return img.procs.filter(function (p) { return p.pid === +pid; })[0]; }
  function nameOf(img, pid) { var p = byPid(img, pid); return p ? p.name : "N/A"; }
  function n(v) { return v == null || v === "" ? "N/A" : v; }

  function run(img, line) {
    var args = String(line || "").trim().split(/\s+/).filter(Boolean), out = { text: "", plugin: "", pids: [] };
    if (args[0] === "vol" || args[0] === "vol.py") { var f = args.indexOf("-f"); args = args.slice(f >= 0 ? f + 2 : 1); }
    var pl = args[0] || "", want = pids(args);
    out.plugin = pl;
    if (!pl) return out;
    if (pl === "help" || pl === "-h" || pl === "--help") { out.text = "Plugins on this image:\n  " + PLUGINS.filter(function (x) { return x.indexOf(img.profile) === 0; }).join("\n  ") + "\nOptions: --pid N [N ...] for cmdline, netscan, malfind, dlllist, handles, dumpfiles; --dump for malfind.\nStart with windows.info and windows.pstree, so you know what normal looks like."; return out; }
    if (REFUSE.test(pl)) { out.refused = true; out.text = "Refused. " + pl + " reads password hashes out of memory. Triage doesn't need them, and copying staff secrets into your notes makes a second incident. Treat every account signed in to this host as exposed and ask for resets instead."; return out; }
    if (PLUGINS.indexOf(pl) < 0) { out.text = "vol: error: argument PLUGIN: invalid choice " + pl + " (type help for the list)"; out.bad = true; return out; }
    if (pl.indexOf(img.profile) !== 0) { out.text = "Unsatisfied requirement: this is a " + img.profile + " image. Use the " + img.profile + ".* plugins."; out.bad = true; return out; }
    if (img.captured_only && ["windows.pslist", "windows.cmdline", "windows.netscan", "windows.sessions", "windows.pstree"].indexOf(pl) < 0) {
      out.text = "Only the saved output of pslist, cmdline, netscan and sessions is in " + K.base(img.file) + ". The image itself stays in the evidence locker."; out.bad = true; return out;
    }
    var P = img.procs, listed = P.filter(function (p) { return p.in_list; });
    if (pl === "windows.info") {
      out.text = table(["Variable", "Value"], [["Kernel Base", "0xf8016a200000"], ["Is64Bit", "True"], ["layer_name", "0 WindowsIntel32e"], ["memory_layer", "1 FileLayer"], ["SystemTime", vt(img.captured)], ["NtSystemRoot", "C:\\Windows"], ["NtProductType", /server/i.test(img.os) ? "NtProductServer" : "NtProductWinNt"], ["OS (from the image)", n(img.os)], ["Image", n(img.image)], ["Image size", img.size_gb ? img.size_gb + " GB" : "N/A"]]);
    } else if (pl === "windows.pslist" || pl === "windows.psscan") {
      var L = pl === "windows.pslist" ? listed : P;
      out.text = table(["PID", "PPID", "ImageFileName", "Offset(V)", "Threads", "Handles", "SessionId", "Wow64", "CreateTime", "ExitTime", "File output"],
        L.map(function (p) { return [p.pid, p.ppid, p.name, n(p.offset), n(p.threads), "-", n(p.session), p.wow64 ? "True" : "False", vt(p.created), vt(p.exited), "Disabled"]; }));
      out.pids = L.map(function (p) { return p.pid; });
    } else if (pl === "windows.pstree") {
      var rows = [], seen = {};
      (function walk(list, d) { list.forEach(function (p) { if (seen[p.pid]) return; seen[p.pid] = 1; rows.push([new Array(d + 1).join("*") + (d ? " " : "") + p.pid, p.ppid, p.name, n(p.offset), n(p.threads), "-", n(p.session), "False", vt(p.created), vt(p.exited), n(p.cmdline), n(p.path)]); walk(listed.filter(function (c) { return c.ppid === p.pid; }), d + 1); }); })(listed.filter(function (p) { return !byPid(img, p.ppid) || !byPid(img, p.ppid).in_list; }), 0);
      out.text = table(["PID", "PPID", "ImageFileName", "Offset(V)", "Threads", "Handles", "SessionId", "Wow64", "CreateTime", "ExitTime", "Cmd", "Path"], rows);
    } else if (pl === "windows.cmdline") {
      var C = pick(listed.concat(P.filter(function (p) { return !p.in_list && want; })), want);
      out.text = table(["PID", "Process", "Args"], C.map(function (p) { return [p.pid, p.name, p.cmdline == null ? "Required memory at 0x0 is not valid (process exited?)" : p.cmdline || "-"]; }));
      out.pids = C.map(function (p) { return p.pid; });
    } else if (pl === "windows.netscan") {
      var Nn = pick(img.net, want);
      out.text = table(["Offset", "Proto", "LocalAddr", "LocalPort", "ForeignAddr", "ForeignPort", "State", "PID", "Owner", "Created"], Nn.map(function (c) { return [n(c.offset), c.proto, ipOf(c.local), portOf(c.local), ipOf(c.remote), portOf(c.remote), n(c.state), c.pid, nameOf(img, c.pid), vt(c.created)]; }));
      out.pids = Nn.map(function (c) { return c.pid; });
    } else if (pl === "windows.malfind") {
      var M = pick(img.malfind, want), dump = args.indexOf("--dump") >= 0;
      out.text = table(["PID", "Process", "Start VPN", "End VPN", "Tag", "Protection", "CommitCharge", "PrivateMemory", "File output", "Notes", "Hexdump", "Disasm"], M.map(function (r) {
        return [r.pid, nameOf(img, r.pid), r.start, r.end, n(r.tag), r.protect, n(r.commit), n(r.private), dump ? "pid." + r.pid + ".vad." + r.start + "-" + r.end + ".dmp" : "Disabled", /^4d 5a/i.test(r.hex) ? "MZ header" : "N/A", r.hex, arr(r.disasm).join("; ")];
      }));
      out.pids = M.map(function (r) { return r.pid; });
      if (dump) out.dumps = M.map(function (r) { return { pid: r.pid, what: "region " + r.start + " in " + nameOf(img, r.pid), sha256: r.sha256 || "", strings: r.strings || "", mz: /^4d 5a/i.test(r.hex) }; });
    } else if (pl === "windows.dlllist") {
      if (!want) { out.text = "Name a process: windows.dlllist --pid N"; out.bad = true; return out; }
      var D = [];
      pick(P, want).forEach(function (p) { p.dlls.forEach(function (d) { D.push([p.pid, p.name, d.base, d.size, d.name, d.path, "N/A", "Disabled"]); }); });
      out.text = table(["PID", "Process", "Base", "Size", "Name", "Path", "LoadTime", "File output"], D);
      out.pids = want;
    } else if (pl === "windows.handles") {
      if (!want) { out.text = "Name a process: windows.handles --pid N"; out.bad = true; return out; }
      var H = [];
      pick(P, want).forEach(function (p) { p.handles.forEach(function (x) { H.push([p.pid, p.name, x.offset, x.value, x.type, x.access, x.name]); }); });
      out.text = table(["PID", "Process", "Offset", "HandleValue", "Type", "GrantedAccess", "Name"], H);
      out.pids = want;
    } else if (pl === "windows.svcscan") {
      out.text = table(["Offset", "Order", "PID", "Start", "State", "Type", "Name", "Display", "Binary"], img.services.map(function (s) { return [n(s.offset), n(s.order), n(s.pid), n(s.start), n(s.state), n(s.type), s.name, n(s.display), n(s.binary)]; }));
    } else if (pl === "windows.sessions") {
      out.text = table(["Session Type", "Session ID", "Process ID", "Process Name", "User Name", "Create Time"], img.sessions.map(function (s) { return [n(s.type), n(s.id), s.pid, n(s.name), n(s.user), vt(s.created)]; }));
    } else if (pl === "windows.dumpfiles") {
      if (!want) { out.text = "Name a process: windows.dumpfiles --pid N"; out.bad = true; return out; }
      var FC = pick(img.filecache, want);
      out.text = table(["Cache", "FileObject", "FileName", "Result"], FC.map(function (f) { return [f.kind || "DataSectionObject", "0xc10e4" + (1000 + f.size % 9000).toString(16), f.path, f.sha256 ? "file." + f.pid + "." + K.base(f.path.replace(/\\/g, "/")) + ".img" : "Error dumping file (incomplete in memory)"]; }));
      if (!FC.length) out.text += "No file objects for that process are still in memory.";
      out.pids = want;
      out.dumps = FC.filter(function (f) { return f.sha256; }).map(function (f) { return { pid: f.pid, what: "file " + f.path, path: f.path, sha256: f.sha256, strings: f.strings || "", file: true }; });
      FC.filter(function (f) { return f.note; }).forEach(function (f) { out.text += "\n# " + f.path + ": " + f.note; });
    } else if (pl === "linux.pslist") {
      out.text = table(["OFFSET (V)", "PID", "TID", "PPID", "COMM", "CREATION TIME", "File output"], listed.map(function (p) { return [n(p.offset), p.pid, p.pid, p.ppid, p.name, vt(p.created), "Disabled"]; }));
      out.pids = listed.map(function (p) { return p.pid; });
    } else if (pl === "linux.bash") {
      out.text = table(["PID", "Process", "CommandTime", "Command"], img.bash.map(function (b) { return [b.pid, nameOf(img, b.pid), vt(b.time), b.command]; }));
    } else if (pl === "linux.sockstat") {
      out.text = table(["NetNS", "Process Name", "PID", "TID", "FD", "Family", "Type", "Proto", "Source Addr", "Source Port", "Destination Addr", "Destination Port", "State"], img.net.map(function (c) { return ["4026531840", nameOf(img, c.pid), c.pid, c.pid, n(c.fd), /6/.test(c.proto) ? "AF_INET6" : "AF_INET", "STREAM", "TCP", ipOf(c.local), portOf(c.local), ipOf(c.remote), portOf(c.remote), n(c.state)]; }));
    }
    return out;
  }
  function flags(img) {
    var E = global.AayatTools.get("edr"), out = {};
    if (!E || !E.build) return out;
    var csv = "time,host,pid,ppid,user,image,command_line\n" + img.procs.map(function (p) {
      return [vt(p.created).replace(/\.\d+$/, ""), img.host, p.pid, p.ppid, p.user || "", p.path || p.name, p.cmdline || ""].map(function (c) { c = String(c == null ? "" : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(",");
    }).join("\n") + "\n";
    try {
      E.build({ "memory-procs.csv": csv }).dets.forEach(function (d) { out[d.n.p.pid] = d.n.hits.map(function (h) { return h.what + (h.id ? " (" + h.id + ")" : ""); }); });
    } catch (e) { return {}; }
    return out;
  }
  function hidden(img) {
    return img.procs.filter(function (p) { return !p.in_list; }).map(function (p) { return p.pid; });
  }
  function confirm(files, host, sha) {
    var D = global.AayatTools.get("disk"), hit = null;
    if (!D || !sha) return null;
    D.images(files).forEach(function (x) { if (x.img.host === host) x.img.files.forEach(function (f) { if (low(f.sha256) === low(sha)) hit = f.path; }); });
    return hit;
  }

  function mount(el, ctx) {
    K.css("tool-memory-css", CSS);
    var imgs = [], cur = null, files = {}, intel = {}, FL = {}, tab = "con", sel = null, ran = {}, S = { findings: {}, dumps: {} }, hist = [], hi = 0;
    var F = K.frame(el, ctx, {
      title: "Memory forensics", cls: "mf-box",
      body: '<div class="tl-row"><label class="tl-grow">Image <select data-r="host"></select></label></div>' +
        '<div class="tl-tabs"><button type="button" data-t="con" class="on">Console</button><button type="button" data-t="procs">Processes</button><button type="button" data-t="net">Network</button><button type="button" data-t="find">Findings</button></div>' +
        '<div data-r="con"><div class="mf-con" data-r="out" tabindex="0"></div><div class="mf-in"><input data-r="cmd" placeholder="windows.pstree" autocomplete="off" spellcheck="false" aria-label="Plugin"><button type="button" class="btn dark" data-r="run">Run</button></div></div>' +
        '<div data-r="procs" hidden><div class="tl-row"><label style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" data-r="cmp"> Compare pslist and psscan</label></div><div class="mf-tree" data-r="tree"></div><div data-r="pcard"></div></div>' +
        '<div data-r="net" hidden><div class="tl-scroll" data-r="nlist"></div><div data-r="ncard"></div></div>' +
        '<div data-r="find" hidden><div data-r="flist"></div><div data-r="dlist"></div></div>',
      actions: '<button type="button" class="btn dark" data-r="done">Save my findings</button><button type="button" class="btn" data-r="dl">Download findings (CSV)</button>',
      showLabel: "Show the recorded findings",
      show: function (a) {
        arr(a.pids).forEach(function (p) { var x = byPid(cur, p); if (x && !S.findings[p]) S.findings[p] = { pid: +p, name: x.name, plugin: "recorded", why: "from the recorded answer" }; });
        keep(); draw(); F.msg("The recorded findings are added. Compare them in Findings.");
      }
    });
    function say(t, cls) { var o = F.r("out"), d = document.createElement("div"); if (cls) d.className = cls; d.textContent = t; o.appendChild(d); o.scrollTop = o.scrollHeight; }
    function list(o) { return Object.keys(o).map(function (k) { return o[k]; }); }
    function keep() {
      F.remember({ host: cur ? cur.host : "", findings: list(S.findings), dumps: list(S.dumps), ran: Object.keys(ran) });
      try { K.shared("memory", K.caseKey(files), list(S.dumps).length ? { dumps: list(S.dumps), at: new Date().toISOString() } : null); } catch (e) { return; }
    }
    function show(t) {
      tab = t;
      el.querySelectorAll(".tl-tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-t") === t); });
      ["con", "procs", "net", "find"].forEach(function (k) { F.r(k).hidden = k !== t; });
      draw();
    }
    function exec(line) {
      line = String(line || "").trim();
      if (!line) return;
      hist.push(line); hi = hist.length;
      say("$ vol -f " + (cur.image || cur.host) + " " + line.replace(/^vol(\.py)?\s+(-f\s+\S+\s+)?/, ""), "mf-cmd");
      var r = run(cur, line);
      if (r.plugin === "windows.malfind" && !ran["windows.pstree"] && !ran["windows.pslist"] && !ran["windows.info"]) say("Hint: start with windows.info and windows.pstree, so you know what normal looks like on this host before you hunt for odd memory. malfind flags plenty of honest programs.", "mf-hint");
      say(r.text || "");
      if (!r.bad && !r.refused && r.plugin) ran[r.plugin] = 1;
      if (r.refused) F.msg(r.text, true);
      arr(r.dumps).forEach(function (d) { dumped(d); });
      if (r.plugin === "windows.malfind" && !r.bad) {
        var b = cur.malfind.filter(function (m) { return !/^4d 5a/i.test(m.hex); });
        if (b.length) say("Hint: an RWX region without an MZ header is often a program's own just-in-time code (script engines, backup agents, browsers). Check the process's path, parent and dlls before you call it injection.", "mf-hint");
      }
      keep(); draw();
    }
    function dumped(d) {
      var key = d.pid + "|" + d.what;
      d.host = cur.host;
      var I = intel[low(d.sha256)], disk = confirm(files, cur.host, d.sha256);
      d.intel = I ? I.verdict : ""; d.disk = disk || "";
      S.dumps[key] = d;
      var H = global.AayatTools.get("hex"), ss = d.strings ? (H && H.strings ? H.strings(K.bytes(d.strings), 4).map(function (x) { return x[1]; }) : d.strings.split("\n")) : [];
      say("Dumped " + d.what + "\nSHA-256 " + (d.sha256 || "(none)") + (ss.length ? "\nstrings:\n  " + ss.slice(0, 12).join("\n  ") : ""));
      var m = [];
      if (I) m.push("Indicators: this hash is " + I.verdict + " in " + (I.source || "the case intel") + (arr(I.attack).length ? " (" + I.attack.join(", ") + ")" : "") + ".");
      if (disk) m.push("Confirmed on disk: the same SHA-256 as " + disk + " in the disk image.");
      if (d.mz && !I) m.push("An MZ header in private executable memory: a program loaded by hand, not by Windows. Send the dump to the Malware sandbox and the hash to Indicators.");
      if (m.length) { say(m.join(" "), "mf-hint"); F.msg(m.join(" ")); }
    }
    function addFinding(pid, why) {
      var p = byPid(cur, pid);
      if (!p) return;
      if (S.findings[pid]) { delete S.findings[pid]; keep(); draw(); F.msg("Finding removed."); return; }
      var seen = ran["windows.cmdline"] || ran["windows.pstree"] || ran["windows.dlllist"];
      S.findings[pid] = { pid: p.pid, name: p.name, plugin: why.plugin, why: why.text };
      keep(); draw();
      F.msg(seen ? "Added " + p.name + " (" + p.pid + ") to Findings. Next: hand its hashes and addresses to Indicators, and confirm on disk." : "Added, but check it before you call it bad: a name alone proves nothing. Look at its path, its parent and its command line (windows.pstree, windows.cmdline --pid " + p.pid + ").", !seen);
    }
    function whyOf(p) {
      var w = [];
      if (!p.in_list) w.push("in psscan, not in pslist");
      arr(FL[p.pid]).forEach(function (x) { w.push(x); });
      cur.net.filter(function (c) { return c.pid === p.pid && outside(ipOf(c.remote)); }).forEach(function (c) { w.push("talked to " + c.remote); });
      cur.malfind.filter(function (m) { return m.pid === p.pid && /^4d 5a/i.test(m.hex); }).forEach(function (m) { w.push("MZ header in RWX memory at " + m.start); });
      return w;
    }
    function drawTree() {
      var cmp = F.r("cmp").checked, P = cur.procs, roots = P.filter(function (p) { var q = byPid(cur, p.ppid); return !q || q === p || (!cmp && !q.in_list); });
      function li(p) {
        var kids = P.filter(function (c) { return c.ppid === p.pid && c !== p; }), fl = FL[p.pid];
        if (!cmp && !p.in_list) return "";
        return '<li><span class="mf-n' + (sel === p.pid ? " on" : "") + (p.exited ? " dead" : "") + (cmp && !p.in_list ? " hid" : "") + '" data-p="' + p.pid + '">' + K.esc(p.name) + " (" + p.pid + ")" +
          (p.exited ? " exited " + K.esc(vt(p.exited).slice(11, 19)) : "") + (cmp && !p.in_list ? " &larr; psscan only" : "") + (fl ? ' <span class="tl-pill hi">' + fl.length + "</span>" : "") + (S.findings[p.pid] ? " &#9733;" : "") + "</span>" +
          (kids.length ? "<ul>" + kids.map(li).join("") + "</ul>" : "") + "</li>";
      }
      F.r("tree").innerHTML = "<ul>" + roots.map(li).join("") + "</ul>" + (cmp ? "<p>" + (hidden(cur).length ? "Red: found by psscan (scanning all memory) but missing from pslist (the kernel's list). The process exited or was unlinked to hide it." : "pslist and psscan agree on this image.") + "</p>" : "");
      var p = sel != null && byPid(cur, sel);
      if (!p) { F.r("pcard").innerHTML = "<p>Click a process to pivot to its command line, DLLs, handles and connections.</p>"; return; }
      var par = byPid(cur, p.ppid), w = whyOf(p), conns = cur.net.filter(function (c) { return c.pid === p.pid; });
      F.r("pcard").innerHTML = '<div class="mf-card"><b>' + K.esc(p.name) + " (PID " + p.pid + ")</b>" + (p.in_list ? "" : ' <span class="tl-pill hi">psscan only</span>') +
        "<div>Parent: " + (par ? K.esc(par.name) + " (" + par.pid + ")" : p.ppid + " (not in memory)") + (p.user ? ", user " + K.esc(p.user) : "") + "</div>" +
        "<div>Path: <code>" + K.esc(p.path || "unknown") + "</code></div><div>Command line: <code>" + K.esc(p.cmdline == null ? "not captured" : p.cmdline || "-") + "</code></div>" +
        "<div>Started " + K.esc(vt(p.created)) + " UTC" + (p.exited ? ", exited " + K.esc(vt(p.exited)) : "") + "</div>" +
        (w.length ? '<ul>' + w.map(function (x) { return '<li class="mf-warn">' + K.esc(x) + "</li>"; }).join("") + "</ul>" : "<p>No flags. That alone doesn't make it safe.</p>") +
        '<div class="tl-row"><button type="button" class="btn" data-run="windows.cmdline --pid ' + p.pid + '">cmdline</button><button type="button" class="btn" data-run="windows.dlllist --pid ' + p.pid + '">dlls</button>' +
        '<button type="button" class="btn" data-run="windows.handles --pid ' + p.pid + '">handles</button><button type="button" class="btn" data-run="windows.netscan --pid ' + p.pid + '">net (' + conns.length + ")</button>" +
        '<button type="button" class="btn" data-run="windows.malfind --pid ' + p.pid + ' --dump">dump memory</button><button type="button" class="btn" data-run="windows.dumpfiles --pid ' + p.pid + '">dump its file</button>' +
        '<button type="button" class="btn dark" data-find="' + p.pid + '">' + (S.findings[p.pid] ? "Remove the finding" : "Add to findings") + "</button></div></div>";
    }
    function drawNet() {
      F.r("nlist").innerHTML = cur.net.length ? '<table class="tl-table"><tr><th>Proto</th><th>Local</th><th>Foreign</th><th>State</th><th>PID</th><th>Owner</th><th>Created (UTC)</th></tr>' + cur.net.map(function (c) {
        var ip = ipOf(c.remote), o = outside(ip);
        return '<tr data-ip="' + K.esc(ip) + '" data-pid="' + c.pid + '"><td>' + K.esc(c.proto) + "</td><td>" + K.esc(c.local) + "</td><td>" + (o ? "<b>" + K.esc(c.remote) + "</b> " + '<span class="tl-pill mid">outside</span>' : K.esc(c.remote)) + "</td><td>" + K.esc(c.state || "") + "</td><td>" + c.pid + "</td><td>" + K.esc(nameOf(cur, c.pid)) + "</td><td>" + K.esc(vt(c.created).slice(0, 19)) + "</td></tr>";
      }).join("") + "</table>" : "<p>No connections in this image.</p>";
    }
    function drawFind() {
      var f = list(S.findings), d = list(S.dumps);
      F.r("flist").innerHTML = f.length ? '<table class="tl-table"><tr><th>PID</th><th>Process</th><th>Plugin</th><th>Why</th></tr>' + f.map(function (x) { return "<tr><td>" + x.pid + "</td><td>" + K.esc(x.name) + "</td><td>" + K.esc(x.plugin) + "</td><td>" + K.esc(x.why) + "</td></tr>"; }).join("") + "</table>" : "<p>No findings yet. Add a process from the Processes tab.</p>";
      F.r("dlist").innerHTML = d.length ? "<h4>Dumps</h4><table class=\"tl-table\"><tr><th>What</th><th>SHA-256</th><th>Indicators</th><th>On disk</th></tr>" + d.map(function (x) { return "<tr><td>" + K.esc(x.what) + "</td><td><code>" + K.esc(x.sha256) + "</code></td><td>" + K.esc(x.intel || "not in the intel") + "</td><td>" + K.esc(x.disk || "") + "</td></tr>"; }).join("") + "</table><p>Dump hashes are shared with the Malware sandbox and Indicators for this case.</p>" : "";
    }
    function draw() {
      if (!cur) return;
      if (tab === "procs") drawTree();
      if (tab === "net") drawNet();
      if (tab === "find") drawFind();
      F.note(cur.host + (cur.captured_only ? " (saved output only)" : "") + ", " + cur.procs.length + " processes, " + Object.keys(S.findings).length + " findings, " + Object.keys(S.dumps).length + " dumps");
    }
    function choose(h) {
      cur = (imgs.filter(function (x) { return x.img.host === h; })[0] || imgs[0]).img;
      FL = flags(cur); sel = null;
      F.r("out").innerHTML = "";
      say("Memory image " + (cur.image || cur.host) + (cur.captured ? ", captured " + vt(cur.captured).slice(0, 19) + " UTC" : "") + (cur.by ? " by " + cur.by : "") + ".\nType help for the plugins. Start with windows.info, then windows.pstree.", "mf-hint");
      if (cur.captured_only) say("This is the analyst's saved output (" + K.base(cur.file) + "), not the image: pslist, cmdline, netscan and sessions only.", "mf-hint");
      show(tab);
    }

    el.querySelector(".tl-tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-t]"); if (b) show(b.getAttribute("data-t")); });
    F.r("host").addEventListener("change", function () { choose(this.value); });
    F.r("cmp").addEventListener("change", function () { if (this.checked) ran["windows.psscan"] = 1; drawTree(); });
    F.r("run").addEventListener("click", function () { exec(F.r("cmd").value); F.r("cmd").value = ""; });
    F.r("cmd").addEventListener("keydown", function (e) {
      var i = this;
      if (e.key === "Enter") { e.preventDefault(); exec(i.value); i.value = ""; }
      else if (e.key === "Tab") {
        e.preventDefault();
        var m = PLUGINS.filter(function (p) { return p.indexOf(i.value.trim()) === 0; });
        if (m.length === 1) i.value = m[0] + " "; else if (m.length) say(m.join("  "));
      } else if (e.key === "ArrowUp" && hi > 0) { e.preventDefault(); i.value = hist[--hi]; }
      else if (e.key === "ArrowDown" && hi < hist.length) { e.preventDefault(); hi++; i.value = hist[hi] || ""; }
    });
    el.addEventListener("click", function (e) {
      var p = e.target.closest("[data-p]");
      if (p) { sel = +p.getAttribute("data-p"); drawTree(); return; }
      var r = e.target.closest("[data-run]");
      if (r) { exec(r.getAttribute("data-run")); show("con"); return; }
      var f = e.target.closest("[data-find]");
      if (f) { var x = byPid(cur, f.getAttribute("data-find")), w = whyOf(x); addFinding(x.pid, { plugin: !x.in_list ? "windows.psscan" : cur.net.some(function (c) { return c.pid === x.pid; }) ? "windows.netscan" : "windows.pstree", text: w.join("; ") || "chosen by the analyst" }); drawTree(); return; }
      var t = e.target.closest("tr[data-ip]");
      if (t) {
        var ip = t.getAttribute("data-ip"), I = intel[low(ip)];
        sel = +t.getAttribute("data-pid");
        F.r("ncard").innerHTML = '<div class="mf-card"><b>' + K.esc(ip) + "</b> " + (outside(ip) ? "is outside the company network." : "is inside the company network.") + " " + (I ? "Indicators: " + K.esc(I.verdict) + " (" + K.esc(I.source || "") + (arr(I.tags).length ? ", " + K.esc(I.tags.join(", ")) : "") + ")." : outside(ip) ? "Not in this case's intel. Open Indicators and ATT&amp;CK to look it up, and check the proxy and firewall logs for the same address." : "") +
          '<div class="tl-row"><button type="button" class="btn" data-p="' + sel + '">Open PID ' + sel + " in Processes</button></div></div>";
        return;
      }
    });
    F.r("ncard").addEventListener("click", function (e) { if (e.target.closest("[data-p]")) show("procs"); });
    F.r("dl").addEventListener("click", function () {
      var f = list(S.findings);
      if (!f.length) { F.msg("Add a finding first.", true); return; }
      K.download("memory-findings.csv", "host,pid,process,plugin,why\n" + f.map(function (x) { return [cur.host, x.pid, x.name, x.plugin, x.why].map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\n") + "\n", "text/csv");
    });
    F.r("done").addEventListener("click", function () {
      var f = list(S.findings), d = list(S.dumps);
      if (!f.length && !d.length) { F.msg("Add the processes that matter to Findings first, and dump what you will hand on.", true); return; }
      var msg = f.length + (f.length === 1 ? " finding" : " findings") + ", " + d.length + (d.length === 1 ? " dump" : " dumps") + ".";
      if (F.answer && Array.isArray(F.answer.pids)) {
        var got = F.answer.pids.filter(function (p) { return S.findings[p]; }).length;
        msg += " " + got + " of the " + F.answer.pids.length + " recorded processes are in yours.";
      }
      F.msg(msg);
      F.ready({ host: cur.host, pids: f.map(function (x) { return x.pid; }), findings: f.map(function (x) { return x.pid + " " + x.name + " " + x.plugin + ": " + x.why; }), hidden: hidden(cur).filter(function (p) { return S.findings[p]; }),
        dumps: d.map(function (x) { return x.sha256; }), confirmed: d.filter(function (x) { return x.disk; }).map(function (x) { return x.disk; }), malicious: d.filter(function (x) { return x.intel === "malicious"; }).map(function (x) { return x.sha256; }), ran: Object.keys(ran), n: f.length, blank: ["pids"] },
        "Memory forensics (" + cur.host + "): " + f.map(function (x) { return x.name + " " + x.pid + " (" + x.why + ")"; }).join("; ") + (d.length ? ". Dumped: " + d.map(function (x) { return x.what + " " + x.sha256; }).join("; ") : ""));
    });

    var sv = F.saved || F.st || {};
    F.note("Loading…");
    F.files().then(function (fs) {
      files = K.textFiles(fs);
      imgs = images(files);
      var IOC = global.AayatTools.get("ioc");
      intel = IOC && IOC.intel ? IOC.intel(files) : {};
      if (!imgs.length) { F.note(""); F.msg("No memory image in this case. Memory forensics reads memory/HOST.json images and saved volatility-*.txt output; try it on its practice bench, or on seminar 5."); return; }
      F.r("host").innerHTML = imgs.map(function (x) { return '<option value="' + K.esc(x.img.host) + '">' + K.esc(x.img.host + " (" + (x.img.image || x.file) + ")") + "</option>"; }).join("");
      var want = sv.file || sv.host || "", first = imgs.filter(function (x) { return x.file === want || x.img.host === want; })[0] || imgs[0];
      F.r("host").value = first.img.host;
      choose(first.img.host);
      arr(sv.findings).forEach(function (x) { if (x && x.pid != null && byPid(cur, x.pid)) S.findings[x.pid] = x; });
      arr(sv.dumps).forEach(function (x) { if (x && x.sha256) S.dumps[x.pid + "|" + x.what] = x; });
      arr(sv.ran).forEach(function (k) { ran[k] = 1; });
      draw();
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "memory", title: "Memory forensics", console: true, group: "Incident responder", mount: mount, images: images, captured: captured, run: run, flags: flags, hidden: hidden, confirm: confirm });
})(window);
