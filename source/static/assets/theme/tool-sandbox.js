(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var CSS = ".sx-box .sx-opts{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-top:6px}.sx-box .sx-bar{height:8px;background:var(--m-line);margin-top:6px}.sx-box .sx-bar i{display:block;height:100%;width:0;background:var(--m-acc);transition:width .4s}" +
    ".sx-box .sx-card{border:1px solid var(--m-line);padding:6px 8px;margin-top:8px;font-size:12.5px}.sx-box .sx-card code{word-break:break-all}.sx-box .sx-tree{font:12.5px/1.6 ui-monospace,Consolas,monospace}" +
    ".sx-box .sx-tree ul{list-style:none;margin:0;padding-left:18px;border-left:1px dotted var(--m-line)}.sx-box .sx-tree>ul{border-left:0;padding-left:0}.sx-box .sx-warn{color:#b42318}" +
    ".sx-box pre.sx-str{margin:6px 0 0;padding:6px;border:1px solid var(--m-line);background:var(--m-win);font:12px/1.45 ui-monospace,Consolas,monospace;max-height:220px;overflow:auto;white-space:pre-wrap;word-break:break-all}" +
    ".sx-box .sx-thin{border-left:4px solid #b7791f;padding-left:8px}.sx-box td.sx-p{font:12px ui-monospace,Consolas,monospace;word-break:break-all}";
  var OS = { win10: "Windows 10 with Office", win10bare: "Windows 10, no Office", ubuntu: "Ubuntu 22.04" };

  function arr(v) { return Array.isArray(v) ? v : []; }
  function low(s) { return String(s == null ? "" : s).toLowerCase(); }
  function isBeh(n) { return /(^|\/)sandbox\/[^\/]+\.json$/i.test(n); }
  function isSuspect(n) { return /(^|\/)suspect\/[^\/]+$/i.test(n) || /\.strings\.txt$/i.test(n); }
  function hostOf(u) { return String(u || "").replace(/^[a-z]+:\/\//i, "").split(/[\/:?#]/)[0].toLowerCase(); }

  function samples(files) {
    var out = [];
    Object.keys(files || {}).sort().forEach(function (n) {
      if (isBeh(n)) { var j = K.json(files[n]); if (j && j.sample && Array.isArray(j.procs)) out.push({ id: n, name: j.sample, beh: j }); }
    });
    Object.keys(files || {}).sort().forEach(function (n) {
      if (isSuspect(n) && typeof files[n] === "string") out.push({ id: n, name: K.base(n), text: files[n] });
    });
    return out;
  }
  function verdict(score) { return score >= 8 ? "Malicious" : score >= 4 ? "Suspicious" : "No threat seen"; }
  function detonate(b, o, blocked) {
    o = o || {}; blocked = blocked || {};
    var nd = b.needs || {}, ev = b.evasion || {}, thin = [], stop = false, t = +o.time || 60;
    var wantWin = !nd.os || /^win/.test(nd.os), haveWin = /^win/.test(o.os || "win10");
    if (wantWin !== haveWin) { thin.push("It didn't start: it is a " + (wantWin ? "Windows" : "Linux") + " sample and the machine was " + (OS[o.os] || o.os) + "."); stop = true; }
    if (!stop && nd.office && o.os !== "win10") { thin.push("Nothing opened the document: this machine has no Office. Pick Windows 10 with Office."); stop = true; }
    if (!stop && nd.args && String(o.args || "").indexOf(String(nd.args).split(" ")[0]) < 0) { thin.push("It started and exited at once: it needs its command-line arguments (" + nd.args.split(" ")[0] + " ...). Copy them from the command line the attacker used."); stop = true; }
    var first = stop ? [] : arr(b.procs).slice(0, 1), more = !stop;
    if (more && nd.click && !o.clicks) { thin.push("It waited for a person: it needs \"" + nd.click + "\". Turn on simulated clicks."); more = false; }
    if (more && ev.sleep_s && t < ev.sleep_s) { thin.push("It was still waiting when the run ended: it sleeps about " + ev.sleep_s + " s before acting, and the run was " + t + " s. Run it longer."); more = false; }
    if (more && ev.vm_check && !o.hidevm) { thin.push("It looked for signs of a virtual machine and quit. Turn on Hide the lab from the sample."); more = false; }
    var net = !!o.network, cut = {};
    var procs = more ? arr(b.procs).filter(function (p) { return (p.t || 0) <= t; }) : first;
    var dns = [], http = [], files = [];
    if (more) {
      arr(b.dns).forEach(function (d) {
        if (!net) return;
        var bl = blocked[low(d.q)];
        dns.push({ q: d.q, a: bl ? "0.0.0.0 (blocked by the lab firewall)" : d.a, by: d.by, blocked: !!bl });
        if (bl) cut[low(d.q)] = 1;
      });
      arr(b.http).forEach(function (r) {
        if (!net) return;
        var bl = cut[hostOf(r.url)];
        http.push({ method: r.method, url: r.url, status: bl ? "failed: name blocked" : r.status, by: r.by, blocked: !!bl });
      });
      var noNet = !net || Object.keys(cut).length;
      files = arr(b.files).filter(function (f) { return !(f.needs === "network" && noNet); });
      if (noNet) {
        var gone = arr(b.files).filter(function (f) { return f.needs === "network"; }).map(function (f) { return low(f.path.split("\\").pop()); });
        procs = procs.filter(function (p) { return gone.indexOf(low(p.image)) < 0; });
        if (!net && (arr(b.dns).length || arr(b.http).length)) thin.push("The network was off, so it couldn't reach its server: no download, no second stage. Run it with the network on (the lab's network, never the company's).");
      }
    }
    var keep = {}; procs.forEach(function (p) { keep[p.pid] = 1; });
    var full = more && !thin.length;
    var reg = more ? arr(b.registry).filter(function (r) { return !r.by || keep[r.by]; }) : [];
    var sig = full ? arr(b.signatures) : arr(b.signatures).filter(function (s) { return /wait|evasion|office program/i.test(s.text) && procs.length > 1; });
    var score = full ? +b.score || 0 : Math.min(2, sig.reduce(function (a, s) { return a + (s.score || 0); }, 0));
    return { thin: thin, full: full, procs: procs, files: files, registry: reg, mutex: more && full ? arr(b.mutex) : [], dns: dns, http: http, signatures: sig, score: score, verdict: verdict(score), screens: arr(b.screens).slice(0, full ? 9 : 1), blockedHit: dns.some(function (d) { return d.blocked; }) };
  }
  function iocs(b, r) {
    var out = [];
    function add(type, v) { if (v && !out.some(function (x) { return x.type === type && x.value === v; })) out.push({ type: type, value: v }); }
    add("sha256", low(b.sha256));
    r.files.forEach(function (f) { if (f.sha256) add("sha256", low(f.sha256)); if (f.op === "write") add("path", f.path); });
    r.dns.forEach(function (d) { add("domain", low(d.q)); if (/^\d+\.\d+\.\d+\.\d+$/.test(d.a)) add("ip", d.a); });
    r.http.forEach(function (h) { add("url", h.url); });
    r.registry.forEach(function (x) { add("registry", x.key + "\\" + x.name); });
    r.mutex.forEach(function (m) { add("mutex", m); });
    return out;
  }

  function mount(el, ctx) {
    K.css("tool-sandbox-css", CSS);
    var list = [], cur = null, files = {}, intel = {}, rep = null, blocked = {}, runs = [], tab = "rep", pubOk = {};
    var F = K.frame(el, ctx, {
      title: "Malware sandbox", cls: "sx-box",
      body: '<div class="tl-row"><label class="tl-grow">Sample <select data-r="pick"></select></label><button type="button" class="btn" data-r="look">Look up the hash first</button></div><div data-r="info"></div>' +
        '<div class="sx-opts"><label>Machine <select data-r="os"><option value="win10">Windows 10 with Office</option><option value="win10bare">Windows 10, no Office</option><option value="ubuntu">Ubuntu 22.04</option></select></label>' +
        '<label>Run time <select data-r="time"><option value="60">60 s</option><option value="180">180 s</option><option value="300">300 s</option></select></label>' +
        '<label style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" data-r="net"> Network on (lab only)</label><label style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" data-r="clicks"> Simulated clicks</label>' +
        '<label style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" data-r="hidevm"> Hide the lab from the sample</label><label class="tl-grow">Arguments <input data-r="args" placeholder="none"></label>' +
        '<label>Where <select data-r="where"><option value="lab">Our isolated lab</option><option value="public">A public online sandbox</option></select></label><button type="button" class="btn dark" data-r="go">Detonate</button></div>' +
        '<div class="sx-bar"><i data-r="bar"></i></div>' +
        '<div class="tl-tabs"><button type="button" data-t="rep" class="on">Report</button><button type="button" data-t="beh">Behaviour</button><button type="button" data-t="net">Network</button><button type="button" data-t="stat">Static</button><button type="button" data-t="ioc">IOCs</button></div>' +
        '<div data-r="rep"></div><div data-r="beh" hidden></div><div data-r="netv" hidden></div><div data-r="stat" hidden></div><div data-r="ioc" hidden></div>',
      actions: '<button type="button" class="btn dark" data-r="done">Save my findings</button><button type="button" class="btn" data-r="dl">Download IOCs</button>',
      showLabel: "Show the recorded IOCs",
      show: function (a) { F.msg("The recorded IOCs: " + arr(a.iocs).join(", ")); }
    });
    function keep() {
      F.remember({ sample: cur ? cur.id : "", blocked: Object.keys(blocked), runs: runs });
      try { var x = rep && rep.full ? iocs(cur.beh, rep) : null; K.shared("sandbox", K.caseKey(files), x ? { sample: cur.name, iocs: x, at: new Date().toISOString() } : null); } catch (e) { return; }
    }
    function show(t) {
      tab = t;
      el.querySelectorAll(".tl-tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-t") === t); });
      var m = { rep: "rep", beh: "beh", net: "netv", stat: "stat", ioc: "ioc" };
      Object.keys(m).forEach(function (k) { F.r(m[k]).hidden = k !== t; });
      draw();
    }
    function sha() { return cur.beh ? Promise.resolve(low(cur.beh.sha256)) : K.digest("sha256", cur.text); }
    function drawInfo() {
      var b = cur.beh;
      F.r("info").innerHTML = '<div class="sx-card"><b>' + K.esc(cur.name) + "</b> " + (b ? K.esc(b.type || "") + (b.size ? ", " + K.esc(b.size) + " bytes" : "") + (b.from ? "<br>From: " + K.esc(b.from) : "") : "Text the analyst saved (strings or a config). It can't be run; read it in Static.") + "</div>";
      F.r("go").disabled = !b;
    }
    function tree(ps) {
      var by = {};
      ps.forEach(function (p) { by[p.pid] = p; });
      function li(p) { var k = ps.filter(function (c) { return c.ppid === p.pid; }); return "<li>" + K.esc(p.image) + " <small>+" + (p.t || 0) + " s</small><br><code>" + K.esc(p.cmd) + "</code>" + (k.length ? "<ul>" + k.map(li).join("") + "</ul>" : "") + "</li>"; }
      return '<div class="sx-tree"><ul>' + ps.filter(function (p) { return !by[p.ppid]; }).map(li).join("") + "</ul></div>";
    }
    function drawRep() {
      if (!rep) { F.r("rep").innerHTML = "<p>" + (cur.beh ? "Pick the machine and settings, then Detonate. Nothing runs on your computer: the behaviour comes from the lab's recording of this sample." : "This is saved text, not a sample. Read it in Static.") + "</p>"; return; }
      F.r("rep").innerHTML = '<div class="sx-card"><b>' + K.esc(rep.verdict) + "</b>, score " + rep.score + " of 10" +
        (rep.thin.length ? '<div class="sx-thin"><p><b>A thin report.</b> "Nothing happened" is not "clean". The sample may be waiting, checking for a lab or needing a click:</p><ul>' + rep.thin.map(function (x) { return "<li>" + K.esc(x) + "</li>"; }).join("") + "</ul></div>" : "") +
        (rep.signatures.length ? "<table class=\"tl-table\"><tr><th>Signature</th><th>ATT&amp;CK</th><th>Score</th></tr>" + rep.signatures.map(function (s) { return "<tr><td>" + K.esc(s.text) + "</td><td>" + K.esc(s.attack || "-") + "</td><td>" + K.esc(s.score) + "</td></tr>"; }).join("") + "</table>" : "") +
        (rep.screens.length ? "<p><b>Screens:</b></p><ul>" + rep.screens.map(function (s) { return "<li>" + K.esc(s) + "</li>"; }).join("") + "</ul>" : "") +
        "<p><small>A score is a summary, not a verdict. Read the behaviour: what it started, wrote and called.</small></p></div>";
    }
    function drawBeh() {
      if (!rep) { F.r("beh").innerHTML = "<p>Detonate first.</p>"; return; }
      F.r("beh").innerHTML = "<h4>Processes</h4>" + tree(rep.procs) +
        "<h4>Files</h4>" + (rep.files.length ? '<table class="tl-table"><tr><th>Op</th><th>Path</th><th>SHA-256</th></tr>' + rep.files.map(function (f) { return "<tr><td>" + K.esc(f.op) + '</td><td class="sx-p">' + K.esc(f.path) + '</td><td class="sx-p">' + K.esc(f.sha256 || "") + "</td></tr>"; }).join("") + "</table>" : "<p>None.</p>") +
        "<h4>Registry</h4>" + (rep.registry.length ? '<table class="tl-table">' + rep.registry.map(function (x) { return '<tr><td class="sx-p">' + K.esc(x.key) + "</td><td>" + K.esc(x.name) + '</td><td class="sx-p">' + K.esc(x.value) + "</td></tr>"; }).join("") + "</table>" : "<p>None.</p>") +
        "<h4>Mutexes</h4><p>" + (rep.mutex.length ? rep.mutex.map(function (m) { return "<code>" + K.esc(m) + "</code>"; }).join(" ") + " <small>Sweep every PC for these: one mutex name finds the same family elsewhere.</small>" : "None.") + "</p>";
    }
    function drawNet() {
      if (!rep) { F.r("netv").innerHTML = "<p>Detonate first.</p>"; return; }
      F.r("netv").innerHTML = "<h4>DNS</h4>" + (rep.dns.length ? '<table class="tl-table"><tr><th>Name</th><th>Answer</th><th></th></tr>' + rep.dns.map(function (d) {
        return "<tr><td>" + K.esc(d.q) + "</td><td>" + K.esc(d.a) + "</td><td>" + (blocked[low(d.q)] ? '<span class="tl-pill ok">blocked</span>' : '<button type="button" class="btn" data-block="' + K.esc(low(d.q)) + '">Block in the lab firewall</button>') + "</td></tr>";
      }).join("") + "</table>" : "<p>None.</p>") + "<h4>HTTP</h4>" + (rep.http.length ? '<table class="tl-table"><tr><th>Method</th><th>URL</th><th>Status</th></tr>' + rep.http.map(function (h) { return "<tr><td>" + K.esc(h.method) + '</td><td class="sx-p">' + K.esc(h.url) + "</td><td>" + K.esc(h.status) + "</td></tr>"; }).join("") + "</table>" : "<p>None.</p>");
    }
    function drawStat() {
      var text = cur.text != null ? cur.text : files[cur.id.replace(/sandbox\/[^\/]+$/, "") + "suspect/" + cur.name.replace(/\.[^.]+$/, "") + ".strings.txt"] || "";
      sha().then(function (h) {
        var H = global.AayatTools.get("hex"), I = global.AayatTools.get("ioc");
        var ss = text ? (H && H.strings ? H.strings(K.bytes(text), 4).map(function (x) { return x[1]; }) : text.split("\n")) : [];
        var found = text && I && I.extract ? I.extract({ s: text }) : [], hit = intel[h];
        F.r("stat").innerHTML = '<div class="sx-card">SHA-256 <code>' + K.esc(h) + "</code>" + (hit ? " <b>" + K.esc(hit.verdict) + "</b> in " + K.esc(hit.source || "the intel") : " not in this case's intel") + (cur.text != null ? " <small>(hash of the saved text, not of the original file)</small>" : "") +
          (found.length ? "<h4>Indicators in the text</h4><ul>" + found.map(function (x) { return "<li>" + K.esc(x.type) + ": <code>" + K.esc(x.value) + "</code></li>"; }).join("") + "</ul>" : "") +
          (ss.length ? '<h4>Strings (' + ss.length + ')</h4><pre class="sx-str">' + K.esc(ss.slice(0, 200).join("\n")) + "</pre>" : "<p>No saved strings for this sample.</p>") + "</div>";
      });
    }
    function drawIoc() {
      if (!rep || !rep.full) { F.r("ioc").innerHTML = "<p>IOCs come from a full report. " + (rep ? "This one was thin: fix the settings and run it again." : "Detonate first.") + "</p>"; return; }
      var x = iocs(cur.beh, rep);
      F.r("ioc").innerHTML = '<table class="tl-table"><tr><th>Type</th><th>Value</th></tr>' + x.map(function (i) { return "<tr><td>" + K.esc(i.type) + '</td><td class="sx-p">' + K.esc(i.value) + "</td></tr>"; }).join("") + "</table><p>These are shared with Indicators and ATT&amp;CK for this case. Download them for the ticket or a YARA or Sigma rule.</p>";
    }
    function draw() {
      if (!cur) return;
      if (tab === "rep") drawRep(); else if (tab === "beh") drawBeh(); else if (tab === "net") drawNet(); else if (tab === "stat") drawStat(); else drawIoc();
      F.note(list.length + " samples" + (Object.keys(blocked).length ? ", " + Object.keys(blocked).length + " blocked" : ""));
    }
    function pick(id) {
      cur = list.filter(function (x) { return x.id === id; })[0] || list[0];
      rep = null; drawInfo();
      if (cur.beh && cur.beh.needs && cur.beh.needs.args === undefined) F.r("args").value = "";
      show(cur.beh ? "rep" : "stat");
    }
    function opts() { return { os: F.r("os").value, time: +F.r("time").value, network: F.r("net").checked, clicks: F.r("clicks").checked, hidevm: F.r("hidevm").checked, args: F.r("args").value, where: F.r("where").value }; }

    F.r("pick").addEventListener("change", function () { pick(this.value); });
    el.querySelector(".tl-tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-t]"); if (b) show(b.getAttribute("data-t")); });
    F.r("look").addEventListener("click", function () {
      sha().then(function (h) {
        var hit = intel[h];
        F.msg(hit ? "Known: " + hit.verdict + " in " + (hit.source || "the intel") + (arr(hit.attack).length ? " (" + hit.attack.join(", ") + ")" : "") + ". You may not need to detonate it at all." : "Not in this case's intel. Nobody has reported this exact file, so detonate it in the lab.");
      });
    });
    F.r("go").addEventListener("click", function () {
      var o = opts();
      if (o.where === "public" && !pubOk[cur.id]) {
        pubOk[cur.id] = 1;
        F.msg("Stop. A public sandbox shows the file to everyone, the attacker included, and keeps it. Never upload a customer's document or an internal file (TLP:AMBER or above). Look the hash up first and use the isolated lab. Press Detonate again only if the owner has agreed in writing.", true);
        return;
      }
      var bar = F.r("bar"), btn = F.r("go");
      btn.disabled = true; bar.style.width = "0";
      setTimeout(function () { bar.style.width = "100%"; }, 30);
      setTimeout(function () {
        btn.disabled = false; bar.style.width = "0";
        rep = detonate(cur.beh, o, blocked);
        runs.push({ sample: cur.name, full: rep.full, blockedHit: rep.blockedHit, public: o.where === "public" });
        keep(); show("rep");
        F.msg(rep.thin.length ? "A thin report: " + rep.thin[0] : rep.blockedHit ? "The block works: the sample asked for the blocked name and got nothing, so the next stage never arrived." : rep.verdict + ", score " + rep.score + ". Read the Behaviour and Network tabs before you decide.", !!rep.thin.length);
      }, 500);
    });
    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-block]");
      if (!b) return;
      var d = b.getAttribute("data-block"), I = intel[d];
      if (I && /benign/i.test(I.verdict)) { F.msg("That's a known good address (" + (I.tags || []).join(", ") + "). Blocking it would stop real work. Leave it open.", true); return; }
      blocked[d] = 1; keep(); drawNet();
      F.msg("Blocked " + d + " in the lab firewall. Detonate again to prove the block stops the next stage. Then block it for real in the Firewall program.");
    });
    F.r("dl").addEventListener("click", function () {
      if (!rep || !rep.full) { F.msg("Get a full report first.", true); return; }
      K.download("iocs-" + cur.name + ".txt", iocs(cur.beh, rep).map(function (i) { return i.type + "\t" + i.value; }).join("\n") + "\n", "text/plain");
    });
    F.r("done").addEventListener("click", function () {
      if (!rep) { F.msg("Detonate a sample first.", true); return; }
      var x = rep.full ? iocs(cur.beh, rep) : [];
      var lesson = runs.filter(function (r, i) { return !r.full && runs.slice(i + 1).some(function (q) { return q.sample === r.sample && q.full; }); }).map(function (r) { return r.sample; });
      var proven = runs.filter(function (r) { return r.blockedHit; }).length ? Object.keys(blocked) : [];
      F.msg(rep.full ? x.length + " IOCs from " + cur.name + ", verdict " + rep.verdict + "." : "Saved, but the report is thin: say so in the ticket and don't call it clean.");
      F.ready({ sample: cur.name, sha256: cur.beh ? low(cur.beh.sha256) : "", verdict: rep.verdict, score: rep.score, full: rep.full, iocs: x.map(function (i) { return i.value; }), domains: x.filter(function (i) { return i.type === "domain"; }).map(function (i) { return i.value; }),
        blocked: Object.keys(blocked), proven: proven, lesson: lesson, public: runs.some(function (r) { return r.public; }), blank: ["iocs"] },
        "Malware sandbox: " + cur.name + " " + rep.verdict + " (" + rep.score + "/10)" + (x.length ? ". IOCs: " + x.map(function (i) { return i.value; }).join(", ") : ""));
    });

    var sv = F.saved || F.st || {};
    F.note("Loading…");
    F.files().then(function (fs) {
      files = K.textFiles(fs);
      list = samples(files);
      var I = global.AayatTools.get("ioc");
      intel = I && I.intel ? I.intel(files) : {};
      if (!list.length) { F.note(""); F.msg("No sample in this case. The Malware sandbox reads sandbox/SAMPLE.json recordings and suspect/ files; try it on its practice bench, or on the phish case."); return; }
      arr(sv.blocked).forEach(function (d) { blocked[low(d)] = 1; });
      runs = arr(sv.runs);
      F.r("pick").innerHTML = list.map(function (x) { return '<option value="' + K.esc(x.id) + '">' + K.esc(x.name + (x.beh ? "" : " (saved text)")) + "</option>"; }).join("");
      var want = sv.file || sv.sample || "", first = list.filter(function (x) { return x.id === want || x.name === want || K.base(x.id) === want; })[0] || list[0];
      F.r("pick").value = first.id;
      pick(first.id);
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "sandbox", title: "Malware sandbox", console: true, group: "Incident responder", mount: mount, samples: samples, detonate: detonate, iocs: iocs, verdict: verdict });
})(window);
