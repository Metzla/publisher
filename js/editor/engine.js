/*
 * PaperJam Publisher 2005 : the stage (page editor view).
 *
 * This file: the workspace DOM, the rulers, zoom and layout, drawing of the page SVG (incremental),
 * and the selection overlay. The mouse and keyboard work is in interact.js, the in-place text editor
 * is in textedit.js.
 *
 *   #pj-workspace
 *     .pj-stage                       PJ.stage.el
 *       .pj-ruler-corner, .pj-ruler-h, .pj-ruler-v
 *       .pj-desk                      the gray scroll area
 *         .pj-desk-inner
 *           .pj-paper                 white sheet with the drop shadow
 *           svg.pj-page-svg           ONE inline SVG, viewBox in page units, scaled by the zoom
 *           svg.pj-overlay            handles, marquee, guides (screen px, never exported)
 *           .pj-textedit              the in-place text editor
 *
 * Shared internal state for the other engine files: PJ.stage._
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util, bus = PJ.bus;

  var RULER = 18;            // ruler thickness in px
  var MIN_ZOOM = 0.1, MAX_ZOOM = 8;
  var ZOOM_STEPS = [0.1, 0.25, 0.33, 0.5, 0.66, 0.75, 1, 1.5, 2, 3, 4, 6, 8];
  var OWN_TYPES = { text: 1, shape: 1, line: 1, clipart: 1, image: 1 };
  var MARGIN = 48;           // margin guides: half an inch from the page edge

  var st = {
    built: false,
    root: null, desk: null, inner: null, paper: null, svg: null, bg: null, objLayer: null, overlay: null,
    rulerH: null, rulerV: null, canvasH: null, canvasV: null, markH: null, markV: null,
    zoom: 1, zoomMode: 'page', pageLeft: 0, pageTop: 0, innerW: 0, innerH: 0, pageW: 0, pageH: 0,
    groups: {},              // id -> { g, key }
    tool: 'select',
    editing: null,           // id of the object in text edit mode
    rulers: true, boundaries: true,
    frame: null,             // overlay frame override during a group rotation
    guides: [],              // [{ x }] or [{ y }] in page units
    marquee: null,           // { x, y, w, h } in page units
    preview: null,           // insert tool preview: { kind:'box'|'line', ... } in page units
    fn: {}
  };

  /* ------------------------------------------------------------------ geometry */
  function viewSize() { return { w: st.desk ? st.desk.clientWidth : 0, h: st.desk ? st.desk.clientHeight : 0 }; }
  function clampZoom(z) { return U.clamp(z, MIN_ZOOM, MAX_ZOOM); }

  function fitZoom(mode) {
    var v = viewSize(), page = PJ.doc.page();
    if (v.w < 60 || v.h < 60) return st.zoom || 1;
    var zw = (v.w - 48) / page.w, zh = (v.h - 48) / page.h;
    var z = mode === 'width' ? zw : Math.min(zw, zh);
    return clampZoom(Math.floor(z * 100) / 100);
  }

  function clientToPage(p) {
    var r = st.svg.getBoundingClientRect();
    return { x: (p.x - r.left) / st.zoom, y: (p.y - r.top) / st.zoom };
  }
  function pageToClient(p) {
    var r = st.svg.getBoundingClientRect();
    return { x: r.left + p.x * st.zoom, y: r.top + p.y * st.zoom };
  }
  /** Page units to overlay px. */
  function toOv(p) { return { x: st.pageLeft + p.x * st.zoom, y: st.pageTop + p.y * st.zoom }; }

  function frameOf(o) { return { cx: o.x + o.w / 2, cy: o.y + o.h / 2, w: o.w, h: o.h, rot: o.rot || 0 }; }
  function groupBounds(objs) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    objs.forEach(function (o) {
      var b = U.bounds(o);
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h);
    });
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function groupFrame(objs) {
    var b = groupBounds(objs);
    return { cx: b.x + b.w / 2, cy: b.y + b.h / 2, w: b.w, h: b.h, rot: 0 };
  }
  /** A point of the frame in overlay px. hx, hy in -1..1. `out` moves the point up (in the frame) by that many screen px. */
  function framePoint(f, hx, hy, out) {
    var z = st.zoom;
    var p = U.rotatePoint(hx * f.w / 2 * z, hy * f.h / 2 * z - (out || 0), 0, 0, f.rot);
    var c = toOv({ x: f.cx, y: f.cy });
    return { x: c.x + p.x, y: c.y + p.y };
  }
  /** A local point of an object in page units (with flip and rotation). */
  function localToPage(o, lx, ly) {
    if (o.flipH) lx = o.w - lx;
    if (o.flipV) ly = o.h - ly;
    return U.rotatePoint(o.x + lx, o.y + ly, o.x + o.w / 2, o.y + o.h / 2, o.rot || 0);
  }

  /* ------------------------------------------------------------------ DOM */
  function build() {
    var host = document.getElementById('pj-workspace');
    if (!host || st.built) return;
    st.canvasH = U.el('canvas');
    st.canvasV = U.el('canvas');
    st.markH = U.el('div', { class: 'pj-ruler-mark' });
    st.markV = U.el('div', { class: 'pj-ruler-mark' });
    st.rulerH = U.el('div', { class: 'pj-ruler pj-ruler-h' }, [st.canvasH, st.markH]);
    st.rulerV = U.el('div', { class: 'pj-ruler pj-ruler-v' }, [st.canvasV, st.markV]);
    st.paper = U.el('div', { class: 'pj-paper' });
    st.bg = U.svg('g', { class: 'pj-bg-layer' });
    st.objLayer = U.svg('g', { class: 'pj-objects' });
    st.svg = U.svg('svg', { class: 'pj-page-svg' }, [st.bg, st.objLayer]);
    st.overlay = U.svg('svg', { class: 'pj-overlay' });
    st.inner = U.el('div', { class: 'pj-desk-inner' }, [st.paper, st.svg, st.overlay]);
    st.desk = U.el('div', { class: 'pj-desk' }, [st.inner]);
    st.root = U.el('div', { class: 'pj-stage' }, [U.el('div', { class: 'pj-ruler-corner' }), st.rulerH, st.rulerV, st.desk]);
    host.appendChild(st.root);
    PJ.stage.el = st.root;
    st.built = true;

    st.desk.addEventListener('scroll', function () {
      // (when the view gets wider, the browser first cuts the scroll position: that is not a scroll of the user)
      if (st.desk.clientWidth === lastW) lastLeft = st.desk.scrollLeft;
      drawRulers(); bus.emit('stage:scroll');
    });
    if (window.ResizeObserver) new ResizeObserver(onResize).observe(st.desk);
    else window.addEventListener('resize', onResize);

    st.zoom = fitZoom('page');
    refresh();
    center();
    bus.emit('stage:built');
  }

  var lastView = '', lastW = 0, lastLeft = 0;     // the view size and the horizontal scroll position before a resize
  function onResize() {
    var v = viewSize(), key = v.w + 'x' + v.h;
    if (key === lastView) return;
    var first = lastView === '' || lastView === '0x0';
    var oldW = lastW;
    lastView = key; lastW = v.w;
    if (st.zoomMode) {
      var z = fitZoom(st.zoomMode);
      if (z !== st.zoom) { st.zoom = z; bus.emit('zoom:changed', { zoom: z }); }
      layout(); center();
    } else {
      // a fixed zoom: the page point in the middle of the view stays in the middle (the task pane
      // opens or closes, the window gets wider), thus the page does not jump to one side
      var midX = first ? null : (lastLeft + oldW / 2 - st.pageLeft) / st.zoom;
      layout();
      if (first) center();
      else st.desk.scrollLeft = Math.round(st.pageLeft + midX * st.zoom - v.w / 2);
    }
    lastLeft = st.desk.scrollLeft;
    drawRulers(); drawOverlay();
    bus.emit('stage:layout');
  }

  /** Sizes and positions of the paper, the page SVG, and the overlay for the current zoom. */
  function layout() {
    if (!st.built) return;
    var page = PJ.doc.page(), z = st.zoom, v = viewSize();
    var pw = page.w * z, ph = page.h * z;
    var margin = Math.max(24, Math.round(160 * z));
    st.innerW = Math.max(v.w, Math.ceil(pw + 2 * margin));
    st.innerH = Math.max(v.h, Math.ceil(ph + 2 * margin));
    st.pageLeft = Math.round((st.innerW - pw) / 2);
    st.pageTop = Math.round((st.innerH - ph) / 2);
    st.pageW = page.w; st.pageH = page.h;
    st.inner.style.width = st.innerW + 'px';
    st.inner.style.height = st.innerH + 'px';
    var s = st.paper.style;
    s.left = st.pageLeft + 'px'; s.top = st.pageTop + 'px'; s.width = pw + 'px'; s.height = ph + 'px';
    st.svg.setAttribute('width', pw);
    st.svg.setAttribute('height', ph);
    st.svg.setAttribute('viewBox', '0 0 ' + page.w + ' ' + page.h);
    st.svg.style.left = st.pageLeft + 'px';
    st.svg.style.top = st.pageTop + 'px';
    st.overlay.setAttribute('width', st.innerW);
    st.overlay.setAttribute('height', st.innerH);
  }

  /** Scroll so that the page is in the middle of the view. */
  function center() {
    var v = viewSize(), page = PJ.doc.page();
    st.desk.scrollLeft = Math.round((st.innerW - v.w) / 2);
    if (page.h * st.zoom + 48 > v.h) st.desk.scrollTop = Math.max(0, st.pageTop - 24);
    else st.desk.scrollTop = Math.round((st.innerH - v.h) / 2);
    lastLeft = st.desk.scrollLeft;
  }

  function setZoom(val, anchor) {
    if (!st.built) return;
    var mode = null, z;
    if (val === 'page' || val === 'width') { mode = val; z = fitZoom(val); }
    else { z = parseFloat(val); if (!(z > 0)) return; z = clampZoom(Math.round(z * 100) / 100); }
    var r = st.desk.getBoundingClientRect(), v = viewSize();
    var a = anchor || { x: r.left + v.w / 2, y: r.top + v.h / 2 };
    var before = clientToPage(a);
    st.zoom = z; st.zoomMode = mode;
    layout();
    if (mode) center();
    else if (!anchor && PJ.sel.count()) {
      // a zoom level from the toolbar, the menu, or the keyboard: the selected objects stay in the middle of the view
      var sb = groupBounds(PJ.sel.objects());
      st.desk.scrollLeft = Math.round(st.pageLeft + (sb.x + sb.w / 2) * z - v.w / 2);
      st.desk.scrollTop = Math.round(st.pageTop + (sb.y + sb.h / 2) * z - v.h / 2);
    } else {
      var after = pageToClient(before);
      st.desk.scrollLeft += after.x - a.x;
      st.desk.scrollTop += after.y - a.y;
    }
    lastLeft = st.desk.scrollLeft;
    drawRulers(); drawOverlay();
    bus.emit('zoom:changed', { zoom: z });
  }

  function zoomStep(dir) {
    var z = st.zoom, i;
    if (dir > 0) { for (i = 0; i < ZOOM_STEPS.length; i++) if (ZOOM_STEPS[i] > z + 0.001) return ZOOM_STEPS[i]; return MAX_ZOOM; }
    for (i = ZOOM_STEPS.length - 1; i >= 0; i--) if (ZOOM_STEPS[i] < z - 0.001) return ZOOM_STEPS[i];
    return MIN_ZOOM;
  }

  /* ------------------------------------------------------------------ rulers */
  function drawRulers() {
    if (!st.built || !st.rulers) return;
    var v = viewSize();
    drawRuler(st.canvasH, v.w, RULER, true);
    drawRuler(st.canvasV, RULER, v.h, false);
  }

  function drawRuler(cv, w, h, horiz) {
    if (w <= 0 || h <= 0) return;
    var dpr = window.devicePixelRatio || 1;
    var bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
    var c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
    var z = st.zoom, inch = PJ.DPI * z;
    var origin = horiz ? st.pageLeft - st.desk.scrollLeft : st.pageTop - st.desk.scrollTop;
    var len = horiz ? w : h, thick = horiz ? h : w;
    var div = 8;
    while (div > 1 && inch / div < 5) div /= 2;
    var every = 1;
    while (inch * every < 24) every *= 2;
    var step = inch / div;
    c.fillStyle = '#000000';
    c.font = '9px Tahoma, Verdana, Arial, sans-serif';
    c.textBaseline = 'alphabetic';
    var i0 = Math.ceil((-origin - 1) / step), i1 = Math.floor((len - origin + 1) / step);
    for (var i = i0; i <= i1; i++) {
      var pos = Math.round(origin + i * step);
      var k = ((i % div) + div) % div;
      var tl;
      if (k === 0) tl = (Math.round(i / div) % every === 0) ? thick - 4 : 7;
      else if (k * 2 === div) tl = 7;
      else if (k * 4 % div === 0) tl = 5;
      else tl = 3;
      if (horiz) c.fillRect(pos, thick - tl, 1, tl); else c.fillRect(thick - tl, pos, tl, 1);
      if (k === 0) {
        var num = Math.abs(Math.round(i / div));
        if (num % every === 0) {
          var label = String(num);
          if (horiz) c.fillText(label, pos + 3, 9);
          else c.fillText(label, 2, pos + 10);
        }
      }
    }
  }

  function setRulerMark(clientX, clientY) {
    if (!st.built || !st.rulers) return;
    var r = st.desk.getBoundingClientRect();
    var x = clientX - r.left, y = clientY - r.top;
    var inside = x >= 0 && y >= 0 && x <= st.desk.clientWidth && y <= st.desk.clientHeight;
    st.markH.style.display = st.markV.style.display = inside ? 'block' : 'none';
    if (inside) {
      st.markH.style.transform = 'translateX(' + Math.round(x) + 'px)';
      st.markV.style.transform = 'translateY(' + Math.round(y) + 'px)';
    }
  }

  /* ------------------------------------------------------------------ page drawing */
  /**
   * Strings that change when the drawing of an object must change (the position is not part of them).
   * key: all of the drawing. base: the drawing without the keys that the type can patch in place
   * (def.patchKeys with def.patch, for example the size of a picture).
   */
  function keysOf(o, def) {
    var parts = [], patchParts = [];
    var rotFree = OWN_TYPES[o.type] && !o.shadow;
    var patchKeys = def && def.patch && def.patchKeys ? def.patchKeys : null;
    for (var k in o) {
      if (k === 'x' || k === 'y' || k === 'id') continue;
      if (k === 'rot' && rotFree) continue;
      var v = o[k], part;
      if (typeof v === 'string') part = k + '=' + (v.length > 2000 && v.slice(0, 5) === 'data:' ? v.length + '~' + v.slice(0, 48) + v.slice(-48) : v);
      else if (v && typeof v === 'object') part = k + '=' + JSON.stringify(v);
      else part = k + '=' + v;
      if (patchKeys && patchKeys.indexOf(k) >= 0) patchParts.push(part); else parts.push(part);
    }
    if (st.editing === o.id) parts.push('#edit');
    var base = parts.join('\u0001');
    return { key: base + '\u0002' + patchParts.join('\u0001'), base: base };
  }

  /** Does the object get a dotted boundary line (text boxes and empty frames)? */
  function wantsBoundary(o) {
    if (o.type === 'text') return !(o.stroke && o.stroke.width) && !(o.borderArt && o.borderArt.id);
    if (o.type === 'shape') return PJ.paint.isNone(o.fill) && !(o.stroke && o.stroke.width) && !(o.borderArt && o.borderArt.id);
    return false;
  }

  /** Draw one object for the stage: the art of the type, plus a hit area and a boundary line. */
  function renderObj(o, def) {
    var g = PJ.types.render(o, { forExport: false, editing: st.editing === o.id, stage: true });
    var rec = { g: g, inner: g.firstChild, hit: null, bound: null };
    if (!def || def.hit !== 'paint') {
      rec.hit = U.svg('rect', { class: 'pj-hit', x: 0, y: 0, width: Math.max(o.w, 1), height: Math.max(o.h, 1), fill: 'none', 'pointer-events': 'all' });
      g.insertBefore(rec.hit, g.firstChild);
    }
    if (st.boundaries && wantsBoundary(o)) {
      rec.bound = U.svg('rect', { class: 'pj-boundary', x: 0, y: 0, width: o.w, height: o.h, fill: 'none', 'pointer-events': 'none' });
      g.appendChild(rec.bound);
    }
    return rec;
  }

  function updateOne(o) {
    var rec = st.groups[o.id], def = PJ.types.get(o.type), keys = keysOf(o, def);
    if (rec && rec.key === keys.key) {
      rec.g.setAttribute('transform', PJ.types.transform(o));
      return rec;
    }
    if (rec && rec.base === keys.base && rec.inner && def && def.patch) {
      // only the size changed: the type changes its elements in place (a big picture is not loaded again)
      var done = false;
      try { done = def.patch(rec.inner, o) === true; } catch (e) { done = false; }
      if (done) {
        if (rec.hit) { rec.hit.setAttribute('width', Math.max(o.w, 1)); rec.hit.setAttribute('height', Math.max(o.h, 1)); }
        if (rec.bound) { rec.bound.setAttribute('width', o.w); rec.bound.setAttribute('height', o.h); }
        rec.g.setAttribute('transform', PJ.types.transform(o));
        rec.key = keys.key;
        return rec;
      }
    }
    var next = renderObj(o, def);
    next.key = keys.key; next.base = keys.base;
    if (rec && rec.g.parentNode) rec.g.parentNode.replaceChild(next.g, rec.g);
    else st.objLayer.appendChild(next.g);
    return (st.groups[o.id] = next);
  }

  function updateIds(ids) {
    ids.forEach(function (id) {
      var o = PJ.doc.byId(id);
      if (o) updateOne(o);
      else if (st.groups[id]) { var g = st.groups[id].g; if (g.parentNode) g.parentNode.removeChild(g); delete st.groups[id]; }
    });
  }

  /** Make the object layer match the document: new and changed objects are drawn, the z-order is fixed. */
  function sync() {
    if (!st.built) return;
    var objs = PJ.doc.objects(), seen = {}, prev = null;
    objs.forEach(function (o) {
      seen[o.id] = true;
      var g = updateOne(o).g;
      var want = prev ? prev.nextSibling : st.objLayer.firstChild;
      if (g !== want) st.objLayer.insertBefore(g, want);
      prev = g;
    });
    Object.keys(st.groups).forEach(function (id) {
      if (seen[id]) return;
      var g = st.groups[id].g;
      if (g.parentNode) g.parentNode.removeChild(g);
      delete st.groups[id];
    });
  }

  function drawBackground() {
    while (st.bg.firstChild) st.bg.removeChild(st.bg.firstChild);
    var page = PJ.doc.page();
    st.bg.appendChild(PJ.render.background(page, { forExport: false, stage: true }));
    var m = marginOf(page);
    if (st.boundaries && m) {
      // the blue margin guides of the classic program (screen only, never exported)
      st.bg.appendChild(U.svg('rect', { class: 'pj-margin-guide', x: m, y: m, width: page.w - 2 * m, height: page.h - 2 * m, fill: 'none', 'pointer-events': 'none' }));
    }
  }

  /** The distance of the margin guides from the page edge (0 = no guides on a very small page). */
  function marginOf(page) { return Math.min(page.w, page.h) >= 4 * MARGIN ? MARGIN : 0; }

  function refresh() {
    if (!st.built) return;
    Object.keys(st.groups).forEach(function (id) { var g = st.groups[id].g; if (g.parentNode) g.parentNode.removeChild(g); });
    st.groups = {};
    drawBackground();
    layout();
    sync();
    drawOverlay();
    drawRulers();
  }

  /* ------------------------------------------------------------------ selection overlay */
  var CURSORS = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'];
  var ROTATE_CURSOR = 'url("data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20">' +
    '<path d="M15.5 10a5.5 5.5 0 1 1-2.2-4.4" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>' +
    '<path d="M11.2 1.8l5.2 3.4-5.6 2.6z" fill="#fff" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M15.5 10a5.5 5.5 0 1 1-2.2-4.4" fill="none" stroke="#000" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M11.2 1.8l5.2 3.4-5.6 2.6z" fill="#000"/></svg>') + '") 10 10, crosshair';

  function handleCursor(hx, hy, rot) {
    var a = U.rad2deg(Math.atan2(hy, hx)) + (rot || 0);
    var i = ((Math.round(a / 45) % 4) + 4) % 4;
    return CURSORS[i];
  }

  function px(v) { return Math.round(v * 2) / 2; }

  function addHandle(parent, p, name, cursor, cls) {
    var a = { cx: px(p.x), cy: px(p.y), 'data-handle': name, style: 'cursor:' + cursor };
    parent.appendChild(U.svg('circle', U.assign({ r: 8, class: 'pj-handle-hit' }, a)));
    parent.appendChild(U.svg('circle', U.assign({ r: 4, class: 'pj-handle' + (cls ? ' ' + cls : '') }, a)));
  }

  function framePoly(f, cls) {
    var pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (h) { var p = framePoint(f, h[0], h[1]); return px(p.x) + ',' + px(p.y); });
    return U.svg('polygon', { points: pts.join(' '), class: cls });
  }

  var HANDLE_BOX = 28;       // the handles of a very small object stand on a box of at least this size (screen px)

  /**
   * The place of a handle in overlay px. For a very small frame the handles move out, away from the
   * object: the object itself stays free, thus the user can still pick it and move it.
   */
  function handlePoint(f, hx, hy, out) {
    var z = st.zoom;
    var ex = Math.max(0, (HANDLE_BOX - f.w * z) / 2), ey = Math.max(0, (HANDLE_BOX - f.h * z) / 2);
    var p = U.rotatePoint(hx * (f.w / 2 * z + ex), hy * (f.h / 2 * z + ey) - (out || 0), 0, 0, f.rot);
    var c = toOv({ x: f.cx, y: f.cy });
    return { x: c.x + p.x, y: c.y + p.y };
  }

  function drawFrame(ov, f, opts) {
    opts = opts || {};
    var z = st.zoom, sw = f.w * z, sh = f.h * z;
    ov.appendChild(framePoly(f, opts.frameClass || 'pj-sel-frame'));
    if (opts.noHandles) return;
    if (!opts.noRotate) {
      var top = framePoint(f, 0, -1), knob = handlePoint(f, 0, -1, 24);
      ov.appendChild(U.svg('line', { x1: px(top.x), y1: px(top.y), x2: px(knob.x), y2: px(knob.y), class: 'pj-rot-line' }));
      addHandle(ov, knob, 'rot', ROTATE_CURSOR, 'pj-handle-rot');
    }
    var list = [[-1, -1, 'nw'], [1, -1, 'ne'], [1, 1, 'se'], [-1, 1, 'sw']];
    if (sw >= 22) list.push([0, -1, 'n'], [0, 1, 's']);
    if (sh >= 22) list.push([-1, 0, 'w'], [1, 0, 'e']);
    list.forEach(function (h) {
      addHandle(ov, handlePoint(f, h[0], h[1]), h[2], handleCursor(h[0], h[1], f.rot));
    });
  }

  function drawOverlay() {
    if (!st.built) return;
    var ov = st.overlay;
    while (ov.firstChild) ov.removeChild(ov.firstChild);
    var z = st.zoom, page = PJ.doc.page();

    st.guides.forEach(function (gd) {
      var a, b;
      if (gd.x !== undefined) { a = toOv({ x: gd.x, y: -20 / z }); b = toOv({ x: gd.x, y: page.h + 20 / z }); }
      else { a = toOv({ x: -20 / z, y: gd.y }); b = toOv({ x: page.w + 20 / z, y: gd.y }); }
      ov.appendChild(U.svg('line', { x1: px(a.x), y1: px(a.y), x2: px(b.x), y2: px(b.y), class: 'pj-guide' }));
    });

    var sel = PJ.sel.objects();
    if (sel.length === 1) {
      var o = sel[0], def = PJ.types.get(o.type);
      if (def && def.isLine) {
        var p1 = toOv(localToPage(o, 0, 0)), p2 = toOv(localToPage(o, o.w, o.h));
        addHandle(ov, p1, 'p1', 'crosshair');
        addHandle(ov, p2, 'p2', 'crosshair');
      } else {
        drawFrame(ov, frameOf(o), { frameClass: st.editing === o.id ? 'pj-sel-frame pj-edit-frame' : 'pj-sel-frame' });
      }
    } else if (sel.length > 1) {
      sel.forEach(function (o2) { ov.appendChild(framePoly(frameOf(o2), 'pj-sel-item')); });
      if (st.frame) drawFrame(ov, st.frame, { frameClass: 'pj-sel-frame pj-sel-group', noHandles: true });
      else drawFrame(ov, groupFrame(sel), { frameClass: 'pj-sel-frame pj-sel-group' });
    }

    if (st.marquee) {
      var m = st.marquee, mp = toOv(m);
      ov.appendChild(U.svg('rect', { x: px(mp.x), y: px(mp.y), width: Math.max(0, m.w * z), height: Math.max(0, m.h * z), class: 'pj-marquee' }));
    }
    if (st.preview) {
      var pv = st.preview;
      if (pv.kind === 'line') {
        var q1 = toOv({ x: pv.x1, y: pv.y1 }), q2 = toOv({ x: pv.x2, y: pv.y2 });
        ov.appendChild(U.svg('line', { x1: q1.x, y1: q1.y, x2: q2.x, y2: q2.y, class: 'pj-preview' }));
      } else {
        var q = toOv(pv);
        var d = pv.shape && PJ.shapes ? PJ.shapes.path(pv.shape, pv.w * z, pv.h * z) : 'M0 0H' + pv.w * z + 'V' + pv.h * z + 'H0Z';
        ov.appendChild(U.svg('path', { d: d, transform: 'translate(' + px(q.x) + ' ' + px(q.y) + ')', class: 'pj-preview' }));
      }
    }
  }

  /* ------------------------------------------------------------------ tool and view options */
  function setTool(t) {
    if (t && typeof t === 'object' && t.insert) {
      if (st.editing && PJ.stage.stopTextEdit) PJ.stage.stopTextEdit();
      st.tool = { insert: U.clone(t.insert) };
    } else {
      st.tool = 'select';
    }
    if (st.root) st.root.classList.toggle('pj-tool-insert', st.tool !== 'select');
    bus.emit('tool:changed', { tool: st.tool });
  }

  function setRulers(on) {
    st.rulers = !!on;
    if (!st.built) return;
    st.root.classList.toggle('pj-no-rulers', !st.rulers);
    onResize();      // the desk has a new size. The scroll position stays (no jump back to the top of the page).
    bus.emit('view:changed', { rulers: st.rulers, boundaries: st.boundaries });
  }
  function setBoundaries(on) {
    st.boundaries = !!on;
    refresh();
    bus.emit('view:changed', { rulers: st.rulers, boundaries: st.boundaries });
  }

  /* ------------------------------------------------------------------ public API */
  PJ.stage = {
    el: null,
    _: st,
    zoom: function () { return st.zoom; },
    zoomMode: function () { return st.zoomMode; },
    setZoom: setZoom,
    clientToPage: clientToPage,
    pageToClient: pageToClient,
    setTool: setTool,
    tool: function () { return st.tool; },
    refresh: refresh,
    rulers: function () { return st.rulers; },
    boundaries: function () { return st.boundaries; },
    setRulers: setRulers,
    setBoundaries: setBoundaries,
    // the text editor (textedit.js) replaces these
    startTextEdit: function () { return false; },
    stopTextEdit: function () {},
    isEditingText: function () { return !!st.editing; }
  };

  U.assign(st.fn, {
    layout: layout, center: center, sync: sync, updateIds: updateIds, drawOverlay: drawOverlay, drawRulers: drawRulers,
    setRulerMark: setRulerMark, toOv: toOv, frameOf: frameOf, groupBounds: groupBounds, groupFrame: groupFrame,
    localToPage: localToPage, zoomStep: zoomStep, fitZoom: fitZoom, viewSize: viewSize, marginOf: marginOf
  });

  /* ------------------------------------------------------------------ events */
  bus.on('app:init', build);

  bus.on('doc:changed', function (e) {
    if (!st.built) return;
    if (e.kind === 'page' || e.kind === 'load') {
      var page = PJ.doc.page();
      drawBackground();
      if (page.w !== st.pageW || page.h !== st.pageH) {
        if (st.zoomMode) {
          var z = fitZoom(st.zoomMode);
          if (z !== st.zoom) { st.zoom = z; bus.emit('zoom:changed', { zoom: z }); }
        }
        layout(); center(); drawRulers();
      }
      sync();
    } else if (e.kind === 'update' && e.transient) {
      updateIds(e.ids);
    } else {
      sync();
    }
    drawOverlay();
  });

  bus.on('sel:changed', drawOverlay);

  function fontsReady() {
    if (PJ.textbox) PJ.textbox.clearCache();
    refresh();
  }
  if (PJ.fonts && PJ.fonts.ready) PJ.fonts.ready.then(fontsReady);
  bus.on('app:ready', function () {
    fontsReady();
    if (st.built && st.zoomMode) { lastView = ''; onResize(); }
  });
})();
