/*
 * PaperJam Publisher 2005 : the program window. Title bar, menu bar, toolbars, objects toolbar, status bar.
 * Everything is built from command ids. A command that does not exist yet shows as disabled.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util, el = U.el, D = PJ.doc, S = PJ.sel, C = PJ.commands, ui = PJ.ui;

  var updaters = [];      // functions that refresh the state of one control
  var history = {};       // last 'history:changed' data
  var pubNumber = 1;
  var lastColor = { fill: '#ffcc00', line: '#0000ff', font: '#ff0000' };

  /* =====================================================================================
   * Refresh (one time per frame at most)
   * ===================================================================================== */
  var queued = false;
  function refresh() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      updaters.forEach(function (fn) { try { fn(); } catch (e) { console.error('[chrome] refresh failed', e); } });
    });
  }
  ['sel:changed', 'doc:changed', 'history:changed', 'command:run', 'commands:changed', 'tool:changed', 'zoom:changed', 'clipboard:changed',
    'taskpane:changed', 'textedit:start', 'textedit:stop', 'app:ready'].forEach(function (ev) { PJ.bus.on(ev, refresh); });
  PJ.bus.on('history:changed', function (h) { history = h || {}; });

  /* =====================================================================================
   * Command texts and icons. A module that registers the command later wins with its own label.
   * ===================================================================================== */
  var LABEL = {
    'file.new': 'New...', 'file.pageSetup': 'Page Setup...', 'file.print': 'Print...', 'file.exportPNG': 'Export as Picture (PNG)...', 'file.exportPDF': 'Export as PDF...', 'file.exit': 'Exit',
    'edit.editText': 'Edit Text', 'view.taskPane': 'Task Pane', 'view.rulers': 'Rulers', 'view.boundaries': 'Boundaries', 'view.zoomPage': 'Whole Page', 'view.zoomWidth': 'Page Width',
    'view.zoomIn': 'Zoom In', 'view.zoomOut': 'Zoom Out', 'insert.textBox': 'Text Box', 'insert.wordArt': 'WordJam...', 'insert.clipArt': 'Clip Art...', 'insert.picture': 'Picture From File...',
    'insert.line': 'Line', 'insert.arrow': 'Arrow', 'insert.ellipse': 'Oval', 'insert.rect': 'Rectangle', 'format.fontDialog': 'Font...', 'format.fillEffects': 'Fill Effects...', 'format.lineStyle': 'Line Style...',
    'format.shadowStyle': 'Shadow Style...', 'format.borderArt': 'Border Art...', 'format.pageBackground': 'Page Background...', 'wordart.gallery': 'WordJam Gallery...', 'wordart.editText': 'Edit WordJam Text...',
    'wordart.shape': 'WordJam Shape...', 'tools.spelling': 'Spelling...', 'tools.sound': 'Sounds', 'help.assistant': 'Show Flip', 'help.tip': 'Tip of the Moment', 'help.about': 'About PaperJam Publisher', 'tool.select': 'Select Objects'
  };
  var ICON = {
    'file.new': 'new', 'file.pageSetup': 'page-setup', 'file.print': 'print', 'file.exportPNG': 'export-png', 'file.exportPDF': 'export-pdf', 'file.exit': 'exit', 'edit.duplicate': 'duplicate', 'edit.selectAll': 'select-all', 'edit.editText': 'edit-text',
    'view.taskPane': 'task-pane', 'view.zoomPage': 'zoom-page', 'view.zoomWidth': 'zoom-width', 'view.zoomIn': 'zoom-in', 'view.zoomOut': 'zoom-out', 'insert.textBox': 'text-box', 'insert.wordArt': 'wordjam', 'insert.clipArt': 'clip-art',
    'insert.picture': 'picture', 'insert.line': 'line', 'insert.arrow': 'arrow', 'insert.ellipse': 'oval', 'insert.rect': 'rectangle', 'format.fontDialog': 'font', 'format.fillEffects': 'fill-effects', 'format.lineStyle': 'line-style', 'format.shadow': 'shadow',
    'format.shadowStyle': 'shadow', 'format.borderArt': 'border-art', 'format.pageBackground': 'page-background', 'wordart.gallery': 'gallery', 'wordart.editText': 'edit-text', 'wordart.shape': 'word-shape', 'tools.spelling': 'spelling', 'tools.sound': 'sound',
    'help.assistant': 'helper', 'help.tip': 'tip', 'help.about': 'about', 'tool.select': 'select', 'arrange.rotateReset': 'rotate-reset', 'edit.delete': 'delete'
  };
  // Toggles that show a check mark instead of an icon in menus.
  var MARK = { 'view.rulers': 1, 'view.boundaries': 1, 'view.taskPane': 1, 'tools.sound': 1 };

  function labelOf(id) { return C.has(id) ? C.label(id) : (LABEL[id] || id); }
  function iconOf(id) { var c = C.get(id); return ICON[id] || (c && c.icon) || null; }
  function shortcutOf(id) { var c = C.get(id); return c && c.shortcut ? (Array.isArray(c.shortcut) ? c.shortcut[0] : c.shortcut) : ''; }
  function cmd(id, extra) {
    var it = { command: id, label: labelOf(id), icon: MARK[id] ? null : iconOf(id) };
    if (extra) for (var k in extra) it[k] = extra[k];
    return it;
  }
  function undoItem(id, word) { return cmd('edit.' + id, { label: word + (history[id + 'Label'] && C.isEnabled('edit.' + id) ? ' ' + history[id + 'Label'] : '') }); }

  /* ---------- AutoShapes ---------- */
  function shapeGroups() {
    var groups = [], by = {};
    ((PJ.shapes && PJ.shapes.list) || []).forEach(function (s) {
      var g = s.group || 'Basic Shapes';
      if (!by[g]) { by[g] = { name: g, items: [] }; groups.push(by[g]); }
      by[g].items.push(s);
    });
    return groups;
  }
  function shapePreview(s, size) {
    var d = '', n = size - 3;
    try { d = s.path(n, n); } catch (e) { /* a broken shape shows an empty tile */ }
    var svg = U.svg('svg', { width: size, height: size, viewBox: '0 0 ' + size + ' ' + size }, [
      U.svg('path', { d: d, transform: 'translate(1.5 1.5)', fill: '#cfe2ff', stroke: '#26426e', 'stroke-width': 1, 'stroke-linejoin': 'round', 'fill-rule': 'evenodd' })]);
    return el('span', { class: 'pj-icon' }, svg);
  }
  function shapeMenu() {
    var g = shapeGroups();
    if (!g.length) return [{ label: '(No AutoShapes installed)', disabled: true }];
    return g.map(function (grp) {
      return { label: grp.name, iconEl: shapePreview(grp.items[0], 16), submenu: function () {
        return grp.items.map(function (s) { return { command: 'insert.shape', arg: s.id, label: s.name, iconEl: shapePreview(s, 16), shortcut: '' }; });
      } };
    });
  }
  function shapeFlyout(anchor) {
    if (ui.wasClosed(anchor)) return;
    var box = el('div', { class: 'pj-shapefly' }), h;
    var on = C.isEnabled('insert.shape');
    shapeGroups().forEach(function (grp) {
      box.appendChild(el('div', { class: 'pj-menu-head', text: grp.name }));
      box.appendChild(el('div', { class: 'pj-shapefly-grid' }, grp.items.map(function (s) {
        return el('div', { class: 'pj-tbtn' + (on ? '' : ' disabled'), 'data-tip': s.name, 'data-shape': s.id, onclick: function () { if (!on) return; h.close(); C.run('insert.shape', s.id); } }, shapePreview(s, 20));
      })));
    });
    if (!box.firstChild) box.appendChild(el('div', { class: 'pj-menu-head', text: '(No AutoShapes installed)' }));
    h = ui.popup(anchor, box, { side: 'right' });
  }

  /* ---------- zoom ---------- */
  function zoom() { try { return PJ.stage ? PJ.stage.zoom() : 1; } catch (e) { return 1; } }
  function pct() { return Math.round(zoom() * 100); }
  var ZOOMS = [25, 50, 75, 100, 150, 200, 400];

  /* =====================================================================================
   * Menu bar
   * ===================================================================================== */
  var MENUS = [
    ['File', 0, function () { return [cmd('file.new'), cmd('file.pageSetup'), '-', cmd('file.print'), cmd('file.exportPNG'), cmd('file.exportPDF'), '-', cmd('file.exit')]; }],
    ['Edit', 0, function () { return [undoItem('undo', 'Undo'), undoItem('redo', 'Redo'), '-', cmd('edit.cut'), cmd('edit.copy'), cmd('edit.paste'), cmd('edit.duplicate'), cmd('edit.delete'), '-', cmd('edit.selectAll'), cmd('edit.editText')]; }],
    ['View', 0, function () {
      return [cmd('view.taskPane'), cmd('view.rulers'), cmd('view.boundaries'), '-',
        { label: 'Zoom', icon: 'zoom', submenu: function () {
          return ZOOMS.map(function (z) { return { command: 'view.zoom', arg: z / 100, label: z + '%', icon: null, shortcut: '', checked: pct() === z }; })
            .concat(['-', cmd('view.zoomPage'), cmd('view.zoomWidth')]);
        } }, cmd('view.zoomIn'), cmd('view.zoomOut')];
    }],
    ['Insert', 0, function () {
      return [cmd('insert.textBox'), cmd('insert.wordArt'), cmd('insert.clipArt'), cmd('insert.picture'), '-', { label: 'AutoShapes', icon: 'autoshapes', submenu: shapeMenu }, cmd('insert.line'), cmd('insert.arrow')];
    }],
    ['Format', 1, function () {
      return [cmd('format.fontDialog'), '-', cmd('format.fillEffects'), cmd('format.lineStyle'), cmd('format.shadow'), C.has('format.shadowStyle') ? cmd('format.shadowStyle') : null, cmd('format.borderArt'), cmd('format.pageBackground'), '-',
        cmd('wordart.gallery'), cmd('wordart.editText'), cmd('wordart.shape')];
    }],
    ['Tools', 0, function () { return [cmd('tools.spelling'), cmd('tools.sound'), '-', cmd('help.assistant')]; }],
    ['Arrange', 0, function () {
      function sub(ids) { return ids.map(function (i) { return i === '-' ? '-' : cmd('arrange.' + i); }); }
      return [{ label: 'Order', icon: 'order-front', submenu: function () { return sub(['front', 'back', '-', 'forward', 'backward']); } },
        { label: 'Align', icon: 'align-objects', submenu: function () { return sub(['alignLeft', 'alignCenter', 'alignRight', '-', 'alignTop', 'alignMiddle', 'alignBottom']); } },
        { label: 'Rotate or Flip', icon: 'rotate-right', submenu: function () { return sub(['rotateLeft', 'rotateRight', 'rotateReset', '-', 'flipH', 'flipV']); } }];
    }],
    ['Help', 0, function () { return [cmd('help.assistant'), cmd('help.tip'), '-', cmd('help.about')]; }]
  ];
  var barItems = [], openIndex = -1;

  function openMenu(i, byKey) {
    i = (i + MENUS.length) % MENUS.length;
    var a = barItems[i];
    var h = ui.menu(a, MENUS[i][2](), {
      onClose: function () { a.classList.remove('open'); if (openIndex === i) openIndex = -1; },
      onEdge: function (dir) { openMenu(i + dir, true); }
    });
    if (!h.el) return;
    openIndex = i;
    a.classList.add('open');
    if (byKey) h.first();
  }
  function buildMenubar(host) {
    host.appendChild(el('span', { class: 'pj-grip' }));
    MENUS.forEach(function (m, i) {
      var name = m[0], u = m[1];
      var a = el('div', { class: 'pj-menubar-item', role: 'menuitem', 'data-menu': name }, [name.slice(0, u), el('u', { text: name.charAt(u) }), name.slice(u + 1)]);
      a.addEventListener('mousedown', function (e) { if (e.button === 0) openMenu(i); });
      a.addEventListener('mouseenter', function () { if (openIndex >= 0 && openIndex !== i) openMenu(i); });
      barItems.push(a);
      host.appendChild(a);
    });
    // Alt + the underlined letter, and F10
    document.addEventListener('keydown', function (e) {
      if (document.body.classList.contains('pj-modal-open')) return;
      if (e.key === 'F10' && !e.shiftKey && !e.ctrlKey) { e.preventDefault(); openMenu(0, true); return; }
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || /Mac/.test(navigator.platform)) return;
      for (var i = 0; i < MENUS.length; i++) if (MENUS[i][0].charAt(MENUS[i][1]).toLowerCase() === (e.key || '').toLowerCase()) { e.preventDefault(); openMenu(i, true); return; }
    });
  }

  /* =====================================================================================
   * Toolbar controls
   * ===================================================================================== */
  function tipFor(id, text) { var k = shortcutOf(id); return (text || labelOf(id).replace(/\.\.\.$/, '')) + (k ? ' (' + k + ')' : ''); }

  function button(id, opts) {
    opts = opts || {};
    var b = el('div', { class: 'pj-tbtn', role: 'button', 'data-command': id }, ui.icon(opts.icon || iconOf(id) || 'new'));
    b.addEventListener('click', function () {
      if (b.classList.contains('disabled')) return;
      if (opts.run) opts.run(b); else C.run(id, opts.arg);
    });
    updaters.push(function () {
      b.classList.toggle('disabled', opts.enabled ? !opts.enabled() : !C.isEnabled(id));
      b.classList.toggle('checked', opts.checked ? !!opts.checked() : C.isChecked(id));
      b.setAttribute('data-tip', tipFor(id, opts.tip));
    });
    return b;
  }

  /** Color button: the main part applies the last color, the arrow opens the palette. */
  function colorButton(id, key, tip, menuOpts) {
    var ic = ui.icon(iconOf(id) || { fill: 'fill', line: 'line-color', font: 'font-color' }[key]);
    var main = el('div', { class: 'pj-split-main' }, ic), arrow = el('div', { class: 'pj-split-arrow' }, el('i', { class: 'pj-arrow' }));
    var b = el('div', { class: 'pj-split', role: 'button', 'data-command': id }, [main, arrow]);
    function bar() { ic.style.setProperty('--pj-bar', lastColor[key] || '#ffffff'); }
    function apply(c) { lastColor[key] = c; bar(); C.run(id, c); }
    main.addEventListener('click', function () { if (!b.classList.contains('disabled')) apply(lastColor[key]); });
    arrow.addEventListener('mousedown', function (e) {
      if (e.button !== 0 || b.classList.contains('disabled')) return;
      var o = menuOpts();
      o.onPick = apply;
      ui.colorMenu(b, o);
    });
    updaters.push(function () { b.classList.toggle('disabled', !C.isEnabled(id)); b.setAttribute('data-tip', tip); });
    bar();
    // the menu entry for a toolbar that is too narrow (the plain command without a color would remove the fill or line)
    b.pjMenuItem = function () { return cmd(id, { run: function () { apply(lastColor[key]); } }); };
    return b;
  }
  function selColor(key) {
    var v = S.value(key);
    if (v === null) return null;
    if (key === 'color') return v;
    if (key === 'stroke') return v ? v.color : undefined;
    return v ? (v.type === 'solid' ? v.color : v.type === 'none' ? null : undefined) : undefined;
  }

  /**
   * Combo box. It has no real input field, thus the page text editor never loses the focus:
   * while the list is open, the popup layer sends the typed keys to the combo.
   * o: { id, width, listWidth, tip, enabled(), text(), items() -> [{ heading } | { label, value, css }], pick(value), typed(text), filter:true }
   */
  function combo(o) {
    var field = el('div', { class: 'pj-combo-text' }), arrow = el('div', { class: 'pj-combo-arrow' }, el('i', { class: 'pj-arrow' }));
    var box = el('div', { class: 'pj-combo', id: o.id, role: 'combobox', 'data-tip': o.tip, style: { width: o.width + 'px' } }, [field, arrow]);
    var h = null;

    function open() {
      var all = o.items(), cur = o.text(), typed = null, rows = [], hot = -1;
      var list = el('div', { class: 'pj-combo-list pj-scroller', style: { width: (o.listWidth || o.width) + 'px' } });
      function setHot(i, scroll) {
        if (rows[hot]) rows[hot].node.classList.remove('hot');
        hot = i;
        if (rows[hot]) { rows[hot].node.classList.add('hot'); if (scroll) rows[hot].node.scrollIntoView({ block: scroll }); ui.hoverStatus(rows[hot].label); }
      }
      function paint() {
        field.textContent = '';
        if (typed === null) field.appendChild(el('span', { class: 'sel', text: cur || '\u00a0' }));
        else { field.appendChild(document.createTextNode(typed)); field.appendChild(el('span', { class: 'caret' })); }
      }
      function fill() {
        list.innerHTML = ''; rows = []; hot = -1;
        var q = o.filter && typed ? typed.toLowerCase() : '', head = null, starts = -1, exact = -1;
        all.forEach(function (it) {
          if (it.heading) { head = it.heading; return; }
          if (q && it.label.toLowerCase().indexOf(q) < 0) return;
          if (head) { list.appendChild(el('div', { class: 'pj-combo-head', text: head })); head = null; }
          var i = rows.length, node = el('div', { class: 'pj-combo-item' + (o.filter ? ' tall' : '') + (it.label === cur ? ' current' : ''), 'data-value': it.value }, el('span', { text: it.label, style: it.css ? { fontFamily: it.css } : null }));
          if (it.label === cur) exact = i;
          if (q && starts < 0 && it.label.toLowerCase().indexOf(q) === 0) starts = i;
          node.addEventListener('mousemove', function () { if (hot !== i) setHot(i); });
          node.addEventListener('click', function () { choose(it.value); });
          rows.push({ node: node, value: it.value, label: it.label });
          list.appendChild(node);
        });
        if (!rows.length) list.appendChild(el('div', { class: 'pj-combo-none', text: 'No match' }));
        if (q) setHot(starts >= 0 ? starts : (rows.length ? 0 : -1), 'nearest');
        else if (typed === null && exact >= 0) setHot(exact, 'center');
      }
      function choose(v) { h.close(); o.pick(v); }
      box.classList.add('open');
      h = ui.popup(box, list, {
        onClose: function () { h = null; box.classList.remove('open'); ui.hoverStatus(null); update(); },
        onKey: function (e) {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (rows.length) setHot(hot < 0 ? 0 : U.clamp(hot + (e.key === 'ArrowDown' ? 1 : -1), 0, rows.length - 1), 'nearest');
            if (!o.filter) typed = null;
            return true;
          }
          if (e.key === 'Enter' || e.key === 'Tab') {
            if (typed !== null && o.typed) { var t = typed; h.close(); o.typed(t); }
            else if (rows[hot]) choose(rows[hot].value); else h.close();
            return true;
          }
          if (e.key === 'Backspace') { typed = typed === null ? '' : typed.slice(0, -1); paint(); if (o.filter) fill(); return true; }
          if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { typed = (typed || '') + e.key; paint(); if (o.filter) fill(); else setHot(-1); return true; }
          return false;
        }
      });
      paint();
      fill();
    }
    box.addEventListener('mousedown', function (e) {
      if (e.button !== 0 || box.classList.contains('disabled') || ui.wasClosed(box)) return;
      open();
    });
    function update() {
      box.classList.toggle('disabled', !o.enabled());
      if (!h) field.textContent = o.enabled() ? (o.text() || '') : '';
    }
    updaters.push(update);
    return box;
  }

  function sep() { return el('span', { class: 'pj-tsep' }); }

  /** Puts controls in a toolbar with a grip at the start and the round "options" cap at the end. */
  function toolbar(id, name, controls) {
    var body = el('div', { class: 'pj-toolbar-body' }, controls);
    var cap = el('div', { class: 'pj-toolbar-cap', 'data-tip': 'Toolbar Options' }, el('i', { class: 'pj-arrow' }));
    var bar = el('div', { class: 'pj-toolbar', id: id, role: 'toolbar', 'aria-label': name }, [el('span', { class: 'pj-grip' }), body, cap]);
    cap.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      // Buttons that do not fit go to the menu.
      var items = [];
      controls.forEach(function (n) {
        var cid = n.getAttribute('data-command');
        if (cid && n.offsetTop > body.offsetTop + 12) items.push(n.pjMenuItem ? n.pjMenuItem() : cmd(cid));
      });
      if (items.length) items.push('-');
      ui.menu(cap, items.concat(toolbarToggles()));
    });
    return bar;
  }

  var BARS = [['Standard', 'pj-tb-standard'], ['Formatting', 'pj-tb-formatting'], ['Objects', 'pj-objectbar']];
  function barVisible(b) { var n = document.getElementById(b[1]); return !!n && !n.classList.contains('hidden'); }
  function toggleBar(b, on) { var n = document.getElementById(b[1]); if (n) n.classList.toggle('hidden', !(on === undefined ? !barVisible(b) : on)); }
  function toolbarToggles() {
    return BARS.map(function (b) { return { label: b[0], checked: barVisible(b), run: function () { C.run('view.toolbars', b[0]); } }; });
  }
  C.register('view.toolbars', { label: 'Toolbars', checked: function () { return BARS.every(barVisible); }, run: function (name) {
    // arg: 'Standard' | 'Formatting' | 'Objects'. No argument: all of them.
    var any = BARS.some(barVisible);
    BARS.forEach(function (b) { if (!name) toggleBar(b, !any); else if (b[0] === name) toggleBar(b); });
  } });

  function buildToolbars(host) {
    host.appendChild(toolbar('pj-tb-standard', 'Standard', [
      button('file.new'), button('file.print'), button('file.exportPNG'), sep(),
      button('edit.cut'), button('edit.copy'), button('edit.paste'), sep(),
      button('edit.undo'), button('edit.redo'), sep(),
      button('arrange.front'), button('arrange.back'), button('arrange.rotateLeft'), button('arrange.rotateRight'), sep(),
      combo({ id: 'pj-combo-zoom', width: 86, listWidth: 100, tip: 'Zoom',
        enabled: function () { return C.isEnabled('view.zoom'); }, text: function () { return pct() + '%'; },
        items: function () {
          return [{ label: 'Whole Page', value: 'page' }, { label: 'Page Width', value: 'width' }].concat(ZOOMS.slice().reverse().map(function (z) { return { label: z + '%', value: z / 100 }; }));
        },
        pick: function (v) { if (v === 'page') C.run('view.zoomPage'); else if (v === 'width') C.run('view.zoomWidth'); else C.run('view.zoom', v); },
        typed: function (t) { var n = parseFloat(t); if (n > 0) C.run('view.zoom', U.clamp(n, 10, 800) / 100); } }),
      button('view.zoomOut'), button('view.zoomIn'), sep(),
      button('help.ask', { icon: 'help' })
    ]));

    host.appendChild(toolbar('pj-tb-formatting', 'Formatting', [
      combo({ id: 'pj-combo-font', width: 152, listWidth: 250, tip: 'Font', filter: true,
        enabled: function () { return C.isEnabled('format.font'); }, text: function () { return S.value('font') || ''; },
        items: fontItems, pick: function (v) { C.run('format.font', v); } }),
      combo({ id: 'pj-combo-size', width: 52, listWidth: 60, tip: 'Font Size',
        enabled: function () { return C.isEnabled('format.size'); }, text: function () { var v = S.value('size'); return v ? String(U.round(v, 1)) : ''; },
        items: function () { return PJ.FONT_SIZES.map(function (n) { return { label: String(n), value: n }; }); },
        pick: function (v) { C.run('format.size', v); }, typed: function (t) { C.run('format.size', t); } }), sep(),
      button('format.bold'), button('format.italic'), button('format.underline'), sep(),
      button('format.alignLeft'), button('format.alignCenter'), button('format.alignRight'), button('format.alignJustify'), sep(),
      button('format.shrink'), button('format.grow'), sep(),
      colorButton('format.fill', 'fill', 'Fill Color', function () {
        return { value: selColor('fill'), allowNone: true, noneLabel: 'No Fill', extra: [{ label: 'Fill Effects...', run: function () { C.run('format.fillEffects'); } }] };
      }),
      colorButton('format.line', 'line', 'Line Color', function () {
        return { value: selColor('stroke'), allowNone: true, noneLabel: 'No Line', extra: C.has('format.lineStyle') ? [{ label: 'Line Style...', run: function () { C.run('format.lineStyle'); } }] : [] };
      }),
      colorButton('format.fontColor', 'font', 'Font Color', function () { return { value: selColor('color') }; }), sep(),
      button('format.lineStyle'), button('format.shadow'), button('format.borderArt')
    ]));
    host.addEventListener('contextmenu', function (e) { e.preventDefault(); ui.menu({ x: e.clientX, y: e.clientY }, toolbarToggles()); });
  }

  function fontItems() {
    var out = [], cats = PJ.fonts.categories.slice().sort(function (a, b) { return (a === 'System') - (b === 'System'); });
    cats.forEach(function (c) {
      out.push({ heading: c === 'System' ? 'System Fonts' : c });
      PJ.fonts.list.forEach(function (f) { if (f.category === c) out.push({ label: f.name, value: f.name, css: PJ.fonts.css(f.name) }); });
    });
    return out;
  }

  /* =====================================================================================
   * Objects toolbar (left edge)
   * ===================================================================================== */
  function toolIs(test) {
    return function () {
      var t = PJ.stage && PJ.stage.tool ? PJ.stage.tool() : null;
      if (!t || t === 'select') return test(null);
      return !!t.insert && test(t.insert);
    };
  }
  var OVAL = /^(ellipse|oval|circle)$/, RECT = /^(rect|rectangle)$/;
  function buildObjectbar(host) {
    [el('span', { class: 'pj-grip' }),
      button('tool.select', { checked: toolIs(function (o) { return !o && !!PJ.stage; }) }),
      button('insert.textBox', { checked: toolIs(function (o) { return !!o && o.type === 'text'; }) }),
      button('insert.wordArt', { tip: 'Insert WordJam' }), button('insert.picture', { tip: 'Picture From File' }), button('insert.clipArt', { tip: 'Clip Art' }), sep(),
      button('insert.line', { checked: toolIs(function (o) { return !!o && o.type === 'line' && !o.arrowEnd && !o.arrowStart; }) }),
      button('insert.arrow', { checked: toolIs(function (o) { return !!o && o.type === 'line' && !!(o.arrowEnd || o.arrowStart); }) }),
      button('insert.ellipse', { checked: toolIs(function (o) { return !!o && o.type === 'shape' && OVAL.test(o.shape); }) }),
      button('insert.rect', { checked: toolIs(function (o) { return !!o && o.type === 'shape' && RECT.test(o.shape); }) }),
      shapesButton(), sep(),
      button('format.borderArt')
    ].forEach(function (n) { host.appendChild(n); });
    host.addEventListener('contextmenu', function (e) { e.preventDefault(); ui.menu({ x: e.clientX, y: e.clientY }, toolbarToggles()); });
  }
  function shapesButton() {
    var b = el('div', { class: 'pj-tbtn flyout', role: 'button', 'data-tip': 'AutoShapes', 'data-command': 'insert.shape' }, ui.icon('autoshapes'));
    b.addEventListener('mousedown', function (e) { if (e.button === 0 && !b.classList.contains('disabled')) shapeFlyout(b); });
    var active = toolIs(function (o) { return !!o && o.type === 'shape' && !OVAL.test(o.shape) && !RECT.test(o.shape); });
    updaters.push(function () { b.classList.toggle('checked', active()); b.classList.toggle('disabled', !C.isEnabled('insert.shape')); });
    return b;
  }

  /* =====================================================================================
   * Title bar
   * ===================================================================================== */
  function buildTitlebar(host) {
    var text = el('span', { class: 'pj-title-text' });
    var max = el('div', { class: 'pj-capbtn max', role: 'button', 'data-tip': 'Maximize', onclick: toggleFull });
    [el('span', { class: 'pj-title-icon' }, ui.icon('app')), text,
      el('div', { class: 'pj-capbtn min', role: 'button', 'data-tip': 'Minimize', onclick: minimize }), max,
      el('div', { class: 'pj-capbtn close', role: 'button', 'data-tip': 'Close', onclick: function () { C.run('file.exit'); } })].forEach(function (n) { host.appendChild(n); });
    host.addEventListener('dblclick', function (e) { if (!e.target.closest('.pj-capbtn')) toggleFull(); });
    document.addEventListener('fullscreenchange', function () {
      var on = !!document.fullscreenElement;
      max.classList.toggle('restore', on);
      max.setAttribute('data-tip', on ? 'Restore Down' : 'Maximize');
    });
    function paint() { var t = 'Publication' + pubNumber + ' - ' + PJ.APP_NAME; text.textContent = t; document.title = t; }
    paint();
    PJ.bus.on('publication:new', function () { pubNumber++; paint(); });
  }
  function toggleFull() {
    function no() { ui.status('This window is already as big as it gets'); }
    try {
      var root = document.documentElement, p;
      if (document.fullscreenElement) p = document.exitFullscreen();
      else if (root.requestFullscreen && document.fullscreenEnabled) p = root.requestFullscreen();
      else no();
      if (p && p.catch) p.catch(no);
    } catch (e) { no(); }
  }

  /** Minimize: there is a very empty desktop behind the program. The task bar button brings it back. */
  function minimize() {
    var desk = el('div', { class: 'pj-desktop' }), sel = null;
    function shortcut(name, big, open) {
      var n = el('div', { class: 'pj-desk-icon' }, [big, el('span', { text: name })]);
      n.addEventListener('mousedown', function (e) { e.stopPropagation(); if (sel) sel.classList.remove('selected'); sel = n; n.classList.add('selected'); });
      n.addEventListener('dblclick', open);
      return n;
    }
    function large(name) { var i = ui.icon(name); i.firstChild.setAttribute('width', 32); i.firstChild.setAttribute('height', 32); return i; }
    function restore() { desk.remove(); clearInterval(t); document.removeEventListener('keydown', noKeys, true); }
    // The page cannot be seen now: a shortcut such as Delete must not change it.
    function noKeys(e) { if (!document.body.classList.contains('pj-modal-open') && !/^F\d+$/.test(e.key)) { e.stopImmediatePropagation(); if (e.key === 'Enter') restore(); } }
    document.addEventListener('keydown', noKeys, true);
    var clock = el('span', { class: 'pj-desk-clock' });
    function tick() { clock.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
    var t = setInterval(tick, 5000);
    tick();
    var go = el('div', { class: 'pj-desk-go', text: 'begin' });
    go.addEventListener('mousedown', function () {
      ui.menu(go, [{ label: 'PaperJam Publisher 2005', icon: 'app', run: restore }, { label: 'All Programs', icon: 'open', submenu: [{ label: 'PaperJam Publisher 2005', icon: 'app', run: restore }, { label: '(That is all of them)', disabled: true }] }, '-', { label: 'Turn Off Computer', icon: 'exit', run: function () { C.run('file.exit'); } }]);
    });
    desk.addEventListener('mousedown', function () { if (sel) sel.classList.remove('selected'); sel = null; });
    desk.appendChild(el('div', { class: 'pj-desk-icons' }, [
      shortcut('PaperJam Publisher 2005', large('app'), restore),
      shortcut('Homework', large('open'), function () { ui.alert('This folder is empty. You were making a poster instead.', { title: 'Homework', icon: 'info' }); }),
      shortcut('poster FINAL final v2', large('picture'), restore)]));
    desk.appendChild(el('div', { class: 'pj-desk-bar' }, [go,
      el('div', { class: 'pj-desk-task', onclick: restore }, [ui.icon('app'), el('span', { class: 'pj-desk-name', text: document.title })]), clock]));
    ui.keepFocus(desk);
    document.getElementById('pj-overlays').appendChild(desk);
  }

  /* =====================================================================================
   * Status bar
   * ===================================================================================== */
  function buildStatusbar(host) {
    var pos = el('span'), size = el('span'), zm = el('span'), pt = null;
    [el('div', { class: 'pj-status-field pj-status-msg' }),
      el('div', { class: 'pj-status-field pj-status-page', 'data-tip': 'Page 1 of 1. It is a one page kind of program.' }, el('span', { class: 'pj-pagetab', text: '1' })),
      el('div', { class: 'pj-status-field pj-status-pos', 'data-tip': 'Object Position' }, [ui.icon('position'), pos]),
      el('div', { class: 'pj-status-field pj-status-size', 'data-tip': 'Object Size' }, [ui.icon('size'), size]),
      el('div', { class: 'pj-status-field pj-status-zoom', 'data-tip': 'Zoom' }, zm),
      el('div', { class: 'pj-status-corner' })].forEach(function (n) { host.appendChild(n); });
    function n(v) { return (v / PJ.DPI).toFixed(3); }
    function paint() {
      var objs = S.objects(), b = null;
      if (objs.length === 1) b = objs[0];
      else if (objs.length > 1) {
        var bs = objs.map(U.bounds), x0 = Math.min.apply(null, bs.map(function (q) { return q.x; })), y0 = Math.min.apply(null, bs.map(function (q) { return q.y; }));
        b = { x: x0, y: y0, w: Math.max.apply(null, bs.map(function (q) { return q.x + q.w; })) - x0, h: Math.max.apply(null, bs.map(function (q) { return q.y + q.h; })) - y0 };
      }
      pos.textContent = b ? n(b.x) + ', ' + n(b.y) + ' in.' : pt ? n(pt.x) + ', ' + n(pt.y) + ' in.' : '';
      size.textContent = b ? n(b.w) + ' x ' + n(b.h) + ' in.' : '';
      zm.textContent = pct() + '%';
    }
    updaters.push(paint);
    PJ.bus.on('pointer:move', function (p) { pt = p; if (!S.count()) paint(); });
    ui.status('');
  }

  /* ===================================================================================== */
  PJ.bus.on('app:init', function () {
    [['pj-titlebar', buildTitlebar], ['pj-menubar', buildMenubar], ['pj-toolbars', buildToolbars], ['pj-objectbar', buildObjectbar], ['pj-statusbar', buildStatusbar]].forEach(function (x) {
      var host = document.getElementById(x[0]);
      if (!host) return;
      ui.keepFocus(host);
      x[1](host);
      // The command name goes to the status bar while the mouse is over a button.
      host.addEventListener('mouseover', function (e) { var t = e.target.closest('.pj-tbtn, .pj-split'); if (t) ui.hoverStatus((t.getAttribute('data-tip') || '').replace(/ \([^)]*\)$/, '')); });
      host.addEventListener('mouseout', function (e) { if (e.target.closest('.pj-tbtn, .pj-split')) ui.hoverStatus(null); });
    });
    refresh();
  });
})();
