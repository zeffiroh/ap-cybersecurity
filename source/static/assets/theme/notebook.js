(function (global) {
  "use strict";

  var me = document.currentScript && document.currentScript.src;
  var ROOT = me ? me.replace(/assets\/theme\/notebook\.js.*$/, "") : "";
  var PYODIDE = ROOT + "assets/vendor/pyodide-0.26.1/";
  var $ = function (id) { return document.getElementById(id); };
  var q = new URLSearchParams(location.search);
  var ref = (q.get("ref") || "").replace(/[^A-Za-z0-9._-]/g, "").slice(0, 60);
  var space = (q.get("space") || "").replace(/[^a-z0-9]/g, "").slice(0, 20);
  var premium = (q.get("premium") || "").replace(/[^0-9]/g, "").slice(0, 12);
  var version = 0, theirs = null;
  var nb = { title: "", cells: [] }, timer = null, py = null, dirty = false;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function rpc(fn, args) {
    var P = global.AayatProgress;
    return (P ? P.neon() : Promise.resolve(null)).then(function (db) {
      if (!db) throw new Error("The course database is not connected yet.");
      return db.rpc(fn, args || {}, { attempts: 1 });
    });
  }
  function email() { return global.Identity ? global.Identity.getEmail() : ""; }
  function local(k, v) {
    try {
      if (v === undefined) return JSON.parse(localStorage.getItem("aayat_nb_" + k) || "null");
      localStorage.setItem("aayat_nb_" + k, JSON.stringify(v));
    } catch (e) { return null; }
  }
  function map() { return global.AAYAT_MAP || { units: [], topics: {}, atoms: {} }; }
  function K() { return global.LabKit; }
  function gst() {
    var r = nb.rb = nb.rb || {};
    r.hints = r.hints || {}; r.answers = r.answers || {}; r.seen = r.seen || {};
    return r;
  }

  function labUrl(atom) {
    var M = map(), t = atom.split(".").slice(0, 2).join("."), tp = M.topics[t], a = M.atoms[atom];
    if (!tp || !a) return ROOT + "lab/lab/index.html";
    var u = M.units.filter(function (x) { return x.n === tp.u; })[0] || { n: tp.u, title: "" };
    var safe = function (s) { return s.replace(/[<>:"\/\\|?*]/g, "").trim().slice(0, 60); };
    var path = [safe("Unit " + u.n + " " + u.title), safe(t + " " + tp.title), safe(atom + " " + a.title) + ".ipynb"].join("/");
    return ROOT + "lab/lab/index.html?path=" + encodeURIComponent(path);
  }

  function kind(t) { return t === "py" || t === "sh" ? t : "md"; }
  function fromIpynb(c) {
    var s = Array.isArray(c.source) ? c.source.join("") : String(c.source || "");
    if (c.cell_type !== "code") return { t: "md", s: s };
    var o = (c.outputs || []).map(function (x) { return x.text ? [].concat(x.text).join("") : ""; }).join("");
    var m = /^%%(bash|sh)[^\n]*\n?/.exec(s);
    if (m || (c.metadata && c.metadata.aayat === "sh")) return { t: "sh", s: m ? s.slice(m[0].length) : s, o: o };
    return { t: "py", s: s, o: o };
  }
  function when(iso) {
    var d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + ", " + d.toLocaleDateString([], { day: "numeric", month: "short" });
  }

  function inline(line) {
    return esc(line).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, "$1<i>$2</i>").replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }

  function mdHtml(src) {
    var out = [], list = false, fence = null, fenceTool = "", table = null, para = [];
    function fenceHtml() {
      var T = global.AayatTools, body = fence.join("\n");
      if (fenceTool && T && T.get(fenceTool) && !space && T.parse(body)) return '<div class="tool-step" data-tool="' + esc(fenceTool) + '" data-state="' + esc(body) + '"></div>';
      return '<pre class="nb-pre">' + esc(body) + "</pre>";
    }
    function flushPara() { if (para.length) { out.push("<p>" + para.join(" ") + "</p>"); para = []; } }
    function flushList() { if (list) { out.push("</ul>"); list = false; } }
    function flushTable() {
      if (!table) return;
      var rows = table.filter(function (r) { return !/^\s*\|?\s*:?-{2,}/.test(r); }).map(function (r) {
        return r.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return inline(c.trim()); });
      });
      out.push('<table class="nb-table">' + rows.map(function (r, i) {
        var tag = i ? "td" : "th";
        return "<tr>" + r.map(function (c) { return "<" + tag + ">" + c + "</" + tag + ">"; }).join("") + "</tr>";
      }).join("") + "</table>");
      table = null;
    }
    String(src || "").split("\n").forEach(function (line, n) {
      if (fence) {
        if (/^\s*```/.test(line)) { out.push(fenceHtml()); fence = null; }
        else fence.push(line);
        return;
      }
      var open = /^\s*```(?:tool ([a-z0-9-]+)\s*$)?/.exec(line);
      if (open) { flushPara(); flushList(); flushTable(); fence = []; fenceTool = open[1] || ""; return; }
      var g = K() && K().guideLine(line);
      if (g) { flushPara(); flushList(); flushTable(); out.push(g.hint !== undefined ? K().hintHtml(g.hint, gst()) : K().askHtml(g.ask, g.hash, gst())); return; }
      var bq = /^\s*>\s?(.*)$/.exec(line);
      if (bq && !/^\s*\|/.test(line)) { flushPara(); flushList(); flushTable(); out.push("<blockquote>" + inline(bq[1]) + "</blockquote>"); return; }
      if (/^\s*\|/.test(line)) { flushPara(); flushList(); (table = table || []).push(line); return; }
      flushTable();
      var d = /^\s*<details><summary>(.*)<\/summary>\s*$/.exec(line);
      if (d) { flushPara(); flushList(); out.push("<details><summary>" + inline(d[1]) + "</summary>"); return; }
      if (/^\s*<\/details>\s*$/.test(line)) { flushPara(); flushList(); out.push("</details>"); return; }
      var l = inline(line);
      var h = /^(#{1,4})\s+(.*)$/.exec(l), li = /^\s*[-*]\s+(.*)$/.exec(l);
      if (li) {
        flushPara();
        if (!list) { out.push("<ul>"); list = true; }
        var box = /^\[( |x|X)\]\s*(.*)$/.exec(li[1]);
        out.push(box ? '<li class="nb-check"><label><input type="checkbox" data-ln="' + n + '"' + (box[1] === " " ? "" : " checked") + "> " + box[2] + "</label></li>"
          : "<li>" + li[1] + "</li>");
        return;
      }
      if (list && /^\s{2,}\S/.test(line)) { out[out.length - 1] = out[out.length - 1].replace(/<\/li>$/, " " + l.trim() + "</li>"); return; }
      flushList();
      if (h) { flushPara(); out.push("<h" + (h[1].length + 1) + (h[1].length === 2 && /^\d+[.)]\s/.test(h[2]) ? ' class="rb-steph"' : "") + ">" + h[2] + "</h" + (h[1].length + 1) + ">"); }
      else if (l.trim()) para.push(l);
      else flushPara();
    });
    if (fence) { fenceTool = ""; out.push(fenceHtml()); }
    flushPara(); flushList(); flushTable();
    return out.join("");
  }

  function status(t) { $("nb-status").textContent = t; }

  function save(now) {
    if (PB()) PB().changed();
    dirty = true;
    clearTimeout(timer);
    timer = setTimeout(function () {
      nb.title = $("nb-title").value;
      if (space) return shareSave();
      local(ref, nb);
      if (!email()) { status("Saved in this browser. Sign in to keep it in your account."); dirty = false; return; }
      status("Saving…");
      rpc("api_notebook_save", { p_ref: ref, p_data: nb }).then(function (r) {
        if (!r.ok) throw new Error(r.error);
        dirty = false;
        status("Saved to your account · " + new Date().toLocaleTimeString());
      }).catch(function (e) { status("Saved in this browser only: " + e.message); });
    }, now ? 0 : 1500);
  }

  function shareSave(force) {
    status("Saving for everyone…");
    rpc("api_shared_save", { p_space: space, p_data: nb, p_version: force ? theirs.version : version }).then(function (r) {
      if (r.conflict) {
        return rpc("api_shared_get", { p_space: space }).then(function (d) {
          theirs = d;
          $("nb-clash").hidden = false;
          status("");
        });
      }
      if (!r.ok) throw new Error(r.error);
      version = r.version;
      dirty = false;
      $("nb-clash").hidden = true;
      status("Saved for everyone · " + new Date().toLocaleTimeString());
    }).catch(function (e) { status(e.message); });
  }

  var YJS = ROOT + "assets/vendor/yjs-13.6.20/yjs.js";
  function b64(u8) {
    var out = "";
    for (var i = 0; i < u8.length; i += 0x8000) out += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(out);
  }
  function unb64(t) {
    var raw = atob(t), u8 = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
    return u8;
  }

  function liveEditor() {
    import(YJS).then(live, function () { sharedEditor(); });
  }

  function live(Y) {
    var doc = new Y.Doc(), cells = doc.getArray("cells"), title = doc.getText("title");
    var lastId = 0, queue = [], pushing = false, outputs = {}, edits = {}, caret = null, pullTimer = null, active = Date.now();
    $("nb-index").hidden = true;
    $("nb-editor").hidden = false;
    $("nb-book").hidden = true;
    $("nb-crumb").innerHTML = '<a href="community.html#' + space + '">Back to the forum</a> &middot; Shared notebook &middot; <span id="nb-here"></span>';
    var uid = function () { return Math.random().toString(36).slice(2, 10); };

    function model() {
      nb.title = title.toString();
      nb.cells = cells.toArray().map(function (m) {
        var id = m.get("id");
        return { id: id, t: m.get("t"), s: m.get("s").toString(), o: outputs[id] || "", edit: !!edits[id] };
      });
    }
    function render() {
      var f = document.activeElement, cell = f && f.closest && f.closest(".nb-cell"), fid = cell && cell.getAttribute("data-id");
      model();
      if (document.activeElement !== $("nb-title")) $("nb-title").value = nb.title;
      draw();
      if (fid) {
        var t = document.querySelector('.nb-cell[data-id="' + fid + '"] textarea');
        if (t) { t.focus(); restore(t, fid); }
      }
    }
    function ytext(i) { return cells.get(i).get("s"); }
    function remember(t) {
      var cell = t.closest(".nb-cell"), i = +cell.getAttribute("data-i");
      if (!cells.get(i)) return;
      caret = { id: cell.getAttribute("data-id"), a: Y.createRelativePositionFromTypeIndex(ytext(i), t.selectionStart),
        b: Y.createRelativePositionFromTypeIndex(ytext(i), t.selectionEnd) };
    }
    function restore(t, id) {
      if (!caret || caret.id !== id) return;
      var a = Y.createAbsolutePositionFromRelativePosition(caret.a, doc), b = Y.createAbsolutePositionFromRelativePosition(caret.b, doc);
      if (a && b) t.setSelectionRange(a.index, b.index);
    }

    ops.text = function (i, v, t) {
      var yt = ytext(i), old = yt.toString();
      if (old === v) return;
      var s0 = 0, e0 = old.length, e1 = v.length;
      while (s0 < e0 && s0 < e1 && old[s0] === v[s0]) s0++;
      while (e0 > s0 && e1 > s0 && old[e0 - 1] === v[e1 - 1]) { e0--; e1--; }
      doc.transact(function () {
        if (e0 > s0) yt.delete(s0, e0 - s0);
        if (e1 > s0) yt.insert(s0, v.slice(s0, e1));
      }, "local");
      if (t) remember(t);
      active = Date.now();
    };
    ops.remove = function (i) { cells.delete(i, 1); };
    ops.move = function (i, d) {
      var m = cells.get(i), copy = new Y.Map();
      doc.transact(function () {
        copy.set("id", m.get("id")); copy.set("t", m.get("t")); copy.set("s", new Y.Text(m.get("s").toString()));
        cells.delete(i, 1);
        cells.insert(i + d, [copy]);
      }, "local");
    };
    ops.add = function (t) {
      var m = new Y.Map(), id = uid();
      m.set("id", id); m.set("t", t); m.set("s", new Y.Text(""));
      edits[id] = true;
      cells.push([m]);
    };
    var oldDraw = draw;
    draw = function () {
      oldDraw();
      document.querySelectorAll("#nb-cells textarea").forEach(function (t) {
        ["keyup", "click", "select"].forEach(function (ev) { t.addEventListener(ev, function () { remember(t); }); });
      });
      document.querySelectorAll("#nb-cells [data-view]").forEach(function (b) {
        b.addEventListener("click", function () {
          var id = b.closest(".nb-cell").getAttribute("data-id");
          edits[id] = !edits[id];
          render();
        }, true);
      });
    };
    save = function () {
      document.querySelectorAll(".nb-cell").forEach(function (el) {
        var c = nb.cells[+el.getAttribute("data-i")];
        if (c && c.id && c.o) outputs[c.id] = c.o;
      });
    };

    doc.on("update", function (u, origin) {
      if (origin !== "remote") { queue.push(u); push(); }
    });
    cells.observeDeep(function (ev, tr) {
      if (tr.origin === "remote" || !ev.every(function (e) { return e.target === cells ? false : true; })) render();
    });
    title.observe(function (ev, tr) { if (tr.origin === "remote") render(); });
    $("nb-title").addEventListener("input", function () {
      var v = $("nb-title").value, old = title.toString();
      doc.transact(function () { title.delete(0, old.length); title.insert(0, v); }, "local");
    });

    function push() {
      if (pushing || !queue.length) return;
      pushing = true;
      setTimeout(function () {
        var u = Y.mergeUpdates(queue);
        queue = [];
        rpc("api_shared_push", { p_space: space, p_update: b64(u) }).then(function (r) {
          if (!r.ok) throw new Error(r.error);
          status("Saved for everyone · " + new Date().toLocaleTimeString());
        }).catch(function (e) { queue.unshift(u); status("Not saved yet: " + e.message); })
          .then(function () { pushing = false; if (queue.length) push(); });
      }, 300);
    }

    function snapshot() {
      model();
      return { title: nb.title, cells: nb.cells.map(function (c) { return { t: c.t, s: c.s }; }) };
    }

    function pull() {
      clearTimeout(pullTimer);
      return rpc("api_shared_pull", { p_space: space, p_after: lastId }).then(function (r) {
        if (!r.ok) throw new Error(r.error);
        var gap = r.upto > lastId && (!r.updates.length || r.updates[0][0] > lastId + 1);
        return (gap ? rpc("api_shared_get", { p_space: space }).then(function (g) {
          if (g.ystate) Y.applyUpdate(doc, unb64(g.ystate), "remote");
          lastId = Math.max(lastId, g.upto || 0);
        }) : Promise.resolve()).then(function () {
          r.updates.forEach(function (u) {
            if (u[0] > lastId) { Y.applyUpdate(doc, unb64(u[1]), "remote"); lastId = u[0]; }
          });
          $("nb-here").textContent = r.here.length ? "Here now: " + r.here.join(", ") : "";
          if (r.count > 150 && Math.random() < 0.34) {
            rpc("api_shared_compact", { p_space: space, p_state: b64(Y.encodeStateAsUpdate(doc)), p_upto: lastId, p_data: snapshot() });
          }
        });
      }).catch(function (e) { status(e.message); }).then(function () {
        var quick = !document.hidden && Date.now() - active < 600000;
        pullTimer = setTimeout(pull, quick ? 1500 : 10000);
      });
    }

    document.addEventListener("visibilitychange", function () { if (!document.hidden) { active = Date.now(); pull(); } });
    document.addEventListener("keydown", function () { active = Date.now(); });
    $("nb-addmd").addEventListener("click", function () { add("md"); });
    $("nb-addpy").addEventListener("click", function () { add("py"); });
    $("nb-addsh").addEventListener("click", function () { add("sh"); });
    $("nb-runall").addEventListener("click", function () {
      var p = Promise.resolve();
      nb.cells.forEach(function (c, i) { if (c.t !== "md") p = p.then(function () { return run(i); }); });
    });
    $("nb-dl").addEventListener("click", function () { model(); download(); });
    $("nb-lab").href = ROOT + "lab/lab/index.html";
    $("nb-import").addEventListener("click", function () { $("nb-file").click(); });
    $("nb-file").addEventListener("change", function () {
      var f = $("nb-file").files[0], r = new FileReader();
      if (!f) return;
      r.onload = function () {
        try {
          var j = JSON.parse(r.result);
          doc.transact(function () {
            (j.cells || []).forEach(function (c) {
              var x = fromIpynb(c);
              if (!x.s.trim()) return;
              var m = new Y.Map();
              m.set("id", uid()); m.set("t", x.t); m.set("s", new Y.Text(x.s));
              cells.push([m]);
            });
          }, "local");
          status("Imported " + f.name + " for everyone.");
        } catch (e) { status("That file isn't a notebook (.ipynb)."); }
        $("nb-file").value = "";
      };
      r.readAsText(f);
    });

    rpc("api_shared_get", { p_space: space }).then(function (g) {
      if (!g.ok) throw new Error(g.error);
      if (g.ystate) Y.applyUpdate(doc, unb64(g.ystate), "remote");
      lastId = g.upto || 0;
      return pull().then(function () {
        if (!cells.length && !title.length) {
          var d = g.data || {};
          doc.transact(function () {
            title.insert(0, d.title || "Shared notebook");
            (d.cells || []).forEach(function (c) {
              var m = new Y.Map();
              m.set("id", uid()); m.set("t", kind(c.t)); m.set("s", new Y.Text(c.s || ""));
              cells.push([m]);
            });
          }, "local");
        }
        render();
        status("Live: everyone in this space edits together. Changes save as you type.");
      });
    }).catch(function (e) { status(e.message); });
  }

  function sharedEditor() {
    $("nb-index").hidden = true;
    $("nb-editor").hidden = false;
    $("nb-book").hidden = true;
    var clash = document.createElement("div");
    clash.id = "nb-clash";
    clash.className = "nb-clash";
    clash.hidden = true;
    clash.innerHTML = "Someone else saved this notebook while you were editing. " +
      '<button class="btn" id="nb-theirs">Load their version</button> <button class="btn dark" id="nb-mine">Keep mine (replace theirs)</button>';
    $("nb-cells").parentNode.insertBefore(clash, $("nb-cells"));
    $("nb-theirs").addEventListener("click", function () { apply(theirs); dirty = false; clash.hidden = true; });
    $("nb-mine").addEventListener("click", function () { shareSave(true); });
    $("nb-title").addEventListener("input", function () { save(); });
    $("nb-addmd").addEventListener("click", function () { add("md"); });
    $("nb-addpy").addEventListener("click", function () { add("py"); });
    $("nb-addsh").addEventListener("click", function () { add("sh"); });
    $("nb-runall").addEventListener("click", function () {
      var p = Promise.resolve();
      nb.cells.forEach(function (c, i) { if (c.t !== "md") p = p.then(function () { return run(i); }); });
    });
    $("nb-dl").addEventListener("click", download);
    $("nb-lab").href = ROOT + "lab/lab/index.html";
    $("nb-import").addEventListener("click", function () { $("nb-file").click(); });
    $("nb-file").addEventListener("change", importNb);
    function apply(d) {
      version = d.version || 0;
      nb = d.data && d.data.cells ? { title: d.data.title || "", cells: d.data.cells } : { title: "Shared notebook", cells: [] };
      $("nb-title").value = nb.title;
      draw();
      status(d.by ? "Shared · last saved by " + d.by + " " + new Date(d.updated).toLocaleString() : "Shared with everyone in this space. Edits save for everyone.");
    }
    rpc("api_shared_get", { p_space: space }).then(function (d) {
      if (!d.ok) throw new Error(d.error);
      $("nb-crumb").innerHTML = '<a href="community.html#' + space + '">Back to the forum</a> &middot; Shared notebook';
      apply(d);
      setInterval(function () {
        if (dirty || document.hidden) return;
        var focus = document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName);
        rpc("api_shared_get", { p_space: space }).then(function (n) { if (n.ok && n.version > version && !focus) apply(n); });
      }, 20000);
    }).catch(function (e) { status(e.message); });
  }

  function grow(t) { t.style.height = "auto"; t.style.height = Math.max(60, t.scrollHeight + 4) + "px"; }

  var CM = ROOT + "assets/vendor/codemirror-5.65.16/", cmLoad = null;

  function loadCM() {
    if (cmLoad || space) return cmLoad;
    var css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = CM + "codemirror.min.css";
    document.head.appendChild(css);
    var files = ["codemirror.min.js", "mode/python/python.min.js", "mode/shell/shell.min.js", "addon/edit/matchbrackets.min.js",
      "addon/edit/closebrackets.min.js", "addon/comment/comment.min.js"];
    cmLoad = files.reduce(function (p, f) {
      return p.then(function () {
        return new Promise(function (ok, bad) {
          var t = document.createElement("script");
          t.src = CM + f;
          t.onload = ok;
          t.onerror = bad;
          document.head.appendChild(t);
        });
      });
    }, Promise.resolve()).then(function () { if (!$("nb-editor").hidden && nb.cells.length) draw(); }, function () { cmLoad = null; });
    return cmLoad;
  }

  function editorFor(t, i, c) {
    var cm = global.CodeMirror.fromTextArea(t, {
      mode: c.t === "sh" ? "shell" : { name: "python", version: 3 }, lineNumbers: true, indentUnit: 4, tabSize: 4, indentWithTabs: false,
      matchBrackets: true, autoCloseBrackets: true, viewportMargin: Infinity, lineWrapping: false,
      extraKeys: {
        "Shift-Enter": function () { run(i); }, "Ctrl-Enter": function () { run(i); }, "Cmd-Enter": function () { run(i); },
        "Ctrl-/": "toggleComment", "Cmd-/": "toggleComment",
        Tab: function (ed) { if (ed.somethingSelected()) ed.execCommand("indentMore"); else ed.replaceSelection("    ", "end"); },
        "Shift-Tab": "indentLess"
      }
    });
    cm.on("change", function () { ops.text(i, cm.getValue()); });
    return cm;
  }

  function norm(s) { return String(s || "").replace(/\s+/g, " ").trim(); }
  function facts(text) {
    var out = {}, re = /aayat\{[^}]+\}|\b[0-9a-f]{32,64}\b|\b(?:\d{1,3}\.){3}\d{1,3}\b|\b(?:[a-z0-9-]+\.)+(?:com|net|org|example|test|lan|local|io)\b|\/(?:etc|tmp|var|home|usr|root)\/[\w.\/-]+|\b\d{3,}\b/gi, m;
    while ((m = re.exec(String(text || "")))) out[m[0].toLowerCase()] = 1;
    return Object.keys(out);
  }
  function works(c) {
    if (!c.o) return false;
    var k = c.k && typeof c.k === "object" ? c.k : null;
    if (k) {
      var outs = [].concat(k.out || []), cmds = [].concat(k.cmd || []);
      var okOut = outs.length && outs.every(function (p) { try { return new RegExp(p, "im").test(c.o); } catch (e) { return false; } });
      var okCmd = cmds.length && cmds.some(function (p) { try { return new RegExp(p, "i").test(c.s); } catch (e) { return false; } });
      return !!(okOut || (okCmd && !outs.length));
    }
    if (!c.e) return false;
    var want = facts(c.e), have = {};
    if (!want.length || want.length > 40) return false;
    facts(c.o).forEach(function (f) { have[f] = 1; });
    return want.every(function (f) { return have[f]; });
  }
  function matchText(c) {
    if (!c.o || (!c.e && !c.k)) return "";
    if (c.e && norm(c.o) === norm(c.e)) return "&#10003; Your output matches";
    if (works(c)) return "&#10003; Your command works: it finds " + (c.k ? "what this step needs" : "the same facts as the recorded one");
    if (!c.e) return "Not yet: this step is looking for something your output doesn't show";
    var want = c.e.split("\n").map(norm).filter(Boolean), have = {};
    c.o.split("\n").forEach(function (l) { have[norm(l)] = 1; });
    var hit = want.filter(function (l) { return have[l]; }).length;
    return want.length && hit / want.length >= 0.6 ? "Close: dates, times or order can differ" : "Your output differs. Compare the two";
  }

  function draw() {
    var box = $("nb-cells");
    box.innerHTML = nb.cells.map(function (c, i) {
      var code = c.t !== "md", sh = c.t === "sh";
      return '<section class="nb-cell ' + (code ? "nb-code" : "nb-md") + (sh ? " nb-sh" : "") + '" data-i="' + i + '" data-id="' + esc(c.id || "") + '">' +
        '<div class="nb-bar"><span><b class="nb-kind">' + (sh ? "Linux" : code ? "Python" : "Notes") + '</b><small class="nb-ran">' + ran(c) + "</small></span>" +
        (sh ? '<button class="btn rb-exbtn" data-ex aria-expanded="false">Explain this command</button>' : "") +
        (code ? '<button class="btn dark nb-run" data-run>' + (sh && shCell === i ? "&#9632; Stop" : "&#9654; Run") + "</button>" : '<button class="btn" data-view>' + (c.edit ? "Done" : "Edit") + "</button>") +
        '<button class="btn" data-up title="Move up">&uarr;</button><button class="btn" data-down title="Move down">&darr;</button>' +
        '<button class="btn" data-del title="Delete cell">&times;</button></div>' +
        (code || c.edit || !c.s ? '<textarea spellcheck="' + (code ? "false" : "true") + '">' + esc(c.s) + "</textarea>"
          : '<div class="nb-view">' + mdHtml(c.s) + "</div>") +
        (sh ? '<div class="rb-explain rb-cellex" hidden></div>' : "") +
        (code ? '<pre class="nb-out"' + (c.o ? "" : " hidden") + ">" + esc(c.o || "") + "</pre>" : "") +
        (code && c.a && norm(c.s) !== norm(c.a) ? '<div class="rb-reveal"><button type="button" class="btn" data-show>Show the recorded command</button></div>' : "") +
        (code && c.e ? '<details class="rb-want"><summary>' + (c.r ? "Recorded on a real system" : "Expected output") + ' <span class="rb-match">' + matchText(c) + '</span></summary><pre>' + esc(c.e) + "</pre></details>" : code && c.k && c.o ? '<p class="rb-match">' + matchText(c) + "</p>" : "") +
        (sh ? '<div class="rb-tip"' + (tipFor(c) ? "" : " hidden") + ">" + tipFor(c) + "</div>" : "") + "</section>";
    }).join("") || '<p class="nb-empty">Empty notebook. Add notes or code below.</p>';
    box.querySelectorAll(".nb-cell").forEach(function (el) {
      var i = +el.getAttribute("data-i"), c = nb.cells[i], t = el.querySelector("textarea");
      if (t && c.t !== "md" && global.CodeMirror && !space) {
        editorFor(t, i, c);
      } else if (t) {
        grow(t);
        t.addEventListener("input", function () { ops.text(i, t.value, t); grow(t); });
        t.addEventListener("keydown", function (e) {
          if (e.key === "Tab") { e.preventDefault(); var p = t.selectionStart; t.setRangeText("    ", p, t.selectionEnd, "end"); ops.text(i, t.value, t); }
          if (e.key === "Enter" && e.shiftKey && c.t !== "md") { e.preventDefault(); run(i); }
        });
      }
      var v = el.querySelector(".nb-view");
      if (v) {
        v.addEventListener("dblclick", function (e) { if (!e.target.closest("label,form,.rb-hint")) { c.edit = true; draw(); } });
        v.querySelectorAll("input[data-ln]").forEach(function (cb) {
          cb.addEventListener("change", function () {
            var lines = c.s.split("\n"), n = +cb.getAttribute("data-ln");
            lines[n] = lines[n].replace(/\[( |x|X)\]/, cb.checked ? "[x]" : "[ ]");
            ops.text(i, lines.join("\n"));
            rail();
          });
        });
        if (K()) K().bindGuide(v, gst(), function () { save(); rail(); });
      }
      var ex = el.querySelector("[data-ex]");
      if (ex) ex.addEventListener("click", function () {
        var p = el.querySelector(".rb-cellex");
        if (p.hidden) p.innerHTML = K() ? '<div class="rb-exhead">What each part does</div>' + K().explain(c.s) : "";
        p.hidden = !p.hidden;
        ex.textContent = p.hidden ? "Explain this command" : "Hide explanation";
        ex.setAttribute("aria-expanded", String(!p.hidden));
      });
      el.querySelector("[data-del]").addEventListener("click", function () { ops.remove(i); });
      el.querySelector("[data-up]").addEventListener("click", function () { if (i) ops.move(i, -1); });
      el.querySelector("[data-down]").addEventListener("click", function () { if (i < nb.cells.length - 1) ops.move(i, 1); });
      var r = el.querySelector("[data-run]");
      if (r) r.addEventListener("click", function () { if (c.t === "sh" && shCell === i) stopSh(); else run(i); });
      var sw = el.querySelector("[data-show]");
      if (sw) sw.addEventListener("click", function () { c.s = c.a; draw(); save(); });
      var vw = el.querySelector("[data-view]");
      if (vw) vw.addEventListener("click", function () { c.edit = !c.edit; draw(); });
    });
    rail();
    if (PB()) PB().decorate();
  }

  var LABTOOLS = "grep, awk, sed, sort, uniq, cut, head, tail, wc, find, sha256sum, base64, tar, strings, file, xxd, and the network tools nmap, curl, wget, tshark, dig, nslookup, host, whois, ping, traceroute, nc, ssh, openssl, nikto and gobuster";
  function tipFor(c) {
    var o = String(c.o || ""), m;
    if (!c.at && !o) return "";
    if (/\(stopped\)$/.test(o) || c.x === 130) return "<b>Stopped.</b> Press Run to try the cell again.";
    if ((m = /(?:^|\n)(?:[^\n]*?: )?(?:line \d+: )?([^\s:]+): (?:command )?not found/.exec(o))) {
      var w = esc(m[1]), low = m[1].toLowerCase() !== m[1];
      return "<b>Tip:</b> <code>" + w + "</code> isn't a command in the lab Linux." + (low ? " Commands are lower case: try <code>" + esc(m[1].toLowerCase()) + "</code>." : " Check the spelling.") +
        " This Linux has " + LABTOOLS + ". Python code goes in a Python cell, not a Linux cell.";
    }
    if ((m = /([^\s:'`]+)'?: No such file or directory/.exec(o)) || /No such file or directory|can't open|can't cd/.test(o)) {
      return "<b>Tip:</b> " + (m ? "<code>" + esc(m[1]) + "</code> doesn't" : "That file or folder doesn't") + " exist where the command looked. Run <code>ls</code> to see what is here, or " +
        "<code>cd ~/case</code> to go back to the evidence folder. Names are case-sensitive: <code>Access.log</code> and <code>access.log</code> are different files.";
    }
    if (/Permission denied/.test(o)) return "<b>Tip:</b> Permission denied: the file can't be read or run by you. <code>ls -l</code> shows its permissions; <code>chmod +x file</code> lets a script run.";
    if (/syntax error|unexpected (EOF|end of file|word)|unterminated/i.test(o)) return "<b>Tip:</b> The shell couldn't read the command. Check that every quote <code>'</code> or <code>\"</code>, and every bracket, is closed.";
    if (/[Uu]sage:|invalid option|unrecognized option|unknown option/.test(o)) return "<b>Tip:</b> The command didn't understand an option. Press <b>Explain this command</b> to see what each part means, and check the dashes and letters.";
    if (!o.trim() && c.x === 1 && /\bgrep\b/.test(c.s)) return "<b>Tip:</b> No lines matched. grep prints nothing when nothing matches: check the spelling and capitals of the pattern, or add <code>-i</code> to ignore case.";
    return "";
  }
  function showTip(i, c) {
    var t = document.querySelector('.nb-cell[data-i="' + i + '"] .rb-tip');
    if (!t) return;
    t.innerHTML = tipFor(c);
    t.hidden = !t.innerHTML;
  }

  var guide = null, railOpen = false, curStep = -1, scrollRaf = 0, finAsked = false;

  function steps() {
    var out = [], cur = null, st = gst();
    nb.cells.forEach(function (c, i) {
      if (c.t !== "md") {
        if (cur) { cur.total++; if (c.at || c.o) cur.done++; cur.last = i; }
        return;
      }
      String(c.s || "").split("\n").forEach(function (line) {
        var h = /^##\s+(\d+)[.)]\s+(.*)$/.exec(line);
        if (h) { cur = { n: +h[1], title: h[2].replace(/[*`]/g, "").trim(), first: i, last: i, total: 0, done: 0 }; out.push(cur); return; }
        if (!cur) return;
        cur.last = i;
        var b = /^\s*[-*]\s+\[( |x|X)\]/.exec(line), g = K() && K().guideLine(line);
        if (b) { cur.total++; if (b[1] !== " ") cur.done++; }
        else if (g && g.ask) { cur.total++; var a = st.answers["q" + K().key(g.ask + g.hash)]; if (a && a.ok) cur.done++; }
      });
    });
    out.forEach(function (s, k) { s.k = k; s.ok = s.total ? s.done >= s.total : !!st.seen[k]; });
    return out;
  }

  function cellEl(i) { return document.querySelector('.nb-cell[data-i="' + i + '"]'); }

  function goStep(s) {
    var el = s && cellEl(s.first);
    if (!el) return;
    var h = el.querySelector(".rb-steph");
    (h || el).scrollIntoView({ behavior: "smooth", block: "start" });
    railOpen = false;
  }

  function took(a, b) {
    var m = Math.max(1, Math.round((new Date(b) - new Date(a)) / 60000));
    return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + (m % 60) + " min";
  }

  function rail() {
    if (!guide || !$("rb-rail")) return;
    var S = steps(), st = gst(), done = S.filter(function (s) { return s.ok; }).length;
    var units = S.reduce(function (n, s) { return n + Math.max(1, s.total); }, 0);
    var got = S.reduce(function (n, s) { return n + (s.total ? Math.min(s.done, s.total) : s.ok ? 1 : 0); }, 0);
    var pct = units ? Math.round(100 * got / units) : 0, here = S[Math.max(0, curStep)] || S[0];
    if (!S.length) { $("rb-rail").innerHTML = ""; return; }
    $("rb-rail").className = "rb-rail" + (railOpen ? " open" : "");
    $("rb-rail").innerHTML = '<div class="rb-rhead"><div class="rb-now"><small>Step ' + (here.k + 1) + " of " + S.length + "</small><b>" + esc(here.title) + "</b></div>" +
      '<button type="button" class="btn rb-stepst" aria-expanded="' + railOpen + '">' + (railOpen ? "Close" : "All steps") + "</button></div>" +
      '<div class="rb-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div>' +
      '<div class="rb-ptxt">' + pct + "% done &middot; " + done + " of " + S.length + " steps</div>" +
      '<ol class="rb-list">' + S.map(function (s) {
        return '<li class="' + (s.ok ? "ok " : "") + (s.k === here.k ? "cur" : "") + '"><button type="button" data-go="' + s.k + '"><span class="rb-dot">' + (s.ok ? "&#10003;" : s.n) + "</span>" +
          '<span class="rb-st">' + esc(s.title) + "</span>" + (s.total ? '<small class="rb-sc">' + Math.min(s.done, s.total) + "/" + s.total + "</small>" : "") + "</button></li>";
      }).join("") + "</ol>" +
      '<button type="button" class="btn dark rb-next">' + (done === S.length ? "See your results" : here.ok || here.k < S.length - 1 ? "Next step &rarr;" : "Finish") + "</button>" +
      '<button type="button" class="rb-brieflink">Case briefing</button>';
    $("rb-rail").querySelectorAll("[data-go]").forEach(function (b) { b.addEventListener("click", function () { goStep(S[+b.getAttribute("data-go")]); }); });
    $("rb-rail").querySelector(".rb-stepst").addEventListener("click", function () { railOpen = !railOpen; rail(); });
    $("rb-rail").querySelector(".rb-brieflink").addEventListener("click", function () { $("rb-brief").open = true; $("rb-brief").scrollIntoView({ behavior: "smooth" }); });
    $("rb-rail").querySelector(".rb-next").addEventListener("click", function () {
      var k = here.k;
      if (!here.total || here.ok) st.seen[k] = true;
      st.step = k;
      var S2 = steps(), next = S2.filter(function (s) { return s.k > k && !s.ok; })[0];
      save();
      if (next) goStep(next); else if (k < S2.length - 1) goStep(S2[k + 1]); else { finAsked = true; finishCard(true); }
      rail();
    });
    if (done === S.length && S.length) {
      if (!st.done) { st.done = new Date().toISOString(); save(); finishCard(true); } else finishCard(false);
    } else if (finAsked) finishCard(false);
    else if ($("rb-finish")) $("rb-finish").hidden = true;
  }

  function track() {
    if (!guide) return;
    cancelAnimationFrame(scrollRaf);
    scrollRaf = requestAnimationFrame(function () {
      var S = steps(), k = 0;
      S.forEach(function (s) { var el = cellEl(s.first); if (el && el.getBoundingClientRect().top < 160) k = s.k; });
      if (k !== curStep) { curStep = k; local("pos_" + ref, k); rail(); }
    });
  }

  function finishCard(scroll) {
    var f = $("rb-finish"), st = gst(), m = guide;
    if (!f || !m) return;
    var S = steps(), qs = 0, ok = 0, ran = nb.cells.filter(function (c) { return c.t !== "md" && (c.at || c.o); }).length;
    var left = S.filter(function (s) { return !s.ok; });
    nb.cells.forEach(function (c) {
      if (c.t === "md") String(c.s || "").split("\n").forEach(function (l) { var g = K() && K().guideLine(l); if (g && g.ask) { qs++; var a = st.answers["q" + K().key(g.ask + g.hash)]; if (a && a.ok) ok++; } });
    });
    f.hidden = false;
    f.innerHTML = '<div class="rb-fk">' + (left.length ? "Almost there" : "Case closed") + "</div><h2>" + esc(m.title) + "</h2>" +
      (left.length ? "<p>You reached the end. " + left.length + " step" + (left.length > 1 ? "s still have" : " still has") + " unticked items or unanswered questions:</p>" +
        '<p class="rb-left">' + left.map(function (s) { return '<button type="button" class="btn" data-left="' + s.k + '">' + s.n + ". " + esc(s.title) + "</button>"; }).join(" ") + "</p>"
        : "<p>You worked through all " + S.length + " steps of the runbook. Good investigating.</p>") +
      '<div class="rb-stats"><div><b>' + took(st.started || st.done, st.done || new Date().toISOString()) + "</b><span>time taken</span></div>" +
      "<div><b>" + (S.length - left.length) + "/" + S.length + "</b><span>steps done</span></div><div><b>" + ran + "</b><span>cells run</span></div>" +
      "<div><b>" + ok + (qs ? "/" + qs : "") + "</b><span>questions solved</span></div></div>" +
      (/^sem-/.test(m.id || "") && !m.ctf ? "" : '<div class="rb-flag"><b>Capture the flag.</b> ' + (m.ctf ? K().inline(m.ctf) + " " : "This case hides a CTF flag like <code>aayat{...}</code> somewhere in the evidence. ")) +
      'Found it? Submit it on the CTF board for points. <a class="btn" href="' + ROOT + "ctf.html#c-rb-" + esc(m.id) + '">Open the CTF board</a></div>' +
      '<p class="rb-factions"><button type="button" class="btn dark" id="rb-report">Download report (.md)</button> ' +
      '<button type="button" class="btn" id="rb-ipynb">Download notebook (.ipynb)</button> <a class="btn" href="notebook.html#nb-cases-h">Try another case</a></p>';
    f.querySelectorAll("[data-left]").forEach(function (b) { b.addEventListener("click", function () { goStep(S[+b.getAttribute("data-left")]); }); });
    $("rb-report").addEventListener("click", report);
    $("rb-ipynb").addEventListener("click", download);
    if (scroll) f.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function report() {
    var st = gst(), m = guide || {}, out = ["# " + ($("nb-title").value || nb.title), ""];
    out.push("- Case: " + (m.title || nb.case) + (m.kicker ? " (" + m.kicker + ")" : ""), "- Analyst: " + (email() || "(not signed in)"));
    if (st.started) out.push("- Started: " + new Date(st.started).toLocaleString());
    if (st.done) out.push("- Finished: " + new Date(st.done).toLocaleString() + " (" + took(st.started || st.done, st.done) + ")");
    out.push("");
    nb.cells.forEach(function (c) {
      if (c.t === "md") {
        out.push(String(c.s || "").split("\n").filter(function (l) { return !(K() && K().guideLine(l) && K().guideLine(l).hint !== undefined); }).map(function (l) {
          var g = K() && K().guideLine(l);
          if (!g) return l;
          var a = st.answers["q" + K().key(g.ask + g.hash)];
          return "**Question:** " + g.ask + "\n\n**My answer:** " + (a && a.a ? a.a + (a.ok ? " (correct)" : " (not yet correct)") : "(not answered)");
        }).join("\n"), "");
        return;
      }
      out.push("```" + (c.t === "sh" ? "bash" : "python"), c.s, "```", "");
      if (c.o) out.push("Output" + (c.at ? " (ran " + new Date(c.at).toLocaleString() + ")" : "") + ":", "", "```", c.o.length > 6000 ? c.o.slice(0, 6000) + "\n… (cut)" : c.o, "```", "");
    });
    if (PB()) PB().reportExtra().forEach(function (x) { out.push(x, ""); });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([out.join("\n")], { type: "text/markdown" }));
    a.download = (ref || "runbook") + "-report.md";
    a.click();
  }

  function levelBar(m) {
    if (!m.levels) return "";
    var names = { worked: "Walkthrough", guided: "Practice", solo: "Solo" }, cur = m.supportLevel || "worked", stamp = Date.now().toString(36);
    var links = Object.keys(names).map(function (k) {
      return k === cur ? '<b class="rb-lvl on">' + names[k] + "</b>" : '<a class="rb-lvl" href="?ref=rb-' + stamp + "&runbook=" + encodeURIComponent(m.levels[k]) + '">' + names[k] + "</a>";
    }).join("");
    return '<p class="rb-levels"><span>Support level</span>' + links + (m.guide ? ' <a class="rb-lvl" href="' + esc(m.guide) + '" target="_blank" rel="noopener">Written tutorial</a>' : "") +
      (m.replay ? ' <a class="rb-lvl" href="replay.html?case=' + encodeURIComponent(m.base || m.id) + '" target="_blank" rel="noopener">Watch the recording</a>' : "") + "</p>";
  }

  function topicLine(m) {
    var M = global.AAYAT_MAP, ids = (M && M.cases && M.cases[String(m.base || m.id).replace(/--.*$/, "")]) || [];
    if (!ids.length) return "";
    return '<p class="aa-goes"><span>Goes with</span>' + ids.map(function (t) {
      return '<a href="' + esc(ROOT + M.topics[t].href) + '" target="_blank" rel="noopener"><span class="aa-id">' + esc(t) + "</span>" + esc(M.topics[t].title) + "</a>";
    }).join("") + "</p>";
  }

  function playbookHtml(p) {
    if (!p || typeof p !== "object") return "";
    function list(a) { return (a || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join(""); }
    var rows = [["Trigger", esc(p.trigger || "")], ["Severity", p.severity ? '<span class="rb-sev rb-sev-' + esc(String(p.severity).toLowerCase()) + '">' + esc(p.severity) + "</span>" : ""],
      ["Roles", esc((p.roles || []).join(", "))], ["ATT&amp;CK", (p.attack || []).map(function (t) { return '<a href="https://attack.mitre.org/techniques/' + esc(String(t).replace(".", "/")) + '/" target="_blank" rel="noopener"><code>' + esc(t) + "</code></a>"; }).join(" ")],
      ["Time targets", p.targets ? "<ul>" + list(p.targets) + "</ul>" : ""], ["Who to notify", p.notify ? "<ul>" + list(p.notify) + "</ul>" : ""],
      ["Key decisions", p.decisions ? "<ul>" + list(p.decisions) + "</ul>" : ""], ["Done when", p.done ? "<ul>" + list(p.done) + "</ul>" : ""]]
      .filter(function (r) { return r[1]; });
    if (!rows.length) return "";
    return '<details class="rb-play"><summary>Playbook' + (p.version ? " v" + esc(p.version) : "") + (p.reviewed ? ", last reviewed " + esc(p.reviewed) : "") + "</summary><table class=\"rb-tools\">" +
      rows.map(function (r) { return "<tr><th>" + r[0] + "</th><td>" + r[1] + "</td></tr>"; }).join("") + "</table></details>";
  }

  function briefHtml(m) {
    var files = (m.files || []).filter(function (f) { return /^case\//.test(f); }).map(function (f) { return f.slice(5); });
    var tools = (m.tools || []).map(function (t) {
      var x = K() && K().tool(t);
      return "<tr><th><code>" + esc(t) + "</code></th><td>" + esc(x ? x[0] : "") + "</td><td>" + (x && x[1] ? "<code>" + esc(x[1]) + "</code>" : "") + "</td></tr>";
    }).join("");
    var units = (m.units || []).length ? ((m.units.length > 1 ? "Units " : "Unit ") + m.units.join(" &amp; ")) : "";
    return '<summary><span class="rb-bk">' + esc(m.kicker || "Incident") + (m.teacher ? ' <span class="rb-teacher">Made by your teacher</span>' : "") + "</span>" +
      "<b>Case briefing: " + esc(m.title) + '</b><span class="rb-bmeta">' + [esc(m.level || ""), m.minutes ? "about " + m.minutes + " min" : "", units, m.variantCount ? "evidence set " + (m.variant + 1) + " of " + m.variantCount : ""].filter(Boolean).join(" &middot; ") + "</span></summary>" +
      '<div class="rb-bbody"><p class="rb-sum">' + esc(m.summary || "") + "</p>" + topicLine(m) + levelBar(m) + playbookHtml(m.playbook) +
      '<ol class="rb-how"><li><b>Read</b> each step and its checklist.</li>' + (m.app ? (/^https?:/i.test(m.app.url || "") ? "<li><b>Do</b> each step in <b>" + esc(m.app.name) + '</b>, a free program on your own computer (<a href="' + esc(m.app.url) + '" target="_blank" rel="noopener">get it here</a>), then come back here.</li>' :
        "<li><b>Do</b> each step in <b>" + esc(m.app.name) + "</b> in the Hacker Room" + (m.app.url ? ' (<a href="' + esc(m.app.url) + '" target="_blank" rel="noopener">open it</a>)' : "") + ", then come back here. Nothing to install.</li>") : '<li><b>Run</b> the Linux and Python cells with &#9654; Run. Press <b>Explain this command</b> to see what each part does.</li>') +
      "<li><b>Tick</b> the checklist and answer the questions. Stuck? Open a hint.</li><li><b>Next step</b> takes you on. Your progress saves with this notebook.</li></ol>" +
      (files.length ? '<h3>Evidence in <code>~/case</code></h3><div class="rb-files">' + files.map(function (f) { return "<code>" + esc(f) + "</code>"; }).join("") + "</div>" : "") +
      (tools && !m.app ? '<h3>Tools cheat sheet</h3><div class="rb-tablewrap"><table class="rb-tools"><tr><th>Tool</th><th>What it does</th><th>Example</th></tr>' + tools + "</table></div>" : "") +
      '<p><button type="button" class="btn dark" id="rb-begin">Start step 1</button></p></div>';
  }

  function enterGuide(id) {
    if (space || !global.AayatVM || guide) return;
    global.AayatVM.manifest(id).then(function (m) {
      guide = m;
      if (m.seminarId) seminarLab().then(function (ok) {
        if (ok) return;
        global.AayatLabLocked = lockHtml();
        document.querySelectorAll("#nb-cells .tool-step").forEach(function (el) { el.setAttribute("data-on", ""); el.innerHTML = '<div class="tl-lock">' + global.AayatLabLocked + "</div>"; });
      });
      var st = gst();
      if (!st.started) st.started = new Date().toISOString();
      var main = document.querySelector(".aa-main");
      if (main) main.classList.add("rb-mainwide");
      $("nb-editor").classList.add("rb-on");
      var brief = document.createElement("details");
      brief.id = "rb-brief";
      brief.className = "rb-brief";
      brief.innerHTML = briefHtml(m);
      var S = steps(), any = S.some(function (s) { return s.done || s.ok; });
      brief.open = !any;
      var tools = document.querySelector("#nb-editor .nb-tools");
      tools.parentNode.insertBefore(brief, tools);
      var wrap = document.createElement("div");
      wrap.className = "rb-wrap";
      wrap.innerHTML = '<aside id="rb-rail" class="rb-rail" aria-label="Runbook steps"></aside><div class="rb-col"></div>';
      var cells = $("nb-cells");
      cells.parentNode.insertBefore(wrap, cells);
      wrap.querySelector(".rb-col").appendChild(cells);
      var fin = document.createElement("section");
      fin.id = "rb-finish";
      fin.className = "rb-finish";
      fin.hidden = true;
      wrap.querySelector(".rb-col").appendChild(fin);
      $("rb-begin").textContent = any ? "Continue where you left off" : "Start step 1";
      $("rb-begin").addEventListener("click", function () {
        brief.open = false;
        var S2 = steps(), k = local("pos_" + ref);
        goStep(any ? (S2[k] && !S2[k].ok ? S2[k] : S2.filter(function (s) { return !s.ok; })[0] || S2[0]) : S2[0]);
      });
      global.addEventListener("scroll", track, { passive: true });
      rail();
      track();
      var pos = local("pos_" + ref);
      if (pos === null || pos === undefined) pos = st.step;
      if (any && pos && S[pos]) setTimeout(function () { goStep(S[pos]); status("Welcome back. You are on step " + (pos + 1) + " of " + S.length + "."); }, 300);
    }).catch(function () {});
  }

  function caseId() { return nb.case || "web01"; }

  function loadPy() {
    if (py) return py;
    status("Starting Python (first run takes a few seconds)…");
    py = new Promise(function (ok, bad) {
      var s = document.createElement("script");
      s.src = PYODIDE + "pyodide.js";
      s.onload = function () { global.loadPyodide({ indexURL: PYODIDE }).then(ok, bad); };
      s.onerror = function () { bad(new Error("Couldn't load Python. Check your connection.")); };
      document.head.appendChild(s);
    });
    py.catch(function () { py = null; });
    return py;
  }

  var pyCase = "";
  function pyReady() {
    return loadPy().then(function (P) {
      var id = caseId();
      if (pyCase === id || !global.AayatVM) return P;
      return global.AayatVM.caseFiles(id).then(function (files) {
        try {
          P.runPython("import shutil\nshutil.rmtree('/home/pyodide/case', ignore_errors=True)");
          Object.keys(files).forEach(function (k) {
            var path = "/home/pyodide/case/" + k;
            P.FS.mkdirTree(path.replace(/\/[^\/]*$/, ""));
            P.FS.writeFile(path, files[k]);
          });
        } catch (e) {}
        pyCase = id;
        return P;
      }, function () { return P; });
    });
  }

  function ran(c) { return c.at ? "ran " + when(c.at) + (c.x ? " · exit " + c.x : "") : ""; }
  function outEl(i) { return document.querySelector('.nb-cell[data-i="' + i + '"] .nb-out') || document.createElement("pre"); }
  function finish(i, c, out, code) {
    c.o = out; c.x = code; c.at = new Date().toISOString();
    var el = outEl(i), m = document.querySelector('.nb-cell[data-i="' + i + '"] .nb-ran');
    el.hidden = false;
    el.textContent = c.o || "(no output)";
    if (cellT0) { c.ms = Date.now() - cellT0; cellT0 = 0; }
    if (PB()) PB().ran(i, c);
    if (m) m.textContent = ran(c);
    if (c.t === "sh") showTip(i, c);
    var mt = document.querySelector('.nb-cell[data-i="' + i + '"] .rb-match');
    if (mt) mt.innerHTML = matchText(c);
    status("Ran cell " + (i + 1) + (code ? " (exit " + code + ")" : "") + ".");
    save();
    rail();
  }

  var shCell = -1, labsOk = false, vmUp = false, cellT0 = 0;

  function PB() { var P = global.AayatPlaybook; return P && P.mounted() ? P : null; }

  function pbMount() {
    var P = global.AayatPlaybook;
    if (!P || space || P.mounted()) return;
    P.mount({
      root: ROOT,
      nb: function () { return nb; },
      ref: function () { return ref; },
      save: function () { save(); },
      redraw: draw,
      email: email,
      rpc: rpc,
      caseId: function () { return nb.case || ""; },
      vmUp: function () { return vmUp; },
      stop: stopSh,
      lockHtml: lockHtml,
      addCell: function (t, src) { nb.cells.push({ t: t, s: src }); draw(); save(); },
      showCell: function (i) {
        var el = document.querySelector('.nb-cell[data-i="' + i + '"]');
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      },
      adopt: function (r, data) {
        local(r, data);
        dirty = false;
        var go = function () { location.search = "?ref=" + encodeURIComponent(r); };
        if (email()) rpc("api_notebook_save", { p_ref: r, p_data: data }).then(go, go); else go();
      },
      shell: function (cmd, opts, started) {
        var V = global.AayatVM;
        return hasLabs().then(function (yes) {
          if (!yes) { var e = new Error("Linux commands come with Labs."); e.locked = true; throw e; }
          if (!V) throw new Error("Linux didn't load. Reload the page.");
          return V.installCase(caseId(), function (t) { status(t); });
        }).then(function () {
          vmUp = true;
          return global.AayatPlaybook.install(V);
        }).then(function () {
          if (started) started();
          return V.shell(cmd, opts || undefined);
        });
      }
    });
  }

  function hasLabs() {
    var P = global.Paywall;
    if (labsOk) return Promise.resolve(true);
    if (/^sem-/.test(nb.case || "")) return seminarLab().then(function (yes) { return (labsOk = yes); });
    if (!P || P.has("labs")) return Promise.resolve(labsOk = true);
    var labs = email() ? rpc("api_my_access").then(function (a) { return !!(a && a.labs); }, function () { return false; }) : Promise.resolve(false);
    return labs.then(function (yes) { return (labsOk = yes); });
  }

  function seminarId() {
    if (!/^sem-/.test(nb.case || "") || !global.AayatVM) return Promise.resolve(0);
    return global.AayatVM.manifest(nb.case).then(function (m) { return +m.seminarId || 0; }, function () { return 0; });
  }

  function seminarLab() {
    if ((global.APCYBER_PAYWALL || {}).enabled === false || (guide && guide.free)) return Promise.resolve(true);
    return (guide && guide.seminarId ? Promise.resolve(+guide.seminarId) : seminarId()).then(function (id) {
      return id ? rpc("api_seminar_lab", { p_id: id }).then(function (r) { return !!(r && r.access); }) : false;
    }).catch(function () { return false; });
  }

  function lockHtml() {
    var id = guide && guide.seminarId;
    return id ? 'This lab comes with the seminar. <a href="' + ROOT + "seminars.html?id=" + id + '">Unlock the seminar</a> with tickets, or <a href="' + ROOT + 'store.html#seminars">subscribe to all seminars</a>.'
      : 'Linux cells run with <a href="' + ROOT + 'store.html#labs">Labs</a>. Notes and Python cells work for everyone.';
  }

  function stopSh() { if (global.AayatVM) global.AayatVM.stop(); }

  function runSh(i) {
    var c = nb.cells[i], el = outEl(i), V = global.AayatVM, tick = null, t0 = Date.now();
    el.hidden = false;
    el.textContent = vmUp ? "Running…" : "Starting Linux…";
    var tipEl = document.querySelector('.nb-cell[data-i="' + i + '"] .rb-tip');
    if (tipEl) tipEl.hidden = true;
    function stopTick() { if (tick) { clearInterval(tick); tick = null; } }
    return hasLabs().then(function (yes) {
      if (!yes) {
        el.innerHTML = lockHtml();
        return;
      }
      if (!V) throw new Error("Linux didn't load. Reload the page.");
      if (!vmUp) {
        el.innerHTML = '<span class="rb-boot"><span class="rb-bootmsg">Starting the lab Linux (about 20 s the first time)…</span>' +
          '<span class="rb-bootbar"><i></i></span><small class="rb-bootsec">0 s</small></span>';
        tick = setInterval(function () {
          var s = Math.round((Date.now() - t0) / 1000), b = el.querySelector(".rb-bootbar i"), n = el.querySelector(".rb-bootsec");
          if (b) b.style.width = Math.min(96, 100 * (1 - Math.exp(-s / 12))) + "%";
          if (n) n.textContent = s + " s" + (s > 45 ? " · still going: slow connections can take a minute" : "");
        }, 500);
      }
      return V.installCase(caseId(), function (t) {
        status(t);
        var b = el.querySelector(".rb-bootmsg");
        if (b && t) b.textContent = /case files/i.test(t) ? "Copying the case evidence and network tools into Linux…" : "Starting the lab Linux (about 20 s the first time)…";
      }).then(function () {
        return PB() ? PB().install(V) : null;
      }).then(function () {
        stopTick();
        vmUp = true;
        cellT0 = Date.now();
        status("Linux is running. Case files are in ~/case; nmap, curl, tshark and dig reach the case network.");
        outEl(i).textContent = "Running… (press Stop to interrupt)";
        shCell = i;
        var b = document.querySelector('.nb-cell[data-i="' + i + '"] [data-run]');
        if (b) b.innerHTML = "&#9632; Stop";
        return V.shell(c.r && norm(c.s) === norm(c.a) ? "aayat-replay --id " + c.r : c.s);
      }).then(function (r) {
        shCell = -1;
        var b = document.querySelector('.nb-cell[data-i="' + i + '"] [data-run]');
        if (b) b.innerHTML = "&#9654; Run";
        finish(i, c, r.out, r.code);
      });
    }).catch(function (e) { stopTick(); shCell = -1; outEl(i).textContent = e.message; });
  }

  function run(i) { return nb.cells[i].t === "sh" ? runSh(i) : runPy(i); }

  function runPy(i) {
    var c = nb.cells[i];
    var el = outEl(i);
    el.hidden = false; el.textContent = "Running…";
    return pyReady().then(function (P) {
      var out = [], code = 0;
      cellT0 = Date.now();
      P.setStdout({ batched: function (s) { out.push(s); } });
      P.setStderr({ batched: function (s) { out.push(s); } });
      return P.loadPackagesFromImports(c.s).then(function () { return P.runPythonAsync(c.s); }).then(function (r) {
        if (r !== undefined && r !== null) out.push(String(r));
      }, function (e) { code = 1; out.push(String(e.message || e).split("\n").slice(-6).join("\n")); }).then(function () {
        finish(i, c, out.join("\n"), code);
      });
    }).catch(function (e) { el.textContent = e.message; });
  }

  var ops = {
    text: function (i, v) { nb.cells[i].s = v; save(); },
    remove: function (i) { nb.cells.splice(i, 1); draw(); save(); },
    move: function (i, d) { nb.cells.splice(i + d, 0, nb.cells.splice(i, 1)[0]); draw(); save(); },
    add: function (t) { nb.cells.push({ t: t, s: "", edit: true }); draw(); save(); }
  };
  function add(t) {
    ops.add(t);
    setTimeout(function () {
      var cells = document.querySelectorAll(".nb-cell"), last = cells[cells.length - 1];
      if (!last) return;
      var cm = last.querySelector(".CodeMirror");
      if (cm && cm.CodeMirror) cm.CodeMirror.focus();
      else if (last.querySelector("textarea")) last.querySelector("textarea").focus();
    }, 0);
  }

  function codeBookUrl() {
    var a = map().atoms[ref];
    return a ? ROOT + "teacher/" + a.href.replace(/index\.html$/, "") + ref + "-student.ipynb" : "";
  }

  function loadBook() {
    var u = codeBookUrl();
    if (!u) return Promise.resolve();
    status("Loading the code book…");
    return fetch(u).then(function (r) { if (!r.ok) throw new Error("No code book for this lesson yet."); return r.json(); }).then(function (j) {
      var cells = (j.cells || []).map(fromIpynb).filter(function (c) { return c.s.trim(); });
      nb.cells = nb.cells.concat(cells);
      if (!nb.title) nb.title = ref + " code book";
      $("nb-title").value = nb.title;
      draw(); save(true);
      status("Code book loaded. Your edits save as you go.");
    }).catch(function (e) { status(e.message); });
  }

  function importNb() {
    var f = $("nb-file").files[0];
    if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var j = JSON.parse(r.result);
        var cells = (j.cells || []).map(fromIpynb).filter(function (c) { return c.s.trim(); });
        nb.cells = nb.cells.concat(cells);
        draw(); save(true);
        status("Imported " + cells.length + " cells from " + f.name + ".");
      } catch (e) { status("That file isn't a notebook (.ipynb)."); }
      $("nb-file").value = "";
    };
    r.readAsText(f);
  }

  function download() {
    var j = { nbformat: 4, nbformat_minor: 5, metadata: { kernelspec: { name: "python3", display_name: "Python 3", language: "python" } },
      cells: nb.cells.map(function (c) {
        if (c.t === "md") return { cell_type: "markdown", metadata: {}, source: c.s };
        return { cell_type: "code", metadata: c.t === "sh" ? { aayat: "sh", ran: c.at || null } : { ran: c.at || null }, execution_count: null,
          outputs: c.o ? [{ output_type: "stream", name: "stdout", text: c.o }] : [], source: c.t === "sh" ? "%%bash\n" + c.s : c.s };
      }) };
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(j, null, 1)], { type: "application/x-ipynb+json" }));
    a.download = (ref || "notebook") + ".ipynb";
    a.click();
  }

  function ago(iso) {
    var d = (Date.now() - new Date(iso).getTime()) / 1000;
    if (d < 90) return "just now";
    if (d < 3600) return Math.round(d / 60) + " minutes ago";
    if (d < 86400) return Math.round(d / 3600) + " hour" + (d < 5400 ? "" : "s") + " ago";
    if (d < 86400 * 7) return Math.round(d / 86400) + " day" + (d < 129600 ? "" : "s") + " ago";
    return new Date(iso).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
  }

  function listPage() {
    $("nb-editor").hidden = true;
    $("nb-index").hidden = false;
    var M = map();
    $("nb-lesson").innerHTML = M.units.map(function (u) {
      return '<optgroup label="Unit ' + u.n + '">' + u.topics.map(function (t) {
        return M.topics[t].atoms.map(function (a) { return '<option value="' + a + '">' + esc(a + " " + M.atoms[a].title) + "</option>"; }).join("");
      }).join("") + "</optgroup>";
    }).join("");
    $("nb-open").addEventListener("click", function () { location.search = "?ref=" + encodeURIComponent($("nb-lesson").value); });
    $("nb-openbook").addEventListener("click", function () { location.search = "?ref=" + encodeURIComponent($("nb-lesson").value) + "&book=1"; });
    $("nb-new").addEventListener("click", function () { location.search = "?ref=my-" + Date.now().toString(36); });
    $("nb-runbook").addEventListener("click", function () { $("nb-cases-h").scrollIntoView({ behavior: "smooth" }); });
    if (global.AayatVM) global.AayatVM.cases().then(function (list) {
      $("nb-cases").innerHTML = list.filter(function (c) { return !c.seminarId; }).map(function (c) {
        var mine = local("case_" + c.id);
        return '<article class="nb-case"><div class="nb-casehead"><span class="nb-sk">' + esc(c.kicker || "Incident") +
          (c.teacher ? ' <span class="rb-teacher">Made by your teacher</span>' : "") + "</span>" +
          '<span class="nb-units">' + ((c.units || []).length > 1 ? "Units " + c.units.join(" &amp; ") : "Unit " + (c.units || [""])[0]) + "</span></div>" +
          "<h3>" + esc(c.title) + "</h3><p>" + esc(c.summary) + "</p>" +
          '<div class="nb-tags">' + (c.tools || []).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</div>" +
          '<div class="nb-casefoot"><small>' + esc(c.level || "") + (c.minutes ? " &middot; about " + c.minutes + " min" : "") + "</small>" +
          (mine ? '<span class="rb-casebtns"><a class="btn" href="?ref=rb-' + Date.now().toString(36) + "&runbook=" + encodeURIComponent(c.id) + '">New copy</a> ' +
            '<a class="btn dark" href="?ref=' + encodeURIComponent(mine) + '">Continue &rarr;</a></span>'
            : '<a class="btn dark" href="?ref=rb-' + Date.now().toString(36) + "&runbook=" + encodeURIComponent(c.id) + '">Start &rarr;</a>') + "</div></article>";
      }).join("");
    }, function (e) { $("nb-cases").innerHTML = '<p class="nb-empty">Couldn\'t load the cases: ' + esc(e.message) + "</p>"; });
    if (!email()) {
      $("nb-mine").innerHTML = '<div class="nb-none"><b>Sign in to see your notebooks.</b><p>Notebooks you start without signing in are kept in this browser only.</p>' +
        '<button class="btn" id="nb-signin">Sign in</button></div>';
      $("nb-signin").addEventListener("click", function () { if (global.Identity) global.Identity.open({}, function () { location.reload(); }); });
      return;
    }
    $("nb-mine").innerHTML = '<p class="nb-empty">Loading…</p>';
    rpc("api_notebook_list").then(function (list) {
      list = list.filter(function (n) { return n.ref !== "toolkit" && !/^bench-/.test(n.ref); });
      $("nb-mine").innerHTML = list.length ? '<div class="nb-cards">' + list.map(function (n) {
        var a = M.atoms[n.ref], k = /^rb-/.test(n.ref) ? "Runbook" : /^premium-/.test(n.ref) ? "Labs notebook" : a ? "Lesson " + n.ref : "Notebook";
        return '<a class="nb-card" href="?ref=' + encodeURIComponent(n.ref) + '"><span class="nb-ck">' + esc(k) + "</span>" +
          "<b>" + esc(n.title || (a ? a.title : n.ref)) + '</b><span class="nb-cd">Edited ' + ago(n.updated) + "</span></a>";
      }).join("") + "</div>" : '<div class="nb-none"><b>No notebooks yet.</b><p>Start one above. It saves to your account as you type.</p></div>';
    }).catch(function (e) { $("nb-mine").textContent = e.message; });
  }

  function editor(initial, crumb) {
    $("nb-index").hidden = true;
    $("nb-editor").hidden = false;
    var a = map().atoms[ref];
    $("nb-crumb").innerHTML = crumb || '<a href="notebook.html">My notebooks</a>' + (a ? ' &middot; <a href="' + ROOT + a.href + '">Lesson ' + esc(ref) + "</a>" : "");
    $("nb-book").hidden = !a;
    $("nb-title").addEventListener("input", function () { save(); });
    $("nb-addmd").addEventListener("click", function () { add("md"); });
    $("nb-addpy").addEventListener("click", function () { add("py"); });
    $("nb-addsh").addEventListener("click", function () { add("sh"); });
    $("nb-runall").addEventListener("click", function () {
      var p = Promise.resolve();
      nb.cells.forEach(function (c, i) { if (c.t !== "md") p = p.then(function () { return run(i); }); });
    });
    $("nb-book").addEventListener("click", loadBook);
    $("nb-lab").href = a ? labUrl(ref) : ROOT + "lab/lab/index.html";
    $("nb-import").addEventListener("click", function () { $("nb-file").click(); });
    $("nb-file").addEventListener("change", importNb);
    $("nb-dl").addEventListener("click", download);
    global.addEventListener("beforeunload", function (e) { if (dirty) { save(true); e.preventDefault(); } });
    var start = function (d) {
      nb = d && d.cells ? { title: d.title || "", cells: d.cells, case: d.case || "", rb: d.rb || undefined, pb: d.pb || undefined } : { title: a ? ref + " " + a.title : "My notebook", cells: [] };
      if (!nb.rb) delete nb.rb;
      if (!nb.pb) delete nb.pb;
      $("nb-title").value = nb.title;
      pbMount();
      draw();
      if (nb.case && nb.cells.length) { local("case_" + nb.case, ref); enterGuide(nb.case); }
      if (q.get("runbook") && !nb.cells.length && global.AayatVM) {
        var want = q.get("runbook") === "1" ? "web01" : q.get("runbook");
        status("Loading the case…");
        global.AayatVM.manifest(want).then(function (m) {
          nb.case = m.id;
          nb.title = (m.titlePrefix || "Incident runbook: " + m.title) + ", " + new Date().toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
          nb.cells = m.template.map(function (c) {
            var o = { t: c.t, s: c.s };
            if (c.e !== undefined) o.e = c.e;
            if (c.r) o.r = c.r;
            if (c.a) o.a = c.a;
            if (c.k) o.k = c.k;
            return o;
          });
          gst().started = new Date().toISOString();
          local("case_" + m.id, ref);
          $("nb-title").value = nb.title;
          draw(); save(true);
          enterGuide(m.id);
          status("Runbook ready. Read the briefing, then work down the steps; outputs and answers save with it.");
        }).catch(function (e) { status("Couldn't load that case: " + e.message); });
      } else if (q.get("book") && !nb.cells.some(function (c) { return c.t === "py"; })) loadBook();
      else status(email() ? "Saved to your account as you type." : "Sign in to keep this notebook in your account.");
    };
    if (initial && initial.teacher) start(initial);
    else if (email()) rpc("api_notebook_get", { p_ref: ref }).then(function (d) { start(d && d.cells ? d : local(ref) || initial); }, function () { start(local(ref) || initial); });
    else start(local(ref) || initial);
  }

  function premiumBoot() {
    var crumb = '<a href="' + ROOT + 'labs.html">Labs</a> &middot; <a href="' + ROOT + "labs.html?id=" + premium + '">Back to the lab page</a>';
    Promise.all([rpc("api_whoami").catch(function () { return {}; }), rpc("api_premium_get", { p_id: +premium })]).then(function (r) {
      var who = r[0] || {}, d = r[1];
      if (!d || !d.ok) {
        $("nb-index").hidden = false;
        $("nb-index").innerHTML = "<h1>" + esc((d && d.title) || "Notebook") + "</h1><p>" + esc((d && d.error) || "Not found.") + "</p>" +
          (d && d.locked ? '<p><a class="btn dark" href="' + ROOT + 'store.html#labs">Get Labs</a> <a class="btn" href="' + ROOT + 'store.html#redeem">I have a code</a></p>' : "") +
          (email() ? "" : '<p><button class="btn" id="nb-pw-signin">Sign in</button></p>');
        var b = $("nb-pw-signin");
        if (b) b.addEventListener("click", function () { if (global.Identity) global.Identity.open({}, function () { location.reload(); }); });
        return;
      }
      var item = d.item, data = item.data && item.data.cells ? item.data : { title: item.title, cells: [] };
      data = { title: data.title || item.title, cells: data.cells.map(function (c) { return { t: c.t, s: c.s }; }), teacher: !!who.teacher };
      if (who.teacher) {
        ref = "";
        save = function (now) {
          dirty = true;
          clearTimeout(timer);
          timer = setTimeout(function () {
            nb.title = $("nb-title").value;
            status("Saving to the database…");
            rpc("api_teacher_premium_save", { p: { id: +premium, kind: "notebook", title: nb.title || item.title,
              data: { title: nb.title, cells: nb.cells.map(function (c) { return { t: c.t, s: c.s }; }) } } }).then(function (r) {
              if (!r.ok) throw new Error(r.error);
              dirty = false;
              status("Saved for Labs students · " + new Date().toLocaleTimeString());
            }).catch(function (e) { status("Not saved: " + e.message); });
          }, now ? 0 : 1500);
        };
        editor(data, crumb + " &middot; <b>Teacher: editing the Labs copy</b>");
      } else {
        ref = "premium-" + premium;
        editor(data, crumb + " &middot; Your own copy, saved to your account");
      }
    }).catch(function (e) { status(e.message); });
  }

  function boot() {
    if (!$("nb-app")) return;
    document.querySelectorAll("[data-add]").forEach(function (b) { b.addEventListener("click", function () { add(b.getAttribute("data-add")); }); });
    if (!space && (premium || ref)) loadCM();
    if (premium) premiumBoot(); else if (space) liveEditor(); else if (ref) editor(); else listPage();
    if (q.get("demo") && q.get("runbook")) {
      ["demo-cursor.js", "demo.js"].forEach(function (f) {
        var d = document.createElement("script");
        d.async = false;
        d.src = ROOT + "assets/theme/" + f;
        document.body.appendChild(d);
      });
    }
  }
  if (document.readyState === "complete") boot();
  else global.addEventListener("load", boot);
})(window);
