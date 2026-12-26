/*
 * PaperJam Publisher 2005 : core namespace, event bus, utilities.
 * Classic script. Every module starts with `window.PJ = window.PJ || {};`
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});

  PJ.APP_NAME = 'PaperJam Publisher 2005';
  PJ.VERSION = '1.0';
  PJ.DPI = 96; // page units are CSS pixels at 96 per inch

  /* ---------- event bus ---------- */
  var handlers = {};
  PJ.bus = {
    on: function (evt, fn) {
      (handlers[evt] = handlers[evt] || []).push(fn);
      return function off() { PJ.bus.off(evt, fn); };
    },
    off: function (evt, fn) {
      var a = handlers[evt];
      if (!a) return;
      var i = a.indexOf(fn);
      if (i >= 0) a.splice(i, 1);
    },
    emit: function (evt, data) {
      var a = (handlers[evt] || []).slice();
      for (var i = 0; i < a.length; i++) {
        try { a[i](data); } catch (e) { console.error('[PJ.bus] handler for "' + evt + '" failed', e); }
      }
    }
  };

  /* ---------- utilities ---------- */
  var SVGNS = 'http://www.w3.org/2000/svg';
  var uidCounter = 0;
  var U = (PJ.util = {
    SVGNS: SVGNS,

    /** Unique id, safe for use as an SVG element id. */
    uid: function (prefix) {
      uidCounter++;
      return (prefix || 'o') + '-' + Date.now().toString(36) + '-' + uidCounter.toString(36);
    },

    clamp: function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; },
    round: function (v, places) { var m = Math.pow(10, places || 0); return Math.round(v * m) / m; },
    deg2rad: function (d) { return d * Math.PI / 180; },
    rad2deg: function (r) { return r * 180 / Math.PI; },
    inch: function (px) { return px / PJ.DPI; },
    px: function (inches) { return inches * PJ.DPI; },

    /** Deep clone of plain JSON-like data. Strings are shared, thus big data URLs stay cheap. */
    clone: function clone(v) {
      if (v === null || typeof v !== 'object') return v;
      if (Array.isArray(v)) { var a = new Array(v.length); for (var i = 0; i < v.length; i++) a[i] = clone(v[i]); return a; }
      var o = {};
      for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = clone(v[k]);
      return o;
    },

    /** Shallow merge of `patch` into `target`. A patch value of `undefined` deletes the key. */
    assign: function (target, patch) {
      for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) {
        if (patch[k] === undefined) delete target[k]; else target[k] = patch[k];
      }
      return target;
    },

    equal: function (a, b) { return a === b || JSON.stringify(a) === JSON.stringify(b); },

    /** Create an SVG element: svg('rect', {x:1, fill:'red'}, [children]) */
    svg: function (tag, attrs, children) {
      var el = document.createElementNS(SVGNS, tag);
      if (attrs) for (var k in attrs) if (attrs[k] !== null && attrs[k] !== undefined) el.setAttribute(k, attrs[k]);
      if (children) for (var i = 0; i < children.length; i++) if (children[i]) el.appendChild(children[i]);
      return el;
    },

    /** Create an HTML element: el('div', {class:'x', onclick:fn, text:'hi'}, [children or strings]) */
    el: function (tag, attrs, children) {
      var e = document.createElement(tag);
      if (attrs) for (var k in attrs) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === 'text') e.textContent = v;
        else if (k === 'html') e.innerHTML = v;
        else if (k === 'style' && typeof v === 'object') U.assign(e.style, v);
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : v);
      }
      if (children) {
        if (!Array.isArray(children)) children = [children];
        for (var i = 0; i < children.length; i++) {
          var c = children[i];
          if (c === null || c === undefined || c === false) continue;
          e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
        }
      }
      return e;
    },

    escapeXML: function (s) {
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    },

    /** Rotate point (x,y) around (cx,cy) by `deg` degrees (clockwise in screen coordinates). */
    rotatePoint: function (x, y, cx, cy, deg) {
      var r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
      var dx = x - cx, dy = y - cy;
      return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
    },

    /** Axis-aligned bounding box of an object {x,y,w,h,rot}. */
    bounds: function (o) {
      if (!o.rot) return { x: o.x, y: o.y, w: o.w, h: o.h };
      var cx = o.x + o.w / 2, cy = o.y + o.h / 2;
      var pts = [[o.x, o.y], [o.x + o.w, o.y], [o.x + o.w, o.y + o.h], [o.x, o.y + o.h]].map(function (p) {
        return U.rotatePoint(p[0], p[1], cx, cy, o.rot);
      });
      var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
      var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
      return { x: x0, y: y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0 };
    },

    debounce: function (fn, ms) {
      var t;
      return function () { var a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms); };
    },

    /** '2.5"' style text for the status bar. */
    fmtInches: function (px) { return (px / PJ.DPI).toFixed(3) + '"'; }
  });

  /* ---------- clip art library (data files push into window.PJ_CLIPART) ---------- */
  PJ.clipart = {
    all: function () { return window.PJ_CLIPART || []; },
    get: function (id) {
      var a = PJ.clipart.all();
      for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
      return null;
    },
    categories: function () {
      var seen = [], a = PJ.clipart.all();
      for (var i = 0; i < a.length; i++) if (seen.indexOf(a[i].category) < 0) seen.push(a[i].category);
      return seen;
    },
    /** Search by words in name, keywords, and category. An empty query returns all (optionally one category). */
    search: function (query, category) {
      var words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
      return PJ.clipart.all().filter(function (it) {
        if (category && it.category !== category) return false;
        if (!words.length) return true;
        // A search word matches the start or the end of a word ("ball" finds "football"),
        // but not the middle ("star" does not find "mustard").
        var tokens = (it.name + ' ' + it.category + ' ' + (it.keywords || []).join(' ')).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
        return words.every(function (w) {
          return tokens.some(function (t) { return t.indexOf(w) === 0 || (t.length > w.length && t.lastIndexOf(w) === t.length - w.length); });
        });
      });
    }
  };
})();
