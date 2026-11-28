(function (global) {
  "use strict";
  var CSS = "#dm-ptr{position:fixed;left:0;top:0;width:26px;height:26px;z-index:100001;pointer-events:none;transform:translate(-200px,-200px);transition:opacity .25s;filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))}" +
    "#dm-ptr svg{display:block;width:26px;height:26px;transform-origin:3px 3px;transition:transform .09s}#dm-ptr.dm-down svg{transform:scale(.84)}" +
    ".dm-rip{position:fixed;z-index:100000;pointer-events:none;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:3px solid #e0a100;background:rgba(224,161,0,.22);animation:dm-rip .55s ease-out forwards}" +
    ".dm-rip.dm-right{border-color:#2f7de1;background:rgba(47,125,225,.2)}" +
    "@keyframes dm-rip{0%{transform:scale(.25);opacity:1}100%{transform:scale(1.5);opacity:0}}";
  var SVG = '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M3 2.5 L3 21 L8.2 16.4 L11.6 24 L15 22.5 L11.7 15 L18.6 15 Z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  var host = { speed: function () { return 1; }, paused: function () { return false; }, skipping: function () { return false; } };
  var el = null, x = -40, y = -40;

  function sp() { return Math.max(0.25, +host.speed() || 1); }
  function wait(ms) {
    return new Promise(function (ok) {
      var left = ms, last = Date.now();
      (function tick() {
        if (host.skipping()) { ok(); return; }
        if (!host.paused()) left -= (Date.now() - last) * sp();
        last = Date.now();
        if (left <= 0) { ok(); return; }
        setTimeout(tick, Math.min(40, Math.max(4, left / sp())));
      })();
    });
  }
  function ensure() {
    if (el && el.isConnected) return el;
    if (!document.getElementById("dm-ptr-css")) {
      var s = document.createElement("style");
      s.id = "dm-ptr-css";
      s.textContent = CSS;
      document.head.appendChild(s);
    }
    el = document.createElement("div");
    el.id = "dm-ptr";
    el.innerHTML = SVG;
    document.body.appendChild(el);
    x = Math.round(innerWidth * 0.62);
    y = Math.round(innerHeight * 0.58);
    place();
    return el;
  }
  function place() { if (el) el.style.transform = "translate(" + Math.round(x - 3) + "px," + Math.round(y - 2) + "px)"; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function glide(tx, ty, ms) {
    ensure();
    var sx = x, sy = y, dx = tx - sx, dy = ty - sy, dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 2) { x = tx; y = ty; place(); return Promise.resolve(); }
    var bend = Math.min(60, dist * 0.12) * (dx > 0 ? 1 : -1), cx = sx + dx / 2 - dy / dist * bend, cy = sy + dy / 2 + dx / dist * bend;
    var total = (ms || Math.max(320, Math.min(1100, 260 + dist * 0.75))) / sp(), done = 0, last = Date.now();
    return new Promise(function (ok) {
      (function frame() {
        var t = Date.now();
        if (!host.paused()) done += t - last;
        last = t;
        var k = host.skipping() ? 1 : Math.min(1, done / total), e = ease(k), u = 1 - e;
        x = u * u * sx + 2 * u * e * cx + e * e * tx;
        y = u * u * sy + 2 * u * e * cy + e * e * ty;
        place();
        if (k >= 1) { ok(); return; }
        (global.requestAnimationFrame || setTimeout)(frame, 16);
      })();
    });
  }
  function inView(t) {
    var r = t.getBoundingClientRect();
    return r.top >= 0 && r.top + Math.min(r.height, 60) <= innerHeight - 90 && r.left >= 0 && r.left < innerWidth - 20;
  }
  function settle(t) {
    return new Promise(function (ok) {
      var last = "", same = 0, end = Date.now() + 1600;
      (function f() {
        var r = t.getBoundingClientRect(), k = Math.round(r.top) + "," + Math.round(r.left);
        if (k === last) same++; else { same = 0; last = k; }
        if (same >= 4 || Date.now() > end || host.skipping() || !t.isConnected) { ok(); return; }
        (global.requestAnimationFrame || setTimeout)(f, 16);
      })();
    });
  }
  function bring(t) {
    if (!t) return Promise.resolve();
    if (!inView(t) && t.scrollIntoView) t.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    return settle(t);
  }
  function spot(t, how) {
    var r = t.getBoundingClientRect(), px, py;
    if (how === "text" || /^(INPUT|TEXTAREA)$/.test(t.tagName) && !/^(checkbox|radio|button|submit|range|color)$/.test(t.type || "")) {
      px = r.left + Math.min(r.width * 0.35, 70) + 4;
    } else if (r.width > 260) {
      px = r.left + Math.min(r.width * 0.3, 140);
    } else {
      px = r.left + r.width / 2 + (r.width > 30 ? 3 : 0);
    }
    py = r.height > 70 ? r.top + Math.min(r.height / 2, 28) : r.top + r.height / 2 + 1;
    return { x: Math.max(4, Math.min(innerWidth - 6, px)), y: Math.max(4, Math.min(innerHeight - 6, py)) };
  }
  function to(t, how) {
    if (!t) return Promise.resolve();
    if (typeof t.x === "number") return glide(t.x, t.y);
    return bring(t).then(function () { var p = spot(t, how); return glide(p.x, p.y); }).then(function () { hover(t); });
  }
  function opts(extra) {
    var o = { bubbles: true, cancelable: true, composed: true, view: global, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: 0, pointerId: 1, pointerType: "mouse", isPrimary: true };
    for (var k in extra) o[k] = extra[k];
    return o;
  }
  function fire(t, type, extra) {
    var P = /^pointer/.test(type) && global.PointerEvent ? global.PointerEvent : global.MouseEvent;
    try { t.dispatchEvent(new P(type, opts(extra))); } catch (e) { t.dispatchEvent(new MouseEvent(type, opts(extra))); }
  }
  var hovered = null;
  function hover(t) {
    if (hovered === t) return;
    if (hovered && hovered.isConnected) { fire(hovered, "pointerout"); fire(hovered, "mouseout"); }
    hovered = t;
    fire(t, "pointerover");
    fire(t, "mouseover");
    fire(t, "pointermove");
    fire(t, "mousemove");
  }
  function ripple(right) {
    var r = document.createElement("div");
    r.className = "dm-rip" + (right ? " dm-right" : "");
    r.style.left = x + "px";
    r.style.top = y + "px";
    document.body.appendChild(r);
    setTimeout(function () { r.remove(); }, 700);
  }
  function press(t, right) {
    var b = right ? 2 : 0;
    ensure().classList.add("dm-down");
    ripple(right);
    fire(t, "pointerdown", { button: b, buttons: right ? 2 : 1 });
    fire(t, "mousedown", { button: b, buttons: right ? 2 : 1 });
    if (!right && t.focus && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName)) t.focus({ preventScroll: true });
    return wait(110).then(function () {
      el.classList.remove("dm-down");
      fire(t, "pointerup", { button: b });
      fire(t, "mouseup", { button: b });
    });
  }
  function click(t, o) {
    o = o || {};
    return to(t).then(function () { return wait(o.hesitate || 160); }).then(function () {
      if (o.right) return press(t, true).then(function () { fire(t, "contextmenu", { button: 2 }); });
      return press(t).then(function () {
        if (!t.isConnected) return;
        fire(t, "click", { detail: 1 });
        if (!o.dbl) return;
        return wait(90).then(function () { return press(t); }).then(function () {
          if (!t.isConnected) return;
          fire(t, "click", { detail: 2 });
          fire(t, "dblclick", { detail: 2 });
        });
      });
    });
  }
  function setValue(t, v) {
    var proto = t.tagName === "TEXTAREA" ? global.HTMLTextAreaElement : t.tagName === "SELECT" ? global.HTMLSelectElement : global.HTMLInputElement;
    var d = proto && Object.getOwnPropertyDescriptor(proto.prototype, "value");
    if (d && d.set) d.set.call(t, v); else t.value = v;
  }
  function type(t, text, o) {
    o = o || {};
    var s = String(text == null ? "" : text);
    return click(t).then(function () {
      if (t.focus) t.focus({ preventScroll: true });
      return glide(Math.min(innerWidth - 10, x + 14), Math.min(innerHeight - 10, y + 26), 260);
    }).then(function () {
      if (!o.keep) { setValue(t, ""); t.dispatchEvent(new Event("input", { bubbles: true })); }
      var per = Math.max(14, Math.min(85, 2600 / Math.max(1, s.length))), i = 0;
      return new Promise(function (ok) {
        (function key() {
          if (i >= s.length || host.skipping()) {
            if (i < s.length) { setValue(t, (o.keep ? t.value : "") + s); t.dispatchEvent(new Event("input", { bubbles: true })); }
            ok();
            return;
          }
          if (host.paused()) { setTimeout(key, 60); return; }
          var ch = s.charAt(i++);
          t.dispatchEvent(new KeyboardEvent("keydown", { key: ch, bubbles: true }));
          setValue(t, t.value + ch);
          t.dispatchEvent(new InputEvent("input", { bubbles: true, data: ch, inputType: "insertText" }));
          t.dispatchEvent(new KeyboardEvent("keyup", { key: ch, bubbles: true }));
          var d = per * (0.65 + Math.random() * 0.7) * (ch === " " ? 1.5 : 1);
          setTimeout(key, Math.max(2, d / sp()));
        })();
      });
    }).then(function () { t.dispatchEvent(new Event("change", { bubbles: true })); return wait(220); });
  }
  function enter(t) {
    ripple();
    var f = t.form || t.closest && t.closest("form");
    if (f) { if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); }
    else t.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    return wait(200);
  }
  function tap(t, then) {
    return to(t).then(function () { return wait(160); }).then(function () { return press(t); }).then(function () { if (then) return then(); });
  }
  function choose(t, value) {
    return click(t).then(function () { return wait(380); }).then(function () {
      var v = String(value), opt = Array.prototype.slice.call(t.options || []).filter(function (o) { return o.value === v || o.textContent.trim() === v; })[0];
      setValue(t, opt ? opt.value : v);
      t.dispatchEvent(new Event("input", { bubbles: true }));
      t.dispatchEvent(new Event("change", { bubbles: true }));
      return wait(200);
    });
  }
  function tick(t, on) {
    if (t.checked === !!on) return to(t).then(function () { return wait(250); });
    return click(t).then(function () {
      if (t.checked !== !!on) { t.checked = !!on; t.dispatchEvent(new Event("change", { bubbles: true })); }
      return wait(150);
    });
  }
  function target(dest) {
    if (dest && dest.nodeType === 1) return spot(dest);
    return { x: x + (dest && dest.dx || 0), y: y + (dest && dest.dy || 0) };
  }
  function drag(t, dest) {
    return to(t).then(function () { return wait(180); }).then(function () {
      ensure().classList.add("dm-down");
      fire(t, "pointerdown", { buttons: 1 });
      fire(t, "mousedown", { buttons: 1 });
      return wait(140);
    }).then(function () {
      var end = target(dest), sx = x, sy = y, n = Math.max(12, Math.round(Math.sqrt(Math.pow(end.x - sx, 2) + Math.pow(end.y - sy, 2)) / 14)), i = 0;
      var each = Math.max(14, Math.min(40, 900 / n));
      return new Promise(function (ok) {
        (function step() {
          if (host.paused()) { setTimeout(step, 60); return; }
          i++;
          var e = ease(Math.min(1, i / n));
          x = sx + (end.x - sx) * e;
          y = sy + (end.y - sy) * e;
          place();
          fire(t, "pointermove", { buttons: 1 });
          fire(t, "mousemove", { buttons: 1 });
          if (i >= n || host.skipping()) { ok(); return; }
          setTimeout(step, Math.max(2, each / sp()));
        })();
      });
    }).then(function () { return wait(120); }).then(function () {
      el.classList.remove("dm-down");
      fire(t, "pointerup");
      fire(t, "mouseup");
      return wait(250);
    });
  }
  function scroll(t, by) {
    return to(t).then(function () {
      var box = t, steps = 6, dy = (by == null ? Math.round(t.clientHeight * 0.7) : by) / steps, i = 0;
      return new Promise(function (ok) {
        (function step() {
          if (i++ >= steps || host.skipping()) { ok(); return; }
          box.dispatchEvent(new WheelEvent("wheel", { deltaY: dy, clientX: x, clientY: y, bubbles: true }));
          box.scrollTop += dy;
          setTimeout(step, Math.max(2, 70 / sp()));
        })();
      });
    }).then(function () { return wait(300); });
  }
  function rest() {
    ensure();
    return glide(Math.min(innerWidth - 40, x + 30 + Math.random() * 40), Math.min(innerHeight - 120, y + 25 + Math.random() * 30), 500);
  }
  function shown(e) { return e.offsetParent !== null || e.getClientRects().length > 0; }
  function query(root, m) {
    if (!root) return null;
    var list = Array.prototype.slice.call(root.querySelectorAll(m.sel || "*"));
    if (m.text) list = list.filter(function (e) { return ((e.closest("tr") || e).textContent || "").toLowerCase().indexOf(String(m.text).toLowerCase()) >= 0; });
    return list.filter(shown)[m.nth || 0] || null;
  }
  function act(t, m, root) {
    if (m.dbl) return click(t, { dbl: true });
    if (m.right) return click(t, { right: true });
    if (m.pick) return choose(t, m.value);
    if (m.tick != null) return tick(t, m.tick);
    if (m.fill != null) return type(t, m.fill).then(function () { if (m.enter) return enter(t); });
    if (m.drag) {
      var dest = m.to ? query(root || document, { sel: m.to, text: m.toText, nth: m.toNth }) : null;
      return drag(t, dest || { dx: (m.by || [0, 0])[0], dy: (m.by || [0, 0])[1] });
    }
    if (m.scroll) return scroll(t, m.by);
    if (m.point) return to(t).then(function () { return wait(m.hold || 900); });
    return click(t);
  }

  global.AayatCursor = {
    init: function (o) { for (var k in o) host[k] = o[k]; ensure(); return this; },
    to: to, click: click, tap: tap, type: type, enter: enter, choose: choose, tick: tick, drag: drag, scroll: scroll, rest: rest, wait: wait,
    query: query, act: act,
    show: function () { ensure().style.opacity = "1"; },
    hide: function () { ensure().style.opacity = "0"; },
    where: function () { return { x: x, y: y }; }
  };
})(window);
