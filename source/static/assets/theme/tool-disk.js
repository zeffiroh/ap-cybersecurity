(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var CSS = ".dk-box .dk-split{display:flex;gap:8px;align-items:flex-start;margin-top:8px}.dk-box .dk-tree{flex:0 0 230px;max-height:380px;overflow:auto;border:1px solid var(--m-line);background:var(--m-pane);font:12px/1.6 ui-monospace,Consolas,monospace;padding:4px}" +
    ".dk-box .dk-tree div{cursor:pointer;white-space:nowrap;padding:0 4px;border-radius:3px}.dk-box .dk-tree div:hover{background:var(--m-line)}.dk-box .dk-tree div.on{outline:2px solid var(--m-acc)}" +
    ".dk-box .dk-main{flex:1;min-width:0}.dk-box .dk-split .tl-scroll{margin-top:0;max-height:380px}.dk-box td.dk-t{white-space:nowrap;font:12px ui-monospace,Consolas,monospace}.dk-box td.dk-p{font:12px ui-monospace,Consolas,monospace;word-break:break-all}" +
    ".dk-box tr.dk-del td{color:#7a7f87;font-style:italic}.dk-box tr[data-f]{cursor:pointer}.dk-box tr.dk-on td{background:#fff3cd}.dk-box .dk-star{cursor:pointer;border:0;background:none;font-size:15px;color:#b7791f;padding:0 2px}" +
    ".dk-box .dk-card{border:1px solid var(--m-line);padding:6px 8px;margin-top:8px;font-size:12.5px}.dk-box .dk-card code{word-break:break-all}.dk-box .dk-card ul{margin:4px 0;padding-left:18px}" +
    ".dk-box .dk-warn{color:#b42318}.dk-box pre.dk-str{margin:6px 0 0;padding:6px;border:1px solid var(--m-line);background:var(--m-win);font:12px/1.45 ui-monospace,Consolas,monospace;max-height:220px;overflow:auto;white-space:pre-wrap;word-break:break-all}" +
    ".dk-box .dk-info td:first-child{white-space:nowrap;color:var(--m-mute,#556);padding-right:12px}.dk-box .dk-tz{font-size:12px;margin-top:6px}.dk-box .tl-tabs button.dk-locked{opacity:.45;cursor:not-allowed}";
  var TZ = { "india standard time": 330, "utc": 0, "coordinated universal time": 0, "gmt standard time": 0, "singapore standard time": 480, "arabian standard time": 240, "w. europe standard time": 60 };
  var WRITABLE = /^[a-z]:\\users\\(public|[^\\]+\\(downloads|desktop|appdata))\\|^[a-z]:\\(windows\\temp|programdata|perflogs)\\|\\temp\\|^\/(tmp|var\/tmp|dev\/shm)\/|^\/home\/[^\/]+\/\./i;
  var RUNS = /\.(exe|dll|ps1|cmd|bat|vbs|js|hta|scr|sh|py|elf)$/i;
  var STARTUP = /\\Start Menu\\Programs\\Startup\\[^\\]+$/i;
  var KINDS = { file: "File", prefetch: "Prefetch", registry: "Registry", browser: "Browser", recycle: "Recycle Bin", usn: "USN journal", bash: "Shell history" };

  function ms(t) { var v = Date.parse(t || ""); return isNaN(v) ? null : v; }
  function utc(t) { var v = ms(t); return v == null ? String(t || "") : new Date(v).toISOString().replace("T", " ").replace(/\.\d+Z$/, ""); }
  function offsetOf(img) {
    var m = /^([+-])(\d\d):?(\d\d)$/.exec(String(img.utc_offset || "").trim());
    if (m) return (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +m[3]);
    var z = TZ[String(img.tz || "").toLowerCase()];
    return z == null ? 0 : z;
  }
  function zoneLabel(img) {
    var o = offsetOf(img), a = Math.abs(o);
    return "UTC" + (o < 0 ? "-" : "+") + ("0" + Math.floor(a / 60)).slice(-2) + ":" + ("0" + (a % 60)).slice(-2);
  }
  function local(t, img) { var v = ms(t); return v == null ? "" : new Date(v + offsetOf(img) * 60000).toISOString().replace("T", " ").replace(/\.\d+Z$/, ""); }
  function sepOf(p) { return String(p).indexOf("\\") >= 0 ? "\\" : "/"; }
  function leaf(p) { var s = String(p); return s.slice(s.lastIndexOf(sepOf(s)) + 1); }
  function dirOf(p) { var s = String(p), i = s.lastIndexOf(sepOf(s)); return i > 0 ? s.slice(0, i) : s; }
  function size(n) { n = +n || 0; return n >= 1073741824 ? (n / 1073741824).toFixed(1) + " GB" : n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : n >= 1024 ? Math.round(n / 1024) + " KB" : n + " B"; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function isImage(name) { return /(^|\/)disk\/[^\/]+\.json$/i.test(name); }

  function norm(j, name) {
    var img = {};
    Object.keys(j).forEach(function (k) { img[k] = j[k]; });
    img.host = j.host || String(name).replace(/^.*\//, "").replace(/\.json$/i, "");
    ["files", "usn", "prefetch", "registry", "browser", "recycle", "volumes", "users", "bash_history"].forEach(function (k) { img[k] = arr(j[k]); });
    img.files = img.files.filter(function (f) { return f && f.path; });
    return img;
  }
  function images(files) {
    return Object.keys(files || {}).filter(isImage).sort().map(function (n) {
      var j = K.json(files[n]);
      return j && Array.isArray(j.files) && Array.isArray(j.volumes) ? { file: n, img: norm(j, n) } : null;
    }).filter(Boolean);
  }
  function stomped(f) {
    var a = f.si && ms(f.si.b), b = f.fn && ms(f.fn.b);
    return a != null && b != null && a < b;
  }
  function born(f) { return stomped(f) ? f.fn.b : (f.si && f.si.b) || (f.fn && f.fn.b) || ""; }
  function notes(f) {
    var out = [];
    if (stomped(f)) out.push("Timestomping: the $STANDARD_INFORMATION created time is earlier than the $FILE_NAME created time. Tools that fake times usually change only $SI, so trust $FN here. Look for a BASIC_INFO_CHANGE in the USN journal.");
    if (f.deleted) out.push("Deleted: the MFT record is marked free. The data stays on disk until something overwrites it, so the metadata here is still evidence.");
    if (WRITABLE.test(f.path) && RUNS.test(f.path)) out.push("A program or script in a folder any user can write to. Hash it and look it up in Indicators and ATT&CK.");
    if (STARTUP.test(f.path)) out.push("In a Startup folder: Windows runs it at every sign-in of that user. Remove it before the host goes back on the network, and note it in the ticket.");
    if (/lsass[^\\\/]*\.dmp$/i.test(f.path)) out.push("A memory dump of lsass, where Windows keeps sign-in secrets. Treat every account signed in to this host as stolen: reset them and check Identity and access.");
    if (/^[a-z]:\\\$recycle\.bin\\[^\\]+\\\$r/i.test(f.path)) out.push("The content of a file in the Recycle Bin. Its $I partner holds the original name and the time it was deleted: see the Recycle Bin tab.");
    return out;
  }
  function items(img) {
    var h = img.host, out = [];
    function add(id, kind, t, what) { out.push({ id: h + "|" + id, host: h, kind: kind, t: t || "", what: what }); }
    img.files.forEach(function (f) { add("f:" + f.path, "file", born(f), (f.deleted ? "deleted file " : "file ") + f.path + (stomped(f) ? " (created time faked; $FN created " + utc(f.fn.b) + ")" : "")); });
    img.prefetch.forEach(function (p) { var l = arr(p.last); add("pf:" + p.exe, "prefetch", l[0], p.exe + " ran " + (p.runs || l.length) + " times, last " + utc(l[0]) + (p.path ? ", from " + p.path : "")); });
    img.registry.forEach(function (r) { add("reg:" + r.hive + "|" + r.key + "|" + r.name, "registry", r.written, r.hive + "\\" + r.key + " " + r.name + " = " + r.value); });
    img.browser.forEach(function (b) { add("web:" + b.profile + "|" + b.time + "|" + b.url, "browser", b.time, b.profile + " visited " + b.url + (b.title ? " (" + b.title + ")" : "")); });
    img.recycle.forEach(function (r) { add("rb:" + r.original, "recycle", r.deleted, (r.user ? r.user + " deleted " : "deleted ") + r.original + " to the Recycle Bin"); });
    img.usn.forEach(function (u) { add("usn:" + u.time + "|" + u.file + "|" + u.reason, "usn", u.time, u.reason + " " + u.file); });
    img.bash_history.forEach(function (b, i) { add("sh:" + (b.user || "") + "|" + i, "bash", b.time, (b.user ? b.user + ": " : "") + b.command); });
    return out;
  }
  function tagged(files) {
    var got = K.shared("disk", K.caseKey(files)), out = [];
    arr(got && got.tags).forEach(function (t) {
      var v = ms(t.t);
      if (v == null || !t.host) return;
      out.push({ t: v, src: "disk:" + t.host, raw: (KINDS[t.kind] || t.kind) + ": " + t.what, key: "disk:" + t.id });
    });
    return out;
  }
  function verify(img) {
    var want = String(img.sha256 || "").toLowerCase(), now = String(img.now_sha256 || img.sha256 || "").toLowerCase();
    return { ok: !!want && want === now, want: want, now: now };
  }

  function mount(el, ctx) {
    K.css("tool-disk-css", CSS);
    var imgs = [], cur = null, all = {}, files = {}, S = { verified: {}, tags: {} }, pend = [], tab = "img", folder = "", open = null, hinted = false;
    var F = K.frame(el, ctx, {
      title: "Disk forensics", cls: "dk-box",
      body: '<div class="tl-row"><label class="tl-grow">Image <select data-r="host"></select></label></div>' +
        '<div class="tl-tabs"><button type="button" data-t="img" class="on">Image</button><button type="button" data-t="fs">File system</button><button type="button" data-t="art">Artefacts</button>' +
        '<button type="button" data-t="file">File</button><button type="button" data-t="tags">Tags</button></div>' +
        '<div data-r="img"><div data-r="info"></div><div class="tl-row"><button type="button" class="btn dark" data-r="verify">Verify hash</button><button type="button" class="btn" data-r="rw">Mount read-write</button></div><div data-r="vres"></div></div>' +
        '<div data-r="fs" hidden><div class="tl-row"><label>Type <input data-r="ext" placeholder=".exe .ps1" size="10"></label><label>From (UTC) <input data-r="from" placeholder="2026-11-06 22:50" size="16"></label>' +
        '<label>To (UTC) <input data-r="to" placeholder="2026-11-07 01:10" size="16"></label><button type="button" class="btn" data-r="win">Incident window</button>' +
        '<label style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" data-r="del"> Deleted only</label><button type="button" class="btn" data-r="clear">Clear</button></div>' +
        '<div class="dk-split"><div class="dk-tree" data-r="tree"></div><div class="dk-main"><div class="tl-scroll" data-r="list"></div></div></div><div class="dk-tz" data-r="tz"></div></div>' +
        '<div data-r="art" hidden><div class="tl-row"><label>Artefact <select data-r="kind"><option value="prefetch">Prefetch (what ran)</option><option value="registry">Registry</option><option value="browser">Browser history</option>' +
        '<option value="recycle">Recycle Bin</option><option value="usn">USN journal</option><option value="bash">Shell history</option></select></label><label data-r="regl">Show <select data-r="reg"><option value="">All keys</option><option value="run">Run keys</option>' +
        '<option value="ua">UserAssist</option><option value="usb">USB devices</option><option value="other">Other</option></select></label></div><div class="tl-scroll" data-r="alist"></div></div>' +
        '<div data-r="file" hidden><div data-r="fview"></div></div>' +
        '<div data-r="tags" hidden><div data-r="tlist"></div></div>',
      actions: '<button type="button" class="btn dark" data-r="done">Save my findings</button><button type="button" class="btn" data-r="dl">Download tags (CSV)</button>',
      showLabel: "Show the recorded tags",
      show: function (a) {
        var want = arr(a.tags), n = 0;
        imgs.forEach(function (x) { items(x.img).forEach(function (it) { if (want.indexOf(it.id) >= 0 && !S.tags[it.id]) { S.tags[it.id] = it; n++; } }); });
        keep(); draw();
        F.msg("The recorded tags are added: " + n + " new. Compare them in the Tags tab" + (ok() ? "." : ", after you verify the hash."));
      }
    });

    function keep() {
      var tags = Object.keys(S.tags).map(function (k) { return S.tags[k]; });
      F.remember({ host: cur ? cur.host : "", verified: Object.keys(S.verified), tags: tags });
      try { K.shared("disk", K.caseKey(files), tags.length ? { tags: tags, at: new Date().toISOString() } : null); } catch (e) { return; }
    }
    function load(s) {
      if (!s || typeof s !== "object") return;
      arr(s.verified).forEach(function (h) { S.verified[h] = 1; });
      arr(s.tags).forEach(function (t) { if (t && typeof t === "object" && t.id) S.tags[t.id] = t; else if (typeof t === "string") pend.push(t); });
    }
    function ok() { return cur && S.verified[cur.host]; }
    function star(id) { return '<button type="button" class="dk-star" data-tag="' + K.esc(id) + '" aria-label="Tag">' + (S.tags[id] ? "&#9733;" : "&#9734;") + "</button>"; }
    function tcell(t) { return '<td class="dk-t" title="' + K.esc(local(t, cur) + " " + (cur.tz || zoneLabel(cur))) + '">' + K.esc(utc(t)) + "</td>"; }
    function show(t) {
      if (t !== "img" && !ok()) {
        F.msg("Verify the image hash first. Until you do, nothing you find here will stand up: you can't show this is the same disk that was collected.", true);
        return;
      }
      tab = t;
      el.querySelectorAll(".tl-tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-t") === t); });
      ["img", "fs", "art", "file", "tags"].forEach(function (k) { F.r(k).hidden = k !== t; });
      if (t === "fs" && !hinted) {
        hinted = true;
        F.msg("Times here are UTC. " + cur.host + "'s clock was set to " + (cur.tz || zoneLabel(cur)) + " (" + zoneLabel(cur) + "): point at a time to see the host's local time. Compare UTC with UTC when you check a log.");
      }
      draw();
    }
    function lockTabs() { el.querySelectorAll(".tl-tabs button").forEach(function (b) { var l = b.getAttribute("data-t") !== "img" && !ok(); b.classList.toggle("dk-locked", l); if (l) b.title = "Verify the image hash first"; else b.removeAttribute("title"); }); }

    function drawInfo() {
      var v = cur, vol = v.volumes.map(function (x) { return x.name + " " + (x.fs || "") + (x.size_gb ? " " + x.size_gb + " GB" : ""); }).join(", ");
      F.r("info").innerHTML = '<table class="tl-table dk-info"><tr><td>Image</td><td><b>' + K.esc(v.image || v.host) + "</b></td></tr><tr><td>Host</td><td>" + K.esc(v.host) + (v.os ? ", " + K.esc(v.os) : "") + "</td></tr>" +
        "<tr><td>Volumes</td><td>" + K.esc(vol) + "</td></tr><tr><td>Host time zone</td><td>" + K.esc((v.tz || "unknown") + " (" + zoneLabel(v) + ")") + "</td></tr>" +
        "<tr><td>Acquired</td><td>" + K.esc(utc(v.acquired)) + " UTC" + (v.by ? ", " + K.esc(v.by) : "") + "</td></tr>" +
        '<tr><td>SHA-256 on the acquisition form</td><td><code>' + K.esc(v.sha256 || "none written") + "</code></td></tr></table>";
      F.r("vres").innerHTML = S.verified[v.host] ? '<p><span class="tl-pill ok">Verified</span> The image matches the acquisition hash. You are working on a read-only copy.</p>' : "<p>Verify the hash before you look inside: it proves this is the disk that was collected.</p>";
    }
    function folders() {
      var seen = {};
      cur.files.forEach(function (f) {
        var d = dirOf(f.path), s = sepOf(f.path), parts = d.split(s);
        for (var i = 1; i <= parts.length; i++) seen[parts.slice(0, i).join(s)] = 1;
      });
      return Object.keys(seen).sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : 1; });
    }
    function filtered() {
      var ext = F.r("ext").value.toLowerCase().split(/[\s,]+/).filter(Boolean).map(function (x) { return x.charAt(0) === "." ? x : "." + x; });
      var a = parseT(F.r("from").value), b = parseT(F.r("to").value), del = F.r("del").checked;
      if (isNaN(a) || isNaN(b)) { F.msg("Write times like 2026-11-06 22:50 (UTC).", true); return []; }
      return cur.files.filter(function (f) {
        if (folder && f.path.toLowerCase().indexOf(folder.toLowerCase() + sepOf(f.path)) !== 0) return false;
        if (ext.length && !ext.some(function (x) { return f.path.toLowerCase().slice(-x.length) === x; })) return false;
        if (del && !f.deleted) return false;
        if (a != null || b != null) {
          var ts = ["si", "fn"].map(function (k) { return f[k] || {}; }).reduce(function (o, x) { return o.concat([x.m, x.a, x.c, x.b]); }, []).map(ms).filter(function (x) { return x != null; });
          if (!ts.some(function (x) { return (a == null || x >= a) && (b == null || x <= b); })) return false;
        }
        return true;
      }).sort(function (x, y) { return x.path.toLowerCase() < y.path.toLowerCase() ? -1 : 1; });
    }
    function parseT(s) { s = String(s || "").trim(); if (!s) return null; var t = Date.parse(s.replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? "" : "Z")); return isNaN(t) ? NaN : t; }
    function drawFs() {
      var dirs = folders(), s = cur.files.length ? sepOf(cur.files[0].path) : "\\";
      F.r("tree").innerHTML = '<div data-d=""' + (folder ? "" : ' class="on"') + "><b>" + K.esc(cur.host) + "</b> (all)</div>" + dirs.map(function (d) {
        var depth = d.split(s).length - 1;
        return '<div data-d="' + K.esc(d) + '"' + (d === folder ? ' class="on"' : "") + ' style="padding-left:' + (4 + depth * 12) + 'px">' + K.esc(depth ? leaf(d) : d) + "</div>";
      }).join("");
      var rows = filtered();
      F.r("list").innerHTML = rows.length ? '<table class="tl-table"><tr><th></th><th>Name</th><th>Size</th><th>Created (B)</th><th>Modified (M)</th><th>Accessed (A)</th><th>MFT changed (C)</th><th></th></tr>' + rows.map(function (f) {
        var si = f.si || {}, id = cur.host + "|f:" + f.path, n = notes(f);
        return '<tr data-f="' + K.esc(f.path) + '" class="' + (f.deleted ? "dk-del " : "") + (S.tags[id] ? "dk-on" : "") + '"><td>' + star(id) + '</td><td class="dk-p" title="' + K.esc(f.path) + '">' + K.esc(folder ? f.path.slice(folder.length + 1) : f.path) + "</td><td>" + size(f.size) + "</td>" +
          tcell(si.b) + tcell(si.m) + tcell(si.a) + tcell(si.c) + "<td>" + (f.deleted ? '<span class="tl-pill">deleted</span>' : "") + (stomped(f) ? '<span class="tl-pill hi" title="$SI and $FN disagree">times disagree</span>' : "") + (n.length && !f.deleted && !stomped(f) ? '<span class="tl-pill mid">look</span>' : "") + "</td></tr>";
      }).join("") + "</table>" : "<p>No files match.</p>";
      F.r("tz").textContent = "Times in UTC. Host clock: " + (cur.tz || "unknown") + " (" + zoneLabel(cur) + "). Point at a time for the host's local time. Timestamps are $STANDARD_INFORMATION; open a file to compare $FILE_NAME.";
    }
    function regKind(r) {
      var k = String(r.key);
      return /\\Run(Once)?$/i.test(k) ? "run" : /UserAssist/i.test(k) ? "ua" : /USBSTOR|\\USB\\/i.test(k) ? "usb" : "other";
    }
    function drawArt() {
      var k = F.r("kind").value, h = cur.host, rows, head;
      F.r("regl").hidden = k !== "registry";
      if (k === "prefetch") {
        head = "<th></th><th>Program</th><th>Runs</th><th>Last run (UTC)</th><th>Earlier runs</th><th>Files it touched</th>";
        rows = cur.prefetch.map(function (p) { var l = arr(p.last); return "<tr><td>" + star(h + "|pf:" + p.exe) + "</td><td><b>" + K.esc(p.exe) + '</b><br><small class="dk-p">' + K.esc(p.path || "") + "</small></td><td>" + K.esc(p.runs || l.length) + "</td>" + tcell(l[0]) + '<td class="dk-t">' + l.slice(1).map(function (x) { return K.esc(utc(x)); }).join("<br>") + '</td><td class="dk-p">' + arr(p.files).map(K.esc).join("<br>") + "</td></tr>"; });
      } else if (k === "registry") {
        var only = F.r("reg").value;
        head = "<th></th><th>Hive</th><th>Key</th><th>Name</th><th>Value</th><th>Key written (UTC)</th>";
        rows = cur.registry.filter(function (r) { return !only || regKind(r) === only; }).map(function (r) { return "<tr><td>" + star(h + "|reg:" + r.hive + "|" + r.key + "|" + r.name) + "</td><td>" + K.esc(r.hive) + '</td><td class="dk-p">' + K.esc(r.key) + '</td><td class="dk-p">' + K.esc(r.name) + '</td><td class="dk-p">' + K.esc(r.value) + "</td>" + tcell(r.written) + "</tr>"; });
      } else if (k === "browser") {
        head = "<th></th><th>Time (UTC)</th><th>Profile</th><th>URL</th><th>Title</th><th>Visits</th>";
        rows = cur.browser.slice().sort(function (a, b) { return (ms(a.time) || 0) - (ms(b.time) || 0); }).map(function (b) { return "<tr><td>" + star(h + "|web:" + b.profile + "|" + b.time + "|" + b.url) + "</td>" + tcell(b.time) + "<td>" + K.esc(b.profile) + '</td><td class="dk-p">' + K.esc(b.url) + "</td><td>" + K.esc(b.title || "") + "</td><td>" + K.esc(b.visits || 1) + "</td></tr>"; });
      } else if (k === "recycle") {
        head = "<th></th><th>Deleted (UTC)</th><th>User</th><th>Original path</th><th>Size</th><th>Content file</th>";
        rows = cur.recycle.map(function (r) { return "<tr><td>" + star(h + "|rb:" + r.original) + "</td>" + tcell(r.deleted) + "<td>" + K.esc(r.user || "") + '</td><td class="dk-p">' + K.esc(r.original) + "</td><td>" + size(r.size) + "</td><td>" + (r.file ? '<button type="button" class="btn" data-rb="' + K.esc(r.file) + '">' + K.esc(r.file) + "</button>" : "") + "</td></tr>"; });
      } else if (k === "usn") {
        head = "<th></th><th>Time (UTC)</th><th>Reason</th><th>File</th>";
        rows = cur.usn.slice().sort(function (a, b) { return (ms(a.time) || 0) - (ms(b.time) || 0); }).map(function (u) { return "<tr><td>" + star(h + "|usn:" + u.time + "|" + u.file + "|" + u.reason) + "</td>" + tcell(u.time) + "<td>" + K.esc(u.reason) + '</td><td class="dk-p">' + K.esc(u.file) + "</td></tr>"; });
      } else {
        head = "<th></th><th>Time (UTC)</th><th>User</th><th>Command</th>";
        rows = cur.bash_history.map(function (b, i) { return "<tr><td>" + star(h + "|sh:" + (b.user || "") + "|" + i) + "</td>" + tcell(b.time) + "<td>" + K.esc(b.user || "") + '</td><td class="dk-p">' + K.esc(b.command) + "</td></tr>"; });
      }
      F.r("alist").innerHTML = rows.length ? '<table class="tl-table"><tr>' + head + "</tr>" + rows.join("") + "</table>" : "<p>This image has no " + K.esc(F.r("kind").selectedOptions[0].textContent.replace(/ \(.*/, "")) + " records.</p>";
    }
    function content(f) {
      var c = f.content;
      if (typeof c !== "string" || !c) return "";
      if (files[c] != null && c.length < 200 && !/\n/.test(c)) return files[c];
      return c;
    }
    function drawFile() {
      var f = open && cur.files.filter(function (x) { return x.path === open; })[0];
      if (!f) { F.r("fview").innerHTML = "<p>Click a file in File system to read its record.</p>"; return; }
      var id = cur.host + "|f:" + f.path, n = notes(f), si = f.si || {}, fn = f.fn || {}, text = content(f), hex = global.AayatTools.get("hex"), str = "";
      if (text) {
        var ss = hex && hex.strings ? hex.strings(K.bytes(text), 4).map(function (x) { return x[1]; }) : text.split(/\r?\n/);
        str = '<div><b>Strings</b> (' + ss.length + ')</div><pre class="dk-str">' + K.esc(ss.slice(0, 200).join("\n")) + "</pre>";
      }
      function row(lab, k) {
        var a = si[k], b = fn[k], diff = a && b && a !== b;
        return "<tr><td>" + lab + '</td><td class="dk-t">' + K.esc(utc(a)) + '</td><td class="dk-t">' + K.esc(utc(b)) + "</td><td>" + (diff && k === "b" && stomped(f) ? '<span class="tl-pill hi">these disagree</span>' : diff ? "<small>differ</small>" : "") + "</td></tr>";
      }
      F.r("fview").innerHTML = '<div class="dk-card"><b class="dk-p">' + K.esc(f.path) + "</b>" + (f.deleted ? ' <span class="tl-pill">deleted</span>' : "") +
        "<div>Size " + size(f.size) + " (" + K.esc(f.size) + " bytes)" + (f.mft != null ? ", MFT record " + K.esc(f.mft) : "") + "</div>" +
        (f.sha256 ? '<div>SHA-256 <code>' + K.esc(f.sha256) + "</code></div>" : "<div>SHA-256: not recorded" + (f.deleted ? " (the data wasn't recovered)" : "") + "</div>") +
        '<table class="tl-table" style="margin-top:6px"><tr><th>Time (UTC)</th><th>$STANDARD_INFORMATION</th><th>$FILE_NAME</th><th></th></tr>' + row("Created (B)", "b") + row("Modified (M)", "m") + row("Accessed (A)", "a") + row("MFT changed (C)", "c") + "</table>" +
        "<div>Created in the host's local time: " + K.esc(local(born(f), cur)) + " " + K.esc(zoneLabel(cur)) + "</div>" +
        (n.length ? "<ul>" + n.map(function (x) { return '<li class="' + (/^Timestomping|^A memory dump/.test(x) ? "dk-warn" : "") + '">' + K.esc(x) + "</li>"; }).join("") + "</ul>" : "<p>Nothing unusual in its record. That alone doesn't make it safe.</p>") +
        '<div class="tl-row"><button type="button" class="btn" data-tag="' + K.esc(id) + '">' + (S.tags[id] ? "Remove the tag" : "Tag for the timeline") + "</button></div>" + str + "</div>";
    }
    function tagList() { return Object.keys(S.tags).map(function (k) { return S.tags[k]; }).sort(function (a, b) { return (ms(a.t) || 0) - (ms(b.t) || 0); }); }
    function drawTags() {
      var t = tagList();
      F.r("tlist").innerHTML = t.length ? '<div class="tl-scroll"><table class="tl-table"><tr><th></th><th>Time (UTC)</th><th>Host local</th><th>Host</th><th>From</th><th>What</th></tr>' + t.map(function (x) {
        var img = (imgs.filter(function (i) { return i.img.host === x.host; })[0] || { img: cur }).img;
        return "<tr><td>" + star(x.id) + '</td><td class="dk-t">' + K.esc(utc(x.t)) + '</td><td class="dk-t">' + K.esc(local(x.t, img)) + "</td><td>" + K.esc(x.host) + "</td><td>" + K.esc(KINDS[x.kind] || x.kind) + '</td><td class="dk-p">' + K.esc(x.what) + "</td></tr>";
      }).join("") + "</table></div><p>Tagged items are in the Merged timeline as <b>disk:HOST</b>, next to the logs.</p>" : "<p>Nothing tagged yet. Tag a file or an artefact row with the star.</p>";
    }
    function draw() {
      if (!cur) return;
      lockTabs(); drawInfo();
      if (ok()) { drawFs(); drawArt(); drawFile(); drawTags(); }
      F.note(imgs.length + (imgs.length === 1 ? " image" : " images") + ", " + cur.files.length + " files on " + cur.host + ", " + Object.keys(S.tags).length + " tagged" + (ok() ? "" : ", hash not verified"));
    }
    function toggle(id) {
      var it = all[id];
      if (!it) return;
      if (S.tags[id]) { delete S.tags[id]; keep(); draw(); F.msg("Tag removed."); return; }
      S.tags[id] = it;
      keep(); draw();
      var f = it.kind === "file" && cur.files.filter(function (x) { return cur.host + "|f:" + x.path === id; })[0];
      F.msg("Tagged at " + utc(it.t) + " UTC. It's in the Merged timeline as disk:" + it.host + "." + (f && stomped(f) ? " It's placed at its $FILE_NAME created time, because the $STANDARD_INFORMATION time was faked." : "") + ((it.kind === "registry" && /\\Run(Once)?\|/i.test(id)) || (f && STARTUP.test(f.path)) ? " It starts at every sign-in: remove it before the host goes back on the network." : ""));
    }
    function pick(h) {
      cur = (imgs.filter(function (x) { return x.img.host === h; })[0] || imgs[0]).img;
      folder = ""; open = null;
      if (tab !== "img" && !ok()) tab = "img";
      show(tab);
    }

    el.querySelector(".tl-tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-t]"); if (b) show(b.getAttribute("data-t")); });
    F.r("host").addEventListener("change", function () { pick(this.value); });
    F.r("kind").addEventListener("change", drawArt);
    F.r("reg").addEventListener("change", drawArt);
    F.r("del").addEventListener("change", drawFs);
    ["ext", "from", "to"].forEach(function (k) { F.r(k).addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); drawFs(); } }); F.r(k).addEventListener("change", drawFs); });
    F.r("win").addEventListener("click", function () {
      var w = arr(cur.window);
      if (w.length < 2) { F.msg("This image has no incident window written on it. Type the times yourself.", true); return; }
      F.r("from").value = utc(w[0]).slice(0, 16); F.r("to").value = utc(w[1]).slice(0, 16);
      drawFs();
      F.msg("Showing files with any time between " + utc(w[0]) + " and " + utc(w[1]) + " UTC.");
    });
    F.r("clear").addEventListener("click", function () { ["ext", "from", "to"].forEach(function (k) { F.r(k).value = ""; }); F.r("del").checked = false; folder = ""; drawFs(); });
    F.r("rw").addEventListener("click", function () {
      F.msg("Refused. Mounting an image read-write changes it: Windows writes to any disk it mounts (access times, the USN journal, thumbnails). Then its hash no longer matches and your findings won't stand up. The image always opens read-only; export what you need instead.", true);
    });
    F.r("verify").addEventListener("click", function () {
      var v = verify(cur), h = cur.host, b = F.r("verify");
      b.disabled = true;
      F.msg("Hashing " + (cur.image || h) + "…");
      setTimeout(function () {
        b.disabled = false;
        if (!v.want) { F.msg("There's no hash on the acquisition form, so you can't prove this copy is the original. Ask whoever collected it for the hash, and write that in the custody log.", true); return; }
        if (!v.ok) { F.msg("SHA-256 mismatch: this copy hashes to " + v.now.slice(0, 16) + "…, the form says " + v.want.slice(0, 16) + "…. Stop. Don't analyse this copy: ask for a fresh copy from the evidence locker and write the mismatch in the custody log.", true); return; }
        S.verified[h] = 1; keep(); draw();
        F.msg("SHA-256 matches the acquisition form: this is the image that was collected. You're working on a read-only copy; the original stays in the evidence locker. Open File system.");
      }, 500);
    });
    el.addEventListener("click", function (e) {
      var s = e.target.closest("[data-tag]");
      if (s && el.contains(s)) { e.stopPropagation(); toggle(s.getAttribute("data-tag")); return; }
      var d = e.target.closest("[data-d]");
      if (d) { folder = d.getAttribute("data-d"); drawFs(); return; }
      var rb = e.target.closest("[data-rb]");
      if (rb) {
        var name = rb.getAttribute("data-rb"), f = cur.files.filter(function (x) { return leaf(x.path) === name; })[0];
        if (f) { open = f.path; show("file"); } else F.msg("The content file " + name + " isn't in this image: it was emptied from the Recycle Bin, or overwritten.", true);
        return;
      }
      var r = e.target.closest("tr[data-f]");
      if (r) { open = r.getAttribute("data-f"); show("file"); }
    });
    F.r("dl").addEventListener("click", function () {
      var t = tagList();
      if (!t.length) { F.msg("Tag something first.", true); return; }
      K.download("disk-tags.csv", "time_utc,host,from,what\n" + t.map(function (x) {
        return [utc(x.t), x.host, KINDS[x.kind] || x.kind, x.what].map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(",");
      }).join("\n") + "\n", "text/csv");
    });
    F.r("done").addEventListener("click", function () {
      var t = tagList(), hosts = Object.keys(S.verified);
      if (!hosts.length) { F.msg("Verify the image hash first.", true); return; }
      if (!t.length) { F.msg("Tag the items that tell the story first: what arrived, what ran, what was deleted, what will start again.", true); return; }
      var msg = t.length + (t.length === 1 ? " item" : " items") + " tagged from " + utc(t[0].t) + " to " + utc(t[t.length - 1].t) + " UTC.";
      if (F.answer && Array.isArray(F.answer.tags)) {
        var got = F.answer.tags.filter(function (k) { return S.tags[k]; }).length;
        msg += " " + got + " of the " + F.answer.tags.length + " recorded items are in yours, plus " + (t.length - got) + " others.";
      }
      F.msg(msg);
      F.ready({ host: cur.host, verified: hosts, tags: t.map(function (x) { return x.id; }), n: t.length, blank: ["tags"] },
        "Disk forensics (" + hosts.join(", ") + ", hash verified): " + t.map(function (x) { return utc(x.t) + " " + x.what; }).join("; "));
    });

    load(F.saved || F.st);
    F.note("Loading…");
    F.files().then(function (fs) {
      files = K.textFiles(fs);
      imgs = images(files);
      if (!imgs.length) { F.note(""); F.msg("No disk image in this case. Disk forensics reads disk/HOST.json images; try it on its practice bench, or on seminar 5."); return; }
      imgs.forEach(function (x) { items(x.img).forEach(function (it) { all[it.id] = it; }); });
      Object.keys(S.tags).forEach(function (k) { if (all[k]) S.tags[k] = all[k]; });
      pend.forEach(function (k) { if (all[k]) S.tags[k] = all[k]; });
      var want = (F.st && F.st.file) || (F.saved && F.saved.host) || "";
      F.r("host").innerHTML = imgs.map(function (x) { return '<option value="' + K.esc(x.img.host) + '">' + K.esc(x.img.host + " (" + (x.img.image || x.file) + ")") + "</option>"; }).join("");
      var first = imgs.filter(function (x) { return x.file === want || x.img.host === want; })[0] || imgs[0];
      F.r("host").value = first.img.host;
      pick(first.img.host);
      if (!ok()) F.msg("Start on the Image tab: check the acquisition note, then Verify hash. The other tabs open after that.");
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "disk", title: "Disk forensics", console: true, group: "Incident responder", mount: mount, images: images, items: items, notes: notes, stomped: stomped, tagged: tagged, verify: verify, offsetOf: offsetOf });
})(window);
