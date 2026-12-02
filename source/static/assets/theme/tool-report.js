(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var T = {
    triage: { title: "Triage note", sections: [
      ["What fired", "The alert ID, rule name, host or account, and the time with time zone.", [[/\b[A-Z]{1,5}-\d+\b|alert/i, "give the alert ID"], [/\d{1,2}:\d\d/, "give the time"], [/(utc|ist|\+05:30|gmt|z\b)/i, "say which time zone"]]],
      ["What I checked", "Each log, file or tool you looked at, and the exact search or command, so someone else can repeat it.", [[/\.log|\.json|\.csv|search|grep|\|/i, "name the log or give the search"]]],
      ["What I found", "Facts only, each with a time and where you saw it. Say \"I saw\", not \"probably\".", [[/\d{1,2}:\d\d/, "put times on the facts"]]],
      ["What I don't know yet", "The gaps: logs you couldn't see, questions still open. \"Nothing\" is rarely true.", [[/\S/, "list at least one gap"]]],
      ["Disposition and why", "One of: true positive (escalate), true positive (handled), benign, false positive, or needs more information. Then one sentence of reasons.", [[/escalat|handled|benign|false positive|more information|cannot determine/i, "choose a disposition"]]],
      ["Next step and owner", "What happens next, who does it, and by when.", [[/by \d|\d{1,2}:\d\d|today|tomorrow|owner|@/i, "give an owner or a time"]]]] },
    escalation: { title: "Escalation", sections: [
      ["The ask", "First line: what you need, from whom, by when. For example: \"Please approve isolating LAP-0412 by 03:30 IST.\"", [[/please|need|approve|decide|call/i, "say what you need"], [/by \d|\d{1,2}:\d\d|now|asap/i, "say by when"]]],
      ["Severity and why", "Your severity (low, medium, high, critical) and the one fact that decided it.", [[/low|medium|high|critical/i, "give a severity"]]],
      ["What we know", "Facts with times and sources, newest last.", [[/\d{1,2}:\d\d/, "give times"], [/\n.*\n/, "list more than one fact"]]],
      ["What we don't know", "The open questions that could change the decision.", [[/\S/, "list at least one"]]],
      ["Impact so far", "Which people, systems and data are affected, and whether it's still happening.", [[/host|server|laptop|account|user|data/i, "name what is affected"]]],
      ["What I've done", "Actions taken already, with times. Say if you changed anything on a system.", []],
      ["Evidence", "Where the evidence is saved, with file names or hashes, so nothing is lost.", [[/\.\w{2,4}\b|sha256|hash|saved|ticket/i, "say where the evidence is"]]]] },
    handover: { title: "Shift handover", sections: [
      ["Still open", "Every open alert or incident: ID, one-line status, what's next and who's waiting on what.", [[/\b[A-Z]{1,5}-\d+\b/, "list open items by ID"]]],
      ["Closed this shift", "What you closed and the disposition, in one line each.", []],
      ["Watch for", "Things that might happen on the next shift: a host to watch, a user to call back, a rule that's noisy.", [[/\S/, "give at least one thing to watch"]]],
      ["Calls and messages", "Who you called or messaged, when, and whether they answered.", [[/\d{1,2}:\d\d/, "give times"]]],
      ["Tools and access", "Anything broken, any temporary block or exception you made and when it must be removed.", []]] },
    incident: { title: "Incident report", sections: [
      ["Summary", "Three or four sentences a manager can read: what happened, when, how bad, and whether it's over.", [[/\d{1,2}:\d\d|\d{4}-\d\d-\d\d/, "give a date or time"]]],
      ["Timeline", "Key events in order, with times and time zone. Use your merged timeline.", [[/(utc|ist|\+05:30|gmt|z\b)/i, "say which time zone"], [/\n.*\n/, "list several events"]]],
      ["Scope", "Which hosts, accounts and data were affected, and which were checked and found clean.", [[/host|server|pc|laptop|account/i, "name the systems or accounts"]]],
      ["Impact", "What the business lost or risked: data, money, downtime, people affected.", []],
      ["Root cause", "How the attacker got in and why it worked.", []],
      ["Containment, eradication and recovery", "What you did, in order, and what is still open.", [[/isolat|contain|block|disabl/i, "say how it was contained"]]],
      ["Who was told, and when", "Leadership, legal, CERT-In (6 hours), customers, the Data Protection Board when DPDP duties apply.", [[/cert-in/i, "say whether CERT-In was told"]]],
      ["Indicators", "IPs, domains, hashes and file names, defanged, for others to block.", []],
      ["Lessons learned", "What to change so this doesn't happen again, each with an owner and a date.", [[/owner|by \d|due/i, "give owners and dates"]]]] },
    findings: { title: "Penetration test findings", sections: [
      ["Rules of engagement", "Copy the agreed scope, test window and contacts here. No signed authorisation, no test.", [[/scope/i, "state the scope"], [/out of scope/i, "list what's out of scope"], [/authori[sz]/i, "refer to the written authorisation"]]],
      ["Executive summary", "The overall risk in plain words and the three things to fix first.", []],
      ["Findings", "One block per finding: title, severity with CVSS vector, what's affected, evidence, impact, how to fix, retest result.", [[/cvss:3\.1\/av:/i, "give a CVSS 3.1 vector for each finding"], [/fix|remediat/i, "say how to fix it"], [/evidence|request|response|screenshot/i, "include evidence"]]],
      ["What went well", "Controls that stopped you. Defenders need to hear this too.", []],
      ["Retest", "What was checked after the fixes, and the result.", []]] },
    roe: { title: "Rules of engagement", sections: [
      ["Parties and authorisation", "Who is testing, who owns the systems, and who signed the written permission.", [[/sign/i, "name who signs"], [/authori[sz]/i, "mention written authorisation"]]],
      ["In scope", "Exact hosts, IP ranges, URLs and accounts you may test.", [[/\d+\.\d+\.\d+\.\d+|https?:\/\/|\.[a-z]{2,}/i, "list exact targets"]]],
      ["Out of scope", "Everything you must not touch, including third-party services.", [[/\S/, "list at least one thing"]]],
      ["Test window", "Dates and times, with time zone.", [[/\d/, "give dates and times"]]],
      ["Allowed and forbidden techniques", "For example: no denial of service, no social engineering of staff, no data deletion.", [[/denial|dos|social/i, "say whether DoS or social engineering are allowed"]]],
      ["Stop conditions and contacts", "When you stop at once (for example, real attacker activity, production outage) and who you call, day and night.", [[/stop/i, "say when testing stops"], [/\+?\d[\d\s-]{6,}|@/, "give a phone number or email"]]],
      ["Data handling", "How evidence and any personal data found are stored, shared and destroyed.", [[/destroy|delet|retain|encrypt/i, "say how data is kept and destroyed"]]]] },
    policy: { title: "Security policy", sections: [
      ["Purpose", "Why this policy exists, in one paragraph.", []],
      ["Scope", "Who and what it covers.", []],
      ["Roles", "Who owns it, who follows it, who approves exceptions.", [[/owner/i, "name the owner"]]],
      ["Policy statements", "Short, testable rules: \"must\" and \"must not\".", [[/\bmust\b/i, "use must or must not"]]],
      ["Exceptions", "How to ask for one, who approves, and when it expires.", []],
      ["Enforcement", "What happens if it isn't followed.", []],
      ["Review", "Version, last reviewed date, next review date.", [[/version|v\d/i, "give a version"], [/\d{4}/, "give review dates"]]]] },
    vendor: { title: "Vendor security review", sections: [
      ["Vendor and service", "Who they are and what they will do for you.", []],
      ["Data they will handle", "What data, how much, and whether any is personal data.", [[/personal|no personal/i, "say whether personal data is involved"]]],
      ["Evidence of security", "Certificates or reports (ISO 27001 certificate, SOC 2 Type II report), with dates and scope.", [[/iso|soc|report|certif/i, "list evidence"]]],
      ["Access and encryption", "Who at the vendor can see the data, MFA, encryption in transit and at rest.", []],
      ["Incident notice", "How fast they must tell you about a breach, written into the contract.", [[/\d+\s*(hours?|days?)/i, "give a notice time"]]],
      ["Sub-processors and location", "Who else touches the data and in which countries.", []],
      ["Exit plan", "How you get the data back and have it deleted when the contract ends.", []],
      ["Risk rating and decision", "Low, medium or high, conditions, and who approved.", [[/low|medium|high/i, "give a rating"]]]] },
    campaign: { title: "Phishing awareness campaign plan", sections: [
      ["Objective", "What behaviour you want to improve, for example reporting suspicious mail.", []],
      ["Approval", "Written approval from leadership, HR and legal before anything is sent.", [[/approv/i, "record approval"]]],
      ["Audience", "Who receives it and who is left out (for example, staff on leave).", []],
      ["Scenario", "The made-up email, why it's realistic, and the clues people should spot.", []],
      ["Teachable moment", "What someone sees after clicking: short, kind and useful. Never shaming.", [[/learn|tip|teach|what to look/i, "say what they learn"]]],
      ["Measures", "Report rate and time to first report matter more than click rate. Results are shared as totals, not names.", [[/report/i, "measure reporting"]]],
      ["Data handling", "Who sees individual results, and when they are deleted.", [[/delet|retain/i, "say when results are deleted"]]]] }
  };
  var CSS = ".tw-box .tw-sec{border:1px solid #ccc;background:#fff;margin-top:8px}.tw-box .tw-sec h5{margin:0;padding:5px 8px;background:#f0f0f0;font-size:13px;display:flex;justify-content:space-between}" +
    ".tw-box .tw-sec p{margin:4px 8px;font-size:12px;color:#555}.tw-box .tw-sec textarea{display:block;width:calc(100% - 16px);margin:4px 8px 8px;min-height:70px}.tw-box .tw-miss{font-size:11.5px;color:#a11;margin:0 8px 6px}" +
    ".tw-box .tw-ok{color:#256b3d}";

  function sections(tpl, text) {
    var t = T[tpl], parts = {}, cur = null;
    String(text || "").replace(/\r/g, "").split("\n").forEach(function (l) {
      var m = /^##\s+(.+?)\s*$/.exec(l);
      if (m) { cur = m[1]; parts[cur] = []; } else if (cur) parts[cur].push(l);
    });
    return t.sections.map(function (s) { return { name: s[0], body: (parts[s[0]] || []).join("\n").trim() }; });
  }
  function assess(tpl, bodies) {
    return T[tpl].sections.map(function (s, i) {
      var b = bodies[i] || "", miss = [];
      if (b.replace(/\s/g, "").length < 20) miss.push("write more than a few words");
      else s[2].forEach(function (c) { if (!c[0].test(b)) miss.push(c[1]); });
      return { name: s[0], ok: !miss.length, miss: miss };
    });
  }
  function markdown(tpl, title, bodies) {
    return "# " + (title || T[tpl].title) + "\n\n" + T[tpl].sections.map(function (s, i) { return "## " + s[0] + "\n\n" + (bodies[i] || "").trim() + "\n"; }).join("\n");
  }
  function html(md) {
    var out = K.esc(md).split("\n").map(function (l) {
      if (/^# /.test(l)) return "<h1>" + l.slice(2) + "</h1>";
      if (/^## /.test(l)) return "<h2>" + l.slice(3) + "</h2>";
      if (/^\s*[-*] /.test(l)) return "<li>" + l.replace(/^\s*[-*] /, "") + "</li>";
      return l.trim() ? "<p>" + l + "</p>" : "";
    }).join("\n");
    return "<!DOCTYPE html><meta charset=\"utf-8\"><title>Report</title><style>body{font:15px/1.5 Georgia,serif;max-width:760px;margin:30px auto;padding:0 20px}h1{font-size:24px}h2{font-size:18px;border-bottom:1px solid #ccc}</style>" + out;
  }

  function mount(el, ctx) {
    K.css("tool-report-css", CSS);
    var tpl = "incident", bodies = [];
    var F = K.frame(el, ctx, {
      title: "Report builder", cls: "tw-box",
      body: '<div class="tl-row"><label>Template <select data-r="tpl">' + Object.keys(T).map(function (k) { return '<option value="' + k + '">' + K.esc(T[k].title) + "</option>"; }).join("") +
        '</select></label><label class="tl-grow">Title <input data-r="title"></label></div><div data-r="secs"></div>',
      actions: '<button type="button" class="btn dark" data-r="check">Check the report</button><button type="button" class="btn" data-r="md">Download Markdown</button><button type="button" class="btn" data-r="print">Open printable copy</button>',
      showLabel: "Show the model answer",
      show: function (a) {
        if (!a.text) return;
        var w = global.open("", "_blank");
        if (w) { w.document.write(html(a.text)); w.document.close(); }
      }
    });
    var init = F.saved || F.st;
    if (init.tpl && T[init.tpl]) tpl = init.tpl;
    F.r("tpl").value = tpl;
    function load(text) { bodies = sections(tpl, text).map(function (s) { return s.body; }); }
    load(init.text || "");
    F.r("title").value = init.title || "";
    function keep() { F.remember({ tpl: tpl, title: F.r("title").value, text: markdown(tpl, F.r("title").value, bodies) }); }
    function draw() {
      F.r("secs").innerHTML = T[tpl].sections.map(function (s, i) {
        return '<div class="tw-sec"><h5><span>' + K.esc(s[0]) + '</span><small data-st="' + i + '"></small></h5><p>' + K.esc(s[1]) + '</p><textarea class="tl-area" data-i="' + i + '"></textarea><div class="tw-miss" data-m="' + i + '"></div></div>';
      }).join("");
      F.r("secs").querySelectorAll("textarea").forEach(function (t) { t.value = bodies[+t.getAttribute("data-i")] || ""; });
    }
    function check(show) {
      var a = assess(tpl, bodies), done = a.filter(function (x) { return x.ok; }).length;
      a.forEach(function (x, i) {
        var s = el.querySelector('[data-st="' + i + '"]'), m = el.querySelector('[data-m="' + i + '"]');
        if (s) { s.textContent = x.ok ? "✓ done" : ""; s.className = x.ok ? "tw-ok" : ""; }
        if (m) m.textContent = show && !x.ok ? "Still to do: " + x.miss.join("; ") + "." : "";
      });
      return { done: done, of: a.length, ok: a.filter(function (x) { return x.ok; }).map(function (x) { return x.name; }) };
    }
    F.r("secs").addEventListener("input", function (e) { var i = e.target.getAttribute("data-i"); if (i == null) return; bodies[+i] = e.target.value; keep(); check(false); });
    F.r("title").addEventListener("input", keep);
    F.r("tpl").addEventListener("change", function () { tpl = this.value; bodies = []; draw(); keep(); F.note(T[tpl].sections.length + " sections"); });
    F.r("check").addEventListener("click", function () {
      var c = check(true);
      F.msg(c.done + " of " + c.of + " sections are complete." + (c.done === c.of ? " Ready to share." : ""));
      var md = markdown(tpl, F.r("title").value, bodies);
      F.ready({ tpl: tpl, title: F.r("title").value, text: md, n: c.done, ok: c.ok, terms: (md.toLowerCase().match(/[a-z0-9][a-z0-9._@:\/\\[\]-]*[a-z0-9\]]/g) || []).filter(function (t, i, a) { return a.indexOf(t) === i; }), blank: ["text"] }, T[tpl].title + ": " + (F.r("title").value || "untitled") + ", " + c.done + " of " + c.of + " sections complete");
    });
    F.r("md").addEventListener("click", function () { K.download((tpl + "-report").replace(/[^a-z-]/g, "") + ".md", markdown(tpl, F.r("title").value, bodies), "text/markdown"); });
    F.r("print").addEventListener("click", function () {
      var w = global.open("", "_blank");
      if (!w) { F.msg("Your browser blocked the new window.", true); return; }
      w.document.write(html(markdown(tpl, F.r("title").value, bodies)));
      w.document.close();
    });
    draw();
    check(false);
    F.note(T[tpl].sections.length + " sections");
  }

  global.AayatTools.register({ id: "report", title: "Report builder", console: true, group: "Incident responder", mount: mount, templates: T, sections: sections, assess: assess, markdown: markdown });
})(window);
