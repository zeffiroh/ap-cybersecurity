(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var ME = document.currentScript && document.currentScript.src;
  var ATTACK_URL = ME ? ME.replace(/theme\/tool-ioc\.js.*$/, "attack/enterprise.json") : "";
  var NOT_TLD = /^(log|txt|csv|json|jsonl|exe|dll|bin|cfg|conf|sh|py|js|php|html|htm|md|docm|docx|xlsx|xls|pdf|zip|tar|gz|pcap|eml|lnk|bat|ps1|sys|tmp|bak|old|ini|xml|yml|yaml|png|jpg|gif|svg|css|db|so|key|pem|crt|locked|kstrl|lan_|inf)$/i;
  var TLD = /^([a-z]{2}|com|net|org|edu|gov|mil|int|info|biz|name|pro|io|app|dev|cloud|xyz|top|site|online|shop|store|tech|ai|club|live|link|click|zip|mov|example|test|lan|local|localdomain|internal|corp|home|arpa|onion|bank|support|services|online|digital|email|host|website|space|fun|icu|buzz|monster|rest|bar|quest|cyou|sbs|cfd)$/i;
  var CSS = ".ti-box .ti-heat{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:4px;margin-top:8px}" +
    ".ti-box .ti-col{border:1px solid #ccc;background:#fafafa;font-size:11.5px;min-height:60px}.ti-box .ti-col h5{margin:0;padding:4px;background:#e8e8e8;font-size:11px;border-bottom:1px solid #ccc}" +
    ".ti-box .ti-col div{padding:3px 4px;border-bottom:1px solid #eee}.ti-box .ti-col div.on{background:#c0392b;color:#fff}.ti-box .ti-col.on h5{background:#c0392b;color:#fff}" +
    ".ti-box td.ti-v{font:12px ui-monospace,Consolas,monospace;word-break:break-all}";

  var attackData = null;
  function attack() {
    if (!attackData) attackData = fetch(ATTACK_URL).then(function (r) { if (!r.ok) throw new Error("no attack"); return r.json(); });
    attackData.catch(function () { attackData = null; });
    return attackData;
  }

  function refang(s) {
    return String(s).replace(/hxxp/gi, "http").replace(/\[\.\]|\(\.\)|\{\.\}|\[dot\]/gi, ".").replace(/\[:\]/g, ":").replace(/\[@\]|\[at\]/gi, "@");
  }
  function defang(v, type) {
    if (type === "sha256" || type === "sha1" || type === "md5" || type === "cve") return v;
    return String(v).replace(/^http/i, "hxxp").replace(/\./g, "[.]");
  }
  function privateIp(ip) {
    var p = ip.split(".").map(Number);
    return p[0] === 10 || p[0] === 127 || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 169 && p[1] === 254) || p[0] === 0;
  }

  function extract(files) {
    var found = {};
    function add(type, v, file) {
      var k = type + " " + v.toLowerCase();
      var x = found[k] || (found[k] = { type: type, value: type === "url" ? v : v.toLowerCase(), count: 0, files: {} });
      x.count++;
      x.files[file] = 1;
    }
    Object.keys(files).sort().forEach(function (name) {
      if (/intel|known_bad/i.test(K.base(name))) return;
      var t = refang(files[name]), m, re;
      re = /\bhttps?:\/\/[^\s"'<>()\]]+/gi;
      while ((m = re.exec(t))) add("url", m[0].replace(/[.,;]+$/, ""), name);
      re = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,24}\b/g;
      while ((m = re.exec(t))) add("email", m[0], name);
      re = /(?:^|[^\d.])((?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3})(?![\d.]*\d)/g;
      while ((m = re.exec(t))) add(privateIp(m[1]) ? "ip (internal)" : "ip", m[1], name);
      re = /\b(?:[a-f0-9]{64}|[a-f0-9]{40}|[a-f0-9]{32})\b/gi;
      while (!/users|shadow|hash|passwd/i.test(K.base(name)) && (m = re.exec(t))) add(m[0].length === 64 ? "sha256" : m[0].length === 40 ? "sha1" : "md5", m[0], name);
      re = /\bCVE-\d{4}-\d{4,7}\b/gi;
      while ((m = re.exec(t))) add("cve", m[0].toUpperCase(), name);
      re = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z][a-z0-9-]{1,23})\b/gi;
      while ((m = re.exec(t))) {
        var d = m[0], tld = m[1];
        if (NOT_TLD.test(tld) || !TLD.test(tld) || /^\d+\./.test(d) || t.charAt(m.index - 1) === "@" || /^[a-f0-9]+$/i.test(d.replace(/\./g, ""))) continue;
        if (/^(e\.g|i\.e|etc|vs)$/i.test(d)) continue;
        add(/\.(lan|local|internal|corp|home|test)$/i.test(d) ? "domain (internal)" : "domain", d, name);
      }
    });
    return Object.keys(found).map(function (k) { var x = found[k]; x.files = Object.keys(x.files); return x; })
      .sort(function (a, b) { return a.type < b.type ? -1 : a.type > b.type ? 1 : b.count - a.count; });
  }

  function intel(files) {
    var db = {};
    function put(v, o) { db[String(v).toLowerCase()] = o; }
    Object.keys(files).forEach(function (n) {
      var b = K.base(n);
      if (/intel.*\.json$/i.test(b)) {
        var d = K.json(files[n]);
        (Array.isArray(d) ? d : d && d.indicators || []).forEach(function (x) {
          if (x && x.indicator) put(x.indicator, { verdict: String(x.verdict || "suspicious"), source: x.source || K.base(n), tags: x.tags || [], attack: x.attack || [] });
        });
      } else if (/known_bad/i.test(b)) {
        String(files[n]).replace(/\r/g, "").split("\n").forEach(function (l) {
          var m = /^(domain|ip|url|sha256|sha1|md5|string)\s+(\S+)\s*(.*)$/i.exec(l.trim()) || /^([a-f0-9]{32,64})\s+(.*)$/i.exec(l.trim());
          if (!m) return;
          if (m.length === 4) put(m[2], { verdict: "malicious", source: K.base(n), tags: m[3] ? [m[3]] : [], attack: [] });
          else put(m[1], { verdict: "malicious", source: K.base(n), tags: m[2] ? [m[2]] : [], attack: [] });
        });
      }
    });
    return db;
  }
  function lookup(db, ioc) {
    if (db[ioc.value]) return db[ioc.value];
    if (ioc.type === "url") {
      var host = ioc.value.replace(/^https?:\/\//i, "").split(/[/:?#]/)[0].toLowerCase();
      if (db[host]) return db[host];
    }
    if (ioc.type === "email" && ioc.value.indexOf("@") > 0) return lookup(db, { type: "domain", value: ioc.value.split("@").pop().toLowerCase() });
    if (/^domain/.test(ioc.type)) {
      if (db[ioc.value]) return db[ioc.value];
      var parts = ioc.value.split(".");
      for (var i = 1; i < parts.length - 1; i++) if (db[parts.slice(i).join(".")]) return db[parts.slice(i).join(".")];
    }
    return null;
  }

  function mount(el, ctx) {
    K.css("tool-ioc-css", CSS);
    var files = {}, iocs = [], db = {}, mapped = {}, A = null;
    var F = K.frame(el, ctx, {
      title: "Indicators and ATT&CK", cls: "ti-box",
      body: '<div class="tl-row"><label>Show <select data-r="f"><option value="">Everything found</option><option value="hit">Only intel matches</option>' +
        '<option value="ext">External only</option></select></label><label class="tl-grow">Filter <input data-r="q" placeholder="part of an indicator"></label>' +
        '<label>Map a technique <input data-r="tech" placeholder="T1053.005" size="11"></label><button type="button" class="btn" data-r="map">Map</button></div><datalist></datalist>',
      actions: '<button type="button" class="btn dark" data-r="go">Extract indicators</button><button type="button" class="btn" data-r="csv">Download CSV</button>' +
        '<button type="button" class="btn" data-r="share">Copy defanged list</button>',
      showLabel: "Show the recorded mapping",
      show: function (a) { (a.attack || []).forEach(function (t) { mapped[t] = 1; }); heat(); },
      after: '<div class="tl-scroll" data-r="list" hidden></div><div class="ti-heat" data-r="heat"></div><p class="tl-msg" style="font-size:11px;color:#555" data-r="terms"></p>'
    });
    var init = F.saved || F.st;
    (init.attack || []).forEach(function (t) { if (t) mapped[t] = 1; });
    function keep() { F.remember({ attack: Object.keys(mapped) }); }
    function shown() {
      var f = F.r("f").value, q = F.r("q").value.trim().toLowerCase();
      return iocs.filter(function (x) {
        if (f === "hit" && !x.intel) return false;
        if (f === "ext" && /internal/.test(x.type)) return false;
        return !q || x.value.indexOf(q) >= 0;
      });
    }
    function list() {
      var rows = shown();
      F.r("list").hidden = false;
      F.r("list").innerHTML = '<table class="tl-table"><tr><th>Type</th><th>Indicator</th><th>Seen</th><th>Intel</th><th>ATT&amp;CK</th></tr>' + rows.slice(0, 600).map(function (x) {
        var v = x.intel ? x.intel.verdict : "";
        return "<tr><td>" + K.esc(x.type) + '</td><td class="ti-v">' + K.esc(x.value) + "</td><td>" + x.count + " in " + x.files.map(K.base).map(K.esc).join(", ") + "</td><td>" +
          (x.intel ? '<span class="tl-pill ' + (v === "malicious" ? "hi" : v === "benign" ? "ok" : "mid") + '">' + K.esc(v) + "</span> " + K.esc([].concat(x.intel.tags).join(", ")) + " <small>(" + K.esc(x.intel.source) + ")</small>" : "") +
          "</td><td>" + (x.intel && x.intel.attack.length ? x.intel.attack.map(K.esc).join(" ") : "") + "</td></tr>";
      }).join("") + "</table>";
    }
    function techName(id) {
      if (!A) return "";
      var t = A.techniques.filter(function (x) { return x[0] === id; })[0];
      return t ? t[1] : "";
    }
    function heat() {
      if (!A) return;
      var ids = Object.keys(mapped);
      F.r("heat").innerHTML = A.tactics.map(function (tc) {
        var inT = ids.filter(function (id) { var t = A.techniques.filter(function (x) { return x[0] === id; })[0]; return t && t[2].indexOf(tc.short) >= 0; });
        return '<div class="ti-col' + (inT.length ? " on" : "") + '"><h5>' + K.esc(tc.name) + (inT.length ? " (" + inT.length + ")" : "") + "</h5>" +
          inT.map(function (id) { return '<div class="on" title="' + K.esc(id) + '">' + K.esc(id + " " + techName(id)) + "</div>"; }).join("") + "</div>";
      }).join("");
      var unknown = ids.filter(function (id) { return !techName(id); });
      F.r("terms").textContent = (unknown.length ? "Not in ATT&CK " + A.version + ": " + unknown.join(", ") + ". " : "") + (A.terms || "");
    }
    function result() {
      var bad = iocs.filter(function (x) { return x.intel && x.intel.verdict === "malicious"; });
      F.ready({ n: bad.length, iocs: bad.map(function (x) { return x.value; }), attack: Object.keys(mapped), blank: ["iocs", "attack"] },
        "Indicators: " + iocs.length + " found, " + bad.length + " known bad; mapped to " + Object.keys(mapped).length + " ATT&CK technique" + (Object.keys(mapped).length === 1 ? "" : "s"));
      return bad;
    }
    F.r("go").addEventListener("click", function () {
      iocs = extract(files);
      iocs.forEach(function (x) {
        x.intel = lookup(db, x);
        if (x.intel) x.intel.attack.forEach(function (t) { mapped[t] = 1; });
      });
      var bad = result();
      F.msg(iocs.length + " indicators in " + Object.keys(files).length + " files; " + bad.length + " match known-bad intel." + F.compare(bad.length, "extraction"));
      list();
      heat();
      keep();
    });
    ["f", "q"].forEach(function (k) { F.r(k).addEventListener(k === "f" ? "change" : "input", function () { if (iocs.length) list(); }); });
    F.r("map").addEventListener("click", function () {
      var id = F.r("tech").value.trim().toUpperCase().split(/\s/)[0];
      if (!/^T\d{4}(\.\d{3})?$/.test(id)) { F.msg("A technique ID looks like T1053 or T1053.005.", true); return; }
      if (mapped[id]) delete mapped[id]; else mapped[id] = 1;
      F.r("tech").value = "";
      heat();
      keep();
      if (iocs.length) result();
      F.msg((mapped[id] ? "Mapped " : "Removed ") + id + (techName(id) ? " " + techName(id) : "") + ".");
    });
    F.r("csv").addEventListener("click", function () {
      var rows = [["type", "indicator", "count", "files", "verdict", "tags", "attack"]].concat(iocs.map(function (x) {
        return [x.type, x.value, x.count, x.files.join(" "), x.intel ? x.intel.verdict : "", x.intel ? [].concat(x.intel.tags).join("; ") : "", x.intel ? x.intel.attack.join(" ") : ""];
      }));
      K.download("indicators.csv", rows.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\n") + "\n", "text/csv");
    });
    F.r("share").addEventListener("click", function () {
      var text = shown().filter(function (x) { return !/internal/.test(x.type); }).map(function (x) { return x.type + "\t" + defang(x.value, x.type); }).join("\n");
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { F.msg("Copied " + text.split("\n").filter(Boolean).length + " defanged indicators."); }, function () { F.msg("Couldn't copy.", true); });
    });

    F.note("Loading…");
    Promise.all([F.files(), attack().catch(function () { return null; })]).then(function (x) {
      files = K.textFiles(x[0]);
      db = intel(files);
      A = x[1];
      if (A) {
        var dl = el.querySelector("datalist"), id = "ti-techs-" + Math.random().toString(36).slice(2, 8);
        dl.id = id;
        F.r("tech").setAttribute("list", id);
        dl.innerHTML = A.techniques.map(function (t) { return '<option value="' + t[0] + '">' + K.esc(t[0] + " " + t[1]) + "</option>"; }).join("");
      }
      F.note(Object.keys(files).length + " files, " + Object.keys(db).length + " intel entries" + (A ? ", ATT&CK " + A.version : ""));
      heat();
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "ioc", title: "Indicators and ATT&CK", console: true, group: "SOC analyst", mount: mount, extract: extract, intel: intel, lookup: lookup, refang: refang, defang: defang });
})(window);
