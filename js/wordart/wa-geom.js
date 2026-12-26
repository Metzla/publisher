/*
 * PaperJam Publisher 2005 : WordJam geometry engine.
 *
 * Pipeline:
 *   1. layout   text + font -> glyph outlines as cubic pieces in "em" units (y down), one record per line
 *   2. warp     each piece is cut into short parts and pushed through a warp function. The result is a
 *               cubic Hermite fit of the warped curve (end points and end tangents are exact), thus
 *               straight edges bend smoothly and joins stay smooth.
 *   3. fit      the warped art is normalized to the box (0,0)-(1,1). The natural size (in em) is kept
 *               for PJ.wordart.naturalSize.
 *   4. output   pathData(geom, w, h) scales the normalized art to the object box. A live resize only
 *               repeats step 4.
 *
 * API (internal to the WordJam module):  PJ.wordart.geom
 *   get(obj)                      -> geom  (cached by text, font, italic, spacing, warp, options)
 *   fromBlock(block, warp, amt)   -> geom  (no cache)
 *   barsBlock(rows, cols, aspect) -> block of plain bars, for the warp picker icons
 *   pathData(geom, w, h)          -> 'M...z' path string in box pixels
 *   wallData(geom, w, h, dx, dy)  -> { all, lit } path strings for the side faces of the 3D block
 *   resolveFont(name)             -> { name, ot } (substitutes a bundled font for a system font)
 *   list                          -> [{ id, name, amount:bool }]  warp definitions
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var WA = (PJ.wordart = PJ.wordart || {});
  var PI = Math.PI;

  /* =====================================================================================
   * Fonts
   * ===================================================================================== */
  // A system font has no outline data in the page. Use the closest bundled font instead.
  var SUBST = {
    'Arial': 'Arimo', 'Verdana': 'Arimo', 'Tahoma': 'Arimo', 'Trebuchet MS': 'Arimo',
    'Arial Black': 'Archivo Black', 'Impact': 'Anton',
    'Times New Roman': 'Tinos', 'Georgia': 'Tinos',
    'Courier New': 'Cousine', 'Lucida Console': 'Cousine',
    'Comic Sans MS': 'Comic Neue', 'Papyrus': 'Macondo Swash Caps', 'Brush Script MT': 'Kaushan Script'
  };

  function resolveFont(name) {
    var F = PJ.fonts;
    if (!F || !F.getOT) return null;
    var tries = [name, SUBST[name], F.defaultFont, 'Arimo'];
    for (var i = 0; i < tries.length; i++) {
      if (!tries[i]) continue;
      var ot = F.getOT(tries[i]);
      if (ot) return { name: tries[i], ot: ot };
    }
    return null;
  }

  var fontInfo = {};   // name -> { upm, asc, desc, glyphs:{}, kern:bool }

  function fontMetrics(res) {
    var fi = fontInfo[res.name];
    if (fi) return fi;
    var ot = res.ot, upm = ot.unitsPerEm || 1000;
    function extent(chars, top) {
      var best = null;
      for (var i = 0; i < chars.length; i++) {
        var g = ot.charToGlyph(chars.charAt(i));
        if (!g || !g.index) continue;
        var bb = g.getBoundingBox();
        if (!(bb.y2 > bb.y1)) continue;
        var val = top ? bb.y2 : -bb.y1;
        if (best === null || val > best) best = val;
      }
      return best;
    }
    var asc = extent('HEdbl', true), desc = extent('pgqy', false);
    if (asc === null || asc <= 0) asc = (ot.ascender || upm * 0.8);
    if (desc === null || desc < 0) desc = Math.abs(ot.descender || upm * 0.2);
    asc /= upm; desc /= upm;
    if (desc > asc * 0.6) desc = asc * 0.6;
    fi = fontInfo[res.name] = { upm: upm, asc: asc, desc: desc, glyphs: {}, kern: true };
    return fi;
  }

  /** Outline of one glyph as contours of cubic pieces, in em units, y down, origin on the baseline. */
  function glyphShape(fi, glyph) {
    var gs = fi.glyphs[glyph.index];
    if (gs) return gs;
    var s = 1 / fi.upm, cmds = [], contours = [], cur = null, x0 = 0, y0 = 0, sx = 0, sy = 0;
    try { cmds = (glyph.path && glyph.path.commands) || []; } catch (e) { cmds = []; }
    function line(x, y) {
      if (Math.abs(x - x0) < 1e-9 && Math.abs(y - y0) < 1e-9) return;
      cur.p.push(x0, y0, x0 + (x - x0) / 3, y0 + (y - y0) / 3, x0 + (x - x0) * 2 / 3, y0 + (y - y0) * 2 / 3, x, y);
      cur.ln.push(1);
      x0 = x; y0 = y;
    }
    function close() {
      if (cur) {
        line(sx, sy);
        if (cur.ln.length) contours.push(cur);
      }
      cur = null;
    }
    for (var i = 0; i < cmds.length; i++) {
      var c = cmds[i], x, y;
      if (c.type === 'M') {
        close();
        cur = { p: [], ln: [] };
        x0 = sx = c.x * s; y0 = sy = -c.y * s;
      } else if (!cur) {
        continue;
      } else if (c.type === 'L') {
        line(c.x * s, -c.y * s);
      } else if (c.type === 'Q') {
        var qx = c.x1 * s, qy = -c.y1 * s;
        x = c.x * s; y = -c.y * s;
        cur.p.push(x0, y0, x0 + (qx - x0) * 2 / 3, y0 + (qy - y0) * 2 / 3, x + (qx - x) * 2 / 3, y + (qy - y) * 2 / 3, x, y);
        cur.ln.push(0);
        x0 = x; y0 = y;
      } else if (c.type === 'C') {
        x = c.x * s; y = -c.y * s;
        cur.p.push(x0, y0, c.x1 * s, -c.y1 * s, c.x2 * s, -c.y2 * s, x, y);
        cur.ln.push(0);
        x0 = x; y0 = y;
      } else if (c.type === 'Z') {
        close();
      }
    }
    close();
    var top = 0, bottom = 0;
    if (contours.length) {
      var bb = glyph.getBoundingBox();
      top = -bb.y2 * s; bottom = -bb.y1 * s;
    }
    gs = fi.glyphs[glyph.index] = { contours: contours, top: top, bottom: bottom, adv: (glyph.advanceWidth || 0) * s };
    return gs;
  }

  /* =====================================================================================
   * Cubic helpers
   * ===================================================================================== */
  // Extremes of a 1D cubic (a, b, c, d). Calls put(value) for end points and inner extremes.
  function cubicRange(a, b, c, d, r) {
    if (a < r[0]) r[0] = a; if (a > r[1]) r[1] = a;
    if (d < r[0]) r[0] = d; if (d > r[1]) r[1] = d;
    if (b >= r[0] && b <= r[1] && c >= r[0] && c <= r[1]) return;   // hull is inside: no new extreme
    var A = -a + 3 * b - 3 * c + d, B = 2 * (a - 2 * b + c), C = b - a, t, k;
    var ts = [];
    if (Math.abs(A) < 1e-12) { if (Math.abs(B) > 1e-12) ts.push(-C / B); }
    else {
      var D = B * B - 4 * A * C;
      if (D >= 0) { D = Math.sqrt(D); ts.push((-B + D) / (2 * A), (-B - D) / (2 * A)); }
    }
    for (k = 0; k < ts.length; k++) {
      t = ts[k];
      if (t > 0 && t < 1) {
        var m = 1 - t, val = m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d;
        if (val < r[0]) r[0] = val; if (val > r[1]) r[1] = val;
      }
    }
  }

  function cubicAt(a, b, c, d, t) {
    var m = 1 - t;
    return m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d;
  }

  /* =====================================================================================
   * Layout
   * block = { lines:[{ p:[8 numbers per piece], ln:[1 = straight], st:[1 = starts a contour],
   *                    l, r, t, b (ink box), base }], x, y, w, h }
   * ===================================================================================== */
  var SHEAR = 0.21;   // synthetic italic
  var FALLBACK = 'Arimo';   // has the widest character set of the bundled fonts

  function layoutText(text, res, o) {
    var ot = res.ot, fi = fontMetrics(res), s = 1 / fi.upm;
    var rows = String(text === undefined || text === null ? '' : text).replace(/\r/g, '').replace(/\t/g, ' ').split('\n');
    while (rows.length > 1 && !rows[rows.length - 1].trim()) rows.pop();
    while (rows.length > 1 && !rows[0].trim()) rows.shift();
    var spacing = typeof o.spacing === 'number' && o.spacing > 0 ? o.spacing : 1;
    var same = !!o.sameHeights, shear = o.italic ? SHEAR : 0;
    var LH = same ? fi.asc * 1.14 : (fi.asc + fi.desc) * 1.08;
    var lines = [], li, k, i;
    var fb = null, fbInfo = null, fbTried = false;
    function fallback() {
      if (fbTried) return fb;
      fbTried = true;
      if (res.name !== FALLBACK && PJ.fonts && PJ.fonts.getOT) {
        var fbOT = PJ.fonts.getOT(FALLBACK);
        if (fbOT) { fb = { name: FALLBACK, ot: fbOT }; fbInfo = fontMetrics(fb); }
      }
      return fb;
    }

    for (li = 0; li < rows.length; li++) {
      var glyphs, chars = null;
      try { glyphs = ot.stringToGlyphs(rows[li]); } catch (e) { glyphs = []; }
      // a character that the font does not have: take it from the fallback font (only when no ligature
      // changed the glyph count, so that glyph k is character k)
      if (glyphs.some(function (gl) { return !gl.index; }) && fallback()) {
        chars = Array.from(rows[li]);
        if (chars.length !== glyphs.length) chars = null;
      }
      var base = li * LH, x = 0;
      var L = { p: [], ln: [], st: [], gi: [], l: Infinity, r: -Infinity, t: Infinity, b: -Infinity, base: base, firstInk: -1, lastInk: -1 };
      for (k = 0; k < glyphs.length; k++) {
        var g = glyphs[k], gs = glyphShape(fi, g), gk = 1;
        if (chars && !g.index && chars[k].trim()) {
          var fg = null;
          try { fg = fb.ot.charToGlyph(chars[k]); } catch (e) { fg = null; }
          if (fg && fg.index) { gs = glyphShape(fbInfo, fg); gk = fi.asc / fbInfo.asc; }
        }
        if (k > 0 && fi.kern) {
          try { x += (ot.getKerningValue(glyphs[k - 1], g) || 0) * s * spacing; } catch (e) { fi.kern = false; }
        }
        if (gs.contours.length) {
          // vertical map of this glyph. Same letter heights: the ink box of the glyph fills the band.
          var ky = gk, oy = 0, gh = (gs.bottom - gs.top) * gk;
          if (same && gh > fi.asc * 0.3) { ky = gk * fi.asc / gh; oy = -gs.bottom * ky; }
          for (var ci = 0; ci < gs.contours.length; ci++) {
            var c = gs.contours[ci], cp = c.p;
            for (i = 0; i < c.ln.length; i++) {
              for (var j = 0; j < 8; j += 2) {
                var gy = cp[i * 8 + j + 1] * ky + oy;
                L.p.push(x + cp[i * 8 + j] * gk - shear * gy, base + gy);
              }
              L.ln.push(c.ln[i]);
              L.st.push(i === 0 ? 1 : 0);
              L.gi.push(k);
            }
          }
          if (L.firstInk < 0) L.firstInk = k;
          L.lastInk = k;
        }
        x += gs.adv * gk * spacing;
      }
      lineBounds(L);
      lines.push(L);
    }

    // alignment between lines
    var maxW = 0;
    for (li = 0; li < lines.length; li++) if (lines[li].r > lines[li].l) maxW = Math.max(maxW, lines[li].r - lines[li].l);
    var align = o.align || 'center';
    for (li = 0; li < lines.length; li++) {
      var Ln = lines[li];
      if (!(Ln.r > Ln.l)) continue;
      var w = Ln.r - Ln.l, sx = 1, dx = -Ln.l, n = Ln.ln.length, P = Ln.p;
      if (lines.length > 1 && w < maxW - 1e-9) {
        if (align === 'justify') sx = maxW / w;
        else if (align === 'letter' && Ln.lastInk > Ln.firstInk) {
          var extra = (maxW - w) / (Ln.lastInk - Ln.firstInk);
          for (i = 0; i < n; i++) {
            var sh = (Ln.gi[i] - Ln.firstInk) * extra;
            for (k = 0; k < 8; k += 2) P[i * 8 + k] += sh;
          }
        }
        else if (align === 'right') dx += maxW - w;
        else if (align === 'left') dx += 0;
        else dx += (maxW - w) / 2;   // center (also letter justify of a line with one glyph)
      }
      for (i = 0; i < P.length; i += 2) P[i] = (P[i] - Ln.l) * sx + Ln.l + dx;
      lineBounds(Ln);
    }
    return finishBlock(lines);
  }

  function lineBounds(L) {
    var rx = [Infinity, -Infinity], ry = [Infinity, -Infinity], P = L.p;
    for (var i = 0; i < P.length; i += 8) {
      cubicRange(P[i], P[i + 2], P[i + 4], P[i + 6], rx);
      cubicRange(P[i + 1], P[i + 3], P[i + 5], P[i + 7], ry);
    }
    L.l = rx[0]; L.r = rx[1]; L.t = ry[0]; L.b = ry[1];
  }

  function finishBlock(lines) {
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, any = false;
    lines.forEach(function (L) {
      if (!(L.r > L.l) && !(L.b > L.t)) return;
      any = true;
      x0 = Math.min(x0, L.l); x1 = Math.max(x1, L.r); y0 = Math.min(y0, L.t); y1 = Math.max(y1, L.b);
    });
    if (!any) return { lines: lines, x: 0, y: 0, w: 1, h: 1, empty: true };
    return { lines: lines, x: x0, y: y0, w: Math.max(x1 - x0, 1e-6), h: Math.max(y1 - y0, 1e-6), empty: false };
  }

  /** A block of plain bars (rows of `cols` blocks), for the warp icons. */
  function barsBlock(rows, cols, aspect) {
    var lines = [], rowH = 1 / (rows + (rows - 1) * 0.55), gap = rowH * 0.55, W = aspect || 2.2;
    for (var r = 0; r < rows; r++) {
      var L = { p: [], ln: [], st: [], gi: [], base: 0 };
      var t = r * (rowH + gap), b = t + rowH, cw = W / (cols + (cols - 1) * 0.22), cg = cw * 0.22;
      for (var c = 0; c < cols; c++) {
        var l = c * (cw + cg), rr = l + cw;
        var pts = [[l, t], [rr, t], [rr, b], [l, b]];
        for (var k = 0; k < 4; k++) {
          var a = pts[k], q = pts[(k + 1) % 4];
          L.p.push(a[0], a[1], a[0] + (q[0] - a[0]) / 3, a[1] + (q[1] - a[1]) / 3, a[0] + (q[0] - a[0]) * 2 / 3, a[1] + (q[1] - a[1]) * 2 / 3, q[0], q[1]);
          L.ln.push(1); L.st.push(k === 0 ? 1 : 0); L.gi.push(c);
        }
      }
      L.base = b;
      lineBounds(L);
      lines.push(L);
    }
    return finishBlock(lines);
  }

  /* =====================================================================================
   * Warps
   * A warp has build(block, amount) -> map(x, y, lineIndex, out) in block units (em), and hints:
   *   affine: the map keeps straight lines and curve types (control points are mapped directly)
   *   du, dv: parts per full block width or height (subdivision before the warp)
   *   kinks:  u positions where the map has a corner (pieces are cut there)
   * ===================================================================================== */
  function env(fn, hints) {
    var w = hints || {};
    w.build = function (B, a) {
      var asp = B.h / B.w;
      return function (x, y, li, out) {
        fn((x - B.x) / B.w, (y - B.y) / B.h, a, out, asp);
        out[0] *= B.w; out[1] *= B.h;
      };
    };
    return w;
  }
  function cl(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function arcAngle(a) { return cl(a, 0.04, 0.96) * 2 * PI; }

  /** Text on a circular arc. dir 1: over the top of the circle. dir -1: under the bottom. */
  function archBuild(dir, angleFn, maxStretch) {
    return function (B, a) {
      var theta = angleFn(a, B);
      var rMid = B.w / theta, minMid = B.h * 1.1;
      if (rMid < minMid) {
        // short text: stretch it along the arc, but not without limit (use a smaller angle instead)
        rMid = minMid;
        if (maxStretch && rMid * theta > B.w * maxStretch) theta = B.w * maxStretch / rMid;
      }
      var yMid = B.y + B.h / 2;
      return function (x, y, li, out) {
        var phi = ((x - B.x) / B.w - 0.5) * theta;
        if (dir > 0) { var r = rMid + (yMid - y); out[0] = r * Math.sin(phi); out[1] = -r * Math.cos(phi); }
        else { var r2 = rMid + (y - yMid); out[0] = r2 * Math.sin(phi); out[1] = r2 * Math.cos(phi); }
      };
    };
  }

  /** The badge: first line over the top, last line under the bottom, the lines between in the middle. */
  function buttonBuild(B, a) {
    var lines = B.lines.filter(function (L) { return L.r > L.l; });
    if (lines.length < 2) return archBuild(1, arcAngle, 1.3)(B, a);
    var theta = cl(a, 0.1, 0.95) * PI * 5 / 3;         // 0.5 -> 150 degrees
    var top = lines[0], bot = lines[lines.length - 1], mid = lines.slice(1, lines.length - 1);
    var hT = top.b - top.t, hB = bot.b - bot.t, T = Math.max(hT, hB);
    var rIn = Math.max(Math.max(top.r - top.l, bot.r - bot.l) / theta - T / 2, T * 0.9);
    var mx = 0, my = 0, ms = 1;
    if (mid.length) {
      var ml = Infinity, mr = -Infinity, mt = Infinity, mb = -Infinity;
      mid.forEach(function (L) { ml = Math.min(ml, L.l); mr = Math.max(mr, L.r); mt = Math.min(mt, L.t); mb = Math.max(mb, L.b); });
      mx = (ml + mr) / 2; my = (mt + mb) / 2;
      var half = Math.sqrt((mr - ml) * (mr - ml) + (mb - mt) * (mb - mt)) / 2;
      rIn = Math.max(rIn, half * 0.62 / 0.86);
      ms = Math.min(1.5, 0.86 * rIn / half);
    }
    var iTop = B.lines.indexOf(top), iBot = B.lines.indexOf(bot);
    return function (x, y, li, out) {
      var phi, r;
      if (li === iTop) {
        phi = ((x - top.l) / (top.r - top.l) - 0.5) * theta;
        r = rIn + (top.b - y) / hT * T;
        out[0] = r * Math.sin(phi); out[1] = -r * Math.cos(phi);
      } else if (li === iBot) {
        phi = ((x - bot.l) / (bot.r - bot.l) - 0.5) * theta;
        r = rIn + (y - bot.t) / hB * T;
        out[0] = r * Math.sin(phi); out[1] = r * Math.cos(phi);
      } else {
        out[0] = (x - mx) * ms; out[1] = (y - my) * ms;
      }
    };
  }

  // Fade up and down: the narrow side loses a share of the width that depends on the proportions of the
  // text, so that a long line does not lean over flat.
  function fadeK(a, asp) { return Math.min(0.9, 1.3 * a * Math.min(1, 2.4 * asp)); }
  function sinPi(u) { return Math.sin(PI * cl(u, 0, 1)); }
  function tent(u) { return Math.abs(2 * u - 1); }   // 1 at the ends, 0 in the middle

  var WARPS = [
    { id: 'plain', name: 'Plain Text', amount: false, affine: true,
      build: function () { return function (x, y, li, out) { out[0] = x; out[1] = y; }; } },
    { id: 'archUp', name: 'Arch Up', du: 30, dv: 1, build: archBuild(1, arcAngle, 1.3) },
    { id: 'archDown', name: 'Arch Down', du: 30, dv: 1, build: archBuild(-1, arcAngle, 1.3) },
    { id: 'circle', name: 'Circle', amount: false, du: 40, dv: 1,
      build: archBuild(1, function (a, B) { return 2 * PI * B.w / (B.w + Math.min(0.5, B.w * 0.08)); }) },
    { id: 'button', name: 'Button', du: 30, dv: 1, build: buttonBuild },

    env(function (u, v, a, o) { o[0] = u; o[1] = v - 0.5 * a * Math.sin(2 * PI * u); }, { id: 'wave', name: 'Wave', du: 18 }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v - 0.36 * a * Math.sin(4 * PI * u); }, { id: 'doubleWave', name: 'Double Wave', du: 32 }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v + 0.6 * a * (0.25 + 0.75 * u) * Math.sin(2.5 * PI * u); }, { id: 'flag', name: 'Flag', du: 24 }),

    env(function (u, v, a, o) { o[0] = u; o[1] = v + (v - 0.5) * 1.8 * a * sinPi(u); }, { id: 'inflate', name: 'Inflate', du: 12 }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v - (v - 0.5) * Math.min(0.85, 0.9 * a) * sinPi(u); }, { id: 'deflate', name: 'Deflate', du: 12 }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v - (1 - v) * 1.1 * a * sinPi(u); }, { id: 'inflateTop', name: 'Inflate Top', du: 12 }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v + v * 1.1 * a * sinPi(u); }, { id: 'inflateBottom', name: 'Inflate Bottom', du: 12 }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v + (1 - v) * Math.min(0.9, a) * sinPi(u); }, { id: 'deflateTop', name: 'Deflate Top', du: 12 }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v - v * Math.min(0.9, a) * sinPi(u); }, { id: 'deflateBottom', name: 'Deflate Bottom', du: 12 }),

    env(function (u, v, a, o) { o[0] = u; o[1] = v + 2 * a * (1 - u); }, { id: 'slantUp', name: 'Slant Up', affine: true }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v + 2 * a * u; }, { id: 'slantDown', name: 'Slant Down', affine: true }),

    env(function (u, v, a, o) { o[0] = u; o[1] = 0.5 + (v - 0.5) * (1 - Math.min(0.94, 1.4 * a) * u); }, { id: 'fadeRight', name: 'Fade Right', du: 3, dv: 2 }),
    env(function (u, v, a, o) { o[0] = u; o[1] = 0.5 + (v - 0.5) * (1 - Math.min(0.94, 1.4 * a) * (1 - u)); }, { id: 'fadeLeft', name: 'Fade Left', du: 3, dv: 2 }),
    env(function (u, v, a, o, asp) { o[0] = 0.5 + (u - 0.5) * (1 - fadeK(a, asp) * (1 - v)); o[1] = v; }, { id: 'fadeUp', name: 'Fade Up', du: 2, dv: 3 }),
    env(function (u, v, a, o, asp) { o[0] = 0.5 + (u - 0.5) * (1 - fadeK(a, asp) * v); o[1] = v; }, { id: 'fadeDown', name: 'Fade Down', du: 2, dv: 3 }),

    env(function (u, v, a, o) { var t = Math.min(0.88, 1.5 * a) * tent(u); o[0] = u; o[1] = t + v * (1 - t); }, { id: 'triangleUp', name: 'Triangle Up', du: 3, dv: 2, kinks: [0.5] }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v * (1 - Math.min(0.88, 1.5 * a) * tent(u)); }, { id: 'triangleDown', name: 'Triangle Down', du: 3, dv: 2, kinks: [0.5] }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v + 1.2 * a * tent(u); }, { id: 'chevronUp', name: 'Chevron Up', du: 1, dv: 1, kinks: [0.5] }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v + 1.2 * a * (1 - tent(u)); }, { id: 'chevronDown', name: 'Chevron Down', du: 1, dv: 1, kinks: [0.5] }),

    env(function (u, v, a, o) { var t = 2 * u - 1; o[0] = u; o[1] = v - 0.9 * a * (1 - t * t); }, { id: 'canUp', name: 'Can Up', du: 12 }),
    env(function (u, v, a, o) { var t = 2 * u - 1; o[0] = u; o[1] = v + 0.9 * a * (1 - t * t); }, { id: 'canDown', name: 'Can Down', du: 12 }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v + 1.6 * a * (1 - Math.sin(PI / 2 * cl(u, 0, 1))); }, { id: 'curveUp', name: 'Curve Up', du: 12 }),
    env(function (u, v, a, o) { o[0] = u; o[1] = v + 1.6 * a * (1 - Math.cos(PI / 2 * cl(u, 0, 1))); }, { id: 'curveDown', name: 'Curve Down', du: 12 }),

    env(function (u, v, a, o) {
      var k1 = Math.min(0.88, 1.4 * a), k2 = Math.min(0.5, 0.6 * a), top = k1 * (1 - u), bot = 1 - k2 * u;
      o[0] = u; o[1] = top + v * (bot - top);
    }, { id: 'cascadeUp', name: 'Cascade Up', du: 3, dv: 2 }),
    env(function (u, v, a, o) {
      var k1 = Math.min(0.88, 1.4 * a), k2 = Math.min(0.5, 0.6 * a), top = k1 * u, bot = 1 - k2 * (1 - u);
      o[0] = u; o[1] = top + v * (bot - top);
    }, { id: 'cascadeDown', name: 'Cascade Down', du: 3, dv: 2 })
  ];
  var warpById = {};
  WARPS.forEach(function (w) { warpById[w.id] = w; });

  /* =====================================================================================
   * Warp a block -> normalized geometry
   * geom = { cmds:[0 M | 1 L | 2 C | 3 Z], pts:Float64Array (normalized 0..1), natW, natH (em),
   *          orient (+1: contours run clockwise on screen), empty, cache:{} }
   * ===================================================================================== */
  var DELTA = 1e-3;

  function fromBlock(B, warpId, amount) {
    var W = warpById[warpId] || warpById.plain;
    var a = typeof amount === 'number' ? cl(amount, 0, 1) : 0.5;
    if (B.empty) return { cmds: [], pts: new Float64Array(0), natW: 1, natH: 1, orient: 1, empty: true, cache: {} };
    var map = W.build(B, a);
    var du = W.du || 1, dv = W.dv || 1, kinks = W.kinks || null, affine = !!W.affine;
    var cmds = [], pts = [], o = [0, 0], o2 = [0, 0];
    var bx = B.x, bw = B.w, bh = B.h;

    for (var li = 0; li < B.lines.length; li++) {
      var L = B.lines[li], P = L.p, n = L.ln.length, open = false;
      for (var i = 0; i < n; i++) {
        var q = i * 8;
        var x0 = P[q], y0 = P[q + 1], x1 = P[q + 2], y1 = P[q + 3], x2 = P[q + 4], y2 = P[q + 5], x3 = P[q + 6], y3 = P[q + 7];
        if (L.st[i]) {
          if (open) cmds.push(3);
          map(x0, y0, li, o);
          cmds.push(0); pts.push(o[0], o[1]);
          open = true;
        }
        if (affine) {
          if (L.ln[i]) { map(x3, y3, li, o); cmds.push(1); pts.push(o[0], o[1]); }
          else {
            cmds.push(2);
            map(x1, y1, li, o); pts.push(o[0], o[1]);
            map(x2, y2, li, o); pts.push(o[0], o[1]);
            map(x3, y3, li, o); pts.push(o[0], o[1]);
          }
          continue;
        }
        // break points: 0, kink crossings, 1
        var ts = [0, 1];
        if (kinks) {
          for (var ki = 0; ki < kinks.length; ki++) {
            var X = bx + kinks[ki] * bw;
            var lo = Math.min(x0, x1, x2, x3), hi = Math.max(x0, x1, x2, x3);
            if (X <= lo || X >= hi) continue;
            var prevT = 0, prevF = x0 - X;
            for (var sIdx = 1; sIdx <= 6; sIdx++) {
              var tt = sIdx / 6, f = cubicAt(x0, x1, x2, x3, tt) - X;
              if (f === 0) { if (sIdx < 6) ts.push(tt); }   // a sample point is exactly on the kink
              else if ((prevF < 0 && f > 0) || (prevF > 0 && f < 0)) {
                var ta = prevT, tb = tt, fa = prevF;
                for (var it = 0; it < 40; it++) {
                  var tm = (ta + tb) / 2, fm = cubicAt(x0, x1, x2, x3, tm) - X;
                  if ((fa < 0) === (fm < 0)) { ta = tm; fa = fm; } else tb = tm;
                }
                var root = (ta + tb) / 2;
                if (root > 1e-4 && root < 1 - 1e-4) ts.push(root);
              }
              prevT = tt; prevF = f;
            }
          }
          if (ts.length > 2) ts.sort(function (p, r) { return p - r; });
        }
        var extU = (Math.abs(x1 - x0) + Math.abs(x2 - x1) + Math.abs(x3 - x2)) / bw;
        var extV = (Math.abs(y1 - y0) + Math.abs(y2 - y1) + Math.abs(y3 - y2)) / bh;
        for (var si = 0; si + 1 < ts.length; si++) {
          var t0 = ts[si], t1 = ts[si + 1], span = t1 - t0;
          var parts = Math.max(1, Math.ceil(Math.max(extU * du, extV * dv) * span - 1e-9));
          if (parts > 64) parts = 64;
          var h = span / parts, d = h * DELTA;
          for (var pi = 0; pi < parts; pi++) {
            var ta2 = t0 + pi * h, tb2 = pi === parts - 1 ? t1 : ta2 + h;
            map(cubicAt(x0, x1, x2, x3, ta2), cubicAt(y0, y1, y2, y3, ta2), li, o);
            var ax = o[0], ay = o[1];
            map(cubicAt(x0, x1, x2, x3, ta2 + d), cubicAt(y0, y1, y2, y3, ta2 + d), li, o2);
            var c1x = ax + (o2[0] - ax) / (3 * DELTA), c1y = ay + (o2[1] - ay) / (3 * DELTA);
            map(cubicAt(x0, x1, x2, x3, tb2), cubicAt(y0, y1, y2, y3, tb2), li, o);
            var ex = o[0], ey = o[1];
            map(cubicAt(x0, x1, x2, x3, tb2 - d), cubicAt(y0, y1, y2, y3, tb2 - d), li, o2);
            cmds.push(2);
            pts.push(c1x, c1y, ex - (ex - o2[0]) / (3 * DELTA), ey - (ey - o2[1]) / (3 * DELTA), ex, ey);
          }
        }
      }
      if (open) cmds.push(3);
    }
    return normalize(cmds, pts);
  }

  function normalize(cmds, pts) {
    var rx = [Infinity, -Infinity], ry = [Infinity, -Infinity];
    var j = 0, cx = 0, cy = 0, sx = 0, sy = 0, area = 0, i;
    for (i = 0; i < cmds.length; i++) {
      var c = cmds[i];
      if (c === 0) {
        cx = sx = pts[j]; cy = sy = pts[j + 1]; j += 2;
        if (cx < rx[0]) rx[0] = cx; if (cx > rx[1]) rx[1] = cx;
        if (cy < ry[0]) ry[0] = cy; if (cy > ry[1]) ry[1] = cy;
      } else if (c === 1) {
        var lx = pts[j], ly = pts[j + 1]; j += 2;
        if (lx < rx[0]) rx[0] = lx; if (lx > rx[1]) rx[1] = lx;
        if (ly < ry[0]) ry[0] = ly; if (ly > ry[1]) ry[1] = ly;
        area += cx * ly - lx * cy;
        cx = lx; cy = ly;
      } else if (c === 2) {
        var ex = pts[j + 4], ey = pts[j + 5];
        cubicRange(cx, pts[j], pts[j + 2], ex, rx);
        cubicRange(cy, pts[j + 1], pts[j + 3], ey, ry);
        area += cx * ey - ex * cy;
        cx = ex; cy = ey; j += 6;
      } else {
        area += cx * sy - sx * cy;
        cx = sx; cy = sy;
      }
    }
    var w = rx[1] - rx[0], h = ry[1] - ry[0];
    if (!(w > 1e-9)) { rx[0] -= 0.01; w = 0.02; }
    if (!(h > 1e-9)) { ry[0] -= 0.01; h = 0.02; }
    var out = new Float64Array(pts.length);
    for (i = 0; i < pts.length; i += 2) { out[i] = (pts[i] - rx[0]) / w; out[i + 1] = (pts[i + 1] - ry[0]) / h; }
    return { cmds: cmds, pts: out, natW: w, natH: h, orient: area >= 0 ? 1 : -1, empty: cmds.length === 0, cache: {} };
  }

  /* =====================================================================================
   * Cache
   * ===================================================================================== */
  var cache = new Map(), CACHE_MAX = 120;

  function warpOf(obj) {
    var w = obj.warp;
    if (typeof w === 'string') return { type: w, amount: 0.5 };
    return { type: (w && w.type) || 'plain', amount: w && typeof w.amount === 'number' ? w.amount : 0.5 };
  }

  function getGeom(obj) {
    var res = resolveFont(obj.font);
    if (!res) return null;
    var w = warpOf(obj);
    var spacing = typeof obj.spacing === 'number' ? obj.spacing : 1;
    var key = [res.name, obj.text, obj.italic ? 1 : 0, spacing, w.type, w.amount, obj.align || 'center', obj.sameHeights ? 1 : 0].join('\u0001');
    var g = cache.get(key);
    if (g) { cache.delete(key); cache.set(key, g); return g; }
    var block = layoutText(obj.text, res, { spacing: spacing, italic: !!obj.italic, sameHeights: !!obj.sameHeights, align: obj.align });
    g = fromBlock(block, w.type, w.amount);
    cache.set(key, g);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
    return g;
  }

  /* =====================================================================================
   * Output
   * ===================================================================================== */
  function n2(v) { return v < 0 ? v / 100 : ' ' + v / 100; }

  /** The face outline scaled to the box (w, h). Relative commands, 0.01 px steps. */
  function pathData(g, w, h) {
    var key = w + 'x' + h;
    if (g.cache.dKey === key) return g.cache.d;
    var c = g.cmds, p = g.pts, n = c.length, j = 0, s = '', cx = 0, cy = 0, mx = 0, my = 0;
    var kx = w * 100, ky = h * 100, X, Y, X1, Y1, X2, Y2;
    for (var i = 0; i < n; i++) {
      switch (c[i]) {
        case 0:
          cx = mx = Math.round(p[j] * kx); cy = my = Math.round(p[j + 1] * ky); j += 2;
          s += 'M' + cx / 100 + ' ' + cy / 100;
          break;
        case 1:
          X = Math.round(p[j] * kx); Y = Math.round(p[j + 1] * ky); j += 2;
          s += 'l' + (X - cx) / 100 + n2(Y - cy);
          cx = X; cy = Y;
          break;
        case 2:
          X1 = Math.round(p[j] * kx); Y1 = Math.round(p[j + 1] * ky);
          X2 = Math.round(p[j + 2] * kx); Y2 = Math.round(p[j + 3] * ky);
          X = Math.round(p[j + 4] * kx); Y = Math.round(p[j + 5] * ky); j += 6;
          s += 'c' + (X1 - cx) / 100 + n2(Y1 - cy) + n2(X2 - cx) + n2(Y2 - cy) + n2(X - cx) + n2(Y - cy);
          cx = X; cy = Y;
          break;
        default:
          s += 'z'; cx = mx; cy = my;
      }
    }
    g.cache.dKey = key; g.cache.d = s;
    return s;
  }

  /**
   * Side faces of the 3D block: every edge of the face sweeps a four sided patch along (dx, dy).
   * All patches run the same way around, thus a nonzero fill gives the union.
   *   all: every patch (the whole side of the block)
   *   lit: only the visible patches of edges that run mostly left to right (the top or bottom walls),
   *        for a second shade.
   */
  function wallData(g, w, h, dx, dy) {
    var key = w + 'x' + h + ':' + dx + ',' + dy;
    if (g.cache.wKey === key) return g.cache.wall;
    var c = g.cmds, p = g.pts, n = c.length, j = 0, cx = 0, cy = 0, mx = 0, my = 0;
    var all = '', lit = '', orient = g.orient;
    var DX = Math.round(dx * 100) / 100, DY = Math.round(dy * 100) / 100;
    function r(v) { return Math.round(v * 100) / 100; }
    function sp(v) { return v < 0 ? '' + v : ' ' + v; }

    function patch(ax, ay, x1, y1, x2, y2, bx, by, straight) {
      var ex = bx - ax, ey = by - ay;
      var cross = straight ? ex * dy - ey * dx
        : ((x1 - ax) * dy - (y1 - ay) * dx) + 2 * ((x2 - x1) * dy - (y2 - y1) * dx) + ((bx - x2) * dy - (by - y2) * dx);
      if (Math.abs(cross) < 1e-4) return;
      var s, fwd, back;
      if (straight) { fwd = 'l' + r(ex) + sp(r(ey)); back = 'l' + r(-ex) + sp(r(-ey)); }
      else {
        fwd = 'c' + r(x1 - ax) + sp(r(y1 - ay)) + sp(r(x2 - ax)) + sp(r(y2 - ay)) + sp(r(ex)) + sp(r(ey));
        back = 'c' + r(x2 - bx) + sp(r(y2 - by)) + sp(r(x1 - bx)) + sp(r(y1 - by)) + sp(r(-ex)) + sp(r(-ey));
      }
      if (cross > 0) s = 'M' + r(ax) + ' ' + r(ay) + fwd + 'l' + DX + sp(DY) + back + 'z';
      else s = 'M' + r(ax + dx) + ' ' + r(ay + dy) + fwd + 'l' + (-DX) + sp(-DY) + back + 'z';
      all += s;
      if (orient * cross < 0 && Math.abs(ex) > Math.abs(ey)) lit += s;
    }

    function curve(ax, ay, x1, y1, x2, y2, bx, by) {
      // a very short piece: its chord is good enough for a side face
      if ((bx - ax) * (bx - ax) + (by - ay) * (by - ay) < 9) { patch(ax, ay, 0, 0, 0, 0, bx, by, true); return; }
      // cut where the tangent is parallel to the sweep, so that no patch folds over itself
      var q0 = (x1 - ax) * dy - (y1 - ay) * dx, q1 = (x2 - x1) * dy - (y2 - y1) * dx, q2 = (bx - x2) * dy - (by - y2) * dx;
      var A = q0 - 2 * q1 + q2, B = 2 * (q1 - q0), C = q0, ts = [];
      if (Math.abs(A) < 1e-9) { if (Math.abs(B) > 1e-9) ts.push(-C / B); }
      else {
        var D = B * B - 4 * A * C;
        if (D > 0) { D = Math.sqrt(D); ts.push((-B - D) / (2 * A), (-B + D) / (2 * A)); }
      }
      ts = ts.filter(function (t) { return t > 0.02 && t < 0.98; }).sort(function (u, v) { return u - v; });
      if (!ts.length) { patch(ax, ay, x1, y1, x2, y2, bx, by, false); return; }
      var done = 0;
      for (var k = 0; k <= ts.length; k++) {
        if (k === ts.length) { patch(ax, ay, x1, y1, x2, y2, bx, by, false); break; }
        var t = (ts[k] - done) / (1 - done);
        // de Casteljau split at t
        var abx = ax + (x1 - ax) * t, aby = ay + (y1 - ay) * t;
        var bcx = x1 + (x2 - x1) * t, bcy = y1 + (y2 - y1) * t;
        var cdx = x2 + (bx - x2) * t, cdy = y2 + (by - y2) * t;
        var abcx = abx + (bcx - abx) * t, abcy = aby + (bcy - aby) * t;
        var bcdx = bcx + (cdx - bcx) * t, bcdy = bcy + (cdy - bcy) * t;
        var px = abcx + (bcdx - abcx) * t, py = abcy + (bcdy - abcy) * t;
        patch(ax, ay, abx, aby, abcx, abcy, px, py, false);
        ax = px; ay = py; x1 = bcdx; y1 = bcdy; x2 = cdx; y2 = cdy;
        done = ts[k];
      }
    }

    for (var i = 0; i < n; i++) {
      var X, Y;
      switch (c[i]) {
        case 0: cx = mx = p[j] * w; cy = my = p[j + 1] * h; j += 2; break;
        case 1:
          X = p[j] * w; Y = p[j + 1] * h; j += 2;
          patch(cx, cy, 0, 0, 0, 0, X, Y, true);
          cx = X; cy = Y;
          break;
        case 2:
          X = p[j + 4] * w; Y = p[j + 5] * h;
          curve(cx, cy, p[j] * w, p[j + 1] * h, p[j + 2] * w, p[j + 3] * h, X, Y);
          cx = X; cy = Y; j += 6;
          break;
        default:
          if (Math.abs(cx - mx) > 1e-6 || Math.abs(cy - my) > 1e-6) patch(cx, cy, 0, 0, 0, 0, mx, my, true);
          cx = mx; cy = my;
      }
    }
    g.cache.wKey = key;
    g.cache.wall = { all: all, lit: lit };
    return g.cache.wall;
  }

  WA.geom = {
    get: getGeom,
    fromBlock: fromBlock,
    layoutText: layoutText,
    barsBlock: barsBlock,
    pathData: pathData,
    wallData: wallData,
    resolveFont: resolveFont,
    warpOf: warpOf,
    list: WARPS,
    byId: function (id) { return warpById[id] || null; },
    clearCache: function () { cache.clear(); }
  };
  WA.warps = WARPS.map(function (w) { return { id: w.id, name: w.name, amount: w.amount !== false }; });
})();
