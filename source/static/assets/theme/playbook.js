(function (global) {
  "use strict";

  var TAGS = [["finding", "Finding"], ["ioc", "Indicator"], ["question", "Question"], ["todo", "To do"]];
  var TOOLS = ["ls", "cat", "head", "tail", "grep", "awk", "sed", "sort", "uniq", "cut", "wc", "find", "sha256sum", "base64", "tar", "strings", "file", "xxd", "tr",
    "nmap", "curl", "wget", "tshark", "dig", "nslookup", "host", "whois", "ping", "traceroute", "nc", "ssh", "openssl", "nikto", "gobuster"];
  var LOG_MAX = 100, LOG_OUT = 800, RENDER_MAX = 3000, LOG_LINES = 5000;

  var kitPaint = 0, BUILTIN = [], GROUPS = [], kitReady = null, H = null, dock = null, mine = [], folder = null, folderState = "", wsTimer = null, tab = "term", open = false, installedKey = "", files = null, history = [], histAt = -1, cwd = "~/case", busy = false;
  var logFile = "", logFilter = "", logOnly = "", openScript = "", openRun = -1, noteFilter = "";

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function ls(k, v) {
    try {
      if (v === undefined) return JSON.parse(localStorage.getItem("aayat_pb_" + k) || "null");
      localStorage.setItem("aayat_pb_" + k, JSON.stringify(v));
    } catch (e) { return null; }
    return null;
  }
  function nowIso() { return new Date().toISOString(); }
  function clock(iso) { return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }); }
  function secs(ms) { return ms == null ? "" : ms < 1000 ? ms + " ms" : (ms / 1000).toFixed(1) + " s"; }
  function uid() { return Math.random().toString(36).slice(2, 10); }
  function pb() {
    var n = H.nb();
    if (!n.pb) n.pb = { notes: [], log: [] };
    if (!n.pb.notes) n.pb.notes = [];
    if (!n.pb.log) n.pb.log = [];
    if (!n.pb.tools) n.pb.tools = {};
    return n.pb;
  }
  function allScripts() { return BUILTIN.concat(mine); }
  function srcOf(s) { return Array.isArray(s.src) ? s.src.join("\n") : String(s.src || ""); }

  function hlShell(code) {
    var re = /(#[^\n]*)|('[^']*'|"(?:[^"\\]|\\.)*")|(\$\{[^}]*\}|\$\(|\$[A-Za-z_0-9?@#]+)|(\s--?[A-Za-z][\w-]*)|(\|\||&&|[|;<>]+)|\b(if|then|else|elif|fi|for|while|do|done|case|esac|in|function|export|return|exit)\b|\b(tk-[a-z0-9-]+)\b/g;
    var out = "", last = 0, m, s = String(code || "");
    while ((m = re.exec(s))) {
      if (m[0] === "") { re.lastIndex++; continue; }
      out += esc(s.slice(last, m.index));
      var cls = m[1] ? "c" : m[2] ? "s" : m[3] ? "v" : m[4] ? "f" : m[5] ? "o" : m[6] ? "k" : "t";
      out += '<span class="pb-h-' + cls + '">' + esc(m[0]) + "</span>";
      last = m.index + m[0].length;
    }
    return out + esc(s.slice(last));
  }

  var LOG_RE = /(?:[0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}|(\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?Z?|\b\d{2}\/[A-Z][a-z]{2}\/\d{4}:\d{2}:\d{2}:\d{2}(?: [+-]\d{4})?|\b[A-Z][a-z]{2} +\d{1,2} \d{2}:\d{2}:\d{2}|\b\d{2}:\d{2}:\d{2}\b)|((?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2}|:\d{1,5})?)|(https?:\/\/[^\s"'<>]+)|(\b[a-f0-9]{32,64}\b)|\b(FAIL(?:ED|URE)?|Failed|failed|ERROR|Error|error|DENIED|Denied|denied|DENY|BLOCK(?:ED)?|CRITICAL|ALERT|MALICIOUS|KNOWN BAD|Invalid|invalid|unauthorized|Unauthorized|encrypted)\b|\b(OK|Accepted|accepted|ALLOW(?:ED)?|SUCCESS|Success|success)\b|("(?:GET|POST|PUT|DELETE|HEAD|PATCH) [^"]*")|(\b[a-z_]+=)/g;

  function hlLog(line) {
    var out = "", last = 0, m, s = String(line);
    LOG_RE.lastIndex = 0;
    while ((m = LOG_RE.exec(s))) {
      out += esc(s.slice(last, m.index));
      var cls = m[1] ? "time" : m[2] ? "ip" : m[3] ? "url" : m[4] ? "hash" : m[5] ? "bad" : m[6] ? "good" : m[7] ? "req" : m[8] ? "key" : "hash";
      var pick = m[2] || m[3] || m[4];
      out += '<span class="pb-t-' + cls + '"' + (pick ? ' data-tok="' + esc(String(pick).replace(/:\d+$/, "")) + '"' : "") + ">" + esc(m[0]) + "</span>";
      last = m.index + m[0].length;
    }
    return out + esc(s.slice(last));
  }
  var BAD_LINE = /\b(fail(ed|ure)?|error|denied|deny|blocked|critical|alert|malicious|known bad|invalid|unauthori[sz]ed)\b|" (401|403|500) /i;

  function noteBlock(n) {
    return '<span class="pb-ann" data-note="' + esc(n.id) + '"><b>' + esc(tagName(n.tag)) + ".</b> " + esc(n.note || "(no note)") + "</span>";
  }
  function tagName(t) { var x = TAGS.filter(function (g) { return g[0] === t; })[0]; return x ? x[1] : "Note"; }

  function linesHtml(text, marks) {
    var lines = String(text).split("\n");
    if (lines.length > RENDER_MAX) return '<span class="pb-plain">' + esc(text) + "</span>";
    var used = {};
    return lines.map(function (l, i) {
      var hit = (marks || []).filter(function (n) { return n.quote === l && !used[n.id] && (used[n.id] = 1); });
      return '<span class="pb-l' + (BAD_LINE.test(l) ? " pb-bad" : "") + (hit.length ? " pb-marked" : "") + '" data-n="' + (i + 1) + '">' + (hlLog(l) || " ") + "</span>" + hit.map(noteBlock).join("");
    }).join("");
  }

  function cellOf(k) {
    var cells = H.nb().cells;
    for (var i = 0; i < cells.length; i++) if (cells[i].k === k) return i;
    return -1;
  }
  function keyOf(c) { if (!c.k) c.k = uid(); return c.k; }

  function renderOut(el, c) {
    if (!el || !H || !c) return;
    if (!c.o && !c.at) return;
    var marks = c.k ? pb().notes.filter(function (n) { return n.src === "out" && n.cell === c.k; }) : [];
    var end = c.at ? '<span class="pb-end ' + (c.x ? "pb-end-bad" : "pb-end-ok") + '">' + (c.x ? "exit " + c.x : "exit 0") + (c.ms != null ? " in " + secs(c.ms) : "") + "</span>" : "";
    el.classList.add("pb-out");
    el.innerHTML = (c.o ? linesHtml(c.o, marks) : '<span class="pb-plain">(no output)</span>') + end;
  }

  function decorateCode(el, c) {
    var w = el.querySelector(".CodeMirror"), cm = w && w.CodeMirror;
    if (!cm) return;
    cm.setOption("gutters", ["CodeMirror-linenumbers"]);
    cm.on("gutterClick", function (ed, line, gutter, e) {
      compose({ src: "code", cell: keyOf(c), quote: ed.getLine(line), line: line + 1 }, e);
    });
    if (!c.k) return;
    pb().notes.filter(function (n) { return n.src === "code" && n.cell === c.k; }).forEach(function (n) {
      for (var i = 0; i < cm.lineCount(); i++) {
        if (cm.getLine(i) === n.quote) {
          cm.addLineClass(i, "background", "pb-cm-marked");
          var d = document.createElement("div");
          d.innerHTML = noteBlock(n);
          cm.addLineWidget(i, d.firstChild);
          break;
        }
      }
    });
  }

  function toolSteps() {
    var T = global.AayatTools;
    if (!T) return;
    document.querySelectorAll("#nb-cells .tool-step:not([data-on])").forEach(function (el, n) {
      var cell = el.closest(".nb-cell"), c = cell && H.nb().cells[+cell.getAttribute("data-i")], def = T.get(el.getAttribute("data-tool"));
      if (!c || !def) return;
      el.setAttribute("data-on", "");
      if (global.AayatLabLocked) { el.innerHTML = '<div class="tl-lock">' + global.AayatLabLocked + "</div>"; return; }
      var all = cell.querySelectorAll(".tool-step"), key = keyOf(c) + ":" + Array.prototype.indexOf.call(all, el);
      def.mount(el, {
        state: T.parse(el.getAttribute("data-state")) || {},
        saved: pb().tools[key] || null,
        files: loadFiles,
        net: netFile,
        remember: function (v) { pb().tools[key] = v; H.save(); }
      });
    });
  }
  function consoleTools() {
    var T = global.AayatTools;
    if (!T) return;
    var before = dock.querySelector('[data-tab="runs"]'), kept = {};
    function ctxFor(def) {
      return {
        state: {},
        saved: kept[def.id] || null,
        files: loadFiles,
        net: netFile,
        remember: function (v) { kept[def.id] = v; },
        recordLabel: "Add to notebook",
        record: function (state, text) {
          H.nb().cells.push({ t: "md", s: text + "\n\n" + T.fence(def.id, state), id: uid() });
          H.save();
          H.redraw();
        }
      };
    }
    function tabButton(k, title) {
      var b = document.createElement("button");
      b.setAttribute("role", "tab");
      b.setAttribute("data-tab", k);
      b.textContent = title;
      before.parentNode.insertBefore(b, before);
    }
    var all = T.list().filter(function (d) { return d.console; });
    all.filter(function (d) { return !d.group; }).forEach(function (def) {
      var k = "tool-" + def.id;
      PANES[k] = function (p) {
        var ready = H.caseId() ? "case" : "empty";
        if (p.getAttribute("data-on") === ready) return;
        p.setAttribute("data-on", ready);
        T.access().then(function (ok) { if (ok) def.mount(p, ctxFor(def)); else p.innerHTML = T.lockHtml(""); });
      };
      tabButton(k, def.title);
    });
    var grouped = all.filter(function (d) { return d.group; });
    if (!grouped.length) return;
    PANES["tool-more"] = function (p) {
      var ready = H.caseId() ? "case" : "empty";
      if (p.getAttribute("data-on") === ready) return;
      p.setAttribute("data-on", ready);
      function menu() {
        var groups = (T.groups || []).concat(grouped.map(function (d) { return d.group; }))
          .filter(function (g, i, a) { return a.indexOf(g) === i && grouped.some(function (d) { return d.group === g; }); });
        p.innerHTML = '<div class="tl-pick">' + groups.map(function (g) {
          return "<h4>" + esc(g) + "</h4>" + grouped.filter(function (d) { return d.group === g; }).map(function (d) {
            return '<button type="button" data-more="' + esc(d.id) + '">' + esc(d.title) + "</button>";
          }).join("");
        }).join("") + "</div>";
      }
      p.addEventListener("click", function (e) {
        var b = e.target.closest("[data-more],[data-more-back]");
        if (!b || !p.contains(b)) return;
        if (b.hasAttribute("data-more-back")) { menu(); return; }
        var def = T.get(b.getAttribute("data-more"));
        if (!def) return;
        p.innerHTML = '<button type="button" class="tl-back" data-more-back>&larr; All tools</button><div></div>';
        def.mount(p.lastChild, ctxFor(def));
      });
      T.access().then(function (ok) { if (ok) menu(); else p.innerHTML = T.lockHtml(""); });
    };
    tabButton("tool-more", "More tools");
  }
  function decorate() {
    if (!H || !dock) return;
    toolSteps();
    if (open && tab.indexOf("tool-") === 0) paint();
    document.querySelectorAll("#nb-cells .nb-code").forEach(function (el) {
      var c = H.nb().cells[+el.getAttribute("data-i")];
      if (!c) return;
      var out = el.querySelector(".nb-out");
      if (out && !out.hidden) renderOut(out, c);
      decorateCode(el, c);
      var bar = el.querySelector(".nb-bar");
      if (bar && c.t === "sh" && !bar.querySelector("[data-pbsave]")) {
        var b = document.createElement("button");
        b.className = "btn pb-savebtn";
        b.setAttribute("data-pbsave", "");
        b.textContent = "Save to toolkit";
        b.addEventListener("click", function () { editScript({ name: "", what: "", src: c.s, custom: true }); });
        var run = bar.querySelector("[data-run]");
        if (run) bar.insertBefore(b, run); else bar.appendChild(b);
      }
    });
  }

  function ran(i, c, source) {
    if (!H || !dock) return;
    renderOut(document.querySelector('.nb-cell[data-i="' + i + '"] .nb-out'), c);
    addRun({ src: source || "Cell " + (i + 1), cmd: c.s, code: c.x, ms: c.ms, out: c.o });
  }
  function addRun(r) {
    var log = pb().log;
    r.at = nowIso();
    r.out = String(r.out || "").slice(0, LOG_OUT);
    log.push(r);
    if (log.length > LOG_MAX) log.splice(0, log.length - LOG_MAX);
    syncBadges();
    if (open && tab === "runs") paint();
  }

  function composer() {
    var c = $("pb-compose");
    if (c) return c;
    c = document.createElement("form");
    c.id = "pb-compose";
    c.className = "pb-compose";
    c.hidden = true;
    document.body.appendChild(c);
    return c;
  }
  function compose(draft, e) {
    var c = composer();
    c.innerHTML = '<label class="pb-cq-l" for="pb-cq">Marked line</label>' +
      (draft.quote != null && draft.src !== "free" ? '<div class="pb-cq"><mark>' + esc(draft.quote || " ") + "</mark></div>" : '<input id="pb-cq" class="pb-cqi" placeholder="Paste a line or indicator (optional)">') +
      '<label for="pb-ct">Your note</label><textarea id="pb-ct" rows="3" placeholder="What does this line tell you?"></textarea>' +
      '<div class="pb-ctags" role="radiogroup" aria-label="Kind of note">' + TAGS.map(function (t, i) {
        return '<label><input type="radio" name="pb-tag" value="' + t[0] + '"' + (i === 0 ? " checked" : "") + "> " + t[1] + "</label>";
      }).join("") + '</div><div class="pb-cbtns"><button type="button" class="btn" id="pb-cx">Cancel</button><button class="btn dark">Save note</button></div>';
    c.hidden = false;
    var w = c.offsetWidth, h = c.offsetHeight, x = e && e.clientX != null ? e.clientX + 12 : innerWidth / 2 - w / 2, y = e && e.clientY != null ? e.clientY + 12 : innerHeight / 2 - h / 2;
    c.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + "px";
    c.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + "px";
    var t = $("pb-ct");
    t.focus();
    function done() { c.hidden = true; }
    $("pb-cx").addEventListener("click", done);
    c.onkeydown = function (ev) {
      if (ev.key === "Escape") done();
      if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); c.requestSubmit(); }
    };
    c.onsubmit = function (ev) {
      ev.preventDefault();
      var tag = c.querySelector('input[name="pb-tag"]:checked').value, q = $("pb-cq");
      pb().notes.push({ id: uid(), src: draft.src, cell: draft.cell || "", file: draft.file || "", line: draft.line || 0,
        quote: q ? q.value : draft.quote, note: t.value.trim(), tag: tag, at: nowIso() });
      done();
      H.save();
      H.redraw();
      syncBadges();
      if (open && (tab === "notes" || tab === "logs")) paint();
    };
  }

  function bindOutClicks() {
    document.addEventListener("click", function (e) {
      var l = e.target.closest && e.target.closest(".pb-out .pb-l");
      if (!l || e.target !== l || e.offsetX > 42) return;
      var cellEl = l.closest(".nb-cell");
      if (!cellEl) return;
      var c = H.nb().cells[+cellEl.getAttribute("data-i")];
      if (c) compose({ src: "out", cell: keyOf(c), quote: l.textContent === " " ? "" : l.textContent, line: +l.getAttribute("data-n") }, e);
    });
  }

  function quoteArg(v) { return /^[\w.\/:@%+=,-]+$/.test(v) ? v : "'" + String(v).replace(/'/g, "'\\''") + "'"; }

  function installScript() {
    var parts = ["mkdir -p /usr/local/bin"];
    allScripts().forEach(function (s) {
      var eof = "TK_EOF_" + s.name.replace(/\W/g, "_");
      parts.push("cat > /usr/local/bin/" + s.name + " <<'" + eof + "'\n#!/bin/sh\n" + srcOf(s) + "\n" + eof);
    });
    var help = allScripts().map(function (s) { return s.name + "|" + (s.what || s.title || ""); }).join("\n");
    parts.push("cat > /usr/local/bin/tk-help <<'TK_EOF_HELP'\n#!/bin/sh\necho 'Your toolkit. Type a command with no details to see what it needs.'\nwhile IFS='|' read -r a b; do printf '%-18s %s\\n' \"$a\" \"$b\"; done <<'TK_LIST'\n" + help + "\nTK_LIST\nTK_EOF_HELP");
    parts.push("chmod +x /usr/local/bin/tk-*");
    return parts.join("\n");
  }
  function install(V) {
    return loadKit().then(function () {
      var script = installScript();
      if (installedKey === script) return null;
      return V.shell(script, { hide: true }).then(function () { installedKey = script; });
    });
  }
  function loadKit() {
    if (kitReady) return kitReady;
    kitReady = fetch(H.root + "assets/toolkit/scripts.json").then(function (r) {
      if (!r.ok) throw new Error("The toolkit didn't load.");
      return r.json();
    }).then(function (d) {
      BUILTIN = d.scripts || [];
      GROUPS = (d.groups || []).concat(["My scripts"]);
    }).catch(function () { BUILTIN = []; GROUPS = ["My scripts"]; });
    return kitReady;
  }

  function netFile(name) {
    var id = H.caseId();
    return id && global.AayatVM && global.AayatVM.netFile ? global.AayatVM.netFile(id, name) : null;
  }
  function loadFiles() {
    if (files) return files;
    var id = H.caseId();
    if (!id || !global.AayatVM) return Promise.resolve({});
    files = global.AayatVM.caseFiles(id).then(function (all) {
      var out = {};
      Object.keys(all).forEach(function (k) {
        var v = all[k];
        if (typeof v === "string" && v.indexOf("\u0000") < 0) out[k] = v;
      });
      return out;
    }).catch(function () { files = null; return {}; });
    return files;
  }

  function defaultFor(a, names) {
    if (a.d != null) return a.d;
    if (a.kind === "pcap") return names.filter(function (f) { return /\.pcap$/.test(f); })[0] || "capture.pcap";
    if (a.kind === "log") return names.filter(function (f) { return /\.log$/.test(f); })[0] || names[0] || "";
    return "";
  }

  function term() { return $("pb-scroll"); }
  function termPrint(html, cls) {
    var t = term();
    if (!t) return;
    var d = document.createElement("div");
    if (cls) d.className = cls;
    d.innerHTML = html;
    t.appendChild(d);
    t.scrollTop = t.scrollHeight;
    return d;
  }
  function promptText() { return "analyst@case:" + cwd + "$"; }
  function setBusy(v) {
    busy = v;
    var s = $("pb-stop");
    if (s) s.hidden = !v;
    var p = $("pb-prompt");
    if (p) p.textContent = promptText();
  }

  function runCommand(cmd, source) {
    if (!cmd.trim()) return Promise.resolve();
    setTab("term");
    if (cmd.trim() === "clear") { var t = term(); if (t) t.innerHTML = ""; return Promise.resolve(); }
    if (history[history.length - 1] !== cmd) history.push(cmd);
    history = history.slice(-200);
    histAt = -1;
    ls("history", history);
    termPrint('<span class="pb-prompt">' + esc(promptText()) + "</span> " + hlShell(cmd), "pb-cmdline");
    var wait = termPrint(H.vmUp() ? "" : "Starting the lab Linux (about 20 s the first time)…", "pb-wait"), t0;
    setBusy(true);
    return H.shell(cmd, null, function () { t0 = Date.now(); }).then(function (r) {
      wait.remove();
      var ms = t0 ? Date.now() - t0 : null;
      if (r.out) termPrint(linesHtml(r.out), "pb-termout");
      if (r.code) termPrint("exit " + r.code + (ms != null ? " in " + secs(ms) : ""), "pb-end pb-end-bad");
      addRun({ src: source || "Terminal", cmd: cmd, code: r.code, ms: ms, out: r.out });
      H.save();
      return H.shell("pwd", { hide: true });
    }).then(function (p) {
      if (p && p.out) cwd = p.out.trim().replace(/^\/root/, "~");
      setBusy(false);
      status();
    }).catch(function (e) {
      wait.remove();
      setBusy(false);
      if (e && e.locked) termPrint(H.lockHtml(), "pb-wait");
      else termPrint(esc((e && e.message) || "That command couldn't run."), "pb-end pb-end-bad");
    });
  }

  function complete(input) {
    var v = input.value, pos = input.selectionStart, head = v.slice(0, pos), m = /(\S*)$/.exec(head), word = m[1], first = head.slice(0, head.length - word.length).trim() === "";
    loadFiles().then(function (fs) {
      var pool = first ? TOOLS.concat(["tk-help"]).concat(allScripts().map(function (s) { return s.name; })) : Object.keys(fs);
      var hits = pool.filter(function (x) { return x.indexOf(word) === 0; });
      if (!hits.length) return;
      if (hits.length === 1) {
        input.value = head.slice(0, head.length - word.length) + hits[0] + " " + v.slice(pos);
        return;
      }
      var common = hits.reduce(function (a, b) { var i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); });
      if (common.length > word.length) input.value = head.slice(0, head.length - word.length) + common + v.slice(pos);
      else termPrint(hits.slice(0, 40).map(esc).join("   "), "pb-wait");
    });
  }

  function paneTerminal(p) {
    if ($("pb-scroll")) return;
    p.innerHTML = '<div id="pb-scroll" class="pb-scroll" tabindex="0"><div class="pb-wait">Commands run on the same Linux as your cells, one at a time. Press Tab to finish a name and the up arrow for earlier commands. Type tk-help to list your toolkit. Programs that wait for typing, such as vi, need the <a href="' + esc(H.root) + 'linux.html" target="_blank" rel="noopener">Linux lab</a>.</div></div>' +
      '<form id="pb-line" class="pb-line"><label id="pb-prompt" class="pb-prompt" for="pb-in"></label>' +
      '<input id="pb-in" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Command">' +
      '<button type="button" class="btn" id="pb-stop" hidden>Stop</button></form>';
    var input = $("pb-in");
    $("pb-prompt").textContent = promptText();
    $("pb-line").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = input.value;
      input.value = "";
      runCommand(v);
    });
    $("pb-stop").addEventListener("click", function () { H.stop(); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Tab") { e.preventDefault(); complete(input); }
      else if (e.key === "ArrowUp" && history.length) {
        e.preventDefault();
        histAt = histAt < 0 ? history.length - 1 : Math.max(0, histAt - 1);
        input.value = history[histAt];
      } else if (e.key === "ArrowDown" && histAt >= 0) {
        e.preventDefault();
        histAt = histAt + 1 >= history.length ? -1 : histAt + 1;
        input.value = histAt < 0 ? "" : history[histAt];
      } else if (e.key === "c" && e.ctrlKey && busy) { e.preventDefault(); H.stop(); }
      else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); term().innerHTML = ""; }
    });
    $("pb-scroll").addEventListener("click", function (e) {
      var l = e.target.closest(".pb-l");
      if (l && e.target === l && e.offsetX <= 42) { compose({ src: "term", quote: l.textContent, line: +l.getAttribute("data-n") }, e); return; }
      if (!String(global.getSelection())) input.focus();
    });
    setTimeout(function () { input.focus(); }, 0);
  }

  function commandFor(s, form) {
    var vals = Array.prototype.map.call(form.querySelectorAll("[data-arg]"), function (i) { return i.value.trim(); });
    while (vals.length && !vals[vals.length - 1]) vals.pop();
    return [s.name].concat(vals.map(quoteArg)).join(" ");
  }

  function paneToolkit(p) {
    if (!GROUPS.length) {
      p.innerHTML = '<div class="pb-empty"><p>Opening the toolkit…</p></div>';
      loadKit().then(function () { if (tab === "tools") paneToolkit(p); });
      return;
    }
    var list = allScripts();
    if (!list.length) {
      p.innerHTML = '<div class="pb-split"><nav class="pb-side"><h4>My scripts</h4><button class="btn pb-new" id="pb-newscript">New script</button></nav><div class="pb-detail" id="pb-tk"><h3>The course toolkit did not load</h3><p>Check your connection and reload the page, or write your own script.</p></div></div>';
      $("pb-newscript").addEventListener("click", function () { editScript({ name: "", what: "", src: "", custom: true }); });
      return;
    }
    if (!openScript || !list.some(function (s) { return s.name === openScript; })) openScript = list[0].name;
    var side = GROUPS.map(function (g) {
      var inG = list.filter(function (s) { return (s.custom ? "My scripts" : s.group) === g; });
      if (g === "My scripts") return '<h4>My scripts</h4>' + inG.map(item).join("") + '<button class="btn pb-new" id="pb-newscript">New script</button>';
      return inG.length ? "<h4>" + g + "</h4>" + inG.map(item).join("") : "";
    }).join("");
    function item(s) { return '<button class="pb-item' + (s.name === openScript ? " on" : "") + '" data-script="' + esc(s.name) + '">' + esc(s.title || s.name) + "</button>"; }
    p.innerHTML = '<div class="pb-split"><nav class="pb-side" aria-label="Scripts">' + side + '</nav><div class="pb-detail" id="pb-tk"></div></div>';
    p.querySelectorAll("[data-script]").forEach(function (b) {
      b.addEventListener("click", function () { openScript = b.getAttribute("data-script"); paint(); });
    });
    $("pb-newscript").addEventListener("click", function () { editScript({ name: "", what: "", src: "", custom: true }); });
    var s = list.filter(function (x) { return x.name === openScript; })[0], token = ++kitPaint;
    loadFiles().then(function (fs) {
      var box = $("pb-tk");
      if (!box || token !== kitPaint) return;
      var names = Object.keys(fs);
      var args = s.args || [];
      box.innerHTML = "<h3>" + esc(s.title || s.name) + "</h3><p>" + esc(s.what || "") + "</p>" +
        '<form id="pb-tkform">' + (args.length ? '<div class="pb-args">' + args.map(function (a) {
          return '<label>' + esc(a.n) + (a.opt ? " (optional)" : "") + '<input data-arg list="pb-files" value="' + esc(defaultFor(a, names)) + '" spellcheck="false"></label>';
        }).join("") + '<datalist id="pb-files">' + names.map(function (f) { return '<option value="' + esc(f) + '">'; }).join("") + "</datalist></div>" : "") +
        '<pre class="pb-cmdprev" id="pb-prev"></pre>' +
        '<div class="pb-btns"><button class="btn dark">Run in terminal</button><button type="button" class="btn" id="pb-tocell">Add to runbook</button>' +
        '<button type="button" class="btn" id="pb-copy">Copy command</button>' + (s.custom ? '<button type="button" class="btn" id="pb-edit">Edit</button><button type="button" class="btn" id="pb-del">Delete</button>' : "") + "</div></form>" +
        '<details class="pb-srcbox"' + (s.custom ? " open" : "") + '><summary>See how it works</summary><pre class="pb-src">' + hlShell(srcOf(s)) + "</pre></details>";
      var f = $("pb-tkform");
      function prev() { $("pb-prev").innerHTML = '<span class="pb-prompt">$</span> ' + hlShell(commandFor(s, f)); }
      prev();
      f.addEventListener("input", prev);
      f.addEventListener("submit", function (e) { e.preventDefault(); runCommand(commandFor(s, f), "Toolkit"); });
      $("pb-tocell").addEventListener("click", function () { H.addCell("sh", commandFor(s, f)); flash($("pb-tocell"), "Added at the end"); });
      $("pb-copy").addEventListener("click", function () {
        var b = $("pb-copy");
        if (navigator.clipboard) navigator.clipboard.writeText(commandFor(s, f)).then(function () { flash(b, "Copied"); });
      });
      if (s.custom) {
        $("pb-edit").addEventListener("click", function () { editScript(s); });
        $("pb-del").addEventListener("click", function () {
          mine = mine.filter(function (x) { return x.name !== s.name; });
          removeFromFolder(s.name);
          openScript = "";
          saveMine();
          paint();
        });
      }
    });
  }
  function flash(b, text) {
    var was = b.textContent;
    b.textContent = text;
    setTimeout(function () { b.textContent = was; }, 1400);
  }

  function saveMine() {
    ls("scripts", mine);
    installedKey = "";
    if (H.email()) H.rpc("api_notebook_save", { p_ref: "toolkit", p_data: { title: "My toolkit", cells: [], scripts: mine } }).catch(function () {});
    if (H.vmUp() && global.AayatVM) install(global.AayatVM);
    changed();
  }

  function editScript(s) {
    openDock("tools");
    kitPaint++;
    var box = $("pb-tk");
    if (!box) return;
    var was = s.name;
    box.innerHTML = "<h3>" + (was ? "Edit " + esc(was) : "New script") + "</h3>" +
      '<p>It becomes a real command in the lab Linux, ready in every cell and terminal. Use <code>$1</code> and <code>$2</code> for the details you type after its name.</p>' +
      '<form id="pb-ef"><div class="pb-args"><label>Name<div class="pb-namerow"><span>tk-</span><input id="pb-en" value="' + esc(was.replace(/^tk-/, "")) + '" spellcheck="false" placeholder="find-admins" required></div></label>' +
      '<label>What it does<input id="pb-ew" value="' + esc(s.what || "") + '" placeholder="Lists admin sign-ins in a log"></label></div>' +
      '<label class="pb-esrc">Script<textarea id="pb-es" rows="8" spellcheck="false" required>' + esc(srcOf(s)) + "</textarea></label>" +
      '<p id="pb-em" class="pb-err" role="alert"></p><div class="pb-btns"><button class="btn dark">Save script</button><button type="button" class="btn" id="pb-ec">Cancel</button></div></form>';
    $("pb-ec").addEventListener("click", function () { paint(); });
    $("pb-ef").addEventListener("submit", function (e) {
      e.preventDefault();
      var slug = $("pb-en").value.toLowerCase().trim().replace(/^tk-/, "").replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
      if (!slug) { $("pb-em").textContent = "Give the script a name using letters and numbers."; return; }
      var name = "tk-" + slug;
      if (BUILTIN.some(function (b) { return b.name === name; }) || name === "tk-help") { $("pb-em").textContent = name + " is already in the toolkit. Choose another name."; return; }
      if (name !== was && mine.some(function (m) { return m.name === name; })) { $("pb-em").textContent = "You already have a script called " + name + "."; return; }
      var what = $("pb-ew").value.trim(), src = $("pb-es").value.replace(/^#!.*\n/, "");
      var argc = 0;
      src.replace(/\$\{?([1-9])/g, function (m, n) { argc = Math.max(argc, +n); return m; });
      var args = [];
      for (var i = 1; i <= argc; i++) args.push({ n: "detail " + i, d: "", opt: true });
      mine = mine.filter(function (m) { return m.name !== was; });
      if (was && was !== name) removeFromFolder(was);
      mine.push({ name: name, title: name, what: what, src: src, args: args, custom: true });
      openScript = name;
      saveMine();
      paint();
    });
    $("pb-en").focus();
  }

  function paneLogs(p) {
    if (!H.caseId()) {
      p.innerHTML = '<div class="pb-empty"><h3>No evidence in this notebook</h3><p>The log viewer opens the evidence files of a case. Start one from <a href="notebook.html#nb-cases-h">Incident runbooks</a>.</p></div>';
      return;
    }
    p.innerHTML = '<div class="pb-empty"><p>Opening the evidence…</p></div>';
    loadFiles().then(function (fs) {
      if (tab !== "logs") return;
      var names = Object.keys(fs).sort(function (a, b) { return lineCount(fs[b]) - lineCount(fs[a]); });
      if (!names.length) { p.innerHTML = '<div class="pb-empty"><h3>No text files in this case</h3></div>'; return; }
      if (!logFile || !fs[logFile]) logFile = names.filter(function (n) { return /\.log$/.test(n); })[0] || names[0];
      p.innerHTML = '<div class="pb-split"><nav class="pb-side" aria-label="Evidence files"><h4>Evidence</h4>' + names.map(function (n) {
        return '<button class="pb-item' + (n === logFile ? " on" : "") + '" data-file="' + esc(n) + '">' + esc(n) + "<small>" + lineCount(fs[n]) + "</small></button>";
      }).join("") + '</nav><div class="pb-logmain"><div class="pb-logbar"><input id="pb-lf" placeholder="Filter lines, for example 203.0.113 or fail|denied" value="' + esc(logFilter) + '" spellcheck="false" aria-label="Filter lines">' +
        '<button class="btn' + (logOnly === "bad" ? " dark" : "") + '" data-only="bad" aria-pressed="' + (logOnly === "bad") + '">Problems</button>' +
        '<button class="btn' + (logOnly === "marked" ? " dark" : "") + '" data-only="marked" aria-pressed="' + (logOnly === "marked") + '">Marked</button><span id="pb-lc" class="pb-lc"></span></div>' +
        '<div class="pb-logview pb-out" id="pb-lv" tabindex="0"></div></div></div>';
      p.querySelectorAll("[data-file]").forEach(function (b) { b.addEventListener("click", function () { logFile = b.getAttribute("data-file"); paint(); }); });
      p.querySelectorAll("[data-only]").forEach(function (b) { b.addEventListener("click", function () { var k = b.getAttribute("data-only"); logOnly = logOnly === k ? "" : k; paint(); }); });
      var lf = $("pb-lf");
      lf.addEventListener("input", function () { logFilter = lf.value; drawLog(fs[logFile]); });
      $("pb-lv").addEventListener("click", function (e) {
        var tok = e.target.getAttribute && e.target.getAttribute("data-tok");
        if (tok) { logFilter = logFilter === tok ? "" : tok; lf.value = logFilter; drawLog(fs[logFile]); return; }
        var l = e.target.closest(".pb-l");
        if (l && e.target === l && e.offsetX <= 42) compose({ src: "log", file: logFile, quote: l.getAttribute("data-q"), line: +l.getAttribute("data-n") }, e);
      });
      drawLog(fs[logFile]);
    });
  }
  function lineCount(t) { return String(t).replace(/\n$/, "").split("\n").length; }
  function drawLog(text) {
    var v = $("pb-lv");
    if (!v) return;
    var lines = String(text).replace(/\r/g, "").replace(/\n$/, "").split("\n"), re = null, f = logFilter.trim();
    if (f) { try { re = new RegExp(f, "i"); } catch (e) { re = new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"); } }
    var notes = pb().notes.filter(function (n) { return n.src === "log" && n.file === logFile; }), rows = [], shown = 0;
    lines.forEach(function (l, i) {
      var hit = notes.filter(function (n) { return n.line === i + 1; }), bad = BAD_LINE.test(l);
      if (re && !re.test(l)) return;
      if (logOnly === "bad" && !bad) return;
      if (logOnly === "marked" && !hit.length) return;
      shown++;
      if (rows.length < LOG_LINES) rows.push('<span class="pb-l' + (bad ? " pb-bad" : "") + (hit.length ? " pb-marked" : "") + '" data-n="' + (i + 1) + '" data-q="' + esc(l) + '">' + (hlLog(l) || " ") + "</span>" + hit.map(noteBlock).join(""));
    });
    v.innerHTML = rows.join("") || '<div class="pb-wait">No lines match. Clear the filter to see the whole file.</div>';
    var lc = $("pb-lc");
    if (lc) lc.textContent = shown + " of " + lines.length + " lines";
  }

  function paneRuns(p) {
    var log = pb().log;
    if (!log.length) {
      p.innerHTML = '<div class="pb-empty"><h3>Nothing has run yet</h3><p>Every command you run from a cell, the terminal or the toolkit is recorded here with its time and result, so your investigation can be retraced.</p></div>';
      return;
    }
    p.innerHTML = '<div class="pb-runbar"><span>' + log.length + (log.length === 1 ? " command" : " commands") + ' recorded</span><button class="btn" id="pb-rdl">Download run log</button></div><div class="pb-runs">' +
      log.slice().reverse().map(function (r, x) {
        var i = log.length - 1 - x;
        return '<div class="pb-run' + (r.code ? " pb-run-bad" : "") + '"><button class="pb-runrow" data-run="' + i + '" aria-expanded="' + (openRun === i) + '"><time>' + esc(clock(r.at)) + "</time><span class=\"pb-rs\">" + esc(r.src) + '</span><code>' + hlShell(String(r.cmd).split("\n")[0].slice(0, 120)) + '</code><span class="pb-rc">' + (r.code ? "exit " + r.code : "ok") + (r.ms != null ? " " + secs(r.ms) : "") + "</span></button>" +
          (openRun === i ? '<div class="pb-rundetail"><pre class="pb-src">' + hlShell(r.cmd) + '</pre><pre class="pb-out pb-runout">' + (r.out ? linesHtml(r.out) : "(no output)") + '</pre><button class="btn" data-again="' + i + '">Run again</button></div>' : "") + "</div>";
      }).join("") + "</div>";
    p.querySelectorAll("[data-run]").forEach(function (b) { b.addEventListener("click", function () { var i = +b.getAttribute("data-run"); openRun = openRun === i ? -1 : i; paint(); }); });
    p.querySelectorAll("[data-again]").forEach(function (b) { b.addEventListener("click", function () { runCommand(log[+b.getAttribute("data-again")].cmd, "Run log"); }); });
    $("pb-rdl").addEventListener("click", function () {
      save("run-log.txt", log.map(function (r) { return r.at + "  [" + r.src + "]  exit " + (r.code || 0) + "\n$ " + r.cmd + "\n" + r.out + "\n"; }).join("\n"), "text/plain");
    });
  }

  function whereText(n) {
    if (n.src === "log") return n.file + ", line " + n.line;
    if (n.src === "code" || n.src === "out") {
      var i = cellOf(n.cell);
      return i < 0 ? "A deleted cell" : (n.src === "code" ? "Command in cell " : "Output of cell ") + (i + 1);
    }
    if (n.src === "term") return "Terminal";
    return "Free note";
  }
  function paneNotes(p) {
    var notes = pb().notes, shown = noteFilter ? notes.filter(function (n) { return n.tag === noteFilter; }) : notes;
    p.innerHTML = '<div class="pb-runbar"><span class="pb-notetabs"><button class="btn' + (noteFilter ? "" : " dark") + '" data-nf="">All ' + notes.length + "</button>" + TAGS.map(function (t) {
      return '<button class="btn' + (noteFilter === t[0] ? " dark" : "") + '" data-nf="' + t[0] + '">' + t[1] + " " + notes.filter(function (n) { return n.tag === t[0]; }).length + "</button>";
    }).join("") + '</span><span class="pb-btns"><button class="btn" id="pb-nadd">Add note</button><button class="btn" id="pb-ndl"' + (notes.length ? "" : " disabled") + ">Download notes</button></span></div>" +
      (shown.length ? '<div class="pb-notes">' + shown.slice().reverse().map(function (n) {
        return '<article class="pb-note"><div class="pb-nh"><b>' + esc(tagName(n.tag)) + "</b><span>" + esc(whereText(n)) + "</span><time>" + esc(clock(n.at)) + "</time></div>" +
          (n.quote ? '<div class="pb-cq"><mark>' + esc(n.quote) + "</mark></div>" : "") + "<p>" + esc(n.note || "(no note)") + '</p><div class="pb-btns">' +
          (n.src === "log" || cellOf(n.cell) >= 0 ? '<button class="btn" data-go="' + esc(n.id) + '">Show the line</button>' : "") + '<button class="btn" data-rm="' + esc(n.id) + '">Delete</button></div></article>';
      }).join("") + "</div>" : '<div class="pb-empty"><h3>' + (notes.length ? "No notes of this kind" : "Mark your first line") + "</h3><p>Click a line number in any command, output or log. It gets a highlighter mark and your note sits under it. Your notes go into the final report.</p></div>");
    p.querySelectorAll("[data-nf]").forEach(function (b) { b.addEventListener("click", function () { noteFilter = b.getAttribute("data-nf"); paint(); }); });
    $("pb-nadd").addEventListener("click", function (e) { compose({ src: "free" }, e); });
    $("pb-ndl").addEventListener("click", function () { save("analyst-notes.md", notesMd(), "text/markdown"); });
    p.querySelectorAll("[data-rm]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-rm"), n = H.nb();
        n.pb.notes = n.pb.notes.filter(function (x) { return x.id !== id; });
        H.save(); H.redraw(); syncBadges(); paint();
      });
    });
    p.querySelectorAll("[data-go]").forEach(function (b) {
      b.addEventListener("click", function () {
        var n = pb().notes.filter(function (x) { return x.id === b.getAttribute("data-go"); })[0];
        if (!n) return;
        if (n.src === "log") { logFile = n.file; logFilter = ""; logOnly = ""; setTab("logs"); return; }
        H.showCell(cellOf(n.cell));
      });
    });
  }

  function notesMd() {
    var notes = pb().notes;
    if (!notes.length) return "";
    var out = ["## Analyst notes", ""];
    TAGS.forEach(function (t) {
      var inT = notes.filter(function (n) { return n.tag === t[0]; });
      if (!inT.length) return;
      out.push("### " + t[1] + (inT.length > 1 ? "s" : ""), "");
      inT.forEach(function (n) {
        out.push("- " + (n.note || "(no note)") + " (" + whereText(n) + ", " + new Date(n.at).toLocaleString() + ")");
        if (n.quote) out.push("", "      " + n.quote, "");
      });
      out.push("");
    });
    return out.join("\n");
  }
  function logMd() {
    var log = pb().log;
    if (!log.length) return "";
    return ["## Command log", "", "```"].concat(log.map(function (r) {
      return new Date(r.at).toLocaleString() + "  " + r.src + "  exit " + (r.code || 0) + "  " + String(r.cmd).split("\n")[0];
    })).concat(["```", ""]).join("\n");
  }
  function reportExtra() { return [notesMd(), logMd()].filter(Boolean); }

  function save(name, text, type) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name;
    a.click();
  }

  function idb() {
    return new Promise(function (ok, bad) {
      var q = indexedDB.open("aayat_playbook", 1);
      q.onupgradeneeded = function () { q.result.createObjectStore("kv"); };
      q.onsuccess = function () { ok(q.result); };
      q.onerror = function () { bad(q.error); };
    });
  }
  function idbSet(k, v) {
    return idb().then(function (d) {
      return new Promise(function (ok, bad) {
        var t = d.transaction("kv", "readwrite");
        if (v == null) t.objectStore("kv").delete(k); else t.objectStore("kv").put(v, k);
        t.oncomplete = function () { ok(); };
        t.onerror = function () { bad(t.error); };
      });
    });
  }
  function idbGet(k) {
    return idb().then(function (d) {
      return new Promise(function (ok, bad) {
        var q = d.transaction("kv").objectStore("kv").get(k);
        q.onsuccess = function () { ok(q.result); };
        q.onerror = function () { bad(q.error); };
      });
    });
  }

  function refName() { return String(H.ref() || "notebook").replace(/[^\w.-]+/g, "-").slice(0, 60); }
  function writeFile(dir, name, text) {
    return dir.getFileHandle(name, { create: true }).then(function (f) {
      return f.createWritable().then(function (w) { return w.write(text).then(function () { return w.close(); }); });
    });
  }
  function readDirFiles(dir) {
    var out = [], it = dir.values();
    function next() {
      return it.next().then(function (r) {
        if (r.done) return out;
        out.push(r.value);
        return next();
      });
    }
    return next();
  }
  function runLogText() {
    return pb().log.map(function (r) { return r.at + "  [" + r.src + "]  exit " + (r.code || 0) + "\n$ " + r.cmd + "\n" + r.out + "\n"; }).join("\n");
  }
  function writeWorkspace() {
    if (!folder || folderState !== "on") return Promise.resolve();
    var n = H.nb(), when = nowIso();
    return folder.getDirectoryHandle("runbooks", { create: true }).then(function (rb) {
      return rb.getDirectoryHandle(refName(), { create: true });
    }).then(function (d) {
      return writeFile(d, "notebook.json", JSON.stringify(n, null, 1)).then(function () {
        return writeFile(d, "notes.md", notesMd() || "No notes yet.\n");
      }).then(function () { return writeFile(d, "run-log.txt", runLogText()); });
    }).then(function () {
      return folder.getDirectoryHandle("toolkit", { create: true });
    }).then(function (tk) {
      return mine.reduce(function (p, s) {
        return p.then(function () { return writeFile(tk, s.name + ".sh", srcOf(s) + "\n"); });
      }, Promise.resolve());
    }).then(function () {
      ls("synced", when);
      if (open && tab === "files") paint();
    }).catch(function (e) {
      folderState = "error";
      ls("folderError", String((e && e.message) || e));
      syncBadges();
      if (open && tab === "files") paint();
    });
  }
  function readToolkitFolder() {
    return folder.getDirectoryHandle("toolkit", { create: true }).then(readDirFiles).then(function (items) {
      var scripts = items.filter(function (h) { return h.kind === "file" && /^tk-[a-z0-9-]+\.sh$/.test(h.name); });
      return Promise.all(scripts.map(function (h) {
        return h.getFile().then(function (f) { return f.text(); }).then(function (text) {
          var name = h.name.replace(/\.sh$/, ""), src = text.replace(/\r/g, "").replace(/^#!.*\n/, "").replace(/\n$/, "");
          if (BUILTIN.some(function (b) { return b.name === name; })) return;
          var had = mine.filter(function (m) { return m.name === name; })[0];
          if (had) had.src = src;
          else mine.push({ name: name, title: name, what: "", src: src, args: [], custom: true });
        });
      }));
    }).then(function () {
      mine.forEach(function (s) {
        var argc = 0;
        srcOf(s).replace(/\$\{?([1-9])/g, function (m, n) { argc = Math.max(argc, +n); return m; });
        s.args = [];
        for (var i = 1; i <= argc; i++) s.args.push({ n: "detail " + i, d: "", opt: true });
      });
      ls("scripts", mine);
      installedKey = "";
    });
  }
  function removeFromFolder(name) {
    if (!folder || folderState !== "on") return;
    folder.getDirectoryHandle("toolkit").then(function (tk) { return tk.removeEntry(name + ".sh"); }).catch(function () {});
  }
  function useFolder(handle) {
    folder = handle;
    folderState = "on";
    ls("folderError", "");
    return loadKit().then(readToolkitFolder).then(writeWorkspace).then(function () { syncBadges(); if (open) paint(); });
  }
  function chooseFolder() {
    global.showDirectoryPicker({ id: "aayat-workspace", mode: "readwrite" }).then(function (h) {
      return idbSet("folder", h).catch(function () {}).then(function () { return useFolder(h); });
    }).catch(function (e) {
      if (e && e.name !== "AbortError") { folderState = "error"; ls("folderError", e.message); paint(); }
    });
  }
  function reconnect() {
    folder.requestPermission({ mode: "readwrite" }).then(function (s) { if (s === "granted") useFolder(folder); else paint(); });
  }
  function restoreFolder() {
    if (!global.showDirectoryPicker) return;
    idbGet("folder").then(function (h) {
      if (!h) return null;
      folder = h;
      return h.queryPermission({ mode: "readwrite" }).then(function (s) {
        if (s === "granted") return useFolder(h);
        folderState = "ask";
        syncBadges();
        return null;
      });
    }).catch(function () {});
  }
  function forgetFolder() {
    folder = null;
    folderState = "";
    idbSet("folder", null).catch(function () {});
    syncBadges();
    paint();
  }
  function changed() {
    if (!folder || folderState !== "on") return;
    clearTimeout(wsTimer);
    wsTimer = setTimeout(writeWorkspace, 1200);
  }
  function backupText() {
    return JSON.stringify({ aayatWorkspace: 1, saved: nowIso(), scripts: mine, notebook: { ref: H.ref(), data: H.nb() } }, null, 1);
  }
  function loadBackup(file) {
    file.text().then(function (t) {
      var d = JSON.parse(t);
      if (!d || d.aayatWorkspace !== 1) throw new Error("not a backup");
      (d.scripts || []).forEach(function (s) {
        if (!/^tk-[a-z0-9-]+$/.test(s.name || "")) return;
        mine = mine.filter(function (m) { return m.name !== s.name; });
        mine.push({ name: s.name, title: s.title || s.name, what: s.what || "", src: s.src || "", args: s.args || [], custom: true });
      });
      saveMine();
      if (d.notebook && d.notebook.ref && d.notebook.data && d.notebook.data.cells) H.adopt(d.notebook.ref, d.notebook.data);
      else paint();
    }).catch(function () {
      var m = $("pb-ferr");
      if (m) m.textContent = "That file isn't a workspace backup. Choose a file made with Download a backup.";
    });
  }
  function openFromFolder() {
    return folder.getDirectoryHandle("runbooks", { create: true }).then(readDirFiles).then(function (items) {
      return items.filter(function (h) { return h.kind === "directory"; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    });
  }
  function handinData() {
    var n = H.nb();
    return { title: n.title, case: n.case || "", pb: n.pb || {}, cells: n.cells.map(function (c) { return { t: c.t, s: c.s, o: c.o ? String(c.o).slice(0, 4000) : undefined, x: c.x, at: c.at }; }) };
  }
  function paintHandin() {
    var box = $("pb-hand");
    if (!box) return;
    if (!H.email()) { box.innerHTML = "<p>Sign in to send this notebook, your notes and your run log to your teacher.</p>"; return; }
    box.innerHTML = "<p>Checking…</p>";
    H.rpc("api_my_handin", { p_ref: H.ref() }).then(function (r) {
      var done = r && r.handed;
      box.innerHTML = (done ? '<p class="pb-on">Handed in at ' + esc(new Date(r.handed).toLocaleString()) + ".</p>" : "<p>Send a copy of this notebook, your notes and your run log. You can hand in again after changes.</p>") +
        (r && (r.feedback || r.max) ? '<div class="pb-reply"><b>Your teacher replied' + (r.max ? ": " + esc(r.score) + " / " + esc(r.max) : "") + "</b>" + (r.feedback ? "<p>" + esc(r.feedback) + "</p>" : "") +
          (Array.isArray(r.rubric) && r.rubric.length ? "<ul>" + r.rubric.map(function (x) { return "<li>" + esc(x.c) + ": " + esc(x.got) + " / " + esc(x.max) + (x.note ? " &middot; " + esc(x.note) : "") + "</li>"; }).join("") + "</ul>" : "") + "</div>" : "") +
        '<label for="pb-hnote">Message (optional)</label><input id="pb-hnote" value="' + esc((r && r.note) || "") + '"><div class="pb-btns pb-handbtn"><button class="btn dark" id="pb-hsend">' + (done ? "Hand in again" : "Hand in") + '</button></div><p id="pb-herr" class="pb-err" role="alert"></p>';
      $("pb-hsend").addEventListener("click", function () {
        var b = $("pb-hsend");
        b.disabled = true;
        H.rpc("api_handin", { p: { ref: H.ref(), title: H.nb().title || H.ref(), note: $("pb-hnote").value, data: handinData() } }).then(function (x) {
          if (x && x.ok) paintHandin();
          else { b.disabled = false; $("pb-herr").textContent = (x && x.error) || "The hand-in didn't go through. Try again."; }
        }, function (e) { b.disabled = false; $("pb-herr").textContent = e.message; });
      });
    }).catch(function (e) { box.innerHTML = '<p class="pb-err">' + esc(e.message) + "</p>"; });
  }
  function paneFiles(p) {
    var can = !!global.showDirectoryPicker, err = ls("folderError"), synced = ls("synced"), name = folder ? esc(folder.name) : "", folderHtml;
    if (folderState === "on") folderHtml = '<p class="pb-on">Saving to the folder <b>' + name + "</b>" + (synced ? ", last at " + esc(clock(synced)) : "") + ".</p><p>Inside it, <code>runbooks/" + esc(refName()) + "/</code> holds this notebook, your notes and the run log. <code>toolkit/</code> holds your scripts. Edit a <code>.sh</code> file there in any editor, then reload this page to use it.</p>" +
      '<div class="pb-btns"><button class="btn" id="pb-fsync">Save now</button><button class="btn" id="pb-fforget">Stop using this folder</button></div>';
    else if (folderState === "ask") folderHtml = "<p>Your browser needs your permission again to use the folder <b>" + name + '</b>.</p><div class="pb-btns"><button class="btn dark" id="pb-frecon">Reconnect the folder</button><button class="btn" id="pb-fforget">Stop using this folder</button></div>';
    else if (folderState === "error") folderHtml = '<p class="pb-err">The last save to the folder failed: ' + esc(err || "unknown error") + '. Your work is still in this browser.</p><div class="pb-btns">' + (folder ? '<button class="btn dark" id="pb-frecon">Reconnect the folder</button>' : "") + '<button class="btn" id="pb-fforget">Stop using this folder</button></div>';
    else if (!can) folderHtml = "<p>This browser can't save to a folder. Chrome and Edge on a computer can. Here, use a backup file instead.</p>";
    else folderHtml = '<p>Keep a real copy on your computer, for example in Documents. It updates as you work, and your scripts become files you can edit.</p><div class="pb-btns"><button class="btn dark" id="pb-fchoose">Choose a folder</button></div>';
    p.innerHTML = '<div class="pb-files">' +
      "<section><h3>In this browser</h3><p>Always on. Your notebook, notes, run log and scripts are saved here as you work. They stay on this computer, and clearing your browser data erases them.</p></section>" +
      "<section><h3>In a folder on your computer</h3>" + folderHtml + '<div id="pb-fopen"></div></section>' +
      "<section><h3>In your account</h3><p>" + (H.email() ? "On. You are signed in, so this notebook and your scripts follow you to other computers." : "Off. Sign in to carry your work to other computers.") + "</p></section>" +
      '<section><h3>Hand in to your teacher</h3><div id="pb-hand"></div></section>' +
      '<section><h3>Backup file</h3><p>One file with this notebook and your scripts. Move it anywhere and load it in any browser.</p><div class="pb-btns"><button class="btn" id="pb-fdl">Download a backup</button><button class="btn" id="pb-fload">Load a backup</button><input type="file" id="pb-ffile" accept=".json,application/json" hidden></div><p id="pb-ferr" class="pb-err" role="alert"></p></section></div>';
    function on(id, fn) { var b = $(id); if (b) b.addEventListener("click", fn); }
    on("pb-fchoose", chooseFolder);
    on("pb-frecon", reconnect);
    on("pb-fforget", forgetFolder);
    on("pb-fsync", function () { writeWorkspace().then(function () { var b = $("pb-fsync"); if (b) flash(b, "Saved"); }); });
    on("pb-fdl", function () { save("aayat-workspace-" + refName() + ".json", backupText(), "application/json"); });
    on("pb-fload", function () { $("pb-ffile").click(); });
    $("pb-ffile").addEventListener("change", function () { if (this.files[0]) loadBackup(this.files[0]); });
    paintHandin();
    if (folderState === "on") openFromFolder().then(function (dirs) {
      var box = $("pb-fopen"), others = dirs.filter(function (d) { return d.name !== refName(); });
      if (!box || !others.length) return;
      box.innerHTML = '<h4>Other work in this folder</h4><div class="pb-btns">' + others.map(function (d) { return '<button class="btn" data-open="' + esc(d.name) + '">' + esc(d.name) + "</button>"; }).join("") + "</div>";
      box.querySelectorAll("[data-open]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = b.getAttribute("data-open");
          folder.getDirectoryHandle("runbooks").then(function (x) { return x.getDirectoryHandle(r); })
            .then(function (d) { return d.getFileHandle("notebook.json"); }).then(function (h) { return h.getFile(); }).then(function (f) { return f.text(); })
            .then(function (t) { H.adopt(r, JSON.parse(t)); })
            .catch(function () { var m = $("pb-ferr"); if (m) m.textContent = "That folder has no readable notebook.json."; });
        });
      });
    }).catch(function () {});
  }

  var PANES = { term: paneTerminal, tools: paneToolkit, logs: paneLogs, runs: paneRuns, notes: paneNotes, files: paneFiles };

  function paint() {
    if (!dock) return;
    dock.querySelectorAll("[data-tab]").forEach(function (b) {
      var on = b.getAttribute("data-tab") === tab;
      b.classList.toggle("on", on && open);
      b.setAttribute("aria-selected", String(on && open));
    });
    if (!open) return;
    Object.keys(PANES).forEach(function (k) {
      var p = $("pb-p-" + k);
      p.hidden = k !== tab;
    });
    PANES[tab]($("pb-p-" + tab));
    syncBadges();
  }
  function setTab(k) {
    tab = k;
    openDock(k);
  }
  function openDock(k) {
    if (k) tab = k;
    open = true;
    dock.classList.add("pb-open");
    document.body.classList.add("pb-dock-open");
    ls("open", true);
    paint();
  }
  function closeDock() {
    open = false;
    dock.classList.remove("pb-open");
    document.body.classList.remove("pb-dock-open");
    ls("open", false);
    paint();
  }
  function syncBadges() {
    var n = $("pb-nc"), r = $("pb-rc");
    if (n) n.textContent = pb().notes.length || "";
    if (r) r.textContent = pb().log.length || "";
    var f = $("pb-fc");
    if (f) f.textContent = folderState === "on" ? "saving to folder" : folderState === "ask" ? "reconnect" : folderState === "error" ? "save failed" : "";
    status();
  }
  function status() {
    var s = $("pb-state");
    if (s) {
      s.textContent = H.vmUp() ? "Linux running in " + cwd : "Linux starts when you run something";
      s.classList.toggle("up", H.vmUp());
    }
  }

  function resize() {
    var h = $("pb-drag");
    var saved = ls("height");
    if (saved) { dock.style.setProperty("--pb-h", saved + "px"); document.body.style.setProperty("--pb-pad", saved + "px"); }
    function set(y) {
      var v = Math.max(180, Math.min(innerHeight - 90, innerHeight - y));
      dock.style.setProperty("--pb-h", v + "px");
      document.body.style.setProperty("--pb-pad", v + "px");
      ls("height", v);
    }
    h.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      h.setPointerCapture(e.pointerId);
      function move(ev) { set(ev.clientY); }
      function up() { h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); }
      h.addEventListener("pointermove", move);
      h.addEventListener("pointerup", up);
    });
    h.addEventListener("keydown", function (e) {
      var cur = dock.querySelector(".pb-body").offsetHeight;
      if (e.key === "ArrowUp") { e.preventDefault(); set(innerHeight - cur - 40); }
      if (e.key === "ArrowDown") { e.preventDefault(); set(innerHeight - cur + 40); }
    });
  }

  function mount(host) {
    if (dock) return;
    H = host;
    mine = ls("scripts") || [];
    loadKit();
    history = ls("history") || [];
    dock = document.createElement("aside");
    dock.id = "pb-dock";
    dock.className = "pb-dock";
    dock.setAttribute("aria-label", "Analyst console");
    var toolTabs = global.AayatTools ? global.AayatTools.list().filter(function (d) { return d.console; }) : [];
    toolTabs.forEach(function (d) { var k = d.group ? "tool-more" : "tool-" + d.id; PANES[k] = PANES[k] || function () {}; });
    dock.innerHTML = '<div id="pb-drag" class="pb-drag" role="separator" aria-orientation="horizontal" aria-label="Resize the console" tabindex="0"></div>' +
      '<div class="pb-bar"><div class="pb-tabs" role="tablist">' +
      '<button role="tab" data-tab="term">Terminal</button><button role="tab" data-tab="tools">Toolkit</button><button role="tab" data-tab="logs">Logs</button>' +
      '<button role="tab" data-tab="runs">Run log <small id="pb-rc"></small></button><button role="tab" data-tab="notes">Notes <small id="pb-nc"></small></button><button role="tab" data-tab="files">My files <small id="pb-fc"></small></button></div>' +
      '<span id="pb-state" class="pb-state" aria-live="polite"></span><button class="pb-hide" id="pb-hide" aria-label="Close the console" title="Ctrl+`">&times;</button></div>' +
      '<div class="pb-body">' + Object.keys(PANES).map(function (k) { return '<div class="pb-pane" id="pb-p-' + k + '" role="tabpanel" hidden></div>'; }).join("") + "</div>";
    document.body.appendChild(dock);
    document.body.classList.add("pb-has-dock");
    consoleTools();
    dock.querySelectorAll("[data-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-tab");
        if (open && tab === k) closeDock(); else setTab(k);
      });
    });
    $("pb-hide").addEventListener("click", closeDock);
    document.addEventListener("keydown", function (e) {
      if (e.ctrlKey && e.key === "`") { e.preventDefault(); if (open) closeDock(); else openDock(); }
    });
    resize();
    bindOutClicks();
    syncBadges();
    decorate();
    if (ls("open")) openDock();
    restoreFolder();
    if (H.email()) H.rpc("api_notebook_get", { p_ref: "toolkit" }).then(function (d) {
      if (d && Array.isArray(d.scripts)) {
        mine = d.scripts.filter(function (s) { return /^tk-[a-z0-9-]+$/.test(s.name || ""); });
        ls("scripts", mine);
        installedKey = "";
        if (open && tab === "tools") paint();
      }
    }).catch(function () {});
  }

  global.AayatPlaybook = { mount: mount, decorate: decorate, changed: changed, useFolder: useFolder, ran: ran, install: install, reportExtra: reportExtra, hlShell: hlShell, mounted: function () { return !!dock; } };
})(window);
