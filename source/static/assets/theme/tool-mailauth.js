(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var CSS = ".tma-box textarea{min-height:150px}.tma-box .tma-steps li{margin:2px 0;font-size:12.5px}.tma-box .tma-res{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;margin-top:8px}" +
    ".tma-box .tma-res div{border:1px solid #bbb;background:#fff;padding:6px 8px}.tma-box .tma-res b{display:block;font-size:16px}.tma-box .pass b{color:#256b3d}.tma-box .fail b{color:#a11}.tma-box .soft b{color:#b7791f}";

  function records(text) {
    var out = [];
    String(text || "").replace(/\r/g, "").split("\n").forEach(function (l) {
      l = l.replace(/^\s*#.*$/, "").trim();
      var m = /^(TXT|MX|A|AAAA|CNAME)\s+(\S+)\s+(.+)$/i.exec(l);
      if (m) out.push({ type: m[1].toUpperCase(), name: m[2].replace(/\.$/, "").toLowerCase(), value: m[3].trim().replace(/^"|"$/g, "") });
    });
    return out;
  }
  function txt(db, name, prefix) { return db.filter(function (r) { return r.type === "TXT" && r.name === name && r.value.indexOf(prefix) === 0; }).map(function (r) { return r.value; }); }
  function ipNum(ip) { var p = String(ip).split("."); return p.length === 4 ? ((+p[0] << 24) >>> 0) + (+p[1] << 16) + (+p[2] << 8) + +p[3] : null; }
  function inNet(ip, net) {
    var m = /^([\d.]+)(?:\/(\d+))?$/.exec(net), a = ipNum(ip), b = m && ipNum(m[1]);
    if (a == null || b == null) return false;
    var bits = m[2] == null ? 32 : +m[2], mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return ((a & mask) >>> 0) === ((b & mask) >>> 0);
  }
  function spf(db, domain, ip, steps, depth) {
    depth = depth || 0;
    if (depth > 10) { steps.push("Too many lookups (SPF allows 10)."); return "permerror"; }
    var recs = txt(db, domain, "v=spf1");
    if (!recs.length) { steps.push(domain + " has no SPF record."); return "none"; }
    if (recs.length > 1) { steps.push(domain + " has two SPF records, which is an error."); return "permerror"; }
    steps.push(domain + ": " + recs[0]);
    var terms = recs[0].split(/\s+/).slice(1);
    for (var i = 0; i < terms.length; i++) {
      var t = terms[i], q = "+";
      if (/^[+\-~?]/.test(t)) { q = t.charAt(0); t = t.slice(1); }
      var res = { "+": "pass", "-": "fail", "~": "softfail", "?": "neutral" }[q], m;
      if ((m = /^ip4:(.+)$/i.exec(t))) { if (inNet(ip, m[1])) { steps.push(ip + " is in " + m[1] + ": " + res); return res; } }
      else if ((m = /^include:(.+)$/i.exec(t))) {
        var r = spf(db, m[1].toLowerCase(), ip, steps, depth + 1);
        if (r === "pass") { steps.push("include:" + m[1] + " matched: " + res); return res; }
        if (r === "permerror" || r === "none") { steps.push("include:" + m[1] + " is broken, so the whole check errors."); return "permerror"; }
      } else if (/^a(:.+)?$/i.test(t) || /^mx(:.+)?$/i.test(t)) {
        var host = t.indexOf(":") > 0 ? t.split(":")[1] : domain, isMx = /^mx/i.test(t);
        var names = isMx ? db.filter(function (r) { return r.type === "MX" && r.name === host; }).map(function (r) { return r.value.split(/\s+/).pop().replace(/\.$/, "").toLowerCase(); }) : [host];
        var ips = [];
        names.forEach(function (n) { db.forEach(function (r) { if (r.type === "A" && r.name === n) ips.push(r.value); }); });
        if (ips.indexOf(ip) >= 0) { steps.push(ip + " is an " + (isMx ? "MX" : "A") + " address of " + host + ": " + res); return res; }
      } else if (/^all$/i.test(t)) { steps.push("Nothing matched, so \"" + q + "all\" gives " + res + "."); return res; }
      else if (/^(redirect=|exp=|ptr|exists:)/i.test(t)) { steps.push(t + " isn't checked here."); }
    }
    steps.push("No term matched and there's no all: neutral.");
    return "neutral";
  }
  function org(d) { return String(d || "").toLowerCase().split(".").slice(-2).join("."); }
  function dmarcOf(db, from) {
    var d = String(from).toLowerCase(), recs = txt(db, "_dmarc." + d, "v=DMARC1");
    if (!recs.length && org(d) !== d) recs = txt(db, "_dmarc." + org(d), "v=DMARC1");
    if (!recs.length) return null;
    var tags = {};
    recs[0].split(";").forEach(function (p) { var kv = p.split("="); if (kv.length === 2) tags[kv[0].trim().toLowerCase()] = kv[1].trim(); });
    return tags;
  }
  function check(db, mail) {
    var h = global.AayatTools.get("email").headers(mail), steps = [];
    function get(n) { var x = h.list.filter(function (p) { return p[0].toLowerCase() === n; })[0]; return x ? x[1] : ""; }
    var ret = (/<([^>]+)>/.exec(get("return-path")) || [])[1] || get("return-path"), mailFrom = String(ret).split("@").pop().toLowerCase();
    var fromAddr = (/<([^>]+)>/.exec(get("from")) || [])[1] || get("from"), fromD = String(fromAddr).split("@").pop().toLowerCase();
    var rec = h.list.filter(function (p) { return p[0].toLowerCase() === "received"; }), ip = "";
    rec.forEach(function (r) { var m = /\[(\d{1,3}(?:\.\d{1,3}){3})\]/.exec(r[1]); if (m && !ip && !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(m[1])) ip = m[1]; });
    var sig = get("dkim-signature"), dkimD = (/\bd=([^;\s]+)/.exec(sig) || /header\.d=([^;\s]+)/.exec(get("authentication-results")) || [])[1] || "";
    var dkimRes = (/dkim=(\w+)/i.exec(get("authentication-results")) || [])[1] || (sig ? "unknown" : "none");
    var s = mailFrom && ip ? spf(db, mailFrom, ip, steps) : "none";
    var dm = dmarcOf(db, fromD), spfAligned = s === "pass" && (dm && dm.aspf === "s" ? mailFrom === fromD : org(mailFrom) === org(fromD));
    var dkimAligned = dkimRes === "pass" && (dm && dm.adkim === "s" ? dkimD === fromD : org(dkimD) === org(fromD));
    var dmarc = !dm ? "none" : spfAligned || dkimAligned ? "pass" : "fail";
    var action = dmarc === "fail" ? ({ reject: "reject the message", quarantine: "send it to spam", none: "deliver it, and only report" }[String(dm.p || "none").toLowerCase()] || "deliver") : dmarc === "pass" ? "deliver" : "no DMARC policy, so the receiver decides";
    return { ip: ip, mailFrom: mailFrom, from: fromD, dkimD: dkimD, spf: s, dkim: dkimRes, spfAligned: spfAligned, dkimAligned: dkimAligned, dmarc: dmarc, policy: dm ? dm.p : "", action: action, steps: steps };
  }

  function mount(el, ctx) {
    K.css("tool-mailauth-css", CSS);
    var mails = {}, recFile = "";
    var F = K.frame(el, ctx, {
      title: "SPF, DKIM and DMARC", cls: "tma-box",
      body: '<div class="tl-row"><label class="tl-grow">Email <select data-r="mail"></select></label></div>' +
        '<label style="display:block;font-size:12px;margin-top:6px">DNS records (edit them to try a fix) <small data-r="rf"></small><textarea class="tl-area" data-r="dns" spellcheck="false"></textarea></label>',
      actions: '<button type="button" class="btn dark" data-r="go">Check this email</button>',
      showLabel: "Show the recorded result",
      show: function (a) { if (a.dmarc) F.msg("The recorded check gave DMARC " + a.dmarc + "."); },
      after: '<div class="tma-res" data-r="res"></div><ol class="tma-steps" data-r="steps"></ol>'
    });
    function cls(v) { return v === "pass" ? "pass" : /fail|permerror/.test(v) ? "fail" : "soft"; }
    F.r("go").addEventListener("click", function () {
      var name = F.r("mail").value;
      if (!name || !global.AayatTools.get("email")) { F.msg("There's no email to check.", true); return; }
      var r = check(records(F.r("dns").value), mails[name]);
      F.r("res").innerHTML = [["Sending server", r.ip || "?"], ["SPF for " + (r.mailFrom || "?"), r.spf], ["DKIM d=" + (r.dkimD || "none"), r.dkim + " (as the receiver reported)"],
        ["Aligned with From: " + r.from, (r.spfAligned ? "SPF yes" : "SPF no") + ", " + (r.dkimAligned ? "DKIM yes" : "DKIM no")], ["DMARC" + (r.policy ? " p=" + r.policy : ""), r.dmarc], ["Receiver should", r.action]]
        .map(function (x) { return '<div class="' + cls(String(x[1]).split(" ")[0]) + '"><small>' + K.esc(x[0]) + "</small><b>" + K.esc(x[1]) + "</b></div>"; }).join("");
      F.r("steps").innerHTML = r.steps.map(function (s) { return "<li>" + K.esc(s) + "</li>"; }).join("");
      F.msg("DMARC " + r.dmarc + ". " + (r.dmarc === "pass" && /freemail|gmail|outlook/.test(r.from) ? "Passing only proves the mail came from " + r.from + ", not who wrote it." : "") +
        (F.answer && F.answer.dmarc ? (F.answer.dmarc === r.dmarc && F.answer.spf === r.spf ? " Same as the recorded check." : " Different from the recorded check.") : ""));
      var db = records(F.r("dns").value), all = {};
      Object.keys(mails).forEach(function (m) { try { var x = check(db, mails[m]); all[m] = { spf: x.spf, dkim: x.dkim, dmarc: x.dmarc, policy: x.policy || "", action: x.action }; } catch (e) { all[m] = null; } });
      F.ready({ file: name, spf: r.spf, dmarc: r.dmarc, policy: r.policy || "", action: r.action, all: all, n: r.dmarc === "pass" ? 1 : 0, blank: ["spf", "dmarc"] }, "Email authentication for " + K.base(name) + ": SPF " + r.spf + ", DMARC " + r.dmarc);
      F.remember({ dns: F.r("dns").value, file: name });
    });

    F.note("Loading…");
    F.files().then(function (fs) {
      var files = K.textFiles(fs);
      Object.keys(files).forEach(function (n) { if (/\.eml$/i.test(n)) mails[n] = files[n]; });
      recFile = Object.keys(files).filter(function (n) { return /^(TXT|MX)\s+/m.test(files[n]) && /v=spf1|v=DMARC1/.test(files[n]); })[0] || "";
      var init = F.saved || {};
      F.r("dns").value = init.dns || (recFile ? files[recFile] : "TXT example.org \"v=spf1 ip4:192.0.2.10 -all\"\nTXT _dmarc.example.org \"v=DMARC1; p=reject\"\n");
      F.r("rf").textContent = recFile ? "(from " + recFile + ")" : "";
      var names = Object.keys(mails).sort();
      F.r("mail").innerHTML = names.map(function (n) { return '<option value="' + K.esc(n) + '">' + K.esc(n) + "</option>"; }).join("");
      if (init.file && mails[init.file]) F.r("mail").value = init.file; else if (F.st.file && mails[F.st.file]) F.r("mail").value = F.st.file;
      F.note(names.length + " emails" + (recFile ? ", records in " + K.base(recFile) : ""));
      if (!names.length) F.msg("There are no .eml files in this case.");
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "mailauth", title: "SPF, DKIM and DMARC", console: true, group: "Security engineer", mount: mount, records: records, spf: spf, check: check });
})(window);
