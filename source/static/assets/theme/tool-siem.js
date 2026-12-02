(function (global) {
  "use strict";
  var PAGE = 50, MAX_ROWS = 500, MAX_BUCKETS = 2000;
  var MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var LOGS = /\.(log|csv|tsv|json|jsonl|ndjson)$/i;
  var META = { _time: 1, _raw: 1, source: 1, sourcetype: 1, index: 1 };
  var COLORS = ["#1a7f8e", "#d08a1e", "#6b5fd3", "#c8553d", "#3d86c6", "#6f8f2a", "#b84f97", "#7d7d7d", "#2f9e6f", "#a0522d"];
  var SPANS = [1, 5, 10, 30, 60, 300, 600, 1800, 3600, 10800, 21600, 43200, 86400, 604800, 2592000];

  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fail(msg) { var e = new Error(msg); e.user = true; return e; }
  function isNum(v) {
    if (typeof v === "number") return isFinite(v);
    return typeof v === "string" && /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(v);
  }
  function vals(e, f) { var v = e[f]; return v === undefined || v === null || v === "" ? [] : Array.isArray(v) ? v : [v]; }
  function first(v) { return Array.isArray(v) ? (v.length ? v[0] : null) : v === undefined ? null : v; }
  function cmp(a, b) {
    if (isNum(a) && isNum(b)) return Number(a) - Number(b);
    a = String(a); b = String(b);
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  function utc(y, mo, d, h, mi, s, ms, tz) { return (Date.UTC(y, mo, d, h || 0, mi || 0, s || 0, ms || 0) - (tz || 0) * 60000) / 1000; }
  function tzMin(z) {
    if (!z || z === "Z") return 0;
    var m = /^([+-])(\d{2}):?(\d{2})$/.exec(z);
    return m ? (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0;
  }
  function frac(f) { return f ? Math.round(Number("0." + f) * 1000) : 0; }
  function mon(s) { s = String(s).toLowerCase(); return own(MON, s) ? MON[s] : -1; }

  function timeOf(s, year) {
    s = String(s);
    var m = /^(\d{10})(?:\.(\d+))?(?![\d-])/.exec(s);
    if (m) return +m[1] + frac(m[2]) / 1000;
    m = /\[(\d{2})\/(\w{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2})(?: ([+-]\d{4}))?\]/.exec(s);
    if (m && mon(m[2]) >= 0) return utc(+m[3], mon(m[2]), +m[1], +m[4], +m[5], +m[6], 0, tzMin(m[7]));
    m = /^(\w{3})\s+(\d{1,2}) (\d{2}):(\d{2}):(\d{2})/.exec(s);
    if (m && mon(m[1]) >= 0) return utc(year, mon(m[1]), +m[2], +m[3], +m[4], +m[5]);
    m = /^(\d{2})-(\w{3})-(\d{4}) (\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?/.exec(s);
    if (m && mon(m[2]) >= 0) return utc(+m[3], mon(m[2]), +m[1], +m[4], +m[5], +m[6], frac(m[7]));
    m = /(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d+))?)?(Z|[+-]\d{2}:?\d{2})?)?/.exec(s.slice(0, 60));
    if (m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) return utc(+m[1], +m[2] - 1, +m[3], +m[4] || 0, +m[5] || 0, +m[6] || 0, frac(m[7]), tzMin(m[8]));
    return null;
  }

  function guessYear(texts) {
    var count = {}, best = null;
    texts.forEach(function (t) {
      var re = /\b(20\d{2})-\d{2}-\d{2}|\/\w{3}\/(20\d{2}):|-\w{3}-(20\d{2})\b/g, m, n = 0;
      while ((m = re.exec(t)) && n++ < 500) { var y = m[1] || m[2] || m[3]; count[y] = (count[y] || 0) + 1; }
    });
    Object.keys(count).forEach(function (y) { if (best === null || count[y] > count[best]) best = y; });
    return best ? +best : new Date().getUTCFullYear();
  }

  function put(e, k, v) {
    if (v === undefined || v === null || v === "" || v === "-") return;
    if (own(META, k)) k = "orig_" + k;
    if (!own(e, k)) e[k] = v;
  }
  function kv(e, text) {
    var re = /(?:^|[\s,;(\[])([A-Za-z_][\w.\-]*)=(?:"((?:[^"\\]|\\.)*)"|<([^>]*)>|([^\s,;)\]]*))/g, m;
    while ((m = re.exec(text))) {
      var v = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4];
      if (m[1].charAt(0) !== "_") put(e, m[1], v);
    }
  }
  function host(url) { var m = /^(?:[a-z]+:\/\/)?([^\/:?#\s]+)/i.exec(url || ""); return m ? m[1] : ""; }

  var RX = {
    access: /^(\S+) (\S+) (\S+) \[([^\]]+)\] "(\S+) (\S+?)(?: (HTTP\/[\d.]+))?" (\d{3}) (\d+|-)(?: "((?:[^"\\]|\\.)*)" "((?:[^"\\]|\\.)*)")?/,
    squid: /^(\d{10}(?:\.\d+)?)\s+(\d+)\s+(\S+)\s+([A-Z_]+)\/(\d{3})\s+(\d+)\s+(\S+)\s+(\S+)\s+(\S+)\s+([A-Z_]+)\/(\S+)(?:\s+(\S+))?/,
    syslog: /^(\w{3}\s+\d{1,2} \d{2}:\d{2}:\d{2}) (\S+) ([^\s:\[]+)(?:\[(\d+)\])?:\s?(.*)$/,
    bind: /client (?:@\S+ )?([0-9a-fA-F.:]+)#(\d+)(?: \([^)]*\))?: query: (\S+) IN (\S+)/,
    vpn: /(\S+)\/([0-9a-fA-F.:]+) peer (connected|disconnected)/,
    proxy: /^\S+[ T]\S+\s+(\d{1,3}(?:\.\d{1,3}){3})\s+(\S+)\s+(?:([A-Z_]+)\/(\d{3})\s+)?(GET|POST|PUT|HEAD|DELETE|CONNECT|OPTIONS|PATCH)\s+(\S+)/
  };

  function lineEvent(line, year) {
    var e = { _time: timeOf(line, year), _raw: line }, m;
    if ((m = RX.access.exec(line))) {
      e.sourcetype = "access_combined";
      put(e, "clientip", m[1]); put(e, "ident", m[2]); put(e, "user", m[3]); put(e, "method", m[5]); put(e, "uri", m[6]);
      put(e, "uri_path", m[6].split("?")[0]); put(e, "uri_query", m[6].split("?")[1]); put(e, "version", m[7]);
      put(e, "status", m[8]); put(e, "bytes", m[9]); put(e, "referer", m[10]); put(e, "useragent", m[11]);
      return e;
    }
    if ((m = RX.squid.exec(line))) {
      e.sourcetype = "squid";
      put(e, "duration", m[2]); put(e, "src_ip", m[3]); put(e, "action", m[4]); put(e, "status", m[5]); put(e, "bytes", m[6]);
      put(e, "method", m[7]); put(e, "url", m[8]); put(e, "dest_host", host(m[8])); put(e, "user", m[9]); put(e, "hierarchy", m[10]);
      put(e, "dest_ip", m[11]); put(e, "content_type", m[12]);
      return e;
    }
    if ((m = RX.syslog.exec(line))) {
      e.sourcetype = "syslog";
      var msg = m[5], x, sudo = false;
      put(e, "host", m[2]); put(e, "process", m[3]); put(e, "pid", m[4]); put(e, "message", msg);
      if ((x = /(Failed|Accepted) (\S+) for (invalid user )?(\S+) from (\S+) port (\d+)/.exec(msg))) {
        put(e, "action", x[1] === "Failed" ? "failure" : "success"); put(e, "auth_method", x[2]); put(e, "user", x[4]); put(e, "src_ip", x[5]); put(e, "src_port", x[6]);
      } else if ((x = /Invalid user (\S+) from (\S+)/.exec(msg))) {
        put(e, "action", "failure"); put(e, "user", x[1]); put(e, "src_ip", x[2]);
      } else if ((x = /^\s*(\S+) : .*?USER=(\S+) ; COMMAND=(.*)$/.exec(msg))) {
        put(e, "user", x[1]); put(e, "run_as", x[2]); put(e, "command", x[3]); sudo = true;
      } else if ((x = /connect from (\S+)\[([^\]]+)\]/.exec(msg))) {
        put(e, "src_host", x[1]); put(e, "src_ip", x[2]);
      }
      if ((x = /^([0-9A-F]{6,}): /.exec(msg))) put(e, "queue_id", x[1]);
      if (!sudo) kv(e, msg);
      return e;
    }
    if ((m = RX.bind.exec(line))) {
      e.sourcetype = "dns_query";
      put(e, "src_ip", m[1]); put(e, "src_port", m[2]); put(e, "query", m[3]); put(e, "record_type", m[4]);
      return e;
    }
    if ((m = RX.vpn.exec(line))) {
      e.sourcetype = "openvpn";
      put(e, "user", m[1]); put(e, "src_ip", m[2]); put(e, "action", m[3]);
      var a = /assigned (\S+)/.exec(line);
      if (a) put(e, "assigned_ip", a[1]);
      kv(e, line);
      return e;
    }
    if ((m = RX.proxy.exec(line))) {
      e.sourcetype = "proxy";
      put(e, "src_ip", m[1]); put(e, "user", m[2]); put(e, "action", m[3]); put(e, "status", m[4]); put(e, "method", m[5]);
      put(e, "url", m[6]); put(e, "dest_host", host(m[6]));
      kv(e, line);
      return e;
    }
    e.sourcetype = "generic";
    kv(e, line);
    return e;
  }

  function csvRows(text, sep) {
    var rows = [], row = [], cell = "", q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text.charAt(i);
      if (q) {
        if (c === '"' && text.charAt(i + 1) === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"' && cell === "") q = true;
      else if (c === sep) { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c !== "\r") cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.length > 1 || r[0] !== ""; });
  }
  var TIMEKEY = /^(_?time|timestamp|@timestamp|date|datetime|ts|event_?time|eventtime|created_?at|timecreated|timegenerated|utctime)$/i;
  function csvEvents(text, sep, year) {
    var rows = csvRows(text, sep);
    if (rows.length < 2) return [];
    var head = rows[0].map(function (h, i) { h = h.trim().replace(/[^\w.@-]+/g, "_").replace(/^_+|_+$/g, ""); return h || "field" + (i + 1); });
    var tcol = -1;
    head.forEach(function (h, i) { if (tcol < 0 && TIMEKEY.test(h)) tcol = i; });
    if (tcol < 0 && rows[1] && timeOf(rows[1][0] || "", year) !== null) tcol = 0;
    return rows.slice(1).map(function (r) {
      var raw = r.map(function (c) { return /[",\n]/.test(c) || (sep !== "," && c.indexOf(sep) >= 0) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(sep);
      var e = { _time: tcol >= 0 ? timeOf(r[tcol] || "", year) : null, _raw: raw, sourcetype: sep === "\t" ? "tsv" : "csv" };
      head.forEach(function (h, i) { if (r[i] !== undefined) put(e, h, r[i].trim()); });
      return e;
    });
  }

  function flatten(o, pre, out) {
    Object.keys(o).forEach(function (k) {
      var v = o[k], n = pre ? pre + "." + k : k;
      if (v && typeof v === "object" && !Array.isArray(v)) flatten(v, n, out);
      else if (Array.isArray(v)) {
        var plain = v.every(function (x) { return x === null || typeof x !== "object"; });
        out.push([n, plain ? v.filter(function (x) { return x !== null; }).map(String) : JSON.stringify(v)]);
      } else if (v !== null) out.push([n, typeof v === "boolean" ? String(v) : v]);
    });
    return out;
  }
  function jsonEvents(text, year) {
    var items = null, t = text.trim();
    try {
      var v = JSON.parse(t);
      if (Array.isArray(v)) items = v;
      else if (v && typeof v === "object") {
        var arr = Object.keys(v).filter(function (k) { return Array.isArray(v[k]) && v[k].length && v[k].every(function (x) { return x && typeof x === "object"; }); })[0];
        items = arr ? v[arr] : [v];
      }
    } catch (err) {
      items = [];
      t.split("\n").forEach(function (l) {
        l = l.trim();
        if (!l) return;
        try { var o = JSON.parse(l); if (o && typeof o === "object" && !Array.isArray(o)) items.push(o); } catch (e2) { items.push({ message: l }); }
      });
    }
    return (items || []).filter(function (o) { return o && typeof o === "object" && !Array.isArray(o); }).map(function (o) {
      var e = { _time: null, _raw: JSON.stringify(o), sourcetype: "json" };
      var flat = flatten(o, "", []);
      flat.forEach(function (p) {
        put(e, p[0], p[1]);
        if (e._time === null && TIMEKEY.test(p[0].split(".").pop()) && typeof p[1] !== "object") e._time = timeOf(String(p[1]), year);
      });
      flat.forEach(function (p) {
        var short = /^Data\.([^.]+)$/.exec(p[0]);
        if (short && !own(e, short[1]) && !own(META, short[1])) put(e, short[1], p[1]);
      });
      return e;
    });
  }

  function looksLikeLog(text) {
    var lines = text.split("\n").filter(function (l) { return l.trim(); }).slice(0, 40), hit = 0;
    lines.forEach(function (l) { if (timeOf(l, 2000) !== null) hit++; });
    return lines.length > 0 && hit / lines.length >= 0.6;
  }

  function index(files) {
    var names = Object.keys(files || {}).filter(function (n) { return typeof files[n] === "string" && files[n].indexOf("\u0000") < 0; }).sort();
    var picked = names.filter(function (n) { return !/(^|\/)disk\/[^\/]+\.json$/i.test(n) && (LOGS.test(n) || looksLikeLog(files[n])); });
    var year = guessYear(picked.map(function (n) { return files[n]; }));
    var events = [], sources = [], seq = 0;
    picked.forEach(function (name) {
      var text = String(files[name]).replace(/\r/g, ""), list, t = text.trim();
      if (/\.(json|jsonl|ndjson)$/i.test(name) || /^[\[{]/.test(t)) list = jsonEvents(text, year);
      else if (/\.csv$/i.test(name)) list = csvEvents(text, ",", year);
      else if (/\.tsv$/i.test(name)) list = csvEvents(text, "\t", year);
      else list = text.split("\n").filter(function (l) { return l.trim(); }).map(function (l) { return lineEvent(l, year); });
      if (!list.length) return;
      var types = {};
      list.forEach(function (e) {
        e.source = name;
        e.index = "main";
        e._seq = seq++;
        types[e.sourcetype] = (types[e.sourcetype] || 0) + 1;
        events.push(e);
      });
      var main = Object.keys(types).sort(function (a, b) { return types[b] - types[a]; })[0];
      if (main === "generic" && Object.keys(types).length > 1) main = Object.keys(types).filter(function (k) { return k !== "generic"; }).sort(function (a, b) { return types[b] - types[a]; })[0];
      list.forEach(function (e) { e.sourcetype = main; });
      sources.push({ name: name, sourcetype: main, count: list.length });
    });
    events.sort(function (a, b) {
      if (a._time === null || b._time === null) return a._time === null && b._time === null ? a._seq - b._seq : a._time === null ? 1 : -1;
      return b._time - a._time || a._seq - b._seq;
    });
    events.forEach(function (e) { delete e._seq; });
    return { events: events, sources: sources, year: year };
  }

  function splitPipes(q) {
    var out = [], cur = "", inQ = false, i, c;
    for (i = 0; i < q.length; i++) {
      c = q.charAt(i);
      if (inQ && c === "\\" && i + 1 < q.length) { cur += c + q.charAt(i + 1); i++; continue; }
      if (c === '"') inQ = !inQ;
      if (c === "|" && !inQ) { out.push(cur); cur = ""; continue; }
      cur += c;
    }
    if (inQ) throw fail("A quote \" is not closed.");
    out.push(cur);
    return out.map(function (s) { return s.trim(); });
  }
  function splitTop(s, sep) {
    var out = [], cur = "", inQ = false, depth = 0, i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (inQ && c === "\\" && i + 1 < s.length) { cur += c + s.charAt(i + 1); i++; continue; }
      if (c === '"') inQ = !inQ;
      else if (!inQ && c === "(") depth++;
      else if (!inQ && c === ")") depth--;
      if (c === sep && !inQ && depth === 0) { out.push(cur); cur = ""; continue; }
      cur += c;
    }
    out.push(cur);
    return out;
  }
  function unquote(s) {
    s = String(s).trim();
    return /^".*"$/.test(s) && s.length > 1 ? s.slice(1, -1).replace(/\\(["\\])/g, "$1") : s;
  }
  function words(s) {
    var out = [], re = /"((?:[^"\\]|\\.)*)"|[^\s,]+/g, m;
    while ((m = re.exec(s))) out.push(m[1] !== undefined ? m[1].replace(/\\(["\\])/g, "$1") : m[0]);
    return out;
  }

  function searchTokens(s) {
    var out = [], i = 0, n = s.length, c;
    while (i < n) {
      c = s.charAt(i);
      if (/\s/.test(c)) { i++; continue; }
      if (c === "(" || c === ")") { out.push({ p: c }); i++; continue; }
      var start = i, q = false, buf = "", allQ = c === '"';
      while (i < n) {
        c = s.charAt(i);
        if (q) {
          if (c === "\\" && i + 1 < n) { buf += s.charAt(i + 1); i += 2; continue; }
          if (c === '"') { q = false; i++; continue; }
          buf += c; i++; continue;
        }
        if (c === '"') { q = true; i++; continue; }
        if (/\s/.test(c) || c === "(" || c === ")") break;
        buf += c; i++;
      }
      if (q) throw fail("A quote \" is not closed.");
      var raw = s.slice(start, i);
      out.push({ w: buf, raw: raw, quoted: allQ && raw.length > 1 && raw.charAt(raw.length - 1) === '"' });
    }
    return out;
  }
  function wildFull(v) { return new RegExp("^" + reEsc(String(v)).replace(/\\\*/g, ".*") + "$", "i"); }
  function wildWord(v) {
    v = String(v);
    var body = reEsc(v).replace(/\\\*/g, "\\S*?");
    var left = /^[A-Za-z0-9]/.test(v) ? "(?:^|[^A-Za-z0-9])" : "";
    var right = /[A-Za-z0-9]$/.test(v) ? "(?![A-Za-z0-9])" : "";
    return new RegExp(left + body + right, "i");
  }
  var FIELD_OP = /^([A-Za-z_@][\w.\-{}@]*)(!=|<=|>=|=|<|>)/;
  function parseSearch(s) {
    var t = searchTokens(s), i = 0;
    function kw(k) { var x = t[i]; return x && !x.p && !x.quoted && x.raw === k; }
    function andE() {
      var list = [];
      while (i < t.length && t[i].p !== ")") {
        if (kw("AND")) { i++; continue; }
        list.push(orE());
      }
      return list.length === 1 ? list[0] : { and: list };
    }
    function orE() {
      var l = [notE()];
      while (kw("OR")) { i++; l.push(notE()); }
      return l.length === 1 ? l[0] : { or: l };
    }
    function notE() {
      if (kw("NOT")) { i++; return { not: notE() }; }
      return prim();
    }
    function prim() {
      var x = t[i];
      if (!x || kw("OR") || kw("AND")) throw fail("The search ends too early, or has OR, AND or NOT with nothing after it.");
      if (x.p === "(") {
        i++;
        var e = andE();
        if (!t[i] || t[i].p !== ")") throw fail("A bracket ( is not closed.");
        i++;
        return e;
      }
      if (x.p === ")") throw fail("There is a ) with no ( before it.");
      i++;
      return term(x);
    }
    function term(x) {
      var m = !x.quoted && FIELD_OP.exec(x.raw);
      if (m) {
        var v = x.w.slice(m[1].length + m[2].length);
        return { f: m[1], op: m[2], v: v, re: m[2] === "=" || m[2] === "!=" ? wildFull(v) : null };
      }
      if (x.w === "*") return { and: [] };
      return { kw: x.w, re: wildWord(x.w) };
    }
    var e = andE();
    if (i < t.length) throw fail("There is a ) with no ( before it.");
    return e;
  }
  function relOk(r, op) { return op === "<" ? r < 0 : op === ">" ? r > 0 : op === "<=" ? r <= 0 : op === ">=" ? r >= 0 : op === "!=" ? r !== 0 : r === 0; }
  function test(node, e) {
    if (node.and) return node.and.every(function (n) { return test(n, e); });
    if (node.or) return node.or.some(function (n) { return test(n, e); });
    if (node.not) return !test(node.not, e);
    if (node.kw !== undefined) return node.re.test(e._raw);
    var vs = vals(e, node.f);
    if (node.op === "=") return node.v === "*" ? vs.length > 0 : vs.some(function (x) { return node.re.test(String(x)); });
    if (node.op === "!=") return vs.length > 0 && !vs.some(function (x) { return node.re.test(String(x)); });
    return vs.some(function (x) { return relOk(cmp(x, node.v), node.op); });
  }
  function keywords(node, out) {
    out = out || [];
    if (node.and) node.and.forEach(function (n) { keywords(n, out); });
    else if (node.or) node.or.forEach(function (n) { keywords(n, out); });
    else if (node.kw !== undefined) out.push(node.re);
    return out;
  }

  function exprTokens(s) {
    var re = /\s*(?:(\d+(?:\.\d+)?(?:e[-+]?\d+)?)|"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|(==|!=|<=|>=|[=<>+\-*\/%(),])|([A-Za-z_@][\w.{}@]*))/y, out = [], m;
    re.lastIndex = 0;
    while (re.lastIndex < s.length) {
      if (/^\s*$/.test(s.slice(re.lastIndex))) break;
      var at = re.lastIndex;
      m = re.exec(s);
      if (!m) throw fail("Didn't understand \"" + s.slice(at).trim().slice(0, 20) + "\". Put text in double quotes.");
      if (m[1] !== undefined) out.push({ k: "num", v: m[1] });
      else if (m[2] !== undefined) out.push({ k: "str", v: m[2].replace(/\\(.)/g, "$1") });
      else if (m[3] !== undefined) out.push({ k: "fld", v: m[3].replace(/\\(.)/g, "$1") });
      else if (m[4] !== undefined) out.push({ k: "op", v: m[4] });
      else out.push({ k: "id", v: m[5] });
    }
    return out;
  }
  function parseExpr(s) {
    var t = exprTokens(s), i = 0;
    if (!t.length) throw fail("This command needs an expression.");
    function isOp(x, o) { return x && x.k === "op" && x.v === o; }
    function isW(x, w) { return x && x.k === "id" && x.v.toUpperCase() === w; }
    function bp(x) {
      if (!x) return 0;
      if (isW(x, "OR")) return 1;
      if (isW(x, "AND")) return 2;
      if (isW(x, "LIKE")) return 4;
      if (x.k === "op") {
        if (/^(==|=|!=|<|>|<=|>=)$/.test(x.v)) return 4;
        if (x.v === "+" || x.v === "-") return 5;
        if (/^[*\/%]$/.test(x.v)) return 6;
      }
      return 0;
    }
    function nud() {
      var x = t[i++];
      if (!x) throw fail("The expression ends too early.");
      if (x.k === "num") return { lit: Number(x.v) };
      if (x.k === "str") return { lit: x.v };
      if (x.k === "fld") return { fld: x.v };
      if (isOp(x, "(")) {
        var e = expr(0);
        if (!isOp(t[i++], ")")) throw fail("A bracket ( is not closed.");
        return e;
      }
      if (isOp(x, "-")) return { un: "-", a: expr(7) };
      if (isW(x, "NOT")) return { un: "NOT", a: expr(3) };
      if (x.k === "id") {
        var u = x.v.toUpperCase();
        if (u === "TRUE") return { lit: true };
        if (u === "FALSE") return { lit: false };
        if (u === "NULL") return { lit: null };
        if (isOp(t[i], "(")) {
          i++;
          var args = [];
          if (!isOp(t[i], ")")) {
            args.push(expr(0));
            while (isOp(t[i], ",")) { i++; args.push(expr(0)); }
          }
          if (!isOp(t[i++], ")")) throw fail("The brackets after " + x.v + " are not closed.");
          var fn = x.v.toLowerCase();
          if (!own(FN, fn)) throw fail("Unknown function " + x.v + "(). This search knows: " + Object.keys(FN).sort().join(", ") + ".");
          return { fn: fn, args: args };
        }
        return { fld: x.v };
      }
      throw fail("Didn't expect " + x.v + " here.");
    }
    function expr(rbp) {
      var left = nud();
      while (bp(t[i]) > rbp) {
        var op = t[i++];
        left = { bin: op.k === "op" ? op.v : op.v.toUpperCase(), a: left, b: expr(bp(op)) };
      }
      return left;
    }
    var e = expr(0);
    if (i < t.length) throw fail("Didn't expect " + t[i].v + " here.");
    return e;
  }
  function truthy(v) { return v === true || (v !== null && v !== undefined && v !== false && v !== "" && v !== 0); }
  function toNum(v) { v = first(v); return isNum(v) ? Number(v) : null; }
  function ipNum(ip) {
    var p = String(ip).split(".");
    if (p.length !== 4 || p.some(function (x) { return !/^\d{1,3}$/.test(x) || +x > 255; })) return null;
    return ((+p[0] * 256 + +p[1]) * 256 + +p[2]) * 256 + +p[3];
  }
  function strftime(t, f) {
    if (!isNum(t)) return null;
    var d = new Date(Number(t) * 1000), p = function (n, w) { return String(n).padStart(w || 2, "0"); };
    return String(f).replace(/%([YmdHMSaAbBjpyeTF%])/g, function (m, c) {
      switch (c) {
        case "Y": return d.getUTCFullYear();
        case "y": return p(d.getUTCFullYear() % 100);
        case "m": return p(d.getUTCMonth() + 1);
        case "d": return p(d.getUTCDate());
        case "e": return d.getUTCDate();
        case "H": return p(d.getUTCHours());
        case "M": return p(d.getUTCMinutes());
        case "S": return p(d.getUTCSeconds());
        case "a": return DAYS[d.getUTCDay()];
        case "A": return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getUTCDay()];
        case "b": return MONTHS[d.getUTCMonth()];
        case "B": return ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][d.getUTCMonth()];
        case "j": return p(Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1, 3);
        case "p": return d.getUTCHours() < 12 ? "AM" : "PM";
        case "T": return p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds());
        case "F": return d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate());
        default: return "%";
      }
    });
  }
  function userRe(p, flags) {
    try { return new RegExp(String(p).replace(/\(\?P</g, "(?<"), flags || ""); } catch (e) { throw fail("That regular expression doesn't work: " + e.message); }
  }
  var FN = {
    like: function (a) { var v = first(a[0]); if (v === null) return false; var re = new RegExp("^" + reEsc(String(a[1])).replace(/%/g, ".*").replace(/_/g, ".") + "$", "s"); return re.test(String(v)); },
    match: function (a) { var v = first(a[0]); return v !== null && userRe(a[1]).test(String(v)); },
    isnull: function (a) { return a[0] === null || a[0] === undefined || (Array.isArray(a[0]) && !a[0].length); },
    isnotnull: function (a) { return !FN.isnull(a); },
    isnum: function (a) { return isNum(first(a[0])); },
    isstr: function (a) { var v = first(a[0]); return v !== null && !isNum(v); },
    len: function (a) { var v = first(a[0]); return v === null ? null : String(v).length; },
    lower: function (a) { var v = first(a[0]); return v === null ? null : String(v).toLowerCase(); },
    upper: function (a) { var v = first(a[0]); return v === null ? null : String(v).toUpperCase(); },
    trim: function (a) { var v = first(a[0]); return v === null ? null : String(v).trim(); },
    tonumber: function (a) { var v = first(a[0]); if (v === null) return null; if (a[1] !== undefined) { var n = parseInt(String(v), Number(a[1])); return isNaN(n) ? null : n; } return isNum(v) ? Number(v) : null; },
    tostring: function (a) { var v = first(a[0]); return v === null ? null : String(v); },
    if: function (a) { return truthy(a[0]) ? a[1] : a[2] === undefined ? null : a[2]; },
    round: function (a) { var v = toNum(a[0]), d = a[1] === undefined ? 0 : Number(a[1]); if (v === null) return null; var k = Math.pow(10, d); return Math.round(v * k) / k; },
    floor: function (a) { var v = toNum(a[0]); return v === null ? null : Math.floor(v); },
    ceil: function (a) { var v = toNum(a[0]); return v === null ? null : Math.ceil(v); },
    abs: function (a) { var v = toNum(a[0]); return v === null ? null : Math.abs(v); },
    coalesce: function (a) { for (var i = 0; i < a.length; i++) if (!FN.isnull([a[i]])) return a[i]; return null; },
    cidrmatch: function (a) {
      var m = /^([\d.]+)\/(\d{1,2})$/.exec(String(a[0])), ip = ipNum(first(a[1])), net = m && ipNum(m[1]);
      if (!m || ip === null || net === null) return false;
      var bits = +m[2], size = Math.pow(2, 32 - bits);
      return Math.floor(ip / size) === Math.floor(net / size);
    },
    substr: function (a) { var v = first(a[0]); if (v === null) return null; v = String(v); var s = Number(a[1]); s = s < 0 ? v.length + s : s - 1; return a[2] === undefined ? v.substr(Math.max(0, s)) : v.substr(Math.max(0, s), Number(a[2])); },
    replace: function (a) { var v = first(a[0]); return v === null ? null : String(v).replace(userRe(a[1], "g"), String(a[2]).replace(/\\(\d)/g, "$$$1")); },
    mvcount: function (a) { return a[0] === null || a[0] === undefined ? null : Array.isArray(a[0]) ? a[0].length : 1; },
    strftime: function (a) { return strftime(first(a[0]), a[1]); },
    split: function (a) { var v = first(a[0]); return v === null ? null : String(v).split(String(a[1])); },
    now: function () { return Math.floor(Date.now() / 1000); },
    _kcontains: function (a) { return kText(a, function (v, s) { return v.toLowerCase().indexOf(s.toLowerCase()) >= 0; }); },
    _kcontains_cs: function (a) { return kText(a, function (v, s) { return v.indexOf(s) >= 0; }); },
    _khas: function (a) { return kText(a, function (v, s) { return new RegExp("(?:^|[^A-Za-z0-9])" + reEsc(s) + "(?![A-Za-z0-9])", "i").test(v); }); },
    _khas_cs: function (a) { return kText(a, function (v, s) { return new RegExp("(?:^|[^A-Za-z0-9])" + reEsc(s) + "(?![A-Za-z0-9])").test(v); }); },
    _kstartswith: function (a) { return kText(a, function (v, s) { return v.toLowerCase().indexOf(s.toLowerCase()) === 0; }); },
    _kstartswith_cs: function (a) { return kText(a, function (v, s) { return v.indexOf(s) === 0; }); },
    _kendswith: function (a) { return kText(a, function (v, s) { return v.length >= s.length && v.toLowerCase().slice(v.length - s.length) === s.toLowerCase(); }); },
    _kendswith_cs: function (a) { return kText(a, function (v, s) { return v.length >= s.length && v.slice(v.length - s.length) === s; }); },
    _keq: function (a) { return kText(a, function (v, s) { return v.toLowerCase() === s.toLowerCase(); }); },
    _kin: function (a) { var v = a[0], list = a.slice(1).map(function (x) { return String(first(x)); }); return (Array.isArray(v) ? v : [v]).some(function (x) { return x !== null && x !== undefined && list.indexOf(String(x)) >= 0; }); },
    _kini: function (a) { var v = a[0], list = a.slice(1).map(function (x) { return String(first(x)).toLowerCase(); }); return (Array.isArray(v) ? v : [v]).some(function (x) { return x !== null && x !== undefined && list.indexOf(String(x).toLowerCase()) >= 0; }); },
    _kstrcat: function (a) { return a.map(function (x) { x = first(x); return x === null || x === undefined ? "" : String(x); }).join(""); },
    _ksubstring: function (a) { var v = first(a[0]); if (v === null) return null; v = String(v); var s = Math.max(0, Number(a[1]) || 0); return a[2] === undefined ? v.substr(s) : v.substr(s, Number(a[2])); },
    _kextract: function (a) { var v = first(a[2]); if (v === null || v === undefined) return null; var m = userRe(a[0]).exec(String(v)); return m && m[Number(a[1]) || 0] !== undefined ? m[Number(a[1]) || 0] : null; },
    _kinrange: function (a) { return FN.cidrmatch([a[1], a[0]]); },
    _kdatetime: function (a) { var t = timeOf(String(first(a[0])), new Date().getUTCFullYear()); if (t === null) throw fail("Didn't understand datetime(" + a[0] + "). Write it like datetime(2026-11-03 02:00:00)."); return t; }
  };
  function kText(a, test) {
    var v = a[0], s = first(a[1]);
    if (s === null || s === undefined) return false;
    return (Array.isArray(v) ? v : [v]).some(function (x) { return x !== null && x !== undefined && test(String(x), String(s)); });
  }
  function evalE(n, e) {
    if (own(n, "lit")) return n.lit;
    if (n.fld !== undefined) { var v = e[n.fld]; return v === undefined || v === "" ? null : v; }
    if (n.un === "-") { var x = toNum(evalE(n.a, e)); return x === null ? null : -x; }
    if (n.un === "NOT") return !truthy(evalE(n.a, e));
    if (n.fn) return FN[n.fn](n.args.map(function (a) { return evalE(a, e); }));
    var o = n.bin;
    if (o === "AND") return truthy(evalE(n.a, e)) && truthy(evalE(n.b, e));
    if (o === "OR") return truthy(evalE(n.a, e)) || truthy(evalE(n.b, e));
    var a = evalE(n.a, e), b = evalE(n.b, e);
    if (o === "LIKE") return FN.like([a, b]);
    if (/^(==|=|!=|<|>|<=|>=)$/.test(o)) {
      if (a === null || b === null) return false;
      var as = Array.isArray(a) ? a : [a], bv = first(b), op = o === "==" ? "=" : o;
      return op === "!=" ? !as.some(function (x) { return cmp(x, bv) === 0; }) : as.some(function (x) { return relOk(cmp(x, bv), op); });
    }
    a = first(a); b = first(b);
    if (a === null || b === null) return null;
    if (o === "+" && (!isNum(a) || !isNum(b))) return String(a) + String(b);
    var p = toNum(a), q = toNum(b);
    if (p === null || q === null) return null;
    if (o === "+") return p + q;
    if (o === "-") return p - q;
    if (o === "*") return p * q;
    if (o === "/") return q === 0 ? null : p / q;
    if (o === "%") return q === 0 ? null : p % q;
    return null;
  }

  var AGG = /^(count|c|dc|distinct_count|sum|avg|mean|min|max|range|values|list|earliest|latest|first|last|median)$/i;
  function parseAggs(s, need) {
    var parts = splitBy(s), out = [], re = /\s*,?\s*(\w+)(?:\(\s*([^)]*?)\s*\))?(?:\s+as\s+("(?:[^"\\]|\\.)*"|[\w.\-]+))?/gy, m, rest = parts.aggs.trim();
    re.lastIndex = 0;
    while (re.lastIndex < rest.length && !/^\s*$/.test(rest.slice(re.lastIndex))) {
      var at = re.lastIndex;
      m = re.exec(rest);
      if (!m) throw fail("Didn't understand \"" + rest.slice(at).trim() + "\".");
      var fn = m[1].toLowerCase();
      if (!AGG.test(fn)) throw fail("Unknown function " + m[1] + ". Use count, dc, sum, avg, min, max, values, earliest or latest.");
      fn = { c: "count", distinct_count: "dc", mean: "avg" }[fn] || fn;
      var field = m[2] ? unquote(m[2]) : "";
      if (fn !== "count" && !field) throw fail(fn + " needs a field, for example " + fn + "(bytes).");
      out.push({ fn: fn, field: field, as: m[3] ? unquote(m[3]) : (fn === "count" && !field ? "count" : m[1].toLowerCase() + "(" + field + ")") });
    }
    if (!out.length && need) throw fail("Say what to count, for example: stats count by src_ip");
    return { aggs: out, by: parts.by };
  }
  function splitBy(s) {
    var m = /\s+by\s+|^by\s+/i.exec(s);
    if (!m) return { aggs: s, by: [] };
    return { aggs: s.slice(0, m.index), by: words(s.slice(m.index + m[0].length)) };
  }
  function agg(rows, a) {
    var f = a.field, all = [], nums = [];
    if (a.fn === "count") return f ? rows.filter(function (r) { return vals(r, f).length; }).length : rows.length;
    rows.forEach(function (r) { vals(r, f).forEach(function (v) { all.push(v); if (isNum(v)) nums.push(Number(v)); }); });
    switch (a.fn) {
      case "dc": { var s = {}; all.forEach(function (v) { s[String(v)] = 1; }); return Object.keys(s).length; }
      case "sum": return nums.length ? nums.reduce(function (x, y) { return x + y; }, 0) : null;
      case "avg": return nums.length ? nums.reduce(function (x, y) { return x + y; }, 0) / nums.length : null;
      case "median": { if (!nums.length) return null; var n = nums.slice().sort(function (x, y) { return x - y; }); return n[Math.floor((n.length - 1) / 2)]; }
      case "min": return nums.length ? Math.min.apply(null, nums) : all.length ? all.slice().sort(cmp)[0] : null;
      case "max": return nums.length ? Math.max.apply(null, nums) : all.length ? all.slice().sort(cmp)[all.length - 1] : null;
      case "range": return nums.length ? Math.max.apply(null, nums) - Math.min.apply(null, nums) : null;
      case "values": { var u = {}; all.forEach(function (v) { u[String(v)] = 1; }); return Object.keys(u).sort(cmp).slice(0, 100); }
      case "list": return all.slice(0, 100).map(String);
      case "first": case "latest": { var r1 = rows.filter(function (r) { return vals(r, f).length; }); return pickT(r1, f, true); }
      case "last": case "earliest": { var r2 = rows.filter(function (r) { return vals(r, f).length; }); return pickT(r2, f, false); }
    }
    return null;
  }
  function pickT(rows, f, newest) {
    if (!rows.length) return null;
    var best = rows[0];
    rows.forEach(function (r) {
      if (r._time === null || r._time === undefined) return;
      if (best._time === null || best._time === undefined || (newest ? r._time > best._time : r._time < best._time)) best = r;
    });
    return first(best[f]);
  }
  function groups(rows, by) {
    var map = {}, order = [];
    rows.forEach(function (r) {
      var combos = [[]];
      by.forEach(function (f) {
        var vs = vals(r, f), nx = [];
        combos.forEach(function (c) { vs.forEach(function (v) { nx.push(c.concat([v])); }); });
        combos = nx;
      });
      combos.forEach(function (c) {
        var k = JSON.stringify(c.map(String));
        if (!own(map, k)) { map[k] = { key: c, rows: [] }; order.push(k); }
        map[k].rows.push(r);
      });
    });
    return order.map(function (k) { return map[k]; });
  }
  function byKey(a, b) {
    for (var i = 0; i < a.key.length; i++) { var r = cmp(a.key[i], b.key[i]); if (r) return r; }
    return 0;
  }

  function stats(rows, arg) {
    var p = parseAggs(arg, true);
    var gs = p.by.length ? groups(rows, p.by).sort(byKey) : [{ key: [], rows: rows }];
    var out = gs.map(function (g) {
      var o = {};
      p.by.forEach(function (f, i) { o[f] = g.key[i]; });
      p.aggs.forEach(function (a) { o[a.as] = agg(g.rows, a); });
      return o;
    });
    return { rows: out, cols: p.by.concat(p.aggs.map(function (a) { return a.as; })) };
  }
  function opts(s, names) {
    var o = {}, re = new RegExp("(?:^|\\s)(" + names.join("|") + ")\\s*=\\s*(\"[^\"]*\"|\\S+)", "gi");
    var rest = s.replace(re, function (m, k, v) { o[k.toLowerCase()] = unquote(v); return " "; });
    return { o: o, rest: rest.trim() };
  }
  function spanOf(v) {
    var m = /^(\d+(?:\.\d+)?)\s*(s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days|w|week|weeks|mon|month|months)?$/i.exec(String(v).trim());
    if (!m) throw fail("Didn't understand span=" + v + ". Try span=5m, span=1h or span=1d.");
    var u = (m[2] || "s").toLowerCase(), k = /^s/.test(u) ? 1 : /^mon/.test(u) ? 2592000 : /^m/.test(u) ? 60 : /^h/.test(u) ? 3600 : /^d/.test(u) ? 86400 : 604800;
    var s = Number(m[1]) * k;
    if (!(s > 0)) throw fail("The span must be more than zero.");
    return s;
  }
  function autoSpan(lo, hi, want) {
    var range = Math.max(1, hi - lo);
    for (var i = 0; i < SPANS.length; i++) if (range / SPANS[i] <= want) return SPANS[i];
    return SPANS[SPANS.length - 1];
  }
  function timechart(rows, arg) {
    var p = opts(arg, ["span", "limit", "useother", "bins"]), parsed = parseAggs(p.rest || "count", false);
    if (!parsed.aggs.length) parsed.aggs = [{ fn: "count", field: "", as: "count" }];
    var timed = rows.filter(function (r) { return typeof r._time === "number"; });
    if (parsed.by.length > 1) throw fail("timechart can split by one field only.");
    if (parsed.by.length && parsed.aggs.length > 1) throw fail("With by, timechart takes one function, for example: timechart count by status");
    if (!timed.length) return { rows: [], cols: ["_time"] };
    var lo = Infinity, hi = -Infinity;
    timed.forEach(function (r) { if (r._time < lo) lo = r._time; if (r._time > hi) hi = r._time; });
    var span = p.o.span ? spanOf(p.o.span) : autoSpan(lo, hi, p.o.bins ? Number(p.o.bins) : 60);
    var start = Math.floor(lo / span) * span, n = Math.floor((hi - start) / span) + 1;
    if (n > MAX_BUCKETS) throw fail("That makes " + n + " time slots. Use a bigger span, for example span=1h.");
    var slots = [], i;
    for (i = 0; i < n; i++) slots.push([]);
    timed.forEach(function (r) { slots[Math.floor((r._time - start) / span)].push(r); });
    var cols = ["_time"], out;
    if (!parsed.by.length) {
      cols = cols.concat(parsed.aggs.map(function (a) { return a.as; }));
      out = slots.map(function (rs, k) {
        var o = { _time: start + k * span };
        parsed.aggs.forEach(function (a) { var v = agg(rs, a); o[a.as] = v === null && (a.fn === "count" || a.fn === "dc" || a.fn === "sum") ? 0 : v; });
        return o;
      });
    } else {
      var f = parsed.by[0], a = parsed.aggs[0], limit = p.o.limit !== undefined ? Number(p.o.limit) : 10, useOther = !/^(f|false|0)$/i.test(p.o.useother || "t");
      var totals = groups(timed, [f]).map(function (g) { return { name: String(g.key[0]), score: Number(agg(g.rows, a)) || 0 }; });
      totals.sort(function (x, y) { return y.score - x.score || cmp(x.name, y.name); });
      var keep = (limit > 0 ? totals.slice(0, limit) : totals).map(function (t) { return t.name; }), kept = {};
      keep.forEach(function (k) { kept[k] = 1; });
      var other = useOther && totals.length > keep.length;
      cols = cols.concat(keep).concat(other ? ["OTHER"] : []);
      out = slots.map(function (rs, k) {
        var o = { _time: start + k * span }, parts = {};
        rs.forEach(function (r) { vals(r, f).forEach(function (v) { var key = own(kept, String(v)) ? String(v) : other ? "OTHER" : null; if (key !== null) (parts[key] = parts[key] || []).push(r); }); });
        cols.slice(1).forEach(function (c) { var v = parts[c] ? agg(parts[c], a) : null; o[c] = v === null && (a.fn === "count" || a.fn === "dc" || a.fn === "sum") ? 0 : v; });
        return o;
      });
    }
    return { rows: out, cols: cols, span: span };
  }
  function top(rows, arg, rare) {
    var p = opts(arg, ["limit", "countfield", "percentfield", "showperc", "showcount"]), parts = splitBy(p.rest), fields = words(parts.aggs);
    if (!fields.length) throw fail((rare ? "rare" : "top") + " needs a field, for example: " + (rare ? "rare" : "top") + " src_ip");
    var limit = p.o.limit !== undefined ? Number(p.o.limit) : 10, cf = p.o.countfield || "count", pf = p.o.percentfield || "percent";
    var showP = !/^(f|false|0)$/i.test(p.o.showperc || "t"), showC = !/^(f|false|0)$/i.test(p.o.showcount || "t");
    var outer = parts.by.length ? groups(rows, parts.by).sort(byKey) : [{ key: [], rows: rows }], out = [];
    outer.forEach(function (g) {
      var inner = groups(g.rows, fields), total = g.rows.filter(function (r) { return fields.every(function (f) { return vals(r, f).length; }); }).length;
      inner.forEach(function (x, i) { x.i = i; x.n = x.rows.length; });
      inner.sort(function (a, b) { return (rare ? a.n - b.n : b.n - a.n) || a.i - b.i; });
      (limit > 0 ? inner.slice(0, limit) : inner).forEach(function (x) {
        var o = {};
        parts.by.forEach(function (f, i) { o[f] = g.key[i]; });
        fields.forEach(function (f, i) { o[f] = x.key[i]; });
        if (showC) o[cf] = x.n;
        if (showP) o[pf] = total ? Math.round(x.n / total * 1e6) / 1e4 : 0;
        out.push(o);
      });
    });
    return { rows: out, cols: parts.by.concat(fields).concat(showC ? [cf] : []).concat(showP ? [pf] : []) };
  }
  function fieldsIn(rows) {
    var seen = {}, out = [];
    rows.forEach(function (r) { Object.keys(r).forEach(function (k) { if (!own(seen, k)) { seen[k] = 1; out.push(k); } }); });
    return out;
  }
  function pickCols(list, avail) {
    var out = [];
    list.forEach(function (w) {
      if (w.indexOf("*") >= 0) {
        var re = wildFull(w);
        avail.filter(function (a) { return re.test(a) && a !== "_raw"; }).sort(function (a, b) { return a === "_time" ? -1 : b === "_time" ? 1 : cmp(a, b); }).forEach(function (a) { if (out.indexOf(a) < 0) out.push(a); });
      } else if (out.indexOf(w) < 0) out.push(w);
    });
    return out;
  }
  function sortRows(rows, arg) {
    var p = opts(arg, ["limit"]), t = words(p.rest), limit = p.o.limit !== undefined ? Number(p.o.limit) : 10000, keys = [], sign = 1, i;
    if (t.length && /^\d+$/.test(t[0])) limit = Number(t.shift());
    if (t.length && /^(desc|d)$/i.test(t[t.length - 1])) { t.pop(); sign = -1; }
    for (i = 0; i < t.length; i++) {
      var w = t[i], dir = 1;
      if (w === "-" || w === "+") { dir = w === "-" ? -1 : 1; w = t[++i]; if (w === undefined) break; }
      else if (/^[-+]/.test(w)) { dir = w.charAt(0) === "-" ? -1 : 1; w = w.slice(1); }
      var m = /^(?:num|str|auto|ip)\((.+)\)$/.exec(w);
      if (m) w = m[1];
      keys.push({ f: w, dir: dir * sign });
    }
    if (!keys.length) throw fail("Say what to sort by, for example: sort - count");
    var out = rows.map(function (r, k) { return { r: r, k: k }; });
    out.sort(function (a, b) {
      for (var j = 0; j < keys.length; j++) {
        var x = first(a.r[keys[j].f]), y = first(b.r[keys[j].f]);
        var xn = x === null || x === undefined || x === "", yn = y === null || y === undefined || y === "";
        if (xn || yn) { if (xn !== yn) return xn ? 1 : -1; continue; }
        var c = cmp(x, y);
        if (c) return c * keys[j].dir;
      }
      return a.k - b.k;
    });
    return (limit > 0 ? out.slice(0, limit) : out).map(function (o) { return o.r; });
  }
  function dedup(rows, arg) {
    var p = opts(arg, ["keepempty", "consecutive", "sortby"]), t = words(p.rest), keep = 1;
    if (t.length && /^\d+$/.test(t[0])) keep = Number(t.shift());
    if (!t.length) throw fail("Say which field to dedup on, for example: dedup src_ip");
    var seen = {}, keepEmpty = /^(t|true|1)$/i.test(p.o.keepempty || "");
    return rows.filter(function (r) {
      var vs = t.map(function (f) { return first(r[f]); });
      if (vs.some(function (v) { return v === null || v === undefined || v === ""; })) return keepEmpty;
      var k = JSON.stringify(vs.map(String));
      seen[k] = (seen[k] || 0) + 1;
      return seen[k] <= keep;
    });
  }
  function rex(rows, arg) {
    var p = opts(arg, ["field", "max_match", "mode", "offset_field"]), f = p.o.field || "_raw", body = unquote(p.rest), max = p.o.max_match !== undefined ? Number(p.o.max_match) : 1;
    if (!body) throw fail("rex needs a regular expression in quotes, for example: rex \"user=(?<who>\\S+)\"");
    if ((p.o.mode || "").toLowerCase() === "sed") {
      var s = /^s(.)(.*?)\1(.*?)\1([gi\d]*)$/.exec(body);
      if (!s) throw fail("With mode=sed, write s/find/replace/g.");
      var re0 = userRe(s[2], (/g/.test(s[4]) ? "g" : "") + (/i/.test(s[4]) ? "i" : ""));
      return rows.map(function (r) { var v = first(r[f]); if (v === null || v === undefined) return r; var o = Object.assign({}, r); o[f] = String(v).replace(re0, s[3].replace(/\\(\d)/g, "$$$1")); return o; });
    }
    var flags = "";
    if (/^\(\?i\)/.test(body)) { body = body.slice(4); flags = "i"; }
    var re = userRe(body, flags + (max !== 1 ? "g" : ""));
    var names = (body.match(/\(\?P?<([A-Za-z_]\w*)>/g) || []).map(function (n) { return n.replace(/^\(\?P?<|>$/g, ""); });
    if (!names.length) throw fail("rex needs a named group like (?<name>...) to make a field.");
    return rows.map(function (r) {
      var v = first(r[f]);
      if (v === null || v === undefined) return r;
      var o = null, hits = [];
      if (max !== 1) {
        var m, n = 0;
        re.lastIndex = 0;
        while ((m = re.exec(String(v))) && (max <= 0 || n < max)) { hits.push(m); n++; if (m[0] === "") re.lastIndex++; }
      } else {
        var one = re.exec(String(v));
        if (one) hits.push(one);
      }
      if (!hits.length) return r;
      o = Object.assign({}, r);
      names.forEach(function (n) {
        var got = hits.map(function (h) { return h.groups && h.groups[n]; }).filter(function (x) { return x !== undefined; });
        if (got.length) o[n] = got.length === 1 ? got[0] : got;
      });
      return o;
    });
  }
  function rename(rows, arg) {
    var pairs = splitTop(arg, ",").map(function (p) {
      var m = /^\s*("(?:[^"\\]|\\.)*"|\S+)\s+as\s+("(?:[^"\\]|\\.)*"|\S+)\s*$/i.exec(p);
      if (!m) throw fail("Write rename like this: rename src_ip as attacker");
      return [unquote(m[1]), unquote(m[2])];
    });
    return {
      pairs: pairs,
      rows: rows.map(function (r) {
        var o = Object.assign({}, r);
        pairs.forEach(function (p) { if (own(o, p[0])) { var v = o[p[0]]; delete o[p[0]]; o[p[1]] = v; } });
        return o;
      })
    };
  }
  function evalCmd(rows, arg) {
    var parts = splitTop(arg, ",").map(function (p) {
      var m = /^\s*("(?:[^"\\]|\\.)*"|[A-Za-z_@][\w.\-{}@]*)\s*=(?!=)([\s\S]*)$/.exec(p);
      if (!m) throw fail("Write eval like this: eval kb=bytes/1024");
      return { f: unquote(m[1]), x: parseExpr(m[2]) };
    });
    return {
      names: parts.map(function (p) { return p.f; }),
      rows: rows.map(function (r) {
        var o = Object.assign({}, r);
        parts.forEach(function (p) { var v = evalE(p.x, o); if (v === null || v === undefined) delete o[p.f]; else o[p.f] = typeof v === "boolean" ? String(v) : v; });
        return o;
      })
    };
  }

  var KCMDS = ["where", "filter", "search", "project", "project-away", "project-rename", "extend", "summarize", "count", "take", "limit", "top", "order", "sort", "distinct", "render"];
  var KFN = { strlen: "len", tolower: "lower", toupper: "upper", toint: "tonumber", tolong: "tonumber", todouble: "tonumber", toreal: "tonumber", tostring: "tostring",
    iff: "if", iif: "if", isempty: "isnull", isnotempty: "isnotnull", isnull: "isnull", isnotnull: "isnotnull", strcat: "_kstrcat", substring: "_ksubstring",
    extract: "_kextract", ipv4_is_in_range: "_kinrange", round: "round", floor: "floor", ceiling: "ceil", abs: "abs", coalesce: "coalesce", now: "now", replace_regex: "replace" };
  var KAGG = { count: "count", dcount: "dc", sum: "sum", avg: "avg", min: "min", max: "max", make_set: "values", make_list: "list" };
  var KNAME = { count: "count_", dcount: "dcount_", sum: "sum_", avg: "avg_", min: "min_", max: "max_", make_set: "set_", make_list: "list_" };
  var KTIME = /^(TimeGenerated|Timestamp)$/;
  var KOPERAND = "[A-Za-z_@][\\w.@]*(?:\\([^()]*\\))?";

  function kField(f) { f = String(f).trim(); return KTIME.test(f) ? "_time" : f.replace(/^\[\s*["']?|["']?\s*\]$/g, ""); }
  function kStrings(s) {
    var out = [], code = "", i = 0, n = s.length;
    while (i < n) {
      var c = s.charAt(i), verbatim = c === "@" && (s.charAt(i + 1) === '"' || s.charAt(i + 1) === "'");
      if (c === '"' || c === "'" || verbatim) {
        var qch = verbatim ? s.charAt(i + 1) : c, j = i + (verbatim ? 2 : 1), buf = "";
        while (j < n && s.charAt(j) !== qch) {
          if (!verbatim && s.charAt(j) === "\\" && j + 1 < n) { buf += s.charAt(j + 1); j += 2; continue; }
          buf += s.charAt(j++);
        }
        if (j >= n) throw fail("A quote " + qch + " is not closed.");
        out.push(buf);
        code += "\u0001" + (out.length - 1) + "\u0001";
        i = j + 1;
        continue;
      }
      code += c;
      i++;
    }
    return { code: code, strs: out };
  }
  function kRestore(code, strs) {
    return code.replace(/\u0001(\d+)\u0001/g, function (m, k) { return '"' + strs[+k].replace(/[\\"]/g, "\\$&") + '"'; });
  }
  function kExpr(s) {
    var p = kStrings(s), c = p.code, STR = "(\\u0001\\d+\\u0001)";
    if (/\bago\s*\(/i.test(c)) throw fail("These practice logs are from the past, so ago() finds nothing. Leave it out, or use between (datetime(...) .. datetime(...)).");
    c = c.replace(/\bdatetime\s*\(\s*([^)\u0001]*?)\s*\)/gi, function (m, v) { p.strs.push(v); return "_kdatetime(\u0001" + (p.strs.length - 1) + "\u0001)"; });
    c = c.replace(/\b(TimeGenerated|Timestamp)\b/g, "_time");
    c = c.replace(new RegExp("(" + KOPERAND + ")\\s+(!?)between\\s*\\(\\s*(.+?)\\s*\\.\\.\\s*(.+?)\\s*\\)", "gi"), function (m, f, neg, lo, hi) {
      return (neg ? "NOT " : "") + "(" + f + " >= " + lo + " AND " + f + " <= " + hi + ")";
    });
    c = c.replace(new RegExp("(" + KOPERAND + ")\\s+(!?)(contains_cs|contains|has_cs|has|startswith_cs|startswith|endswith_cs|endswith)\\s+" + STR, "gi"), function (m, f, neg, op, v) {
      return (neg ? "NOT " : "") + "_k" + op.toLowerCase() + "(" + f + ", " + v + ")";
    });
    c = c.replace(new RegExp("(" + KOPERAND + ")\\s*(=~|!~)\\s*" + STR, "g"), function (m, f, op, v) { return (op === "!~" ? "NOT " : "") + "_keq(" + f + ", " + v + ")"; });
    c = c.replace(new RegExp("(" + KOPERAND + ")\\s+(!?)in(~?)\\s*\\(([^()]*)\\)", "gi"), function (m, f, neg, ci, list) {
      return (neg ? "NOT " : "") + (ci ? "_kini(" : "_kin(") + f + ", " + list + ")";
    });
    c = c.replace(new RegExp("(" + KOPERAND + ")\\s+matches\\s+regex\\s+" + STR, "gi"), function (m, f, v) { return "match(" + f + ", " + v + ")"; });
    c = c.replace(/\bnot\s*\(/gi, "NOT (");
    c = c.replace(/\b([A-Za-z_][\w]*)\s*\(/g, function (m, fn) {
      var k = fn.toLowerCase();
      if (/^_k/.test(k) || /^(match|if|and|or|not)$/.test(k)) return m;
      if (own(KFN, k)) return KFN[k] + "(";
      throw fail("This practice KQL doesn't know " + fn + "(). It knows: " + Object.keys(KFN).sort().join(", ") + ", plus contains, has, startswith, endswith, in, between, =~ and matches regex.");
    });
    return kRestore(c, p.strs);
  }
  function kSplit(s) {
    var p = kStrings(s);
    return splitTop(p.code, ",").map(function (x) { return kRestore(x, p.strs).trim(); }).filter(Boolean);
  }
  function kBy(s) {
    var p = kStrings(s), depth = 0, i, c = p.code;
    for (i = 0; i < c.length; i++) {
      var ch = c.charAt(i);
      if (ch === "(") depth++;
      else if (ch === ")") depth--;
      else if (!depth && /\s/.test(ch) && /^\s+by\s/i.test(c.slice(i) + " ")) {
        var m = /^\s+by\s+/i.exec(c.slice(i) + " ");
        return { aggs: kRestore(c.slice(0, i), p.strs).trim(), by: kRestore(c.slice(i + m[0].length), p.strs).trim() };
      }
    }
    if (/^by\s/i.test(c.trim())) return { aggs: "", by: kRestore(c.trim().slice(2), p.strs).trim() };
    return { aggs: kRestore(c, p.strs).trim(), by: "" };
  }
  function kAssign(item) {
    var m = /^\s*([A-Za-z_][\w]*)\s*=(?![=~])\s*([\s\S]+)$/.exec(item);
    return m ? { name: m[1], x: m[2].trim() } : { name: null, x: item.trim() };
  }
  function kSummarize(arg) {
    var parts = kBy(arg), aggs = [], evals = [];
    kSplit(parts.aggs || "count()").forEach(function (item) {
      var a = kAssign(item), m = /^([A-Za-z_]+)\s*\(\s*([^()]*?)\s*\)$/.exec(a.x);
      if (!m) throw fail("Write summarize like this: summarize count() by src_ip. Do calculations in extend first.");
      var fn = m[1].toLowerCase();
      if (fn === "countif" || fn === "dcountif" || fn === "sumif") throw fail(fn + "() isn't in this practice KQL. Filter with where first, then summarize count().");
      if (!own(KAGG, fn)) throw fail("This practice KQL can summarize with " + Object.keys(KAGG).join(", ") + ".");
      var field = m[2] ? kField(m[2]) : "";
      if (fn !== "count" && !field) throw fail(fn + "() needs a column, for example " + fn + "(bytes).");
      if (field && !/^[\w.@\-]+$/.test(field)) throw fail("Put the calculation in extend first, then summarize the new column.");
      var name = a.name || (fn === "count" ? "count_" : KNAME[fn] + (field === "_time" ? "TimeGenerated" : field));
      aggs.push(KAGG[fn] + (field ? "(" + field + ")" : "") + " as " + quoteVal(name));
    });
    var by = [], bin = null;
    kSplit(parts.by).forEach(function (item) {
      var a = kAssign(item), b = /^bin\s*\(\s*([\w.@]+)\s*,\s*([\d.]+\s*[a-z]*)\s*\)$/i.exec(a.x);
      if (b) { bin = { f: kField(b[1]), span: b[2].replace(/\s+/g, "") }; return; }
      if (a.name) { evals.push(a.name + "=" + kExpr(a.x)); by.push(a.name); return; }
      var fx = kField(a.x);
      if (!/^[\w.@\-]+$/.test(fx)) throw fail("Group by a column name or bin(TimeGenerated, 1h). Make other values with extend first.");
      by.push(fx);
    });
    var pre = evals.length ? "eval " + evals.join(", ") + " | " : "";
    if (bin) {
      if (bin.f !== "_time") throw fail("bin() works on TimeGenerated here.");
      var sec = spanOf(bin.span);
      if (by.length === 0 || (by.length === 1 && aggs.length === 1)) return pre + "timechart span=" + bin.span + " " + aggs.join(" ") + (by.length ? " by " + by[0] : "");
      return pre + "eval _time=floor(_time/" + sec + ")*" + sec + " | stats " + aggs.join(" ") + " by _time " + by.join(" ");
    }
    return pre + "stats " + aggs.join(" ") + (by.length ? " by " + by.join(" ") : "");
  }
  function kOrder(arg) {
    var list = kSplit(arg.replace(/^by\s+/i, ""));
    if (!list.length) throw fail("Write order by like this: order by count_ desc");
    return "sort " + list.map(function (x) {
      var m = /^(\S+)(?:\s+(asc|desc))?(?:\s+nulls\s+(first|last))?$/i.exec(x);
      if (!m) throw fail("Didn't understand order by " + x + ".");
      return (m[2] && m[2].toLowerCase() === "asc" ? "+" : "-") + kField(m[1]);
    }).join(" ");
  }
  function kTables(idx) {
    var map = {};
    idx.sources.forEach(function (s) {
      var base = s.name.split("/").pop().replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_]/g, "_");
      [base, s.name.split("/").pop().replace(/[^A-Za-z0-9_]/g, "_"), s.sourcetype].forEach(function (t) {
        if (!t) return;
        var k = t.toLowerCase();
        (map[k] = map[k] || { name: t, sources: [] }).sources.indexOf(s.name) < 0 && map[k].sources.push(s.name);
      });
    });
    return map;
  }
  function tableNames(idx) {
    var seen = {}, out = [];
    idx.sources.forEach(function (s) { var t = s.name.split("/").pop().replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_]/g, "_"); if (!own(seen, t)) { seen[t] = 1; out.push(t); } });
    return out;
  }
  function kql(idx, q) {
    var segs = splitPipes(String(q || "").replace(/\/\/[^\n]*/g, "").replace(/\s*\n\s*/g, " ").trim()), out = [], viz = false;
    var head = segs[0], tables = kTables(idx);
    if (!head) throw fail("Start with a table name, for example: " + (tableNames(idx)[0] || "auth") + " | take 10");
    var sm = /^search\s+([\s\S]+)$/i.exec(head);
    if (sm) out.push(sm[1]);
    else if (/^(union\s+\*|\*)$/i.test(head)) out.push("index=main");
    else {
      var hit = own(tables, head.toLowerCase()) ? tables[head.toLowerCase()] : null;
      if (!hit || !/^[A-Za-z_][\w]*$/.test(head)) throw fail("There's no table called " + head + ". Tables here: " + tableNames(idx).join(", ") + ". Or start with search \"text\".");
      out.push(hit.sources.length === 1 ? "source=" + quoteVal(hit.sources[0]) : "(" + hit.sources.map(function (n) { return "source=" + quoteVal(n); }).join(" OR ") + ")");
    }
    segs.slice(1).forEach(function (seg) {
      var m = /^([A-Za-z][\w-]*)\s*([\s\S]*)$/.exec(seg);
      if (!m) throw fail(seg ? "Didn't understand \"| " + seg + "\"." : "There is an empty | in the query.");
      var name = m[1].toLowerCase(), arg = m[2].trim();
      if (KCMDS.indexOf(name) < 0) throw fail("This practice KQL doesn't know " + m[1] + ". It knows: " + KCMDS.join(", ") + ".");
      if (!arg && !/^(count|render)$/.test(name)) throw fail(name + " needs something after it.");
      switch (name) {
        case "where": case "filter": out.push("where " + kExpr(arg)); break;
        case "search": out.push("search " + arg); break;
        case "project": {
          var evals = [], cols = [];
          kSplit(arg).forEach(function (item) {
            var a = kAssign(item);
            if (a.name) { evals.push(a.name + "=" + kExpr(a.x)); cols.push(a.name); }
            else cols.push(kField(a.x));
          });
          if (evals.length) out.push("eval " + evals.join(", "));
          out.push("table " + cols.map(quoteVal).join(" "));
          break;
        }
        case "project-away": out.push("fields - " + kSplit(arg).map(kField).map(quoteVal).join(" ")); break;
        case "project-rename": out.push("rename " + kSplit(arg).map(function (item) { var a = kAssign(item); if (!a.name) throw fail("Write project-rename like this: project-rename attacker = src_ip"); return quoteVal(kField(a.x)) + " as " + quoteVal(a.name); }).join(", ")); break;
        case "extend": out.push("eval " + kSplit(arg).map(function (item) { var a = kAssign(item); if (!a.name) throw fail("Write extend like this: extend kb = bytes / 1024"); return a.name + "=" + kExpr(a.x); }).join(", ")); break;
        case "summarize": out.push(kSummarize(arg)); break;
        case "count": out.push("stats count as Count"); break;
        case "take": case "limit": if (!/^\d+$/.test(arg)) throw fail(name + " takes a number, for example: " + name + " 10"); out.push("head " + arg); break;
        case "top": {
          var t = /^(\d+)\s+by\s+(\S+)(?:\s+(asc|desc))?$/i.exec(arg);
          if (!t) throw fail("Write top like this: top 5 by count_ desc");
          out.push("sort " + (t[3] && t[3].toLowerCase() === "asc" ? "+" : "-") + kField(t[2]));
          out.push("head " + t[1]);
          break;
        }
        case "order": case "sort": out.push(kOrder(arg)); break;
        case "distinct": { var ds = kSplit(arg).map(kField).map(quoteVal); out.push("stats count by " + ds.join(" ")); out.push("fields " + ds.join(" ")); break; }
        case "render": viz = true; break;
      }
    });
    return { spl: out.join(" | "), viz: viz };
  }

  var CMDS = ["search", "where", "eval", "stats", "timechart", "top", "rare", "table", "fields", "sort", "head", "tail", "dedup", "rex", "rename", "reverse"];
  function run(idx, q) {
    q = String(q || "").trim();
    var segs = splitPipes(q), base = segs[0], rows = idx.events.slice(), table = false, cols = null, span = null, timeline = null, kws = [];
    if (/^search\b/i.test(base)) base = base.replace(/^search\s*/i, "");
    var bnode = parseSearch(base);
    kws = keywords(bnode);
    rows = rows.filter(function (e) { return test(bnode, e); });
    segs.slice(1).forEach(function (seg, k) {
      var m = /^([A-Za-z_]+)\s*([\s\S]*)$/.exec(seg);
      if (!m) throw fail(seg ? "Didn't understand \"| " + seg + "\"." : "There is an empty | in the search.");
      var name = m[1].toLowerCase(), arg = m[2].trim(), r;
      if (CMDS.indexOf(name) < 0) throw fail("Unknown command " + m[1] + ". This search knows: " + CMDS.join(", ") + ".");
      if (/^(stats|timechart|top|rare|table)$/.test(name) && !timeline) timeline = rows;
      switch (name) {
        case "search": { var n = parseSearch(arg); kws = kws.concat(keywords(n)); rows = rows.filter(function (e) { return test(n, e); }); break; }
        case "where": { var x = parseExpr(arg); rows = rows.filter(function (e) { return truthy(evalE(x, e)); }); break; }
        case "eval": r = evalCmd(rows, arg); rows = r.rows; if (cols) r.names.forEach(function (f) { if (cols.indexOf(f) < 0) cols.push(f); }); break;
        case "stats": r = stats(rows, arg); rows = r.rows; cols = r.cols; table = true; break;
        case "timechart": r = timechart(rows, arg); rows = r.rows; cols = r.cols; span = r.span; table = true; break;
        case "top": case "rare": r = top(rows, arg, name === "rare"); rows = r.rows; cols = r.cols; table = true; break;
        case "table": {
          var list = words(arg);
          if (!list.length) throw fail("Say which fields to show, for example: table _time src_ip user");
          cols = pickCols(list, cols || fieldsIn(rows));
          table = true;
          break;
        }
        case "fields": {
          var minus = /^-\s*/.test(arg), fl = words(arg.replace(/^[-+]\s*/, ""));
          if (!fl.length) throw fail("Say which fields to keep, for example: fields src_ip user");
          var avail = cols || fieldsIn(rows), chosen = pickCols(fl, avail);
          if (minus) {
            rows = rows.map(function (rw) { var o = Object.assign({}, rw); chosen.forEach(function (f) { if (!own(META, f)) delete o[f]; }); return o; });
            if (cols) cols = cols.filter(function (c) { return chosen.indexOf(c) < 0; });
          } else {
            rows = rows.map(function (rw) { var o = {}; Object.keys(rw).forEach(function (f) { if (chosen.indexOf(f) >= 0 || (!table && own(META, f))) o[f] = rw[f]; }); return o; });
            if (cols) cols = cols.filter(function (c) { return chosen.indexOf(c) >= 0; });
          }
          break;
        }
        case "sort": rows = sortRows(rows, arg); break;
        case "head": case "tail": {
          var hp = opts(arg, ["limit"]), cnt = hp.o.limit !== undefined ? Number(hp.o.limit) : hp.rest ? Number(hp.rest) : 10;
          if (!(cnt >= 0)) throw fail(name + " takes a number, for example: " + name + " 5");
          rows = name === "head" ? rows.slice(0, cnt) : rows.slice(Math.max(0, rows.length - cnt)).reverse();
          break;
        }
        case "reverse": rows = rows.slice().reverse(); break;
        case "dedup": rows = dedup(rows, arg); break;
        case "rex": rows = rex(rows, arg); break;
        case "rename": r = rename(rows, arg); rows = r.rows; if (cols) cols = cols.map(function (c) { var p = r.pairs.filter(function (x) { return x[0] === c; })[0]; return p ? p[1] : c; }); break;
      }
      if (k > 200) throw fail("That search has too many commands.");
    });
    var basis = timeline || rows, srcs = {};
    basis.forEach(function (e) { if (e.source) srcs[e.source] = 1; });
    return {
      table: table, rows: rows, cols: cols || null, span: span, timeline: table ? (timeline || []) : rows, keywords: kws,
      n: rows.length, sources: Object.keys(srcs).sort()
    };
  }

  function fmtTime(t, span) {
    if (typeof t !== "number") return "";
    var d = new Date(t * 1000), p = function (n) { return String(n).padStart(2, "0"); };
    var day = d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate());
    if (span && span >= 86400) return day;
    var ms = d.getUTCMilliseconds();
    return day + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + (span && span >= 60 ? "" : ":" + p(d.getUTCSeconds()) + (ms ? "." + String(ms).padStart(3, "0") : ""));
  }
  function fmtVal(v, col, span) {
    if (v === null || v === undefined) return "";
    if (col === "_time") return fmtTime(v, span);
    if (Array.isArray(v)) return v.map(String).join("\n");
    if (typeof v === "number" && !Number.isInteger(v)) return String(Math.round(v * 10000) / 10000);
    return String(v);
  }
  function fieldSummary(events) {
    var map = {}, n = events.length;
    events.forEach(function (e) {
      Object.keys(e).forEach(function (k) {
        if (k === "_raw" || k === "_time") return;
        var m = map[k] || (map[k] = { name: k, count: 0, values: {}, distinct: 0, num: 0 });
        m.count++;
        vals(e, k).forEach(function (v) {
          var s = String(v);
          if (!own(m.values, s)) { m.values[s] = 0; m.distinct++; }
          m.values[s]++;
          if (isNum(v)) m.num++;
        });
      });
    });
    return Object.keys(map).map(function (k) { var m = map[k]; m.pct = n ? m.count / n : 0; return m; });
  }
  function examples(idx) {
    var types = {}, out = [];
    idx.sources.forEach(function (s) { types[s.sourcetype] = types[s.sourcetype] || s.name; });
    if (types.syslog && idx.events.some(function (e) { return e.auth_method; })) out.push("action=failure | stats count by src_ip, user | sort - count");
    if (types.access_combined) out.push("sourcetype=access_combined | top limit=5 clientip");
    if (types.access_combined) out.push("sourcetype=access_combined status>=400 | stats count by status, uri_path");
    if (types.squid || types.proxy) out.push("sourcetype=" + (types.squid ? "squid" : "proxy") + " | stats sum(bytes" + (types.squid ? "" : "_out") + ") as sent by dest_host | sort - sent");
    if (types.dns_query) out.push("sourcetype=dns_query | eval len=len(query) | where len>40 | table _time src_ip query");
    if (types.openvpn) out.push("sourcetype=openvpn | table _time user src_ip action");
    if (types.json) out.push("source=\"" + types.json + "\" | stats count by " + (fieldSummary(idx.events.filter(function (e) { return e.source === types.json; })).filter(function (f) { return f.distinct > 1 && f.distinct < 20 && !own(META, f.name); })[0] || { name: "source" }).name);
    if (types.csv) out.push("source=\"" + types.csv + "\" | table *");
    out.push("index=main | timechart count by source");
    return out.slice(0, 4);
  }

  function highlight(raw, res) {
    var marks = [];
    res.forEach(function (re) {
      var g = new RegExp(re.source, "gi"), m, n = 0;
      while ((m = g.exec(raw)) && n++ < 50) {
        var lead = re.source.indexOf("(?:^|[^A-Za-z0-9])") === 0 && /^[^A-Za-z0-9]/.test(m[0]) ? 1 : 0;
        if (m[0].length > lead) marks.push([m.index + lead, m.index + m[0].length]);
        if (m[0] === "") g.lastIndex++;
      }
    });
    if (!marks.length) return esc(raw);
    marks.sort(function (a, b) { return a[0] - b[0]; });
    var out = "", at = 0;
    marks.forEach(function (mk) {
      if (mk[0] < at) return;
      out += esc(raw.slice(at, mk[0])) + "<mark>" + esc(raw.slice(mk[0], mk[1])) + "</mark>";
      at = mk[1];
    });
    return out + esc(raw.slice(at));
  }
  function quoteVal(v) { v = String(v); return /^[\w.\-:\/@]+$/.test(v) ? v : '"' + v.replace(/(["\\])/g, "\\$1") + '"'; }
  function addTerm(q, term) {
    var segs;
    try { segs = splitPipes(q); } catch (e) { return (q + " " + term).trim(); }
    var b = segs[0].trim();
    segs[0] = (b && b !== "*" ? b + " " : "") + term;
    return segs.map(function (s, i) { return i ? " " + s : s; }).join(" |").replace(/\s+\|/g, " |");
  }

  function timelineSvg(events) {
    var ts = events.filter(function (e) { return typeof e._time === "number"; }).map(function (e) { return e._time; });
    if (!ts.length) return "";
    var lo = Math.min.apply(null, ts), hi = Math.max.apply(null, ts), span = autoSpan(lo, hi, 60), start = Math.floor(lo / span) * span;
    var n = Math.floor((hi - start) / span) + 1, b = [], i, max = 0;
    for (i = 0; i < n; i++) b.push(0);
    ts.forEach(function (t) { b[Math.floor((t - start) / span)]++; });
    b.forEach(function (c) { if (c > max) max = c; });
    var W = 800, H = 60, w = W / n;
    var bars = b.map(function (c, k) {
      if (!c) return "";
      var h = Math.max(2, Math.round(c / max * (H - 4)));
      return '<rect x="' + (k * w + 0.5).toFixed(1) + '" y="' + (H - h) + '" width="' + Math.max(1, w - 1).toFixed(1) + '" height="' + h + '"><title>' + esc(fmtTime(start + k * span) + ": " + c + (c === 1 ? " event" : " events")) + "</title></rect>";
    }).join("");
    return '<div class="sx-tlhead"><span>' + esc(fmtTime(lo)) + '</span><small>one bar = ' + esc(spanName(span)) + '</small><span>' + esc(fmtTime(hi)) + "</span></div>" +
      '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" class="sx-tl" role="img" aria-label="Events over time">' + bars + "</svg>";
  }
  function spanName(s) {
    var u = [[2592000, "month"], [604800, "week"], [86400, "day"], [3600, "hour"], [60, "minute"], [1, "second"]];
    for (var i = 0; i < u.length; i++) if (s >= u[i][0] && s % u[i][0] === 0) { var k = s / u[i][0]; return k === 1 ? "1 " + u[i][1] : k + " " + u[i][1] + "s"; }
    return s + " seconds";
  }
  function chartSvg(res) {
    var cols = res.cols || [], rows = res.rows.slice(0, 200);
    if (!res.table || !rows.length) return "";
    var timeCol = cols[0] === "_time";
    var labelCol = timeCol ? "_time" : cols.filter(function (c) { return !rows.every(function (r) { return isNum(first(r[c])) || r[c] === null || r[c] === undefined; }); })[0] || null;
    var series = cols.filter(function (c) { return c !== labelCol && c !== "percent" && rows.some(function (r) { return isNum(first(r[c])); }) && rows.every(function (r) { var v = first(r[c]); return v === null || v === undefined || isNum(v); }); });
    if (!series.length) return "";
    if (!labelCol) labelCol = null;
    var W = 800, H = 280, L = 52, B = 46, T = 12, R = 10, pw = W - L - R, ph = H - T - B, max = 0;
    rows.forEach(function (r) {
      var stack = 0;
      series.forEach(function (s) { var v = Number(first(r[s])) || 0; if (timeCol) stack += Math.max(0, v); else if (v > max) max = v; });
      if (timeCol && stack > max) max = stack;
    });
    if (max <= 0) max = 1;
    var step = niceStep(max / 4), top = Math.ceil(max / step) * step, grid = "", g;
    for (g = 0; g <= top + 1e-9; g += step) {
      var y = T + ph - g / top * ph;
      grid += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="sx-grid"/><text x="' + (L - 6) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end">' + esc(fmtVal(Math.round(g * 1000) / 1000)) + "</text>";
    }
    var n = rows.length, slot = pw / n, bars = "", labels = "", every = Math.max(1, Math.ceil(n / 10));
    rows.forEach(function (r, k) {
      var x0 = L + k * slot, lab = labelCol ? fmtVal(first(r[labelCol]), labelCol, res.span) : String(k + 1);
      if (timeCol) {
        var acc = 0;
        series.forEach(function (s, si) {
          var v = Math.max(0, Number(first(r[s])) || 0);
          if (!v) return;
          var h = v / top * ph, y0 = T + ph - (acc + v) / top * ph;
          bars += '<rect x="' + (x0 + slot * 0.1).toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + Math.max(1, slot * 0.8).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + COLORS[si % COLORS.length] + '"><title>' + esc(lab + " · " + s + ": " + fmtVal(v)) + "</title></rect>";
          acc += v;
        });
      } else {
        var bw = slot * 0.8 / series.length;
        series.forEach(function (s, si) {
          var v = Number(first(r[s])) || 0, h = Math.max(0, v) / top * ph;
          bars += '<rect x="' + (x0 + slot * 0.1 + si * bw).toFixed(1) + '" y="' + (T + ph - h).toFixed(1) + '" width="' + Math.max(1, bw - 1).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + COLORS[si % COLORS.length] + '"><title>' + esc(lab + " · " + s + ": " + fmtVal(v)) + "</title></rect>";
        });
      }
      if (k % every === 0) labels += '<text x="' + (x0 + slot / 2).toFixed(1) + '" y="' + (T + ph + 16) + '" text-anchor="middle">' + esc(lab.length > 16 ? lab.slice(0, 15) + "…" : lab) + "</text>";
    });
    var legend = series.length > 1 || timeCol ? '<div class="sx-legend">' + series.map(function (s, si) { return '<span><i style="background:' + COLORS[si % COLORS.length] + '"></i>' + esc(s) + "</span>"; }).join("") + "</div>" : "";
    return '<svg viewBox="0 0 ' + W + " " + H + '" class="sx-chart" role="img" aria-label="Chart of the results">' + grid + bars + labels +
      '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + (T + ph) + '" y2="' + (T + ph) + '" class="sx-axis"/></svg>' + legend;
  }
  function niceStep(x) {
    if (x <= 0) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(x))), f = x / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }

  var HELP = [
    ["Find words", "Failed password", "Every event with both words. Use * as a wildcard: fail*"],
    ["Field values", "status=404 src_ip=203.0.113.*", "Click a field on the left to see its values and add one."],
    ["Either, not", "(status=401 OR status=403) NOT user=admin", "OR, AND and NOT must be in capitals."],
    ["Count", "| stats count by src_ip", "Also dc(), sum(), avg(), min(), max(), values()."],
    ["Over time", "| timechart span=10m count by status", "Draws a chart on the Visualization tab."],
    ["Most and least", "| top limit=5 user   | rare uri_path", ""],
    ["Filter results", "| where count > 10   | search user=root", "where compares fields and numbers; put text in double quotes."],
    ["New fields", "| eval kb=round(bytes/1024, 1)", "| rex \"user=(?<who>\\S+)\" pulls a field out of the text."],
    ["Shape the table", "| table _time src_ip user | sort - count | head 10 | dedup src_ip", ""]
  ];
  var HELP_KQL = [
    ["Pick a table", "auth | take 10", "Every KQL query starts with a table. The tables here are listed above. Or start with search \"text\"."],
    ["Filter rows", "| where action == \"failure\" and src_ip startswith \"203.0.113.\"", "== is exact; =~ ignores case; also contains, has, endswith, in (\"a\", \"b\"), between (1 .. 9)."],
    ["Count", "| summarize count() by src_ip, user", "Also dcount(), sum(), avg(), min(), max(), make_set(). Name a result: summarize tries = count() by user"],
    ["Over time", "| summarize count() by bin(TimeGenerated, 10m)", "Add | render timechart to open the chart."],
    ["Biggest first", "| order by count_ desc   | top 5 by count_", "KQL sorts biggest first unless you write asc."],
    ["New columns", "| extend kb = round(bytes / 1024, 1)", "extract(\"user=(\\\\S+)\", 1, _raw) pulls a value out of the text."],
    ["Shape the table", "| project TimeGenerated, src_ip, user | distinct src_ip | take 10", "project-away drops columns; project-rename renames them."]
  ];
  function kqlExamples(idx) {
    var types = {}, out = [];
    idx.sources.forEach(function (s) { if (!types[s.sourcetype]) types[s.sourcetype] = s.name.split("/").pop().replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_]/g, "_"); });
    if (types.syslog && idx.events.some(function (e) { return e.auth_method; })) out.push(types.syslog + " | where action == \"failure\" | summarize count() by src_ip, user | order by count_ desc");
    if (types.access_combined) out.push(types.access_combined + " | summarize count() by clientip | top 5 by count_");
    if (types.access_combined) out.push(types.access_combined + " | where status >= 400 | summarize count() by status, uri_path");
    if (types.dns_query) out.push(types.dns_query + " | extend len = strlen(query) | where len > 40 | project TimeGenerated, src_ip, query");
    if (types.squid || types.proxy) out.push((types.squid || types.proxy) + " | summarize sent = sum(bytes" + (types.squid ? "" : "_out") + ") by dest_host | order by sent desc");
    out.push("union * | summarize count() by bin(TimeGenerated, 1h), source");
    return out.slice(0, 4);
  }
  function kqlAdd(q, f, v) {
    q = String(q || "").trim();
    var cond = (f === "_time" ? "TimeGenerated" : f) + " == " + (isNum(v) ? v : '"' + String(v).replace(/[\\"]/g, "\\$&") + '"');
    var segs;
    try { segs = splitPipes(q || "union *"); } catch (e) { return q + " | where " + cond; }
    var at = 1;
    while (at < segs.length && /^(where|filter)\b/i.test(segs[at])) at++;
    segs.splice(at, 0, "where " + cond);
    return segs.join(" | ");
  }

  function mount(el, ctx) {
    var st = ctx.state || {}, saved = ctx.saved || {}, answer = st.a && typeof st.a === "object" ? st.a : null;
    var idx = null, res = null, last = null, page = 0, tab = "events", open = null;
    var lang = (saved.lang || st.lang) === "kql" ? "kql" : "spl";
    el.classList.add("sx");
    el.innerHTML = '<div class="sx-top"><b>SIEM search</b><span>Search, count and chart every log in this case</span><small data-r="note"></small></div>' +
      '<div class="sx-bar"><span class="sx-lang" role="group" aria-label="Search language"><button type="button" data-lang="spl" title="Splunk-style search language (teaching subset)">SPL</button>' +
      '<button type="button" data-lang="kql" title="Kusto Query Language, used by cloud SIEMs (teaching subset)">KQL</button></span>' +
      '<textarea data-r="q" rows="1" spellcheck="false" autocomplete="off" aria-label="Search" placeholder="index=main"></textarea>' +
      '<span class="sx-range" title="Every event in the case is searched">All time</span><button type="button" class="sx-go" data-r="go">Search</button></div>' +
      '<div class="sx-acts"><span data-r="try" class="sx-try"></span><span class="sx-sp"></span>' +
      (answer ? '<button type="button" class="sx-btn" data-r="show">Show the recorded search</button>' : "") +
      (ctx.record ? '<button type="button" class="sx-btn dark" data-r="save" disabled>' + esc(ctx.recordLabel) + "</button>" : "") +
      '<button type="button" class="sx-btn" data-r="helpb" aria-expanded="false">How to search</button></div>' +
      '<div class="sx-help" data-r="help" hidden></div>' +
      '<p class="sx-msg" data-r="msg" role="status"></p><p class="sx-spl" data-r="spl" hidden></p>' +
      '<div class="sx-tabs" role="tablist"><button type="button" role="tab" data-t="events">Events</button><button type="button" role="tab" data-t="stats">Statistics</button><button type="button" role="tab" data-t="viz">Visualization</button></div>' +
      '<div class="sx-pane" data-p="events"><div class="sx-tlwrap" data-r="tl"></div><div class="sx-split"><aside class="sx-fields" data-r="fields"></aside><div class="sx-list" data-r="list"></div></div></div>' +
      '<div class="sx-pane" data-p="stats" hidden><div class="sx-tablewrap" data-r="table"></div></div>' +
      '<div class="sx-pane" data-p="viz" hidden><div data-r="chart"></div></div>';
    function r(n) { return el.querySelector('[data-r="' + n + '"]'); }
    var qBox = r("q");
    qBox.value = saved.q != null ? saved.q : st.q || "";
    function grow() { qBox.style.height = "auto"; qBox.style.height = Math.min(160, qBox.scrollHeight + 2) + "px"; }
    function setTab(t) {
      tab = t;
      el.querySelectorAll("[data-t]").forEach(function (b) { b.setAttribute("aria-selected", b.getAttribute("data-t") === t ? "true" : "false"); });
      el.querySelectorAll("[data-p]").forEach(function (p) { p.hidden = p.getAttribute("data-p") !== t; });
    }
    function remember() { if (ctx.remember) ctx.remember({ q: qBox.value, lang: lang }); }
    function drawHelp() {
      var rows = lang === "kql" ? HELP_KQL : HELP;
      r("help").innerHTML = (lang === "kql" ? '<p class="sx-note">A teaching subset of KQL over this case\'s logs' + (idx ? ". Tables: <code>" + esc(tableNames(idx).join(", ")) + "</code>" : "") +
        '. For the full language, try the free Azure Data Explorer cluster or KC7.</p>' : '<p class="sx-note">A teaching subset of SPL over this case\'s logs.</p>') +
        "<table>" + rows.map(function (h) { return "<tr><th>" + esc(h[0]) + "</th><td><code>" + esc(h[1]) + "</code></td><td>" + esc(h[2]) + "</td></tr>"; }).join("") + "</table>";
    }
    function drawTry() {
      if (!idx) return;
      r("try").innerHTML = "<small>Try</small>" + (lang === "kql" ? kqlExamples(idx) : examples(idx)).map(function (x) { return '<button type="button" class="sx-ex" data-try="' + esc(x) + '">' + esc(x) + "</button>"; }).join("");
    }
    function setLang(l) {
      lang = l === "kql" ? "kql" : "spl";
      el.querySelectorAll("[data-lang]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-lang") === lang ? "true" : "false"); });
      qBox.placeholder = lang === "kql" ? (idx ? (tableNames(idx)[0] || "union *") + " | take 10" : "union * | take 10") : "index=main";
      r("spl").hidden = true;
      drawHelp();
      drawTry();
    }

    function drawFields(events) {
      var all = fieldSummary(events), names = {};
      all.forEach(function (f) { names[f.name] = 1; });
      var list = all.filter(function (f) { return f.name !== "index" && !(/^Data\.[^.]+$/.test(f.name) && own(names, f.name.slice(5))); });
      var sel = ["host", "source", "sourcetype"], chosen = list.filter(function (f) { return sel.indexOf(f.name) >= 0; }), other = list.filter(function (f) { return sel.indexOf(f.name) < 0; });
      chosen.sort(function (a, b) { return sel.indexOf(a.name) - sel.indexOf(b.name); });
      other.sort(function (a, b) { return cmp(a.name.toLowerCase(), b.name.toLowerCase()); });
      function item(f) {
        var top10 = Object.keys(f.values).map(function (v) { return [v, f.values[v]]; }).sort(function (a, b) { return b[1] - a[1] || cmp(a[0], b[0]); }).slice(0, 10);
        var isOpen = open === f.name;
        return '<li><button type="button" class="sx-f" data-f="' + esc(f.name) + '" aria-expanded="' + isOpen + '"><span class="sx-fty">' + (f.num === f.count ? "#" : "a") + "</span>" + esc(f.name) + "<small>" + f.distinct + "</small></button>" +
          (isOpen ? '<div class="sx-fpop"><p><b>' + esc(f.name) + "</b> is in " + f.count + " of " + events.length + " events (" + Math.round(f.pct * 100) + "%), " + f.distinct + (f.distinct === 1 ? " value" : " values") + ".</p>" +
            '<p class="sx-flinks"><button type="button" data-cmd="top" data-f2="' + esc(f.name) + '">Top values</button>' + (f.num === f.count ? '<button type="button" data-cmd="avg" data-f2="' + esc(f.name) + '">Average over time</button>' : "") + '<button type="button" data-cmd="has" data-f2="' + esc(f.name) + '">Events with this field</button></p><table>' +
            top10.map(function (v) { return '<tr><td><button type="button" class="sx-v" data-add="' + esc(f.name + "=" + quoteVal(v[0])) + '">' + esc(v[0].length > 60 ? v[0].slice(0, 59) + "…" : v[0]) + '</button></td><td>' + v[1] + '</td><td><span class="sx-pct" style="width:' + Math.max(2, Math.round(v[1] / events.length * 60)) + 'px"></span></td></tr>'; }).join("") + "</table></div>" : "") + "</li>";
      }
      r("fields").innerHTML = '<h4>Selected fields</h4><ul>' + chosen.map(item).join("") + '</ul><h4>Interesting fields</h4><ul>' + (other.length ? other.map(item).join("") : "<li><small>None</small></li>") + "</ul>";
    }
    function drawList(events) {
      var pages = Math.max(1, Math.ceil(events.length / PAGE));
      if (page >= pages) page = pages - 1;
      var slice = events.slice(page * PAGE, page * PAGE + PAGE), kws = res ? res.keywords : [];
      var pager = events.length > PAGE ? '<div class="sx-pager"><button type="button" class="sx-btn" data-pg="-1"' + (page ? "" : " disabled") + '>&lsaquo; Newer</button><span>' + (page * PAGE + 1) + "-" + (page * PAGE + slice.length) + " of " + events.length + '</span><button type="button" class="sx-btn" data-pg="1"' + (page < pages - 1 ? "" : " disabled") + ">Older &rsaquo;</button></div>" : "";
      r("list").innerHTML = pager + (slice.length ? '<table class="sx-evs"><thead><tr><th>Time</th><th>Event</th></tr></thead><tbody>' + slice.map(function (e, k) {
        var meta = ["host", "source", "sourcetype"].filter(function (f) { return e[f] !== undefined; }).map(function (f) { return '<button type="button" class="sx-chip" data-add="' + esc(f + "=" + quoteVal(e[f])) + '">' + esc(f) + " = " + esc(e[f]) + "</button>"; }).join("");
        return "<tr><td class=\"sx-when\">" + esc(fmtTime(e._time)) + '</td><td><div class="sx-raw">' + highlight(String(e._raw || ""), kws) + '</div><div class="sx-meta">' + meta +
          '<button type="button" class="sx-more" data-ev="' + (page * PAGE + k) + '">All fields</button></div><div class="sx-all" data-all="' + (page * PAGE + k) + '" hidden></div></td></tr>';
      }).join("") + "</tbody></table>" : '<p class="sx-none">No events match. Try fewer words, or check a field name is spelled the same as in the list on the left.</p>') + pager;
    }
    function drawTable() {
      if (!res.table) {
        r("table").innerHTML = '<p class="sx-none">This search shows events, not a table. Add a command such as <code>| stats count by source</code>, <code>| top src_ip</code> or <code>| table _time user</code>.</p>';
        return;
      }
      var cols = res.cols || [], rows = res.rows.slice(0, MAX_ROWS);
      r("table").innerHTML = (res.rows.length > MAX_ROWS ? '<p class="sx-note">Showing the first ' + MAX_ROWS + " of " + res.rows.length + " rows.</p>" : "") +
        '<table class="sx-stats"><thead><tr>' + cols.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        rows.map(function (row) { return "<tr>" + cols.map(function (c) { var v = row[c], s = fmtVal(v, c, res.span); return '<td class="' + (isNum(first(v)) && c !== "_time" ? "num" : "") + '">' + esc(s) + "</td>"; }).join("") + "</tr>"; }).join("") +
        "</tbody></table>" + (rows.length ? "" : '<p class="sx-none">No results.</p>');
    }
    function drawChart() {
      var svg = res && res.table ? chartSvg(res) : "";
      r("chart").innerHTML = svg || '<p class="sx-none">Nothing to chart yet. End the search with <code>| timechart count</code> or <code>| stats count by status</code>.</p>';
    }
    function draw() {
      var ev = res.table ? res.timeline : res.rows;
      el.querySelector('[data-t="events"]').textContent = "Events (" + ev.length + ")";
      el.querySelector('[data-t="stats"]').textContent = "Statistics" + (res.table ? " (" + res.rows.length + ")" : "");
      r("tl").innerHTML = timelineSvg(ev);
      drawFields(ev);
      drawList(ev);
      drawTable();
      drawChart();
    }

    function run_() {
      var q = qBox.value.trim();
      if (!idx) return;
      if (!q) { q = lang === "kql" ? "union * | take 50" : "index=main"; qBox.value = q; }
      var tr = null;
      try {
        if (lang === "kql") tr = kql(idx, q);
        res = run(idx, tr ? tr.spl : q);
      } catch (err) {
        if (!err.user) throw err;
        r("msg").className = "sx-msg bad";
        r("msg").textContent = err.message;
        r("spl").hidden = true;
        return;
      }
      r("spl").hidden = !tr;
      if (tr) r("spl").innerHTML = "<small>The same search in SPL</small> <code>" + esc(tr.spl) + "</code>";
      page = 0;
      open = null;
      r("msg").className = "sx-msg";
      var words_ = res.table ? res.n + (res.n === 1 ? " result" : " results") + " from " + res.timeline.length + (res.timeline.length === 1 ? " event" : " events") : res.n + (res.n === 1 ? " event" : " events");
      var text = words_ + ".";
      if (typeof st.n === "number") text += res.n === st.n ? " Same count as the recorded search." : " The recorded search found " + st.n + ".";
      r("msg").textContent = text;
      draw();
      setTab(res.table ? (tab === "viz" || (tr && tr.viz) ? "viz" : "stats") : "events");
      last = { q: q, n: res.n, files: res.sources, lang: lang, values: distinct(res.table ? res.rows : res.timeline, res.table ? (res.cols || []) : ["host", "source", "sourcetype", "src_ip", "clientip", "user"]) };
      if (ctx.emit) ctx.emit("result", last, "SIEM search: " + q + " (" + res.n + ")");
      if (r("save")) r("save").disabled = false;
      remember();
    }
    function distinct(rows, cols) {
      var out = {};
      cols.forEach(function (c) {
        var seen = [];
        rows.slice(0, 500).forEach(function (r) { var v = r && r[c]; if (v == null || v === "") return; v = String(v); if (seen.indexOf(v) < 0) seen.push(v); });
        out[c] = seen;
      });
      return out;
    }
    function addAndRun(term) {
      if (lang === "kql") {
        var eq = term.indexOf("="), f = term.slice(0, eq), v = unquote(term.slice(eq + 1));
        qBox.value = kqlAdd(qBox.value.trim(), f, v);
        grow();
        run_();
        return;
      }
      qBox.value = addTerm(qBox.value.trim(), term);
      grow();
      run_();
    }
    function eventsOf() { return res ? (res.table ? res.timeline : res.rows) : []; }

    r("go").addEventListener("click", run_);
    qBox.addEventListener("input", function () { grow(); remember(); });
    qBox.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); run_(); } });
    el.querySelectorAll("[data-t]").forEach(function (b) { b.addEventListener("click", function () { setTab(b.getAttribute("data-t")); }); });
    r("helpb").addEventListener("click", function () { var h = r("help"); h.hidden = !h.hidden; r("helpb").setAttribute("aria-expanded", String(!h.hidden)); });
    if (r("show")) r("show").addEventListener("click", function () { if ((answer.lang || "spl") !== lang) setLang(answer.lang); qBox.value = answer.q || ""; grow(); qBox.focus(); remember(); });
    el.querySelectorAll("[data-lang]").forEach(function (b) {
      b.addEventListener("click", function () {
        var l = b.getAttribute("data-lang");
        if (l === lang) return;
        setLang(l);
        qBox.value = "";
        grow();
        remember();
        qBox.focus();
      });
    });
    if (r("save")) r("save").addEventListener("click", function () {
      if (!last) return;
      var rec = { q: last.q, n: last.n, files: last.files, blank: ["q"] };
      if (last.lang === "kql") rec.lang = "kql";
      ctx.record(rec, "SIEM search" + (last.lang === "kql" ? " (KQL)" : "") + ": " + last.q + " (" + last.n + (last.n === 1 ? " result" : " results") + ")");
      r("msg").textContent = "Added.";
      r("save").disabled = true;
    });
    el.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("button") : null;
      if (!t || !el.contains(t)) return;
      if (t.hasAttribute("data-add")) { addAndRun(t.getAttribute("data-add")); return; }
      if (t.hasAttribute("data-f")) { var f = t.getAttribute("data-f"); open = open === f ? null : f; drawFields(eventsOf()); return; }
      if (t.hasAttribute("data-cmd")) {
        var f2 = t.getAttribute("data-f2"), c = t.getAttribute("data-cmd"), base;
        if (lang === "kql") {
          try { base = splitPipes(qBox.value.trim() || "union *")[0] || "union *"; } catch (e2) { base = "union *"; }
          var kf = f2 === "_time" ? "TimeGenerated" : /^[A-Za-z_][\w]*$/.test(f2) ? f2 : '["' + f2 + '"]';
          qBox.value = base + (c === "top" ? " | summarize count() by " + kf + " | top 20 by count_" : c === "avg" ? " | summarize avg(" + kf + ") by bin(TimeGenerated, 1h) | render timechart" : " | where isnotempty(" + kf + ")");
        } else {
          base = splitPipes(qBox.value.trim() || "index=main")[0] || "index=main";
          qBox.value = base + (c === "top" ? " | top limit=20 " + quoteVal(f2) : c === "avg" ? " | timechart avg(" + f2 + ")" : " " + quoteVal(f2) + "=*");
        }
        grow();
        run_();
        if (c !== "has") setTab(c === "avg" ? "viz" : "stats");
        return;
      }
      if (t.hasAttribute("data-pg")) { page += Number(t.getAttribute("data-pg")); drawList(eventsOf()); r("list").scrollIntoView({ block: "nearest" }); return; }
      if (t.hasAttribute("data-ev")) {
        var i = t.getAttribute("data-ev"), box = el.querySelector('[data-all="' + i + '"]'), list = eventsOf(), ev = list[Number(i)];
        if (!box || !ev) return;
        if (box.hidden) box.innerHTML = allFieldsOf(ev);
        box.hidden = !box.hidden;
        return;
      }
      if (t.hasAttribute("data-try")) { qBox.value = t.getAttribute("data-try"); grow(); run_(); }
    });
    function allFieldsOf(e) {
      return "<table>" + Object.keys(e).filter(function (k) { return k !== "_raw"; }).sort(function (a, b) { return cmp(a, b); }).map(function (k) {
        return "<tr><th>" + esc(k) + "</th><td>" + (k === "_time" ? esc(fmtTime(e[k])) : vals(e, k).map(function (v) { return '<button type="button" class="sx-v" data-add="' + esc(k + "=" + quoteVal(v)) + '">' + esc(v) + "</button>"; }).join(" ")) + "</td></tr>";
      }).join("") + "</table>";
    }
    setTab("events");
    setLang(lang);
    grow();

    r("note").textContent = "Loading the logs…";
    r("go").disabled = true;
    Promise.resolve(ctx.files()).then(function (fs) {
      idx = index(fs || {});
      if (!idx.events.length) {
        r("note").textContent = "";
        r("msg").textContent = "There are no logs to search here yet.";
        return;
      }
      r("go").disabled = false;
      r("note").textContent = idx.events.length + " events from " + idx.sources.length + (idx.sources.length === 1 ? " log" : " logs");
      setLang(lang);
      if (qBox.value.trim() && (saved.q != null || st.q)) run_();
    }).catch(function (err) {
      r("note").textContent = "";
      r("msg").textContent = "The logs didn't load.";
      if (global.console) global.console.error(err);
    });
  }

  global.AayatTools.register({ id: "siem", title: "SIEM search", console: true, mount: mount, engine: { index: index, run: run, kql: kql, timeOf: timeOf, addTerm: addTerm, kqlAdd: kqlAdd } });
})(window);
