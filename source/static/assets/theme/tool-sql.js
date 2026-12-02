(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var ME = document.currentScript && document.currentScript.src;
  var VENDOR = ME ? ME.replace(/theme\/tool-sql\.js.*$/, "vendor/sqljs-1.13.0/") : "";
  var SHOW = 500;
  var CSS = ".tq-box textarea{min-height:90px}.tq-box .tq-wrap{display:grid;grid-template-columns:200px minmax(0,1fr);gap:8px;margin-top:8px}" +
    "@media (max-width:760px){.tq-box .tq-wrap{grid-template-columns:1fr}}.tq-box .tq-schema{border:1px solid #bbb;background:#fff;padding:6px;font-size:12px;max-height:330px;overflow:auto}" +
    ".tq-box .tq-schema b{display:block;margin-top:6px;cursor:pointer;color:#0b5f6b}.tq-box .tq-schema span{display:block;padding-left:8px;color:#444;cursor:pointer}" +
    ".tq-box .tq-schema span:hover,.tq-box .tq-schema b:hover{text-decoration:underline}.tq-box td{font-family:ui-monospace,Consolas,monospace;white-space:pre-wrap;word-break:break-word}";
  var engine = null;

  function load() {
    if (engine) return engine;
    engine = new Promise(function (ok, bad) {
      function go() { global.initSqlJs({ locateFile: function (f) { return VENDOR + f; } }).then(ok, bad); }
      if (global.initSqlJs) return go();
      var s = document.createElement("script");
      s.src = VENDOR + "sql-wasm.js";
      s.onload = go;
      s.onerror = function () { bad(new Error("no sql")); };
      document.head.appendChild(s);
    });
    engine.catch(function () { engine = null; });
    return engine;
  }

  function ident(s) {
    var t = String(s).replace(/^.*\//, "").replace(/\.[^.]*$/, "").toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
    if (!t || /^\d/.test(t)) t = "t_" + t;
    return t;
  }
  function col(s) { return String(s).replace(/^Data\./, "").replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || "field"; }
  function quote(s) { return '"' + String(s).replace(/"/g, '""') + '"'; }

  function tables(files) {
    var siem = global.AayatTools.get("siem");
    if (!siem || !siem.engine) return [];
    var idx = siem.engine.index(files), by = {};
    idx.events.slice().reverse().forEach(function (e) { (by[e.source] = by[e.source] || []).push(e); });
    var used = {};
    return Object.keys(by).sort().map(function (src) {
      var name = ident(src);
      while (used[name]) name += "_2";
      used[name] = 1;
      var cols = ["time", "source"], seen = { time: 1, source: 1, raw: 1 }, map = {};
      by[src].forEach(function (e) {
        Object.keys(e).forEach(function (k) {
          if (k.charAt(0) === "_" || k === "index" || k === "source" || k === "sourcetype") return;
          if (map[k]) return;
          var c = col(k), n = 2, b = c;
          while (seen[c.toLowerCase()]) c = b + "_" + n++;
          map[k] = c;
          seen[c.toLowerCase()] = 1;
          cols.push(c);
        });
      });
      cols.push("raw");
      var rows = by[src].map(function (e) {
        var r = { time: e._time == null ? null : new Date(Math.round(e._time * 1000)).toISOString().replace(".000Z", "Z"), source: src, raw: e._raw };
        Object.keys(map).forEach(function (k) { var v = e[k]; r[map[k]] = v == null ? null : Array.isArray(v) ? v.join(" ") : v; });
        return cols.map(function (c) {
          var v = r[c];
          return v == null ? null : typeof v === "number" ? v : /^-?\d+(\.\d+)?$/.test(String(v)) && String(v).length < 15 && !/^0\d/.test(String(v)) ? +v : String(v);
        });
      });
      return { name: name, source: src, cols: cols, rows: rows };
    });
  }

  function build(S, tbls) {
    var db = new S.Database();
    tbls.forEach(function (t) {
      db.run("CREATE TABLE " + quote(t.name) + " (" + t.cols.map(quote).join(", ") + ")");
      var st = db.prepare("INSERT INTO " + quote(t.name) + " VALUES (" + t.cols.map(function () { return "?"; }).join(",") + ")");
      db.run("BEGIN");
      t.rows.forEach(function (r) { st.run(r); });
      db.run("COMMIT");
      st.free();
    });
    if (tbls.length) db.run("CREATE VIEW events AS " + tbls.map(function (t) { return "SELECT time, source, raw FROM " + quote(t.name); }).join(" UNION ALL "));
    return db;
  }

  function query(db, q) {
    if (/^\s*$/.test(q)) throw new Error("Write a query first.");
    if (!/^\s*(select|with|pragma\s+table_info|explain)\b/i.test(q)) throw new Error("Only SELECT queries run here, so the evidence can't be changed.");
    var res = db.exec(q);
    var last = res[res.length - 1] || { columns: [], values: [] };
    return { columns: last.columns, values: last.values };
  }

  function mount(el, ctx) {
    K.css("tool-sql-css", CSS);
    var db = null, tbls = [], used = [];
    var F = K.frame(el, ctx, {
      title: "SQL over logs", cls: "tq-box",
      body: '<textarea class="tl-area" data-r="q" spellcheck="false" placeholder="SELECT src_ip, count(*) AS n FROM auth GROUP BY src_ip ORDER BY n DESC"></textarea>',
      actions: '<button type="button" class="btn dark" data-r="go">Run query</button>',
      showLabel: "Show the recorded query",
      show: function (a) { if (a.q != null) F.r("q").value = a.q; },
      after: '<div class="tq-wrap"><div class="tq-schema" data-r="schema">Loading…</div><div class="tl-scroll" data-r="out" style="margin-top:0"></div></div>'
    });
    var init = F.saved && F.saved.q != null ? F.saved : F.st;
    F.r("q").value = init.q || "";
    F.r("q").addEventListener("input", function () { F.remember({ q: F.r("q").value }); });
    F.r("q").addEventListener("keydown", function (e) { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); } });

    function run() {
      if (!db) return;
      var q = F.r("q").value, res;
      try { res = query(db, q); } catch (e) { F.msg(String(e.message || e).replace(/^Error:\s*/, ""), true); return; }
      var n = res.values.length;
      used = tbls.filter(function (t) { return new RegExp("\\b" + t.name + "\\b", "i").test(q) || /\bevents\b/i.test(q); }).map(function (t) { return t.source; });
      F.msg(n + " row" + (n === 1 ? "" : "s") + (n > SHOW ? ", showing the first " + SHOW : "") + "." + F.compare(n, "query"));
      F.r("out").innerHTML = '<table class="tl-table"><tr>' + res.columns.map(function (c) { return "<th>" + K.esc(c) + "</th>"; }).join("") + "</tr>" +
        res.values.slice(0, SHOW).map(function (r) { return "<tr>" + r.map(function (v) { return "<td>" + (v == null ? '<i style="opacity:.5">null</i>' : K.esc(v)) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table>";
      F.ready({ q: q, n: n, files: used, values: res.columns.reduce(function (o, c, i) { var seen = []; res.values.slice(0, 500).forEach(function (r) { var v = r[i]; if (v == null) return; v = String(v); if (seen.indexOf(v) < 0) seen.push(v); }); o[c] = seen; return o; }, {}), blank: ["q"] }, "SQL over logs: " + n + " row" + (n === 1 ? "" : "s") + " from " + (used.map(K.base).join(", ") || "the logs"));
    }
    F.r("go").addEventListener("click", run);
    F.r("schema").addEventListener("click", function (e) {
      var t = e.target.closest("[data-ins]");
      if (!t) return;
      var box = F.r("q"), at = box.selectionStart || box.value.length;
      box.value = box.value.slice(0, at) + t.getAttribute("data-ins") + box.value.slice(box.selectionEnd || at);
      box.focus();
    });

    F.note("Loading the logs…");
    Promise.all([F.files(), load()]).then(function (x) {
      tbls = tables(K.textFiles(x[0]));
      db = build(x[1], tbls);
      F.note(tbls.length + " tables");
      if (!tbls.length) { F.r("schema").textContent = "No logs here."; F.r("go").disabled = true; return; }
      F.r("schema").innerHTML = '<b data-ins="events">events <small>(time, source, raw)</small></b>' + tbls.map(function (t) {
        return '<b data-ins="' + K.esc(t.name) + '" title="' + K.esc(t.source) + '">' + K.esc(t.name) + " <small>" + t.rows.length + "</small></b>" +
          t.cols.map(function (c) { return '<span data-ins="' + K.esc(c) + '">' + K.esc(c) + "</span>"; }).join("");
      }).join("");
      if (!F.r("q").value) F.r("q").value = "SELECT * FROM " + tbls[0].name + " LIMIT 20";
    }).catch(function () { F.note(""); F.msg("The database engine didn't load.", true); });
  }

  global.AayatTools.register({ id: "sql", title: "SQL over logs", console: true, group: "SOC analyst", mount: mount, tables: tables, build: build, query: query, load: load });
})(window);
