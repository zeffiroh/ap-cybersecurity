(function (global) {
  "use strict";
  var me = document.currentScript && document.currentScript.src;
  var ROOT = me ? me.replace(/assets\/theme\/playground\.js.*$/, "") : "";
  var q = new URLSearchParams(location.search);
  var T = global.AayatTools, K = T && T.kit;
  var tours = [], cur = null, state = null, hl = null, bubble = null;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function doneOf(id) { try { return JSON.parse(store("pg-done-" + id) || "{}") || {}; } catch (e) { return {}; } }
  function get(o, path) { return String(path).split(".").reduce(function (a, k) { return a == null ? undefined : a[k]; }, o); }
  function test(want, got) {
    if (Array.isArray(want)) return want.some(function (w) { return test(w, got); });
    if (typeof want === "number" || typeof want === "boolean") return got === want || (typeof want === "number" && +got === want);
    var w = String(want), g = got == null ? "" : typeof got === "object" ? JSON.stringify(got) : String(got);
    if (w.charAt(0) === "~") { try { return new RegExp(w.slice(1), "i").test(g); } catch (e) { return false; } }
    return g.toLowerCase().indexOf(w.toLowerCase()) >= 0;
  }
  function matches(c, ev) {
    if (c.any) return c.any.some(function (x) { return matches(x, ev); });
    if (c.event && c.event !== ev.type) return false;
    if (c.dom && document.querySelectorAll(c.dom).length < (c.min || 1)) return false;
    return Object.keys(c).every(function (k) { return k === "event" || k === "dom" || k === "min" || test(c[k], get(ev, k)); });
  }

  function caseFiles(cid) {
    var base = ROOT + "assets/linux/cases/" + cid + "/";
    return fetch(base + "manifest.json").then(function (r) { return r.json(); }).then(function (m) {
      var out = {};
      return Promise.all((m.files || []).filter(function (f) { return f.indexOf("case/") === 0; }).map(function (f) {
        return fetch(base + f).then(function (r) { return r.ok ? r.text() : null; }).then(function (t) { if (t != null && t.indexOf("\u0000") < 0) out[f.slice(5)] = t; });
      })).then(function () { return out; });
    });
  }

  function gallery(box) {
    var groups = {};
    tours.forEach(function (t) { (groups[t.group] = groups[t.group] || []).push(t); });
    var more = T ? T.list().filter(function (d) { return d.console && !tours.some(function (t) { return t.id === d.id; }); }) : [];
    box.innerHTML = '<p class="pg-intro">Every program from the Hacker Room on its own, with real sample data. Take the two-minute tour, then try three quick challenges. ' +
      'When you can do them, use the program for real in a <a href="' + ROOT + 'workstation.html">simulation</a> or a <a href="' + ROOT + 'seminars.html">seminar</a>.</p>' +
      Object.keys(groups).map(function (g) {
        return "<h2>" + esc(g) + '</h2><div class="pg-grid">' + groups[g].map(function (t) {
          var d = doneOf(t.id), n = Object.keys(d).filter(function (k) { return /^c\d/.test(k); }).length;
          return '<a class="pg-card" href="?tool=' + encodeURIComponent(t.id) + '"><b>' + esc(t.title) + "</b><span>" + esc(t.blurb) + '</span><small>' +
            (d.tour ? "Tour done · " : "Tour · ") + n + " of " + t.challenges.length + " challenges</small></a>";
        }).join("") + "</div>";
      }).join("") +
      (more.length ? '<h2>More programs</h2><p class="pg-more">' + more.map(function (d) { return esc(d.title); }).join(" · ") + ' are in the <a href="' + ROOT + 'workstation.html">Hacker Room</a>, with the cases that use them.</p>' : "");
  }

  function stage(box, t) {
    cur = t;
    state = doneOf(t.id);
    document.title = t.title + " simulator · Aayat-AP-Prep";
    box.innerHTML = '<div class="pg-top"><a href="playground.html">&larr; All simulators</a><h2>' + esc(t.title) + "</h2><span>" + esc(t.blurb) + "</span></div>" +
      '<div class="pg-stage"><div class="pg-tool" id="pg-host"><p class="pg-load">Loading the sample data…</p></div><aside class="pg-side">' +
      '<section><h3>Tour</h3><p>Two minutes: what each part of the program is for.</p><button type="button" class="btn dark" id="pg-tour">' + (state.tour ? "Take the tour again" : "Take the tour") + "</button></section>" +
      '<section><h3>Challenges</h3><ol class="pg-ch" id="pg-ch"></ol></section>' +
      '<section class="pg-next"><h3>Use it for real</h3>' +
      (t.sim ? '<a class="btn" href="' + ROOT + "workstation.html?case=" + encodeURIComponent(t.sim) + '">Open the simulation that uses it</a>' : "") +
      (t.seminar ? '<a class="btn" href="' + ROOT + "seminars.html?id=" + t.seminar + '">The seminar that teaches it</a>' : "") +
      '<a class="btn" href="' + ROOT + 'workstation.html?trial=1">Try the Hacker Room</a></section></aside></div>';
    challenges();
    document.getElementById("pg-tour").addEventListener("click", function () { tour(0); });
    var host = document.getElementById("pg-host"), d = T && T.get(t.id);
    if (!d) { host.innerHTML = '<p class="pg-load">This program didn\'t load. Reload the page.</p>'; return; }
    caseFiles(t.case).then(function (fs) {
      host.innerHTML = "";
      host.addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (b && host.contains(b)) check({ type: "tool.click", tool: t.id, label: (b.textContent || b.title || b.getAttribute("aria-label") || "").trim().slice(0, 80) });
      });
      d.mount(host, {
        state: t.state || {}, files: function () { return Promise.resolve(fs); },
        net: function (name) { return fetch(ROOT + "assets/linux/cases/" + t.case + "/net/" + String(name).replace(/^\/+|\.\.+/g, "")).then(function (r) { return r.ok ? r.text() : null; }); },
        emit: function (kind, data, text) { check({ type: "tool." + kind, tool: t.id, data: data || {}, text: text || "" }); },
        remember: function () {}
      });
      if (!state.tour && !q.get("notour")) setTimeout(function () { tour(0); }, 900);
    }).catch(function () { host.innerHTML = '<p class="pg-load">The sample data didn\'t load. Check your connection and reload.</p>'; });
  }
  function save() { store("pg-done-" + cur.id, JSON.stringify(state)); }
  function challenges() {
    var ol = document.getElementById("pg-ch");
    if (!ol) return;
    ol.innerHTML = cur.challenges.map(function (c, i) {
      var ok = state["c" + i];
      return '<li class="' + (ok ? "ok" : "") + '"><span class="pg-tick"></span><div><p>' + esc(c.text) + "</p>" +
        (ok ? "" : '<button type="button" class="pg-hint" data-h="' + i + '">Hint</button><p class="pg-hinttext" hidden>' + esc(c.hint || "") + "</p>") + "</div></li>";
    }).join("") + (cur.challenges.every(function (c, i) { return state["c" + i]; }) ? '<li class="pg-all">All three done. You know your way around ' + esc(cur.title) + ".</li>" : "");
    ol.querySelectorAll("[data-h]").forEach(function (b) { b.addEventListener("click", function () { b.nextElementSibling.hidden = !b.nextElementSibling.hidden; }); });
  }
  function check(ev) {
    if (!cur) return;
    cur.challenges.forEach(function (c, i) {
      if (state["c" + i] || !c.on || !matches(c.on, ev)) return;
      var before = cur.challenges.slice(0, i).every(function (x, j) { return state["c" + j]; });
      if (!before && !c.any) return;
      state["c" + i] = Date.now();
      save();
      challenges();
      flash("Challenge done: " + c.text);
    });
  }
  function flash(text) {
    var f = document.createElement("div");
    f.className = "pg-flash";
    f.textContent = text;
    document.body.appendChild(f);
    setTimeout(function () { f.classList.add("out"); setTimeout(function () { f.remove(); }, 400); }, 2600);
  }

  function clearTour() {
    if (hl) hl.classList.remove("pg-hl");
    hl = null;
    if (bubble) bubble.remove();
    bubble = null;
  }
  function tour(i) {
    clearTour();
    var steps = cur.tour || [], host = document.getElementById("pg-host");
    if (i >= steps.length) { state.tour = Date.now(); save(); document.getElementById("pg-tour").textContent = "Take the tour again"; flash("Tour done. Now try the challenges."); return; }
    var s = steps[i], el = host.querySelector(s.t);
    if (!el || !el.offsetParent) { tour(i + 1); return; }
    hl = el;
    el.classList.add("pg-hl");
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    bubble = document.createElement("div");
    bubble.className = "pg-bubble";
    bubble.setAttribute("role", "dialog");
    bubble.innerHTML = "<small>" + (i + 1) + " of " + steps.length + "</small><p>" + esc(s.text) + '</p><div><button type="button" class="btn" data-b="skip">Skip the tour</button>' +
      (i ? '<button type="button" class="btn" data-b="back">Back</button>' : "") + '<button type="button" class="btn dark" data-b="next">' + (i + 1 === steps.length ? "Finish" : "Next") + "</button></div>";
    document.body.appendChild(bubble);
    function place() {
      if (!bubble) return;
      var r = el.getBoundingClientRect(), bw = Math.min(340, innerWidth - 24), top = r.bottom + 10;
      bubble.style.width = bw + "px";
      if (top + bubble.offsetHeight > innerHeight - 8) top = Math.max(8, r.top - bubble.offsetHeight - 10);
      bubble.style.top = top + "px";
      bubble.style.left = Math.max(12, Math.min(innerWidth - bw - 12, r.left)) + "px";
    }
    setTimeout(place, 350);
    place();
    bubble.addEventListener("click", function (e) {
      var b = e.target.getAttribute("data-b");
      if (b === "next") tour(i + 1);
      else if (b === "back") tour(i - 1);
      else if (b === "skip") { clearTour(); state.tour = state.tour || Date.now(); save(); }
    });
    bubble.querySelector('[data-b="next"]').focus({ preventScroll: true });
  }
  global.addEventListener("resize", function () { if (bubble && hl) { var i = +bubble.querySelector("small").textContent.split(" ")[0] - 1; tour(i); } });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && bubble) clearTour(); });

  function start() {
    var box = document.getElementById("pg");
    if (!box) return;
    if (!T) { box.innerHTML = "<p>The simulators didn't load. Reload the page.</p>"; return; }
    fetch(ROOT + "assets/tours/tours.json").then(function (r) { return r.json(); }).then(function (list) {
      tours = list.filter(function (t) { return T.get(t.id); });
      var want = (q.get("tool") || "").replace(/[^a-z0-9-]/g, ""), t = tours.filter(function (x) { return x.id === want; })[0];
      if (t) stage(box, t); else gallery(box);
    }).catch(function () { box.innerHTML = "<p>The simulators didn't load. Reload the page.</p>"; });
  }
  if (document.readyState === "complete") start();
  else global.addEventListener("load", start);
})(window);
