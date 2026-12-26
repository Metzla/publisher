/*
 * PaperJam Publisher 2005 : mouse and keyboard work on the stage, and the engine commands.
 *
 * Select, marquee, move (with smart guides), resize (also rotated objects and groups), rotate, line end points,
 * the insert tool, drag and drop of pictures and clip art, the context menu, and the zoom wheel.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util, bus = PJ.bus, D = PJ.doc, S = PJ.sel;
  var st = PJ.stage._, fn = st.fn;

  var SNAP_PX = 6;          // smart guide distance in screen px
  var DRAG_PX = 3;          // mouse travel before a click becomes a drag
  var MIN_SIZE = 4;
  var drag = null;
  var lastPointer = null;   // last known client position of the mouse over the desk

  function typeDef(o) { return PJ.types.get(o.type) || {}; }
  function canEditText(o) { return !!(o && typeDef(o).editable); }
  function norm360(a) { a = a % 360; return a < 0 ? a + 360 : a; }
  function modalOpen() { return document.body.classList.contains('pj-modal-open'); }

  /** The object group under a DOM node of the page SVG, or null. */
  function objectIdFrom(node) {
    while (node && node !== st.svg && node !== document) {
      if (node.parentNode === st.objLayer) return node.getAttribute('data-id');
      node = node.parentNode;
    }
    return null;
  }
  function objectIdAt(clientX, clientY) {
    var el = document.elementFromPoint(clientX, clientY);
    return el ? objectIdFrom(el) : null;
  }
  function handleFrom(node) {
    return node && node.getAttribute && node.getAttribute('data-handle') && st.overlay.contains(node) ? node.getAttribute('data-handle') : null;
  }
  function snapshot(objs) {
    var m = {};
    objs.forEach(function (o) { m[o.id] = { x: o.x, y: o.y, w: o.w, h: o.h, rot: o.rot || 0, flipH: !!o.flipH, flipV: !!o.flipV }; });
    return m;
  }
  function setCursor(c) { st.desk.style.cursor = c || ''; st.overlay.style.cursor = c || ''; }
  /** Is the event inside the in-place text editor (and inside the frame of the edited object)? */
  function inEditor(e) {
    if (!st.editorEl || !st.editorEl.contains(e.target)) return false;
    return fn.editorOwns ? fn.editorOwns(e) : true;
  }

  /* =================================================================== pointer down */
  function onDown(e) {
    if (e.button !== 0 || drag) return;
    var r = st.desk.getBoundingClientRect();
    if (e.clientX - r.left > st.desk.clientWidth || e.clientY - r.top > st.desk.clientHeight) return;   // on a scroll bar
    var editor = st.editorEl;
    if (inEditor(e)) return;      // the text editor handles its own clicks
    var handle = handleFrom(e.target);
    var target = e.target;
    if (st.editing && !(handle && st.tool === 'select')) {
      PJ.stage.stopTextEdit();
      // the click was on the edge of the editor that hangs out of the object: find what is under it
      if (editor && editor.contains(target)) target = document.elementFromPoint(e.clientX, e.clientY);
    }

    var active = document.activeElement;
    if (active && active !== document.body && !(editor && editor.contains(active)) && active.blur) active.blur();
    e.preventDefault();

    var pt = PJ.stage.clientToPage({ x: e.clientX, y: e.clientY });
    var start = { x: pt.x, y: pt.y, cx: e.clientX, cy: e.clientY };
    var multi = e.shiftKey || e.ctrlKey || e.metaKey;

    if (st.tool !== 'select') {
      drag = { kind: 'insert', start: start, insert: st.tool.insert, moved: false };
    } else if (handle) {
      var sel = S.objects();
      if (!sel.length) return;
      if (handle === 'p1' || handle === 'p2') {
        var ln = sel[0];
        drag = { kind: 'endpoint', start: start, id: ln.id, which: handle,
          p1: fn.localToPage(ln, 0, 0), p2: fn.localToPage(ln, ln.w, ln.h) };
      } else if (handle === 'rot') {
        var f = sel.length === 1 ? fn.frameOf(sel[0]) : fn.groupFrame(sel);
        drag = { kind: 'rotate', start: start, frame: f, objs: snapshot(sel), ids: sel.map(function (o) { return o.id; }),
          a0: Math.atan2(pt.y - f.cy, pt.x - f.cx) };
        setCursor('grabbing');
      } else {
        var hx = handle.indexOf('w') >= 0 ? -1 : handle.indexOf('e') >= 0 ? 1 : 0;
        var hy = handle.indexOf('n') >= 0 ? -1 : handle.indexOf('s') >= 0 ? 1 : 0;
        // the mouse is seldom exactly on the corner (and the handles of a small object stand away from it):
        // keep that distance during the drag, thus the object does not jump on the first move
        var fr = sel.length === 1 ? fn.frameOf(sel[0]) : fn.groupFrame(sel);
        var corner = U.rotatePoint(fr.cx + hx * fr.w / 2, fr.cy + hy * fr.h / 2, fr.cx, fr.cy, fr.rot);
        var off = U.rotatePoint(pt.x - corner.x, pt.y - corner.y, 0, 0, -fr.rot);
        if (!hx) off.x = 0;
        if (!hy) off.y = 0;
        drag = { kind: 'resize', start: start, hx: hx, hy: hy, objs: snapshot(sel), ids: sel.map(function (o) { return o.id; }),
          bounds: fn.groupBounds(sel), grab: U.rotatePoint(off.x, off.y, 0, 0, fr.rot),
          keep: sel.some(function (o) { return typeDef(o).keepAspect; }) };
        setCursor(e.target.style.cursor);
      }
    } else {
      var id = objectIdFrom(target);
      if (id) {
        var collapse = false, toggleOff = false;
        if (multi) {
          // a click on a selected object takes it out of the selection (on mouse up, if there was no drag)
          if (S.has(id)) toggleOff = true; else S.add(id);
        } else if (!S.has(id)) {
          S.set([id]);
        } else {
          collapse = S.count() > 1;
        }
        var objs = S.objects();
        drag = { kind: 'move', start: start, moved: false, id: id, collapse: collapse, toggleOff: toggleOff, objs: snapshot(objs),
          ids: objs.map(function (o) { return o.id; }), bounds: fn.groupBounds(objs) };
      } else {
        if (!multi) S.clear();
        drag = { kind: 'marquee', start: start, moved: false, base: multi ? S.get() : [] };
      }
    }
    if (drag) {
      drag.pointerId = e.pointerId;
      try { st.desk.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
    }
  }

  /* =================================================================== pointer move */
  function onMove(e) {
    lastPointer = { x: e.clientX, y: e.clientY };
    fn.setRulerMark(e.clientX, e.clientY);
    var pt = PJ.stage.clientToPage(lastPointer);
    bus.emit('pointer:move', { x: pt.x, y: pt.y });
    if (!drag) return;
    if (drag.moved === false) {
      if (Math.abs(e.clientX - drag.start.cx) < DRAG_PX && Math.abs(e.clientY - drag.start.cy) < DRAG_PX) return;
      drag.moved = true;
    }
    drag.last = { clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey };
    step(pt, e);
    autoScroll();
  }

  /* ----- scroll the desk while a drag is near (or past) the edge of the view ----- */
  var scrollTimer = 0;
  function edgeSpeed(pos, lo, hi) {
    var zone = 22;
    if (pos < lo + zone) return -Math.min(30, (lo + zone - pos) * 0.6 + 2);
    if (pos > hi - zone) return Math.min(30, (pos - (hi - zone)) * 0.6 + 2);
    return 0;
  }
  function autoScroll() {
    if (scrollTimer || !drag || !drag.last) return;
    scrollTimer = requestAnimationFrame(function tick() {
      scrollTimer = 0;
      if (!drag || !drag.last || drag.moved === false) return;
      var r = st.desk.getBoundingClientRect(), e = drag.last;
      var vx = edgeSpeed(e.clientX, r.left, r.left + st.desk.clientWidth);
      var vy = edgeSpeed(e.clientY, r.top, r.top + st.desk.clientHeight);
      if (!vx && !vy) return;
      var sx = st.desk.scrollLeft, sy = st.desk.scrollTop;
      st.desk.scrollLeft = sx + vx;
      st.desk.scrollTop = sy + vy;
      if (st.desk.scrollLeft === sx && st.desk.scrollTop === sy) return;    // at the end of the scroll range
      step(PJ.stage.clientToPage({ x: e.clientX, y: e.clientY }), e);
      scrollTimer = requestAnimationFrame(tick);
    });
  }

  function step(pt, e) {
    switch (drag.kind) {
      case 'move': moveStep(pt, e); break;
      case 'resize':
        pt = { x: pt.x - drag.grab.x, y: pt.y - drag.grab.y };
        if (drag.ids.length === 1) resizeOne(pt, e); else resizeGroup(pt, e);
        break;
      case 'rotate': rotateStep(pt, e); break;
      case 'endpoint': endpointStep(pt, e); break;
      case 'marquee': marqueeStep(pt); break;
      case 'insert': insertStep(pt, e); break;
    }
  }

  /* ----- move with smart guides ----- */
  function moveStep(pt, e) {
    var dx = pt.x - drag.start.x, dy = pt.y - drag.start.y;
    if (e.shiftKey) { if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0; }
    var guides = [], snapX = false, snapY = false;
    if (!e.altKey) {
      var b = drag.bounds, page = D.page(), tol = SNAP_PX / st.zoom;
      var bestX = null, bestY = null;
      // targets: the page center, the page edges, and the margin guides (when they are on the screen)
      var m = st.boundaries ? fn.marginOf(page) : 0;
      var targetsX = [page.w / 2, 0, page.w], targetsY = [page.h / 2, 0, page.h];
      if (m) { targetsX.push(m, page.w - m); targetsY.push(m, page.h - m); }
      [b.x + b.w / 2, b.x, b.x + b.w].forEach(function (v, i) {
        targetsX.forEach(function (t, j) {
          if (i === 0 && j !== 0) return;          // the center snaps only to the center
          var d = t - (v + dx);
          if (Math.abs(d) <= tol && (!bestX || Math.abs(d) < Math.abs(bestX.d) - 0.001)) bestX = { d: d, t: t };
        });
      });
      [b.y + b.h / 2, b.y, b.y + b.h].forEach(function (v, i) {
        targetsY.forEach(function (t, j) {
          if (i === 0 && j !== 0) return;
          var d = t - (v + dy);
          if (Math.abs(d) <= tol && (!bestY || Math.abs(d) < Math.abs(bestY.d) - 0.001)) bestY = { d: d, t: t };
        });
      });
      if (bestX && !(e.shiftKey && dx === 0)) { dx += bestX.d; snapX = true; guides.push({ x: bestX.t }); }
      if (bestY && !(e.shiftKey && dy === 0)) { dy += bestY.d; snapY = true; guides.push({ y: bestY.t }); }
    }
    if (!snapX) dx = Math.round(dx);
    if (!snapY) dy = Math.round(dy);
    // a part of the objects stays on the desk (the area that the user can see or scroll to): an object
    // that goes under the toolbars or past the edge of the desk is lost
    var bb = drag.bounds, pg = D.page(), keepOn = 16 / st.zoom, deskX = st.pageLeft / st.zoom, deskY = st.pageTop / st.zoom;
    var cx = U.clamp(dx, keepOn - deskX - (bb.x + bb.w), pg.w + deskX - keepOn - bb.x);
    var cy = U.clamp(dy, keepOn - deskY - (bb.y + bb.h), pg.h + deskY - keepOn - bb.y);
    if (cx !== dx) { dx = Math.round(cx); guides = guides.filter(function (g) { return g.x === undefined; }); }
    if (cy !== dy) { dy = Math.round(cy); guides = guides.filter(function (g) { return g.y === undefined; }); }
    st.guides = guides;
    var objs = drag.objs;
    D.update(drag.ids, function (o) {
      return { x: U.round(objs[o.id].x + dx, 2), y: U.round(objs[o.id].y + dy, 2) };
    }, { transient: true });
  }

  /* ----- resize one object (works when rotated: the opposite corner or side stays fixed) ----- */
  function resizeOne(pt, e) {
    var id = drag.ids[0], s = drag.objs[id], o = D.byId(id);
    if (!o) return;
    var def = typeDef(o), hx = drag.hx, hy = drag.hy;
    var minW = Math.max(MIN_SIZE, def.minW || 0), minH = Math.max(MIN_SIZE, def.minH || 0);
    var fromCenter = e.ctrlKey || e.metaKey;
    var c0 = { x: s.x + s.w / 2, y: s.y + s.h / 2 };
    var anchor = fromCenter ? c0 : U.rotatePoint(c0.x - hx * s.w / 2, c0.y - hy * s.h / 2, c0.x, c0.y, s.rot);
    var v = U.rotatePoint(pt.x - anchor.x, pt.y - anchor.y, 0, 0, -s.rot);
    var k = fromCenter ? 2 : 1;
    var w = hx ? Math.max(minW, v.x * hx * k) : s.w;
    var h = hy ? Math.max(minH, v.y * hy * k) : s.h;
    var keep = hx && hy && (!!def.keepAspect !== !!e.shiftKey);
    if (keep && s.w > 0 && s.h > 0) {
      var sc = Math.max(w / s.w, h / s.h, minW / s.w, minH / s.h);
      w = s.w * sc; h = s.h * sc;
      w = U.round(w, 2); h = U.round(h, 2);
    } else {
      w = Math.round(w); h = Math.round(h);
    }
    var c = fromCenter ? c0 : (function () {
      var p = U.rotatePoint(hx * w / 2, hy * h / 2, 0, 0, s.rot);
      return { x: anchor.x + p.x, y: anchor.y + p.y };
    })();
    D.update(id, { x: U.round(c.x - w / 2, 2), y: U.round(c.y - h / 2, 2), w: w, h: h }, { transient: true });
  }

  /* ----- resize many objects through the common bounding box ----- */
  function resizeGroup(pt, e) {
    var b = drag.bounds, hx = drag.hx, hy = drag.hy;
    if (!(b.w > 0) || !(b.h > 0)) return;
    var fromCenter = e.ctrlKey || e.metaKey;
    var ax = fromCenter ? b.x + b.w / 2 : (hx < 0 ? b.x + b.w : b.x);
    var ay = fromCenter ? b.y + b.h / 2 : (hy < 0 ? b.y + b.h : b.y);
    var k = fromCenter ? 2 : 1;
    var minS = 0.02;
    drag.ids.forEach(function (id) {
      var s = drag.objs[id];
      if (s.w > 0) minS = Math.max(minS, Math.min(1, MIN_SIZE / s.w));
      if (s.h > 0) minS = Math.max(minS, Math.min(1, MIN_SIZE / s.h));
    });
    var sx = hx ? Math.max(minS, (pt.x - ax) * hx * k / b.w) : 1;
    var sy = hy ? Math.max(minS, (pt.y - ay) * hy * k / b.h) : 1;
    if (hx && hy && (drag.keep !== !!e.shiftKey)) sx = sy = Math.max(sx, sy);
    var objs = drag.objs;
    D.update(drag.ids, function (o) {
      var s = objs[o.id];
      var cx = ax + (s.x + s.w / 2 - ax) * sx, cy = ay + (s.y + s.h / 2 - ay) * sy;
      var r = U.deg2rad(s.rot), co = Math.cos(r), si = Math.sin(r);
      var w = s.w * Math.sqrt(sx * co * sx * co + sy * si * sy * si);
      var h = s.h * Math.sqrt(sx * si * sx * si + sy * co * sy * co);
      return { x: U.round(cx - w / 2, 2), y: U.round(cy - h / 2, 2), w: U.round(w, 2), h: U.round(h, 2) };
    }, { transient: true });
  }

  /* ----- rotate (Shift: steps of 15 degrees) ----- */
  function rotateStep(pt, e) {
    var f = drag.frame;
    var delta = U.rad2deg(Math.atan2(pt.y - f.cy, pt.x - f.cx) - drag.a0);
    var objs = drag.objs;
    if (drag.ids.length === 1) {
      var s = objs[drag.ids[0]];
      var rot = norm360(s.rot + delta);
      rot = e.shiftKey ? Math.round(rot / 15) * 15 : Math.round(rot);
      // a little help to get back to a straight object
      if (!e.shiftKey && !e.altKey) [0, 90, 180, 270, 360].forEach(function (a) { if (Math.abs(rot - a) <= 2) rot = a; });
      D.update(drag.ids, { rot: norm360(rot) }, { transient: true });
    } else {
      delta = e.shiftKey ? Math.round(delta / 15) * 15 : Math.round(delta);
      st.frame = { cx: f.cx, cy: f.cy, w: f.w, h: f.h, rot: delta };
      D.update(drag.ids, function (o) {
        var s2 = objs[o.id];
        var c = U.rotatePoint(s2.x + s2.w / 2, s2.y + s2.h / 2, f.cx, f.cy, delta);
        return { x: U.round(c.x - s2.w / 2, 2), y: U.round(c.y - s2.h / 2, 2), rot: norm360(Math.round(s2.rot + delta)) };
      }, { transient: true });
    }
  }

  /* ----- line end points ----- */
  function lineFromPoints(p1, p2) {
    return {
      x: U.round(Math.min(p1.x, p2.x), 2), y: U.round(Math.min(p1.y, p2.y), 2),
      w: U.round(Math.abs(p2.x - p1.x), 2), h: U.round(Math.abs(p2.y - p1.y), 2),
      rot: 0, flipH: p2.x < p1.x, flipV: p2.y < p1.y
    };
  }
  /** Shift: keep the line on a multiple of 15 degrees around the fixed point. */
  function constrainAngle(fixed, p) {
    var dx = p.x - fixed.x, dy = p.y - fixed.y, len = Math.sqrt(dx * dx + dy * dy);
    var a = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12);
    return { x: fixed.x + len * Math.cos(a), y: fixed.y + len * Math.sin(a) };
  }
  function endpointStep(pt, e) {
    var p = { x: Math.round(pt.x), y: Math.round(pt.y) };
    var fixed = drag.which === 'p1' ? drag.p2 : drag.p1;
    if (e.shiftKey) p = constrainAngle(fixed, p);
    D.update(drag.id, drag.which === 'p1' ? lineFromPoints(p, fixed) : lineFromPoints(fixed, p), { transient: true });
  }

  /* ----- marquee ----- */
  function marqueeStep(pt) {
    var s = drag.start;
    st.marquee = { x: Math.min(s.x, pt.x), y: Math.min(s.y, pt.y), w: Math.abs(pt.x - s.x), h: Math.abs(pt.y - s.y) };
    fn.drawOverlay();
  }
  function marqueeEnd() {
    var m = st.marquee;
    st.marquee = null;
    if (!m) { fn.drawOverlay(); return; }
    var ids = D.objects().filter(function (o) {
      var b = U.bounds(o);
      return b.x >= m.x && b.y >= m.y && b.x + b.w <= m.x + m.w && b.y + b.h <= m.y + m.h;
    }).map(function (o) { return o.id; });
    drag.base.forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    S.set(ids);
    fn.drawOverlay();
  }

  /* ----- insert tool ----- */
  function insertIsLine(ins) { var d = PJ.types.get(ins.type); return !!(d && d.isLine); }
  function insertBox(pt, e) {
    var s = drag.start, dx = pt.x - s.x, dy = pt.y - s.y;
    if (e.shiftKey) {
      var m = Math.max(Math.abs(dx), Math.abs(dy));
      dx = (dx < 0 ? -1 : 1) * m; dy = (dy < 0 ? -1 : 1) * m;
    }
    return { x: Math.round(Math.min(s.x, s.x + dx)), y: Math.round(Math.min(s.y, s.y + dy)), w: Math.round(Math.abs(dx)), h: Math.round(Math.abs(dy)) };
  }
  function insertLinePoints(pt, e) {
    var p1 = { x: Math.round(drag.start.x), y: Math.round(drag.start.y) }, p2 = { x: Math.round(pt.x), y: Math.round(pt.y) };
    if (e.shiftKey) p2 = constrainAngle(p1, p2);
    return [p1, p2];
  }
  function insertStep(pt, e) {
    var ins = drag.insert;
    if (insertIsLine(ins)) {
      var pp = insertLinePoints(pt, e);
      st.preview = { kind: 'line', x1: pp[0].x, y1: pp[0].y, x2: pp[1].x, y2: pp[1].y };
    } else {
      var b = insertBox(pt, e);
      st.preview = { kind: 'box', x: b.x, y: b.y, w: b.w, h: b.h, shape: ins.type === 'shape' ? (ins.shape || 'rect') : null };
    }
    fn.drawOverlay();
  }
  function insertEnd(pt, e) {
    var ins = U.clone(drag.insert), def = PJ.types.get(ins.type), dflt = def && def.defaults ? def.defaults() : {};
    var geo;
    st.preview = null;
    if (insertIsLine(ins)) {
      if (drag.moved) { var pp = insertLinePoints(pt, e); geo = lineFromPoints(pp[0], pp[1]); }
      else geo = { x: Math.round(drag.start.x), y: Math.round(drag.start.y), w: ins.w !== undefined ? ins.w : 160, h: ins.h !== undefined ? ins.h : 0 };
    } else {
      var b = drag.moved ? insertBox(pt, e) : null;
      if (b && b.w >= MIN_SIZE && b.h >= MIN_SIZE) geo = b;
      else {
        geo = { x: Math.round(drag.start.x), y: Math.round(drag.start.y),
          w: typeof ins.w === 'number' ? ins.w : (dflt.w || 200), h: typeof ins.h === 'number' ? ins.h : (dflt.h || 150) };
      }
    }
    PJ.stage.setTool('select');
    var obj = D.add(U.assign(ins, geo), { label: 'Insert ' + (def && def.label ? def.label : 'Object') });
    if (obj && obj.type === 'text') PJ.stage.startTextEdit(obj.id);
  }

  /* =================================================================== pointer up, cancel */
  function finish() {
    var d = drag;
    drag = null;
    st.guides = []; st.frame = null; st.marquee = null; st.preview = null;
    setCursor('');
    if (d && d.pointerId !== undefined) { try { st.desk.releasePointerCapture(d.pointerId); } catch (err) { /* not captured */ } }
  }

  function onUp(e) {
    if (!drag) return;
    var pt = PJ.stage.clientToPage({ x: e.clientX, y: e.clientY });
    var d = drag;
    switch (d.kind) {
      case 'move':
        if (d.moved && (e.ctrlKey || e.metaKey)) {
          // Ctrl + drag: the objects stay, copies go to the new place (one undo step)
          var copies = d.ids.map(function (id) { var c = U.clone(D.byId(id)); if (c) delete c.id; return c; }).filter(Boolean);
          finish();
          D.cancel();
          if (copies.length) D.add(copies, { label: 'Copy' });
        } else if (d.moved) { finish(); D.commit('Move'); }
        else { finish(); if (d.toggleOff) S.toggle(d.id); else if (d.collapse) S.set([d.id]); }
        break;
      case 'resize': finish(); D.commit('Resize'); break;
      case 'rotate': finish(); D.commit('Rotate'); break;
      case 'endpoint': finish(); D.commit('Resize'); break;
      case 'marquee': if (d.moved) marqueeEnd(); finish(); break;
      case 'insert': insertEnd(pt, e); finish(); break;
      default: finish();
    }
    fn.drawOverlay();
  }

  function cancelDrag() {
    if (!drag) return false;
    var d = drag;
    finish();
    if (d.kind === 'insert') PJ.stage.setTool('select');
    D.cancel();
    fn.drawOverlay();
    return true;
  }

  /* =================================================================== double click, context menu */
  function onDblClick(e) {
    if (st.tool !== 'select') return;
    if (inEditor(e)) return;
    var id = objectIdAt(e.clientX, e.clientY);
    var o = id && D.byId(id);
    if (!o) return;
    var def = typeDef(o);
    if (typeof def.dblclick === 'function') { S.set([o.id]); def.dblclick(o); }
    else if (canEditText(o)) PJ.stage.startTextEdit(o.id, { selectAll: false });
  }

  function has(cmd) { return PJ.commands.has(cmd); }
  function onContextMenu(e) {
    if (inEditor(e)) return;    // the native menu of the text editor
    e.preventDefault();
    if (drag) return;
    if (!PJ.ui || !PJ.ui.menu) return;
    if (st.editing) PJ.stage.stopTextEdit();
    var id = objectIdFrom(document.contains(e.target) ? e.target : document.elementFromPoint(e.clientX, e.clientY));
    if (!id && handleFrom(e.target)) id = S.get()[0];
    var items;
    if (id) {
      if (!S.has(id)) S.set([id]);
      var o = D.byId(id);
      items = [{ command: 'edit.cut' }, { command: 'edit.copy' }, { command: 'edit.paste' }, { command: 'edit.delete' }, '-',
        { label: 'Order', submenu: [{ command: 'arrange.front' }, { command: 'arrange.back' }, { command: 'arrange.forward' }, { command: 'arrange.backward' }] }];
      if (S.count() === 1 && canEditText(o)) items.push({ command: 'edit.editText' });
      if (S.count() === 1 && o.type === 'wordart' && has('wordart.editText')) items.push({ command: 'wordart.editText' });
      var extra = ['format.fillEffects', 'format.borderArt'].filter(has);
      if (extra.length) { items.push('-'); extra.forEach(function (c) { items.push({ command: c }); }); }
    } else {
      S.clear();
      items = [{ command: 'edit.paste' }];
      var pageCmds = ['format.pageBackground', 'format.borderArt', 'file.pageSetup'].filter(has);
      if (pageCmds.length) { items.push('-'); pageCmds.forEach(function (c) { items.push({ command: c }); }); }
      items.push('-', { command: 'edit.selectAll' });
    }
    PJ.ui.menu({ x: e.clientX, y: e.clientY }, items);
  }

  /* =================================================================== keyboard */
  function isField(t) {
    if (!t || !t.tagName) return false;
    return t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable;
  }
  function isControl(t) {
    return !!(t && t.closest && t.closest('button, a[href], [role="button"], [role="menuitem"], [role="menu"], summary'));
  }

  function onKeyDown(e) {
    if (!st.built) return;
    if (e.key === 'Escape') {
      if (drag) { cancelDrag(); e.preventDefault(); e.stopPropagation(); return; }
      if (modalOpen() || document.querySelector('.pj-menu')) return;    // a dialog or a menu takes the key
      if (st.editing) { PJ.stage.stopTextEdit(); e.preventDefault(); e.stopPropagation(); return; }
      if (st.tool !== 'select') { PJ.stage.setTool('select'); e.preventDefault(); e.stopPropagation(); return; }
      return;
    }
    if (drag) {
      // a modifier key changes the drag at once
      if (e.key === 'Shift' || e.key === 'Alt' || e.key === 'Control' || e.key === 'Meta') modifierChanged(e);
      if (e.key === 'Alt') e.preventDefault();      // do not let Alt open the menu of the browser in the middle of a drag
      return;
    }
    if (modalOpen() || st.editing || isField(e.target)) return;
    if (document.querySelector('.pj-menu')) return;
    var one = S.one();
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (one && canEditText(one) && !isControl(e.target)) { PJ.stage.startTextEdit(one.id); e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey && !isControl(e.target)) {
      var objs = D.objects();
      if (!objs.length) return;
      var cur = S.count() ? D.indexOf(S.get()[S.count() - 1]) : (e.shiftKey ? 0 : -1);
      var next = (cur + (e.shiftKey ? -1 : 1) + objs.length) % objs.length;
      S.set([objs[next].id]);
      e.preventDefault(); e.stopPropagation();
      return;
    }
    // start to type: one text box (or shape) is selected and a printable key comes in
    if (one && canEditText(one) && e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.key === ' ' && isControl(e.target)) return;
      PJ.stage.startTextEdit(one.id, { insert: e.key });
      e.preventDefault(); e.stopPropagation();
    }
  }

  /** Shift, Alt, or Ctrl went down or up during a drag: do the drag step again with the new keys. */
  function modifierChanged(e) {
    if (!drag || !drag.last || drag.moved === false) return;
    var l = drag.last;
    l.shiftKey = e.shiftKey; l.altKey = e.altKey; l.ctrlKey = e.ctrlKey; l.metaKey = e.metaKey;
    step(PJ.stage.clientToPage({ x: l.clientX, y: l.clientY }), l);
  }

  function onKeyUp(e) {
    if (drag && (e.key === 'Shift' || e.key === 'Alt' || e.key === 'Control' || e.key === 'Meta')) {
      modifierChanged(e);
      if (e.key === 'Alt') e.preventDefault();
    }
  }

  /* =================================================================== pictures and clip art */
  var PICTURE_TYPES = /^image\/(png|jpeg|gif|svg\+xml|webp|bmp)$/;

  function readPicture(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('The file could not be read.')); };
      fr.onload = function () {
        var src = String(fr.result), img = new Image();
        img.onload = function () { resolve({ src: src, w: img.naturalWidth || 300, h: img.naturalHeight || 300 }); };
        img.onerror = function () { reject(new Error('The file is not a picture that this program can open.')); };
        img.src = src;
      };
      fr.readAsDataURL(file);
    });
  }

  /** Add a picture. `at` (page units) is the center. Default: the center of the page. Max 60 percent of the page. */
  function addPicture(pic, at) {
    var page = D.page();
    var sc = Math.min(1, page.w * 0.6 / pic.w, page.h * 0.6 / pic.h);
    var w = Math.max(8, Math.round(pic.w * sc)), h = Math.max(8, Math.round(pic.h * sc));
    var o = { type: 'image', src: pic.src, w: w, h: h };
    if (at) { o.x = Math.round(at.x - w / 2); o.y = Math.round(at.y - h / 2); }    // no place given: PJ.doc.add finds a free spot near the page center
    return D.add(o, { label: 'Insert Picture' });
  }

  function addPictureFiles(files, at) {
    var list = Array.prototype.filter.call(files || [], function (f) { return PICTURE_TYPES.test(f.type) || /\.(png|jpe?g|gif|svg|webp)$/i.test(f.name); });
    if (!list.length) return Promise.resolve([]);
    var n = 0;
    return list.reduce(function (chain, file) {
      return chain.then(function (out) {
        return readPicture(file).then(function (pic) {
          var p = at ? { x: at.x + n * 16, y: at.y + n * 16 } : null;
          n++;
          out.push(addPicture(pic, p));
          return out;
        }, function (err) {
          if (PJ.ui && PJ.ui.alert) PJ.ui.alert(file.name + ': ' + err.message, { title: 'Insert Picture', icon: 'warning' });
          return out;
        });
      });
    }, Promise.resolve([]));
  }

  var fileInput = null;
  function choosePicture() {
    if (!fileInput) {
      fileInput = U.el('input', { type: 'file', class: 'pj-file-input', accept: 'image/png,image/jpeg,image/gif,image/svg+xml,image/webp,.png,.jpg,.jpeg,.gif,.svg,.webp',
        multiple: true, style: { position: 'fixed', left: '-9999px', top: '0', opacity: '0' } });
      fileInput.addEventListener('change', function () {
        var files = Array.prototype.slice.call(fileInput.files || []);
        fileInput.value = '';
        addPictureFiles(files, null);
      });
      document.body.appendChild(fileInput);
    }
    fileInput.click();
  }

  /** Add clip art with its center at `at` (page units), about `longSide` px on its long side. */
  function addClipArt(artId, at, longSide) {
    if (!PJ.clipart.get(artId)) return null;
    var size = PJ.types.get('clipart').size(artId, longSide || 200), page = D.page();
    var o = { type: 'clipart', artId: artId, w: size.w, h: size.h };
    if (at) { o.x = Math.round(at.x - size.w / 2); o.y = Math.round(at.y - size.h / 2); }
    return D.add(o, { label: 'Insert Clip Art' });
  }

  var CLIP_TYPE = 'application/x-pj-clipart';
  function dragTypes(e) { return e.dataTransfer ? Array.prototype.slice.call(e.dataTransfer.types || []) : []; }
  function onDragOver(e) {
    var types = dragTypes(e);
    if (types.indexOf(CLIP_TYPE) >= 0 || types.indexOf('Files') >= 0) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      fn.setRulerMark(e.clientX, e.clientY);
    }
  }
  function onDrop(e) {
    var types = dragTypes(e);
    var at = PJ.stage.clientToPage({ x: e.clientX, y: e.clientY });
    if (types.indexOf(CLIP_TYPE) >= 0) {
      e.preventDefault();
      if (st.editing) PJ.stage.stopTextEdit();
      addClipArt(e.dataTransfer.getData(CLIP_TYPE), at);
    } else if (types.indexOf('Files') >= 0) {
      e.preventDefault();
      if (st.editing) PJ.stage.stopTextEdit();
      addPictureFiles(e.dataTransfer.files, at);
    }
  }

  /* =================================================================== wheel zoom */
  function onWheel(e) {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    var factor = Math.pow(1.0018, -e.deltaY * (e.deltaMode === 1 ? 33 : 1));
    factor = U.clamp(factor, 0.5, 2);
    PJ.stage.setZoom(st.zoom * factor, { x: e.clientX, y: e.clientY });
  }

  /* =================================================================== wiring */
  function wire() {
    var desk = st.desk;
    desk.addEventListener('pointerdown', onDown);
    desk.addEventListener('pointermove', onMove);
    desk.addEventListener('pointerup', onUp);
    desk.addEventListener('pointercancel', function () { cancelDrag(); });
    desk.addEventListener('pointerleave', function () { if (!drag) { st.markH.style.display = st.markV.style.display = 'none'; } });
    desk.addEventListener('mousedown', function (e) {
      if (inEditor(e)) return;
      var r = desk.getBoundingClientRect();
      if (e.clientX - r.left > desk.clientWidth || e.clientY - r.top > desk.clientHeight) return;
      e.preventDefault();
    });
    desk.addEventListener('dblclick', onDblClick);
    desk.addEventListener('contextmenu', onContextMenu);
    desk.addEventListener('wheel', onWheel, { passive: false });
    desk.addEventListener('dragover', onDragOver);
    desk.addEventListener('drop', onDrop);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
  }
  if (st.built) wire(); else bus.on('stage:built', wire);

  U.assign(PJ.stage, {
    addPicture: addPicture,
    addPictureFiles: addPictureFiles,
    addClipArt: addClipArt,
    isDragging: function () { return !!drag; }
  });
  st.fn.canEditText = canEditText;

  /* =================================================================== commands */
  var R = PJ.commands.register;
  function toolIs(test) {
    return function () { return st.tool !== 'select' && test(st.tool.insert); };
  }
  function insertTool(obj) { return function () { PJ.stage.setTool({ insert: obj }); }; }

  R('tool.select', { label: 'Select Objects', icon: 'select', checked: function () { return st.tool === 'select'; }, run: function () { PJ.stage.setTool('select'); } });
  R('insert.textBox', { label: 'Text Box', icon: 'text-box', checked: toolIs(function (i) { return i.type === 'text'; }), run: insertTool({ type: 'text' }) });
  R('insert.rect', { label: 'Rectangle', icon: 'rect', checked: toolIs(function (i) { return i.type === 'shape' && i.shape === 'rect'; }), run: insertTool({ type: 'shape', shape: 'rect' }) });
  R('insert.ellipse', { label: 'Oval', icon: 'ellipse', checked: toolIs(function (i) { return i.type === 'shape' && i.shape === 'ellipse'; }), run: insertTool({ type: 'shape', shape: 'ellipse' }) });
  R('insert.line', { label: 'Line', icon: 'line', checked: toolIs(function (i) { return i.type === 'line' && !i.arrowEnd; }), run: insertTool({ type: 'line' }) });
  R('insert.arrow', { label: 'Arrow', icon: 'arrow', checked: toolIs(function (i) { return i.type === 'line' && !!i.arrowEnd; }), run: insertTool({ type: 'line', arrowEnd: true }) });
  R('insert.shape', { label: 'AutoShapes', icon: 'shapes',
    checked: toolIs(function (i) { return i.type === 'shape' && i.shape !== 'rect' && i.shape !== 'ellipse'; }),
    run: function (id) {
      var s = PJ.shapes.get(id) || PJ.shapes.get('rect');
      PJ.stage.setTool({ insert: { type: 'shape', shape: s.id } });
    } });
  R('insert.picture', { label: 'Picture From File...', icon: 'picture', run: choosePicture });

  R('edit.editText', { label: 'Edit Text', shortcut: 'F2', icon: 'edit-text',
    enabled: function () { return canEditText(S.one()); },
    run: function () { var o = S.one(); if (o) PJ.stage.startTextEdit(o.id); } });

  function parseZoom(arg) {
    if (arg === 'page' || arg === 'width') return arg;
    if (typeof arg === 'string') {
      var s = arg.trim().toLowerCase();
      if (s.indexOf('whole') >= 0 || s === 'fit') return 'page';
      if (s.indexOf('width') >= 0) return 'width';
      var v = parseFloat(s);
      if (!(v > 0)) return null;
      return s.indexOf('%') >= 0 || v > 8 ? v / 100 : v;
    }
    if (typeof arg === 'number' && arg > 0) return arg > 8 ? arg / 100 : arg;
    return null;
  }
  R('view.zoomIn', { label: 'Zoom In', shortcut: ['Ctrl+=', 'Ctrl+plus'], icon: 'zoom-in', enabled: function () { return st.zoom < 8; }, run: function () { PJ.stage.setZoom(fn.zoomStep(1)); } });
  R('view.zoomOut', { label: 'Zoom Out', shortcut: 'Ctrl+-', icon: 'zoom-out', enabled: function () { return st.zoom > 0.1; }, run: function () { PJ.stage.setZoom(fn.zoomStep(-1)); } });
  R('view.zoom', { label: 'Zoom', run: function (arg) { var z = parseZoom(arg); if (z) PJ.stage.setZoom(z); } });
  R('view.zoomPage', { label: 'Whole Page', shortcut: 'Ctrl+Shift+L', icon: 'zoom-page', checked: function () { return st.zoomMode === 'page'; }, run: function () { PJ.stage.setZoom('page'); } });
  R('view.zoomWidth', { label: 'Page Width', icon: 'zoom-width', checked: function () { return st.zoomMode === 'width'; }, run: function () { PJ.stage.setZoom('width'); } });
  R('view.zoomToggle', { label: 'Switch Between Whole Page and 100%', shortcut: 'F9', run: function () { PJ.stage.setZoom(st.zoomMode === 'page' ? 1 : 'page'); } });
  R('view.rulers', { label: 'Rulers', checked: function () { return st.rulers; }, run: function () { PJ.stage.setRulers(!st.rulers); } });
  R('view.boundaries', { label: 'Boundaries and Guides', shortcut: 'Ctrl+Shift+O', checked: function () { return st.boundaries; }, run: function () { PJ.stage.setBoundaries(!st.boundaries); } });
})();
