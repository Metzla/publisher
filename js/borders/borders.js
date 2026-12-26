/*
 * PaperJam Publisher 2005 : Border Art renderer.
 *
 *   PJ.borders.register(id, def)      see border-art.js for the art
 *   PJ.borders.list                   [{ id, name, category }]
 *   PJ.borders.get(id)                the definition, or null
 *   PJ.borders.render(id, w, h, size) SVG <g>: a frame just inside (0,0)-(w,h)
 *   PJ.borders.thumbnail(id, w, h)    standalone <svg>
 *
 * A definition has { name, category } and one of these two:
 *   draw(w, h, s, uid) -> SVG markup for the full frame (lines, mitered frames)
 *   tiles: [markup, ...] in the TOP edge position: x runs along the edge from 0 to len*100, y runs from 0
 *          (outer edge) to 100 (inner edge). Many tiles = they take turns around the frame, clockwise.
 *     len          tile length in units of the border size (default 1)
 *     upright      the picture stays upright on all four sides. Default: tiles turn with the side.
 *     cont         a continuous band: tiles stretch to touch. Default: tiles keep their shape and spread out.
 *     bands        [[y0, y1, color], ...] plain rings under the tiles, with exact joints at the corners
 *     corner       markup for the TOP LEFT corner (100 x 100). It turns for the other corners.
 *                  Default: the next tile in the sequence.
 *     cornerUpright  the corner picture does not turn
 *     rare         a tile that shows up exactly once in the frame
 * In all markup '@' is a unique id prefix (for gradients).
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util;
  var defs = {}, list = [];
  var INK = 'stroke="#1a1a1a" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" fill="none"';

  function n(v) { return Math.round(v * 1000) / 1000; }

  function ring(a, b, w, h) {
    return 'M' + n(a) + ' ' + n(a) + 'H' + n(w - a) + 'V' + n(h - a) + 'H' + n(a) + 'Z' +
      'M' + n(b) + ' ' + n(b) + 'V' + n(h - b) + 'H' + n(w - b) + 'V' + n(b) + 'Z';
  }

  function tiled(def, w, h, s, uid) {
    var len = def.len || 1, tiles = def.tiles, k = tiles.length, unit = s / 100;
    var out = '', dd = '', items = [];
    (def.bands || []).forEach(function (b) {
      out += '<path fill="' + b[2] + '" fill-rule="evenodd" d="' + ring(b[0] * unit, b[1] * unit, w, h) + '"/>';
    });

    var lenX = w - 2 * s, lenY = h - 2 * s;
    function count(avail) {
      if (avail <= 0.01) return 0;
      var c = Math.round(avail / (len * s));
      if (def.cont) return Math.max(1, c);
      if (def.upright) return avail < 0.7 * s ? 0 : Math.max(1, c);
      return c || (avail > 0.45 * len * s ? 1 : 0);
    }
    var nx = count(lenX), ny = count(lenY);
    var sides = [
      { n: nx, cell: lenX / (nx || 1), rot: 0, at: function (d) { return [s + d, 0]; } },
      { n: ny, cell: lenY / (ny || 1), rot: 90, at: function (d) { return [w, s + d]; } },
      { n: nx, cell: lenX / (nx || 1), rot: 180, at: function (d) { return [w - s - d, h]; } },
      { n: ny, cell: lenY / (ny || 1), rot: 270, at: function (d) { return [0, h - s - d]; } }
    ];
    // pictures that also fill the corners keep one common size
    var same = def.upright && !def.corner ? Math.min(1, nx ? lenX / nx / s : 1, ny ? lenY / ny / s : 1) : 1;
    var corners = [[0, 0], [w, 0], [w, h], [0, h]];

    function place(tx, ty, rot, sx, sy) {
      return 'translate(' + n(tx) + ' ' + n(ty) + ')' + (rot ? ' rotate(' + rot + ')' : '') + ' scale(' + (sx === sy ? n4(sx) : n4(sx) + ' ' + n4(sy)) + ')';
    }
    function n4(v) { return Math.round(v * 100000) / 100000; }

    sides.forEach(function (side, si) {
      // the corner before this side
      var c = corners[si], turn = def.corner ? !def.cornerUpright : !def.upright;
      items.push({ corner: true, tr: turn ? place(c[0], c[1], side.rot, unit, unit)
        : place(c[0] - (c[0] ? s : 0) + s * (1 - same) / 2, c[1] - (c[1] ? s : 0) + s * (1 - same) / 2, 0, unit * same, unit * same) });
      for (var i = 0; i < side.n; i++) {
        var d = i * side.cell, p, q;
        if (def.cont) {
          p = side.at(d);
          items.push({ tr: place(p[0], p[1], side.rot, side.cell / (len * 100), unit) });
          continue;
        }
        var fit = Math.min(same, side.cell / (len * s)), m = d + side.cell / 2;
        if (def.upright) {
          // center of the cell, picture not turned
          p = side.at(m); q = s / 2;
          var mid = [[p[0], q], [w - q, p[1]], [p[0], h - q], [q, p[1]]][si];
          var half = 50 * unit * fit;
          items.push({ tr: place(mid[0] - half, mid[1] - half, 0, unit * fit, unit * fit) });
        } else {
          p = side.at(m - len * s * fit / 2);
          // keep the picture centered in the band if it had to shrink
          var off = s * (1 - fit) / 2, o = [[0, off], [-off, 0], [0, -off], [off, 0]][si];
          items.push({ tr: place(p[0] + o[0], p[1] + o[1], side.rot, unit * fit, unit * fit) });
        }
      }
    });

    // Which tile goes where. The sequence never shows the same tile two times in a row at the seam.
    var seq = def.corner ? items.filter(function (it) { return !it.corner; }) : items;
    seq.forEach(function (it, i) { it.v = i % k; });
    if (k > 2 && seq.length > 2 && seq.length % k === 1) seq[seq.length - 1].v = 1;
    if (def.rare && seq.length > 5) seq[Math.floor(seq.length * 0.62)].v = 'r';

    var used = {};
    seq.forEach(function (it) { used[it.v] = true; });
    Object.keys(used).forEach(function (v) {
      dd += '<g id="' + uid + 't' + v + '" ' + INK + '>' + (v === 'r' ? def.rare : tiles[v]) + '</g>';
    });
    if (def.corner) dd += '<g id="' + uid + 'c" ' + INK + '>' + def.corner + '</g>';
    if (def.defs) dd += def.defs;
    // corners are drawn last, on top of the ends of the sides
    items.filter(function (it) { return !it.corner; }).concat(items.filter(function (it) { return it.corner; })).forEach(function (it) {
      out += '<use href="#' + uid + (it.v === undefined ? 'c' : 't' + it.v) + '" transform="' + it.tr + '"/>';
    });
    return ('<defs>' + dd + '</defs>' + out).replace(/@/g, uid);
  }

  PJ.borders = {
    list: list,
    register: function (id, def) {
      def.id = id;
      if (!defs[id]) list.push({ id: id, name: def.name, category: def.category });
      defs[id] = def;
      return def;
    },
    get: function (id) { return defs[id] || null; },
    categories: function () {
      var seen = [];
      list.forEach(function (b) { if (seen.indexOf(b.category) < 0) seen.push(b.category); });
      return seen;
    },
    ring: ring,

    render: function (id, w, h, size) {
      var g = U.svg('g', { 'pointer-events': 'none', 'data-border': id });
      var def = defs[id];
      if (!def || !(w > 0) || !(h > 0)) return g;
      var s = Math.max(1, Math.min(size || 24, w / 2, h / 2)), uid = U.uid('b') + '-';
      g.innerHTML = def.draw ? def.draw(w, h, s, uid).replace(/@/g, uid) : tiled(def, w, h, s, uid);
      return g;
    },

    thumbnail: function (id, w, h) {
      var svg = U.svg('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h });
      svg.appendChild(PJ.borders.render(id, w, h, Math.max(6, Math.round(Math.min(w, h) * 0.32))));
      return svg;
    }
  };
})();
