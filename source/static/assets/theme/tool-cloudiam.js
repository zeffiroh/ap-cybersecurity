(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var CSS = ".tci-box textarea{min-height:220px;font-size:12px}.tci-box tr.allow td:nth-child(5){color:#256b3d;font-weight:600}.tci-box tr.deny td:nth-child(5){color:#a11;font-weight:600}" +
    ".tci-box tr.bad td{background:#fde2e1}.tci-box .tci-sim{display:flex;flex-wrap:wrap;gap:6px;align-items:flex-end;margin-top:6px}";

  function glob(p) { return new RegExp("^" + String(p).replace(/[.+^${}()|[\]\\\/]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i"); }
  function ipIn(ip, net) {
    function n(x) { var p = String(x).split("."); return p.length === 4 ? ((+p[0] << 24) >>> 0) + (+p[1] << 16) + (+p[2] << 8) + +p[3] : null; }
    var m = /^([\d.]+)(?:\/(\d+))?$/.exec(net), a = n(ip), b = m && n(m[1]);
    if (a == null || b == null) return false;
    var bits = m[2] == null ? 32 : +m[2], mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return ((a & mask) >>> 0) === ((b & mask) >>> 0);
  }
  function condOk(c, req) {
    if (!c) return true;
    if (c.source_ip && !c.source_ip.some(function (net) { return ipIn(req.ip, net); })) return false;
    if (c.not_source_ip && c.not_source_ip.some(function (net) { return ipIn(req.ip, net); })) return false;
    if (typeof c.mfa === "boolean" && !!req.mfa !== c.mfa) return false;
    return true;
  }
  function stmtHits(s, req) {
    var acts = [].concat(s.actions || []), res = [].concat(s.resources || ["*"]);
    return acts.some(function (a) { return glob(a).test(req.action); }) && res.some(function (r) { return glob(r).test(req.resource || "*"); }) && condOk(s.conditions, req);
  }
  function evaluate(doc, req) {
    var who = (doc.identities || []).filter(function (i) { return i.name === req.identity; })[0];
    if (!who) return { decision: "unknown", why: req.identity + " isn't in the policy file" };
    var guards = [].concat.apply([], (doc.org_guardrails || []).map(function (g) { return (g.statements || []).map(function (s) { return { s: s, from: "guardrail " + g.name }; }); }));
    var mine = [].concat.apply([], (who.policies || []).map(function (p) { return (p.statements || []).map(function (s) { return { s: s, from: p.name }; }); }));
    var all = guards.concat(mine);
    var deny = all.filter(function (x) { return String(x.s.effect).toLowerCase() === "deny" && stmtHits(x.s, req); })[0];
    if (deny) return { decision: "deny", why: "explicit deny in " + deny.from };
    var allow = mine.filter(function (x) { return String(x.s.effect).toLowerCase() === "allow" && stmtHits(x.s, req); })[0];
    if (allow) return { decision: "allow", why: "allowed by " + allow.from + " (" + [].concat(allow.s.actions).join(", ") + " on " + [].concat(allow.s.resources || ["*"]).join(", ") + ")" };
    return { decision: "deny", why: "nothing allows it (implicit deny)" };
  }
  function bucketIssues(b) {
    var out = [];
    if (b.public_read && !/public/i.test(b.note || "")) out.push("anyone on the internet can read it");
    if (b.policy_principal === "*") out.push("its policy lets any principal in");
    if (!b.encrypted) out.push("not encrypted at rest");
    if (!b.access_logging) out.push("no access logging, so you can't see who read it");
    if (!b.versioning) out.push("no versioning, so deleted or overwritten files can't be recovered");
    return out;
  }
  function events(files) {
    var out = [];
    Object.keys(files).forEach(function (n) {
      if (!/audit.*\.json$/i.test(K.base(n))) return;
      var d = K.json(files[n]);
      (Array.isArray(d) ? d : []).forEach(function (e) {
        if (e && e.identity && e.action) out.push({ time: e.time || "", identity: e.identity, action: e.action, resource: e.resource || "*", ip: e.source_ip || "", mfa: !!e.mfa, result: e.result || "", file: n });
      });
    });
    return out.sort(function (a, b) { return a.time < b.time ? -1 : 1; });
  }

  function mount(el, ctx) {
    K.css("tool-cloudiam-css", CSS);
    var files = {}, polFile = "", evs = [];
    var F = K.frame(el, ctx, {
      title: "Cloud IAM simulator", cls: "tci-box",
      body: '<label style="display:block;font-size:12px">Policies (JSON). Edit them to apply least privilege <small data-r="pf"></small><textarea class="tl-area" data-r="pol" spellcheck="false"></textarea></label>' +
        '<div class="tci-sim"><label>Identity <input data-r="who" size="14" value="lina.ci"></label><label>Action <input data-r="act" size="16" value="CreateUser"></label>' +
        '<label>Resource <input data-r="res" size="22" value="user/support-backup"></label><label>From IP <input data-r="ip" size="14" value="203.0.113.150"></label>' +
        '<label style="flex-direction:row;gap:4px;align-items:center"><input type="checkbox" data-r="mfa"> MFA</label><button type="button" class="btn" data-r="ask">Would it be allowed?</button></div>' +
        '<div class="tci-sim"><label class="tl-grow">Attacker addresses, for the replay <input data-r="bad" placeholder="203.0.113.150, 203.0.113.151"></label></div>',
      actions: '<button type="button" class="btn dark" data-r="replay">Replay the audit log against these policies</button><button type="button" class="btn" data-r="buckets">Check storage buckets</button>',
      showLabel: "Show the recorded policies",
      show: function (a) { if (a.pol != null) F.r("pol").value = a.pol; },
      after: '<div class="tl-scroll" data-r="out" hidden></div>'
    });
    var init = F.saved || F.st;
    function doc() { var d = K.json(F.r("pol").value); if (!d || typeof d !== "object") throw new Error("The policies aren't valid JSON."); return d; }
    F.r("pol").addEventListener("input", function () { F.remember({ pol: F.r("pol").value }); });
    F.r("ask").addEventListener("click", function () {
      try {
        var r = evaluate(doc(), { identity: F.r("who").value.trim(), action: F.r("act").value.trim(), resource: F.r("res").value.trim() || "*", ip: F.r("ip").value.trim(), mfa: F.r("mfa").checked });
        F.msg(r.decision.toUpperCase() + ": " + r.why + ".", r.decision !== "allow");
      } catch (e) { F.msg(e.message, true); }
    });
    F.r("replay").addEventListener("click", function () {
      var d;
      try { d = doc(); } catch (e) { F.msg(e.message, true); return; }
      if (!evs.length) { F.msg("There's no audit log in this case."); return; }
      var list = F.r("bad").value.split(/[\s,]+/).filter(Boolean), bad = { test: function (ip) { return list.indexOf(ip) >= 0; } };
      var never = {};
      var rows = evs.map(function (e) {
        if (never[e.identity]) return { e: e, r: { decision: "deny", why: e.identity + " would never have been created" } };
        var r = evaluate(d, e), m = /^CreateUser$/i.test(e.action) && /^user\/(.+)$/.exec(e.resource || "");
        if (m && r.decision !== "allow") never[m[1]] = 1;
        return { e: e, r: r };
      }), attacker = rows.filter(function (x) { return bad.test(x.e.ip); });
      var stillOk = attacker.filter(function (x) { return x.r.decision === "allow"; }).length, known = ((K.json(files[polFile] || "") || {}).identities || []).map(function (i) { return i.name; }), legit = rows.filter(function (x) { return !bad.test(x.e.ip) && (x.r.decision !== "unknown" || known.indexOf(x.e.identity) >= 0); });
      var broken = legit.filter(function (x) { return x.r.decision !== "allow"; }).length;
      F.r("out").hidden = false;
      F.r("out").innerHTML = '<table class="tl-table"><tr><th>Time</th><th>Identity</th><th>Action</th><th>From</th><th>Now</th><th>Why</th></tr>' + rows.map(function (x) {
        return '<tr class="' + x.r.decision + (bad.test(x.e.ip) && x.r.decision === "allow" ? " bad" : "") + '"><td>' + K.esc(x.e.time.replace("T", " ")) + "</td><td>" + K.esc(x.e.identity) + "</td><td>" + K.esc(x.e.action + " " + x.e.resource) +
          "</td><td>" + K.esc(x.e.ip) + "</td><td>" + x.r.decision + "</td><td>" + K.esc(x.r.why) + "</td></tr>";
      }).join("") + "</table>";
      F.msg(stillOk + " of " + attacker.length + " actions from the attacker's addresses would still be allowed; " + broken + " of " + legit.length + " normal actions would now be blocked." +
        (stillOk === 0 && broken === 0 ? " That's least privilege: the attack fails and normal work goes on." : ""));
      F.ready({ pol: F.r("pol").value, n: stillOk, broken: broken, bad: list, identities: (d.identities || []).map(function (i) { return i.name; }), open: (d.buckets || []).filter(function (b) { return bucketIssues(b).some(function (i) { return /anyone|any principal/.test(i); }); }).map(function (b) { return b.name; }), files: [polFile].filter(Boolean), blank: ["pol"] }, "Cloud IAM: " + stillOk + " attacker actions still allowed, " + broken + " normal actions broken");
    });
    F.r("buckets").addEventListener("click", function () {
      var d;
      try { d = doc(); } catch (e) { F.msg(e.message, true); return; }
      var bs = d.buckets || [];
      F.r("out").hidden = false;
      F.r("out").innerHTML = '<table class="tl-table"><tr><th>Bucket</th><th>Findings</th><th>Note</th></tr>' + bs.map(function (b) {
        var is = bucketIssues(b);
        return "<tr><td><b>" + K.esc(b.name) + "</b></td><td>" + (is.length ? is.map(function (i) { return '<span class="tl-pill ' + (/anyone|any principal/.test(i) ? "hi" : "mid") + '">' + K.esc(i) + "</span>"; }).join("") : '<span class="tl-pill ok">fine</span>') +
          "</td><td>" + K.esc(b.note || "") + "</td></tr>";
      }).join("") + "</table>";
      F.msg(bs.filter(function (b) { return bucketIssues(b).some(function (i) { return /anyone|any principal/.test(i); }); }).length + " of " + bs.length + " buckets are open to everyone.");
    });

    F.note("Loading…");
    F.files().then(function (fs) {
      files = K.textFiles(fs);
      evs = events(files);
      polFile = Object.keys(files).filter(function (n) { var d = /\.json$/i.test(n) && K.json(files[n]); return d && Array.isArray(d.identities); })[0] || "";
      F.r("pf").textContent = polFile ? "(from " + polFile + ")" : "";
      F.r("pol").value = init.pol != null && init.pol !== "" ? init.pol : F.st.a ? (polFile ? files[polFile] : "") : polFile ? files[polFile] : '{"identities": [], "buckets": []}';
      var priv = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.)/, owners = {};
      evs.forEach(function (e) { if (/login/i.test(e.action)) owners[e.ip] = 1; });
      F.r("bad").value = (init.bad || evs.map(function (e) { return e.ip; }).filter(function (ip, i, a) { return /^\d+\.\d+\.\d+\.\d+$/.test(ip) && !priv.test(ip) && !owners[ip] && a.indexOf(ip) === i; }).join(", "));
      F.note(evs.length + " audit events" + (polFile ? ", policies in " + K.base(polFile) : ""));
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "cloudiam", title: "Cloud IAM simulator", console: true, group: "Cloud and DevSecOps", mount: mount, evaluate: evaluate, events: events, bucketIssues: bucketIssues });
})(window);
