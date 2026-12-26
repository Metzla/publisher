/*
 * PaperJam Publisher 2005 : command registry, keyboard shortcuts, and the standard commands
 * that only need the document model.
 *
 *   PJ.commands.register('edit.undo', {
 *     label: 'Undo',                 // menu text. Can be a function that returns the text.
 *     shortcut: 'Ctrl+Z',            // optional. 'Ctrl+Shift+Z', 'Delete', 'F1'. Ctrl also matches Cmd on a Mac.
 *     icon: 'undo',                  // optional icon name (the UI owns the icon set)
 *     enabled: function () {...},    // optional, default true
 *     checked: function () {...},    // optional, for toggle commands
 *     whileTyping: false,            // optional: the shortcut also works when focus is in a text field
 *     run: function (arg) {...}
 *   });
 *   PJ.commands.run('edit.undo');    // does nothing (returns false) if not registered or not enabled
 *
 * Menus and toolbars are built from command ids. A command that is not registered shows as disabled,
 * thus a UI item can exist before its feature exists.
 *
 * Event: 'command:run' { id, arg } after each run. 'commands:changed' when a command is registered.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var bus = PJ.bus, D = PJ.doc, S = PJ.sel;
  var cmds = {};

  function normShortcut(s) {
    return s.toLowerCase().replace(/\s+/g, '').split('+').sort().join('+');
  }
  function eventShortcut(e) {
    var parts = [];
    if (e.ctrlKey || e.metaKey) parts.push('ctrl');
    if (e.shiftKey) parts.push('shift');
    if (e.altKey) parts.push('alt');
    var k = e.key;
    if (!k || k === 'Control' || k === 'Shift' || k === 'Alt' || k === 'Meta') return null;
    // With Shift held, the bracket keys give '{' and '}': use the physical key.
    if (e.code === 'BracketLeft') k = '[';
    if (e.code === 'BracketRight') k = ']';
    if (k === ' ') k = 'space';
    if (k === '+') k = 'plus';
    parts.push(k.toLowerCase());
    return parts.sort().join('+');
  }
  function isTyping(target) {
    if (!target || !target.tagName) return false;
    var t = target.tagName;
    return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || target.isContentEditable;
  }

  PJ.commands = {
    register: function (id, def) {
      def.id = id;
      cmds[id] = def;
      bus.emit('commands:changed', { id: id });
      return def;
    },
    get: function (id) { return cmds[id] || null; },
    has: function (id) { return !!cmds[id]; },
    list: function () { return Object.keys(cmds); },
    label: function (id) {
      var c = cmds[id];
      if (!c) return id;
      return typeof c.label === 'function' ? c.label() : (c.label || id);
    },
    isEnabled: function (id) {
      var c = cmds[id];
      if (!c) return false;
      try { return c.enabled ? !!c.enabled() : true; } catch (e) { return false; }
    },
    isChecked: function (id) {
      var c = cmds[id];
      try { return !!(c && c.checked && c.checked()); } catch (e) { return false; }
    },
    run: function (id, arg) {
      var c = cmds[id];
      if (!c || !PJ.commands.isEnabled(id)) return false;
      try { c.run(arg); } catch (e) { console.error('[PJ.commands] "' + id + '" failed', e); return false; }
      bus.emit('command:run', { id: id, arg: arg });
      return true;
    }
  };

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented) return;
    var sc = eventShortcut(e);
    if (!sc) return;
    var typing = isTyping(e.target);
    for (var id in cmds) {
      var c = cmds[id];
      if (!c.shortcut) continue;
      var list = Array.isArray(c.shortcut) ? c.shortcut : [c.shortcut];
      for (var i = 0; i < list.length; i++) {
        if (normShortcut(list[i]) !== sc) continue;
        if (typing && !c.whileTyping) return;
        if (document.querySelector('.pj-modal-open') && !c.whileModal) return; // a modal dialog is open
        e.preventDefault();
        PJ.commands.run(id);
        return;
      }
    }
  });

  /* =====================================================================================
   * Standard commands (document model only)
   * ===================================================================================== */
  var R = PJ.commands.register;
  function hasSel() { return S.count() > 0; }
  function selHas(key) {
    return function () { return S.objects().some(function (o) { return PJ.types.supports(o.type, key); }); };
  }

  /* ----- Edit ----- */
  R('edit.undo', { label: 'Undo', shortcut: 'Ctrl+Z', icon: 'undo', enabled: D.canUndo, run: D.undo });
  R('edit.redo', { label: 'Redo', shortcut: ['Ctrl+Y', 'Ctrl+Shift+Z'], icon: 'redo', enabled: D.canRedo, run: D.redo });
  R('edit.cut', { label: 'Cut', shortcut: 'Ctrl+X', icon: 'cut', enabled: hasSel, run: function () { D.cut(); } });
  R('edit.copy', { label: 'Copy', shortcut: 'Ctrl+C', icon: 'copy', enabled: hasSel, run: function () { D.copy(); } });
  R('edit.paste', { label: 'Paste', shortcut: 'Ctrl+V', icon: 'paste', enabled: D.canPaste, run: function () { D.paste(); } });
  R('edit.duplicate', { label: 'Duplicate', shortcut: 'Ctrl+D', enabled: hasSel, run: function () { D.duplicate(); } });
  R('edit.delete', { label: 'Delete Object', shortcut: 'Delete', icon: 'delete', enabled: hasSel, run: function () { D.remove(); } });
  // Backspace deletes objects too (it is the Delete key on a Mac keyboard). Exception: one selected box
  // that has text. There the user most probably wants to correct a typing error, thus it opens the text editor.
  R('edit.backspace', { label: 'Delete Object', shortcut: 'Backspace', enabled: hasSel, run: function () {
    var one = S.one();
    if (one && typeof one.text === 'string' && one.text && one.type !== 'wordart' && PJ.stage && PJ.stage.startTextEdit) {
      PJ.stage.startTextEdit(one.id, { selectAll: false });
      return;
    }
    D.remove();
  } });
  R('edit.selectAll', { label: 'Select All', shortcut: 'Ctrl+A', enabled: function () { return D.objects().length > 0; }, run: S.all });
  R('edit.deselect', { label: 'Deselect', shortcut: 'Escape', enabled: hasSel, run: S.clear });

  /* ----- Format: text ----- */
  function toggle(key, label) {
    return {
      label: label, icon: key, enabled: selHas(key),
      checked: function () { return S.value(key) === true; },
      run: function () { S.apply((function () { var p = {}; p[key] = S.value(key) !== true; return p; })(), label); }
    };
  }
  var bold = toggle('bold', 'Bold'); bold.shortcut = 'Ctrl+B'; R('format.bold', bold);
  var italic = toggle('italic', 'Italic'); italic.shortcut = 'Ctrl+I'; R('format.italic', italic);
  var underline = toggle('underline', 'Underline'); underline.shortcut = 'Ctrl+U'; R('format.underline', underline);

  ['left', 'center', 'right', 'justify'].forEach(function (a) {
    var name = a.charAt(0).toUpperCase() + a.slice(1);
    R('format.align' + name, {
      label: a === 'justify' ? 'Justify' : 'Align Text ' + name, icon: 'align-' + a,
      shortcut: { left: 'Ctrl+L', center: 'Ctrl+E', right: 'Ctrl+R', justify: 'Ctrl+J' }[a],
      enabled: selHas('align'),
      checked: function () { return S.value('align') === a; },
      run: function () { S.apply({ align: a }, 'Align Text'); }
    });
  });

  // Commands with an argument. The UI calls PJ.commands.run('format.font', 'Bangers').
  R('format.font', { label: 'Font', enabled: selHas('font'), run: function (name) { if (name) S.apply({ font: name }, 'Font'); } });
  R('format.size', { label: 'Font Size', enabled: selHas('size'), run: function (pt) { pt = parseFloat(pt); if (pt > 0) S.apply({ size: PJ.util.clamp(pt, 4, 999) }, 'Font Size'); } });
  R('format.grow', { label: 'Increase Font Size', shortcut: 'Ctrl+]', icon: 'grow', enabled: selHas('size'), run: function () { stepSize(1); } });
  R('format.shrink', { label: 'Decrease Font Size', shortcut: 'Ctrl+[', icon: 'shrink', enabled: selHas('size'), run: function () { stepSize(-1); } });
  var SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72, 96, 120, 144, 200, 288];
  PJ.FONT_SIZES = SIZES;
  function stepSize(dir) {
    var ids = S.objects().filter(function (o) { return PJ.types.supports(o.type, 'size'); }).map(function (o) { return o.id; });
    D.update(ids, function (o) {
      var cur = o.size || 12, next = cur, i;
      if (dir > 0) { for (i = 0; i < SIZES.length; i++) if (SIZES[i] > cur) { next = SIZES[i]; break; } }
      else { for (i = SIZES.length - 1; i >= 0; i--) if (SIZES[i] < cur) { next = SIZES[i]; break; } }
      return { size: next };
    }, { label: 'Font Size' });
  }
  R('format.fontColor', { label: 'Font Color', icon: 'font-color', enabled: selHas('color'), run: function (color) { if (color) S.apply({ color: color }, 'Font Color'); } });

  /* ----- Format: fill, line, shadow (arg: a Fill / stroke / shadow object, a color string, or null) ----- */
  R('format.fill', { label: 'Fill Color', icon: 'fill', enabled: selHas('fill'), run: function (fill) {
    if (typeof fill === 'string') fill = PJ.paint.solid(fill);
    S.apply({ fill: fill || null }, 'Fill');
  } });
  R('format.line', { label: 'Line Color', icon: 'line-color', enabled: selHas('stroke'), run: function (arg) {
    // arg: null = no line, '#rrggbb' = change the color only, { color, width, dash } = merge
    var none = arg === null || arg === undefined;
    var ids = S.objects().filter(function (o) {
      // "No Line" on a line object would make it invisible: skip line objects for that choice.
      if (none && (PJ.types.get(o.type) || {}).isLine) return false;
      return PJ.types.supports(o.type, 'stroke');
    }).map(function (o) { return o.id; });
    if (!ids.length) return;
    D.update(ids, function (o) {
      if (none) return { stroke: null };
      var cur = o.stroke || { color: '#000000', width: 1, dash: 'solid' };
      var next = typeof arg === 'string' ? { color: arg } : arg;
      return { stroke: PJ.util.assign(PJ.util.clone(cur), next) };
    }, { label: 'Line' });
  } });
  R('format.shadow', { label: 'Shadow', icon: 'shadow', enabled: selHas('shadow'),
    checked: function () { return !!S.value('shadow'); },
    run: function (arg) {
      // no arg = toggle a standard shadow. null = remove. object = set.
      if (arg === undefined) arg = S.objects().some(function (o) { return o.shadow; }) ? null : { dx: 5, dy: 5, color: '#808080', opacity: 1 };
      S.apply({ shadow: arg }, 'Shadow');
    } });

  /* ----- Arrange ----- */
  [['front', 'Bring to Front', 'Ctrl+Shift+]'], ['back', 'Send to Back', 'Ctrl+Shift+['], ['forward', 'Bring Forward', null], ['backward', 'Send Backward', null]].forEach(function (a) {
    R('arrange.' + a[0], { label: a[1], icon: 'order-' + a[0], shortcut: a[2] || undefined, enabled: hasSel, run: function () { D.reorder(null, a[0]); } });
  });

  // Align objects. One object aligns to the page. Two or more align to the bounds of the selection.
  function alignCmd(mode, label) {
    R('arrange.align' + mode, { label: label, icon: 'obj-align-' + mode.toLowerCase(), enabled: hasSel, run: function () {
      var objs = S.objects(), page = D.page(), ref;
      if (objs.length === 1) ref = { x: 0, y: 0, w: page.w, h: page.h };
      else {
        var bs = objs.map(PJ.util.bounds);
        var x0 = Math.min.apply(null, bs.map(function (b) { return b.x; })), y0 = Math.min.apply(null, bs.map(function (b) { return b.y; }));
        var x1 = Math.max.apply(null, bs.map(function (b) { return b.x + b.w; })), y1 = Math.max.apply(null, bs.map(function (b) { return b.y + b.h; }));
        ref = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      }
      D.update(null, function (o) {
        var b = PJ.util.bounds(o), dx = 0, dy = 0;
        if (mode === 'Left') dx = ref.x - b.x;
        if (mode === 'Center') dx = ref.x + ref.w / 2 - (b.x + b.w / 2);
        if (mode === 'Right') dx = ref.x + ref.w - (b.x + b.w);
        if (mode === 'Top') dy = ref.y - b.y;
        if (mode === 'Middle') dy = ref.y + ref.h / 2 - (b.y + b.h / 2);
        if (mode === 'Bottom') dy = ref.y + ref.h - (b.y + b.h);
        return { x: Math.round(o.x + dx), y: Math.round(o.y + dy) };
      }, { label: label });
    } });
  }
  alignCmd('Left', 'Align Left'); alignCmd('Center', 'Align Center'); alignCmd('Right', 'Align Right');
  alignCmd('Top', 'Align Top'); alignCmd('Middle', 'Align Middle'); alignCmd('Bottom', 'Align Bottom');

  function rotateBy(deg, label) {
    return function () {
      D.update(null, function (o) { return { rot: (((o.rot || 0) + deg) % 360 + 360) % 360 }; }, { label: label });
    };
  }
  R('arrange.rotateLeft', { label: 'Rotate Left 90\u00b0', icon: 'rotate-left', enabled: hasSel, run: rotateBy(-90, 'Rotate') });
  R('arrange.rotateRight', { label: 'Rotate Right 90\u00b0', icon: 'rotate-right', enabled: hasSel, run: rotateBy(90, 'Rotate') });
  R('arrange.rotateReset', { label: 'Remove Rotation', enabled: function () { return S.objects().some(function (o) { return o.rot; }); },
    run: function () { D.update(null, { rot: 0 }, { label: 'Rotate' }); } });
  R('arrange.flipH', { label: 'Flip Horizontal', icon: 'flip-h', enabled: hasSel, run: function () { D.update(null, function (o) { return { flipH: !o.flipH }; }, { label: 'Flip' }); } });
  R('arrange.flipV', { label: 'Flip Vertical', icon: 'flip-v', enabled: hasSel, run: function () { D.update(null, function (o) { return { flipV: !o.flipV }; }, { label: 'Flip' }); } });

  // Nudge with the arrow keys (Shift = 10 px).
  [['ArrowLeft', -1, 0], ['ArrowRight', 1, 0], ['ArrowUp', 0, -1], ['ArrowDown', 0, 1]].forEach(function (k) {
    [1, 10].forEach(function (step) {
      R('arrange.nudge' + k[0].slice(5) + (step > 1 ? 'Big' : ''), {
        label: 'Nudge', shortcut: (step > 1 ? 'Shift+' : '') + k[0], enabled: hasSel,
        run: function () { D.update(null, function (o) { return { x: o.x + k[1] * step, y: o.y + k[2] * step }; }, { label: 'Nudge' }); }
      });
    });
  });
})();
