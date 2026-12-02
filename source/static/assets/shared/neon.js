(function (global) {
  "use strict";

  var TOKEN_KEY = "apcyber_neon_token_v1";
  var PICK_KEY = "apcyber_db_pick_v1";
  var SESSION_KEY = "apcyber_session";
  var TEACHER_KEY = "apcyber_teacher_key";
  var tokenPromises = {};

  function stored(k) {
    try { return localStorage.getItem(k) || ""; } catch (e) { return ""; }
  }

  function trim(u) {
    return String(u || "").replace(/\/+$/, "");
  }

  function list() {
    var all = global.APCYBER_CONFIG || {};
    var raw = Array.isArray(all.databases) ? all.databases : [all.supabase, all.neon];
    var out = [];
    raw.forEach(function (d, i) {
      d = d || {};
      var name = String(d.name || "db" + i);
      if (d.url && d.key) out.push({ name: name, key: String(d.key), dataApiUrl: trim(d.url) + "/rest/v1" });
      else if (d.authUrl && d.dataApiUrl) out.push({ name: name, authUrl: trim(d.authUrl), dataApiUrl: trim(d.dataApiUrl) });
    });
    return out;
  }

  function isConfigured() {
    return list().length > 0;
  }

  function headers(db, token) {
    var h = { "Content-Type": "application/json" };
    if (db.key) h.apikey = token;
    if (!db.key || /^eyJ/.test(token)) h.Authorization = "Bearer " + token;
    if (stored(SESSION_KEY)) h["x-session"] = stored(SESSION_KEY);
    if (stored(TEACHER_KEY)) h["x-teacher-key"] = stored(TEACHER_KEY);
    return h;
  }

  function staleSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem("apcyber_student_email");
    } catch (e) {}
    global.dispatchEvent(new Event("aayat-identity-set"));
  }

  function expiryMs(v) {
    var n = Number(v) || 0;
    return n < 1e12 ? n * 1000 : n;
  }

  function readCached(db) {
    try {
      var t = JSON.parse(sessionStorage.getItem(TOKEN_KEY + ":" + db.name) || "null");
      if (t && t.token && expiryMs(t.expires_at) - Date.now() > 30000) return t.token;
    } catch (e) {}
    return null;
  }

  function getToken(db, force) {
    if (db.key) return Promise.resolve(db.key);
    if (!force) {
      var cached = readCached(db);
      if (cached) return Promise.resolve(cached);
      if (tokenPromises[db.name]) return tokenPromises[db.name];
    }
    tokenPromises[db.name] = fetch(db.authUrl + "/token/anonymous", { credentials: "omit" })
      .then(function (res) {
        if (!res.ok) throw new Error("Neon Auth token request failed: HTTP " + res.status);
        return res.json();
      })
      .then(function (t) {
        if (!t || !t.token) throw new Error("Neon Auth returned no token");
        try { sessionStorage.setItem(TOKEN_KEY + ":" + db.name, JSON.stringify(t)); } catch (e) {}
        delete tokenPromises[db.name];
        return t.token;
      }, function (err) {
        delete tokenPromises[db.name];
        throw err;
      });
    return tokenPromises[db.name];
  }

  function pick() {
    try { return sessionStorage.getItem(PICK_KEY) || ""; } catch (e) { return ""; }
  }

  function remember(name) {
    try { sessionStorage.setItem(PICK_KEY, name); } catch (e) {}
  }

  function forget(name) {
    try { if (pick() === name) sessionStorage.removeItem(PICK_KEY); } catch (e) {}
  }

  function wait(ms) {
    return new Promise(function (ok) { setTimeout(ok, ms); });
  }

  function moveOn(status, text) {
    if (status >= 500 || status === 402 || status === 403) return true;
    if (status === 401 && /permission denied|42501|Invalid API key|JWT/i.test(text)) return true;
    if (status === 404 && /schema cache|Could not find the function|PGRST202/i.test(text)) return true;
    return /quota|exceeded|paused|restricted|suspended/i.test(text);
  }

  function callOne(db, fn, args, opts) {
    var stale = 0;
    function go(forceToken) {
      return getToken(db, forceToken).then(function (token) {
        return fetch(db.dataApiUrl + "/rpc/" + fn, {
          method: "POST",
          headers: headers(db, token),
          body: JSON.stringify(args || {}),
          keepalive: !!opts.keepalive,
          credentials: "omit"
        });
      }).then(function (res) {
        if (res.status === 401 && !forceToken && !db.key) return go(true);
        if (res.ok) return res.json();
        return res.text().then(function (t) {
          if (res.status === 404 && /schema cache/.test(t) && stale++ < 6) {
            return wait(150 * stale).then(function () { return go(false); });
          }
          if (/sign in required/.test(t) && stored(SESSION_KEY)) staleSession();
          var err = new Error("Neon " + fn + " failed: HTTP " + res.status + " " + t.slice(0, 200));
          err.status = res.status;
          err.moveOn = moveOn(res.status, t);
          err.retryable = err.moveOn || res.status === 429;
          throw err;
        });
      }, function (err) {
        if (err && err.moveOn === undefined) {
          err.moveOn = true;
          err.retryable = true;
        }
        throw err;
      });
    }
    return go(false);
  }

  function find(name) {
    return list().filter(function (d) { return d.name === name; })[0];
  }

  function rpc(fn, args, opts) {
    var dbs = list();
    if (!dbs.length) return Promise.reject(new Error("Neon is not configured"));
    opts = opts || {};
    var attempts = opts.attempts || 3;
    function order() {
      var p = pick();
      return dbs.filter(function (d) { return d.name === p; }).concat(dbs.filter(function (d) { return d.name !== p; }));
    }
    function round(n) {
      var queue = order();
      var i = 0;
      var last = null;
      function next() {
        if (i >= queue.length) {
          if (n >= attempts || !last || !last.retryable) return Promise.reject(last || new Error("Neon " + fn + " failed"));
          return wait(n * 1500).then(function () { return round(n + 1); });
        }
        var db = queue[i++];
        return callOne(db, fn, args, opts).then(function (data) {
          remember(db.name);
          return data;
        }, function (err) {
          if (err && err.moveOn) {
            last = err;
            forget(db.name);
            return next();
          }
          if (err && err.retryable && n < attempts) {
            return wait(n * 1500).then(function () { return round(n + 1); });
          }
          throw err;
        });
      }
      return next();
    }
    return round(1);
  }

  function rpcOn(name, fn, args) {
    var db = find(name);
    if (!db) return Promise.reject(new Error("no database called " + name));
    return callOne(db, fn, args, {});
  }

  global.Neon = {
    isConfigured: isConfigured,
    rpc: rpc,
    rpcOn: rpcOn,
    current: pick,
    databases: function () { return list().map(function (d) { return { name: d.name, kind: d.key ? "supabase" : "neon", url: d.dataApiUrl }; }); }
  };
})(window);
