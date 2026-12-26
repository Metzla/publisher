/*
 * PaperJam Publisher 2005 : PJ.ui, the shared window toolkit (dialogs, menus, color popup, task pane, status, tooltips).
 * The icon drawings are in js/ui/icons.js. The title bar, menu bar, toolbars, and status bar are in js/ui/chrome.js.
 * The program dialogs (New, Page Setup, Font, About, ...) are in js/ui/dialogs.js. The look is in css/xp.css.
 *
 * The public API is described in the contract and in dev/ui-stub.js. More functions for the chrome itself:
 *   PJ.ui.popup(anchor, element, opts) -> { close() }    low level popup (used by menus, combo boxes, flyouts)
 *   PJ.ui.pickColor(value) -> Promise<color | null>      the "Colors" dialog (js/ui/dialogs.js)
 *   data-tip="text" on any element gives it a yellow tooltip.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util, el = U.el;

  function overlays() {
    return document.getElementById('pj-overlays') || document.body.appendChild(el('div', { id: 'pj-overlays' }));
  }
  function sound(name) { try { if (PJ.sound && PJ.sound.play) PJ.sound.play(name); } catch (e) { /* sound is optional */ } }
  function isField(t) { return !!(t && t.closest && t.closest('input, select, textarea, [contenteditable="true"], [contenteditable=""]')); }

  /** A press on this element does not move the keyboard focus (the page text editor keeps it). */
  function keepFocus(root) {
    root.addEventListener('mousedown', function (e) {
      if (isField(e.target)) return;
      if (e.target.classList && e.target.classList.contains('pj-scroller')) return; // the scroll bar must work
      e.preventDefault();
    });
    return root;
  }

  function icon(name) {
    var s = el('span', { class: 'pj-icon pj-icon-' + name });
    if (PJ.icons) s.innerHTML = PJ.icons.svg(name);
    return s;
  }

  /* =====================================================================================
   * Popups. Root popups close each other. A popup with opts.parent is a child (submenu).
   * ===================================================================================== */
  var popups = [];
  var closedAnchor = null;   // the anchor of a popup that the current mouse press closed

  function closeFrom(i) {
    while (popups.length > i) {
      var p = popups.pop();
      if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
      if (p.onClose) p.onClose();
    }
  }

  /**
   * opts: { side:'below'|'right', parent, onClose, onKey(e) -> true if handled, minWidth }
   * anchor: an element or { x, y } in client coordinates.
   */
  function popup(anchor, node, opts) {
    opts = opts || {};
    var idx = opts.parent ? popups.indexOf(opts.parent) + 1 : 0;
    closeFrom(idx);
    var h = { el: node, anchor: anchor, onClose: opts.onClose, onKey: opts.onKey };
    h.close = function () { var i = popups.indexOf(h); if (i >= 0) closeFrom(i); };
    node.classList.add('pj-popup');
    keepFocus(node);
    node.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    node.style.left = '0px'; node.style.top = '0px';
    overlays().appendChild(node);
    popups.push(h);
    hideTip();

    // A real element gives a rectangle. A point gives an empty rectangle.
    var r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y };
    var vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    if (node.offsetHeight > vh - 8) { node.style.maxHeight = (vh - 8) + 'px'; node.classList.add('pj-scroller'); node.style.overflowY = 'auto'; }
    var w = node.offsetWidth, ht = node.offsetHeight, x, y;
    if (opts.side === 'right') {
      x = r.right - 2; y = r.top - 2;
      if (x + w > vw - 2) x = Math.max(2, r.left - w + 2);
      if (y + ht > vh - 2) y = Math.max(2, vh - ht - 2);
    } else {
      x = r.left; y = r.bottom;
      if (x + w > vw - 2) x = Math.max(2, vw - w - 2);
      if (y + ht > vh - 2) y = r.top - ht >= 2 ? r.top - ht : Math.max(2, vh - ht - 2);
    }
    node.style.left = Math.round(x) + 'px';
    node.style.top = Math.round(y) + 'px';
    return h;
  }
  function closePopups() { closeFrom(0); }

  document.addEventListener('mousedown', function (e) {
    closedAnchor = null;
    if (!popups.length) return;
    for (var i = 0; i < popups.length; i++) if (popups[i].el.contains(e.target)) return;
    var a = popups[0].anchor;
    if (a && a.contains && a.contains(e.target)) closedAnchor = a;
    closePopups();
  }, true);
  document.addEventListener('mouseup', function () { setTimeout(function () { closedAnchor = null; }, 60); }, true);
  window.addEventListener('resize', closePopups);
  window.addEventListener('blur', closePopups);
  window.addEventListener('keydown', function (e) {
    if (!popups.length) return;
    var top = popups[popups.length - 1], handled = false;
    if (top.onKey) handled = top.onKey(e) === true;
    if (!handled && e.key === 'Escape') { top.close(); handled = true; }
    if (!handled && (e.ctrlKey || e.metaKey || /^F\d/.test(e.key)) && !/^(Control|Meta)$/.test(e.key)) { closePopups(); return; }
    // An open menu takes the keyboard.
    if (handled || !isField(e.target) || !top.el.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  /* =====================================================================================
   * Menus
   * ===================================================================================== */
  function firstShortcut(cmd) { return cmd && cmd.shortcut ? (Array.isArray(cmd.shortcut) ? cmd.shortcut[0] : cmd.shortcut) : ''; }

  /** Turns an item description into { label, shortcut, icon, disabled, checked, submenu, run }. */
  function resolve(it) {
    var cmd = it.command ? PJ.commands.get(it.command) : null;
    return {
      label: it.label || (it.command ? PJ.commands.label(it.command) : ''),
      shortcut: it.shortcut !== undefined ? it.shortcut : firstShortcut(cmd),
      icon: it.icon !== undefined ? it.icon : (cmd && cmd.icon) || null,
      iconEl: it.iconEl || null,
      disabled: it.disabled !== undefined ? !!it.disabled : !!(it.command && !PJ.commands.isEnabled(it.command)),
      checked: it.checked !== undefined ? !!it.checked : !!(it.command && PJ.commands.isChecked(it.command)),
      submenu: it.submenu || null,
      run: it.run || (it.command ? function () { PJ.commands.run(it.command, it.arg); } : function () {})
    };
  }

  /** opts: { parent, side, onClose, onEdge(dir), statusText } */
  function buildMenu(anchor, items, opts) {
    opts = opts || {};
    if (typeof items === 'function') items = items();
    var m = el('div', { class: 'pj-menu', role: 'menu' });
    var rows = [], cur = -1, handle, child = null, childRow = -1, timer = null;

    function setCur(i) {
      if (cur === i) return;
      if (rows[cur]) rows[cur].el.classList.remove('hot');
      cur = i;
      if (rows[cur]) {
        rows[cur].el.classList.add('hot');
        hoverStatus(rows[cur].d.label.replace(/\.\.\.$/, ''));
      } else hoverStatus(null);
    }
    function openChild(i, byKey) {
      clearTimeout(timer);
      if (child && childRow === i) { if (byKey) child.first(); return; }
      if (child) child.close();
      var row = rows[i];
      if (!row || !row.d.submenu || row.d.disabled) { child = null; childRow = -1; return; }
      childRow = i;
      child = buildMenu(row.el, row.d.submenu, { parent: handle, side: 'right', onClose: function () { child = null; childRow = -1; row.el.classList.remove('open'); } });
      row.el.classList.add('open');
      if (byKey) child.first();
    }
    function activate(i, byKey) {
      var row = rows[i];
      if (!row || row.d.disabled) return;
      if (row.d.submenu) { openChild(i, byKey); return; }
      closePopups();
      row.d.run();
    }
    function step(dir) {
      if (!rows.length) return;
      setCur(cur < 0 ? (dir > 0 ? 0 : rows.length - 1) : (cur + dir + rows.length) % rows.length);
      rows[cur].el.scrollIntoView({ block: 'nearest' });
    }

    items.forEach(function (it) {
      if (!it) return;
      if (it === '-') { m.appendChild(el('div', { class: 'pj-menu-sep' })); return; }
      if (it.heading) { m.appendChild(el('div', { class: 'pj-menu-head', text: it.heading })); return; }
      var d = resolve(it), i = rows.length;
      var gut = el('span', { class: 'pj-menu-gutter' });
      if (d.iconEl) gut.appendChild(d.iconEl);
      else if (d.icon) gut.appendChild(icon(d.icon));
      else if (d.checked) gut.appendChild(icon('check'));
      var row = el('div', { class: 'pj-menu-item' + (d.disabled ? ' disabled' : '') + (d.checked ? ' checked' : ''), role: 'menuitem', 'data-command': it.command || null }, [
        gut, el('span', { class: 'pj-menu-label', text: d.label }), el('span', { class: 'pj-menu-key', text: d.shortcut || '' }),
        el('span', { class: 'pj-menu-arrow' + (d.submenu ? ' on' : '') })]);
      row.addEventListener('mouseenter', function () {
        setCur(i);
        clearTimeout(timer);
        timer = setTimeout(function () { openChild(i); }, 220);
      });
      row.addEventListener('click', function () { activate(i); });
      rows.push({ el: row, d: d });
      m.appendChild(row);
    });
    m.addEventListener('mouseleave', function () { clearTimeout(timer); if (!child) setCur(-1); else setCur(childRow); });

    handle = popup(anchor, m, {
      parent: opts.parent, side: opts.side,
      onClose: function () { clearTimeout(timer); hoverStatus(null); if (opts.onClose) opts.onClose(); },
      onKey: function (e) {
        switch (e.key) {
          case 'ArrowDown': step(1); return true;
          case 'ArrowUp': step(-1); return true;
          case 'Home': setCur(0); return true;
          case 'End': setCur(rows.length - 1); return true;
          case 'Enter': case ' ': activate(cur, true); return true;
          case 'ArrowRight':
            if (rows[cur] && rows[cur].d.submenu) openChild(cur, true); else edge(1);
            return true;
          case 'ArrowLeft':
            if (opts.parent) handle.close(); else edge(-1);
            return true;
        }
        if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
          var k = e.key.toLowerCase();
          for (var n = 1; n <= rows.length; n++) {
            var j = (Math.max(cur, -1) + n + rows.length) % rows.length;
            if (rows[j].d.label.toLowerCase().charAt(0) === k) { setCur(j); break; }
          }
          return true;
        }
        return false;
      }
    });
    function edge(dir) { var root = opts; if (root.onEdge) root.onEdge(dir); else if (opts.parent && opts.parent.edge) opts.parent.edge(dir); }
    handle.edge = edge;
    handle.first = function () { setCur(0); };
    return handle;
  }

  function menu(anchor, items, opts) {
    // A second press on the button that opened the menu only closes it.
    if (anchor && anchor === closedAnchor) { closedAnchor = null; return { close: function () {}, first: function () {} }; }
    return buildMenu(anchor, items, opts);
  }

  /* =====================================================================================
   * Color popup
   * ===================================================================================== */
  var customColors = [];
  function noteColor(c) {
    if (!c || PJ.paint.PALETTE.indexOf(c) >= 0) return;
    customColors = [c].concat(customColors.filter(function (x) { return x !== c; })).slice(0, 8);
  }

  function colorMenu(anchor, opts) {
    opts = opts || {};
    if (anchor && anchor === closedAnchor) { closedAnchor = null; return { close: function () {} }; }
    var value = typeof opts.value === 'string' ? opts.value.toLowerCase() : opts.value;
    var box = el('div', { class: 'pj-colormenu' }), cells = [], cur = -1, h;
    function pick(c) { h.close(); if (opts.onPick) opts.onPick(c); }
    function wide(label, on, fn, ic) {
      var b = el('div', { class: 'pj-colormenu-wide' + (on ? ' checked' : ''), onclick: fn }, [ic ? icon(ic) : null, el('span', { text: label })]);
      return b;
    }
    function grid(colors) {
      return el('div', { class: 'pj-colormenu-grid' }, colors.map(function (c) {
        var cell = el('div', { class: 'pj-colorcell' + (c === value ? ' checked' : ''), 'data-color': c, 'data-tip': c.toUpperCase(), onclick: function () { pick(c); } }, el('span', { style: { background: c } }));
        cells.push(cell);
        return cell;
      }));
    }
    if (opts.allowNone) box.appendChild(wide(opts.noneLabel || 'No Color', value === null, function () { pick(null); }));
    box.appendChild(grid(PJ.paint.PALETTE));
    if (customColors.length) { box.appendChild(el('div', { class: 'pj-menu-sep' })); box.appendChild(grid(customColors)); }
    box.appendChild(el('div', { class: 'pj-menu-sep' }));
    box.appendChild(wide('More Colors...', false, function () {
      h.close();
      PJ.ui.pickColor(value || '#000000').then(function (c) { if (c) { noteColor(c); if (opts.onPick) opts.onPick(c); } });
    }));
    (opts.extra || []).forEach(function (x) { box.appendChild(wide(x.label, false, function () { h.close(); x.run(); })); });
    h = popup(anchor, box, { side: opts.side, onKey: function (e) {
      var d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 8, ArrowUp: -8 }[e.key];
      if (d) {
        if (cells[cur]) cells[cur].classList.remove('hot');
        cur = cur < 0 ? 0 : U.clamp(cur + d, 0, cells.length - 1);
        cells[cur].classList.add('hot');
        return true;
      }
      if (e.key === 'Enter' && cells[cur]) { pick(cells[cur].getAttribute('data-color')); return true; }
      return false;
    } });
    return h;
  }

  /* =====================================================================================
   * Dialogs
   * ===================================================================================== */
  var stack = [];   // open dialogs, top last

  function syncModal() { document.body.classList.toggle('pj-modal-open', stack.some(function (d) { return d.modal; })); }

  function dialog(opts) {
    opts = opts || {};
    closePopups();
    var modal = opts.modal !== false, open = true, resolveResult;
    var result = new Promise(function (r) { resolveResult = r; });
    var lastFocus = document.activeElement;
    var defs = opts.buttons || [{ label: 'OK', value: true, primary: true }];
    var cancelDef = defs.filter(function (b) { return b.cancel; })[0];
    var primaryDef = defs.filter(function (b) { return b.primary; })[0] || (defs.length === 1 ? defs[0] : null);

    var body = el('div', { class: 'pj-dialog-body' });
    if (typeof opts.body === 'string') body.innerHTML = opts.body; else if (opts.body) body.appendChild(opts.body);

    var btns = defs.map(function (b) {
      return el('button', { type: 'button', class: 'pj-btn' + (b === primaryDef ? ' primary' : ''), text: b.label, onclick: function () { press(b); } });
    });
    var closeX = el('button', { type: 'button', class: 'pj-capbtn close', tabindex: '-1', 'aria-label': 'Close', onclick: cancel });
    var bar = el('div', { class: 'pj-dialog-title' }, [el('span', { class: 'pj-dialog-caption', text: opts.title || PJ.APP_NAME }), closeX]);
    var win = el('div', { class: 'pj-dialog ' + (opts.className || ''), role: 'dialog', 'aria-label': opts.title || PJ.APP_NAME }, [
      bar, el('div', { class: 'pj-dialog-inner' }, [body, defs.length ? el('div', { class: 'pj-dialog-buttons' }, btns) : null])]);
    // `width` is the width of the content area with its padding, the same as in dev/ui-stub.js.
    win.style.width = ((opts.width || 360) + 6) + 'px';
    if (opts.height) win.style.minHeight = opts.height + 'px';
    var wrap = el('div', { class: 'pj-dialog-wrap' + (modal ? ' modal' : '') }, [win]);
    wrap.style.zIndex = 9000 + stack.length * 2;

    var api = { el: win, body: body, result: result, close: close, modal: modal };

    function close(value) {
      if (!open) return;
      open = false;
      stack.splice(stack.indexOf(api), 1);
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      syncModal();
      hideTip();
      if (lastFocus && lastFocus !== document.body && document.contains(lastFocus) && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
      if (opts.onClose) opts.onClose(value);
      resolveResult(value);
    }
    function press(b) {
      var v = b.value;
      if (b.onClick) { var r = b.onClick(api); if (r === false) return; if (r !== undefined) v = r; }
      close(v);
    }
    function cancel() { close(cancelDef ? cancelDef.value : undefined); }
    api.key = function (e) {
      if (e.defaultPrevented || e.isComposing) return;
      if (e.key === 'Escape') { e.preventDefault(); cancel(); return; }
      if (e.key === 'Enter' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        var t = e.target;
        if (t.tagName === 'TEXTAREA' || t.isContentEditable || (t.tagName === 'BUTTON' && win.contains(t))) return;
        if (primaryDef) { e.preventDefault(); press(primaryDef); }
        return;
      }
      if (e.key === 'Tab' && modal) {
        var f = focusables();
        if (!f.length) { e.preventDefault(); return; }
        var i = f.indexOf(document.activeElement);
        if (i < 0 || (e.shiftKey && i === 0) || (!e.shiftKey && i === f.length - 1)) { e.preventDefault(); f[i < 0 ? 0 : e.shiftKey ? f.length - 1 : 0].focus(); }
      }
    };
    function focusables() {
      return Array.prototype.filter.call(win.querySelectorAll('input, select, textarea, button, [tabindex]'), function (n) {
        return !n.disabled && n.tabIndex >= 0 && n.offsetWidth > 0;
      });
    }
    if (!modal) win.addEventListener('keydown', function (e) { api.key(e); e.stopPropagation(); });

    // A press beside a modal dialog: the old "ding" and a blinking title bar.
    wrap.addEventListener('mousedown', function (e) {
      if (e.target !== wrap || !modal) return;
      e.preventDefault();
      sound('ding');
      var n = 0, t = setInterval(function () { win.classList.toggle('inactive', n % 2 === 0); if (++n > 5) { clearInterval(t); win.classList.remove('inactive'); } }, 60);
    });
    wrap.addEventListener('contextmenu', function (e) { if (!isField(e.target) && !e.target.closest('.pj-native-menu')) e.preventDefault(); });

    bar.addEventListener('mousedown', function (e) {
      if (e.button !== 0 || closeX.contains(e.target)) return;
      e.preventDefault();
      var dx = e.clientX - win.offsetLeft, dy = e.clientY - win.offsetTop;
      function move(ev) {
        win.style.left = U.clamp(ev.clientX - dx, 60 - win.offsetWidth, window.innerWidth - 60) + 'px';
        win.style.top = U.clamp(ev.clientY - dy, 0, window.innerHeight - 28) + 'px';
      }
      function up() { document.removeEventListener('mousemove', move, true); document.removeEventListener('mouseup', up, true); }
      document.addEventListener('mousemove', move, true);
      document.addEventListener('mouseup', up, true);
    });

    overlays().appendChild(wrap);
    stack.push(api);
    syncModal();
    function center() {
      win.style.left = Math.max(0, Math.round((window.innerWidth - win.offsetWidth) / 2)) + 'px';
      win.style.top = Math.max(0, Math.round((window.innerHeight - win.offsetHeight) * 0.42)) + 'px';
    }
    center();
    if (opts.onShow) { opts.onShow(api); if (open) center(); }
    if (open && !win.contains(document.activeElement)) {
      var first = body.querySelector('[autofocus], input[type="text"], input:not([type]), textarea') || btns[defs.indexOf(primaryDef)] || btns[0];
      if (first) { first.focus({ preventScroll: true }); if (first.select && first.tagName === 'INPUT') first.select(); }
    }
    return api;
  }

  document.addEventListener('keydown', function (e) {
    var top = stack[stack.length - 1];
    if (top && top.modal) top.key(e);
  });

  /* ---------- message boxes ---------- */
  function messageBody(message, iconName) {
    var text = el('div', { class: 'pj-msg-text' });
    if (message && message.nodeType) text.appendChild(message); else text.textContent = message === undefined || message === null ? '' : String(message);
    return el('div', { class: 'pj-msg' }, [
      iconName && PJ.icons && PJ.icons.big[iconName] ? el('div', { class: 'pj-msg-icon', html: PJ.icons.big[iconName] }) : null, text]);
  }
  function messageWidth(message) { var n = String(message && message.nodeType ? message.textContent : message).length; return U.clamp(190 + n * 3, 270, 430); }
  function messageBox(message, iconName, title, buttons) {
    sound(iconName === 'error' ? 'chord' : 'ding');
    return dialog({ title: title || PJ.APP_NAME, className: 'pj-msgbox', width: messageWidth(message), body: messageBody(message, iconName), buttons: buttons }).result;
  }
  function alertBox(message, opts) {
    opts = opts || {};
    return messageBox(message, opts.icon || 'info', opts.title, [{ label: 'OK', value: true, primary: true, cancel: true }]);
  }
  function confirmBox(message, opts) {
    opts = opts || {};
    return messageBox(message, opts.icon || 'question', opts.title, [
      { label: opts.yes || 'Yes', value: true, primary: true }, { label: opts.no || 'No', value: false, cancel: true }]).then(function (v) { return v === true; });
  }
  function promptBox(message, opts) {
    opts = opts || {};
    var input = el('input', { class: 'pj-input', type: 'text', style: { width: '100%' } });
    input.value = opts.value === undefined || opts.value === null ? '' : opts.value;
    return dialog({ title: opts.title, width: 340, body: el('div', { class: 'pj-col' }, [el('div', { text: message }), input]),
      buttons: [{ label: 'OK', value: true, primary: true }, { label: 'Cancel', value: null, cancel: true }] }).result
      .then(function (v) { return v === true ? input.value : null; });
  }

  /* =====================================================================================
   * Task pane
   * ===================================================================================== */
  var panes = {}, order = [], current = null, last = null;
  var taskpane = {
    register: function (id, def) { def.id = id; if (!panes[id]) order.push(id); panes[id] = def; },
    show: function (id) {
      var host = document.getElementById('pj-taskpane'), def = panes[id];
      if (!host || !def) return;
      if (current && panes[current] && panes[current].onHide) panes[current].onHide();
      host.innerHTML = '';
      var title = el('div', { class: 'pj-taskpane-title', 'data-tip': 'Other Task Panes' }, [el('span', { text: def.title }), el('i', { class: 'pj-arrow' })]);
      title.addEventListener('click', function () {
        menu(title, order.map(function (pid) { return { label: panes[pid].title, checked: pid === current, run: function () { taskpane.show(pid); } }; }));
      });
      var body = el('div', { class: 'pj-taskpane-body' });
      host.appendChild(keepFocus(el('div', { class: 'pj-taskpane-head' }, [title,
        el('button', { type: 'button', class: 'pj-taskpane-close', tabindex: '-1', 'data-tip': 'Close', 'aria-label': 'Close', onclick: taskpane.hide })])));
      host.appendChild(body);
      host.classList.add('open');
      current = last = id;
      def.render(body);
      if (def.onShow) def.onShow(body);
      PJ.bus.emit('taskpane:changed', { id: id });
    },
    hide: function () {
      var host = document.getElementById('pj-taskpane');
      if (current && panes[current] && panes[current].onHide) panes[current].onHide();
      if (host) { host.classList.remove('open'); host.innerHTML = ''; }
      current = null;
      hideTip();
      PJ.bus.emit('taskpane:changed', { id: null });
    },
    current: function () { return current; },
    /** Not in the contract: the pane that view.taskPane opens again. */
    last: function () { return last || order[0] || null; }
  };
  document.addEventListener('mousedown', function (e) {
    // Links and color squares in a task pane do not take the focus away from the page text.
    if (e.target.closest && e.target.closest('#pj-taskpane .pj-link, #pj-taskpane .pj-swatch') && !isField(e.target)) e.preventDefault();
  });

  /* =====================================================================================
   * Status text and tooltips
   * ===================================================================================== */
  var statusText = '', hoverText = null;
  function paintStatus() {
    var f = document.querySelector('#pj-statusbar .pj-status-msg');
    if (f) f.textContent = hoverText !== null ? hoverText : (statusText || 'For Help, press F1');
  }
  function status(text) { statusText = text === undefined || text === null ? '' : String(text); paintStatus(); }
  function hoverStatus(text) { hoverText = text || null; paintStatus(); }

  var tipEl = null, tipTimer = null, tipFor = null, mouse = { x: 0, y: 0 }, tipShownAt = 0;
  function hideTip() {
    clearTimeout(tipTimer);
    if (tipEl) { tipEl.remove(); tipEl = null; tipShownAt = Date.now(); }
    tipFor = null;
  }
  function showTip(target) {
    var text = target.getAttribute('data-tip');
    if (!text || !document.contains(target)) return;
    if (tipEl) tipEl.remove();
    tipEl = el('div', { class: 'pj-tooltip', text: text });
    overlays().appendChild(tipEl);
    var x = mouse.x, y = mouse.y + 20;
    if (x + tipEl.offsetWidth > window.innerWidth - 2) x = window.innerWidth - tipEl.offsetWidth - 2;
    if (y + tipEl.offsetHeight > window.innerHeight - 2) y = mouse.y - tipEl.offsetHeight - 4;
    tipEl.style.left = Math.max(0, x) + 'px';
    tipEl.style.top = y + 'px';
    tipTimer = setTimeout(hideTip, 6000);
  }
  document.addEventListener('mousemove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; }, true);
  document.addEventListener('mouseover', function (e) {
    var t = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (t === tipFor) return;
    var quick = !!tipEl || Date.now() - tipShownAt < 250;
    hideTip();
    tipFor = t;
    if (t) tipTimer = setTimeout(function () { showTip(t); }, quick ? 60 : 550);
  });
  document.addEventListener('mousedown', function () { var t = tipFor; hideTip(); tipFor = t; }, true);

  PJ.ui = {
    dialog: dialog, alert: alertBox, confirm: confirmBox, prompt: promptBox,
    menu: menu, colorMenu: colorMenu, taskpane: taskpane, status: status, icon: icon,
    // for js/ui/chrome.js and js/ui/dialogs.js
    popup: popup, closePopups: closePopups, keepFocus: keepFocus, hoverStatus: hoverStatus, noteColor: noteColor,
    wasClosed: function (anchor) { var hit = !!anchor && anchor === closedAnchor; if (hit) closedAnchor = null; return hit; }
  };
  PJ.ui.pickColor = PJ.ui.pickColor || function () { return Promise.resolve(null); };
})();
