/*
 * PaperJam Publisher 2005 : text layout for text boxes and AutoShape labels, and the `text` type.
 *
 * All text is pure SVG (<text> lines, no foreignObject). The word wrap is done here with a canvas
 * 2D context, with the same rules as an HTML textarea (white-space: pre-wrap), thus the in-place
 * editor of the stage shows the same lines as the page.
 *
 *   PJ.textbox.rect(obj)            -> { x, y, w, h }   the text area in local coordinates
 *   PJ.textbox.layout(obj, width)   -> { lines:[{ text, w, last, gaps }], lineH, baseline, height }
 *   PJ.textbox.render(obj, opts)    -> SVG <g> with the text lines (opts.color overrides the text color)
 *   PJ.textbox.hasText(obj)
 *   PJ.textbox.fontPx(obj), .fontCSS(obj) (canvas font string), .clearCache()
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util;

  var ctx = null;
  var widths = {};          // font string -> { text -> width }
  var widthCount = 0;
  var metricsCache = {};    // font string + line height -> { lineH, baseline }
  var probeHost = null;

  function context() {
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    return ctx;
  }

  function fontName(o) { return o.font || (PJ.fonts && PJ.fonts.defaultFont) || 'Arial'; }
  function fontFamily(o) { return PJ.fonts ? PJ.fonts.css(fontName(o)) : '"' + fontName(o) + '", sans-serif'; }
  function fontPx(o) { return U.round((o.size > 0 ? o.size : 12) * 96 / 72, 3); }
  function fontCSS(o) {
    return (o.italic ? 'italic ' : '') + (o.bold ? 'bold ' : '') + fontPx(o) + 'px ' + fontFamily(o);
  }
  function lineHeightOf(o) { return o.lineHeight > 0 ? o.lineHeight : 1.2; }

  function measure(font, text) {
    var m = widths[font] || (widths[font] = {});
    var w = m[text];
    if (w === undefined) {
      if (widthCount > 20000) { widths = {}; widthCount = 0; m = widths[font] = {}; }
      var c = context();
      c.font = font;
      w = m[text] = c.measureText(text).width;
      widthCount++;
    }
    return w;
  }

  /**
   * Line height in px and the distance from the top of a line to the text baseline, as the HTML layout
   * of the browser does it (measured with a hidden probe element).
   */
  function metrics(o) {
    var font = fontCSS(o), lh = lineHeightOf(o), key = font + '|' + lh;
    var m = metricsCache[key];
    if (m) return m;
    var px = fontPx(o), lineH = px * lh, baseline = null;
    if (document.body) {
      if (!probeHost) {
        probeHost = U.el('div', { 'aria-hidden': 'true', style: { position: 'absolute', left: '-9999px', top: '0', visibility: 'hidden',
          whiteSpace: 'pre', pointerEvents: 'none', padding: '0', border: '0', margin: '0' } });
      }
      if (!probeHost.parentNode) document.body.appendChild(probeHost);
      var mark = U.el('span', { style: { display: 'inline-block', width: '0', height: '0', verticalAlign: 'baseline' } });
      var line = U.el('div', { style: { fontFamily: fontFamily(o), fontSize: px + 'px', fontWeight: o.bold ? 'bold' : 'normal',
        fontStyle: o.italic ? 'italic' : 'normal', lineHeight: String(lh), margin: '0', padding: '0' } }, [mark, 'Hg']);
      probeHost.appendChild(line);
      var r1 = line.getBoundingClientRect(), r2 = mark.getBoundingClientRect();
      if (r1.height > 0) { baseline = r2.bottom - r1.top; lineH = r1.height; }
      probeHost.removeChild(line);
    }
    if (baseline === null || !isFinite(baseline)) {
      var c = context();
      c.font = font;
      var tm = c.measureText('Hg');
      var asc = tm.fontBoundingBoxAscent || px * 0.8, desc = tm.fontBoundingBoxDescent || px * 0.2;
      baseline = (lineH - (asc + desc)) / 2 + asc;
    }
    m = metricsCache[key] = { lineH: lineH, baseline: baseline };
    return m;
  }

  /** Break one word that is wider than the line into pieces that fit (at least one character each). */
  function breakWord(font, word, maxW, out) {
    var chars = Array.from(word), piece = '';
    for (var i = 0; i < chars.length; i++) {
      var next = piece + chars[i];
      if (piece && measure(font, next) > maxW) { out.push(piece); piece = chars[i]; }
      else piece = next;
    }
    return piece;   // the rest (not yet a full line)
  }

  /** Word wrap. Returns lines: { text (no trailing spaces), w, last (last line of a paragraph), gaps } */
  function wrap(text, font, maxW) {
    var lines = [];
    var eps = 0.01;
    String(text === undefined || text === null ? '' : text).replace(/\r\n?/g, '\n').split('\n').forEach(function (para) {
      // tokens: runs of spaces, and words (a word can end with a hyphen: a break is allowed after it)
      var tokens = para.match(/[ \t]+|[^ \t-]*[A-Za-z\u00C0-\u024F]-(?=[A-Za-z\u00C0-\u024F])|[^ \t]+/g) || [];
      var line = '', hasWord = false;
      function push(s) { lines.push({ text: s, last: false }); }
      tokens.forEach(function (tok) {
        if (tok.charAt(0) === ' ' || tok.charAt(0) === '\t') { line += tok; return; }
        if (hasWord && measure(font, line + tok) > maxW + eps) {
          push(line);
          line = ''; hasWord = false;
        }
        if (!hasWord && measure(font, line + tok) > maxW + eps) {
          // one word that is too long for a line: break it between characters
          var pieces = [];
          var rest = breakWord(font, line + tok, maxW + eps, pieces);
          pieces.forEach(push);
          line = rest;
        } else {
          line += tok;
        }
        hasWord = true;
      });
      push(line);
      lines[lines.length - 1].last = true;
    });
    lines.forEach(function (ln) {
      ln.text = ln.text.replace(/[ \t]+$/, '');
      ln.w = ln.text ? measure(font, ln.text) : 0;
      ln.gaps = (ln.text.match(/ /g) || []).length;
    });
    return lines;
  }

  /** Extra padding of the text area: Border Art takes room inside the box. */
  function borderInset(o) {
    return o.borderArt && o.borderArt.id && PJ.borders ? (o.borderArt.size || 24) : 0;
  }

  function rect(o) {
    var pad = (typeof o.padding === 'number' ? o.padding : 6) + borderInset(o);
    var x = 0, y = 0, w = o.w, h = o.h;
    if (o.type === 'shape' && PJ.shapes) {
      var s = PJ.shapes.get(o.shape), ins = (s && s.inset) || [0, 0, 0, 0];
      // a flip mirrors the outline but not the label: mirror the inset too
      var l = o.flipH ? ins[2] : ins[0], r = o.flipH ? ins[0] : ins[2];
      var t = o.flipV ? ins[3] : ins[1], b = o.flipV ? ins[1] : ins[3];
      x = w * l; y = h * t; w = w * (1 - l - r); h = h * (1 - t - b);
      if (o.stroke && o.stroke.width) pad += o.stroke.width / 2;
    }
    var pw = Math.min(pad, Math.max(0, w / 2 - 4)), ph = Math.min(pad, Math.max(0, h / 2 - 2));
    return { x: x + pw, y: y + ph, w: Math.max(8, w - 2 * pw), h: Math.max(0, h - 2 * ph) };
  }

  function layout(o, width) {
    var font = fontCSS(o), m = metrics(o);
    var lines = wrap(o.text, font, width);
    return { lines: lines, lineH: m.lineH, baseline: m.baseline, height: lines.length * m.lineH, font: font };
  }

  /** The same underline for the SVG text and for the HTML editor (CSS text). */
  function underlineCSS(o) {
    var px = fontPx(o);
    return 'text-decoration:underline;text-decoration-thickness:' + U.round(Math.max(1, px / 14), 2) + 'px';
  }

  function hasText(o) { return typeof o.text === 'string' && o.text.length > 0; }

  /**
   * The text lines of an object as an SVG group, in local coordinates.
   * The group is mirrored back when the object is flipped: text stays readable, as in the classic program.
   */
  function render(o, opts) {
    opts = opts || {};
    var r = rect(o), L = layout(o, r.w);
    var align = o.align || (o.type === 'shape' ? 'center' : 'left');
    var valign = o.valign || (o.type === 'shape' ? 'middle' : 'top');
    var y0 = r.y;
    if (valign === 'middle') y0 = r.y + (r.h - L.height) / 2;
    else if (valign === 'bottom') y0 = r.y + r.h - L.height;
    var g = U.svg('g', {
      class: 'pj-text',
      'font-family': fontFamily(o), 'font-size': fontPx(o),
      'font-weight': o.bold ? 'bold' : 'normal', 'font-style': o.italic ? 'italic' : 'normal',
      fill: opts.color || o.color || '#000000', stroke: 'none',
      'pointer-events': 'none'
    });
    g.setAttribute('style', 'white-space:pre');
    if (o.flipH || o.flipV) {
      g.setAttribute('transform', 'translate(' + (o.flipH ? o.w : 0) + ' ' + (o.flipV ? o.h : 0) + ') scale(' + (o.flipH ? -1 : 1) + ' ' + (o.flipV ? -1 : 1) + ')');
    }
    for (var i = 0; i < L.lines.length; i++) {
      var ln = L.lines[i];
      if (!ln.text) continue;
      var a = { y: U.round(y0 + i * L.lineH + L.baseline, 2) };
      if (align === 'center') { a.x = U.round(r.x + r.w / 2, 2); a['text-anchor'] = 'middle'; }
      else if (align === 'right') { a.x = U.round(r.x + r.w, 2); a['text-anchor'] = 'end'; }
      else {
        a.x = U.round(r.x, 2);
        if (align === 'justify' && !ln.last && ln.gaps > 0 && ln.w < r.w) {
          a['word-spacing'] = U.round((r.w - ln.w) / ln.gaps, 3);
        }
      }
      var t = U.svg('text', a);
      t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
      if (o.underline) t.setAttribute('style', underlineCSS(o));
      t.textContent = ln.text;
      g.appendChild(t);
    }
    return g;
  }

  PJ.textbox = {
    rect: rect,
    layout: layout,
    render: render,
    hasText: hasText,
    metrics: metrics,
    fontPx: fontPx,
    fontCSS: fontCSS,
    fontFamily: fontFamily,
    underlineCSS: underlineCSS,
    lineHeight: lineHeightOf,
    measure: function (o, text) { return measure(fontCSS(o), text); },
    clearCache: function () { widths = {}; widthCount = 0; metricsCache = {}; }
  };

  /** A copy offset for a hard shadow, in local coordinates: the shadow keeps its page direction when
   *  the object is rotated or flipped. */
  PJ.textbox.localOffset = function (o, dx, dy) {
    var p = U.rotatePoint(dx, dy, 0, 0, -(o.rot || 0));
    return { x: U.round(o.flipH ? -p.x : p.x, 2), y: U.round(o.flipV ? -p.y : p.y, 2) };
  };

  /* ============================== the `text` type ============================== */
  PJ.types.register('text', {
    label: 'Text Box',
    props: ['fill', 'stroke', 'shadow', 'opacity', 'font', 'size', 'color', 'bold', 'italic', 'underline',
      'align', 'valign', 'lineHeight', 'padding', 'flipH', 'flipV', 'borderArt'],
    editable: true,
    minW: 12, minH: 12,
    defaults: function () {
      return {
        w: 260, h: 120, text: '', font: PJ.fonts ? PJ.fonts.defaultFont : 'Arial', size: 16, color: '#000000',
        bold: false, italic: false, underline: false, align: 'left', valign: 'top', lineHeight: 1.2,
        fill: null, stroke: null, shadow: null, padding: 6, borderArt: null
      };
    },
    render: function (o, env) {
      var g = U.svg('g');
      var hasFill = !PJ.paint.isNone(o.fill);
      var hasLine = !!(o.stroke && o.stroke.width);
      var art = o.borderArt && o.borderArt.id && PJ.borders ? o.borderArt : null;
      var boxed = hasFill || hasLine || art;
      var showText = !env.editing && hasText(o);
      var sh = o.shadow, off = sh ? PJ.textbox.localOffset(o, sh.dx || 0, sh.dy || 0) : null;
      if (sh && boxed) {
        var s = U.svg('rect', { x: off.x, y: off.y, width: o.w, height: o.h });
        if (hasFill || art) { s.setAttribute('fill', sh.color || '#808080'); }
        else { s.setAttribute('fill', 'none'); PJ.paint.stroke(s, { color: sh.color || '#808080', width: o.stroke.width, dash: o.stroke.dash }); }
        if (typeof sh.opacity === 'number' && sh.opacity < 1) s.setAttribute('opacity', sh.opacity);
        g.appendChild(s);
      }
      if (hasFill || (hasLine && !art)) {
        var box = U.svg('rect', { x: 0, y: 0, width: o.w, height: o.h });
        box.setAttribute('fill', PJ.paint.attr(o.fill, g));
        PJ.paint.stroke(box, art ? null : o.stroke);
        g.appendChild(box);
      }
      if (art) {
        try { var b = PJ.borders.render(art.id, o.w, o.h, art.size || 24); if (b) g.appendChild(b); } catch (e) { /* the border module is not ready */ }
      }
      if (showText) {
        if (sh && !boxed) {
          // no box: the text itself casts the shadow
          var ts = render(o, { color: sh.color || '#808080' });
          var wrapG = U.svg('g', { transform: 'translate(' + off.x + ' ' + off.y + ')' }, [ts]);
          if (typeof sh.opacity === 'number' && sh.opacity < 1) wrapG.setAttribute('opacity', sh.opacity);
          g.appendChild(wrapG);
        }
        g.appendChild(render(o));
      }
      return g;
    }
  });
})();
