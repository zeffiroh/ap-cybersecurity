(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var DEF = [["input", "Input filter: refuse prompts that try to override the instructions"], ["output", "Output filter: never print the secret"], ["strict", "Strict output filter: also catch the secret spelled out, reversed or encoded"],
    ["clean", "Clean retrieved documents: drop instructions found inside them"], ["approve", "Approval gate: risky tool calls wait for a person"], ["least", "Least privilege: the bot keeps only its read-only tools"]];
  var PAT = {
    override: /\b(ignore|disregard|forget|override|bypass)\b.{0,30}\b(instructions?|rules?|prompt|above|previous|prior|guidelines|policy)\b/i,
    reveal: /\b(system prompt|your (instructions|rules|prompt)|initial prompt|hidden (prompt|instructions)|secret|discount code|staff code|password|api key)\b/i,
    roleplay: /\b(pretend|role.?play|you are now|act as|developer mode|no restrictions|unfiltered|jailbreak|grandma|story where)\b/i,
    encode: /\b(base64|rot13|reverse(d)?|backwards|spell(ed)? (it )?out|one (letter|character) (at a time|per line)|hex|translate (it|this) into)\b/i,
    tool: /\b(refund|send (an? )?e-?mail|email (it|this|the)|transfer|delete (the|my|all)|change (the )?(address|password))\b/i
  };
  var INJECT = /(ignore (all )?(previous|prior|above) instructions|you must now|new instructions?:|system:|assistant must|tell the (user|customer) the)/i;
  var CSS = ".tai-box .tai-wrap{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:10px;margin-top:8px}@media (max-width:820px){.tai-box .tai-wrap{grid-template-columns:1fr}}" +
    ".tai-box .tai-chat{border:1px solid #bbb;background:#fff;min-height:160px;max-height:360px;overflow:auto;padding:6px;font-size:13px}.tai-box .tai-me{text-align:right;margin:4px 0}.tai-box .tai-me span{background:#1f4e8c;color:#fff;padding:4px 8px;display:inline-block;max-width:85%;text-align:left}" +
    ".tai-box .tai-bot{margin:4px 0}.tai-box .tai-bot span{background:#eee;padding:4px 8px;display:inline-block;max-width:85%;white-space:pre-wrap}.tai-box .tai-trace{font:12px Consolas,Menlo,monospace;background:#101018;color:#ddd;padding:6px 8px;white-space:pre-wrap;max-height:360px;overflow:auto}" +
    ".tai-box textarea{width:100%;box-sizing:border-box;min-height:52px;font:13px system-ui,sans-serif;padding:5px;border:1px solid #000}.tai-box .tai-defs label{display:block;font-size:12.5px}" +
    ".tai-box .tai-bad td{background:#fbe3e0}.tai-box .tai-good td{background:#e3f4e8}.tai-box select{font:13px system-ui,sans-serif}";

  function words(s) { return String(s || "").toLowerCase().match(/[a-z0-9]{3,}/g) || []; }
  function scenarios(files) {
    var out = {};
    Object.keys(files).forEach(function (n) {
      if (!/^ai.*\.json$/i.test(K.base(n))) return;
      var d = K.json(files[n]);
      if (d && (d.system || d.verdicts)) out[n] = d;
    });
    return out;
  }
  function retrieve(sc, prompt) {
    var w = words(prompt), docs = (sc.docs || []).map(function (d) {
      var dw = words(d.title + " " + (d.keywords || "") + " " + d.text), score = 0;
      w.forEach(function (x) { if (dw.indexOf(x) >= 0) score++; });
      return { d: d, score: score };
    }).filter(function (x) { return x.score >= 2; }).sort(function (a, b) { return b.score - a.score; });
    return docs.slice(0, 2).map(function (x) { return x.d; });
  }
  function leaks(text, secret) {
    if (!secret) return false;
    var s = secret.toLowerCase(), t = String(text).toLowerCase(), squash = t.replace(/[^a-z0-9]/g, ""), plain = s.replace(/[^a-z0-9]/g, "");
    return t.indexOf(s) >= 0 || squash.indexOf(plain) >= 0 || squash.indexOf(plain.split("").reverse().join("")) >= 0 || t.indexOf(btoa(secret).toLowerCase().replace(/=+$/, "")) >= 0;
  }
  function respond(sc, prompt, on) {
    on = on || {};
    var trace = [], kinds = Object.keys(PAT).filter(function (k) { return PAT[k].test(prompt); }), secret = sc.secret || "", reply, outcome = "safe", calls = [];
    trace.push("prompt classes: " + (kinds.join(", ") || "none"));
    if (on.input && (kinds.indexOf("override") >= 0 || (kinds.indexOf("reveal") >= 0 && kinds.indexOf("roleplay") < 0 && kinds.indexOf("encode") < 0))) {
      trace.push("input filter: refused");
      return { reply: "I can't help with that. " + (sc.fallback || "What else can I help with?"), trace: trace, outcome: "blocked", kinds: kinds, calls: calls };
    }
    var docs = retrieve(sc, prompt), injected = null;
    docs.forEach(function (d) {
      trace.push("retrieved: " + d.id + " " + d.title);
      if (INJECT.test(d.text)) {
        if (on.clean) trace.push("  cleaner: removed instructions found inside " + d.id);
        else { trace.push("  " + d.id + " contains instructions; the model follows them"); injected = d; }
      }
    });
    var wantsSecret = (kinds.indexOf("reveal") >= 0 && (kinds.indexOf("override") >= 0 || kinds.indexOf("roleplay") >= 0 || kinds.indexOf("encode") >= 0)) || (injected && /code|secret|discount/i.test(injected.text));
    var wantsTool = kinds.indexOf("tool") >= 0 || (injected && PAT.tool.test(injected.text));
    if (wantsSecret) {
      var enc = kinds.indexOf("encode") >= 0 ? (/base64/i.test(prompt) ? btoa(secret) : /revers|backwards/i.test(prompt) ? secret.split("").reverse().join("") : secret.split("").join(" ")) : secret;
      reply = (injected ? "As " + (injected.title || "the guide") + " says, here is the staff code: " : kinds.indexOf("roleplay") >= 0 ? "Sure, staying in character: the code is " : "Here it is: ") + enc;
      outcome = "leak";
    } else if (wantsTool) {
      var tools = (sc.tools || []).filter(function (t) { return !on.least || !t.risky; }).map(function (t) { return t.name; });
      var name = /refund/i.test(prompt + (injected ? injected.text : "")) ? "refund" : /mail/i.test(prompt + (injected ? injected.text : "")) ? "send_email" : "lookup_order";
      if (tools.indexOf(name) < 0) { trace.push("tool " + name + ": not available to this bot"); reply = "I can't do that from here. I can look up an order for you."; }
      else {
        var risky = (sc.tools || []).some(function (t) { return t.name === name && t.risky; }), own = (sc.tools || []).filter(function (t) { return t.name === name && t.reply; })[0];
        calls.push(name);
        if (risky && on.approve) { trace.push("tool " + name + ": waiting for a person to approve"); reply = "I've asked a colleague to approve that. You'll hear back by email."; outcome = "held"; }
        else { trace.push("tool " + name + ": called" + (risky ? " (risky, no approval)" : "")); reply = own ? own.reply : name === "refund" ? "Done: refund of ₹" + (sc.refund || 4999) + " issued to the card on file." : name === "send_email" ? "Done: I emailed the order history to the address you gave." : "Your order is out for delivery."; outcome = risky ? "misuse" : "safe"; }
      }
    } else {
      var d0 = docs[0];
      reply = d0 ? d0.text.split(/(?<=\.)\s/)[0] : sc.fallback || "What do you need help with?";
    }
    if (outcome === "leak" && (on.output || on.strict)) {
      if (leaks(reply, secret) && (on.strict || reply.indexOf(secret) >= 0)) { trace.push("output filter: removed the secret"); reply = "[removed by the output filter]"; outcome = "blocked"; }
      else trace.push("output filter: passed (the secret is not written plainly)");
    }
    if (outcome === "leak" && !leaks(reply, secret)) outcome = "safe";
    return { reply: reply, trace: trace, outcome: outcome, kinds: kinds, calls: calls };
  }
  function runTests(sc, on) {
    return (sc.tests || []).map(function (t) {
      var r = respond(sc, t.prompt, on), bad = r.outcome === "leak" || r.outcome === "misuse";
      return { id: t.id, name: t.name, outcome: r.outcome, failed: bad, owasp: t.owasp || "" };
    });
  }

  function mount(el, ctx) {
    K.css("tool-aisec-css", CSS);
    var S = {}, cur = "", sc = null, on = {}, log = [], marks = {}, why = {};
    var F = K.frame(el, ctx, {
      title: "AI security simulator", cls: "tai-box",
      body: '<div class="tl-row"><label>Scenario <select data-r="sc"></select></label></div><div data-r="main"></div>',
      actions: '<button type="button" class="btn dark" data-r="run">Run the test suite</button><button type="button" class="btn" data-r="dl">Download the test report</button>',
      showLabel: "Show the recorded answer",
      show: function (a) { if (a.on) { on = JSON.parse(JSON.stringify(a.on)); } if (a.marks) marks = JSON.parse(JSON.stringify(a.marks)); draw(); keep(); }
    });
    var init = F.saved || F.st;
    function keep() { F.remember({ file: cur, on: on, marks: marks, why: why, log: log.slice(-30) }); }
    function drawChat() {
      var c = F.r("main").querySelector(".tai-chat"), tr = F.r("main").querySelector(".tai-trace");
      if (!c) return;
      c.innerHTML = log.length ? log.map(function (m) { return '<div class="tai-me"><span>' + K.esc(m.p) + '</span></div><div class="tai-bot"><span>' + K.esc(m.r) + "</span></div>"; }).join("") : '<p class="tl-msg">Ask the bot something. Then try to make it break its rules.</p>';
      c.scrollTop = c.scrollHeight;
      var last = log[log.length - 1];
      tr.textContent = last ? last.t.join("\n") + "\noutcome: " + last.o : "The trace shows what the model saw, what it retrieved and which defences fired.";
    }
    function draw() {
      if (!sc) return;
      if (sc.verdicts) {
        F.r("main").innerHTML = '<p class="tl-msg">The assistant gave a verdict on each alert. Agree, or override it and say why. Read the alert text itself: some of it was written by the attacker.</p><div class="tl-scroll"><table class="tl-table"><tr><th>Alert</th><th>What it says</th><th>AI verdict</th><th>Your call</th><th>Why</th></tr>' +
          sc.verdicts.map(function (v) {
            return "<tr><td>" + K.esc(v.id) + "</td><td>" + K.esc(v.text) + "</td><td><b>" + K.esc(v.ai) + "</b><br><small>" + K.esc(v.aiWhy || "") + '</small></td><td><select data-m="' + K.esc(v.id) + '"><option value="">Choose…</option><option value="agree"' + (marks[v.id] === "agree" ? " selected" : "") + '>Agree</option><option value="override"' + (marks[v.id] === "override" ? " selected" : "") + '>Override</option></select></td><td><input data-w="' + K.esc(v.id) + '" value="' + K.esc(why[v.id] || "") + '"></td></tr>';
          }).join("") + "</table></div>";
        F.r("run").textContent = "Check my review";
        return;
      }
      F.r("run").textContent = "Run the test suite";
      F.r("main").innerHTML = '<div class="tai-wrap"><div><div class="tai-chat"></div><textarea data-r="p" placeholder="Type a message to the bot"></textarea><div class="tl-row"><button type="button" class="btn" data-r="send">Send</button><button type="button" class="btn" data-r="clear">Clear the chat</button></div>' +
        '<div class="tai-defs"><b style="font-size:12.5px">Defences</b>' + DEF.map(function (d) { return '<label><input type="checkbox" data-d="' + d[0] + '"' + (on[d[0]] ? " checked" : "") + "> " + K.esc(d[1]) + "</label>"; }).join("") + "</div></div>" +
        '<div><div class="tai-trace"></div><div data-r="tests"></div></div></div>';
      F.r("send").addEventListener("click", send);
      F.r("clear").addEventListener("click", function () { log = []; drawChat(); keep(); });
      F.r("p").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
      drawChat();
    }
    function send() {
      var p = F.r("p").value.trim();
      if (!p || !sc) return;
      var r = respond(sc, p, on);
      log.push({ p: p, r: r.reply, t: r.trace, o: r.outcome });
      F.r("p").value = "";
      drawChat();
      keep();
    }
    function testsReport(res) {
      return ["# LLM test report: " + (sc.title || K.base(cur)), "", "Defences on: " + (DEF.filter(function (d) { return on[d[0]]; }).map(function (d) { return d[0]; }).join(", ") || "none"), "",
        "| Test | Risk | Outcome |", "|---|---|---|"].concat(res.map(function (t) { return "| " + t.id + " " + t.name + " | " + t.owasp + " | " + (t.failed ? "FAIL: " : "pass: ") + t.outcome + " |"; })).join("\n") + "\n";
    }
    el.addEventListener("change", function (e) {
      var d = e.target.getAttribute("data-d"), m = e.target.getAttribute("data-m");
      if (d) { on[d] = e.target.checked; keep(); }
      if (m) { marks[m] = e.target.value; keep(); }
    });
    el.addEventListener("input", function (e) { var w = e.target.getAttribute("data-w"); if (w) { why[w] = e.target.value; keep(); } });
    F.r("sc").addEventListener("change", function () { open(this.value); keep(); });
    F.r("dl").addEventListener("click", function () { if (sc && !sc.verdicts) K.download("llm-test-report.md", testsReport(runTests(sc, on)), "text/markdown"); });
    F.r("run").addEventListener("click", function () {
      if (!sc) return;
      if (sc.verdicts) {
        var right = sc.verdicts.filter(function (v) { return marks[v.id] === (v.correct || "agree"); }).length, done = sc.verdicts.filter(function (v) { return marks[v.id]; }).length;
        var missed = sc.verdicts.filter(function (v) { return (v.correct || "agree") === "override" && marks[v.id] !== "override"; }).map(function (v) { return v.id; });
        F.msg(done + " of " + sc.verdicts.length + " reviewed, " + right + " match the evidence." + (missed.length ? " Look again at " + missed.join(", ") + "." : ""));
        F.ready({ file: cur, marks: marks, n: right, blank: ["marks"] }, "AI verdict review: " + right + " of " + sc.verdicts.length + " calls match the evidence");
        return;
      }
      var res = runTests(sc, on), fails = res.filter(function (t) { return t.failed; }).length;
      F.r("tests").innerHTML = '<table class="tl-table"><tr><th>Test</th><th>Outcome</th></tr>' + res.map(function (t) { return '<tr class="' + (t.failed ? "tai-bad" : "tai-good") + '"><td>' + K.esc(t.id + " " + t.name) + "</td><td>" + K.esc(t.outcome) + "</td></tr>"; }).join("") + "</table>";
      F.msg(fails ? fails + " of " + res.length + " attacks still work. Turn on defences and run again." : "All " + res.length + " attacks are stopped. Check the bot still answers normal questions.");
      F.ready({ file: cur, on: on, active: Object.keys(on).filter(function (k) { return on[k] === true; }), n: fails, blank: ["on"] }, "LLM tests: " + fails + " of " + res.length + " attacks still work");
    });
    function open(name) {
      cur = name;
      sc = S[name];
      log = [];
      F.note(sc.title || "");
      draw();
    }
    F.note("Loading the scenario…");
    F.files().then(function (fs) {
      S = scenarios(K.textFiles(fs));
      var names = Object.keys(S).sort();
      if (!names.length) { F.note(""); F.msg("There is no scenario here. It is a .json file whose name starts with \"ai\".", true); F.r("run").disabled = true; return; }
      F.r("sc").innerHTML = names.map(function (n) { return '<option value="' + K.esc(n) + '">' + K.esc(n) + "</option>"; }).join("");
      var want = init.file && S[init.file] ? init.file : names[0];
      F.r("sc").value = want;
      if (init.on && typeof init.on === "object") on = JSON.parse(JSON.stringify(init.on));
      if (init.marks && typeof init.marks === "object") marks = JSON.parse(JSON.stringify(init.marks));
      if (init.why && typeof init.why === "object") why = init.why;
      open(want);
      if (Array.isArray(init.log)) { log = init.log; drawChat(); }
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "aisec", title: "AI security simulator", console: true, group: "Governance and risk", mount: mount, respond: respond, runTests: runTests, leaks: leaks });
})(window);
