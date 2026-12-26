/*
 * PaperJam Publisher 2005 : WordJam user interface.
 *   - "WordJam Gallery" dialog and "Edit WordJam Text" dialog
 *   - the shape (warp) picker popup
 *   - the floating "WordJam" toolbar (shows when exactly one WordJam object is selected)
 *   - commands: insert.wordArt, wordart.editText, wordart.gallery, wordart.shape, wordart.sameHeights,
 *     wordart.spacing, wordart.align, wordart.3d, wordart.shadow
 *     The popup commands take an anchor element as the argument (a toolbar button). wordart.shape,
 *     wordart.spacing, and wordart.align also take a value (warp id, number, align word) to set it directly.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var WA = (PJ.wordart = PJ.wordart || {});
  var U = PJ.util, el = U.el, G = WA.geom;
  var R = PJ.commands.register;

  function selected() { return PJ.sel.oneOf('wordart'); }
  function hasSel() { return !!selected(); }
  function overlays() { return document.getElementById('pj-overlays') || document.body.appendChild(el('div', { id: 'pj-overlays' })); }
  function tip(node, text) {
    node.setAttribute('data-tip', text);
    node.setAttribute('aria-label', text);
    if (!(PJ.ui && PJ.ui.popup)) node.title = text;   // the dev stub has no tooltips of its own
    return node;
  }
  function isEl(a) { return !!(a && a.nodeType === 1); }

  /* =====================================================================================
   * Changing the selected object
   * ===================================================================================== */
  /**
   * Apply a style patch to `base` (a snapshot of the object). Unless keepBox is set, the box follows the
   * change of the natural size around its center, so that the letters keep the stretch the user gave them.
   */
  function apply(base, patch, label, opts) {
    opts = opts || {};
    var p = U.clone(patch);
    if (!opts.keepBox) {
      var before = WA.naturalSize(base, true), after = WA.naturalSize(U.assign(U.clone(base), patch), true);
      if (Math.abs(before.w - after.w) > 1e-6 || Math.abs(before.h - after.h) > 1e-6) {
        var w = Math.max(12, base.w * after.w / before.w), h = Math.max(12, base.h * after.h / before.h);
        p.x = Math.round(base.x + (base.w - w) / 2); p.y = Math.round(base.y + (base.h - h) / 2);
        p.w = Math.round(w); p.h = Math.round(h);
      } else { p.x = base.x; p.y = base.y; p.w = base.w; p.h = base.h; }
    }
    PJ.doc.update(base.id, p, { label: label, transient: !!opts.transient });
  }

  /* =====================================================================================
   * WordJam Gallery dialog
   * ===================================================================================== */
  var COLS = 6, TILE_W = 100, TILE_H = 62;

  function galleryDialog(currentId) {
    return new Promise(function (resolve) {
      var presets = WA.presets, sel = 0, tiles = [], api = null, alive = true;
      presets.forEach(function (p, i) { if (p.id === currentId) sel = i; });
      var name = el('div', { class: 'pj-wa-gallery-name' });
      var grid = el('div', { class: 'pj-gallery pj-wa-gallery', tabindex: '0', role: 'listbox', 'aria-label': 'WordJam styles' });
      presets.forEach(function (p, i) {
        var t = el('div', { class: 'pj-gallery-item pj-wa-tile', role: 'option', 'data-index': String(i) });
        tip(t, p.name);
        tiles.push(t);
        grid.appendChild(t);
      });
      function select(i) {
        sel = U.clamp(i, 0, presets.length - 1);
        tiles.forEach(function (t, k) { t.classList.toggle('selected', k === sel); });
        name.textContent = presets[sel] ? presets[sel].name : '';
      }
      function tileAt(target) {
        var t = target && target.closest ? target.closest('.pj-wa-tile') : null;
        return t ? parseInt(t.getAttribute('data-index'), 10) : -1;
      }
      grid.addEventListener('mousedown', function (e) { var i = tileAt(e.target); if (i >= 0) select(i); });
      grid.addEventListener('dblclick', function (e) { var i = tileAt(e.target); if (i >= 0 && api) { select(i); api.close(presets[sel]); } });
      grid.addEventListener('keydown', function (e) {
        var d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key];
        if (e.key === 'Home') { select(0); e.preventDefault(); }
        else if (e.key === 'End') { select(presets.length - 1); e.preventDefault(); }
        else if (d) { if (sel + d >= 0 && sel + d < presets.length) select(sel + d); e.preventDefault(); e.stopPropagation(); }
      });
      select(sel);

      var body = el('div', { class: 'pj-wa-gallery-body' }, [el('div', { class: 'pj-label', text: 'Select a WordJam style:' }), grid, name]);
      api = PJ.ui.dialog({
        title: 'WordJam Gallery', className: 'pj-wa-dialog', width: 671, body: body,
        buttons: [
          { label: 'OK', primary: true, value: 'ok', onClick: function () { return presets[sel] || false; } },
          { label: 'Cancel', cancel: true, value: null }
        ],
        onShow: function () { try { grid.focus({ preventScroll: true }); } catch (e) { /* ignore */ } },
        onClose: function () { alive = false; }
      });
      api.result.then(function (v) { resolve(v && v.id ? v : null); });

      // The tiles are drawn a row at a time, so that the dialog shows at once (the first use parses the fonts).
      var next = 0;
      function fill() {
        if (!alive) return;
        for (var n = 0; n < COLS && next < presets.length; n++, next++) {
          try { tiles[next].appendChild(WA.thumbnail(presets[next], TILE_W, TILE_H)); } catch (e) { console.error('[WordJam] tile failed', presets[next].id, e); }
        }
        if (next < presets.length) setTimeout(fill, 0);
      }
      fill();
    });
  }

  /* =====================================================================================
   * Edit WordJam Text dialog
   * ===================================================================================== */
  function textDialog(init) {
    return new Promise(function (resolve) {
      var bold = !!init.bold, italic = !!init.italic;
      var res = G.resolveFont(init.font), fontName = res ? res.name : PJ.fonts.defaultFont;
      var select = el('select', { class: 'pj-select', 'aria-label': 'Font' });
      PJ.fonts.categories.forEach(function (cat) {
        var fonts = PJ.fonts.list.filter(function (f) { return f.category === cat && f.bundled; });
        if (!fonts.length) return;
        var og = el('optgroup', { label: cat });
        fonts.forEach(function (f) { og.appendChild(el('option', { value: f.name, text: f.name })); });
        select.appendChild(og);
      });
      select.value = fontName;
      var bBtn = tip(el('button', { type: 'button', class: 'pj-wa-toggle', text: 'B' }), 'Bold');
      var iBtn = tip(el('button', { type: 'button', class: 'pj-wa-toggle italic', text: 'I' }), 'Italic');
      var ta = el('textarea', { class: 'pj-input pj-wa-text', spellcheck: 'false', wrap: 'off', 'aria-label': 'Text' });
      ta.value = init.text === undefined || init.text === null ? WA.DEFAULT_TEXT : init.text;
      function refresh() {
        ta.style.fontFamily = PJ.fonts.css(select.value);
        ta.style.fontWeight = bold ? 'bold' : 'normal';
        ta.style.fontStyle = italic ? 'italic' : 'normal';
        bBtn.classList.toggle('checked', bold);
        iBtn.classList.toggle('checked', italic);
      }
      [bBtn, iBtn].forEach(function (b) { b.addEventListener('mousedown', function (e) { e.preventDefault(); }); });
      bBtn.addEventListener('click', function () { bold = !bold; refresh(); });
      iBtn.addEventListener('click', function () { italic = !italic; refresh(); });
      select.addEventListener('change', refresh);
      refresh();

      var body = el('div', { class: 'pj-wa-text-body' }, [
        el('div', { class: 'pj-wa-text-bar' }, [
          el('label', { class: 'pj-wa-field' }, [el('span', { class: 'pj-label', text: 'Font:' }), select]),
          bBtn, iBtn
        ]),
        el('div', { class: 'pj-label', text: 'Text:' }),
        ta
      ]);
      var api = PJ.ui.dialog({
        title: 'Edit WordJam Text', className: 'pj-wa-dialog', width: 500, body: body,
        buttons: [
          { label: 'OK', primary: true, value: 'ok', onClick: function () {
            var text = ta.value.replace(/\r/g, '').replace(/[ \t]+$/gm, '').replace(/^\n+|\n+$/g, '');
            if (!text.trim()) {
              PJ.ui.alert('Type some text for your WordJam first.', { title: 'WordJam', icon: 'info' }).then(function () { ta.focus(); });
              return false;
            }
            return { text: text, font: select.value, bold: bold, italic: italic };
          } },
          { label: 'Cancel', cancel: true, value: null }
        ],
        onShow: function () { try { ta.focus({ preventScroll: true }); ta.select(); } catch (e) { /* ignore */ } }
      });
      api.result.then(function (v) { resolve(v && typeof v.text === 'string' ? v : null); });
    });
  }

  /* =====================================================================================
   * Flows
   * ===================================================================================== */
  function insertFlow() {
    galleryDialog(null).then(function (preset) {
      if (!preset) return null;
      var style = WA.stylePatch(preset);
      return textDialog({ text: WA.DEFAULT_TEXT, font: style.font, bold: style.bold, italic: style.italic }).then(function (t) {
        if (!t) return;
        var obj = U.assign({ type: 'wordart' }, style);
        U.assign(obj, { text: t.text, font: t.font, bold: t.bold, italic: t.italic });
        var nat = WA.naturalSize(obj), page = PJ.doc.page();
        var s = Math.min(1, page.w * 0.86 / nat.w, page.h * 0.6 / nat.h);
        obj.w = Math.max(12, Math.round(nat.w * s));
        obj.h = Math.max(12, Math.round(nat.h * s));
        if (PJ.stage && PJ.stage.setTool) { try { PJ.stage.setTool('select'); } catch (e) { /* ignore */ } }
        PJ.doc.add(obj, { label: 'Insert WordJam' });
      });
    });
  }

  function editFlow() {
    var obj = selected();
    if (!obj) return;
    var id = obj.id;
    textDialog({ text: obj.text, font: obj.font, bold: obj.bold, italic: obj.italic }).then(function (t) {
      var cur = PJ.doc.byId(id);
      if (!t || !cur) return;
      var res = G.resolveFont(cur.font), patch = { text: t.text, bold: t.bold, italic: t.italic };
      // keep a system font name if the user did not pick another font
      if (!res || res.name !== t.font) patch.font = t.font;
      if (patch.text === cur.text && patch.bold === !!cur.bold && patch.italic === !!cur.italic && !patch.font) return;
      apply(U.clone(cur), patch, 'Edit WordJam Text');
    });
  }

  function galleryFlow() {
    var obj = selected();
    if (!obj) return;
    var id = obj.id;
    galleryDialog(obj.presetId).then(function (preset) {
      var cur = PJ.doc.byId(id);
      if (!preset || !cur) return;
      apply(U.clone(cur), WA.stylePatch(preset), 'WordJam Style', { keepBox: true });
    });
  }

  /* =====================================================================================
   * Popup (the shape picker). One at a time. Closes on a press outside, Escape, or a selection change.
   * ===================================================================================== */
  var pop = null;

  function closePop() {
    if (!pop) return;
    var p = pop;
    pop = null;
    document.removeEventListener('mousedown', p.outside, true);
    document.removeEventListener('keydown', p.key, true);
    if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
    if (p.onClose) p.onClose();
  }

  function openPop(anchor, node, onClose) {
    closePop();
    node.addEventListener('mousedown', function (e) { if (!(e.target && e.target.tagName === 'INPUT')) e.preventDefault(); });
    overlays().appendChild(node);
    var x, y, r = null;
    if (isEl(anchor)) { r = anchor.getBoundingClientRect(); x = r.left; y = r.bottom + 1; }
    else if (anchor && typeof anchor.x === 'number') { x = anchor.x; y = anchor.y; }
    else { x = (window.innerWidth - node.offsetWidth) / 2; y = window.innerHeight * 0.3; }
    if (x + node.offsetWidth > window.innerWidth - 4) x = window.innerWidth - 4 - node.offsetWidth;
    if (y + node.offsetHeight > window.innerHeight - 4) y = r ? Math.max(4, r.top - 1 - node.offsetHeight) : window.innerHeight - 4 - node.offsetHeight;
    node.style.left = Math.max(4, Math.round(x)) + 'px';
    node.style.top = Math.max(4, Math.round(y)) + 'px';
    pop = {
      el: node, anchor: anchor, onClose: onClose,
      outside: function (e) {
        if (node.contains(e.target)) return;
        var onAnchor = isEl(anchor) && anchor.contains(e.target);
        closePop();
        if (onAnchor) { pop = null; skipAnchor = anchor; setTimeout(function () { skipAnchor = null; }, 250); }
      },
      key: function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePop(); } }
    };
    setTimeout(function () { if (pop && pop.el === node) { document.addEventListener('mousedown', pop.outside, true); document.addEventListener('keydown', pop.key, true); } }, 0);
  }
  var skipAnchor = null;   // a second press on the button that opened the popup only closes it

  /* ---------- warp icons ---------- */
  var iconCache = {};
  function warpIcon(id) {
    var w = 30, h = 22;
    var svg = U.svg('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h });
    try {
      var d = iconCache[id];
      if (!d) {
        var block = id === 'button' ? G.barsBlock(3, 1, 1.25)
          : (id === 'archUp' || id === 'archDown') ? G.barsBlock(1, 5, 4.2)
          : id === 'circle' ? G.barsBlock(1, 7, 7)
          : G.barsBlock(3, 1, 1.7);
        var amount = (id === 'archUp' || id === 'archDown') ? 0.42 : 0.5;
        var geom = G.fromBlock(block, id, amount);
        var s = Math.min((w - 4) / geom.natW, (h - 4) / geom.natH);
        var gw = geom.natW * s, gh = geom.natH * s;
        d = iconCache[id] = { d: G.pathData(geom, Math.round(gw * 10) / 10, Math.round(gh * 10) / 10), x: (w - gw) / 2, y: (h - gh) / 2 };
      }
      svg.appendChild(U.svg('path', { d: d.d, fill: '#1c3f94', transform: 'translate(' + d.x.toFixed(2) + ' ' + d.y.toFixed(2) + ')' }));
    } catch (e) { /* an icon is not worth an error */ }
    return svg;
  }

  function shapePopup(anchor) {
    var obj = selected();
    if (!obj) return;
    if (isEl(anchor) && anchor === skipAnchor) { skipAnchor = null; return; }
    var id = obj.id, base = U.clone(obj), cur = G.warpOf(obj), dirty = false;
    var name = el('div', { class: 'pj-wa-pop-name' });
    var grid = el('div', { class: 'pj-wa-shapes' });
    function label(w) { name.textContent = w ? w.name : (G.byId(cur.type) || {}).name || ''; }
    WA.warps.forEach(function (w) {
      var b = el('div', { class: 'pj-wa-shape' + (w.id === cur.type ? ' checked' : ''), role: 'button' }, [warpIcon(w.id)]);
      tip(b, w.name);
      b.addEventListener('mouseenter', function () { label(w); });
      b.addEventListener('mouseleave', function () { label(null); });
      b.addEventListener('click', function () {
        var amount = cur.type === w.id ? cur.amount : 0.5, preview = dirty;
        dirty = false;
        closePop();
        if (preview) PJ.doc.cancel();   // drop a slider preview that was not committed
        if (!PJ.doc.byId(id)) return;
        apply(base, { warp: { type: w.id, amount: amount } }, 'WordJam Shape');
      });
      grid.appendChild(b);
    });
    var curDef = G.byId(cur.type) || {};
    var slider = el('input', { type: 'range', min: '5', max: '100', step: '1', value: String(Math.round(cur.amount * 100)), 'aria-label': 'Amount' });
    var row = el('div', { class: 'pj-wa-pop-row' + (curDef.amount === false ? ' disabled' : '') }, [el('span', { text: 'Amount:' }), slider]);
    if (curDef.amount === false) slider.disabled = true;
    slider.addEventListener('input', function () {
      if (!PJ.doc.byId(id)) return;
      dirty = true;
      cur.amount = slider.value / 100;
      apply(base, { warp: { type: cur.type, amount: slider.value / 100 } }, 'WordJam Shape', { transient: true });
    });
    slider.addEventListener('change', function () { if (dirty) { PJ.doc.commit('WordJam Shape'); dirty = false; } });
    label(null);
    openPop(anchor, el('div', { class: 'pj-wa-pop' }, [grid, name, row]), function () {
      if (dirty) { PJ.doc.commit('WordJam Shape'); dirty = false; }
    });
  }

  /* =====================================================================================
   * Menus
   * ===================================================================================== */
  var SPACINGS = [['Very Tight', 0.8], ['Tight', 0.9], ['Normal', 1], ['Loose', 1.2], ['Very Loose', 1.5]];
  var ALIGNS = [['Left Align', 'left'], ['Center', 'center'], ['Right Align', 'right'], ['Stretch Justify', 'justify'], ['Letter Justify', 'letter']];
  var DEPTHS = [['Shallow', 6], ['Medium', 12], ['Deep', 24], ['Very Deep', 44]];
  var DIRS = [['Down and Right', 45], ['Down and Left', 135], ['Up and Right', -45], ['Up and Left', -135], ['Straight Down', 90], ['Straight Up', -90]];

  function anchorFor(arg, key) {
    if (isEl(arg)) return arg;
    if (tb && !tb.classList.contains('hidden') && btns[key]) return btns[key];
    return { x: Math.round(window.innerWidth / 2 - 80), y: Math.round(window.innerHeight * 0.3) };
  }
  function elAnchor(a) { return isEl(a) ? a : ((tb && !tb.classList.contains('hidden') && tb) || (PJ.stage && PJ.stage.el) || document.body); }

  function setProp(patch, label, keepBox) {
    var obj = selected();
    if (obj) apply(U.clone(obj), patch, label, { keepBox: keepBox });
  }

  function spacingMenu(anchor) {
    var obj = selected();
    if (!obj) return;
    var cur = typeof obj.spacing === 'number' ? obj.spacing : 1;
    PJ.ui.menu(anchor, SPACINGS.map(function (s) {
      return { label: s[0], checked: Math.abs(cur - s[1]) < 0.01, run: function () { setProp({ spacing: s[1] }, 'WordJam Spacing'); } };
    }));
  }
  function alignMenu(anchor) {
    var obj = selected();
    if (!obj) return;
    var cur = obj.align || 'center';
    PJ.ui.menu(anchor, ALIGNS.map(function (a) {
      return { label: a[0], checked: cur === a[1], run: function () { setProp({ align: a[1] }, 'WordJam Alignment'); } };
    }));
  }
  function blockMenu(anchor) {
    var obj = selected();
    if (!obj) return;
    var ex = obj.extrude && obj.extrude.depth > 0 ? obj.extrude : null;
    var angle = ex && typeof ex.angle === 'number' ? ex.angle : 45;
    function set(p) {
      var o = selected();
      if (!o) return;
      var base = o.extrude && o.extrude.depth > 0 ? U.clone(o.extrude) : { depth: 12, angle: 45, color: null };
      setProp({ extrude: U.assign(base, p) }, 'WordJam 3-D', true);
    }
    var items = [{ label: 'No 3-D', checked: !ex, run: function () { setProp({ extrude: null }, 'WordJam 3-D', true); } }, '-'];
    var near = null;
    if (ex) DEPTHS.forEach(function (d) { if (near === null || Math.abs(d[1] - ex.depth) < Math.abs(near - ex.depth)) near = d[1]; });
    DEPTHS.forEach(function (d) { items.push({ label: d[0], checked: near === d[1], run: function () { set({ depth: d[1] }); } }); });
    items.push('-');
    items.push({ label: 'Direction', submenu: DIRS.map(function (d) {
      return { label: d[0], checked: !!ex && angle === d[1], run: function () { set({ angle: d[1] }); } };
    }) });
    items.push({ label: '3-D Color...', run: function () {
      PJ.ui.colorMenu(elAnchor(anchor), { value: ex && ex.color, allowNone: true, noneLabel: 'Automatic', onPick: function (c) { set({ color: c || null }); } });
    } });
    PJ.ui.menu(anchor, items);
  }
  function shadowMenu(anchor) {
    var obj = selected();
    if (!obj) return;
    var sh = obj.shadow, mode = !sh ? 'none' : sh.mode === 'ground' ? (sh.dy > 0 ? 'front' : 'back') : (Math.abs(sh.dx || 0) > 6 ? 'long' : 'drop');
    function set(p) {
      var o = selected();
      if (!o) return;
      var color = (o.shadow && o.shadow.color) || '#808080';
      setProp({ shadow: p ? U.assign({ color: color }, p) : null }, 'WordJam Shadow', true);
    }
    PJ.ui.menu(anchor, [
      { label: 'No Shadow', checked: mode === 'none', run: function () { set(null); } },
      '-',
      { label: 'Drop Shadow', checked: mode === 'drop', run: function () { set({ dx: 4, dy: 4, opacity: 1 }); } },
      { label: 'Long Shadow', checked: mode === 'long', run: function () { set({ dx: 9, dy: 9, opacity: 1 }); } },
      { label: 'Ground Shadow, Behind', checked: mode === 'back', run: function () { set({ mode: 'ground', dx: 7, dy: -5, opacity: 0.5 }); } },
      { label: 'Ground Shadow, In Front', checked: mode === 'front', run: function () { set({ mode: 'ground', dx: 5, dy: 5, opacity: 0.45 }); } },
      '-',
      { label: 'Shadow Color...', disabled: !sh, run: function () {
        PJ.ui.colorMenu(elAnchor(anchor), { value: sh && sh.color, onPick: function (c) {
          var o = selected();
          if (o && o.shadow && c) setProp({ shadow: U.assign(U.clone(o.shadow), { color: c }) }, 'WordJam Shadow', true);
        } });
      } }
    ]);
  }

  /* =====================================================================================
   * Commands
   * ===================================================================================== */
  R('insert.wordArt', { label: 'WordJam...', icon: 'wordjam', run: insertFlow });
  R('wordart.editText', { label: 'Edit WordJam Text...', icon: 'edit-text', enabled: hasSel, run: editFlow });
  R('wordart.gallery', { label: 'WordJam Gallery...', icon: 'gallery', enabled: hasSel, run: galleryFlow });
  R('wordart.shape', { label: 'WordJam Shape...', icon: 'word-shape', enabled: hasSel, run: function (arg) {
    if (typeof arg === 'string' && G.byId(arg)) { setProp({ warp: { type: arg, amount: 0.5 } }, 'WordJam Shape'); return; }
    shapePopup(anchorFor(arg, 'shape'));
  } });
  R('wordart.sameHeights', { label: 'WordJam Same Letter Heights', enabled: hasSel,
    checked: function () { var o = selected(); return !!(o && o.sameHeights); },
    run: function () { var o = selected(); if (o) setProp({ sameHeights: !o.sameHeights }, 'Same Letter Heights'); } });
  R('wordart.spacing', { label: 'WordJam Character Spacing', enabled: hasSel, run: function (arg) {
    if (typeof arg === 'number' && arg > 0) { setProp({ spacing: arg }, 'WordJam Spacing'); return; }
    spacingMenu(anchorFor(arg, 'spacing'));
  } });
  R('wordart.align', { label: 'WordJam Alignment', enabled: hasSel, run: function (arg) {
    if (typeof arg === 'string') { setProp({ align: arg }, 'WordJam Alignment'); return; }
    alignMenu(anchorFor(arg, 'align'));
  } });
  R('wordart.3d', { label: 'WordJam 3-D Style', enabled: hasSel, run: function (arg) { blockMenu(anchorFor(arg, 'block')); } });
  R('wordart.shadow', { label: 'WordJam Shadow Style', enabled: hasSel, run: function (arg) { shadowMenu(anchorFor(arg, 'shadow')); } });

  /* =====================================================================================
   * Floating toolbar
   * ===================================================================================== */
  var tb = null, btns = {}, tbMoved = false, tbDismissed = false;

  /* icons: the letter icons are made by the WordJam engine itself */
  function frame(children) {
    var s = U.svg('svg', { width: 16, height: 16, viewBox: '0 0 16 16' });
    children.forEach(function (c) { if (c) s.appendChild(c); });
    return s;
  }
  function art(text, style, x, y, w, h, stretch) {
    try {
      var t = WA.thumbnail(style, w, h, { text: text, pad: 0, stretch: stretch || 4 });
      t.setAttribute('x', x); t.setAttribute('y', y);
      return t;
    } catch (e) { return null; }
  }
  function solid(c) { return { type: 'solid', color: c }; }
  function grad(a, b) { return { type: 'linear', angle: 90, stops: [{ at: 0, color: a }, { at: 1, color: b }] }; }
  function p(d, attrs) { return U.svg('path', U.assign({ d: d }, attrs || {})); }

  var ICONS = {
    insert: function () {
      return frame([art('A', { font: 'Titan One', fill: grad('#6fb1ff', '#0a3a9c'), italic: true, shadow: { dx: 9, dy: 7, color: '#9a9a9a' } }, 0, 0, 16, 16, 2)]);
    },
    gallery: function () {
      return frame([
        U.svg('rect', { x: 0.5, y: 1.5, width: 15, height: 13, fill: '#ffffff', stroke: '#4a6eb5' }),
        art('Aa', { font: 'Titan One', fill: { type: 'linear', angle: 0, stops: [{ at: 0, color: '#e8261c' }, { at: 0.5, color: '#f2a400' }, { at: 1, color: '#2a62d9' }] } }, 2, 3, 12, 10, 3)
      ]);
    },
    shape: function () {
      return frame([art('abc', { font: 'Arimo', bold: true, fill: solid('#1c3f94'), warp: { type: 'archUp', amount: 0.45 } }, 0, 1, 16, 14, 3)]);
    },
    sameHeights: function () {
      return frame([art('Aa', { font: 'Arimo', bold: true, fill: solid('#000000'), sameHeights: true }, 1, 2, 14, 12, 3)]);
    },
    spacing: function () {
      return frame([
        art('AV', { font: 'Arimo', bold: true, fill: solid('#000000'), spacing: 1.25 }, 0, 0, 16, 9.5, 3),
        p('M1 13.5h14M3.5 11L1 13.5 3.5 16M12.5 11L15 13.5 12.5 16', { fill: 'none', stroke: '#1c3f94', 'stroke-width': 1.1 })
      ]);
    },
    align: function () {
      return frame([p('M2 3.5h12M4 6.5h8M2 9.5h12M4 12.5h8', { fill: 'none', stroke: '#1c3f94', 'stroke-width': 1.4 })]);
    },
    block: function () {
      return frame([
        p('M2.5 6.5l4-4h7v7l-4 4z', { fill: '#8fb2ea', stroke: '#1c3f94', 'stroke-linejoin': 'round' }),
        p('M2.5 6.5h7v7h-7z', { fill: '#ffd21f', stroke: '#1c3f94', 'stroke-linejoin': 'round' }),
        p('M9.5 6.5l4-4', { fill: 'none', stroke: '#1c3f94' })
      ]);
    },
    shadow: function () {
      return frame([
        U.svg('rect', { x: 5.5, y: 5.5, width: 9, height: 9, fill: '#8a8a8a' }),
        U.svg('rect', { x: 1.5, y: 1.5, width: 9, height: 9, fill: '#6fb1ff', stroke: '#1c3f94' })
      ]);
    }
  };

  function buildToolbar() {
    if (tb) return tb;
    function button(key, tipText, onPress, content) {
      var icon = null;
      if (!content) { try { icon = ICONS[key](); } catch (e) { icon = null; } }
      var b = el('div', { class: 'pj-wa-tb-btn' + (content ? ' text' : ''), role: 'button' }, [content || icon || tipText.charAt(0)]);
      tip(b, tipText);
      b.addEventListener('click', function () { if (!b.classList.contains('disabled')) onPress(b); });
      btns[key] = b;
      return b;
    }
    function run(id) { return function (b) { PJ.commands.run(id, b); }; }
    function sep() { return el('div', { class: 'pj-wa-tb-sep' }); }
    var x = U.svg('svg', { width: 9, height: 9, viewBox: '0 0 9 9' }, [p('M2 2l5 5M7 2l-5 5', { stroke: 'currentColor', 'stroke-width': 1.5, fill: 'none' })]);
    var close = tip(el('div', { class: 'pj-wa-tb-close', role: 'button' }, [x]), 'Close');
    var title = el('div', { class: 'pj-wa-tb-title' }, [el('span', { text: 'WordJam' }), close]);
    var edit = el('span', null, ['Edit Te', el('u', { text: 'x' }), 't...']);
    var body = el('div', { class: 'pj-wa-tb-body' }, [
      button('insert', 'Insert WordJam', function () { PJ.commands.run('insert.wordArt'); }),
      button('edit', 'Edit Text', function () { PJ.commands.run('wordart.editText'); }, edit),
      sep(),
      button('gallery', 'WordJam Gallery', function () { PJ.commands.run('wordart.gallery'); }),
      button('shape', 'WordJam Shape', run('wordart.shape')),
      sep(),
      button('sameHeights', 'WordJam Same Letter Heights', function () { PJ.commands.run('wordart.sameHeights'); }),
      button('spacing', 'WordJam Character Spacing', run('wordart.spacing')),
      button('align', 'WordJam Alignment', run('wordart.align')),
      sep(),
      button('block', 'WordJam 3-D Style', run('wordart.3d')),
      button('shadow', 'WordJam Shadow Style', run('wordart.shadow'))
    ]);
    tb = el('div', { class: 'pj-wa-toolbar hidden', role: 'toolbar', 'aria-label': 'WordJam' }, [title, body]);

    // A press on the toolbar never moves the keyboard focus.
    tb.addEventListener('mousedown', function (e) { e.preventDefault(); });
    close.addEventListener('click', function () { tbDismissed = true; syncToolbar(); });
    title.addEventListener('mousedown', function (e) {
      if (e.button !== 0 || close.contains(e.target)) return;
      var r = tb.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      function move(ev) {
        tbMoved = true;
        place(ev.clientX - dx, ev.clientY - dy);
      }
      function up() { document.removeEventListener('mousemove', move, true); document.removeEventListener('mouseup', up, true); }
      document.addEventListener('mousemove', move, true);
      document.addEventListener('mouseup', up, true);
    });
    overlays().appendChild(tb);
    return tb;
  }

  function place(x, y) {
    var w = tb.offsetWidth || 300, h = tb.offsetHeight || 46;
    tb.style.left = Math.round(U.clamp(x, 2, Math.max(2, window.innerWidth - w - 2))) + 'px';
    tb.style.top = Math.round(U.clamp(y, 2, Math.max(2, window.innerHeight - h - 2))) + 'px';
  }

  /** The screen box of the object with its shadow, 3D sides, and rotation handle. */
  function screenBox(obj) {
    var b = U.bounds(obj), over = WA.overhang(obj, obj.w, obj.h, 1), a = (obj.rot || 0) * Math.PI / 180;
    var p = PJ.stage.pageToClient({ x: b.x - over.l, y: b.y - over.t }), q = PJ.stage.pageToClient({ x: b.x + b.w + over.r, y: b.y + b.h + over.b });
    var hub = PJ.stage.pageToClient({ x: obj.x + obj.w / 2 + Math.sin(a) * obj.h / 2, y: obj.y + obj.h / 2 - Math.cos(a) * obj.h / 2 });
    var hx = hub.x + Math.sin(a) * 26, hy = hub.y - Math.cos(a) * 26;
    return { left: Math.min(p.x, hx - 6), top: Math.min(p.y, hy - 6), right: Math.max(q.x, hx + 6), bottom: Math.max(q.y, hy + 6) };
  }

  /** Put the toolbar under the object (or above it when there is no room). */
  function placeNear(obj) {
    var w = tb.offsetWidth || 300, h = tb.offsetHeight || 46;
    var ws = document.getElementById('pj-workspace');
    var area = ws ? ws.getBoundingClientRect() : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    if (!(area.right - area.left > 50)) area = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    var x = area.left + 24, y = area.top + 24;
    try {
      if (PJ.stage && PJ.stage.pageToClient) {
        var s = screenBox(obj);
        if (isFinite(s.left) && isFinite(s.bottom)) {
          x = PJ.stage.pageToClient({ x: U.bounds(obj).x, y: 0 }).x; y = s.bottom + 18;
          if (y + h > area.bottom - 4) {
            if (s.top - h - 10 > area.top) y = s.top - h - 10;
            else if (s.right + 14 + w < area.right) { x = s.right + 14; y = Math.max(s.top, area.top) + 40; }
          }
        }
      }
    } catch (e) { /* keep the default spot */ }
    x = U.clamp(x, area.left + 4, Math.max(area.left + 4, area.right - w - 4));
    y = U.clamp(y, area.top + 4, Math.max(area.top + 4, area.bottom - h - 4));
    place(x, y);
  }

  /** True when the toolbar lies over the object. */
  function covers(obj) {
    try {
      if (!PJ.stage || !PJ.stage.pageToClient) return false;
      var s = screenBox(obj), r = tb.getBoundingClientRect();
      return r.left < s.right && r.right > s.left && r.top < s.bottom + 6 && r.bottom > s.top;
    } catch (e) { return false; }
  }

  var shownFor = null;
  function syncToolbar() {
    if (!tb) return;
    var obj = selected();
    if (!obj || tbDismissed) {
      tb.classList.add('hidden');
      shownFor = null;
      return;
    }
    var wasHidden = tb.classList.contains('hidden');
    tb.classList.remove('hidden');
    if (btns.sameHeights) btns.sameHeights.classList.toggle('checked', !!obj.sameHeights);
    if (btns.block) btns.block.classList.toggle('checked', !!(obj.extrude && obj.extrude.depth > 0));
    if (btns.shadow) btns.shadow.classList.toggle('checked', !!obj.shadow);
    if (!tbMoved && (wasHidden || shownFor !== obj.id || covers(obj))) placeNear(obj);
    else if (wasHidden) place(parseFloat(tb.style.left) || 0, parseFloat(tb.style.top) || 0);
    shownFor = obj.id;
  }

  function init() {
    buildToolbar();
    PJ.bus.on('sel:changed', function () { tbDismissed = false; closePop(); syncToolbar(); });
    PJ.bus.on('doc:changed', function (e) { if (!e || !e.transient) syncToolbar(); });
    window.addEventListener('resize', function () { closePop(); if (tb && !tb.classList.contains('hidden')) place(parseFloat(tb.style.left) || 0, parseFloat(tb.style.top) || 0); });
    syncToolbar();
  }
  PJ.bus.on('app:init', init);

  // for tests and for other modules that want the dialogs
  WA.ui = { galleryDialog: galleryDialog, textDialog: textDialog, toolbar: function () { return tb; }, closePopup: closePop };
})();
