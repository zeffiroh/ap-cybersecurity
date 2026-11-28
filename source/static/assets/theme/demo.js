(function (global) {
  "use strict";
  var q = new URLSearchParams(location.search);
  var rec = q.get("demo") === "rec";
  var speed = Math.max(0.25, Math.min(4, +q.get("speed") || 1));
  var log = [], t0 = 0, paused = false, skip = false, wake = null;
  var CSS = "#dm-bar{position:fixed;left:0;right:0;bottom:0;z-index:9999;background:rgba(16,16,24,.94);color:#fff;font:18px/1.45 system-ui,sans-serif;padding:12px 18px;display:flex;gap:14px;align-items:center}" +
    "#dm-cap{flex:1;min-height:52px}#dm-cap small{display:block;font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.7;margin-bottom:2px}" +
    "#dm-bar button,#dm-bar select{font:13px system-ui;padding:5px 10px;border:1px solid #fff;background:transparent;color:#fff;cursor:pointer}" +
    ".dm-rec #dm-ctl,.dm-rec #dm-cap span{display:none}#dm-bar.dm-rec{left:auto;right:22px;bottom:22px;padding:7px 14px;border-radius:6px;background:rgba(16,16,24,.82)}" +
    ".dm-rec #dm-cap{min-height:0}.dm-rec #dm-cap small{margin:0;font-size:13px;opacity:.95}body.dm-body.dm-recbody{padding-bottom:0}.dm-on{outline:4px solid #e0a100;outline-offset:4px;transition:outline-color .3s}body.dm-body{padding-bottom:110px}";

  function css() {
    var s = document.createElement("style");
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  function bar() {
    var b = document.createElement("div");
    b.id = "dm-bar";
    if (rec) b.className = "dm-rec";
    b.innerHTML = '<div id="dm-cap"><small>Demo</small><span>Loading the lab…</span></div><div id="dm-ctl"><button type="button" id="dm-pause">Pause</button> <button type="button" id="dm-next">Next</button> ' +
      '<select id="dm-speed" aria-label="Speed"><option value="0.5">0.5×</option><option value="1">1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></div>';
    document.body.appendChild(b);
    document.body.classList.add("dm-body");
    if (rec) document.body.classList.add("dm-recbody");
    document.getElementById("dm-speed").value = String(speed);
    document.getElementById("dm-speed").addEventListener("change", function () { speed = +this.value; });
    document.getElementById("dm-pause").addEventListener("click", function () { paused = !paused; this.textContent = paused ? "Play" : "Pause"; if (!paused && wake) wake(); });
    document.getElementById("dm-next").addEventListener("click", function () { skip = true; if (wake) wake(); });
  }
  function now() { return (Date.now() - t0) / 1000; }
  function sleep(ms) {
    return new Promise(function (ok) {
      var left = ms, last = Date.now();
      function tick() {
        if (skip) { ok(); return; }
        if (!paused) left -= (Date.now() - last) * speed;
        last = Date.now();
        if (left <= 0) { wake = null; ok(); return; }
        wake = tick;
        setTimeout(tick, 100);
      }
      tick();
    });
  }
  function sentences(text) {
    var out = [], cur = "";
    String(text || "").replace(/\s+/g, " ").trim().split(/(?<=[.!?:])\s+/).forEach(function (s) {
      if ((cur + " " + s).trim().split(" ").length > 26 && cur) { out.push(cur.trim()); cur = s; } else cur = (cur + " " + s).trim();
    });
    if (cur) out.push(cur);
    return out;
  }
  function say(label, text) {
    var parts = sentences(text);
    var go = Promise.resolve();
    parts.forEach(function (p) {
      go = go.then(function () {
        var cap = document.getElementById("dm-cap");
        cap.innerHTML = "<small></small><span></span>";
        cap.querySelector("small").textContent = label;
        cap.querySelector("span").textContent = p;
        var start = now(), ms = Math.max(2600, p.split(" ").length / 2.5 * 1000);
        return sleep(ms).then(function () { log.push({ start: start, end: now(), text: p, label: label }); });
      });
    });
    return go;
  }
  var H = null;
  function hands() {
    if (!H) H = global.AayatCursor.init({ speed: function () { return speed; }, paused: function () { return paused; }, skipping: function () { return skip; } });
    return H;
  }
  function focus(el) {
    if (!el) return Promise.resolve();
    document.querySelectorAll(".dm-on").forEach(function (x) { x.classList.remove("dm-on"); });
    el.classList.add("dm-on");
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    return sleep(300).then(function () { return hands().to(el.querySelector("h2, h3, .tl-head, label, [data-run]") || el); }).then(function () { return sleep(200); });
  }
  function moves(g, list) {
    var go = Promise.resolve(), root = g.cells[g.cells.length - 1].parentNode;
    (list || []).forEach(function (m) {
      go = go.then(function () {
        if (skip) return;
        if (m.say) return say(m.title || "", m.say);
        if (m.wait) return sleep(m.wait);
        var scopeEl = m["in"] ? (g.cells.map(function (c) { return c.querySelector(m["in"]); }).filter(Boolean)[0] || document.querySelector(m["in"])) : root;
        var sel = m.click || m.dbl || m.right || m.pick || m.drag || m.scroll || m.point || m.sel || m.type && "input, textarea";
        var end = Date.now() + (m.timeout || 20000);
        return new Promise(function (ok, bad) {
          (function poll() {
            var el = hands().query(scopeEl, { sel: sel, text: m.text, nth: m.nth });
            if (el) { ok(el); return; }
            if (Date.now() > end) { bad(new Error("Couldn't find " + sel + (m.text ? " with \"" + m.text + "\"" : ""))); return; }
            setTimeout(poll, 200);
          })();
        }).then(function (el) {
          if (m.type) return hands().type(el, m.type).then(function () { return hands().enter(el); });
          return hands().act(el, m, scopeEl);
        }).then(function () { return sleep(m.pause || 1200); });
      });
    });
    return go;
  }
  function waitFor(test, ms) {
    return new Promise(function (ok) {
      var end = Date.now() + ms;
      (function poll() { if (skip || test() || Date.now() > end) ok(); else setTimeout(poll, 300); })();
    });
  }
  function runCell(cell) {
    var b = cell.querySelector("[data-run]");
    if (!b) return Promise.resolve();
    return focus(cell).then(function () { return hands().click(b); }).then(function () {
      var out = function () { var o = cell.querySelector(".nb-out, pre[class*=out], [class*=out]"); return o && o.textContent.trim(); };
      return waitFor(function () { var t = out(); return t && !/^(Running|Starting)/.test(t); }, 90000);
    }).then(function () {
      var o = cell.querySelector(".nb-out, pre[class*=out], [class*=out]"), i = +cell.getAttribute("data-i"), c = global.__nbCells && global.__nbCells[i];
      if (o && /Labs|Unlock the seminar/.test(o.textContent) && c && c.e) o.textContent = "Recorded output from the lab Linux:\n\n" + c.e;
      return sleep(2500);
    });
  }
  function runTool(el) {
    return focus(el).then(function () {
      var b = el.querySelector(".tl-acts .btn.dark") || el.querySelector(".tl-acts .btn");
      return b && !b.disabled ? hands().click(b) : null;
    }).then(function () { return sleep(3500); });
  }
  function groups() {
    var cells = Array.prototype.slice.call(document.querySelectorAll("#nb-cells .nb-cell")), out = [], cur = null;
    cells.forEach(function (c) {
      var h = c.querySelector("h2, h3"), m = h && /^(\d+)\.\s/.exec(h.textContent.trim());
      if (m) { cur = { n: +m[1], head: c, cells: [c] }; out.push(cur); } else if (cur) cur.cells.push(c);
    });
    return out;
  }
  function play(m) {
    var S = m.script || {}, steps = groups();
    t0 = Date.now();
    global.__demo.t0 = t0;
    var go = focus(document.querySelector("#nb-cells .nb-cell")).then(function () { return say("Opening", S.intro || m.summary || m.title); });
    steps.forEach(function (g) {
      go = go.then(function () {
        skip = false;
        var title = g.head.querySelector("h2, h3").textContent.trim();
        log.push({ start: now(), end: now(), text: "", chapter: title });
        var st = (S.steps || [])[g.n - 1] || "", before = typeof st === "string" ? st : (st.say || st.before || ""), after = typeof st === "string" ? "" : (st.after || "");
        var lastSeen = g.head;
        var own = typeof st === "object" && st["do"];
        return focus(g.head).then(function () { return say(title, before); }).then(function () {
          var chain = own ? moves(g, st["do"]) : Promise.resolve();
          g.cells.forEach(function (c) {
            chain = chain.then(function () {
              if (skip) return;
              var tools = own ? [] : Array.prototype.slice.call(c.querySelectorAll(".tool-step")), t = Promise.resolve();
              tools.forEach(function (el) { lastSeen = el; t = t.then(function () { return skip ? null : runTool(el); }); });
              if (c.querySelector("[data-run]")) lastSeen = c;
              return t.then(function () { return skip ? null : runCell(c); });
            });
          });
          return chain.then(function () {
            if (!after || skip) return;
            return focus(lastSeen).then(function () { return say(title, after); });
          });
        });
      });
    });
    return go.then(function () { skip = false; log.push({ start: now(), end: now(), text: "", chapter: "Wrap-up" }); return say("Wrap-up", S.outro || ""); }).then(function () {
      document.getElementById("dm-cap").innerHTML = "<small>Demo</small><span>The end.</span>";
      global.__demo = { done: true, log: log, length: now(), t0: t0 };
    });
  }
  function start() {
    css();
    bar();
    global.__demo = { done: false, log: log };
    var id = (q.get("runbook") || "").replace(/[^a-z0-9-]/g, "");
    var root = (document.currentScript && document.currentScript.src || "").replace(/assets\/theme\/demo\.js.*$/, "") || "";
    fetch(root + "assets/linux/cases/" + id + "/manifest.json").then(function (r) { return r.json(); }).then(function (m) {
      global.__nbCells = m.template;
      return waitFor(function () { return document.querySelectorAll("#nb-cells .tool-step[data-on]").length || document.querySelectorAll("#nb-cells .nb-cell").length > 3; }, 30000)
        .then(function () { return sleep(1500); }).then(function () { return play(m); });
    }).catch(function (e) {
      document.getElementById("dm-cap").textContent = "The demo couldn't start: " + e.message;
      global.__demo = { done: true, log: log, error: e.message };
    });
  }
  start();
})(window);
