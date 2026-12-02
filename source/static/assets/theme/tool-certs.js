(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DAY = 864e5, PUBLIC_MAX = 200, MAX = 398;
  var CSS = ".ce-box pre.ce-con{background:#111;color:#d6f5d6;font:12px/1.35 ui-monospace,Consolas,monospace;padding:8px;max-height:320px;overflow:auto;white-space:pre-wrap;margin:6px 0}" +
    ".ce-box .ce-chain{display:flex;gap:8px;flex-wrap:wrap}.ce-box .ce-card{border:1px solid #bbb;background:#fff;padding:6px 8px;min-width:200px;flex:1;font-size:12px}.ce-box .ce-card.bad{border-color:#b33;background:#fff4f4}" +
    ".ce-box .ce-f{display:inline-block;margin:2px 4px 0 0;padding:1px 6px;border-radius:8px;font-size:11px;background:#e8f2e8}.ce-box .ce-f.bad{background:#f6d5d5;color:#811}.ce-box .ce-f.mid{background:#f8ecc8}";

  function osDate(t) { var d = new Date(t), p = function (n) { return ("0" + n).slice(-2); }; return MON[d.getUTCMonth()] + " " + (d.getUTCDate() < 10 ? " " : "") + d.getUTCDate() + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds()) + " " + d.getUTCFullYear() + " GMT"; }
  function fromOs(s) {
    var m = /(\w{3})\s+(\d+)\s+(\d\d):(\d\d):(\d\d)\s+(\d{4})/.exec(String(s || ""));
    return m ? Date.UTC(+m[6], MON.indexOf(m[1]), +m[2], +m[3], +m[4], +m[5]) : Date.parse(s);
  }
  function cn(dn) { var m = /CN\s*=\s*([^,]+)/.exec(String(dn || "")); return m ? m[1].trim() : String(dn || ""); }
  function serialOf(seed) { var h = K.md5(K.bytes(seed)); return h.slice(0, 32).match(/../g).join(":"); }

  function parseCerts(text) {
    var out = [];
    String(text || "").split(/\r?\n/).forEach(function (l) {
      var p = l.split("|");
      if (p.length < 6) return;
      out.push({ host: p[0].trim(), subject: p[1].trim(), issuer: p[2].trim(), nb: fromOs(p[3]), na: fromOs(p[4]), san: p[5].split(",").map(function (s) { return s.trim(); }).filter(Boolean) });
    });
    return out;
  }
  function cert(c) {
    return { subject: c.subject, issuer: c.issuer, serial: c.serial || serialOf(c.subject + c.issuer + c.not_before), sig: c.sig || "sha256WithRSAEncryption", key: c.key || "RSA 2048",
      nb: typeof c.nb === "number" ? c.nb : Date.parse(c.not_before), na: typeof c.na === "number" ? c.na : Date.parse(c.not_after), san: c.san || [], ku: c.ku || (c.ca ? ["Certificate Sign", "CRL Sign"] : ["Digital Signature", "Key Encipherment"]),
      eku: c.eku || (c.ca ? [] : ["TLS Web Server Authentication"]), ca: !!c.ca, ocsp: c.ocsp || "good", mine: !!c.mine };
  }
  function load(certsTxt, tlsJson, ctCsv, hostsTxt) {
    var cfg = {};
    try { cfg = tlsJson ? JSON.parse(tlsJson) : {}; } catch (e) { cfg = {}; }
    var db = { hosts: {}, roots: (cfg.roots || []).slice(), parents: cfg.parents || {}, internal: cfg.internal || ["lan", "local", "corp"], ct: [], org: cfg.org || "", now: 0 };
    var latest = 0;
    parseCerts(certsTxt).forEach(function (c) {
      latest = Math.max(latest, c.nb);
      var leaf = cert({ subject: c.subject, issuer: c.issuer, nb: c.nb, na: c.na, san: c.san }), chain = [leaf];
      if (c.subject !== c.issuer) {
        var root = db.parents[c.issuer] || (/O\s*=\s*([^,]+)/.exec(c.issuer) ? "C = US, O = " + /O\s*=\s*([^,]+)/.exec(c.issuer)[1].trim() + ", CN = " + /O\s*=\s*([^,]+)/.exec(c.issuer)[1].trim() + " Root X1" : "CN = " + cn(c.issuer) + " Root");
        chain.push(cert({ subject: c.issuer, issuer: root, nb: Date.UTC(2024, 2, 13), na: Date.UTC(2029, 2, 12), ca: true }));
        if (db.roots.indexOf(root) < 0) db.roots.push(root);
      }
      db.hosts[c.host] = { host: c.host, chain: chain, served: true, owner: "", note: "", ip: "" };
    });
    Object.keys(cfg.hosts || {}).forEach(function (h) {
      var x = cfg.hosts[h];
      db.hosts[h] = { host: h, chain: (x.chain || []).map(cert), served: x.served_intermediate !== false, owner: x.owner || "", note: x.note || "", ip: x.ip || "" };
      db.hosts[h].chain.forEach(function (c) { if (c.nb < Date.parse("2030-01-01")) latest = Math.max(latest, c.nb); });
    });
    db.now = Date.parse(cfg.now || "") || (latest ? latest + 3 * DAY : Date.now());
    var rows = String(ctCsv || "").trim() ? K.csv(ctCsv) : [];
    db.ct = rows.filter(function (r) { return r.domain; });
    String(hostsTxt || "").split(/\r?\n/).forEach(function (l) { var p = l.split("|"); if (p.length > 2) Object.keys(db.hosts).forEach(function (h) { if ((p[0] === h || p[1] === h) && !db.hosts[h].ip) db.hosts[h].ip = p[0]; }); });
    return db;
  }

  function internal(db, h) { return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || db.internal.some(function (d) { return h === d || h.slice(-(d.length + 1)) === "." + d; }); }
  function nameOk(c, host) {
    var ip = /^\d+\.\d+\.\d+\.\d+$/.test(host), names = c.san.length ? c.san : ["DNS:" + cn(c.subject)];
    return names.some(function (s) {
      var m = /^(DNS|IP Address|IP):(.+)$/.exec(s.trim());
      if (!m) return false;
      var v = m[2].trim().toLowerCase(), h = host.toLowerCase();
      if (ip) return m[1] !== "DNS" && v === h;
      if (m[1] !== "DNS") return false;
      if (v === h) return true;
      return v.indexOf("*.") === 0 && h.indexOf(".") > 0 && h.slice(h.indexOf(".") + 1) === v.slice(2);
    });
  }
  function check(db, host) {
    var x = db.hosts[host];
    if (!x) return null;
    var leaf = x.chain[0], f = [], now = db.now, code = 0, text = "ok";
    function add(k, msg, lvl) { f.push({ k: k, msg: msg, lvl: lvl || "bad" }); }
    var days = Math.floor((leaf.na - now) / DAY), life = Math.round((leaf.na - leaf.nb) / DAY);
    var selfSigned = leaf.subject === leaf.issuer, top = x.chain[x.chain.length - 1], trusted = db.roots.indexOf(top.issuer) >= 0 || db.roots.indexOf(top.subject) >= 0;
    if (leaf.na < now) { add("expired", "Expired " + (-days) + " day" + (-days === 1 ? "" : "s") + " ago (" + osDate(leaf.na) + ")"); code = 10; text = "certificate has expired"; }
    else if (leaf.nb > now) { add("notyet", "Not valid until " + osDate(leaf.nb)); code = 9; text = "certificate is not yet valid"; }
    else if (days <= 30) add("soon", "Expires in " + days + " day" + (days === 1 ? "" : "s"), days <= 7 ? "bad" : "mid");
    if (selfSigned) { add("self", "Self-signed: nobody vouches for it"); if (!code) { code = 18; text = "self-signed certificate"; } }
    else if (!x.served) { add("chain", "The server doesn't send the intermediate (" + cn(leaf.issuer) + ")"); if (!code) { code = 20; text = "unable to get local issuer certificate"; } }
    else if (!trusted) { add("untrusted", "The root " + cn(top.issuer) + " is not in the trust store"); if (!code) { code = 19; text = "self-signed certificate in certificate chain"; } }
    if (!nameOk(leaf, host)) add("name", "Name mismatch: " + host + " is not in " + (leaf.san.join(", ") || cn(leaf.subject)));
    if (/sha1|md5/i.test(leaf.sig)) add("weak", "Weak signature " + leaf.sig);
    var bits = /RSA (\d+)/.exec(leaf.key);
    if (bits && +bits[1] < 2048) add("weak", "Weak key " + leaf.key);
    if (leaf.ocsp === "revoked") add("revoked", "Revoked (OCSP says revoked)");
    if (life > MAX) add("long", "Valid for " + life + " days: public CAs now issue " + PUBLIC_MAX + " days at most", "mid");
    var wild = leaf.san.filter(function (s) { return /DNS:\*\./.test(s); });
    if (wild.length) add("wild", "Wildcard " + wild.join(", ") + ": one leaked key covers every host on that level", "mid");
    return { host: host, flags: f, days: days, life: life, code: code, text: text, ok: !f.some(function (z) { return z.lvl === "bad"; }), leaf: leaf, x: x, trusted: trusted };
  }

  function x509(c) {
    var ext = [];
    if (c.ca) ext.push("            X509v3 Basic Constraints: critical\n                CA:TRUE");
    else ext.push("            X509v3 Basic Constraints: critical\n                CA:FALSE");
    ext.push("            X509v3 Key Usage: critical\n                " + c.ku.join(", "));
    if (c.eku.length) ext.push("            X509v3 Extended Key Usage: \n                " + c.eku.join(", "));
    if (c.san.length) ext.push("            X509v3 Subject Alternative Name: \n                " + c.san.join(", "));
    ext.push("            Authority Information Access: \n                OCSP - URI:http://ocsp." + cn(c.issuer).toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".example\n            X509v3 CRL Distribution Points: \n                Full Name:\n                  URI:http://crl." + cn(c.issuer).toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".example/ca.crl");
    var ec = /^EC/.test(c.key), bits = ec ? (/384/.test(c.key) ? 384 : 256) : +(/(\d+)/.exec(c.key) || [0, 2048])[1];
    return "Certificate:\n    Data:\n        Version: 3 (0x2)\n        Serial Number:\n            " + c.serial + "\n        Signature Algorithm: " + c.sig + "\n        Issuer: " + c.issuer + "\n        Validity\n            Not Before: " + osDate(c.nb) +
      "\n            Not After : " + osDate(c.na) + "\n        Subject: " + c.subject + "\n        Subject Public Key Info:\n            Public Key Algorithm: " + (ec ? "id-ecPublicKey" : "rsaEncryption") + "\n                Public-Key: (" + bits + " bit)" + (ec ? "\n                NIST CURVE: " + (bits === 384 ? "P-384" : "P-256") : "\n                Exponent: 65537 (0x10001)") +
      "\n        X509v3 extensions:\n" + ext.join("\n") + "\n    Signature Algorithm: " + c.sig + "\n";
  }
  function sclient(db, line) {
    var a = String(line || "").trim().split(/\s+/), con = a.indexOf("-connect"), sni = a.indexOf("-servername");
    if (a[0] !== "openssl") return { text: "Commands: openssl s_client -connect HOST:443 -servername HOST [-showcerts] [-verify_hostname HOST] [-status]\n          openssl x509 -in HOST.pem -text -noout\n          hosts" };
    if (a[1] === "x509") {
      var i = a.indexOf("-in"), f = i > 0 ? a[i + 1] || "" : "", h = f.replace(/\.(pem|crt|cer)$/i, ""), x = db.hosts[h];
      if (!x) return { text: "Could not open file or uri for loading certificate from " + (f || "(none)") + "\nUnable to load certificate", bad: true };
      return { text: x509(x.chain[0]), host: h };
    }
    if (a[1] !== "s_client") return { text: "Invalid command '" + (a[1] || "") + "'; type \"help\" for a list.", bad: true };
    if (con < 0 || !a[con + 1]) return { text: "s_client: -connect host:port is required", bad: true };
    var hp = a[con + 1].split(":"), host = hp[0], port = hp[1] || "443", r = check(db, host);
    if (!r) return { text: "40F7E1A3B27F0000:error:10080002:BIO routines:BIO_lookup_ex:system lib:../crypto/bio/bio_addr.c:738:Name or service not known\nconnect:errno=2", bad: true };
    var sn = sni > 0 ? a[sni + 1] : "", vh = a.indexOf("-verify_hostname") > 0 ? a[a.indexOf("-verify_hostname") + 1] : "";
    var ch = r.x.served ? r.x.chain : r.x.chain.slice(0, 1), out = ["CONNECTED(00000003)"], code = r.code, text = r.text;
    if (vh && !nameOk(r.leaf, vh) && !code) { code = 62; text = "hostname mismatch"; }
    var depthTop = ch.length;
    if (r.trusted && r.x.served && r.leaf.subject !== r.leaf.issuer) out.push("depth=" + depthTop + " " + ch[ch.length - 1].issuer, "verify return:1");
    for (var d = ch.length - 1; d >= 0; d--) {
      out.push("depth=" + d + " " + ch[d].subject);
      if (d === 0 && code) { out.push("verify error:num=" + code + ":" + text); if (code === 10) out.push("notAfter=" + osDate(r.leaf.na)); if (code === 20) out.push("verify error:num=21:unable to verify the first certificate"); }
      out.push("verify return:1");
    }
    out.push("---", "Certificate chain");
    ch.forEach(function (c, i) {
      var ec = /^EC/.test(c.key);
      out.push(" " + i + " s:" + c.subject, "   i:" + c.issuer, "   a:PKEY: " + (ec ? "id-ecPublicKey, " + (/384/.test(c.key) ? 384 : 256) : "rsaEncryption, " + ((/(\d+)/.exec(c.key) || [0, 2048])[1])) + " (bit); sigalg: " + (/sha384/i.test(c.sig) ? (ec ? "ecdsa-with-SHA384" : "RSA-SHA384") : /sha1/i.test(c.sig) ? "RSA-SHA1" : "RSA-SHA256"), "   v:NotBefore: " + osDate(c.nb) + "; NotAfter: " + osDate(c.na));
      if (a.indexOf("-showcerts") > 0) out.push("-----BEGIN CERTIFICATE-----", "MIIF" + (K.md5(K.bytes(c.subject + c.serial)) + K.md5(K.bytes(c.serial))).slice(0, 60), "-----END CERTIFICATE-----");
    });
    out.push("---", "Server certificate", "subject=" + r.leaf.subject, "issuer=" + r.leaf.issuer, "---", "No client certificate CA names sent", "Peer signing digest: SHA256", "Peer signature type: " + (/^EC/.test(r.leaf.key) ? "ECDSA" : "RSA-PSS"), "Server Temp Key: X25519, 253 bits", "---",
      "SSL handshake has read " + (1400 + ch.length * 1350) + " bytes and written 393 bytes", code ? "Verification error: " + text : "Verification: OK", "---", "New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384", "Server public key is " + ((/(\d+)/.exec(r.leaf.key) || [0, 2048])[1]) + " bit", "This TLS version forbids renegotiation.", "No ALPN negotiated", "Early data was not sent", "Verify return code: " + code + " (" + text + ")", "---");
    if (a.indexOf("-status") > 0) out.splice(1, 0, "OCSP response: \n======================================\nOCSP Response Data:\n    OCSP Response Status: successful (0x0)\n    Cert Status: " + r.leaf.ocsp + "\n======================================");
    if (!sn) out.splice(1, 0, "(no -servername given: the server may send its default certificate)");
    return { text: out.join("\n"), host: host, code: code, r: r, port: port };
  }

  function newCa() { return { root: null, inter: null, issued: [], crl: [], csrs: [] }; }
  function caAct(db, ca, a, o, confirm) {
    o = o || {};
    function no(m) { return { ok: false, msg: m }; }
    function warn(m) { return { ok: false, warn: true, msg: "Wait. " + m + " Press again to do it anyway." }; }
    var org = db.org || "Our";
    if (a === "root") {
      if (ca.root) return no("The root already exists. A root lasts years; you make one and keep its key offline.");
      ca.root = cert({ subject: "C = IN, O = " + org + ", CN = " + org + " Lab Root CA", issuer: "C = IN, O = " + org + ", CN = " + org + " Lab Root CA", nb: db.now, na: db.now + 3650 * DAY, ca: true, key: "RSA 4096", mine: true });
      if (db.roots.indexOf(ca.root.subject) < 0) db.roots.push(ca.root.subject);
      return { ok: true, msg: "Made the root CA (RSA 4096, 10 years) and pushed it to company PCs' trust store by Group Policy. Keep its key offline; sign with an intermediate." };
    }
    if (a === "inter") {
      if (!ca.root) return no("Make the root first.");
      if (ca.inter) return no("The intermediate already exists.");
      ca.inter = cert({ subject: "C = IN, O = " + org + ", CN = " + org + " Lab Issuing CA", issuer: ca.root.subject, nb: db.now, na: db.now + 1825 * DAY, ca: true, key: "RSA 3072", mine: true });
      return { ok: true, msg: "Made the intermediate (issuing) CA, signed by the root. Day-to-day certificates are signed with this one; if its key leaks you revoke it and keep the root." };
    }
    if (a === "csr") {
      var name = String(o.cn || "").trim().toLowerCase(), sans = String(o.san || "").split(/[,\s]+/).filter(Boolean).map(function (s) { return /^(DNS|IP):/i.test(s) ? s.replace(/^dns:/i, "DNS:").replace(/^ip:/i, "IP Address:") : (/^\d+\.\d+\.\d+\.\d+$/.test(s) ? "IP Address:" : "DNS:") + s.toLowerCase(); });
      if (!name) return no("A CSR needs a common name (the host name).");
      if (!sans.length) sans = ["DNS:" + name];
      if (sans.indexOf("DNS:" + name) < 0 && !/^\d/.test(name)) sans.unshift("DNS:" + name);
      var csr = { cn: name, san: sans, key: "RSA 2048", cmd: "openssl req -new -newkey rsa:2048 -nodes -keyout " + name + ".key -subj \"/C=IN/O=" + org + "/CN=" + name + "\" -addext \"subjectAltName=" + sans.join(",") + "\" -out " + name + ".csr" };
      ca.csrs.push(csr);
      return { ok: true, msg: "CSR made for " + name + " with " + sans.join(", ") + ". The private key stays on the server; only the CSR goes to the CA.", csr: csr };
    }
    if (a === "sign") {
      var c = ca.csrs.filter(function (x) { return x.cn === o.cn; }).pop();
      if (!c) return no("Make a CSR for " + (o.cn || "the host") + " first.");
      var by = o.by === "root" ? ca.root : ca.inter, days = +o.days || 397;
      if (!by) return no(o.by === "root" ? "Make the root first." : "Make the intermediate first.");
      if (!confirm) {
        if (o.by === "root") return warn("Signing server certificates with the root means the root key comes out of storage every time. Use the intermediate.");
        if (days > MAX) return warn(days + " days is too long: public CAs issue " + PUBLIC_MAX + " days at most since 15 March 2026 and browsers refuse anything over " + MAX + ". Long certificates also mean nobody remembers how to renew them.");
        if (c.san.some(function (s) { return /DNS:\*\./.test(s); })) return warn("A wildcard covers every host on that level: one leaked key from one server exposes them all. List the names instead.");
      }
      var leaf = cert({ subject: "C = IN, O = " + org + ", CN = " + c.cn, issuer: by.subject, nb: db.now, na: db.now + days * DAY, san: c.san, key: c.key, mine: true });
      ca.issued.push({ cert: leaf, by: o.by === "root" ? "root" : "inter", host: "", cn: c.cn });
      return { ok: true, msg: "Signed " + c.cn + " for " + days + " days with the " + (o.by === "root" ? "root" : "intermediate") + ". Serial " + leaf.serial.slice(0, 11) + "…. Install it on the server, then reconnect.", serial: leaf.serial };
    }
    var it = ca.issued.filter(function (x) { return x.cert.serial === o.serial; })[0];
    if (a === "revoke") {
      if (!it) return no("Pick an issued certificate.");
      if (it.cert.ocsp === "revoked") return no("Already revoked.");
      it.cert.ocsp = "revoked";
      ca.crl.push({ serial: it.cert.serial, at: db.now, reason: o.reason || "keyCompromise" });
      return { ok: true, msg: "Revoked " + it.cn + " (" + (o.reason || "keyCompromise") + "). Publish the CRL so clients learn about it; OCSP answers revoked from now." };
    }
    if (a === "crl") return { ok: true, msg: "CRL published with " + ca.crl.length + " revoked serial" + (ca.crl.length === 1 ? "" : "s") + ". Next update in 7 days.", crl: ca.crl.slice() };
    if (a === "install") {
      if (!it) return no("Pick an issued certificate.");
      var h = o.host, x = db.hosts[h];
      if (!x) return no("No host " + (h || "") + " in this case.");
      if (!confirm && !internal(db, h)) return warn(h + " is a public site: our own CA is trusted only on company PCs, so customers would see a warning. Public sites need a public CA.");
      if (!nameOk(it.cert, h) && !confirm) return warn("This certificate is for " + it.cert.san.join(", ") + ", not " + h + ". Browsers will show a name mismatch.");
      x.chain = it.by === "root" ? [it.cert] : [it.cert, ca.inter];
      x.served = true;
      it.host = h;
      var r = check(db, h);
      return { ok: true, msg: "Installed on " + h + " with the full chain and reloaded the web server. Reconnect to check: " + (r.ok ? "chain valid, " + r.days + " days left." : r.flags.map(function (f) { return f.msg; }).join("; ")), r: r };
    }
    if (a === "delroot") {
      if (!ca.root) return no("There is no root.");
      if (!o.retire) return no("Refused: deleting the root key while certificates it vouches for are in use means you can never revoke them or sign a new intermediate. Only when the CA is being retired.");
      ca.root = null; ca.inter = null;
      return { ok: true, msg: "The CA is retired and its root key destroyed. Remove its root from the trust store next." };
    }
    return no("Unknown action.");
  }
  function ctSearch(db, q) {
    q = String(q || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!q) return [];
    function norm(s) { return s.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/1/g, "l").replace(/0/g, "o").replace(/rn/g, "m"); }
    return db.ct.filter(function (r) { return norm(r.domain).indexOf(norm(q)) >= 0 || norm(r.domain).replace(/l/g, "i").indexOf(norm(q).replace(/l/g, "i")) >= 0; });
  }

  function mount(el, ctx) {
    K.css("tool-certs-css", CSS);
    var db = null, ca = newCa(), cur = "", hist = [], seen = [], marks = [], log = "", warned = {};
    var F = K.frame(el, ctx, {
      title: "Certificates and TLS", cls: "ce-box",
      body: '<div class="tl-tabs"><button type="button" data-t="con" class="on">Connect</button><button type="button" data-t="chain">Chain</button><button type="button" data-t="ct">CT search</button><button type="button" data-t="ca">Small CA</button><button type="button" data-t="exp">Expiry board</button></div>' +
        '<div data-r="con"><div class="tl-row"><label>Host <select data-r="host"></select></label><button type="button" class="btn" data-r="pick">Connect to it</button></div><pre class="ce-con" data-r="out"></pre><div class="tl-row"><label class="tl-grow">$ <input data-r="cmd" placeholder="openssl s_client -connect intranet.kestrel.lan:443 -servername intranet.kestrel.lan"></label><button type="button" class="btn dark" data-r="run">Run</button></div></div>' +
        '<div data-r="chain" hidden></div><div data-r="ct" hidden><div class="tl-row"><label class="tl-grow">Brand or domain <input data-r="ctq" placeholder="kestrel"></label><button type="button" class="btn dark" data-r="ctgo">Search the logs</button></div><div data-r="ctout"></div></div>' +
        '<div data-r="ca" hidden></div><div data-r="exp" hidden></div>',
      actions: '<button type="button" class="btn dark" data-r="done">Save my findings</button><button type="button" class="btn" data-r="dl">Download the change note</button>',
      showLabel: "Show the recorded findings",
      show: function (a) { F.msg("Recorded: " + (a.ct_marked || []).join(", ") + (a.proof ? "; " + a.proof : "")); }
    });
    function print(t) { log += t + "\n"; F.r("out").textContent = log; F.r("out").scrollTop = 1e9; }
    function see(h) { if (h && seen.indexOf(h) < 0) seen.push(h); }
    function run(line) {
      line = String(line || "").trim();
      if (!line) return;
      print("$ " + line);
      if (line === "hosts") { print(Object.keys(db.hosts).join("\n")); return; }
      if (line === "help") { print(sclient(db, "x").text); return; }
      var r = sclient(db, line);
      print(r.text);
      if (r.host) { cur = r.host; see(r.host); F.r("host").value = r.host; }
      if (r.r) {
        var c = r.r;
        F.msg(r.host + ": " + (r.code ? "verify error " + r.code + " (" + r.text + ")" : "verify OK") + ", issued by " + cn(c.leaf.issuer) + " to " + (c.leaf.san.join(", ") || c.leaf.subject) + ", " + (c.days < 0 ? "expired " + (-c.days) + " days ago" : c.days + " days left") + "." + (c.flags.length ? " " + c.flags.map(function (f) { return f.msg; }).join("; ") + "." : "") + (c.x.note ? " " + c.x.note : ""), !!r.code);
      } else if (r.bad) F.msg(r.text.split("\n")[0], true);
    }
    function flags(r) { return r.flags.length ? r.flags.map(function (f) { return '<span class="ce-f ' + f.lvl + '">' + K.esc(f.msg) + "</span>"; }).join("") : '<span class="ce-f">Valid chain, name matches, ' + r.days + " days left</span>"; }
    function drawChain() {
      var r = cur && check(db, cur);
      if (!r) { F.r("chain").innerHTML = "<p>Connect to a host first.</p>"; return; }
      var ch = r.x.chain, top = ch[ch.length - 1], cards = ch.map(function (c, i) {
        var bad = i === 0 && !r.ok;
        return '<div class="ce-card' + (bad ? " bad" : "") + '"><b>' + (i === 0 ? "Leaf" : c.ca ? "Intermediate" : "Certificate") + "</b>: " + K.esc(cn(c.subject)) + "<br>Issuer: " + K.esc(cn(c.issuer)) + "<br>Valid " + K.esc(osDate(c.nb)) + " to " + K.esc(osDate(c.na)) + "<br>Key " + K.esc(c.key) + ", " + K.esc(c.sig) + (c.san.length ? "<br>Names: " + K.esc(c.san.join(", ")) : "") + (i === 0 && !r.x.served ? '<br><span class="ce-f bad">intermediate not sent</span>' : "") + "</div>";
      });
      if (top.subject !== top.issuer) cards.push('<div class="ce-card' + (r.trusted ? "" : " bad") + '"><b>Root</b>: ' + K.esc(cn(top.issuer)) + "<br>" + (r.trusted ? "In the trust store" : "Not in the trust store") + "</div>");
      F.r("chain").innerHTML = "<h4>" + K.esc(cur) + (r.x.owner ? " <small>owner: " + K.esc(r.x.owner) + "</small>" : "") + '</h4><div class="ce-chain">' + cards.join("") + "</div><p>" + flags(r) + "</p>";
    }
    function drawCa() {
      var hs = Object.keys(db.hosts).sort();
      F.r("ca").innerHTML = "<p>Root: " + (ca.root ? K.esc(cn(ca.root.subject)) : "none") + ". Issuing CA: " + (ca.inter ? K.esc(cn(ca.inter.subject)) : "none") + '.</p><div class="tl-row"><button type="button" class="btn" data-r="mkroot">Make the root</button><button type="button" class="btn" data-r="mkint">Make the intermediate</button><label><input type="checkbox" data-r="retire"> We are retiring this CA</label><button type="button" class="btn" data-r="delroot">Delete the root key</button></div>' +
        '<div class="tl-row"><label>Common name <input data-r="cn" placeholder="intranet.kestrel.lan"></label><label class="tl-grow">Other names (SAN) <input data-r="san" placeholder="intranet"></label><button type="button" class="btn" data-r="csr">Make CSR</button></div>' +
        '<div class="tl-row"><label>Days <select data-r="days"><option>90</option><option selected>397</option><option>825</option><option>1825</option></select></label><label>Sign with <select data-r="by"><option value="inter">the intermediate</option><option value="root">the root</option></select></label><button type="button" class="btn dark" data-r="sign">Sign the CSR</button></div>' +
        (ca.csrs.length ? '<pre class="ce-con">' + K.esc(ca.csrs.map(function (c) { return "$ " + c.cmd; }).join("\n")) + "</pre>" : "") +
        (ca.issued.length ? '<table class="tl-table"><tr><th>Name</th><th>Signed by</th><th>Valid to</th><th>Status</th><th>Install</th></tr>' + ca.issued.map(function (i) {
          return "<tr><td>" + K.esc(i.cert.san.join(", ")) + "</td><td>" + (i.by === "root" ? "root" : "intermediate") + "</td><td>" + K.esc(osDate(i.cert.na)) + "</td><td>" + (i.cert.ocsp === "revoked" ? "revoked" : i.host ? "on " + K.esc(i.host) : "issued") + '</td><td><select data-in="' + K.esc(i.cert.serial) + '">' + hs.map(function (h) { return '<option' + (i.cn === h ? " selected" : "") + ">" + K.esc(h) + "</option>"; }).join("") + '</select> <button type="button" class="btn" data-inst="' + K.esc(i.cert.serial) + '">Install</button> <button type="button" class="btn" data-rv="' + K.esc(i.cert.serial) + '">Revoke</button></td></tr>';
        }).join("") + '</table><div class="tl-row"><button type="button" class="btn" data-r="crl">Publish the CRL</button></div>' : "");
    }
    function drawExp() {
      var rows = Object.keys(db.hosts).map(function (h) { return check(db, h); }).sort(function (a, b) { return a.days - b.days; });
      F.r("exp").innerHTML = "<p>As of " + K.esc(osDate(db.now)) + ".</p>" + '<table class="tl-table"><tr><th>Host</th><th>Days left</th><th>Issuer</th><th>Owner</th><th>Problems</th></tr>' + rows.map(function (r) {
        return "<tr><td><button type=\"button\" class=\"btn\" data-go=\"" + K.esc(r.host) + "\">" + K.esc(r.host) + "</button></td><td>" + (r.days < 0 ? '<b class="tl-bad">' + r.days + "</b>" : r.days) + "</td><td>" + K.esc(cn(r.leaf.issuer)) + "</td><td>" + K.esc(r.x.owner || "-") + "</td><td>" + flags(r) + "</td></tr>";
      }).join("") + "</table>";
    }
    function show(t) {
      el.querySelectorAll(".tl-tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-t") === t); });
      ["con", "chain", "ct", "ca", "exp"].forEach(function (k) { F.r(k).hidden = k !== t; });
      if (t === "chain") drawChain(); else if (t === "ca") drawCa(); else if (t === "exp") drawExp();
    }
    function connect(h) { F.r("cmd").value = "openssl s_client -connect " + h + ":443 -servername " + h; run(F.r("cmd").value); F.r("cmd").value = ""; }
    function state() {
      var found = {};
      seen.forEach(function (h) { var r = check(db, h); found[h] = r.flags.map(function (f) { return f.k; }); });
      var mine = ca.issued.filter(function (i) { return i.host; }).map(function (i) { var r = check(db, i.host); return { host: i.host, ok: r.ok, days: r.days, life: r.life, by: i.by }; });
      var good = mine.filter(function (m) { return m.ok && m.by === "inter" && m.life <= 397; }).map(function (m) { return m.host; });
      return { viewed: seen.slice(), findings: found, ct_marked: marks.slice().sort(), installed: mine, fixed: good, proof: good.map(function (h) { return h + " valid, " + check(db, h).days + " days"; }).join("; "), revoked: ca.crl.length, blank: ["viewed"] };
    }
    el.querySelector(".tl-tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-t]"); if (b && db) show(b.getAttribute("data-t")); });
    F.r("cmd").addEventListener("keydown", function (e) {
      if (e.key === "Enter") { hist.push(F.r("cmd").value); run(F.r("cmd").value); F.r("cmd").value = ""; }
      else if (e.key === "ArrowUp" && hist.length) { F.r("cmd").value = hist[hist.length - 1]; e.preventDefault(); }
    });
    el.addEventListener("change", function (e) { var m = e.target.getAttribute && e.target.getAttribute("data-mark"); if (m) { if (e.target.checked) { if (marks.indexOf(m) < 0) marks.push(m); } else marks = marks.filter(function (x) { return x !== m; }); F.msg(marks.length + " certificate" + (marks.length === 1 ? "" : "s") + " marked as the attacker's: " + marks.slice().sort().join(", ")); } });
    el.addEventListener("click", function (e) {
      if (!db) return;
      var t = e.target, id = t.getAttribute && t.getAttribute("data-r");
      function ca2(a, o) { var k = a + JSON.stringify(o), r = caAct(db, ca, a, o, !!warned[k]); if (r.warn) warned[k] = 1; else delete warned[k]; F.msg(r.msg, !r.ok); drawCa(); return r; }
      if (t.getAttribute && t.getAttribute("data-go")) { connect(t.getAttribute("data-go")); show("con"); return; }
      if (t.getAttribute && t.getAttribute("data-intel")) { var D = global.AayatDesk, q = t.getAttribute("data-intel"); F.msg(D && D.run && D.run("tool-intel", { q: q }) ? "Sent " + q + " to the Threat intel lookup." : "Open the Threat intel lookup and look up " + q + "."); return; }
      if (t.getAttribute && t.getAttribute("data-inst")) { var s = t.getAttribute("data-inst"), h = el.querySelector('[data-in="' + s + '"]').value; ca2("install", { serial: s, host: h }); return; }
      if (t.getAttribute && t.getAttribute("data-rv")) { ca2("revoke", { serial: t.getAttribute("data-rv") }); return; }
      if (id === "run") { hist.push(F.r("cmd").value); run(F.r("cmd").value); F.r("cmd").value = ""; }
      else if (id === "pick") connect(F.r("host").value);
      else if (id === "ctgo") {
        var rows = ctSearch(db, F.r("ctq").value);
        F.r("ctout").innerHTML = rows.length ? '<table class="tl-table"><tr><th>Logged</th><th>Domain</th><th>Issuer</th><th>Serial</th><th>Names</th><th>Attacker\'s?</th><th></th></tr>' + rows.map(function (r) {
          return "<tr><td>" + K.esc(r.logged) + "</td><td><b>" + K.esc(r.domain) + "</b></td><td>" + K.esc(cn(r.issuer)) + "</td><td>" + K.esc(r.serial) + "</td><td><small>" + K.esc(r.san || "") + '</small></td><td><input type="checkbox" data-mark="' + K.esc(r.domain) + '"' + (marks.indexOf(r.domain) >= 0 ? " checked" : "") + '></td><td><button type="button" class="btn" data-intel="' + K.esc(r.domain) + '">Threat intel</button></td></tr>';
        }).join("") + "</table><p><small>Certificate Transparency logs list every public certificate. A lookalike name, a free domain-validated CA and a date just before the attack point to the attacker; an old certificate with a company name in it usually doesn't.</small></p>" : "<p>No certificates in the logs match.</p>";
        F.msg(rows.length + " certificates in the CT logs match " + F.r("ctq").value + ".");
      }
      else if (id === "mkroot") ca2("root");
      else if (id === "mkint") ca2("inter");
      else if (id === "delroot") ca2("delroot", { retire: F.r("retire").checked });
      else if (id === "csr") ca2("csr", { cn: F.r("cn").value, san: F.r("san").value });
      else if (id === "sign") { var last = ca.csrs[ca.csrs.length - 1]; ca2("sign", { cn: last ? last.cn : "", days: F.r("days").value, by: F.r("by").value }); }
      else if (id === "crl") ca2("crl");
      else if (id === "dl") {
        var st = state();
        K.download("certificate-change-note.txt", "Change note: certificates\n\nChecked: " + st.viewed.join(", ") + "\nFindings:\n" + Object.keys(st.findings).map(function (h) { return "  " + h + ": " + (st.findings[h].join(", ") || "fine"); }).join("\n") + "\nRenewed: " + (st.proof || "none") + "\nCT lookalikes marked: " + (st.ct_marked.join(", ") || "none") + "\nRollback: put the previous certificate and key back and reload the web server.\n", "text/plain");
      } else if (id === "done") {
        var s2 = state();
        F.msg("Saved: " + s2.viewed.length + " hosts checked, " + s2.ct_marked.length + " CT lookalikes marked" + (s2.proof ? ", " + s2.proof : "") + ".");
        F.ready(s2, "Certificates and TLS: checked " + s2.viewed.join(", ") + (s2.ct_marked.length ? "; attacker's certificates " + s2.ct_marked.join(", ") : "") + (s2.proof ? "; " + s2.proof : ""));
      }
    });

    F.note("Loading…");
    F.files().then(function (fs) {
      var files = K.textFiles(fs);
      function find(n) { var k = Object.keys(files).filter(function (f) { return f === n || f.slice(-(n.length + 1)) === "/" + n; })[0]; return k ? Promise.resolve(files[k]) : F.net(n); }
      return Promise.all(["certs.txt", "tls.json", "ct.csv", "hosts.txt"].map(find)).then(function (t) {
        db = load(t[0], t[1], t[2], t[3]);
        var hs = Object.keys(db.hosts).sort();
        if (!hs.length) { db = null; F.note(""); F.msg("No certificates in this case. Certificates and TLS reads net\\certs.txt (and tls.json, ct.csv); try the phish case or the practice bench."); return; }
        F.r("host").innerHTML = hs.map(function (h) { return "<option>" + K.esc(h) + "</option>"; }).join("");
        F.note(hs.length + " TLS hosts, " + db.ct.length + " CT log entries, as of " + osDate(db.now));
        print("Type openssl commands, or pick a host and press Connect to it. Type hosts for the list.");
        var st = ctx.state || {};
        if (st.host && db.hosts[st.host]) connect(st.host);
        if (st.ct) { F.r("ctq").value = st.ct; }
      });
    }).catch(function () { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "certs", title: "Certificates and TLS", console: true, group: "Security engineer", mount: mount, load: load, check: check, sclient: sclient, x509: x509, newCa: newCa, caAct: caAct, ctSearch: ctSearch, nameOk: nameOk });
})(window);
