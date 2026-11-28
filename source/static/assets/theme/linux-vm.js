(function (global) {
  "use strict";

  var me = document.currentScript && document.currentScript.src;
  var ROOT = me ? me.replace(/assets\/theme\/linux-vm\.js.*$/, "") : "";
  var LINUX = ROOT + "assets/linux/";
  var MARK = "__AYT";
  var TOOLS = ["aayat-net", "nmap", "curl", "tshark", "dig", "ping", "traceroute", "nslookup", "host", "whois", "nc", "wget", "ssh", "openssl", "gobuster", "nikto", "aayat-replay"];
  var NET = "/usr/local/share/aayat/net";
  var REPLAY = "/usr/local/share/aayat/replay", SHIMS = "/usr/local/share/aayat/bin", LABDIR = "/usr/local/share/aayat/lab";

  var vm = null, booting = null, job = null, queue = Promise.resolve(), listeners = [], muted = 0;
  var installed = "", installing = null, manifests = {}, texts = {}, waitPrompt = null, seen = "";

  function utf8out(s) { return unescape(encodeURIComponent(s)); }
  function utf8in(s) { try { return decodeURIComponent(escape(s)); } catch (e) { return s; } }

  var IMG = LINUX;
  function imageHost() {
    var host = global.APCYBER_LAB_HOST && String(global.APCYBER_LAB_HOST).replace(/\/?$/, "/");
    if (!host || !global.fetch) return Promise.resolve(LINUX);
    var ctl = global.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 4000);
    return fetch(host + "buildroot-bzimage68.bin", { method: "HEAD", signal: ctl ? ctl.signal : undefined }).then(function (r) { clearTimeout(t); return r.ok ? host : LINUX; },
      function () { clearTimeout(t); return LINUX; });
  }

  function boot(status) {
    if (booting) return booting;
    booting = imageHost().then(function (base) { IMG = base; }).then(function () { return new Promise(function (ok, bad) {
      function go() {
        try {
          vm = new global.V86({ wasm_path: LINUX + "v86.wasm", memory_size: 128 * 1024 * 1024, vga_memory_size: 2 * 1024 * 1024,
            bios: { url: LINUX + "seabios.bin" }, vga_bios: { url: LINUX + "vgabios.bin" }, bzimage: { url: IMG + "buildroot-bzimage68.bin" },
            cmdline: "tsc=reliable mitigations=off random.trust_cpu=on", filesystem: {}, autostart: true,
            disable_mouse: true, disable_keyboard: true });
        } catch (e) { bad(e); return; }
        waitPrompt = ok;
        vm.add_listener("serial0-output-byte", function (b) {
          if (job) job(String.fromCharCode(b));
          if (!muted) listeners.forEach(function (fn) { fn(b); });
          if (!waitPrompt) return;
          seen = (seen + String.fromCharCode(b)).slice(-40);
          if (/[%#] $/.test(seen)) { var w = waitPrompt; waitPrompt = null; seen = ""; w(vm); }
        });
      }
      if (status) status("Starting Linux (10 to 20 seconds; the first start downloads about 12 MB)…");
      if (global.V86) return go();
      var s = document.createElement("script");
      s.src = LINUX + "libv86.js";
      s.onload = go;
      s.onerror = function () { bad(new Error("Couldn't load Linux. Check your connection.")); };
      document.head.appendChild(s);
    }); });
    booting.catch(function () { booting = null; vm = null; });
    return booting;
  }

  function shell(script, opts) {
    var hide = !!(opts && opts.hide);
    var p = queue.then(function () {
      return new Promise(function (ok) {
        var buf = "", on = false, cut = -1, begin = MARK + "_BEGIN__", done = new RegExp(MARK + "_DONE__(\\d+)\\r?\\n$");
        var eof = MARK + "_EOF_" + Math.random().toString(36).slice(2, 8);
        if (hide) muted++;
        job = function (ch) {
          buf += ch;
          if (!on) {
            var k = buf.indexOf(begin);
            if (k >= 0) { on = true; buf = buf.slice(k + begin.length); }
            else if (buf.length > 4000) buf = buf.slice(-100);
            return;
          }
          if (ch !== "\n") return;
          var m = done.exec(buf.slice(-80));
          if (!m) return;
          var out = utf8in(cut >= 0 ? buf.slice(0, cut) : buf.slice(0, buf.lastIndexOf(MARK + "_DONE__")))
            .replace(/\r/g, "").replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").replace(/^\n/, "").replace(/\n$/, "");
          if (out.length > 100000) out = out.slice(0, 100000) + "\n… (output cut at 100,000 characters)";
          if (cut >= 0) out += (out ? "\n" : "") + "(stopped)";
          job = null;
          if (hide) setTimeout(function () { muted = Math.max(0, muted - 1); }, 60);
          ok({ out: out, code: +m[1] });
        };
        job.stop = function () { if (cut < 0) cut = on ? buf.length : 0; };
        vm.serial0_send("cat > /tmp/.cell.sh <<'" + eof + "'\n" + utf8out(String(script).replace(/\r/g, "").replace(/\t/g, "    ")) + "\n" + eof + "\n" +
          'echo "' + MARK + '""_BEGIN__"; . /tmp/.cell.sh 2>&1 </dev/null; echo "' + MARK + '""_DONE__$?"\n');
      });
    });
    queue = p.catch(function () {});
    return p;
  }

  function stop() {
    if (!vm || !job) return;
    job.stop();
    vm.serial0_send("\x03");
    setTimeout(function () { if (job) vm.serial0_send('\necho "' + MARK + '""_BEGIN__"; echo "' + MARK + '""_DONE__130"\n'); }, 400);
  }

  function text(url) {
    if (!texts[url]) {
      texts[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error("Couldn't load " + url.split("/").pop()); return r.text(); });
      texts[url].catch(function () { delete texts[url]; });
    }
    return texts[url];
  }

  function rpc(fn, args) {
    var P = global.AayatProgress;
    if (P && P.neon) return P.neon().then(function (db) {
      if (!db) throw new Error("offline");
      return db.rpc(fn, args || {}, { attempts: 1 });
    });
    if (global.Neon && global.Neon.isConfigured && global.Neon.isConfigured()) return global.Neon.rpc(fn, args || {}, { attempts: 1 });
    return Promise.reject(new Error("offline"));
  }

  function cleanId(id) {
    id = String(id || "web01");
    if (/^t\d+$/.test(id)) return id;
    return id.replace(/[^a-z0-9-]/g, "") || "web01";
  }

  function teacherCases() {
    return rpc("api_premium_list").then(function (r) {
      return ((r && r.items) || []).filter(function (i) { return i.kind === "case"; }).map(function (i) {
        var m = i.meta || {}, out = {};
        Object.keys(m).forEach(function (k) { out[k] = m[k]; });
        out.id = "t" + i.id;
        out.title = m.title || i.title;
        out.summary = m.summary || i.summary || "";
        out.units = m.units && m.units.length ? m.units : (i.unit ? [i.unit] : []);
        out.teacher = true;
        out.draft = !i.published;
        out.locked = r.labs === false;
        return out;
      });
    }).catch(function () { return []; });
  }

  function cases() {
    var mine = text(LINUX + "cases/index.json").then(JSON.parse).catch(function () { return []; });
    return Promise.all([mine, teacherCases()]).then(function (r) {
      var titles = r[0].map(function (c) { return c.title; });
      return r[0].concat(r[1].filter(function (c) { return titles.indexOf(c.title) < 0; }));
    });
  }

  function fromBundle(id, data) {
    data = data || {};
    var meta = data.meta || {}, files = data.files || {}, m = {};
    Object.keys(meta).forEach(function (k) { m[k] = meta[k]; });
    m.id = id;
    m.files = Object.keys(files).filter(function (f) { return /^(case|net|replay|bin)\//.test(f); }).sort();
    m.template = data.template || [];
    m.bodies = {};
    m.files.forEach(function (f) { m.bodies[f] = String(files[f] == null ? "" : files[f]); });
    m.teacher = true;
    return m;
  }

  function useCase(id, data) {
    id = cleanId(id);
    manifests[id] = Promise.resolve(fromBundle(id, data));
    if (installed === id) installed = "";
    return manifests[id];
  }

  function swap(s, map, keys) {
    keys.forEach(function (k) {
      s = s.replace(new RegExp("(^|[^A-Za-z0-9-])" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![A-Za-z0-9-])", "g"), function (m, pre) { return pre + map[k]; });
    });
    return s;
  }
  function learner() {
    var e = global.Identity && global.Identity.getEmail && global.Identity.getEmail();
    if (e) return String(e).toLowerCase();
    try {
      var k = localStorage.getItem("aayat_learner");
      if (!k) { k = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem("aayat_learner", k); }
      return k;
    } catch (err) { return "anon"; }
  }
  function pickVariant(m) {
    var n = m.variants.length + 1, key = "aayat_evidence_" + (m.base || m.id), q = /[?&]evidence=(\d+)/.exec(location.search || "");
    if (global.AAYAT_EVIDENCE != null) return Math.min(n - 1, Math.max(0, +global.AAYAT_EVIDENCE));
    if (q) return Math.min(n - 1, +q[1]);
    try { var s = localStorage.getItem(key); if (s != null && +s < n) return +s; } catch (e) {}
    var h = 2166136261, who = learner() + "|" + (m.base || m.id);
    for (var i = 0; i < who.length; i++) { h ^= who.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    var v = h % n;
    try { localStorage.setItem(key, String(v)); } catch (e) {}
    return v;
  }
  function personalise(m) {
    if (!m || !Array.isArray(m.variants) || !m.variants.length) return m;
    var v = pickVariant(m), out = {};
    Object.keys(m).forEach(function (k) { out[k] = m[k]; });
    out.variant = v;
    out.variantCount = m.variants.length + 1;
    if (!v) return out;
    var pick = m.variants[v - 1], map = pick.map, keys = Object.keys(map).sort(function (a, b) { return b.length - a.length; });
    var keep = { files: 1, variants: 1, id: 1, base: 1, caseDir: 1, levels: 1, guide: 1, variant: 1, variantCount: 1 };
    function deep(x) {
      if (typeof x === "string") return swap(x, map, keys);
      if (Array.isArray(x)) return x.map(deep);
      if (x && typeof x === "object") { var o = {}; Object.keys(x).forEach(function (k) { o[k] = deep(x[k]); }); return o; }
      return x;
    }
    Object.keys(m).forEach(function (k) { if (!keep[k]) out[k] = deep(m[k]); });
    out.template = (out.template || []).map(function (c) {
      var o = {};
      Object.keys(c).forEach(function (k) { o[k] = c[k]; });
      if (typeof o.s === "string") o.s = o.s.replace(/sha256:([0-9a-f]{64})/g, function (all, h) { return pick.hashes[h] ? "sha256:" + pick.hashes[h] : all; });
      if (typeof o.e === "string" && /\b[0-9a-f]{64}\b/.test(o.e)) delete o.e;
      return o;
    });
    out.map = map;
    out.mapKeys = keys;
    return out;
  }

  function manifest(id) {
    id = cleanId(id);
    if (!manifests[id]) {
      if (/^t\d+$/.test(id)) {
        manifests[id] = rpc("api_premium_get", { p_id: +id.slice(1) }).then(function (r) {
          if (!r || !r.ok || !r.item) throw new Error((r && r.error) || "Couldn't load this case.");
          return fromBundle(id, r.item.data);
        });
      } else manifests[id] = text(LINUX + "cases/" + id + "/manifest.json").then(JSON.parse).then(personalise);
      manifests[id].catch(function () { delete manifests[id]; });
    }
    return manifests[id];
  }

  function body(m, f) {
    if (m.bodies) return Promise.resolve(m.bodies[f] == null ? "" : m.bodies[f]);
    var p = text(LINUX + "cases/" + (m.caseDir || m.base || m.id) + "/" + f);
    return m.map ? p.then(function (t) { return /\u0000/.test(t) ? t : swap(t, m.map, m.mapKeys); }) : p;
  }

  function caseFiles(id) {
    return manifest(id).then(function (m) {
      var want = m.files.filter(function (f) { return /^case\//.test(f); });
      return Promise.all(want.map(function (f) { return body(m, f); })).then(function (all) {
        var out = {};
        want.forEach(function (f, i) { out[f.slice(5)] = all[i]; });
        return out;
      });
    });
  }

  function netFile(id, name) {
    return manifest(id).then(function (m) {
      var f = "net/" + String(name || "").replace(/^\/+|\.\.+/g, "");
      return m.files.indexOf(f) < 0 ? null : body(m, f);
    }).catch(function () { return null; });
  }

  var batch = 0;
  function viaShare(dest, bodies) {
    if (!vm || !vm.create_file) return Promise.reject(new Error("no share"));
    var k = ++batch, enc = new TextEncoder();
    var list = dest.map(function (d, i) { return "x" + k + "_" + i + " " + d; }).join("\n") + "\n";
    return Promise.all(bodies.map(function (b, i) {
      return vm.create_file("/x" + k + "_" + i, enc.encode(b.replace(/\r/g, "")));
    }).concat([vm.create_file("/x" + k + "_list", enc.encode(list))])).then(function () {
      return "while read f d; do mkdir -p \"$(dirname \"$d\")\"; cp \"/mnt/$f\" \"$d\"; done < /mnt/x" + k + "_list\nrm -f /mnt/x" + k + "_*";
    });
  }

  function installCase(id, status) {
    id = cleanId(id);
    if (installed === id) return Promise.resolve(manifests[id]);
    if (installing && installing.id === id) return installing.p;
    var p = Promise.all([boot(status), manifest(id)]).then(function (r) {
      var m = r[1];
      if (status) status("Loading the case files and network tools…");
      return Promise.all(TOOLS.map(function (t) { return text(LINUX + "tools/" + t); }).concat(m.files.map(function (f) {
        return body(m, f);
      }))).then(function (all) {
        var dest = [], bodies = [];
        TOOLS.forEach(function (t, i) { dest.push("/usr/local/bin/" + t); bodies.push(all[i]); });
        m.files.forEach(function (f, i) {
          if (/^case\//.test(f)) dest.push("/root/case/" + f.slice(5));
          else if (/^net\//.test(f)) dest.push(NET + "/" + f.slice(4));
          else if (/^replay\//.test(f)) dest.push(REPLAY + "/" + f.slice(7));
          else if (/^bin\//.test(f)) dest.push(SHIMS + "/" + f.slice(4));
          else if (/^lab\//.test(f)) dest.push(LABDIR + "/" + f.slice(4));
          else return;
          bodies.push(all[TOOLS.length + i]);
        });
        var head = ["for p in $(ps | grep '[a]ayat/lab/bg/' | awk '{print $1}'); do kill $p 2>/dev/null; done", "mkdir -p /root/case /usr/local/bin /usr/local/share/aayat",
          "rm -rf /root/case/* " + NET + " " + REPLAY + " " + SHIMS + " " + LABDIR, "mkdir -p " + NET + "/www " + REPLAY + " " + SHIMS + " " + LABDIR,
          "export PATH=" + SHIMS + ":/usr/local/bin:$PATH"];
        var tail = ["chmod +x /usr/local/bin/* " + SHIMS + "/* /root/case/suspect/* " + LABDIR + "/*.sh " + LABDIR + "/bg/*.sh 2>/dev/null; true",
          "[ -f " + LABDIR + "/setup.sh ] && sh " + LABDIR + "/setup.sh >/dev/null 2>&1",
          "for f in " + LABDIR + "/bg/*.sh; do [ -f \"$f\" ] && (setsid sh \"$f\" >/dev/null 2>&1 &); done", "cd /root/case"];
        return viaShare(dest, bodies).then(function (script) { return script; }, function () {
          var lines = [], n = 0;
          dest.forEach(function (path, i) {
            var eof = MARK + "_F" + (n++) + "__", body = bodies[i].replace(/\r/g, "").replace(/\t/g, "    ");
            lines.push("mkdir -p \"$(dirname " + path + ")\"", "cat > " + path + " <<'" + eof + "'\n" + body + (/\n$/.test(body) ? "" : "\n") + eof);
          });
          return lines.join("\n");
        }).then(function (script) { return shell(head.concat([script], tail).join("\n"), { hide: true }); });
      }).then(function () { installed = id; if (status) status(""); return m; });
    });
    installing = { id: id, p: p };
    p.then(function () { installing = null; }, function () { installing = null; });
    return p;
  }

  function send(data) { if (vm) vm.serial0_send(data); }
  function onOutput(fn) { listeners.push(fn); }
  function busy() { return !!job; }
  function restart() {
    if (!vm) return;
    installed = ""; job = null; muted = 0; queue = Promise.resolve();
    booting = new Promise(function (ok) { waitPrompt = ok; seen = ""; });
    vm.restart();
  }

  global.AayatVM = { boot: boot, shell: shell, stop: stop, installCase: installCase, manifest: manifest, cases: cases,
    caseFiles: caseFiles, netFile: netFile, useCase: useCase, send: send, onOutput: onOutput, busy: busy, restart: restart, root: ROOT };
})(window);
