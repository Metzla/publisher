/*
 * PaperJam Publisher 2005 : WordJam (type id `wordart`), the stretchy headline text.
 *
 * Object fields:
 *   text        string, '\n' for new lines
 *   font        font name. A bundled font gives real outlines. A system font uses the closest bundled font.
 *   bold, italic
 *   fill        Fill object (PJ.paint). One gradient covers the whole art.
 *   stroke      { color, width, dash } outline, drawn outside the letter edge so that thin fonts stay readable
 *   shadow      { dx, dy, color, opacity }                 hard offset shadow
 *               { mode:'ground', dx, dy, color, opacity }  shadow on the ground. dx gives the lean
 *                                                          (8 = 45 degrees), |dy| the length (10 = full
 *                                                          height), dy < 0 falls to the back, dy > 0 to the front
 *   warp        { type:'<warp id>', amount:0..1 }           see PJ.wordart.warps
 *   extrude     { depth:px, angle:degrees, color }          3D block. Angle 0 = right, 90 = down. Or null.
 *   spacing     tracking factor (1 = normal)
 *   align       'left' | 'center' | 'right' | 'justify' (stretch each line) | 'letter' (letter justify)
 *   sameHeights boolean: every letter is as tall as the line
 *   presetId    id of the gallery style it came from
 *
 * API: PJ.wordart.render(obj, env), .thumbnail(preset, w, h), .naturalSize(obj), .presets, .warps
 * Files: wa-geom.js (outlines and warps), wa-presets.js (gallery), wordart.js (this), wa-ui.js (dialogs, toolbar)
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var WA = (PJ.wordart = PJ.wordart || {});
  var U = PJ.util, G = WA.geom;
  var XLINK = 'http://www.w3.org/1999/xlink';

  WA.EM = 80;                 // pixels per em at the natural size
  WA.SAMPLE = 'WordJam';      // the word in the gallery tiles
  WA.DEFAULT_TEXT = 'Your Text Here';
  WA.presets = WA.presets || [];
  var HEAVY = 1200;           // path commands. Above this the 3D block is drawn in a cheaper way.

  /* ---------- colors ---------- */
  function rgb(c) {
    var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c || '').trim());
    if (!m) return [128, 128, 128];
    var s = m[1];
    if (s.length === 3) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  }
  function mix(c, other, t) {
    var a = rgb(c), b = rgb(other);
    return '#' + [0, 1, 2].map(function (i) {
      var v = Math.round(a[i] + (b[i] - a[i]) * t);
      return (v < 16 ? '0' : '') + v.toString(16);
    }).join('');
  }
  WA.mix = mix;

  /** The side color of the 3D block when the object gives none: a dark shade of the face. */
  function autoSide(obj) {
    var f = obj.fill, c = null;
    if (f && f.stops && f.stops.length) c = f.stops[Math.floor(f.stops.length / 2)].color;
    else c = PJ.paint.mainColor(f) || (obj.stroke && obj.stroke.color) || '#808080';
    return mix(c, '#000000', 0.45);
  }

  function use(id, attrs) {
    var el = U.svg('use', attrs);
    el.setAttribute('href', '#' + id);
    el.setAttributeNS(XLINK, 'xlink:href', '#' + id);
    return el;
  }
  function r2(v) { return Math.round(v * 100) / 100; }

  function metrics(obj, geom, w, h, k) {
    var em = Math.sqrt((w / geom.natW) * (h / geom.natH));
    var hasFill = !PJ.paint.isNone(obj.fill);
    var st = obj.stroke && obj.stroke.width > 0 ? obj.stroke : null;
    var ow = st ? st.width * k : 0;
    if (st && k < 1) ow = Math.max(ow, 0.6);
    var bw = obj.bold ? Math.max(0.5, em * 0.045) : 0;
    return { em: em, hasFill: hasFill, st: st, ow: ow, bw: bw, halo: bw + (hasFill ? 2 * ow : ow) };
  }

  function groundMatrix(sh, h) {
    var lean = U.clamp((typeof sh.dx === 'number' ? sh.dx : 6) / 8, -2, 2);
    var dy = typeof sh.dy === 'number' ? sh.dy : -5;
    var len = U.clamp(Math.abs(dy) / 10, 0.15, 1.2);
    // the foot of the letters (the bottom of the box) stays in place
    if (dy > 0) return { a: 1, b: 0, c: -lean, d: -len, e: lean * h, f: h * (1 + len), lean: lean, len: len, front: true };
    return { a: 1, b: 0, c: -lean, d: len, e: lean * h, f: h * (1 - len), lean: lean, len: len, front: false };
  }

  /* ---------- render ---------- */
  WA.render = function (obj, env) {
    env = env || {};
    var w = Math.max(1, obj.w || 1), h = Math.max(1, obj.h || 1), k = env.fx || 1;
    var g = U.svg('g');
    var defs = U.svg('defs');
    g.appendChild(defs);
    if (!env.thumb) g.appendChild(U.svg('rect', { x: 0, y: 0, width: w, height: h, fill: 'none', 'pointer-events': 'all' }));
    var geom = G ? G.get(obj) : null;
    if (!geom || geom.empty) {
      if (!env.forExport && !env.thumb) {
        g.appendChild(U.svg('rect', { x: 0.5, y: 0.5, width: w - 1, height: h - 1, fill: 'none', stroke: '#9a9a9a', 'stroke-dasharray': '4 3' }));
      }
      return g;
    }
    var id = U.uid('wa');
    defs.appendChild(U.svg('path', { id: id, d: G.pathData(geom, w, h) }));
    var m = metrics(obj, geom, w, h, k);

    // 3D block (made first, drawn after the shadow)
    // The side is widened with a stroke so that it fits the outlined (or bold) face. For a font with very
    // detailed outlines that stroke costs too much: there the block is made a little deeper instead.
    var ex = obj.extrude, wallEls = [], wallId = null, heavy = geom.cmds.length > HEAVY, wallStroke = 'none';
    if (ex && ex.depth > 0) {
      var ang = (typeof ex.angle === 'number' ? ex.angle : 45) * Math.PI / 180;
      var depth = ex.depth * k + (heavy ? m.halo / 2 : 0);
      var dx = r2(depth * Math.cos(ang)), dy = r2(depth * Math.sin(ang));
      if (dx || dy) {
        var side = ex.color || autoSide(obj);
        var wall = G.wallData(geom, w, h, dx, dy);
        wallId = id + 'w';
        defs.appendChild(U.svg('path', { id: wallId, d: wall.all }));
        var wu = use(wallId, { fill: side });
        if (!heavy) { wallStroke = r2(Math.max(m.halo, 0.6)); wu.setAttribute('stroke', side); wu.setAttribute('stroke-width', wallStroke); wu.setAttribute('stroke-linejoin', 'round'); }
        wallEls.push(wu);
        if (wall.lit && dy !== 0) {
          wallEls.push(U.svg('path', { d: wall.lit, fill: dy > 0 ? mix(side, '#000000', 0.32) : mix(side, '#ffffff', 0.3) }));
        }
      }
    }

    // shadow
    var sh = obj.shadow;
    if (sh && (sh.mode === 'ground' || sh.dx || sh.dy)) {
      var col = sh.color || '#808080';
      var sg = U.svg('g', { fill: m.hasFill ? col : 'none', stroke: m.halo > 0 ? col : 'none', 'stroke-width': r2(m.halo), 'stroke-linejoin': 'round' });
      if (typeof sh.opacity === 'number' && sh.opacity < 1) sg.setAttribute('opacity', sh.opacity);
      if (sh.mode === 'ground') {
        var gm = groundMatrix(sh, h);
        sg.setAttribute('transform', 'matrix(' + [gm.a, gm.b, r2(gm.c), r2(gm.d), r2(gm.e), r2(gm.f)].join(' ') + ')');
      } else {
        sg.setAttribute('transform', 'translate(' + r2((sh.dx || 0) * k) + ' ' + r2((sh.dy || 0) * k) + ')');
      }
      sg.appendChild(use(id));
      if (wallId) sg.appendChild(wallStroke === 'none' ? use(wallId, { fill: col, stroke: 'none' }) : use(wallId, { fill: col, stroke: col, 'stroke-width': wallStroke }));
      g.appendChild(sg);
    }

    wallEls.forEach(function (el) { g.appendChild(el); });

    // outline (behind the face, thus it grows to the outside only) and face
    if (m.hasFill) {
      if (m.ow > 0) {
        var o = use(id, { fill: 'none' });
        PJ.paint.stroke(o, { color: m.st.color, width: r2(m.bw + 2 * m.ow), dash: m.st.dash });
        g.appendChild(o);
      }
      var paint = PJ.paint.attr(obj.fill, g, { bbox: { x: 0, y: 0, w: w, h: h } });
      var face = use(id, { fill: paint });
      if (m.bw > 0) { face.setAttribute('stroke', paint); face.setAttribute('stroke-width', r2(m.bw)); face.setAttribute('stroke-linejoin', 'round'); }
      g.appendChild(face);
    } else if (m.ow > 0) {
      var line = use(id, { fill: 'none' });
      PJ.paint.stroke(line, { color: m.st.color, width: r2(m.bw + m.ow), dash: m.st.dash });
      g.appendChild(line);
    }
    return g;
  };

  /** Space that the effects need outside the box, in px: { l, t, r, b }. */
  WA.overhang = function (obj, w, h, k) {
    k = k || 1;
    var geom = G ? G.get(obj) : null;
    var o = { l: 0, t: 0, r: 0, b: 0 };
    if (!geom || geom.empty) return o;
    var m = metrics(obj, geom, w, h, k), half = m.halo / 2;
    o.l = o.t = o.r = o.b = half;
    function grow(dx, dy) {
      o.l = Math.max(o.l, half - dx); o.r = Math.max(o.r, half + dx);
      o.t = Math.max(o.t, half - dy); o.b = Math.max(o.b, half + dy);
    }
    var ex = obj.extrude, ex0 = 0, ey0 = 0;
    if (ex && ex.depth > 0) {
      var ang = (typeof ex.angle === 'number' ? ex.angle : 45) * Math.PI / 180;
      ex0 = ex.depth * k * Math.cos(ang); ey0 = ex.depth * k * Math.sin(ang);
      grow(ex0, ey0);
    }
    var sh = obj.shadow;
    if (sh && sh.mode === 'ground') {
      var gm = groundMatrix(sh, h);
      if (gm.lean > 0) o.r = Math.max(o.r, half + gm.lean * h); else o.l = Math.max(o.l, half - gm.lean * h);
      if (gm.front) o.b = Math.max(o.b, half + gm.len * h);
      else if (gm.len > 1) o.t = Math.max(o.t, half + (gm.len - 1) * h);
    } else if (sh && (sh.dx || sh.dy)) {
      grow((sh.dx || 0) * k + Math.max(0, ex0), (sh.dy || 0) * k + Math.max(0, ey0));
      grow((sh.dx || 0) * k + Math.min(0, ex0), (sh.dy || 0) * k + Math.min(0, ey0));
    }
    return o;
  };

  /** The size at which the letters have their own proportions (80 px per em). */
  WA.naturalSize = function (obj, exact) {
    var geom = G ? G.get(obj) : null;
    if (!geom || geom.empty) return { w: 240, h: 80 };
    if (exact) return { w: geom.natW * WA.EM, h: geom.natH * WA.EM };
    return { w: Math.max(8, Math.round(geom.natW * WA.EM)), h: Math.max(8, Math.round(geom.natH * WA.EM)) };
  };

  /**
   * A gallery tile: the sample word in the style of `preset` ({ id, name, style } or a plain style object).
   * opts.text: another word. opts.stretch: how far the art may be stretched in height to fill the tile (default 1.7).
   */
  WA.thumbnail = function (preset, w, h, opts) {
    opts = opts || {};
    var style = preset && preset.style ? preset.style : (preset || {});
    var obj = U.assign({ type: 'wordart', text: opts.text || WA.SAMPLE }, U.clone(style));
    var svg = U.svg('svg', { xmlns: U.SVGNS, width: w, height: h, viewBox: '0 0 ' + w + ' ' + h });
    var nat = WA.naturalSize(obj), pad = typeof opts.pad === 'number' ? opts.pad : 3;
    var maxStretch = opts.stretch || 1.7;
    var sx = 1, sy = 1, o = null;
    // two rounds: the effects scale with the art, and the art has to leave room for the effects
    for (var round = 0; round < 3; round++) {
      var fx = Math.sqrt(sx * sy);
      o = WA.overhang(obj, nat.w * sx, nat.h * sy, fx);
      var availW = Math.max(4, w - 2 * pad - o.l - o.r), availH = Math.max(4, h - 2 * pad - o.t - o.b);
      sx = availW / nat.w;
      sy = Math.min(availH / nat.h, sx * maxStretch);
      if (sy * maxStretch < sx) sx = sy * maxStretch;
    }
    obj.w = nat.w * sx; obj.h = nat.h * sy;
    var k = Math.sqrt(sx * sy);
    o = WA.overhang(obj, obj.w, obj.h, k);
    var inner = WA.render(obj, { fx: k, thumb: true });
    var ox = (w - (obj.w + o.l + o.r)) / 2 + o.l, oy = (h - (obj.h + o.t + o.b)) / 2 + o.t;
    inner.setAttribute('transform', 'translate(' + r2(ox) + ' ' + r2(oy) + ')');
    svg.appendChild(inner);
    return svg;
  };

  WA.preset = function (id) {
    for (var i = 0; i < WA.presets.length; i++) if (WA.presets[i].id === id) return WA.presets[i];
    return null;
  };

  /** The style fields of an object (what a gallery preset sets). */
  WA.STYLE_KEYS = ['font', 'fill', 'stroke', 'shadow', 'warp', 'extrude', 'bold', 'italic', 'spacing', 'sameHeights', 'align'];

  /** A full object patch for a preset: every style key gets a value, so that no part of the old style stays. */
  WA.stylePatch = function (preset) {
    var s = U.clone(preset.style || {});
    return {
      presetId: preset.id,
      font: s.font || (PJ.fonts && PJ.fonts.defaultFont) || 'Comic Neue',
      fill: s.fill === undefined ? { type: 'solid', color: '#000000' } : s.fill,
      stroke: s.stroke || null,
      shadow: s.shadow || null,
      warp: s.warp || { type: 'plain', amount: 0.5 },
      extrude: s.extrude || null,
      bold: !!s.bold, italic: !!s.italic,
      spacing: typeof s.spacing === 'number' ? s.spacing : 1,
      sameHeights: !!s.sameHeights,
      align: s.align || 'center'
    };
  };

  /* ---------- type ---------- */
  PJ.types.register('wordart', {
    label: 'WordJam',
    props: ['fill', 'stroke', 'shadow', 'font', 'bold', 'italic', 'align', 'opacity'],
    defaults: function () {
      return {
        text: WA.DEFAULT_TEXT, font: 'Titan One', bold: false, italic: false,
        fill: { type: 'linear', angle: 90, stops: [{ at: 0, color: '#6fb1ff' }, { at: 1, color: '#0a3a9c' }] },
        stroke: { color: '#06245f', width: 1.5, dash: 'solid' }, shadow: null,
        warp: { type: 'plain', amount: 0.5 }, extrude: null, spacing: 1, align: 'center', sameHeights: false,
        w: 440, h: 90
      };
    },
    render: WA.render,
    dblclick: function (obj) {
      if (PJ.sel && obj && !PJ.sel.has(obj.id)) PJ.sel.set(obj.id);
      if (PJ.commands) PJ.commands.run('wordart.editText');
    },
    minW: 12, minH: 12
  });
})();
