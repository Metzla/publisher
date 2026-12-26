/*
 * PaperJam Publisher 2005 : Fill Effects, Page Background, Border Art, Line Style, and Shadow Style.
 * Commands: format.fillEffects, format.pageBackground, format.borderArt, format.lineStyle, format.shadowStyle.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util, el = U.el, P = PJ.paint, S = PJ.sel, D = PJ.doc;
  var PT = 96 / 72;
  var WHITE = { type: 'solid', color: '#ffffff' };

  /* ---------- small helpers ---------- */
  function selWith(key) { return S.objects().filter(function (o) { return PJ.types.supports(o.type, key); }); }
  function supports(key) { return function () { return selWith(key).length > 0; }; }
  function svgBox(w, h, cls) { return U.svg('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, 'class': cls || '' }); }

  /** A small picture of a fill, drawn the same way as on the page. */
  function fillPreview(fill, w, h) {
    var s = svgBox(w, h), r = U.svg('rect', { width: w, height: h });
    if (P.isNone(fill)) {
      s.appendChild(U.svg('rect', { width: w, height: h, fill: '#ffffff' }));
      s.appendChild(U.svg('text', { x: w / 2, y: h / 2 + 4, 'text-anchor': 'middle', 'font-size': 11, 'font-family': 'Tahoma, sans-serif', fill: '#808080' }));
      s.lastChild.textContent = 'No fill';
      return s;
    }
    r.setAttribute('fill', P.attr(fill, s));
    s.appendChild(r);
    return s;
  }
  function show(host, child) { host.innerHTML = ''; host.appendChild(child); }

  function parseHex(c) {
    var m = /^#?([0-9a-f]{6})$/i.exec(c || ''), s = m && m[1];
    if (!s && (m = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(c || ''))) s = m[1] + m[1] + m[2] + m[2] + m[3] + m[3];
    var v = parseInt(s || '000000', 16);
    return [v >> 16, (v >> 8) & 255, v & 255];
  }
  /** t: 0 = black, 0.5 = the color, 1 = white. */
  function shade(color, t) {
    var to = t < 0.5 ? 0 : 255, k = Math.abs(t - 0.5) * 2;
    return '#' + parseHex(color).map(function (v) { return ('0' + Math.round(v + (to - v) * k).toString(16)).slice(-2); }).join('');
  }

  /** Color button with a swatch and an arrow. */
  function colorPicker(label, get, set) {
    var sw = el('span', { class: 'pj-swatch' });
    var b = el('button', { type: 'button', class: 'pj-btn pj-fx-color', 'aria-label': label }, [sw, el('span', { class: 'pj-fx-arrow' })]);
    b.addEventListener('click', function () {
      PJ.ui.colorMenu(b, { value: get(), onPick: function (c) { if (c) set(c); } });
    });
    var row = el('div', { class: 'pj-fx-colorrow' }, [el('span', { class: 'pj-label', text: label }), b]);
    row.sync = function () { sw.style.background = get(); };
    return row;
  }

  var radioCount = 0;
  function radios(items, onPick) {
    var name = 'pj-fx-r' + (++radioCount), map = {};
    var nodes = items.map(function (it) {
      var i = el('input', { type: 'radio', name: name, value: it[0] });
      i.addEventListener('change', function () { if (i.checked) onPick(it[0]); });
      map[it[0]] = i;
      return el('label', { class: 'pj-check pj-fx-radio' }, [i, it[1]]);
    });
    return { nodes: nodes, set: function (v) { for (var k in map) map[k].checked = k === v; } };
  }
  function group(title, children, cls) {
    return el('fieldset', { class: 'pj-group ' + (cls || '') }, [el('legend', { text: title })].concat(children));
  }

  /* =====================================================================================
   * Gradient model: base stops + shading style + variant <-> Fill
   * ===================================================================================== */
  var STYLES = [
    ['horizontal', 'Horizontal', { type: 'linear', angle: 90 }],
    ['vertical', 'Vertical', { type: 'linear', angle: 0 }],
    ['up', 'Diagonal up', { type: 'linear', angle: 45 }],
    ['down', 'Diagonal down', { type: 'linear', angle: 135 }],
    ['corner', 'From corner', { type: 'radial', cx: 0, cy: 0 }],
    ['center', 'From center', { type: 'radial', cx: 0.5, cy: 0.5 }]
  ];
  var VARIANTS = ['Normal', 'Reversed', 'Mirrored out', 'Mirrored in'];

  function r4(v) { return Math.round(v * 10000) / 10000; }
  function reversed(st) { return st.slice().reverse().map(function (s) { return U.assign(U.clone(s), { at: r4(1 - s.at) }); }); }
  function mirrored(st) {
    var a = st.map(function (s) { return U.assign(U.clone(s), { at: r4(s.at / 2) }); });
    var b = reversed(st).map(function (s) { return U.assign(U.clone(s), { at: r4(0.5 + s.at / 2) }); });
    if (a[a.length - 1].at === b[0].at) b.shift();
    return a.concat(b);
  }
  function variant(st, v) {
    return v === 1 ? reversed(st) : v === 2 ? mirrored(reversed(st)) : v === 3 ? mirrored(st) : U.clone(st);
  }
  function sameStops(a, b) {
    return a.length === b.length && a.every(function (s, i) {
      return Math.abs(s.at - b[i].at) < 0.002 && String(s.color).toLowerCase() === String(b[i].color).toLowerCase() && s.opacity === b[i].opacity;
    });
  }
  function styleOf(fill) {
    for (var i = 0; i < STYLES.length; i++) {
      var g = STYLES[i][2];
      if (g.type !== fill.type) continue;
      if (g.type === 'linear' ? (fill.angle || 0) === g.angle : (typeof fill.cx === 'number' ? fill.cx : 0.5) === g.cx && (typeof fill.cy === 'number' ? fill.cy : 0.5) === g.cy) return STYLES[i][0];
    }
    return null;   // for example an angle of 30 degrees from another module
  }

  /** Reads a Fill into the dialog state. */
  function readFill(fill) {
    var st = {
      fill: fill ? U.clone(fill) : null,
      mode: null, color1: '#3366ff', color2: '#ffffff', shade: 0.9, preset: P.presets()[0] ? P.presets()[0].id : null, custom: null,
      style: 'horizontal', geo: null, variant: 0, variantSet: false,
      pattern: null, fg: '#000000', bg: '#ffffff', solid: null
    };
    if (P.isNone(fill)) return st;
    if (fill.type === 'solid') {
      st.solid = fill.color;
      if (parseHex(fill.color).join() !== '255,255,255') st.color1 = st.fg = fill.color;
    } else if (fill.type === 'pattern') {
      st.pattern = fill.pattern; st.fg = st.color1 = fill.fg || '#000000'; st.bg = st.color2 = fill.bg || '#ffffff';
    } else if (fill.stops && fill.stops.length) {
      st.style = styleOf(fill); st.variantSet = true;
      if (!st.style) { st.geo = U.clone(fill); delete st.geo.stops; }
      st.color1 = fill.stops[0].color; st.color2 = fill.stops[fill.stops.length - 1].color;
      P.presets().some(function (p) {
        for (var v = 0; v < 4; v++) if (sameStops(variant(p.fill.stops, v), fill.stops)) { st.mode = 'preset'; st.preset = p.id; st.variant = v; return true; }
        return false;
      });
      if (!st.mode && fill.stops.length <= 3 && fill.stops.every(function (s) { return s.opacity === undefined; })) {
        var ends = [{ at: 0, color: st.color1 }, { at: 1, color: st.color2 }];
        if (sameStops(ends, fill.stops)) st.mode = 'two';
        else if (fill.stops.length === 3 && sameStops(mirrored([{ at: 0, color: st.color1 }, { at: 1, color: fill.stops[1].color }]), fill.stops)) {
          st.mode = 'two'; st.variant = 3; st.color2 = fill.stops[1].color;
        }
      }
      if (!st.mode) { st.mode = 'preset'; st.preset = '*'; st.custom = U.clone(fill.stops); }
    }
    return st;
  }

  function baseStops(st) {
    if (st.mode === 'preset') {
      if (st.preset === '*' && st.custom) return st.custom;
      var p = P.presets().filter(function (q) { return q.id === st.preset; })[0];
      if (p) return p.fill.stops;
    }
    if (st.mode === 'two') return [{ at: 0, color: st.color1 }, { at: 1, color: st.color2 }];
    return [{ at: 0, color: st.color1 }, { at: 1, color: shade(st.color1, st.shade) }];
  }
  function gradientFill(st, v) {
    var geo = st.geo;
    if (st.style) geo = STYLES.filter(function (s) { return s[0] === st.style; })[0][2];
    return U.assign(U.clone(geo || STYLES[0][2]), { stops: variant(baseStops(st), v === undefined ? st.variant : v) });
  }

  /* =====================================================================================
   * Fill Effects dialog
   * opts: { title, fill, extraButtons, onOK(fill) }
   * ===================================================================================== */
  var lastFill = null;   // { fill, state } of the last OK, to open again with the same radio buttons

  function fillDialog(opts) {
    var again = !!(lastFill && opts.fill && U.equal(lastFill.fill, opts.fill));
    var st = again ? U.clone(lastFill.state) : readFill(opts.fill);
    var original = opts.fill ? U.clone(opts.fill) : null;
    var tab = st.pattern && st.fill && st.fill.type === 'pattern' ? 'pattern' : again && st.fill && st.fill.type === 'solid' ? 'tint' : 'gradient';

    function useGradient() { if (!st.mode) st.mode = 'one'; st.fill = gradientFill(st); st.variantSet = true; sync(); }
    function usePattern() { if (!st.pattern) st.pattern = P.patterns()[0].id; st.fill = { type: 'pattern', pattern: st.pattern, fg: st.fg, bg: st.bg }; sync(); }
    function useSolid(c) { st.solid = c; st.fill = P.solid(c); sync(); }

    /* ----- Gradient tab ----- */
    var modeRadios = radios([['one', 'One color'], ['two', 'Two colors'], ['preset', 'Preset']], function (m) { st.mode = m; useGradient(); });
    var c1 = colorPicker('Color 1:', function () { return st.color1; }, function (c) { st.color1 = c; if (st.mode !== 'two') st.mode = 'one'; useGradient(); });
    var c2 = colorPicker('Color 2:', function () { return st.color2; }, function (c) { st.color2 = c; st.mode = 'two'; useGradient(); });
    var slider = el('input', { type: 'range', min: 0, max: 100, step: 1, class: 'pj-fx-slider', 'aria-label': 'Dark to light' });
    slider.addEventListener('input', function () { st.shade = slider.value / 100; st.mode = 'one'; useGradient(); });
    var sliderRow = el('div', { class: 'pj-fx-sliderrow' }, [slider, el('div', { class: 'pj-fx-ends' }, [el('span', { text: 'Dark' }), el('span', { text: 'Light' })])]);
    var presetSel = el('select', { class: 'pj-select', 'aria-label': 'Preset colors' }, P.presets().map(function (p) { return el('option', { value: p.id, text: p.name }); }));
    if (st.custom) presetSel.insertBefore(el('option', { value: '*', text: '(Current colors)' }), presetSel.firstChild);
    presetSel.addEventListener('change', function () { st.preset = presetSel.value; st.mode = 'preset'; useGradient(); });
    var presetRow = el('div', { class: 'pj-fx-colorrow pj-fx-presetrow' }, [el('span', { class: 'pj-label', text: 'Preset colors:' }), presetSel]);
    var styleRadios = radios(STYLES.map(function (s) { return [s[0], s[1]]; }), function (s) { st.style = s; useGradient(); });
    var thumbs = VARIANTS.map(function (name, v) {
      return el('button', { type: 'button', class: 'pj-fx-variant', title: name, 'aria-label': name, onclick: function () { st.variant = v; useGradient(); } });
    });
    var sample = el('div', { class: 'pj-sunken pj-fx-sample' });
    var sampleBox = el('div', { class: 'pj-fx-samplebox' }, [el('div', { class: 'pj-label', text: 'Sample:' }), sample]);
    var slotG = el('div'), slotP = el('div'), slotS = el('div');

    var pageG = el('div', { class: 'pj-tabpage' }, [
      group('Colors', [el('div', { class: 'pj-fx-colors' }, [el('div', { class: 'pj-col pj-fx-modes' }, modeRadios.nodes), el('div', { class: 'pj-col pj-fx-colorpane' }, [c1, c2, sliderRow, presetRow])])]),
      el('div', { class: 'pj-fx-lower' }, [
        group('Shading styles', [el('div', { class: 'pj-col' }, styleRadios.nodes)], 'pj-fx-styles'),
        group('Variants', [el('div', { class: 'pj-fx-variants' }, thumbs)]), slotG])]);

    /* ----- Pattern tab ----- */
    var cells = {}, patName = el('div', { class: 'pj-label pj-fx-patname' });
    var gallery = el('div', { class: 'pj-gallery pj-fx-patterns' }, P.patterns().map(function (p) {
      var c = el('div', { class: 'pj-gallery-item pj-fx-pat', title: p.name, tabindex: 0, role: 'button', 'aria-label': p.name });
      function pick() { st.pattern = p.id; usePattern(); }
      c.addEventListener('click', pick);
      c.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); pick(); } });
      cells[p.id] = c;
      return c;
    }));
    var cf = colorPicker('Foreground:', function () { return st.fg; }, function (c) { st.fg = c; usePattern(); });
    var cb = colorPicker('Background:', function () { return st.bg; }, function (c) { st.bg = c; usePattern(); });
    var pageP = el('div', { class: 'pj-tabpage' }, [el('div', { class: 'pj-label', text: 'Pattern:' }), gallery, patName,
      el('div', { class: 'pj-fx-lower' }, [el('div', { class: 'pj-col pj-fx-patcolors' }, [cf, cb]), slotP])]);

    /* ----- Tint tab ----- */
    var cs = colorPicker('Base color:', function () { return st.color1; }, function (c) { st.color1 = c; useSolid(c); });
    var tintCells = [], tints = el('div', { class: 'pj-fx-tints' });
    for (var i = 0; i < 20; i++) (function (i) {
      var b = el('button', { type: 'button', class: 'pj-fx-tint', onclick: function () { useSolid(tintColor(i)); } });
      tintCells.push(b); tints.appendChild(b);
    })(i);
    // first row: from the color to near white. second row: from the color to near black
    function tintColor(i) { return shade(st.color1, i < 10 ? 0.5 + i * 0.05 : 0.5 - (i - 10) * 0.05); }
    var pageS = el('div', { class: 'pj-tabpage' }, [cs, group('Tints and shades', [tints]), el('div', { class: 'pj-fx-lower' }, [el('div', { class: 'pj-label pj-fx-hint', text: 'Lighter tints are on the top row, darker shades on the bottom row.' }), slotS])]);

    var pages = { gradient: [pageG, slotG, 'Gradient'], pattern: [pageP, slotP, 'Pattern'], tint: [pageS, slotS, 'Tint'] }, tabs = {};
    var strip = el('div', { class: 'pj-tabs' }, Object.keys(pages).map(function (k) {
      return (tabs[k] = el('div', { class: 'pj-tab', role: 'tab', text: pages[k][2], onclick: function () { setTab(k); } }));
    }));
    function setTab(k) {
      tab = k;
      for (var q in pages) { tabs[q].classList.toggle('active', q === k); pages[q][0].style.display = q === k ? '' : 'none'; }
      pages[k][1].appendChild(sampleBox);
    }

    var patKey = null;
    function sync() {
      var kind = P.isNone(st.fill) ? null : st.fill.type, grad = kind === 'linear' || kind === 'radial';
      modeRadios.set(grad ? st.mode : null);
      styleRadios.set(grad ? st.style : null);
      [c1, c2, cf, cb, cs].forEach(function (c) { c.sync(); });
      c1.style.display = st.mode === 'preset' ? 'none' : '';
      c2.style.display = st.mode === 'two' ? '' : 'none';
      sliderRow.style.display = !st.mode || st.mode === 'one' ? '' : 'none';
      presetRow.style.display = st.mode === 'preset' ? '' : 'none';
      slider.value = Math.round(st.shade * 100);
      if (st.preset) presetSel.value = st.preset;
      thumbs.forEach(function (t, v) { show(t, fillPreview(gradientFill(st, v), 62, 46)); t.classList.toggle('selected', grad && st.variant === v); });
      if (patKey !== st.fg + st.bg) {
        patKey = st.fg + st.bg;
        P.patterns().forEach(function (p) { show(cells[p.id], fillPreview({ type: 'pattern', pattern: p.id, fg: st.fg, bg: st.bg }, 36, 30)); });
      }
      for (var k in cells) cells[k].classList.toggle('selected', kind === 'pattern' && st.pattern === k);
      patName.textContent = kind === 'pattern' && P.pattern(st.pattern) ? P.pattern(st.pattern).name : '\u00a0';
      tintCells.forEach(function (b, i) {
        var c = tintColor(i); b.style.background = c;
        b.classList.toggle('selected', kind === 'solid' && i !== 10 && String(st.fill.color).toLowerCase() === c);
      });
      show(sample, fillPreview(st.fill, 116, 84));
    }

    var body = el('div', { class: 'pj-fx' }, [strip, pageG, pageP, pageS]);
    setTab(tab);
    sync();
    return PJ.ui.dialog({
      title: opts.title, body: body, width: 460, className: 'pj-fx-dialog',
      buttons: (opts.extraButtons || []).concat([
        { label: 'OK', value: true, primary: true, onClick: function () {
          if (U.equal(st.fill, original)) return;
          var keep = U.clone(st);
          lastFill = { fill: U.clone(st.fill), state: keep };
          opts.onOK(U.clone(st.fill));
        } },
        { label: 'Cancel', value: false, cancel: true }])
    });
  }

  PJ.commands.register('format.fillEffects', {
    label: 'Fill Effects...', icon: 'fill-effects', enabled: supports('fill'),
    run: function () {
      fillDialog({ title: 'Fill Effects', fill: selWith('fill')[0].fill, onOK: function (fill) { PJ.commands.run('format.fill', fill); } });
    }
  });
  PJ.commands.register('format.pageBackground', {
    label: 'Page Background...', icon: 'page-background',
    run: function () {
      function set(fill) { D.setPage({ fill: fill }, { label: 'Page Background' }); }
      fillDialog({
        title: 'Page Background', fill: D.page().fill, onOK: set,
        extraButtons: [{ label: 'No background (white)', value: 'none', onClick: function () { if (!U.equal(D.page().fill, WHITE)) set(U.clone(WHITE)); } }]
      });
    }
  });

  /* =====================================================================================
   * Border Art dialog
   * ===================================================================================== */
  function spinner(value, lo, hi, step, onChange, label) {
    var input = el('input', { type: 'number', class: 'pj-input pj-fx-num', min: lo, max: hi, step: step, value: value, 'aria-label': label });
    function read(fix) {
      var v = parseFloat(input.value);
      if (isNaN(v)) { if (fix) input.value = value; return; }
      value = U.clamp(v, lo, hi);
      if (fix) input.value = value;
      onChange(value);
    }
    input.addEventListener('input', function () { read(false); });
    input.addEventListener('change', function () { read(true); });
    return el('span', { class: 'pj-row pj-fx-spin' }, [input, el('span', { text: 'pt' })]);
  }

  /** A picture border fits a text box or a rectangle. Other shapes can not show one. */
  function borderTargets() { return selWith('borderArt').filter(function (o) { return o.type !== 'shape' || o.shape === 'rect'; }); }

  function borderDialog() {
    // No object in the selection can show a picture border (for example a star): the border goes on the page.
    var targets = borderTargets(), onPage = targets.length === 0;
    var cur = onPage ? D.page().border : (targets.filter(function (o) { return o.borderArt; })[0] || {}).borderArt;
    var st = {
      id: cur ? cur.id : null,
      size: cur ? U.round(cur.size / PT, 1) : 18,
      inset: onPage ? U.round((cur && typeof cur.inset === 'number' ? cur.inset : 24) / PT, 1) : 0
    };
    // On a small box a thick border would cover the text: keep room in the middle.
    var maxSize = onPage ? 80 : U.clamp(Math.floor(Math.min.apply(null, targets.map(function (o) { return Math.min(o.w, o.h); })) * 0.3 / PT), 6, 80);
    if (!cur) st.size = Math.min(st.size, maxSize);
    var changed = false, items = {};
    var preview = el('div', { class: 'pj-sunken pj-fx-bpreview' }), nameLine = el('div', { class: 'pj-label pj-fx-bname' });

    function thumb(id) {
      if (id) return PJ.borders.thumbnail(id, 54, 36);
      var s = svgBox(54, 36);
      s.appendChild(U.svg('rect', { x: 0.5, y: 0.5, width: 53, height: 35, fill: '#fff', stroke: '#c0c0c0', 'stroke-dasharray': '3 2' }));
      return s;
    }
    function row(id, name) {
      var r = el('div', { class: 'pj-list-item pj-fx-bitem', role: 'option', 'data-border': id || '' }, [thumb(id), el('span', { text: name })]);
      r.addEventListener('click', function () { pick(id); });
      items[id || ''] = r;
      return r;
    }
    function pick(id) { st.id = id; changed = true; sync(); }

    var list = el('div', { class: 'pj-list pj-fx-blist', tabindex: 0, role: 'listbox', 'aria-label': 'Available borders' }, [row(null, 'None')]);
    PJ.borders.categories().forEach(function (cat) {
      list.appendChild(el('div', { class: 'pj-fx-bcat', text: cat }));
      PJ.borders.list.forEach(function (b) { if (b.category === cat) list.appendChild(row(b.id, b.name)); });
    });
    var order = [null].concat(PJ.borders.categories().reduce(function (a, cat) {
      return a.concat(PJ.borders.list.filter(function (b) { return b.category === cat; }).map(function (b) { return b.id; }));
    }, []));
    list.addEventListener('keydown', function (e) {
      var d = { ArrowDown: 1, ArrowUp: -1, PageDown: 6, PageUp: -6, Home: -999, End: 999 }[e.key];
      if (!d) return;
      e.preventDefault();
      pick(order[U.clamp(Math.max(0, order.indexOf(st.id)) + d, 0, order.length - 1)]);
      reveal();
    });
    function reveal(center) {
      var r = items[st.id || ''];
      if (!r) return;
      var a = r.getBoundingClientRect(), b = list.getBoundingClientRect();
      if (center) list.scrollTop += a.top - b.top - (b.height - a.height) / 2;
      else if (a.top < b.top) list.scrollTop += a.top - b.top - 4;
      else if (a.bottom > b.bottom) list.scrollTop += a.bottom - b.bottom + 4;
    }

    /** The preview has the true proportions of the target, scaled to fit. */
    function drawPreview() {
      var W = 250, H = 220, m = 8, s = svgBox(W, H), pg = D.page(), t = targets[0];
      var w = onPage ? pg.w : t.w, h = onPage ? pg.h : t.h, inset = onPage ? st.inset * PT : 0;
      var k = Math.min((W - 2 * m) / w, (H - 2 * m) / h, 1.5);
      var g = U.svg('g', { transform: 'translate(' + (W - w * k) / 2 + ' ' + (H - h * k) / 2 + ') scale(' + k + ')' });
      var bg = U.svg('rect', { width: w, height: h });
      var fill = onPage ? pg.fill : t.fill;
      bg.setAttribute('fill', P.isNone(fill) ? '#ffffff' : P.attr(fill, g));
      bg.setAttribute('stroke', '#a0a0a0'); bg.setAttribute('stroke-width', 1 / k);
      g.appendChild(bg);
      if (st.id && w > 2 * inset && h > 2 * inset) {
        var b = PJ.borders.render(st.id, w - 2 * inset, h - 2 * inset, st.size * PT);
        b.setAttribute('transform', 'translate(' + inset + ' ' + inset + ')');
        g.appendChild(b);
      }
      s.appendChild(g);
      show(preview, s);
    }
    function sync() {
      for (var k in items) items[k].classList.toggle('selected', k === (st.id || ''));
      var def = st.id && PJ.borders.get(st.id);
      nameLine.textContent = def ? def.name : 'None';
      drawPreview();
    }

    var what = onPage ? 'the whole page' : targets.length > 1 ? targets.length + ' selected objects' : 'the selected ' + PJ.types.label(targets[0]);
    var form = [el('span', { class: 'pj-label', text: 'Border size:' }), spinner(st.size, 4, Math.max(maxSize, st.size), 1, function (v) { st.size = v; changed = true; drawPreview(); }, 'Border size in points')];
    if (onPage) form.push(el('span', { class: 'pj-label', text: 'Distance from page edge:' }), spinner(st.inset, 0, 144, 1, function (v) { st.inset = v; changed = true; drawPreview(); }, 'Distance from page edge in points'));
    var body = el('div', { class: 'pj-fx-border' }, [
      el('div', { class: 'pj-col' }, [el('div', { class: 'pj-label', text: 'Available borders:' }), list]),
      el('div', { class: 'pj-col pj-fx-bright' }, [el('div', { class: 'pj-label', text: 'Preview:' }), preview, nameLine, el('div', { class: 'pj-fx-form' }, form),
        el('div', { class: 'pj-label pj-fx-apply' }, ['Apply to: ', el('b', { text: what })])])]);
    sync();
    PJ.ui.dialog({
      title: 'Border Art', body: body, width: 520, className: 'pj-fx-dialog',
      buttons: [{ label: 'OK', value: true, primary: true, onClick: function () {
        if (!changed) return;
        var size = U.round(st.size * PT, 2);
        if (onPage) D.setPage({ border: st.id ? { id: st.id, size: size, inset: U.round(st.inset * PT, 2) } : null }, { label: 'Border Art' });
        else D.update(targets.map(function (o) { return o.id; }), { borderArt: st.id ? { id: st.id, size: size } : null }, { label: 'Border Art' });
      } }, { label: 'Cancel', value: false, cancel: true }],
      onShow: function () { reveal(true); try { list.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    });
  }

  PJ.commands.register('format.borderArt', {
    label: 'Border Art...', icon: 'border-art',
    run: borderDialog
  });

  /* =====================================================================================
   * Line Style and Shadow Style: small popups
   * The commands accept an anchor: an element or { x, y } in client coordinates.
   * ===================================================================================== */
  var pop = null, skipFor = null;

  function anchorFor(id, arg) {
    if (arg && (arg.getBoundingClientRect || typeof arg.x === 'number')) return arg;
    var list = document.querySelectorAll('#pj-toolbars [data-command="' + id + '"], #pj-objectbar [data-command="' + id + '"]');
    for (var i = 0; i < list.length; i++) if (list[i].getClientRects().length) return list[i];
    // the toolbar has one shadow button, for format.shadow
    if (id === 'format.shadowStyle') return anchorFor('format.shadow');
    return { x: Math.round(window.innerWidth / 2 - 100), y: 130 };
  }

  function openPopup(id, arg, node) {
    var anchor = anchorFor(id, arg);
    // A second press on the toolbar button only closes the popup.
    if (skipFor && skipFor === anchor) { skipFor = null; return; }
    if (pop) pop.close();
    var me = { close: function () { if (pop === me) handle.close(); } }, handle;
    function closed() {
      if (pop === me) pop = null;
      var e = window.event;
      if (e && e.type === 'mousedown' && anchor.contains && anchor.contains(e.target)) {
        skipFor = anchor;
        document.addEventListener('mouseup', function () { setTimeout(function () { skipFor = null; }, 60); }, { once: true, capture: true });
      }
    }
    if (PJ.ui.popup) handle = PJ.ui.popup(anchor, node, { onClose: closed });
    else handle = plainPopup(anchor, node, closed);
    pop = me;
  }

  /** Stand-in for PJ.ui.popup (dev harness). */
  function plainPopup(anchor, node, onClose) {
    var r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, bottom: anchor.y };
    U.assign(node.style, { position: 'fixed', zIndex: 9600 });
    (document.getElementById('pj-overlays') || document.body).appendChild(node);
    node.style.left = Math.max(2, Math.min(r.left, window.innerWidth - node.offsetWidth - 4)) + 'px';
    node.style.top = Math.max(2, Math.min(r.bottom, window.innerHeight - node.offsetHeight - 4)) + 'px';
    function outside(e) { if (!node.contains(e.target)) close(); }
    function key(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } }
    function close() {
      if (!node.parentNode) return;
      node.parentNode.removeChild(node);
      document.removeEventListener('mousedown', outside, true);
      window.removeEventListener('keydown', key, true);
      onClose();
    }
    document.addEventListener('mousedown', outside, true);
    window.addEventListener('keydown', key, true);
    return { close: close };
  }

  var WEIGHTS = [0.25, 0.5, 0.75, 1, 1.5, 2.25, 3, 4.5, 6];
  var DASHES = [['solid', 'Solid'], ['dash', 'Dash'], ['dot', 'Dot'], ['dashdot', 'Dash Dot']];

  function lineSample(stroke, w) {
    var s = svgBox(w, 16), l = U.svg('path', { d: 'M4 8H' + (w - 4), fill: 'none' });
    P.stroke(l, stroke);
    s.appendChild(l);
    return s;
  }
  function first(key) { var o = selWith(key).filter(function (x) { return x[key]; })[0]; return o ? o[key] : null; }

  PJ.commands.register('format.lineStyle', {
    label: 'Line Style...', icon: 'line-style', enabled: supports('stroke'),
    run: function (arg) {
      var cur = first('stroke'), color = (cur && cur.color) || '#000000';
      if (parseHex(color).every(function (v) { return v > 225; })) color = '#000000';   // white is not visible in the menu
      function item(label, on, art, value) {
        return el('div', { class: 'pj-fx-popitem' + (on ? ' checked' : ''), role: 'menuitem', onclick: function () { if (pop) pop.close(); PJ.commands.run('format.line', value); } }, [el('span', { text: label }), art]);
      }
      var node = el('div', { class: 'pj-fx-popup pj-fx-lines' }, [item('No Line', !cur, null, null)]
        .concat(WEIGHTS.map(function (pt) {
          var px = r4(pt * PT);
          return item(pt + ' pt', !!cur && Math.abs(cur.width - px) < 0.02, lineSample({ color: color, width: px }, 110), { width: px });
        }))
        .concat([el('div', { class: 'pj-fx-sep' })])
        .concat(DASHES.map(function (d) {
          return item(d[1], !!cur && (cur.dash || 'solid') === d[0], lineSample({ color: color, width: 2, dash: d[0] }, 110), { dash: d[0] });
        }))
        .concat([el('div', { class: 'pj-fx-sep' }), el('div', { class: 'pj-fx-popitem', role: 'menuitem', onclick: function () {
          var a = anchorFor('format.lineStyle', arg);
          if (pop) pop.close();
          setTimeout(function () { PJ.ui.colorMenu(a, { value: cur ? cur.color : null, allowNone: true, noneLabel: 'No Line', onPick: function (c) { PJ.commands.run('format.line', c); } }); }, 0);
        } }, [el('span', { text: 'Line Color...' })])]));
      openPopup('format.lineStyle', arg, node);
    }
  });

  var DIRS = [['up left', -1, -1], ['up', 0, -1], ['up right', 1, -1], ['left', -1, 0], ['right', 1, 0], ['down left', -1, 1], ['down', 0, 1], ['down right', 1, 1]];
  var SHADOW_COLORS = [['Gray', '#808080'], ['Silver', '#c0c0c0'], ['Black', '#000000'], ['Navy', '#000080'], ['Red', '#ff0000'], ['Orange', '#ff9900'], ['Green', '#339966'], ['Purple', '#800080']];

  PJ.commands.register('format.shadowStyle', {
    label: 'Shadow Style...', icon: 'shadow', enabled: supports('shadow'),
    run: function (arg) {
      var cur = first('shadow'), color = (cur && cur.color) || '#808080', opacity = cur && typeof cur.opacity === 'number' ? cur.opacity : 1;
      function apply(sh) { if (pop) pop.close(); PJ.commands.run('format.shadow', sh); }
      function withColor(c) { apply(U.assign(cur ? U.clone(cur) : { dx: 5, dy: 5, opacity: 1 }, { color: c })); }   // keeps a WordJam ground shadow
      function tile(dir, dist, word) {
        var dx = dir[1] * dist, dy = dir[2] * dist, s = svgBox(38, 34), k = dist > 6 ? 0.68 : 0.8;
        s.appendChild(U.svg('rect', { x: 10 + dx * k, y: 9 + dy * k, width: 18, height: 16, fill: color }));
        s.appendChild(U.svg('rect', { x: 10, y: 9, width: 18, height: 16, fill: '#ffffff', stroke: '#000000' }));
        return el('div', { class: 'pj-fx-shtile' + (cur && !cur.mode && cur.dx === dx && cur.dy === dy ? ' checked' : ''), title: word + ' shadow, ' + dir[0], role: 'menuitem', onclick: function () { apply({ dx: dx, dy: dy, color: color, opacity: opacity }); } }, [s]);
      }
      var node = el('div', { class: 'pj-fx-popup pj-fx-shadows' }, [
        el('div', { class: 'pj-fx-popitem pj-fx-center' + (cur ? '' : ' checked'), role: 'menuitem', onclick: function () { apply(null); } }, [el('span', { text: 'No Shadow' })]),
        el('div', { class: 'pj-fx-shgrid' }, DIRS.map(function (d) { return tile(d, 4, 'Small'); })),
        el('div', { class: 'pj-fx-sep' }),
        el('div', { class: 'pj-fx-shgrid' }, DIRS.map(function (d) { return tile(d, 10, 'Large'); })),
        el('div', { class: 'pj-fx-sep' }),
        el('div', { class: 'pj-fx-shcolors' }, SHADOW_COLORS.map(function (c) {
          return el('span', { class: 'pj-fx-shcolor' + (cur && cur.color === c[1] ? ' checked' : ''), title: c[0], role: 'menuitem', style: { background: c[1] }, onclick: function () { withColor(c[1]); } });
        })),
        el('div', { class: 'pj-fx-popitem pj-fx-center', role: 'menuitem', onclick: function () {
          var a = anchorFor('format.shadowStyle', arg);
          if (pop) pop.close();
          setTimeout(function () { PJ.ui.colorMenu(a, { value: color, onPick: function (c) { if (c) withColor(c); } }); }, 0);
        } }, [el('span', { text: 'More Shadow Colors...' })])]);
      openPopup('format.shadowStyle', arg, node);
    }
  });
})();
