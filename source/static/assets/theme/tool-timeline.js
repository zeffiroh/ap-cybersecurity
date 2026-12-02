(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var SHOW = 800;
  var CSS = ".tt-box td.tt-raw{font:12px/1.4 ui-monospace,Consolas,monospace;white-space:pre-wrap;word-break:break-all}.tt-box td.tt-t{white-space:nowrap;font:12px ui-monospace,Consolas,monospace}" +
    ".tt-box tr.tt-on td{background:#fff3cd}.tt-box tr.tt-gap td{background:#eef3f8;color:#456;font-size:11.5px;text-align:center}.tt-box .tt-star{cursor:pointer;border:0;background:none;font-size:15px;color:#b7791f}" +
    ".tt-box .tt-src{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;margin-top:6px}.tt-box .tt-src label{display:flex;gap:4px;align-items:center}";

  function events(files) {
    var siem = global.AayatTools.get("siem"), disk = global.AayatTools.get("disk"), out = [], seen = {};
    if (siem && siem.engine) out = siem.engine.index(files).events.filter(function (e) { return e._time != null; }).slice().sort(function (a, b) { return a._time - b._time; }).map(function (e) {
      seen[e.source] = (seen[e.source] || 0) + 1;
      return { t: Math.round(e._time * 1000), src: e.source, raw: String(e._raw || ""), key: e.source + "#" + seen[e.source] + "@" + e._time };
    });
    if (disk && disk.tagged) out = out.concat(disk.tagged(files)).sort(function (a, b) { return a.t - b.t; });
    return out;
  }
  function iso(t) { return new Date(t).toISOString().replace(".000Z", "Z").replace("T", " "); }
  function gap(ms) {
    var m = Math.round(ms / 60000);
    return m < 60 ? m + " min" : m < 1440 ? Math.round(m / 60 * 10) / 10 + " h" : Math.round(m / 1440 * 10) / 10 + " days";
  }

  function mount(el, ctx) {
    K.css("tool-timeline-css", CSS);
    var all = [], star = {}, srcs = {}, onlyStar = false;
    var F = K.frame(el, ctx, {
      title: "Merged timeline", cls: "tt-box",
      body: '<div class="tl-row"><label>From <input data-r="from" placeholder="2026-11-02 09:00" size="16"></label><label>To <input data-r="to" placeholder="2026-11-02 10:00" size="16"></label>' +
        '<label class="tl-grow">Contains <input data-r="q" placeholder="hr-pc07 or 198.51.100.140"></label><button type="button" class="btn" data-r="go">Show</button>' +
        '<label style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" data-r="only"> Key events only</label></div><div class="tt-src" data-r="srcs"></div>',
      actions: '<button type="button" class="btn dark" data-r="done">Save the key events</button><button type="button" class="btn" data-r="dl">Download timeline</button>',
      showLabel: "Show the recorded key events",
      show: function (a) { (a.keys || []).forEach(function (k) { star[k] = 1; }); draw(); },
      after: '<div class="tl-scroll" data-r="list" style="max-height:420px"></div>'
    });
    var init = F.saved || F.st;
    (Array.isArray(init.keys) ? init.keys : []).forEach(function (k) { star[k] = 1; });
    function keep() { F.remember({ keys: Object.keys(star) }); }
    function parseT(s) { s = s.trim(); if (!s) return null; var t = Date.parse(s.replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? "" : "Z")); return isNaN(t) ? NaN : t; }
    function shown() {
      var a = parseT(F.r("from").value), b = parseT(F.r("to").value), q = F.r("q").value.trim().toLowerCase();
      if (isNaN(a) || isNaN(b)) { F.msg("Write times like 2026-11-02 09:00 (UTC).", true); return null; }
      return all.filter(function (e) {
        if (onlyStar && !star[e.key]) return false;
        if (!srcs[e.src]) return false;
        if (a != null && e.t < a) return false;
        if (b != null && e.t > b) return false;
        return !q || (e.raw + " " + e.src).toLowerCase().indexOf(q) >= 0;
      });
    }
    function draw() {
      var rows = shown();
      if (!rows) return;
      var html = [], prev = null;
      rows.slice(0, SHOW).forEach(function (e) {
        if (prev != null && e.t - prev >= 20 * 60000) html.push('<tr class="tt-gap"><td colspan="4">' + gap(e.t - prev) + " with nothing in these logs</td></tr>");
        prev = e.t;
        html.push('<tr class="' + (star[e.key] ? "tt-on" : "") + '"><td><button type="button" class="tt-star" data-k="' + K.esc(e.key) + '" aria-label="Key event">' + (star[e.key] ? "&#9733;" : "&#9734;") +
          '</button></td><td class="tt-t">' + iso(e.t) + "</td><td>" + K.esc(K.base(e.src)) + '</td><td class="tt-raw">' + K.esc(e.raw.slice(0, 500)) + "</td></tr>");
      });
      F.r("list").innerHTML = '<table class="tl-table"><tr><th></th><th>Time (UTC)</th><th>Source</th><th>Event</th></tr>' + html.join("") + "</table>";
      F.msg(rows.length + " of " + all.length + " events" + (rows.length > SHOW ? ", showing the first " + SHOW : "") + ". " + Object.keys(star).length + " key events starred.");
    }
    function keyRows() { return all.filter(function (e) { return star[e.key]; }); }
    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-k]");
      if (!b || !el.contains(b)) return;
      var k = b.getAttribute("data-k");
      if (star[k]) delete star[k]; else star[k] = 1;
      keep();
      draw();
    });
    F.r("go").addEventListener("click", draw);
    ["from", "to", "q"].forEach(function (k) { F.r(k).addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); draw(); } }); });
    F.r("only").addEventListener("change", function () { onlyStar = this.checked; draw(); });
    F.r("srcs").addEventListener("change", function (e) { var n = e.target.getAttribute("data-s"); if (n) { srcs[n] = e.target.checked; draw(); } });
    F.r("dl").addEventListener("click", function () {
      var rows = onlyStar ? keyRows() : (shown() || []);
      K.download("timeline.csv", "time_utc,source,key_event,event\n" + rows.map(function (e) {
        return [iso(e.t), e.src, star[e.key] ? "yes" : "", e.raw].map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(",");
      }).join("\n") + "\n", "text/csv");
    });
    F.r("done").addEventListener("click", function () {
      var ks = keyRows();
      if (!ks.length) { F.msg("Star the events that tell the story first.", true); return; }
      var msg = ks.length + " key events from " + iso(ks[0].t) + " to " + iso(ks[ks.length - 1].t) + ".";
      if (F.answer && Array.isArray(F.answer.keys)) {
        var want = {}, got = 0;
        F.answer.keys.forEach(function (k) { want[k] = 1; });
        ks.forEach(function (e) { if (want[e.key]) got++; });
        msg += " " + got + " of the " + F.answer.keys.length + " recorded key events are in yours.";
      }
      F.msg(msg);
      var files = ks.map(function (e) { return e.src; }).filter(function (s, i, a) { return a.indexOf(s) === i; });
      F.ready({ keys: ks.map(function (e) { return e.key; }), n: ks.length, files: files, blank: ["keys"] }, "Timeline: " + ks.length + " key events across " + files.map(K.base).join(", "));
    });

    F.note("Loading the logs…");
    F.files().then(function (fs) {
      all = events(K.textFiles(fs));
      var names = all.map(function (e) { return e.src; }).filter(function (s, i, a) { return a.indexOf(s) === i; }).sort();
      names.forEach(function (n) { srcs[n] = true; });
      F.r("srcs").innerHTML = names.map(function (n) { return '<label><input type="checkbox" checked data-s="' + K.esc(n) + '"> ' + K.esc(n) + "</label>"; }).join("");
      F.note(all.length + " events with a time, " + names.length + " sources");
      if (!all.length) { F.msg("No log lines with timestamps were found."); return; }
      draw();
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "timeline", title: "Merged timeline", console: true, group: "Incident responder", mount: mount, events: events });
})(window);
