/*
 * PaperJam Publisher 2005 : the program dialogs (New, Page Setup, Font, Colors, About, Spelling, Exit)
 * and the "Getting Started" task pane.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util, el = U.el, D = PJ.doc, S = PJ.sel, C = PJ.commands, ui = PJ.ui;

  function inches(px) { return String(U.round(px / PJ.DPI, 2)); }
  var OK = function (fn) { return { label: 'OK', value: true, primary: true, onClick: fn }; };
  var CANCEL = { label: 'Cancel', value: undefined, cancel: true };
  function group(legend, kids, cls) { return el('fieldset', { class: 'pj-group' + (cls ? ' ' + cls : '') }, [el('legend', { text: legend })].concat(kids)); }

  /** A sheet of paper in the right proportion, inside a box of bw x bh. */
  function paper(w, h, bw, bh, max) {
    var k = Math.min(bw / w, bh / h, max || 1);
    return el('div', { class: 'pj-paper', style: { width: Math.max(4, Math.round(w * k)) + 'px', height: Math.max(4, Math.round(h * k)) + 'px' } });
  }

  /* =====================================================================================
   * File > New
   * ===================================================================================== */
  function newDialog() {
    var sel = D.PAGE_SIZES[0], tiles = [], api;
    var info = el('div', { class: 'pj-new-info' });
    var gal = el('div', { class: 'pj-gallery pj-new-gallery' }, D.PAGE_SIZES.map(function (s) {
      var parts = /^(.*?)\s*\((.*)\)$/.exec(s.name) || [0, s.name, ''];
      var t = el('div', { class: 'pj-gallery-item pj-new-item', 'data-id': s.id }, [
        el('div', { class: 'pj-new-paper' }, paper(s.w, s.h, 82, 72, 0.066)), el('div', { class: 'pj-new-name', text: parts[1] }), el('div', { class: 'pj-new-size', text: parts[2] })]);
      t.addEventListener('click', function () { pick(s); });
      t.addEventListener('dblclick', function () { pick(s); go(); api.close(true); });
      tiles.push(t);
      return t;
    }));
    function pick(s) {
      sel = s;
      tiles.forEach(function (t) { t.classList.toggle('selected', t.getAttribute('data-id') === s.id); });
      info.textContent = s.name;
    }
    function go() {
      D.reset({ w: sel.w, h: sel.h });
      PJ.bus.emit('publication:new', { size: sel.id });
      if (PJ.stage && PJ.stage.setZoom) PJ.stage.setZoom('page');
    }
    pick(sel);
    api = ui.dialog({ title: 'New Publication', width: 350, body: el('div', { class: 'pj-col' }, [el('div', { text: 'What size of page do you want to start with?' }), gal, info]),
      buttons: [OK(go), CANCEL], onShow: function (a) {
        a.el.addEventListener('keydown', function (e) {
          var d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key];
          if (!d) return;
          e.preventDefault();
          pick(D.PAGE_SIZES[U.clamp(D.PAGE_SIZES.indexOf(sel) + d, 0, D.PAGE_SIZES.length - 1)]);
        });
      } });
  }
  C.register('file.new', { label: 'New...', icon: 'new', run: function () {
    if (!D.objects().length) { newDialog(); return; }
    ui.confirm('Start a new publication? The page that is open now will be erased. There is no way to get it back.', { title: PJ.APP_NAME, icon: 'warning', yes: 'Start New', no: 'Cancel' })
      .then(function (yes) { if (yes) newDialog(); });
  } });

  /* =====================================================================================
   * File > Page Setup
   * ===================================================================================== */
  C.register('file.pageSetup', { label: 'Page Setup...', icon: 'page-setup', run: function () {
    var w = D.page().w, h = D.page().h, MIN = 96, MAX = 96 * 40;
    var list = el('div', { class: 'pj-list pj-ps-list' }), rows = [];
    D.PAGE_SIZES.concat([{ id: 'custom', name: 'Custom' }]).forEach(function (s) {
      var r = el('div', { class: 'pj-list-item', text: s.name, onclick: function () { if (s.w) { w = s.w; h = s.h; } sync(s.id, true); if (!s.w) { inW.focus(); inW.select(); } } });
      rows.push({ id: s.id, el: r, s: s });
      list.appendChild(r);
    });
    var inW = el('input', { class: 'pj-input', type: 'number', step: '0.25', min: '1', max: '40', style: { width: '64px' } });
    var inH = el('input', { class: 'pj-input', type: 'number', step: '0.25', min: '1', max: '40', style: { width: '64px' } });
    var rp = el('input', { type: 'radio', name: 'pj-orient' }), rl = el('input', { type: 'radio', name: 'pj-orient' });
    var view = el('div', { class: 'pj-sunken pj-ps-preview' }), dims = el('div', { class: 'pj-ps-dims' });
    function sync(id, fields) {
      if (!id) { var m = rows.filter(function (r) { return r.s.w === w && r.s.h === h; })[0]; id = m ? m.id : 'custom'; }
      rows.forEach(function (r) { r.el.classList.toggle('selected', r.id === id); });
      if (fields) { inW.value = inches(w); inH.value = inches(h); }
      rp.checked = w <= h; rl.checked = w > h;
      view.innerHTML = '';
      var sheet = paper(w, h, 128, 128, 0.1);
      sheet.style.background = PJ.paint.css(D.page().fill) === 'transparent' ? '#fff' : PJ.paint.css(D.page().fill);
      view.appendChild(sheet);
      dims.textContent = inches(w) + ' x ' + inches(h) + ' in.';
    }
    function typed() { var a = parseFloat(inW.value) * 96, b = parseFloat(inH.value) * 96; if (a > 0) w = Math.round(U.clamp(a, MIN, MAX)); if (b > 0) h = Math.round(U.clamp(b, MIN, MAX)); sync(null, false); }
    inW.addEventListener('input', typed); inH.addEventListener('input', typed);
    [rp, rl].forEach(function (r) { r.addEventListener('change', function () { if ((r === rp) !== (w <= h)) { var t = w; w = h; h = t; } sync(null, true); }); });
    ui.dialog({ title: 'Page Setup', width: 470, body: el('div', { class: 'pj-ps' }, [
      group('Publication size', [list, el('div', { class: 'pj-row', style: { marginTop: '8px' } }, [el('label', { class: 'pj-label', text: 'Width:' }), inW, el('label', { class: 'pj-label', text: 'Height:' }), inH, el('span', { text: 'in.' })])], 'grow'),
      el('div', { class: 'pj-col' }, [
        group('Orientation', [el('label', { class: 'pj-check' }, [rp, 'Portrait']), el('label', { class: 'pj-check' }, [rl, 'Landscape'])]),
        group('Preview', [view, dims])])]),
      buttons: [OK(function () {
        if (w !== D.page().w || h !== D.page().h) { D.transaction('Page Setup', function () { D.setPage({ w: w, h: h }, { label: 'Page Setup' }); if (D.keepOnPage) D.keepOnPage({ label: 'Page Setup' }); }); if (PJ.stage && PJ.stage.setZoom) PJ.stage.setZoom('page'); }
      }), CANCEL],
      onShow: function () { sync(null, true); var s = list.querySelector('.selected'); if (s) list.scrollTop = Math.max(0, s.offsetTop - 60); inW.focus(); inW.select(); } });
  } });

  /* =====================================================================================
   * File > Exit
   * ===================================================================================== */
  function keepsWork() { try { return !!window.localStorage; } catch (e) { return false; } }
  C.register('file.exit', { label: 'Exit', icon: 'exit', run: function () {
    ui.dialog({ title: PJ.APP_NAME, className: 'pj-msgbox', width: 390, body: el('div', { class: 'pj-msg' }, [el('div', { class: 'pj-msg-icon', html: PJ.icons.big.warning }),
      el('div', { class: 'pj-msg-text' }, [el('div', { text: 'PaperJam Publisher cannot close itself, because it is a web page.' }), el('div', { style: { marginTop: '8px' }, text: 'To exit, close the browser tab. ' + (keepsWork() ? 'Your page stays in this browser until you come back.' : 'Your page cannot be kept in this window, so save it as a picture first.') })])]),
      buttons: [{ label: 'End Now', value: 'end' }, { label: 'Cancel', value: undefined, cancel: true, primary: true }] }).result.then(function (v) {
      if (v !== 'end') return;
      var fill = el('div', { class: 'pj-progress-fill' }), n = 0, timer;
      ui.dialog({ title: 'End Program - ' + PJ.APP_NAME, width: 340, className: 'pj-end', body: el('div', { class: 'pj-col' }, [el('div', { text: 'Ending program... Please wait.' }), el('div', { class: 'pj-progress' }, fill)]),
        buttons: [{ label: 'Cancel', cancel: true, primary: true }],
        onShow: function (a) { timer = setInterval(function () { n++; fill.style.width = Math.min(n, 18) * 10 + 'px'; if (n > 24) a.close('done'); }, 90); },
        onClose: function () { clearInterval(timer); } }).result.then(function (r) {
        if (r === 'done') ui.alert('The program was asked to close. It said no.', { icon: 'info' });
      });
    });
  } });

  /* =====================================================================================
   * Tools > Spelling, Help > About
   * ===================================================================================== */
  C.register('tools.spelling', { label: 'Spelling...', icon: 'spelling', shortcut: 'F7', whileTyping: true, run: function () {
    var words = 0;
    D.objects().forEach(function (o) { if (o.text) words += String(o.text).split(/\s+/).filter(Boolean).length; });
    if (!words) { ui.alert('The spelling check is complete. There are no words on this page, so all of them are correct.', { title: 'Spelling' }); return; }
    ui.alert('The spelling check is complete. ' + (words === 1 ? '1 word was' : words + ' words were') + ' looked at. Nothing was compared to a dictionary, because the dictionary is on Disc 2. Please ask someone near you to read it before you print 30 copies.', { title: 'Spelling' });
  } });

  C.register('help.about', { label: 'About PaperJam Publisher', icon: 'about', run: function () {
    var fonts = PJ.fonts ? PJ.fonts.list.filter(function (f) { return f.bundled; }).length : 0, art = PJ.clipart.all().length;
    var logo = ui.icon('app'); logo.firstChild.setAttribute('width', 48); logo.firstChild.setAttribute('height', 48);
    var info = function () {
      var rows = [['Processor', 'Yes'], ['Memory', 'Enough for about nine starbursts'], ['Display', screen.width + ' x ' + screen.height + ', ' + screen.colorDepth + '-bit color'], ['Printer', 'Not found. It was found yesterday.'], ['Floppy drive', 'Flip is inside'], ['Fonts installed', String(PJ.fonts ? PJ.fonts.list.length : 0)], ['Clip art installed', String(art)], ['Objects on page', String(D.objects().length)]];
      ui.dialog({ title: 'System Info', width: 380, body: el('div', { class: 'pj-list pj-sysinfo' }, rows.map(function (r) { return el('div', { class: 'pj-list-item' }, [el('b', { text: r[0] }), el('span', { text: r[1] })]); })) });
      return false;
    };
    ui.dialog({ title: 'About ' + PJ.APP_NAME, width: 430, className: 'pj-about', body: el('div', null, [
      el('div', { class: 'pj-about-banner' }, [logo, el('div', null, [el('div', { class: 'pj-about-name' }, ['PaperJam', el('b', { text: ' Publisher' })]), el('div', { class: 'pj-about-sub', text: 'School and Home Edition 2005' })])]),
      el('div', { class: 'pj-about-text' }, [
        el('p', { text: PJ.APP_NAME + ', version 5.0.1440 (Service Pack Lunch)' }),
        el('p', { text: 'This product is licensed to:' }),
        el('div', { class: 'pj-sunken pj-about-lic' }, [el('div', { text: 'Student' }), el('div', { text: 'Computer Lab, Row 3, Seat 4' }), el('div', { text: 'Product ID: 31337-005-0000042-90210' })]),
        el('p', { text: 'Credits: all clip art, borders, and icons are original drawings made for this program. The ' + fonts + ' bundled fonts are the work of their designers, under the SIL Open Font License or the Apache License 2.0 (see js/fonts/LICENSES.md). Font outlines are read with opentype.js (MIT License).' }),
        el('p', { class: 'pj-about-warn', text: 'Warning: The use of more than five fonts on one page is not against the law. It is encouraged.' })])]),
      buttons: [{ label: 'System Info...', onClick: info }, { label: 'OK', value: true, primary: true, cancel: true }] });
  } });

  /* =====================================================================================
   * Colors dialog (More Colors...)
   * ===================================================================================== */
  function hex2rgb(h) { var m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) { m = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(h || ''); if (!m) return null; return hex2rgb(m[1] + m[1] + m[2] + m[2] + m[3] + m[3]); } var n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function rgb2hex(c) { return '#' + c.map(function (v) { return ('0' + U.clamp(Math.round(v), 0, 255).toString(16)).slice(-2); }).join(''); }
  function rgb2hsl(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2, h = 0, s = 0;
    if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return [h, s, l];
  }
  function hsl2rgb(h, s, l) {
    var q = (1 - Math.abs(2 * l - 1)) * s, x = q * (1 - Math.abs((h / 60) % 2 - 1)), m = l - q / 2, i = Math.floor(h / 60) % 6;
    return [[q, x, 0], [x, q, 0], [0, q, x], [0, x, q], [x, 0, q], [q, 0, x]][i].map(function (v) { return Math.round((v + m) * 255); });
  }

  function pickColor(value) {
    var start = hex2rgb(value) || [0, 0, 0], rgb = start.slice(), hsl = rgb2hsl(rgb);
    if (hsl[2] === 0 && !hsl[1]) hsl = [0, 1, 0]; // black: the first click on the field must give a color
    var FW = 192, FH = 150;
    var cross = el('i', { class: 'pj-cd-cross' }), field = el('div', { class: 'pj-cd-field', style: { width: FW + 'px', height: FH + 'px' } }, cross);
    var mark = el('i', { class: 'pj-cd-mark' }), light = el('div', { class: 'pj-cd-light', style: { height: FH + 'px' } }, mark);
    var boxes = ['Red', 'Green', 'Blue'].map(function () { return el('input', { class: 'pj-input', type: 'number', min: 0, max: 255, style: { width: '52px' } }); });
    var hex = el('input', { class: 'pj-input', type: 'text', maxlength: 7, spellcheck: 'false', style: { width: '66px' } });
    var now = el('div'), was = el('div', { style: { background: rgb2hex(start) } });
    function paint(skip) {
      cross.style.left = Math.round(hsl[0] / 360 * (FW - 1)) + 'px'; cross.style.top = Math.round((1 - hsl[1]) * (FH - 1)) + 'px';
      mark.style.top = Math.round((1 - hsl[2]) * (FH - 1)) + 'px';
      light.style.background = 'linear-gradient(to bottom, #fff, ' + rgb2hex(hsl2rgb(hsl[0], hsl[1], 0.5)) + ', #000)';
      boxes.forEach(function (b, i) { if (skip !== b) b.value = rgb[i]; });
      if (skip !== hex) hex.value = rgb2hex(rgb).toUpperCase();
      now.style.background = rgb2hex(rgb);
    }
    function drag(node, fn) {
      node.addEventListener('mousedown', function (e) {
        e.preventDefault();
        var r = node.getBoundingClientRect();
        function mv(ev) { fn(U.clamp((ev.clientX - r.left - 1) / (r.width - 3), 0, 1), U.clamp((ev.clientY - r.top - 1) / (r.height - 3), 0, 1)); rgb = hsl2rgb(hsl[0], hsl[1], hsl[2]); paint(); }
        function up() { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); }
        document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
        mv(e);
      });
    }
    drag(field, function (x, y) { hsl[0] = Math.min(x * 360, 359.9); hsl[1] = 1 - y; if (hsl[2] < 0.04 || hsl[2] > 0.96) hsl[2] = 0.5; });
    drag(light, function (x, y) { hsl[2] = 1 - y; });
    boxes.forEach(function (b, i) { b.addEventListener('input', function () { var v = parseInt(b.value, 10); if (isNaN(v)) return; rgb[i] = U.clamp(v, 0, 255); hsl = rgb2hsl(rgb); paint(b); }); });
    hex.addEventListener('input', function () { var v = hex2rgb(hex.value.trim()); if (v) { rgb = v; hsl = rgb2hsl(rgb); paint(hex); } });
    paint();
    function row(label, input) { return el('div', { class: 'pj-cd-row' }, [el('label', { class: 'pj-label', text: label }), input]); }
    return ui.dialog({ title: 'Colors', width: 390, body: el('div', { class: 'pj-cd' }, [
      el('div', null, [el('div', { class: 'pj-label', text: 'Colors:' }), el('div', { class: 'pj-row', style: { alignItems: 'flex-start', gap: '10px', marginTop: '4px' } }, [field, light])]),
      el('div', { class: 'pj-cd-side' }, [row('Red:', boxes[0]), row('Green:', boxes[1]), row('Blue:', boxes[2]), row('Hex:', hex),
        el('div', { class: 'pj-cd-compare' }, [el('span', { text: 'New' }), el('div', { class: 'pj-cd-chips' }, [now, was]), el('span', { text: 'Current' })])])]),
      buttons: [OK(function () { return rgb2hex(rgb); }), { label: 'Cancel', value: null, cancel: true }],
      onShow: function () { boxes[0].focus(); boxes[0].select(); } }).result.then(function (v) { return v || null; });
  }
  ui.pickColor = pickColor;
  C.register('format.moreColors', { label: 'More Colors...', icon: 'more-colors', run: function (arg) {
    // arg: { value, onPick(color) }. No argument: change the fill (or the text color) of the selection.
    arg = arg || {};
    var fill = S.value('fill');
    pickColor(arg.value || PJ.paint.mainColor(fill) || S.value('color') || '#3366ff').then(function (c) {
      if (!c) return;
      ui.noteColor(c);
      if (arg.onPick) arg.onPick(c); else if (!C.run('format.fill', c)) C.run('format.fontColor', c);
    });
  } });

  /* =====================================================================================
   * Format > Font
   * ===================================================================================== */
  C.register('format.fontDialog', { label: 'Font...', icon: 'font', shortcut: 'Ctrl+Shift+F',
    enabled: function () { return S.objects().some(function (o) { return PJ.types.supports(o.type, 'font'); }); },
    run: function () {
      var one = S.objects().filter(function (o) { return PJ.types.supports(o.type, 'font'); })[0];
      var can = function (k) { return S.objects().some(function (o) { return PJ.types.supports(o.type, k); }); };
      var st = { font: S.value('font') || one.font || PJ.fonts.defaultFont, size: S.value('size') || one.size || 12, bold: !!S.value('bold'), italic: !!S.value('italic'), underline: !!S.value('underline'), color: S.value('color') || one.color || '#000000' };
      var touched = {}, STYLES = [['Regular', 0, 0], ['Italic', 0, 1], ['Bold', 1, 0], ['Bold Italic', 1, 1]];
      function set(k, v) { st[k] = v; touched[k] = 1; sync(); }
      function pickList(cls, items, onPick) {
        var l = el('div', { class: 'pj-list ' + cls });
        items.forEach(function (it) { l.appendChild(el('div', { class: 'pj-list-item', 'data-v': it.v, text: it.label, style: it.css ? { fontFamily: it.css } : null, onclick: function () { onPick(it.v); } })); });
        return l;
      }
      var inF = el('input', { class: 'pj-input', type: 'text', spellcheck: 'false' }), inY = el('input', { class: 'pj-input', type: 'text', readonly: true, tabindex: '-1' }), inS = el('input', { class: 'pj-input', type: 'text' });
      var lF = pickList('pj-fd-fonts', PJ.fonts.list.map(function (f) { return { v: f.name, label: f.name, css: PJ.fonts.css(f.name) }; }), function (v) { set('font', v); inF.value = v; });
      var lY = pickList('', STYLES.map(function (s) { return { v: s[0], label: s[0] }; }), function (v) { var s = STYLES.filter(function (x) { return x[0] === v; })[0]; st.italic = !!s[2]; touched.italic = 1; set('bold', !!s[1]); });
      var lS = pickList('', PJ.FONT_SIZES.map(function (n) { return { v: n, label: String(n) }; }), function (v) { set('size', v); inS.value = v; });
      var under = el('input', { type: 'checkbox' }), swatch = el('span', { class: 'pj-swatch' });
      var colorBtn = el('button', { type: 'button', class: 'pj-btn pj-fd-color' }, [swatch, el('i', { class: 'pj-arrow' })]);
      var view = el('div', { class: 'pj-sunken pj-fd-preview' }, el('span'));
      function mark(l, v) { Array.prototype.forEach.call(l.children, function (n) { n.classList.toggle('selected', n.getAttribute('data-v') === String(v)); }); }
      function show(l) { var n = l.querySelector('.selected'); if (n) l.scrollTop = n.offsetTop - l.clientHeight / 2 + 10; }
      function sync() {
        var y = STYLES.filter(function (s) { return !!s[1] === st.bold && !!s[2] === st.italic; })[0][0];
        inY.value = y; mark(lF, st.font); mark(lY, y); mark(lS, st.size);
        under.checked = st.underline; swatch.style.background = st.color;
        var t = view.firstChild;
        t.textContent = (one.text ? String(one.text).split('\n')[0].slice(0, 40) : '') || 'The Big Science Fair';
        U.assign(t.style, { fontFamily: PJ.fonts.css(st.font), fontSize: Math.min(st.size, 40) * 96 / 72 + 'px', fontWeight: st.bold ? 'bold' : 'normal', fontStyle: st.italic ? 'italic' : 'normal', textDecoration: st.underline ? 'underline' : 'none', color: st.color });
      }
      inF.value = st.font; inS.value = st.size;
      inF.addEventListener('input', function () {
        var q = inF.value.toLowerCase(), hit = q && PJ.fonts.list.filter(function (f) { return f.name.toLowerCase().indexOf(q) === 0; })[0];
        if (hit) { set('font', hit.name); show(lF); }
      });
      inS.addEventListener('input', function () { var n = parseFloat(inS.value); if (n > 0) { set('size', U.clamp(n, 4, 999)); show(lS); } });
      under.addEventListener('change', function () { set('underline', under.checked); });
      colorBtn.addEventListener('click', function () { ui.colorMenu(colorBtn, { value: st.color, onPick: function (c) { if (c) set('color', c); } }); });
      if (!can('size')) { inS.disabled = true; lS.classList.add('disabled'); }
      if (!can('underline')) under.disabled = true;
      if (!can('color')) colorBtn.disabled = true;
      ui.dialog({ title: 'Font', width: 450, className: 'pj-fontdlg', body: el('div', { class: 'pj-col' }, [
        el('div', { class: 'pj-fd-cols' }, [el('div', { class: 'f' }, [el('label', { text: 'Font:' }), inF, lF]), el('div', { class: 'y' }, [el('label', { text: 'Font style:' }), inY, lY]), el('div', { class: 's' }, [el('label', { text: 'Size:' }), inS, lS])]),
        el('div', { class: 'pj-row', style: { gap: '18px' } }, [el('div', { class: 'pj-row' }, [el('span', { class: 'pj-label', text: 'Color:' }), colorBtn]), el('label', { class: 'pj-check' }, [under, 'Underline'])]),
        group('Sample', [view])]),
        buttons: [OK(function () { var p = {}; for (var k in touched) p[k] = st[k]; if (Object.keys(p).length) S.apply(p, 'Font'); }), CANCEL],
        onShow: function () { sync(); show(lF); show(lS); inF.focus(); inF.select(); } });
    } });

  /* =====================================================================================
   * View > Task Pane, and the "Getting Started" pane
   * ===================================================================================== */
  C.register('view.taskPane', { label: 'Task Pane', icon: 'task-pane', shortcut: 'Ctrl+F1', whileTyping: true, checked: function () { return !!ui.taskpane.current(); },
    run: function () { if (ui.taskpane.current()) ui.taskpane.hide(); else ui.taskpane.show(ui.taskpane.last() || 'start'); } });

  var links = [];
  function link(text, id, iconName, fn) {
    var a = el('div', { class: 'pj-link pj-tasklink' }, [ui.icon(iconName), el('span', { text: text })]);
    a.addEventListener('click', function () { if (a.classList.contains('disabled')) return; if (fn) fn(a); else C.run(id); });
    links.push(function () { a.classList.toggle('disabled', !C.isEnabled(id)); });
    return a;
  }
  function syncLinks() { if (ui.taskpane.current() === 'start') links.forEach(function (f) { f(); }); }
  ['commands:changed', 'sel:changed', 'app:ready'].forEach(function (e) { PJ.bus.on(e, syncLinks); });

  var QUICK = ['#ffffff', '#ffff99', '#ffcc99', '#ff99cc', '#cc99ff', '#99ccff', '#ccffff', '#ccffcc', '#ffff00', '#ff9900', '#ff00ff', '#800080', '#0000ff', '#00ccff', '#00ff00', '#000000'];
  function section(title, kids) { return el('div', { class: 'pj-pane-section' }, [el('div', { class: 'pj-pane-heading', text: title })].concat(kids)); }
  function shapesMenu(a) {
    var groups = {}, order = [];
    ((PJ.shapes && PJ.shapes.list) || []).forEach(function (s) { var g = s.group || 'Shapes'; if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(s); });
    ui.menu(a, order.map(function (g) { return { label: g, icon: 'autoshapes', submenu: groups[g].map(function (s) { return { label: s.name, run: function () { C.run('insert.shape', s.id); } }; }) }; }));
  }

  PJ.bus.on('app:init', function () {
    ui.taskpane.register('start', { title: 'Getting Started', render: function (c) {
      links = [];
      var logo = ui.icon('app'); logo.firstChild.setAttribute('width', 32); logo.firstChild.setAttribute('height', 32);
      [el('div', { class: 'pj-start-head' }, [logo, el('div', null, [el('b', { text: 'What do you want to make?' }), el('div', { text: 'Signs, flyers, awards, and book report covers.' })])]),
        section('Add to your page', [link('Insert WordJam', 'insert.wordArt', 'wordjam'), link('Insert Clip Art', 'insert.clipArt', 'clip-art'), link('Insert Text Box', 'insert.textBox', 'text-box'),
          link('Insert Picture', 'insert.picture', 'picture'), link('AutoShapes', 'insert.shape', 'autoshapes', shapesMenu)]),
        section('Decorate the page', [link('Page Background', 'format.pageBackground', 'page-background'), link('Border Art', 'format.borderArt', 'border-art'), link('Page Setup', 'file.pageSetup', 'page-setup')]),
        section('Quick page colors', [el('div', { class: 'pj-quick' }, QUICK.map(function (q) {
          return el('span', { class: 'pj-swatch', 'data-color': q, 'data-tip': q === '#ffffff' ? 'Plain White' : q.toUpperCase(), style: { background: q }, onclick: function () { D.setPage({ fill: PJ.paint.solid(q) }, { label: 'Page Color' }); } });
        }))]),
        section('Start over', [link('New Publication...', 'file.new', 'new')])
      ].forEach(function (n) { c.appendChild(n); });
      links.forEach(function (f) { f(); });
    } });
    ui.taskpane.show('start');
  });
})();
