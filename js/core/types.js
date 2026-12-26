/*
 * PaperJam Publisher 2005 : object type registry and paint helpers.
 *
 * An object type draws itself as SVG in LOCAL coordinates (0,0) to (obj.w,obj.h).
 * PJ.types.render(obj, env) adds the position, rotation, flip, and opacity.
 *
 *   PJ.types.register('shape', {
 *     label: 'AutoShape',                      // name for the status bar and undo labels
 *     props: ['fill', 'stroke', 'shadow'],     // shared format keys this type understands (see FORMAT KEYS)
 *     defaults: function () { return {...} },  // default fields for a new object (include w and h)
 *     render: function (obj, env) { return <SVG element>; },   // env: { forExport:bool, editing:bool }
 *     dblclick: function (obj) {...},          // optional: the stage calls this on a double click
 *     keepAspect: false,                       // optional: corner resize keeps the aspect ratio by default
 *     minW: 8, minH: 8                         // optional
 *   });
 *
 * FORMAT KEYS (the shared vocabulary for toolbars and dialogs):
 *   fill      Fill object (see PJ.paint) or null
 *   stroke    { color:'#000000', width:1, dash:'solid'|'dash'|'dot'|'dashdot' } or null
 *   shadow    { dx:4, dy:4, color:'#808080', opacity:1 } or null   (hard offset shadow, the 2003 way)
 *   opacity   0..1
 *   font      font name from PJ.fonts.list
 *   size      font size in POINTS (1pt = 96/72 px)
 *   color     text color '#rrggbb'
 *   bold, italic, underline   booleans
 *   align     'left'|'center'|'right'|'justify'
 *   valign    'top'|'middle'|'bottom'
 *   flipH, flipV   booleans
 *   borderArt { id:'<border art id>', size:24 } or null    (picture border around the box)
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util;
  var defs = {};

  PJ.types = {
    register: function (type, def) { def.type = type; defs[type] = def; return def; },
    get: function (type) { return defs[type] || null; },
    list: function () { return Object.keys(defs); },
    supports: function (type, key) {
      var d = defs[type];
      return !!(d && d.props && d.props.indexOf(key) >= 0);
    },
    label: function (obj) { var d = defs[obj.type]; return (d && d.label) || obj.type; },

    /** The SVG transform that puts local coordinates onto the page. */
    transform: function (o) {
      var t = 'translate(' + o.x + ' ' + o.y + ')';
      if (o.rot) t += ' rotate(' + o.rot + ' ' + o.w / 2 + ' ' + o.h / 2 + ')';
      if (o.flipH || o.flipV) {
        t += ' translate(' + (o.flipH ? o.w : 0) + ' ' + (o.flipV ? o.h : 0) + ') scale(' + (o.flipH ? -1 : 1) + ' ' + (o.flipV ? -1 : 1) + ')';
      }
      return t;
    },

    /**
     * Render one object in page coordinates: <g data-id="..." data-type="..." transform="..."> local art </g>.
     * An unknown type or a render error gives a gray placeholder box, never an exception.
     */
    render: function (obj, env) {
      var g = U.svg('g', { 'data-id': obj.id, 'data-type': obj.type, transform: PJ.types.transform(obj) });
      if (typeof obj.opacity === 'number' && obj.opacity < 1) g.setAttribute('opacity', obj.opacity);
      var d = defs[obj.type], inner = null;
      try { inner = d ? d.render(obj, env || {}) : null; } catch (e) { console.error('[PJ.types] render failed for', obj.type, e); }
      if (!inner) {
        inner = U.svg('g', null, [
          U.svg('rect', { x: 0, y: 0, width: obj.w, height: obj.h, fill: '#eeeeee', stroke: '#999999', 'stroke-dasharray': '4 3' }),
          U.svg('path', { d: 'M0 0L' + obj.w + ' ' + obj.h + 'M' + obj.w + ' 0L0 ' + obj.h, stroke: '#bbbbbb', fill: 'none' })
        ]);
      }
      g.appendChild(inner);
      return g;
    }
  };

  /* =====================================================================================
   * PJ.paint : fills, strokes, gradients, patterns
   *
   * Fill model:
   *   null or { type:'none' }
   *   { type:'solid',   color:'#ff0000' }
   *   { type:'linear',  angle:90, stops:[ { at:0, color:'#f00' }, { at:1, color:'#00f' } ] }
   *        angle in degrees: 0 = left to right, 90 = top to bottom
   *   { type:'radial',  cx:0.5, cy:0.5, stops:[...] }        first stop is the center
   *   { type:'pattern', pattern:'<pattern id>', fg:'#000000', bg:'#ffffff' }
   * ===================================================================================== */
  var patterns = {};       // id -> { id, name, w, h, draw(fg, bg) -> SVG markup string for one tile }
  var presets = [];        // gradient presets: { id, name, fill }

  function ensureDefs(parent) {
    for (var c = parent.firstChild; c; c = c.nextSibling) if (c.nodeName === 'defs') return c;
    var d = U.svg('defs');
    parent.insertBefore(d, parent.firstChild);
    return d;
  }

  function addStops(el, stops) {
    (stops || []).forEach(function (s) {
      var a = { offset: s.at, 'stop-color': s.color };
      if (typeof s.opacity === 'number') a['stop-opacity'] = s.opacity;
      el.appendChild(U.svg('stop', a));
    });
  }

  PJ.paint = {
    isNone: function (fill) { return !fill || fill.type === 'none'; },
    solid: function (color) { return { type: 'solid', color: color }; },

    /**
     * Returns the value for an SVG `fill` (or `stroke`) attribute.
     * For gradients and patterns it adds the definition to a <defs> inside `parent` (an SVG element that
     * will be in the same document as the painted shape).
     * opts.bbox {x,y,w,h}: make the gradient in user space over this box (use for groups of paths, such as
     * WordArt letters, so that one gradient covers all letters). Default: objectBoundingBox.
     */
    attr: function (fill, parent, opts) {
      if (PJ.paint.isNone(fill)) return 'none';
      if (fill.type === 'solid') return fill.color || '#000000';
      var id = U.uid('p'), d = ensureDefs(parent), bb = opts && opts.bbox, el;
      if (fill.type === 'linear') {
        var r = U.deg2rad(fill.angle || 0), c = Math.cos(r), s = Math.sin(r);
        // endpoints on the unit box so that the gradient covers the box for any angle
        var x1 = 0.5 - c / 2, y1 = 0.5 - s / 2, x2 = 0.5 + c / 2, y2 = 0.5 + s / 2;
        if (bb) {
          el = U.svg('linearGradient', { id: id, gradientUnits: 'userSpaceOnUse',
            x1: bb.x + x1 * bb.w, y1: bb.y + y1 * bb.h, x2: bb.x + x2 * bb.w, y2: bb.y + y2 * bb.h });
        } else {
          el = U.svg('linearGradient', { id: id, x1: x1, y1: y1, x2: x2, y2: y2 });
        }
        addStops(el, fill.stops);
      } else if (fill.type === 'radial') {
        var cx = typeof fill.cx === 'number' ? fill.cx : 0.5, cy = typeof fill.cy === 'number' ? fill.cy : 0.5;
        if (bb) {
          el = U.svg('radialGradient', { id: id, gradientUnits: 'userSpaceOnUse', cx: 0.5, cy: 0.5, r: 0.71,
            gradientTransform: 'translate(' + bb.x + ' ' + bb.y + ') scale(' + bb.w + ' ' + bb.h + ') translate(' + (cx - 0.5) + ' ' + (cy - 0.5) + ')' });
        } else {
          el = U.svg('radialGradient', { id: id, cx: cx, cy: cy, r: 0.71 });
        }
        addStops(el, fill.stops);
      } else if (fill.type === 'pattern') {
        var p = patterns[fill.pattern];
        if (!p) return fill.bg || '#ffffff';
        el = U.svg('pattern', { id: id, patternUnits: 'userSpaceOnUse', width: p.w, height: p.h });
        var bg = fill.bg || '#ffffff', fg = fill.fg || '#000000';
        el.innerHTML = '<rect width="' + p.w + '" height="' + p.h + '" fill="' + bg + '"/>' + p.draw(fg, bg);
      } else {
        return '#000000';
      }
      d.appendChild(el);
      return 'url(#' + id + ')';
    },

    /** Set stroke attributes on an SVG element from a stroke object (or remove the stroke for null). */
    stroke: function (el, stroke) {
      if (!stroke || !stroke.width) { el.setAttribute('stroke', 'none'); return el; }
      var w = stroke.width;
      el.setAttribute('stroke', stroke.color || '#000000');
      el.setAttribute('stroke-width', w);
      el.setAttribute('stroke-linejoin', 'round');
      // 'dot': a dash of almost no length with round caps is a round dot (a longer dash looks like a short dash)
      var dash = { dash: [4 * w, 3 * w], dot: [0.01, 2 * w], dashdot: [4 * w, 2 * w, w, 2 * w] }[stroke.dash];
      if (dash) el.setAttribute('stroke-dasharray', dash.join(' '));
      if (stroke.dash === 'dot') el.setAttribute('stroke-linecap', 'round');
      return el;
    },

    /** A CSS `background` value that previews a fill (for swatches and buttons). */
    css: function (fill) {
      if (PJ.paint.isNone(fill)) return 'transparent';
      if (fill.type === 'solid') return fill.color;
      var stops = (fill.stops || []).map(function (s) { return s.color + ' ' + Math.round(s.at * 100) + '%'; }).join(', ');
      if (fill.type === 'linear') return 'linear-gradient(' + ((fill.angle || 0) + 90) + 'deg, ' + stops + ')';
      if (fill.type === 'radial') {
        var cx = typeof fill.cx === 'number' ? fill.cx : 0.5, cy = typeof fill.cy === 'number' ? fill.cy : 0.5;
        return 'radial-gradient(circle at ' + cx * 100 + '% ' + cy * 100 + '%, ' + stops + ')';
      }
      if (fill.type === 'pattern') {
        var p = patterns[fill.pattern];
        if (!p) return fill.bg || '#ffffff';
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + p.w + '" height="' + p.h + '">' +
          '<rect width="' + p.w + '" height="' + p.h + '" fill="' + (fill.bg || '#ffffff') + '"/>' + p.draw(fill.fg || '#000000', fill.bg || '#ffffff') + '</svg>';
        return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
      }
      return 'transparent';
    },

    /** The first solid color of a fill, for places that need a single color. */
    mainColor: function (fill) {
      if (PJ.paint.isNone(fill)) return null;
      if (fill.type === 'solid') return fill.color;
      if (fill.type === 'pattern') return fill.fg;
      return fill.stops && fill.stops.length ? fill.stops[0].color : null;
    },

    /* ----- pattern fills ----- */
    registerPattern: function (id, def) { def.id = id; patterns[id] = def; return def; },
    patterns: function () { return Object.keys(patterns).map(function (k) { return patterns[k]; }); },
    pattern: function (id) { return patterns[id] || null; },

    /* ----- gradient presets ("Fill Effects") ----- */
    registerPreset: function (id, name, fill) { presets.push({ id: id, name: name, fill: fill }); },
    presets: function () { return presets.slice(); },

    /** The classic 40 color palette, 5 rows of 8. */
    PALETTE: [
      '#000000', '#993300', '#333300', '#003300', '#003366', '#000080', '#333399', '#333333',
      '#800000', '#ff6600', '#808000', '#008000', '#008080', '#0000ff', '#666699', '#808080',
      '#ff0000', '#ff9900', '#99cc00', '#339966', '#33cccc', '#3366ff', '#800080', '#969696',
      '#ff00ff', '#ffcc00', '#ffff00', '#00ff00', '#00ffff', '#00ccff', '#993366', '#c0c0c0',
      '#ff99cc', '#ffcc99', '#ffff99', '#ccffcc', '#ccffff', '#99ccff', '#cc99ff', '#ffffff'
    ]
  };
})();
