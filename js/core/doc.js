/*
 * PaperJam Publisher 2005 : document model, selection, undo history, clipboard.
 *
 * The document is plain JSON:
 *   { v:1, page:{ w, h, fill, border }, objects:[ {id, type, x, y, w, h, rot, ...}, ... ] }
 * objects[0] is at the back. Units are CSS pixels at 96 per inch.
 *
 * RULE: no module changes the document directly. All changes go through PJ.doc.* so that undo,
 * redo, and the 'doc:changed' event stay correct.
 *
 * Events on PJ.bus:
 *   'doc:changed'     { kind:'add'|'remove'|'update'|'order'|'page'|'load', ids:[...], transient:bool }
 *   'sel:changed'     { ids:[...] }
 *   'history:changed' { canUndo, canRedo, undoLabel, redoLabel }
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util, bus = PJ.bus;

  var PAGE_SIZES = [
    { id: 'letter-p', name: 'Letter, Portrait (8.5 x 11 in)', w: 816, h: 1056 },
    { id: 'letter-l', name: 'Letter, Landscape (11 x 8.5 in)', w: 1056, h: 816 },
    { id: 'a4-p', name: 'A4, Portrait (210 x 297 mm)', w: 794, h: 1123 },
    { id: 'a4-l', name: 'A4, Landscape (297 x 210 mm)', w: 1123, h: 794 },
    { id: 'card', name: 'Greeting Card Front (5.5 x 8.5 in)', w: 528, h: 816 },
    { id: 'postcard', name: 'Postcard (6 x 4 in)', w: 576, h: 384 },
    { id: 'square', name: 'Square Sign (8 x 8 in)', w: 768, h: 768 },
    { id: 'banner', name: 'Banner (17 x 5.5 in)', w: 1632, h: 528 },
    { id: 'certificate', name: 'Award Certificate (11 x 8.5 in)', w: 1056, h: 816 }
  ];

  function blankDoc(page) {
    return {
      v: 1,
      page: U.assign({ w: 816, h: 1056, fill: { type: 'solid', color: '#ffffff' }, border: null }, page || {}),
      objects: []
    };
  }

  var doc = blankDoc();
  var selection = [];
  var past = [], future = [];       // entries: { label, state }
  var gestureBase = null;           // snapshot taken at the first transient change
  var gestureLabel = null;          // undo label of the open gesture (from the transient change that named one)
  var txDepth = 0, txLabel = null, txChanged = false, txKinds = null;
  var MAX_HISTORY = 100;
  var clipboard = [];
  var pasteCount = 0;

  function snapshot() { return { doc: U.clone(doc), sel: selection.slice() }; }

  function emitHistory() {
    bus.emit('history:changed', {
      canUndo: past.length > 0, canRedo: future.length > 0,
      undoLabel: past.length ? past[past.length - 1].label : '',
      redoLabel: future.length ? future[future.length - 1].label : ''
    });
  }

  /** Call BEFORE a change. Records the undo point (one per transaction). */
  function willChange(label, opts) {
    if (opts && opts.transient) {
      if (!gestureBase) { gestureBase = snapshot(); gestureLabel = null; }
      if (opts.label) gestureLabel = opts.label;
      return;
    }
    if (txDepth > 0) {
      if (!txChanged) { flushGesture(); pushPast(txLabel || label, snapshot()); txChanged = true; }
      return;
    }
    flushGesture();
    pushPast(label, snapshot());
  }

  /**
   * A normal change (or an undo) comes in while a transient gesture is open, for example a format command
   * while the user types text: the gesture becomes its own undo step first, thus nothing of it is lost.
   */
  function flushGesture() {
    if (!gestureBase) return;
    var base = gestureBase, label = gestureLabel;
    gestureBase = null; gestureLabel = null;
    if (!U.equal(base.doc, doc)) pushPast(label || 'Change', base);
  }

  function pushPast(label, state) {
    past.push({ label: label || 'Change', state: state });
    if (past.length > MAX_HISTORY) past.shift();
    future.length = 0;
    emitHistory();
  }

  function changed(kind, ids, opts) {
    bus.emit('doc:changed', { kind: kind, ids: ids || [], transient: !!(opts && opts.transient) });
  }

  function indexOf(id) {
    for (var i = 0; i < doc.objects.length; i++) if (doc.objects[i].id === id) return i;
    return -1;
  }

  /** Is the center of an object within 12 px of this point? */
  function centerTaken(cx, cy) {
    return doc.objects.some(function (q) {
      return Math.abs(q.x + q.w / 2 - cx) <= 12 && Math.abs(q.y + q.h / 2 - cy) <= 12;
    });
  }

  function toIds(idOrIds) {
    if (idOrIds === undefined || idOrIds === null) return selection.slice();
    return Array.isArray(idOrIds) ? idOrIds.slice() : [idOrIds];
  }

  function restore(state) {
    doc = U.clone(state.doc);
    selection = state.sel.filter(function (id) { return indexOf(id) >= 0; });
    changed('load', []);
    bus.emit('sel:changed', { ids: selection.slice() });
  }

  PJ.doc = {
    PAGE_SIZES: PAGE_SIZES,

    /** The live document. READ ONLY for callers. */
    get: function () { return doc; },
    page: function () { return doc.page; },
    objects: function () { return doc.objects; },
    byId: function (id) { var i = indexOf(id); return i >= 0 ? doc.objects[i] : null; },
    indexOf: indexOf,
    toJSON: function () { return U.clone(doc); },

    /** Start a new publication. Clears the undo history. */
    reset: function (page) {
      doc = blankDoc(page);
      selection = []; past = []; future = []; gestureBase = null;
      changed('load', []);
      bus.emit('sel:changed', { ids: [] });
      emitHistory();
    },

    /** Replace the document with saved JSON. Clears the undo history. */
    load: function (json) {
      var d = U.clone(json);
      if (!d || !d.page || !Array.isArray(d.objects)) throw new Error('Not a PaperJam document');
      doc = d;
      selection = []; past = []; future = []; gestureBase = null;
      changed('load', []);
      bus.emit('sel:changed', { ids: [] });
      emitHistory();
    },

    /**
     * Add an object (or an array of objects). Missing fields get the defaults of the type
     * (PJ.types.get(type).defaults()). Missing x/y puts the object in the center of the page.
     * opts: { select:true (default), label, index }
     */
    add: function (objs, opts) {
      opts = opts || {};
      var list = Array.isArray(objs) ? objs : [objs];
      willChange(opts.label || 'Insert');
      var ids = [];
      list.forEach(function (src) {
        var t = PJ.types && PJ.types.get(src.type);
        var o = U.assign(U.assign({ rot: 0 }, t && t.defaults ? t.defaults() : {}), U.clone(src));
        o.id = o.id && indexOf(o.id) < 0 ? o.id : U.uid(o.type || 'o');
        if (typeof o.w !== 'number') o.w = 200;
        if (typeof o.h !== 'number') o.h = 150;
        if (typeof o.x !== 'number' && typeof o.y !== 'number') {
          // the center of the page. If an object is there already, go down and right in steps: a new
          // object must not hide exactly on top (or below) an old one.
          var px = Math.round((doc.page.w - o.w) / 2), py = Math.round((doc.page.h - o.h) / 2), step = 0;
          while (step < 40 && px + 24 + o.w <= doc.page.w && py + 24 + o.h <= doc.page.h && centerTaken(px + o.w / 2, py + o.h / 2)) { px += 24; py += 24; step++; }
          o.x = px; o.y = py;
        }
        if (typeof o.x !== 'number') o.x = Math.round((doc.page.w - o.w) / 2);
        if (typeof o.y !== 'number') o.y = Math.round((doc.page.h - o.h) / 2);
        if (typeof opts.index === 'number') doc.objects.splice(opts.index, 0, o); else doc.objects.push(o);
        ids.push(o.id);
      });
      changed('add', ids);
      if (opts.select !== false) PJ.sel.set(ids);
      return Array.isArray(objs) ? ids.map(PJ.doc.byId) : PJ.doc.byId(ids[0]);
    },

    /** Remove objects by id (default: the selection). */
    remove: function (idOrIds, opts) {
      var ids = toIds(idOrIds).filter(function (id) { return indexOf(id) >= 0; });
      if (!ids.length) return;
      willChange((opts && opts.label) || 'Delete');
      doc.objects = doc.objects.filter(function (o) { return ids.indexOf(o.id) < 0; });
      var before = selection.length;
      selection = selection.filter(function (id) { return ids.indexOf(id) < 0; });
      changed('remove', ids);
      if (selection.length !== before) bus.emit('sel:changed', { ids: selection.slice() });
    },

    /**
     * Change objects. `patch` is an object that is shallow-merged, or a function (obj) => patch.
     * A value of `undefined` in a patch deletes the key.
     * opts: { label:'Move', transient:true }
     *   transient:true = live change during a drag. No undo step is made until PJ.doc.commit(label).
     */
    update: function (idOrIds, patch, opts) {
      var ids = toIds(idOrIds).filter(function (id) { return indexOf(id) >= 0; });
      if (!ids.length) return;
      willChange((opts && opts.label) || 'Format', opts);
      ids.forEach(function (id) {
        var o = doc.objects[indexOf(id)];
        var p = typeof patch === 'function' ? patch(o) : patch;
        if (p) { p = U.clone(p); delete p.id; delete p.type; U.assign(o, p); }
      });
      changed('update', ids, opts);
    },

    /** Finish a transient gesture: makes ONE undo step for all transient changes since the last commit. */
    commit: function (label) {
      if (!gestureBase) return;
      var base = gestureBase, named = gestureLabel;
      gestureBase = null; gestureLabel = null;
      if (U.equal(base.doc, doc)) return;
      pushPast(label || named || 'Change', base);
      changed('update', selection.slice());
    },

    /** Cancel a transient gesture and go back to the state before it. */
    cancel: function () {
      if (!gestureBase) return;
      var base = gestureBase;
      gestureBase = null;
      restore(base);
    },

    /** Change page properties: { w, h, fill, border }. */
    setPage: function (patch, opts) {
      willChange((opts && opts.label) || 'Page Setup', opts);
      U.assign(doc.page, U.clone(patch));
      changed('page', [], opts);
    },

    /**
     * Move objects that hang off the page back onto it (used after the page gets smaller).
     * An object that is larger than the page is centered on that axis. Sizes do not change.
     */
    keepOnPage: function (opts) {
      var page = doc.page, moves = {};
      doc.objects.forEach(function (o) {
        var b = U.bounds(o), dx = 0, dy = 0;
        if (b.w >= page.w) dx = (page.w - b.w) / 2 - b.x;
        else if (b.x < 0) dx = -b.x;
        else if (b.x + b.w > page.w) dx = page.w - (b.x + b.w);
        if (b.h >= page.h) dy = (page.h - b.h) / 2 - b.y;
        else if (b.y < 0) dy = -b.y;
        else if (b.y + b.h > page.h) dy = page.h - (b.y + b.h);
        if (dx || dy) moves[o.id] = { x: Math.round(o.x + dx), y: Math.round(o.y + dy) };
      });
      var ids = Object.keys(moves);
      if (ids.length) PJ.doc.update(ids, function (o) { return moves[o.id]; }, { label: (opts && opts.label) || 'Move' });
      return ids.length;
    },

    /** Z-order. how: 'front' | 'back' | 'forward' | 'backward' */
    reorder: function (idOrIds, how) {
      var ids = toIds(idOrIds).filter(function (id) { return indexOf(id) >= 0; });
      if (!ids.length) return;
      willChange({ front: 'Bring to Front', back: 'Send to Back', forward: 'Bring Forward', backward: 'Send Backward' }[how] || 'Order');
      var objs = doc.objects;
      var moving = objs.filter(function (o) { return ids.indexOf(o.id) >= 0; });
      var i;
      if (how === 'front' || how === 'back') {
        var rest = objs.filter(function (o) { return ids.indexOf(o.id) < 0; });
        doc.objects = how === 'front' ? rest.concat(moving) : moving.concat(rest);
      } else if (how === 'forward') {
        for (i = objs.length - 2; i >= 0; i--) {
          if (ids.indexOf(objs[i].id) >= 0 && ids.indexOf(objs[i + 1].id) < 0) { var a = objs[i]; objs[i] = objs[i + 1]; objs[i + 1] = a; }
        }
      } else if (how === 'backward') {
        for (i = 1; i < objs.length; i++) {
          if (ids.indexOf(objs[i].id) >= 0 && ids.indexOf(objs[i - 1].id) < 0) { var b = objs[i]; objs[i] = objs[i - 1]; objs[i - 1] = b; }
        }
      }
      changed('order', ids);
    },

    /** Group many changes into one undo step: PJ.doc.transaction('Align', function () { ... }). */
    transaction: function (label, fn) {
      if (txDepth === 0) { txLabel = label; txChanged = false; }
      txDepth++;
      try { return fn(); } finally {
        txDepth--;
        if (txDepth === 0) { txLabel = null; txChanged = false; }
      }
    },

    undo: function () {
      flushGesture();
      if (!past.length) return false;
      var entry = past.pop();
      future.push({ label: entry.label, state: snapshot() });
      restore(entry.state);
      emitHistory();
      return true;
    },
    redo: function () {
      flushGesture();
      if (!future.length) return false;
      var entry = future.pop();
      past.push({ label: entry.label, state: snapshot() });
      restore(entry.state);
      emitHistory();
      return true;
    },
    canUndo: function () { return past.length > 0 || !!gestureBase; },
    canRedo: function () { return future.length > 0; },

    /* ---------- clipboard (internal to the app) ---------- */
    copy: function (idOrIds) {
      var ids = toIds(idOrIds);
      var objs = doc.objects.filter(function (o) { return ids.indexOf(o.id) >= 0; });
      if (!objs.length) return false;
      clipboard = U.clone(objs);
      pasteCount = 0;
      bus.emit('clipboard:changed', { count: clipboard.length });
      return true;
    },
    cut: function (idOrIds) {
      if (!PJ.doc.copy(idOrIds)) return false;
      PJ.doc.remove(idOrIds, { label: 'Cut' });
      return true;
    },
    paste: function () {
      if (!clipboard.length) return [];
      pasteCount++;
      var off = 16 * pasteCount;
      var copies = U.clone(clipboard).map(function (o) { delete o.id; o.x += off; o.y += off; return o; });
      return PJ.doc.add(copies, { label: 'Paste' });
    },
    duplicate: function (idOrIds) {
      var ids = toIds(idOrIds);
      var copies = doc.objects.filter(function (o) { return ids.indexOf(o.id) >= 0; }).map(function (o) {
        var c = U.clone(o); delete c.id; c.x += 16; c.y += 16; return c;
      });
      return copies.length ? PJ.doc.add(copies, { label: 'Duplicate' }) : [];
    },
    canPaste: function () { return clipboard.length > 0; }
  };

  /* ---------- selection ---------- */
  PJ.sel = {
    /** Selected ids, in z-order (back to front). */
    get: function () { return selection.slice(); },
    count: function () { return selection.length; },
    has: function (id) { return selection.indexOf(id) >= 0; },
    /** Selected objects (live, READ ONLY). */
    objects: function () { return doc.objects.filter(function (o) { return selection.indexOf(o.id) >= 0; }); },
    /** The single selected object, or null if zero or many are selected. */
    one: function () { return selection.length === 1 ? PJ.doc.byId(selection[0]) : null; },
    /** The selected object if exactly one of the given type is selected. */
    oneOf: function (type) { var o = PJ.sel.one(); return o && o.type === type ? o : null; },
    set: function (idOrIds) {
      var ids = (Array.isArray(idOrIds) ? idOrIds : idOrIds ? [idOrIds] : []).filter(function (id) { return indexOf(id) >= 0; });
      ids = doc.objects.map(function (o) { return o.id; }).filter(function (id) { return ids.indexOf(id) >= 0; });
      if (ids.join('|') === selection.join('|')) return;
      selection = ids;
      bus.emit('sel:changed', { ids: selection.slice() });
    },
    add: function (id) { if (!PJ.sel.has(id)) PJ.sel.set(selection.concat([id])); },
    toggle: function (id) {
      PJ.sel.set(PJ.sel.has(id) ? selection.filter(function (x) { return x !== id; }) : selection.concat([id]));
    },
    clear: function () { PJ.sel.set([]); },
    all: function () { PJ.sel.set(doc.objects.map(function (o) { return o.id; })); },
    /**
     * The common value of a property across the selection.
     * Returns undefined if nothing is selected or the values differ.
     */
    value: function (key) {
      var objs = PJ.sel.objects();
      if (!objs.length) return undefined;
      var v = objs[0][key];
      for (var i = 1; i < objs.length; i++) if (!U.equal(objs[i][key], v)) return undefined;
      return v;
    },
    /** Change a property on the selected objects that support it (see PJ.types supports()). */
    apply: function (patch, label) {
      var keys = Object.keys(patch);
      var ids = PJ.sel.objects().filter(function (o) {
        return keys.some(function (k) { return PJ.types.supports(o.type, k); });
      }).map(function (o) { return o.id; });
      if (!ids.length) return false;
      PJ.doc.update(ids, function (o) {
        var p = {};
        keys.forEach(function (k) { if (PJ.types.supports(o.type, k)) p[k] = patch[k]; });
        return p;
      }, { label: label || 'Format' });
      return true;
    }
  };
})();
