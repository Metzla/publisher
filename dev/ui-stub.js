/*
 * DEV ONLY: a minimal, ugly implementation of the PJ.ui contract, for dev harness pages.
 * The real implementation is js/ui/ui.js. Load this stub ONLY in dev/*.html pages and only when
 * js/ui/ui.js is not loaded. It shows the exact API shape that feature modules can rely on.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  if (PJ.ui && PJ.ui.dialog) return;
  var U = PJ.util;
  var overlays = function () {
    return document.getElementById('pj-overlays') || document.body.appendChild(U.el('div', { id: 'pj-overlays' }));
  };
  var panes = {}, currentPane = null;

  PJ.ui = {
    dialog: function (opts) {
      var resolve, result = new Promise(function (r) { resolve = r; });
      var body = U.el('div', { class: 'pj-dialog-body', style: { padding: '10px' } });
      if (typeof opts.body === 'string') body.innerHTML = opts.body; else if (opts.body) body.appendChild(opts.body);
      var api = { body: body, result: result, close: function (value) {
        if (!wrap.parentNode) return;
        wrap.parentNode.removeChild(wrap);
        document.body.classList.remove('pj-modal-open');
        if (opts.onClose) opts.onClose(value);
        resolve(value);
      } };
      var buttons = U.el('div', { style: { padding: '8px', textAlign: 'right' } }, (opts.buttons || [{ label: 'OK', value: true, primary: true }]).map(function (b) {
        return U.el('button', { class: 'pj-btn', text: b.label, style: { marginLeft: '6px' }, onclick: function () {
          var v = b.value;
          if (b.onClick) { var r = b.onClick(api); if (r === false) return; if (r !== undefined) v = r; }
          api.close(v);
        } });
      }));
      var win = U.el('div', { class: 'pj-dialog ' + (opts.className || ''), style: { position: 'absolute', left: '50%', top: '12%', transform: 'translateX(-50%)',
        width: (opts.width || 360) + 'px', background: '#ece9d8', border: '2px solid #0054e3', font: '11px Tahoma, sans-serif' } }, [
        U.el('div', { text: opts.title || PJ.APP_NAME, style: { background: '#0054e3', color: '#fff', padding: '4px 6px', fontWeight: 'bold' } }), body, buttons]);
      var wrap = U.el('div', { style: { position: 'fixed', inset: '0', zIndex: 9000, background: opts.modal === false ? 'transparent' : 'rgba(0,0,0,0.05)',
        pointerEvents: opts.modal === false ? 'none' : 'auto' } }, [win]);
      win.style.pointerEvents = 'auto';
      api.el = win;
      overlays().appendChild(wrap);
      if (opts.modal !== false) document.body.classList.add('pj-modal-open');
      if (opts.onShow) opts.onShow(api);
      return api;
    },
    alert: function (message, opts) {
      return PJ.ui.dialog({ title: (opts && opts.title) || PJ.APP_NAME, body: U.el('div', { text: message }), buttons: [{ label: 'OK', value: true, primary: true }] }).result;
    },
    confirm: function (message, opts) {
      opts = opts || {};
      return PJ.ui.dialog({ title: opts.title || PJ.APP_NAME, body: U.el('div', { text: message }),
        buttons: [{ label: opts.yes || 'Yes', value: true, primary: true }, { label: opts.no || 'No', value: false, cancel: true }] }).result.then(function (v) { return v === true; });
    },
    prompt: function (message, opts) {
      opts = opts || {};
      var input = U.el('input', { class: 'pj-input', value: opts.value || '', style: { width: '100%' } });
      return PJ.ui.dialog({ title: opts.title || PJ.APP_NAME, body: U.el('div', null, [U.el('div', { text: message }), input]),
        buttons: [{ label: 'OK', value: true, primary: true }, { label: 'Cancel', value: null, cancel: true }] }).result.then(function (v) { return v === true ? input.value : null; });
    },
    menu: function (anchor, items) {
      var x = anchor.x, y = anchor.y;
      if (anchor.getBoundingClientRect) { var r = anchor.getBoundingClientRect(); x = r.left; y = r.bottom; }
      var m = U.el('div', { class: 'pj-menu', style: { position: 'fixed', left: x + 'px', top: y + 'px', zIndex: 9500, background: '#fff', border: '1px solid #666', font: '11px Tahoma, sans-serif', minWidth: '140px' } });
      function close() { if (m.parentNode) m.parentNode.removeChild(m); document.removeEventListener('mousedown', outside, true); }
      function outside(e) { if (!m.contains(e.target)) close(); }
      items.forEach(function (it) {
        if (it === '-') { m.appendChild(U.el('hr')); return; }
        var label = it.label || (it.command && PJ.commands.label(it.command)) || '?';
        var disabled = it.disabled || (it.command && !PJ.commands.isEnabled(it.command));
        m.appendChild(U.el('div', { text: label, style: { padding: '3px 14px', color: disabled ? '#999' : '#000', cursor: 'default' }, onclick: function () {
          if (disabled) return;
          close();
          if (it.run) it.run(); else if (it.command) PJ.commands.run(it.command, it.arg);
        } }));
      });
      overlays().appendChild(m);
      setTimeout(function () { document.addEventListener('mousedown', outside, true); }, 0);
      return { close: close };
    },
    colorMenu: function (anchor, opts) {
      var items = [];
      if (opts.allowNone) items.push({ label: opts.noneLabel || 'No Color', run: function () { opts.onPick(null); } });
      PJ.paint.PALETTE.forEach(function (c) { items.push({ label: c, run: function () { opts.onPick(c); } }); });
      (opts.extra || []).forEach(function (e) { items.push(e); });
      return PJ.ui.menu(anchor, items);
    },
    taskpane: {
      register: function (id, def) { def.id = id; panes[id] = def; },
      show: function (id) {
        var host = document.getElementById('pj-taskpane');
        if (!host || !panes[id]) return;
        if (currentPane && panes[currentPane].onHide) panes[currentPane].onHide();
        host.innerHTML = '';
        host.style.display = '';
        host.appendChild(U.el('div', { text: panes[id].title, style: { fontWeight: 'bold', padding: '4px' } }));
        var c = U.el('div', { class: 'pj-taskpane-body' });
        host.appendChild(c);
        currentPane = id;
        panes[id].render(c);
        if (panes[id].onShow) panes[id].onShow(c);
        PJ.bus.emit('taskpane:changed', { id: id });
      },
      hide: function () { var host = document.getElementById('pj-taskpane'); if (host) host.style.display = 'none'; currentPane = null; PJ.bus.emit('taskpane:changed', { id: null }); },
      current: function () { return currentPane; }
    },
    status: function (text) { var s = document.getElementById('pj-statusbar'); if (s) s.textContent = text; },
    icon: function (name) { return U.el('span', { class: 'pj-icon pj-icon-' + name }); }
  };
})();
