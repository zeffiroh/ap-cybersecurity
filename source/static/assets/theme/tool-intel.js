(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var CSS = ".ti-box .ti-card{border:1px solid var(--m-line);padding:6px 8px;margin-top:8px;font-size:12.5px}.ti-box code,.ti-box td.ti-p{word-break:break-all;font-family:ui-monospace,Consolas,monospace}" +
    ".ti-box .ti-v{display:inline-block;padding:1px 6px;border:1px solid var(--m-line);font-weight:600}.ti-box .ti-v.bad{color:#b42318;border-color:#b42318}.ti-box .ti-v.good{color:#1f7a3a;border-color:#1f7a3a}.ti-box .ti-v.weak{color:#b7791f;border-color:#b7791f}" +
    ".ti-box .ti-old{color:#b7791f}.ti-box pre.ti-pre{margin:4px 0 0;padding:6px;border:1px solid var(--m-line);background:var(--m-win);font:12px/1.45 ui-monospace,Consolas,monospace;white-space:pre-wrap;word-break:break-all;max-height:200px;overflow:auto}" +
    ".ti-box .ti-graph{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px}.ti-box .ti-mid{font-weight:700;border:2px solid var(--m-acc);padding:3px 8px}.ti-box .ti-opts{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-top:6px}" +
    ".ti-box textarea{width:100%;min-height:110px;font:12px/1.45 ui-monospace,Consolas,monospace}";
  var TLP = ["CLEAR", "GREEN", "AMBER", "AMBER+STRICT", "RED"];
  var STALE = 90;

  function arr(v) { return Array.isArray(v) ? v : []; }
  function low(s) { return String(s == null ? "" : s).trim().toLowerCase(); }
  function day(s) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(s || "")); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5 : null; }

  function kind(q) {
    var s = String(q || "").trim();
    if (/^[a-f0-9]{64}$/i.test(s)) return "sha256";
    if (/^[a-f0-9]{40}$/i.test(s)) return "sha1";
    if (/^[a-f0-9]{32}$/i.test(s)) return "md5";
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(s) && s.split(".").every(function (x) { return +x < 256; })) return "ip";
    if (/^[a-z]+:\/\//i.test(s)) return "url";
    if (/^[^@\s]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(s)) return "email";
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z][a-z0-9-]*$/i.test(s)) return "domain";
    return "";
  }
  function norm(q) {
    var s = String(q || "").trim(), t = kind(s);
    if (t === "url") return { value: s.replace(/^[a-z]+:\/\//i, "").split(/[\/:?#]/)[0].toLowerCase(), type: "domain", from: s };
    if (t === "email") return { value: s.split("@")[1].toLowerCase(), type: "domain", from: s };
    return { value: low(s), type: t, from: "" };
  }
  function confOf(src, verdict) {
    if (/benign/i.test(verdict) && /allow|asset|internal/i.test(src)) return 90;
    if (/benign/i.test(verdict)) return 70;
    if (/isac|cert/i.test(src)) return 80;
    if (/vendor/i.test(src)) return 75;
    return 50;
  }

  function load(files, net) {
    net = net || {};
    var db = { asof: "", map: {} };
    function item(v) {
      var k = low(v);
      if (!k) return null;
      return db.map[k] || (db.map[k] = { value: k, type: kind(k), entries: [], whois: "", certs: [], ports: [], pdns: [], rel: {} });
    }
    function add(v, e) {
      var it = item(v);
      if (!it) return;
      e.confidence = e.confidence == null ? confOf(e.source, e.verdict) : +e.confidence;
      if (!it.entries.some(function (x) { return x.source === e.source && x.verdict === e.verdict; })) it.entries.push(e);
    }
    function link(a, b, why) { var x = item(a), y = item(b); if (!x || !y || x === y) return; if (!x.rel[y.value]) x.rel[y.value] = why; if (!y.rel[x.value]) y.rel[x.value] = why; }
    function entry(x, n) {
      return { source: x.source || K.base(n), verdict: low(x.verdict || "suspicious"), confidence: x.confidence, first_seen: x.first_seen || "", last_seen: x.last_seen || "", tlp: x.tlp || "", tags: arr(x.tags), attack: arr(x.attack), note: x.note || "" };
    }
    var more = [];
    Object.keys(files || {}).sort().forEach(function (n) {
      var b = K.base(n), t = files[n];
      if (typeof t !== "string") return;
      if (/intel.*\.json$/i.test(b)) {
        var d = K.json(t);
        if (d && !Array.isArray(d) && Array.isArray(d.sources)) { more.push(d); return; }
        (Array.isArray(d) ? d : d && d.indicators || []).forEach(function (x) { if (x && x.indicator) add(x.indicator, entry(x, n)); });
      } else if (/known_bad/i.test(b)) {
        t.replace(/\r/g, "").split("\n").forEach(function (l) {
          var m = /^(domain|ip|url|sha256|sha1|md5)\s+(\S+)\s*(.*)$/i.exec(l.trim());
          if (m) add(m[1].toLowerCase() === "url" ? norm(m[2]).value : m[2], { source: b, verdict: "malicious", confidence: 60, first_seen: "", last_seen: "", tlp: "", tags: m[3] ? [m[3]] : [], attack: [], note: "" });
        });
      } else if (/(^|\/)pdns\.csv$/i.test(n)) {
        K.csv(t).forEach(function (r) {
          if (!r.domain || !r.ip) return;
          var p = { domain: low(r.domain), ip: r.ip, first_seen: r.first_seen || "", last_seen: r.last_seen || "" };
          item(r.domain).pdns.push(p); item(r.ip).pdns.push(p); link(r.domain, r.ip, "passive DNS");
        });
      }
    });
    function txt(name) { var k = Object.keys(files || {}).filter(function (n) { return n === "net/" + name || n === name; })[0]; return k ? files[k] : net[name] || ""; }
    String(txt("whois.txt")).replace(/\r/g, "").split(/\n(?=@ )/).forEach(function (blk) {
      var lines = blk.split("\n"), head = /^@\s+(.*)$/.exec(lines[0] || "");
      if (!head) return;
      var body = lines.slice(1).join("\n").trim(), names = head[1].split(/\s+/);
      names.forEach(function (v) { var it = item(v); if (it && !it.whois) it.whois = body; });
      names.slice(1).forEach(function (v) { link(names[0], v, "WHOIS"); });
    });
    String(txt("dns.txt")).split(/\r?\n/).forEach(function (l) {
      var m = /^A\s+(\S+)\s+(\d+\.\d+\.\d+\.\d+)$/.exec(l.trim());
      if (m && /\./.test(m[1]) && !/\.lan$/i.test(m[1])) link(m[1], m[2], "DNS A record");
    });
    String(txt("certs.txt")).split(/\r?\n/).forEach(function (l) {
      var f = l.split("|");
      if (f.length < 6) return;
      var c = { subject: f[1], issuer: f[2], from: f[3], to: f[4], san: f[5] };
      var it = item(f[0]);
      if (it) it.certs.push(c);
      (f[5].match(/DNS:[^,\s]+/g) || []).forEach(function (s) { var h = s.slice(4); if (low(h) !== low(f[0])) link(f[0], h, "certificate name"); });
    });
    String(txt("hosts.txt")).split(/\r?\n/).forEach(function (l) {
      var f = l.split("|");
      if (f.length < 6 || !/^\d+\.\d+\.\d+\.\d+$/.test(f[0])) return;
      var p = { port: f[2] + "/" + f[3], service: f[4], version: f[5], banner: f[7] || "" };
      item(f[0]).ports.push(p);
      if (f[1] && /\./.test(f[1]) && !/\.lan$/i.test(f[1])) { item(f[1]).ports.push(p); link(f[0], f[1], "host name"); }
    });
    more.forEach(function (d) {
      if (d.as_of) db.asof = d.as_of;
      d.sources.forEach(function (x) { if (x && x.indicator) add(x.indicator, entry(x, "intel_more.json")); });
      Object.keys(d.whois || {}).forEach(function (v) { item(v).whois = d.whois[v]; });
      arr(d.related).forEach(function (r) { if (r && r.length >= 2) link(r[0], r[1], r[2] || "related"); });
    });
    if (!db.asof) {
      var top = 0;
      Object.keys(db.map).forEach(function (k) { db.map[k].entries.forEach(function (e) { top = Math.max(top, day(e.last_seen) || 0, day(e.first_seen) || 0); }); });
      db.asof = top ? new Date(top * 864e5).toISOString().slice(0, 10) : "";
    }
    return db;
  }

  function judge(it, asof) {
    var now = day(asof), out = { verdict: "Unknown", cls: "", shared: false, stale: false, age: null, first: "", last: "", attack: [], sources: [] };
    if (!it) return out;
    var fs = [], ls = [], att = {};
    out.sources = it.entries.map(function (e) {
      var last = day(e.last_seen) || day(e.first_seen), age = now != null && last != null ? Math.round(now - last) : null;
      if (e.first_seen) fs.push(e.first_seen);
      if (e.last_seen || e.first_seen) ls.push(e.last_seen || e.first_seen);
      e.attack.forEach(function (t) { att[t] = 1; });
      if (e.tags.some(function (t) { return /shared|cdn/i.test(t); })) out.shared = true;
      return Object.assign({}, e, { age: age, stale: age != null && age > STALE });
    }).sort(function (a, b) { return b.confidence - a.confidence; });
    fs.sort(); ls.sort();
    out.first = fs[0] || ""; out.last = ls[ls.length - 1] || "";
    out.age = out.last && now != null ? Math.round(now - day(out.last)) : null;
    out.attack = Object.keys(att).sort();
    var fresh = out.sources.filter(function (e) { return !e.stale; });
    var bad = fresh.filter(function (e) { return /malicious/.test(e.verdict) && e.confidence >= 60; });
    var good = fresh.filter(function (e) { return /benign/.test(e.verdict) && e.confidence >= 60; });
    var weak = fresh.filter(function (e) { return /malicious|suspicious/.test(e.verdict); });
    if (good.length && (bad.length || weak.length)) { out.verdict = "Conflicting sources"; out.cls = "weak"; }
    else if (bad.length) { out.verdict = "Malicious"; out.cls = "bad"; }
    else if (good.length) { out.verdict = "Known good"; out.cls = "good"; }
    else if (weak.length) { out.verdict = "Suspicious, low confidence"; out.cls = "weak"; }
    else if (out.sources.length && out.sources.every(function (e) { return e.stale; })) { out.verdict = "Stale: nothing recent"; out.cls = "weak"; out.stale = true; }
    return out;
  }
  function lookup(db, q) {
    var n = norm(q);
    if (!n.type) return { error: "That isn't a hash (MD5, SHA-1, SHA-256), an IPv4 address, a domain, a URL or an email address." };
    var it = db.map[n.value] || null, j = judge(it, db.asof);
    var r = Object.assign({ value: n.value, type: n.type, from: n.from, known: !!(it && it.entries.length), item: it }, j);
    r.summary = summary(r);
    return r;
  }
  function summary(r) {
    var s = [];
    if (!r.item || !r.item.entries.length) s.push("No source in our intel knows " + r.value + ". Unknown is not the same as safe: check where it appears in the case.");
    else {
      var bad = r.sources.filter(function (e) { return /malicious|suspicious/.test(e.verdict); });
      var good = r.sources.filter(function (e) { return /benign/.test(e.verdict); });
      if (bad.length) s.push(bad.length + " source" + (bad.length === 1 ? "" : "s") + " call it bad (" + bad.map(function (e) { return e.source + " " + e.confidence; }).join(", ") + ").");
      if (good.length) s.push(good.length + " call it good (" + good.map(function (e) { return e.source; }).join(", ") + ").");
      if (r.first) s.push("First seen " + r.first + ", last seen " + r.last + ".");
      if (r.verdict === "Suspicious, low confidence") s.push("Only weak reports: one low-confidence feed is not a verdict.");
      if (r.shared) s.push("It is shared infrastructure (a CDN or shared host): blocking it would break other sites too.");
      if (r.sources.some(function (e) { return e.stale; })) s.push("Some reports are more than " + STALE + " days old: an address that was bad then may be someone else's now.");
    }
    return s.join(" ");
  }
  function graph(db, v) {
    var it = db.map[low(v)];
    if (!it) return { mid: low(v), one: [], two: [] };
    var one = Object.keys(it.rel).map(function (k) { return { value: k, why: it.rel[k] }; }), seen = {}, two = [];
    seen[it.value] = 1; one.forEach(function (x) { seen[x.value] = 1; });
    one.forEach(function (x) { var y = db.map[x.value]; Object.keys(y ? y.rel : {}).forEach(function (k) { if (!seen[k]) { seen[k] = 1; two.push({ value: k, why: y.rel[k], via: x.value }); } }); });
    return { mid: it.value, one: one, two: two };
  }
  function decide(r, act, why, again) {
    if (!r || r.error) return { ok: false, msg: "Look something up first." };
    if (!String(why || "").trim()) return { ok: false, msg: "Give a one-line reason. A decision nobody can explain gets undone at the next shift." };
    if (act === "block") {
      if (r.verdict === "Known good" && (again || !r.shared)) return { ok: false, msg: "Refused: our own sources call " + r.value + " good (" + r.sources.filter(function (e) { return /benign/.test(e.verdict); }).map(function (e) { return e.tags.join(", "); }).join("; ") + "). Blocking it would stop real work." };
      if (!again && (r.shared || r.verdict === "Suspicious, low confidence" || r.verdict === "Conflicting sources" || r.stale || r.verdict === "Unknown")) {
        return { ok: false, warn: true, msg: "Wait. " + (r.shared ? r.value + " is shared infrastructure: hundreds of other sites sit on it, and blocking it breaks them for every user. " : "") +
          (r.verdict === "Suspicious, low confidence" ? "Only a low-confidence source calls it bad. " : "") + (r.stale ? "The reports are more than " + STALE + " days old. " : "") + (r.verdict === "Unknown" ? "No source knows it. " : "") + (r.verdict === "Conflicting sources" ? "Our own sources disagree about it. " : "") +
          "Monitor it instead, or press Record again if the evidence in this case is strong enough on its own." };
      }
    }
    var to = act !== "block" ? "" : /^(sha256|sha1|md5)$/.test(r.type) ? "EDR console and Email triage" : r.type === "ip" ? "Firewall" : "Firewall, Web proxy and Email triage";
    return { ok: true, act: act, to: to, msg: act === "block" ? "Recorded: block " + r.value + ". Sent as a suggestion to the " + to + ". Nothing is blocked until the owner of that system applies it." : act === "monitor" ? "Recorded: monitor " + r.value + ". Add it to a watchlist and look again when it shows up." : "Recorded: no action on " + r.value + ", with your reason." };
  }
  function share(tlp, to) {
    if (tlp === "RED" && to === "chat") return { ok: false, msg: "Stop. TLP:RED is for the named people in the meeting only, not a team chat. Send it to the named people, or ask the source if you may lower it." };
    if (tlp === "AMBER+STRICT" && to === "chat") return { ok: false, msg: "TLP:AMBER+STRICT stays inside our organisation only. Check the chat has no partners or vendors in it before you post." };
    return { ok: true };
  }
  function note(o) {
    var lines = ["TLP:" + (o.tlp || "AMBER"), "Intel note, " + (o.asof || ""), "", (o.summary || "").trim(), "", "Indicators:"];
    arr(o.rows).forEach(function (x) { lines.push("- " + x.type + " " + x.value + "  " + x.verdict + (x.act ? ", decision: " + x.act : "") + (x.why ? " (" + x.why + ")" : "")); });
    var att = {}; arr(o.rows).forEach(function (x) { arr(x.attack).forEach(function (t) { att[t] = 1; }); });
    lines.push("", "ATT&CK: " + (Object.keys(att).sort().join(", ") || "none"), "Confidence: " + (o.confidence || "medium"));
    return lines.join("\n") + "\n";
  }

  function mount(el, ctx) {
    K.css("tool-intel-css", CSS);
    var files = {}, db = { asof: "", map: {} }, cur = null, tab = "sum", root = "", hops = {}, looked = [], dec = {}, warned = {}, shared = [];
    var F = K.frame(el, ctx, {
      title: "Threat intel lookup", cls: "ti-box",
      body: '<div class="tl-row"><label class="tl-grow">Hash, IP, domain, URL or email <input data-r="q" placeholder="kestrel-logistlcs.com"></label><button type="button" class="btn dark" data-r="go">Look up</button></div>' +
        '<div class="tl-tabs"><button type="button" data-t="sum" class="on">Summary</button><button type="button" data-t="ctx">Context</button><button type="button" data-t="piv">Pivot</button><button type="button" data-t="dec">Decide</button><button type="button" data-t="note">Intel note</button></div>' +
        '<div data-r="sum"></div><div data-r="ctx" hidden></div><div data-r="piv" hidden></div><div data-r="dec" hidden></div><div data-r="nt" hidden></div>',
      actions: '<button type="button" class="btn dark" data-r="done">Save my findings</button><button type="button" class="btn" data-r="dl">Download the note</button>',
      showLabel: "Show the recorded decisions",
      show: function (a) { F.msg("Recorded: " + Object.keys(a.decisions || {}).map(function (k) { return k + " " + a.decisions[k]; }).join(", ")); }
    });
    function keep() { F.remember({ looked: looked, dec: dec, tlp: F.r("tlp") ? F.r("tlp").value : "AMBER", text: F.r("ntext") ? F.r("ntext").value : "" }); }
    function pill(r) { return '<span class="ti-v ' + r.cls + '">' + K.esc(r.verdict) + "</span>"; }
    function show(t) {
      tab = t;
      el.querySelectorAll(".tl-tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-t") === t); });
      ["sum", "ctx", "piv", "dec", "note"].forEach(function (k) { F.r(k === "note" ? "nt" : k).hidden = k !== t; });
      draw();
    }
    function drawSum() {
      if (!cur) { F.r("sum").innerHTML = "<p>Type or paste one indicator and press Look up. Try a domain from the email, the IP it resolves to, or a file hash.</p>"; return; }
      if (cur.error) { F.r("sum").innerHTML = "<p>" + K.esc(cur.error) + "</p>"; return; }
      F.r("sum").innerHTML = '<div class="ti-card"><b>' + K.esc(cur.value) + "</b> <small>" + K.esc(cur.type) + (cur.from ? ", from " + K.esc(cur.from) : "") + "</small> " + pill(cur) +
        (cur.age != null && cur.age > STALE ? ' <span class="ti-old">last seen ' + cur.age + " days ago</span>" : "") + "<p>" + K.esc(cur.summary) + "</p>" +
        (cur.sources.length ? '<table class="tl-table"><tr><th>Source</th><th>Verdict</th><th>Confidence</th><th>First seen</th><th>Last seen</th><th>TLP</th><th>Tags</th></tr>' + cur.sources.map(function (e) {
          return "<tr><td>" + K.esc(e.source) + "</td><td>" + K.esc(e.verdict) + "</td><td>" + e.confidence + "</td><td>" + K.esc(e.first_seen || "-") + '</td><td class="' + (e.stale ? "ti-old" : "") + '">' + K.esc(e.last_seen || "-") + (e.stale ? " (old)" : "") + "</td><td>" + K.esc(e.tlp || "-") + "</td><td>" + K.esc(e.tags.join(", ")) + (e.note ? "<br><small>" + K.esc(e.note) + "</small>" : "") + "</td></tr>";
        }).join("") + "</table>" : "") +
        (cur.attack.length ? "<p>ATT&amp;CK: " + cur.attack.map(function (t) { return '<button type="button" class="btn" data-att="' + K.esc(t) + '">' + K.esc(t) + "</button>"; }).join(" ") + " <small>Opens Indicators and ATT&amp;CK on that technique.</small></p>" : "") + "</div>";
    }
    function drawCtx() {
      var it = cur && cur.item;
      if (!it) { F.r("ctx").innerHTML = "<p>Nothing to show yet.</p>"; return; }
      F.r("ctx").innerHTML = "<h4>WHOIS</h4>" + (it.whois ? '<pre class="ti-pre">' + K.esc(it.whois) + "</pre>" : "<p>None in this case.</p>") +
        "<h4>Passive DNS</h4>" + (it.pdns.length ? '<table class="tl-table"><tr><th>Domain</th><th>IP</th><th>First seen</th><th>Last seen</th></tr>' + it.pdns.map(function (p) { return "<tr><td>" + K.esc(p.domain) + "</td><td>" + K.esc(p.ip) + "</td><td>" + K.esc(p.first_seen) + "</td><td>" + K.esc(p.last_seen) + "</td></tr>"; }).join("") + "</table>" + (cur.type === "ip" && it.pdns.length > 2 ? "<p><small>Many names on one address: shared hosting or a CDN.</small></p>" : "") : "<p>None.</p>") +
        "<h4>Certificates</h4>" + (it.certs.length ? '<table class="tl-table"><tr><th>Subject</th><th>Issuer</th><th>Valid</th><th>Names</th></tr>' + it.certs.map(function (c) { return "<tr><td>" + K.esc(c.subject) + "</td><td>" + K.esc(c.issuer) + (c.subject === c.issuer ? " <small>(self-signed)</small>" : "") + "</td><td>" + K.esc(c.from + " to " + c.to) + '</td><td class="ti-p">' + K.esc(c.san) + "</td></tr>"; }).join("") + "</table>" : "<p>None.</p>") +
        "<h4>Open ports</h4>" + (it.ports.length ? '<table class="tl-table"><tr><th>Port</th><th>Service</th><th>Version</th><th>Banner</th></tr>' + it.ports.map(function (p) { return "<tr><td>" + K.esc(p.port) + "</td><td>" + K.esc(p.service) + "</td><td>" + K.esc(p.version) + "</td><td>" + K.esc(p.banner) + "</td></tr>"; }).join("") + "</table>" : "<p>None.</p>");
    }
    function drawPiv() {
      if (!cur || cur.error) { F.r("piv").innerHTML = "<p>Look something up first.</p>"; return; }
      var g = graph(db, cur.value), h = hops[cur.value] || 0;
      function b(x) { return '<button type="button" class="btn" data-piv="' + K.esc(x.value) + '" title="' + K.esc(x.why) + '">' + K.esc(x.value.length > 24 ? x.value.slice(0, 12) + "…" + x.value.slice(-6) : x.value) + "</button>"; }
      F.r("piv").innerHTML = "<p>Hop " + h + " of 2 from " + K.esc(root) + ". Stay within two hops: further out you are reading about strangers, not this case.</p>" +
        '<div class="ti-graph"><span class="ti-mid">' + K.esc(cur.value) + "</span>" + (g.one.length ? g.one.map(b).join("") : "<span>No related indicators.</span>") + "</div>" +
        (g.one.length ? '<table class="tl-table"><tr><th>Related</th><th>How</th></tr>' + g.one.map(function (x) { return '<tr><td class="ti-p">' + K.esc(x.value) + "</td><td>" + K.esc(x.why) + "</td></tr>"; }).join("") + "</table>" : "") +
        (g.two.length ? "<p><small>One hop further: " + g.two.map(function (x) { return K.esc(x.value); }).join(", ") + "</small></p>" : "");
    }
    function drawDec() {
      F.r("dec").innerHTML = (cur && !cur.error ? '<div class="ti-opts"><label>Decision for ' + K.esc(cur.value) + ' <select data-r="act"><option value="block">Block</option><option value="monitor">Monitor</option><option value="none">No action</option></select></label><label class="tl-grow">Reason (one line) <input data-r="why"></label><button type="button" class="btn dark" data-r="rec">Record</button></div>' : "<p>Look something up first.</p>") +
        (Object.keys(dec).length ? '<table class="tl-table"><tr><th>Indicator</th><th>Decision</th><th>Reason</th><th>Goes to</th></tr>' + Object.keys(dec).map(function (k) { var d = dec[k]; return '<tr><td class="ti-p">' + K.esc(k) + "</td><td>" + K.esc(d.act) + "</td><td>" + K.esc(d.why) + "</td><td>" + K.esc(d.to ? d.to + " (suggestion)" : "-") + "</td></tr>"; }).join("") + "</table>" : "") +
        "<p><small>Blocks are suggestions to the Firewall, Web proxy, EDR console and Email triage. This program never changes a rule by itself.</small></p>";
    }
    function rows() {
      return Object.keys(dec).map(function (k) { var r = lookup(db, k); return { type: r.type, value: k, verdict: r.verdict, act: dec[k].act, why: dec[k].why, attack: r.attack }; });
    }
    function drawNote() {
      var old = F.r("ntext") ? F.r("ntext").value : null, tl = F.r("tlp") ? F.r("tlp").value : (F.saved && F.saved.tlp) || "AMBER";
      F.r("nt").innerHTML = '<div class="ti-opts"><label>TLP <select data-r="tlp">' + TLP.map(function (t) { return "<option" + (t === tl ? " selected" : "") + ">" + t + "</option>"; }).join("") + '</select></label><label>Confidence <select data-r="conf"><option>low</option><option selected>medium</option><option>high</option></select></label>' +
        '<label>Send to <select data-r="to"><option value="report">Report builder</option><option value="chat">Team chat</option></select></label><button type="button" class="btn" data-r="share">Share</button><button type="button" class="btn" data-r="fill">Fill from my decisions</button></div>' +
        '<label>Note<textarea data-r="ntext"></textarea></label><p><small>CLEAR: anyone. GREEN: the community, not public. AMBER: our organisation and the clients who need it. AMBER+STRICT: our organisation only. RED: named people only.</small></p>';
      F.r("ntext").value = old != null ? old : (F.saved && F.saved.text) || "";
    }
    function draw() { if (tab === "sum") drawSum(); else if (tab === "ctx") drawCtx(); else if (tab === "piv") drawPiv(); else if (tab === "dec") drawDec(); else drawNote(); F.note(Object.keys(db.map).length + " indicators in our intel, as of " + (db.asof || "unknown")); }
    function go(q, pivot) {
      var r = lookup(db, q);
      if (!r.error) {
        if (pivot) { var h = (hops[cur.value] || 0) + 1; if (h > 2) { F.msg("That would be a third hop. Stop here: what is three hops out is rarely about this case. Go back to the first indicator or write the note.", true); return; } if (hops[r.value] == null) hops[r.value] = h; }
        else { root = r.value; hops = {}; hops[r.value] = 0; }
        if (looked.indexOf(r.value) < 0) looked.push(r.value);
        keep();
      }
      cur = r; F.r("q").value = r.error ? q : r.value;
      show(r.error ? "sum" : tab === "note" || tab === "dec" ? "sum" : tab);
      if (r.error) F.msg(r.error, true);
      else F.msg(r.value + ": " + r.verdict + (r.age != null && r.age > STALE ? ". Last seen " + r.age + " days ago: old intel, check it is still true." : r.known ? "." : ". Nobody has reported it."), r.cls === "bad");
    }
    F.r("go").addEventListener("click", function () { go(F.r("q").value, false); });
    F.r("q").addEventListener("keydown", function (e) { if (e.key === "Enter") go(F.r("q").value, false); });
    el.querySelector(".tl-tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-t]"); if (b) show(b.getAttribute("data-t")); });
    el.addEventListener("click", function (e) {
      var p = e.target.closest("[data-piv]"), a = e.target.closest("[data-att]"), id = e.target.getAttribute && e.target.getAttribute("data-r");
      if (p) { go(p.getAttribute("data-piv"), true); return; }
      if (a) {
        var t = a.getAttribute("data-att"), D = global.AayatDesk;
        if (D && D.run && D.run("tool-ioc", { attack: [t] })) F.msg("Opened Indicators and ATT&CK with " + t + " mapped.");
        else F.msg(t + ": open Indicators and ATT&CK and map " + t + " there.");
        return;
      }
      if (id === "rec") {
        var act = F.r("act").value, why = F.r("why").value, k = cur.value + "|" + act, d = decide(cur, act, why, warned[k]);
        if (d.warn) warned[k] = 1;
        if (d.ok) { dec[cur.value] = { act: act, why: why.trim(), to: d.to, verdict: cur.verdict }; keep(); drawDec(); }
        F.msg(d.msg, !d.ok);
      } else if (id === "fill") {
        F.r("ntext").value = note({ tlp: F.r("tlp").value, asof: db.asof, summary: "What we saw, what our intel says, and what we decided.", rows: rows(), confidence: F.r("conf").value }); keep();
      } else if (id === "share") {
        var tlp = F.r("tlp").value, to = F.r("to").value, s = share(tlp, to);
        if (!s.ok) { F.msg(s.msg, true); return; }
        if (!/\S/.test(F.r("ntext").value)) { F.msg("The note is empty. Fill it from your decisions first.", true); return; }
        shared.push({ tlp: tlp, to: to }); keep();
        F.msg(to === "chat" ? "Posted to the team chat, marked TLP:" + tlp + "." : "Sent to the Report builder, marked TLP:" + tlp + ".");
      }
    });
    el.addEventListener("change", function (e) { if (e.target.getAttribute && /tlp|ntext/.test(e.target.getAttribute("data-r") || "")) keep(); });
    F.r("dl").addEventListener("click", function () {
      var t = F.r("ntext") ? F.r("ntext").value : "";
      if (!/\S/.test(t)) t = note({ tlp: "AMBER", asof: db.asof, summary: "", rows: rows() });
      K.download("intel-note.txt", t, "text/plain");
    });
    F.r("done").addEventListener("click", function () {
      if (!looked.length) { F.msg("Look up at least one indicator first.", true); return; }
      var tl = F.r("tlp") ? F.r("tlp").value : (F.saved && F.saved.tlp) || "", text = F.r("ntext") ? F.r("ntext").value : (F.saved && F.saved.text) || "";
      var ins = Object.keys(db.map).concat(Object.keys(dec)).filter(function (v, i, a) { return a.indexOf(v) === i && text.toLowerCase().indexOf(v) >= 0; });
      var by = function (a) { return Object.keys(dec).filter(function (k) { return dec[k].act === a; }); };
      var att = {}; Object.keys(dec).concat(looked).forEach(function (v) { lookup(db, v).attack.forEach(function (t) { att[t] = 1; }); });
      F.msg("Looked up " + looked.length + ", decided " + Object.keys(dec).length + (text ? ", note marked TLP:" + tl : "") + ".");
      F.ready({ looked: looked, decisions: Object.keys(dec).reduce(function (o, k) { o[k] = dec[k].act; return o; }, {}), blocked: by("block"), monitor: by("monitor"), noaction: by("none"),
        reasons: Object.keys(dec).map(function (k) { return k + ": " + dec[k].why; }), tlp: text ? tl : "", note: text ? ins : [], attack: Object.keys(att).sort(), shared: shared, blank: ["looked"] },
        "Threat intel lookup: " + looked.join(", ") + (Object.keys(dec).length ? ". Decisions: " + Object.keys(dec).map(function (k) { return k + " " + dec[k].act; }).join(", ") : ""));
    });

    var sv = F.saved || {};
    F.note("Loading…");
    F.files().then(function (fs) {
      files = K.textFiles(fs);
      var need = ["whois.txt", "dns.txt", "certs.txt", "hosts.txt"];
      return Promise.all(need.map(function (n) { return files["net/" + n] != null ? null : F.net(n); })).then(function (t) {
        var net = {}; need.forEach(function (n, i) { if (t[i]) net[n] = t[i]; });
        db = load(files, net);
        if (!Object.keys(db.map).some(function (k) { return db.map[k].entries.length; })) { F.note(""); F.msg("No intel in this case. The Threat intel lookup reads intel.json, intel_more.json, known_bad.txt and pdns.csv; try it on its practice bench, or on the phish case."); return; }
        looked = arr(sv.looked); dec = sv.dec || {};
        var st = ctx.state || {}, first = st.q || st.indicator || "";
        draw();
        if (first) { F.r("q").value = first; go(first, false); }
      });
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "intel", title: "Threat intel lookup", console: true, group: "SOC analyst", mount: mount, kind: kind, load: load, lookup: lookup, graph: graph, decide: decide, share: share, note: note });
})(window);
