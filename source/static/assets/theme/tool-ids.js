(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var STARTER = 'alert http $HOME_NET any -> $EXTERNAL_NET any (msg:"Macro document downloaded"; http.uri; content:".docm"; nocase; sid:1000001; rev:1;)\n' +
    'alert dns $HOME_NET any -> any any (msg:"DNS name with a very long label"; dns.query; pcre:"/(^|\\.)[^.]{40,}\\./"; sid:1000002; rev:1;)\n';
  var BUFS = { "http.uri": "uri", "http.host": "host", "http.user_agent": "ua", "http.method": "method", "dns.query": "qname", "tls.sni": "sni", "pkt_data": "info" };
  var CSS = ".tn-box textarea{min-height:120px}.tn-box td.tn-raw{font:12px ui-monospace,Consolas,monospace;word-break:break-all}";

  function ipNum(ip) {
    var p = String(ip).split(".");
    if (p.length !== 4 || p.some(function (x) { return !/^\d+$/.test(x) || +x > 255; })) return null;
    return ((+p[0] << 24) >>> 0) + (+p[1] << 16) + (+p[2] << 8) + +p[3];
  }
  function cidr(spec) {
    var m = /^([\d.]+)(?:\/(\d+))?$/.exec(spec), b = m && ipNum(m[1]);
    if (b === null || !m) return null;
    var bits = m[2] == null ? 32 : +m[2], mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return function (ip) { var n = ipNum(ip); return n !== null && ((n & mask) >>> 0) === ((b & mask) >>> 0); };
  }
  function addr(spec, vars) {
    spec = String(spec).trim();
    if (spec === "any") return function () { return true; };
    if (spec.charAt(0) === "!") { var inner = addr(spec.slice(1), vars); return function (ip) { return !inner(ip); }; }
    if (spec.charAt(0) === "$") {
      var v = vars[spec.slice(1).toUpperCase()];
      if (v == null) throw new Error("The variable " + spec + " isn't set.");
      return addr(v, vars);
    }
    if (spec.charAt(0) === "[") spec = spec.slice(1, -1);
    var parts = spec.split(",").map(function (s) { s = s.trim(); var f = s.charAt(0) === "!" || s.charAt(0) === "$" ? addr(s, vars) : cidr(s); if (!f) throw new Error("\"" + s + "\" isn't an address."); return f; });
    return function (ip) { return parts.some(function (f) { return f(ip); }); };
  }
  function port(spec) {
    spec = String(spec).trim();
    if (spec === "any") return function () { return true; };
    var neg = spec.charAt(0) === "!";
    if (neg) spec = spec.slice(1);
    if (spec.charAt(0) === "[") spec = spec.slice(1, -1);
    var rs = spec.split(",").map(function (s) {
      var m = /^(\d*):(\d*)$/.exec(s.trim()) || /^(\d+)$/.exec(s.trim());
      if (!m) throw new Error("\"" + s + "\" isn't a port.");
      return m.length === 3 ? [m[1] ? +m[1] : 0, m[2] ? +m[2] : 65535] : [+m[1], +m[1]];
    });
    return function (p) { var hit = p != null && rs.some(function (r) { return p >= r[0] && p <= r[1]; }); return neg ? !hit : hit; };
  }
  function opts(body) {
    var out = [], cur = "", q = false;
    for (var i = 0; i < body.length; i++) {
      var c = body.charAt(i);
      if (c === "\\" && i + 1 < body.length) { cur += c + body.charAt(i + 1); i++; continue; }
      if (c === '"') q = !q;
      if (c === ";" && !q) { if (cur.trim()) out.push(cur.trim()); cur = ""; continue; }
      cur += c;
    }
    if (cur.trim()) out.push(cur.trim());
    return out.map(function (o) { var i = o.indexOf(":"); return i < 0 ? [o.trim(), ""] : [o.slice(0, i).trim(), o.slice(i + 1).trim()]; });
  }
  function unq(s) { s = String(s).trim(); return /^".*"$/.test(s) ? s.slice(1, -1).replace(/\\(.)/g, "$1") : s; }
  function content(s) {
    return unq(s).replace(/\|([0-9a-fA-F ]+)\|/g, function (m, hex) { return hex.trim().split(/\s+/).map(function (h) { return String.fromCharCode(parseInt(h, 16)); }).join(""); });
  }

  function compile(text, vars) {
    var rules = [], errors = [], tips = [];
    String(text || "").replace(/\r/g, "").split("\n").forEach(function (l, i) {
      l = l.trim();
      if (!l || l.charAt(0) === "#") return;
      var m = /^(alert|drop|pass)\s+(\w+)\s+(\S+)\s+(\S+)\s+(->|<>)\s+(\S+)\s+(\S+)\s*\((.*)\)\s*$/.exec(l);
      if (!m) { errors.push("Line " + (i + 1) + ": a rule looks like  alert tcp any any -> any 80 (msg:\"...\"; content:\"...\"; sid:1;)"); return; }
      try {
        var r = { line: i + 1, action: m[1], proto: m[2].toLowerCase(), src: addr(m[3], vars), sp: port(m[4]), both: m[5] === "<>", dst: addr(m[6], vars), dp: port(m[7]), checks: [], msg: "", sid: "" };
        var buf = "info", last = null;
        opts(m[8]).forEach(function (o) {
          var k = o[0].toLowerCase(), v = o[1];
          if (k === "msg") r.msg = unq(v);
          else if (k === "sid") r.sid = v;
          else if (BUFS[k] !== undefined) buf = BUFS[k];
          else if (k === "content") { var neg = /^!/.test(v); last = { kind: "content", buf: buf, neg: neg, v: content(neg ? v.slice(1) : v), nocase: false }; r.checks.push(last); }
          else if (k === "nocase") { if (!last) throw new Error("nocase must follow a content."); last.nocase = true; if (last.buf === "host") tips.push("Line " + (i + 1) + ": nocase after http.host does nothing on a real sensor (Suricata refuses it): the host buffer is already lower case, so write the content in lower case."); }
          else if (k === "pcre") {
            var pm = /^"?\/(.*)\/([a-z]*)"?$/.exec(v);
            if (!pm) throw new Error("pcre looks like pcre:\"/pattern/i\";");
            var flags = pm[2].replace(/[^ims]/g, "");
            r.checks.push({ kind: "pcre", buf: buf, re: new RegExp(pm[1], flags) });
          }
          else if (["rev", "classtype", "flow", "reference", "metadata", "priority", "threshold", "fast_pattern", "depth", "offset", "distance", "within"].indexOf(k) >= 0) return;
          else throw new Error("The option " + k + " isn't supported here.");
        });
        if (!r.checks.length) throw new Error("Add at least one content or pcre, so the rule looks at something.");
        rules.push(r);
      } catch (e) { errors.push("Line " + (i + 1) + ": " + e.message); }
    });
    return { rules: rules, errors: errors, tips: tips };
  }
  function protoOk(rule, p) {
    var pr = String(p.proto).toLowerCase();
    if (rule.proto === "ip" || rule.proto === "any") return true;
    if (rule.proto === "tcp" || rule.proto === "udp") return p.l4 === rule.proto;
    return pr === rule.proto || (rule.proto === "tls" && /tls|ssl/.test(pr));
  }
  function hit(rule, p) {
    if (!protoOk(rule, p)) return false;
    var fwd = rule.src(p.src) && rule.sp(p.sp) && rule.dst(p.dst) && rule.dp(p.dp);
    var back = rule.both && rule.src(p.dst) && rule.sp(p.dp) && rule.dst(p.src) && rule.dp(p.sp);
    if (!fwd && !back) return false;
    return rule.checks.every(function (c) {
      var hay = c.buf === "sni" ? ((/SNI=([^)\s]+)/.exec(p.info || "") || [])[1] || "") : String(p[c.buf] || "");
      if (c.kind === "pcre") return c.re.test(hay);
      var found = c.nocase ? hay.toLowerCase().indexOf(c.v.toLowerCase()) >= 0 : hay.indexOf(c.v) >= 0;
      return c.neg ? !found : found;
    });
  }

  function mount(el, ctx) {
    K.css("tool-ids-css", CSS);
    var caps = {}, alerts = [];
    var F = K.frame(el, ctx, {
      title: "IDS rules", cls: "tn-box",
      body: '<label style="display:block;font-size:12px">Rules, one per line<textarea class="tl-area" data-r="rules" spellcheck="false"></textarea></label>' +
        '<div class="tl-row"><label class="tl-grow">$HOME_NET <input data-r="home" value="[10.0.0.0/8,172.16.0.0/12,192.168.0.0/16]"></label><label>Capture <select data-r="cap"></select></label></div>',
      actions: '<button type="button" class="btn dark" data-r="go">Run the rules</button><button type="button" class="btn" data-r="starter">Example rules</button>',
      showLabel: "Show the recorded rules",
      show: function (a) { if (a.rules != null) F.r("rules").value = a.rules; },
      after: '<div class="tl-scroll" data-r="list" hidden></div>'
    });
    var init = F.saved || F.st;
    F.r("rules").value = init.rules != null && init.rules !== "" ? init.rules : F.st.a ? "" : STARTER;
    F.r("rules").addEventListener("input", function () { F.remember({ rules: F.r("rules").value }); });
    F.r("starter").addEventListener("click", function () { F.r("rules").value = STARTER; });
    F.r("go").addEventListener("click", function () {
      var name = F.r("cap").value, P = global.AayatTools.get("packets");
      if (!name || !P) { F.msg("There is no capture to run the rules on.", true); return; }
      var home = F.r("home").value.trim(), vars = { HOME_NET: home, EXTERNAL_NET: "!" + home };
      var c = compile(F.r("rules").value, vars);
      if (c.errors.length) { F.msg(c.errors.slice(0, 3).join(" "), true); F.r("list").hidden = true; return; }
      var rows = P.parse(caps[name]).rows;
      alerts = [];
      rows.forEach(function (p) { c.rules.forEach(function (r) { if (hit(r, p)) alerts.push({ r: r, p: p }); }); });
      var per = {};
      alerts.forEach(function (a) { per[a.r.sid || a.r.line] = (per[a.r.sid || a.r.line] || 0) + 1; });
      F.r("list").hidden = !alerts.length;
      F.r("list").innerHTML = '<table class="tl-table"><tr><th>Packet</th><th>Time</th><th>SID</th><th>Message</th><th>From</th><th>To</th><th>Info</th></tr>' + alerts.slice(0, 500).map(function (a) {
        return "<tr><td>" + a.p.no + "</td><td>" + a.p.t.toFixed(3) + "</td><td>" + K.esc(a.r.sid) + "</td><td>" + K.esc(a.r.msg) + "</td><td>" + K.esc(a.p.src + ":" + a.p.sp) + "</td><td>" + K.esc(a.p.dst + ":" + a.p.dp) +
          '</td><td class="tn-raw">' + K.esc(a.p.info) + "</td></tr>";
      }).join("") + "</table>";
      F.msg(c.rules.length + " rule" + (c.rules.length === 1 ? "" : "s") + " gave " + alerts.length + " alert" + (alerts.length === 1 ? "" : "s") + " on " + rows.length + " packets" +
        (Object.keys(per).length ? " (" + Object.keys(per).map(function (k) { return "sid " + k + ": " + per[k]; }).join(", ") + ")" : "") + "." + F.compare(alerts.length, "rules") + (c.tips.length ? " Tip: " + c.tips.join(" ") : ""));
      F.ready({ rules: F.r("rules").value, file: name, n: alerts.length, per: per, hits: alerts.map(function (a) { return a.p.no; }).filter(function (x, i, a) { return a.indexOf(x) === i; }), blank: ["rules"] }, "IDS rules: " + alerts.length + " alerts on " + K.base(name));
    });

    F.note("Loading…");
    F.files().then(function (fs) {
      var P = global.AayatTools.get("packets");
      caps = K.textFiles(fs, function (n, t) { return /^#aayat-capture/.test(t); });
      var names = Object.keys(caps).sort();
      F.r("cap").innerHTML = names.map(function (n) { return '<option value="' + K.esc(n) + '">' + K.esc(n) + "</option>"; }).join("");
      if (F.st.file && caps[F.st.file]) F.r("cap").value = F.st.file;
      F.note(names.length + " capture" + (names.length === 1 ? "" : "s") + (P ? "" : ", packet parser missing"));
      if (!names.length) F.msg("There are no packet captures in this case.");
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "ids", title: "IDS rules", console: true, group: "Security engineer", mount: mount, compile: compile, hit: hit });
})(window);
