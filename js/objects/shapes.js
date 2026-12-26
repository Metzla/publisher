/*
 * PaperJam Publisher 2005 : AutoShapes.
 *
 *   PJ.shapes.list  -> [{ id, name, group, path(w, h) -> 'M...Z', inset:[l, t, r, b] }]
 *   PJ.shapes.get(id)
 *   PJ.shapes.groups -> ['Basic Shapes', 'Block Arrows', 'Stars and Banners', 'Callouts']
 *
 * path(w, h) returns one path `d` string that fills the box (0,0)-(w,h). Holes use the opposite winding
 * direction, thus a path looks right with the default (nonzero) fill rule.
 * inset = the part of the box (fractions of w and h) that a text label must stay out of.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});

  function n(v) { return Math.round(v * 100) / 100; }

  /** Path builder in unit coordinates (0..1), scaled to w x h. Arcs are circles or ellipses in unit space. */
  function B(w, h) {
    var d = [];
    function X(x) { return n(x * w); }
    function Y(y) { return n(y * h); }
    var b = {
      m: function (x, y) { d.push('M' + X(x) + ' ' + Y(y)); return b; },
      l: function (x, y) { d.push('L' + X(x) + ' ' + Y(y)); return b; },
      c: function (x1, y1, x2, y2, x, y) { d.push('C' + X(x1) + ' ' + Y(y1) + ' ' + X(x2) + ' ' + Y(y2) + ' ' + X(x) + ' ' + Y(y)); return b; },
      q: function (x1, y1, x, y) { d.push('Q' + X(x1) + ' ' + Y(y1) + ' ' + X(x) + ' ' + Y(y)); return b; },
      a: function (rx, ry, large, sweep, x, y) {
        d.push('A' + Math.abs(X(rx)) + ' ' + Math.abs(Y(ry)) + ' 0 ' + (large ? 1 : 0) + ' ' + (sweep ? 1 : 0) + ' ' + X(x) + ' ' + Y(y));
        return b;
      },
      z: function () { d.push('Z'); return b; },
      poly: function (pts) {
        for (var i = 0; i < pts.length; i++) (i ? b.l : b.m)(pts[i][0], pts[i][1]);
        return b.z();
      },
      line: function (x1, y1, x2, y2) { return b.m(x1, y1).l(x2, y2); },
      /** Full ellipse. ccw = true makes a hole. */
      oval: function (cx, cy, rx, ry, ccw) {
        var s = ccw ? 0 : 1;
        return b.m(cx - rx, cy).a(rx, ry, 1, s, cx + rx, cy).a(rx, ry, 1, s, cx - rx, cy).z();
      },
      end: function () { return d.join(''); }
    };
    return b;
  }

  function poly(pts) {
    return function (w, h) { return B(w, h).poly(pts).end(); };
  }

  /** Scale a list of points so that their bounding box is exactly the unit box. */
  function fit(pts) {
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
    var bw = Math.max.apply(null, xs) - x0 || 1, bh = Math.max.apply(null, ys) - y0 || 1;
    return pts.map(function (p) { return [(p[0] - x0) / bw, (p[1] - y0) / bh]; });
  }

  function regular(sides, startDeg) {
    var pts = [];
    for (var i = 0; i < sides; i++) {
      var a = (startDeg + i * 360 / sides) * Math.PI / 180;
      pts.push([Math.cos(a), Math.sin(a)]);
    }
    return fit(pts);
  }

  function star(points, inner, startDeg) {
    var pts = [];
    for (var i = 0; i < points * 2; i++) {
      var a = ((startDeg === undefined ? -90 : startDeg) + i * 180 / points) * Math.PI / 180;
      var r = i % 2 ? inner : 1;
      pts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    return fit(pts);
  }

  /** An irregular "explosion" star from a fixed table of [outer radius, inner radius, angle jitter]. */
  function explosion(table) {
    var pts = [], count = table.length;
    for (var i = 0; i < count; i++) {
      var t = table[i];
      var a = (-90 + (i + t[2]) * 360 / count) * Math.PI / 180;
      var a2 = (-90 + (i + 0.5 + (t[3] || 0)) * 360 / count) * Math.PI / 180;
      pts.push([t[0] * Math.cos(a), t[0] * Math.sin(a)]);
      pts.push([t[1] * Math.cos(a2), t[1] * Math.sin(a2)]);
    }
    return fit(pts);
  }

  /**
   * A cloud outline: the points (clockwise) are joined with arcs that bulge out.
   * Returns { pts, radii } in the unit box.
   */
  function cloudSpec(pts, bulge) {
    var count = pts.length, arcs = [], xs = [], ys = [], i, k;
    for (i = 0; i < count; i++) {
      var p = pts[i], q = pts[(i + 1) % count];
      var dx = q[0] - p[0], dy = q[1] - p[1], c = Math.sqrt(dx * dx + dy * dy);
      var r = c * bulge[i % bulge.length];
      var hgt = Math.sqrt(Math.max(0, r * r - c * c / 4));
      var cx = (p[0] + q[0]) / 2 + (-dy / c) * hgt, cy = (p[1] + q[1]) / 2 + (dx / c) * hgt;
      var a0 = Math.atan2(p[1] - cy, p[0] - cx), a1 = Math.atan2(q[1] - cy, q[0] - cx);
      if (a1 < a0) a1 += Math.PI * 2;
      for (k = 0; k <= 16; k++) {
        var a = a0 + (a1 - a0) * k / 16;
        xs.push(cx + r * Math.cos(a)); ys.push(cy + r * Math.sin(a));
      }
      arcs.push(r);
    }
    var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
    var bw = Math.max.apply(null, xs) - x0, bh = Math.max.apply(null, ys) - y0;
    return {
      pts: pts.map(function (p) { return [(p[0] - x0) / bw, (p[1] - y0) / bh]; }),
      radii: arcs.map(function (r) { return [r / bw, r / bh]; })
    };
  }

  var CLOUD = cloudSpec([
    [0.10, 0.56], [0.13, 0.32], [0.32, 0.17], [0.56, 0.11], [0.78, 0.22],
    [0.91, 0.44], [0.86, 0.70], [0.65, 0.86], [0.40, 0.89], [0.18, 0.78]
  ], [0.62, 0.58, 0.6, 0.58, 0.62, 0.6, 0.58, 0.62, 0.6, 0.6]);

  /** Draw the cloud into builder `b`, inside the unit rectangle (ox, oy, sx, sy). */
  function cloudInto(b, ox, oy, sx, sy) {
    var P = CLOUD.pts, R = CLOUD.radii;
    b.m(ox + P[0][0] * sx, oy + P[0][1] * sy);
    for (var i = 0; i < P.length; i++) {
      var q = P[(i + 1) % P.length];
      b.a(R[i][0] * sx, R[i][1] * sy, 0, 1, ox + q[0] * sx, oy + q[1] * sy);
    }
    return b.z();
  }

  function roundRectPath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    return 'M' + n(x + r) + ' ' + n(y) + 'H' + n(x + w - r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(x + w) + ' ' + n(y + r) +
      'V' + n(y + h - r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(x + w - r) + ' ' + n(y + h) +
      'H' + n(x + r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(x) + ' ' + n(y + h - r) +
      'V' + n(y + r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(x + r) + ' ' + n(y) + 'Z';
  }

  /** A closed polygon from points in px. */
  function pts(points) {
    return 'M' + points.map(function (p) { return n(p[0]) + ' ' + n(p[1]); }).join('L') + 'Z';
  }

  var list = [];
  function add(group, id, name, path, inset) {
    list.push({ id: id, name: name, group: group, path: path, inset: inset || [0, 0, 0, 0] });
  }

  /* =============================== Basic Shapes =============================== */
  var G = 'Basic Shapes';

  add(G, 'rect', 'Rectangle', function (w, h) { return 'M0 0H' + n(w) + 'V' + n(h) + 'H0Z'; });
  add(G, 'roundRect', 'Rounded Rectangle', function (w, h) { return roundRectPath(0, 0, w, h, Math.min(w, h) * 0.17); }, [0.03, 0.03, 0.03, 0.03]);
  add(G, 'ellipse', 'Oval', function (w, h) { return B(w, h).oval(0.5, 0.5, 0.5, 0.5).end(); }, [0.146, 0.146, 0.146, 0.146]);
  add(G, 'triangle', 'Isosceles Triangle', poly([[0.5, 0], [1, 1], [0, 1]]), [0.25, 0.5, 0.25, 0.04]);
  add(G, 'rtTriangle', 'Right Triangle', poly([[0, 0], [1, 1], [0, 1]]), [0.06, 0.55, 0.45, 0.04]);
  add(G, 'diamond', 'Diamond', poly([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]), [0.25, 0.25, 0.25, 0.25]);
  add(G, 'parallelogram', 'Parallelogram', poly([[0.25, 0], [1, 0], [0.75, 1], [0, 1]]), [0.25, 0, 0.25, 0]);
  add(G, 'trapezoid', 'Trapezoid', poly([[0.25, 0], [0.75, 0], [1, 1], [0, 1]]), [0.25, 0.08, 0.25, 0]);
  add(G, 'pentagon', 'Regular Pentagon', poly(regular(5, -90)), [0.2, 0.25, 0.2, 0.08]);
  add(G, 'hexagon', 'Hexagon', poly([[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]]), [0.2, 0.08, 0.2, 0.08]);
  add(G, 'octagon', 'Octagon', poly([[0.293, 0], [0.707, 0], [1, 0.293], [1, 0.707], [0.707, 1], [0.293, 1], [0, 0.707], [0, 0.293]]), [0.1, 0.1, 0.1, 0.1]);
  add(G, 'cross', 'Cross', function (w, h) {
    var a = Math.min(w, h) * 0.3;
    return pts([[a, 0], [w - a, 0], [w - a, a], [w, a], [w, h - a], [w - a, h - a], [w - a, h], [a, h], [a, h - a], [0, h - a], [0, a], [a, a]]);
  }, [0.1, 0.3, 0.1, 0.3]);
  add(G, 'heart', 'Heart', function (w, h) {
    return B(w, h).m(0.5, 0.24)
      .c(0.5, 0.1, 0.38, 0, 0.25, 0).c(0.1, 0, 0, 0.13, 0, 0.3)
      .c(0, 0.56, 0.3, 0.76, 0.5, 1).c(0.7, 0.76, 1, 0.56, 1, 0.3)
      .c(1, 0.13, 0.9, 0, 0.75, 0).c(0.62, 0, 0.5, 0.1, 0.5, 0.24).z().end();
  }, [0.18, 0.2, 0.18, 0.4]);
  add(G, 'lightning', 'Lightning Bolt', poly([[0.4, 0], [0.63, 0.28], [0.53, 0.32], [0.8, 0.56], [0.7, 0.61], [1, 1],
    [0.44, 0.7], [0.55, 0.64], [0.21, 0.46], [0.34, 0.39], [0, 0.18]]), [0.3, 0.3, 0.3, 0.3]);
  add(G, 'sun', 'Sun', function (w, h) {
    var b = B(w, h).oval(0.5, 0.5, 0.25, 0.25);
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4, s = 0.2;
      b.poly([
        [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)],
        [0.5 + 0.32 * Math.cos(a + s), 0.5 + 0.32 * Math.sin(a + s)],
        [0.5 + 0.32 * Math.cos(a - s), 0.5 + 0.32 * Math.sin(a - s)]
      ]);
    }
    return b.end();
  }, [0.3, 0.3, 0.3, 0.3]);
  add(G, 'moon', 'Crescent Moon', function (w, h) {
    return B(w, h).m(1, 0).a(1, 0.5, 0, 0, 1, 1).a(0.5, 0.5, 0, 1, 1, 0).z().end();
  }, [0.05, 0.3, 0.55, 0.3]);
  add(G, 'smiley', 'Smiley Face', function (w, h) {
    return B(w, h).oval(0.5, 0.5, 0.5, 0.5)
      .oval(0.34, 0.37, 0.055, 0.075, true).oval(0.66, 0.37, 0.055, 0.075, true)
      .m(0.25, 0.6).q(0.5, 0.93, 0.75, 0.6).q(0.5, 0.8, 0.25, 0.6).z().end();
  }, [0.2, 0.44, 0.2, 0.42]);
  add(G, 'noSymbol', '"No" Symbol', function (w, h) {
    var ri = 0.37, bar = 0.07, s = Math.sqrt(ri * ri - bar * bar), k = Math.SQRT1_2;
    var nx = k, ny = -k, ux = k, uy = k;           // n points up and right, u runs along the bar
    function P(sn, su) { return [0.5 + sn * nx * bar + su * ux * s, 0.5 + sn * ny * bar + su * uy * s]; }
    var a = P(1, 1), b = P(1, -1), c = P(-1, -1), e = P(-1, 1);
    return B(w, h).oval(0.5, 0.5, 0.5, 0.5)
      .m(a[0], a[1]).a(ri, ri, 0, 0, b[0], b[1]).z()
      .m(c[0], c[1]).a(ri, ri, 0, 0, e[0], e[1]).z().end();
  }, [0.2, 0.2, 0.2, 0.2]);
  add(G, 'cloud', 'Cloud', function (w, h) { return cloudInto(B(w, h), 0, 0, 1, 1).end(); }, [0.17, 0.22, 0.17, 0.22]);
  add(G, 'teardrop', 'Teardrop', function (w, h) {
    return B(w, h).m(0.5, 0).c(0.62, 0.25, 1, 0.45, 1, 0.68).a(0.5, 0.32, 0, 1, 0, 0.68).c(0, 0.45, 0.38, 0.25, 0.5, 0).z().end();
  }, [0.18, 0.42, 0.18, 0.1]);
  add(G, 'donut', 'Donut', function (w, h) { return B(w, h).oval(0.5, 0.5, 0.5, 0.5).oval(0.5, 0.5, 0.26, 0.26, true).end(); });
  add(G, 'frame', 'Picture Frame', function (w, h) {
    var a = Math.min(w, h) * 0.12;
    return 'M0 0H' + n(w) + 'V' + n(h) + 'H0Z' + 'M' + n(a) + ' ' + n(a) + 'V' + n(h - a) + 'H' + n(w - a) + 'V' + n(a) + 'Z';
  });
  add(G, 'halfCircle', 'Half Circle', function (w, h) { return B(w, h).m(0, 1).a(0.5, 1, 0, 1, 1, 1).z().end(); }, [0.2, 0.4, 0.2, 0.04]);
  add(G, 'plaque', 'Plaque', function (w, h) {
    var r = Math.min(w, h) * 0.17;
    return 'M' + n(r) + ' 0H' + n(w - r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 0 ' + n(w) + ' ' + n(r) +
      'V' + n(h - r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 0 ' + n(w - r) + ' ' + n(h) +
      'H' + n(r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 0 0 ' + n(h - r) +
      'V' + n(r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 0 ' + n(r) + ' 0Z';
  }, [0.1, 0.1, 0.1, 0.1]);

  /* =============================== Block Arrows =============================== */
  G = 'Block Arrows';

  function arrowR(w, h) {
    var hx = w - Math.min(w * 0.5, h * 0.6);
    return [[0, h * 0.25], [hx, h * 0.25], [hx, 0], [w, h * 0.5], [hx, h], [hx, h * 0.75], [0, h * 0.75]];
  }
  function mirrorX(list2, w) { return list2.map(function (p) { return [w - p[0], p[1]]; }).reverse(); }
  function transpose(list2) { return list2.map(function (p) { return [p[1], p[0]]; }).reverse(); }

  add(G, 'arrowRight', 'Right Arrow', function (w, h) { return pts(arrowR(w, h)); }, [0.04, 0.27, 0.25, 0.27]);
  add(G, 'arrowLeft', 'Left Arrow', function (w, h) { return pts(mirrorX(arrowR(w, h), w)); }, [0.25, 0.27, 0.04, 0.27]);
  add(G, 'arrowDown', 'Down Arrow', function (w, h) { return pts(transpose(arrowR(h, w))); }, [0.27, 0.04, 0.27, 0.25]);
  add(G, 'arrowUp', 'Up Arrow', function (w, h) {
    return pts(transpose(arrowR(h, w)).map(function (p) { return [p[0], h - p[1]]; }).reverse());
  }, [0.27, 0.25, 0.27, 0.04]);

  function arrowLR(w, h) {
    var a = Math.min(w * 0.3, h * 0.6);
    return [[0, h * 0.5], [a, 0], [a, h * 0.25], [w - a, h * 0.25], [w - a, 0], [w, h * 0.5], [w - a, h], [w - a, h * 0.75], [a, h * 0.75], [a, h]];
  }
  add(G, 'arrowLeftRight', 'Left-Right Arrow', function (w, h) { return pts(arrowLR(w, h)); }, [0.2, 0.27, 0.2, 0.27]);
  add(G, 'arrowUpDown', 'Up-Down Arrow', function (w, h) { return pts(transpose(arrowLR(h, w))); }, [0.27, 0.2, 0.27, 0.2]);
  add(G, 'arrowBent', 'Bent Arrow', function (w, h) {
    return B(w, h).m(0, 1).l(0, 0.4).a(0.25, 0.25, 0, 1, 0.25, 0.15).l(0.7, 0.15).l(0.7, 0).l(1, 0.275)
      .l(0.7, 0.55).l(0.7, 0.4).l(0.25, 0.4).l(0.25, 1).z().end();
  }, [0.25, 0.15, 0.3, 0.6]);
  add(G, 'chevron', 'Chevron', poly([[0, 0], [0.7, 0], [1, 0.5], [0.7, 1], [0, 1], [0.3, 0.5]]), [0.3, 0.1, 0.25, 0.1]);
  add(G, 'pentagonArrow', 'Pentagon Arrow', poly([[0, 0], [0.7, 0], [1, 0.5], [0.7, 1], [0, 1]]), [0.04, 0.06, 0.22, 0.06]);
  add(G, 'arrowNotched', 'Notched Right Arrow', poly([[0, 0.25], [0.6, 0.25], [0.6, 0], [1, 0.5], [0.6, 1], [0.6, 0.75], [0, 0.75], [0.12, 0.5]]), [0.14, 0.27, 0.25, 0.27]);
  add(G, 'arrowQuad', 'Four-Way Arrow', poly([[0.5, 0], [0.7, 0.2], [0.6, 0.2], [0.6, 0.4], [0.8, 0.4], [0.8, 0.3], [1, 0.5], [0.8, 0.7],
    [0.8, 0.6], [0.6, 0.6], [0.6, 0.8], [0.7, 0.8], [0.5, 1], [0.3, 0.8], [0.4, 0.8], [0.4, 0.6], [0.2, 0.6], [0.2, 0.7], [0, 0.5],
    [0.2, 0.3], [0.2, 0.4], [0.4, 0.4], [0.4, 0.2], [0.3, 0.2]]), [0.2, 0.4, 0.2, 0.4]);
  add(G, 'arrowUTurn', 'U-Turn Arrow', function (w, h) {
    return B(w, h).m(0, 1).l(0, 0.4).a(0.4, 0.4, 0, 1, 0.8, 0.4).l(0.8, 0.6).l(1, 0.6).l(0.7, 1).l(0.4, 0.6).l(0.6, 0.6)
      .l(0.6, 0.4).a(0.2, 0.2, 0, 0, 0.2, 0.4).l(0.2, 1).z().end();
  }, [0.25, 0.02, 0.25, 0.75]);

  /* =============================== Stars and Banners =============================== */
  G = 'Stars and Banners';

  add(G, 'star4', '4-Point Star', poly(star(4, 0.38)), [0.3, 0.3, 0.3, 0.3]);
  add(G, 'star5', '5-Point Star', poly(star(5, 0.4)), [0.3, 0.38, 0.3, 0.3]);
  add(G, 'star6', '6-Point Star', poly(star(6, 0.577)), [0.25, 0.25, 0.25, 0.25]);
  add(G, 'star8', '8-Point Star', poly(star(8, 0.7)), [0.2, 0.2, 0.2, 0.2]);
  add(G, 'star12', '12-Point Star', poly(star(12, 0.72)), [0.2, 0.2, 0.2, 0.2]);
  add(G, 'burst16', '16-Point Burst', poly(star(16, 0.76)), [0.2, 0.2, 0.2, 0.2]);
  add(G, 'burst24', '24-Point Burst', poly(star(24, 0.82)), [0.18, 0.18, 0.18, 0.18]);
  add(G, 'burst32', '32-Point Burst', poly(star(32, 0.86)), [0.17, 0.17, 0.17, 0.17]);
  add(G, 'badge', 'Award Seal', function (w, h) {
    // a scalloped circle: 14 round bumps
    var b = B(w, h), count = 14, i;
    function P(i2) { var a = (-90 + i2 * 360 / count) * Math.PI / 180; return [0.5 + 0.44 * Math.cos(a), 0.5 + 0.44 * Math.sin(a)]; }
    var p0 = P(0);
    b.m(p0[0], p0[1]);
    var r = 0.44 * Math.sin(Math.PI / count) * 1.05;
    for (i = 1; i <= count; i++) { var q = P(i); b.a(r, r, 0, 1, q[0], q[1]); }
    return b.z().end();
  }, [0.17, 0.17, 0.17, 0.17]);
  add(G, 'explosion1', 'Explosion 1', poly(explosion([
    [1.0, 0.56, 0.05], [0.78, 0.5, -0.1], [0.95, 0.58, 0.1], [0.82, 0.52, 0], [1.0, 0.55, -0.12], [0.76, 0.5, 0.1],
    [0.92, 0.57, 0], [0.84, 0.5, 0.12], [1.0, 0.56, -0.05], [0.74, 0.5, 0.05], [0.94, 0.58, 0.1], [0.82, 0.52, -0.1]
  ])), [0.25, 0.27, 0.25, 0.27]);
  add(G, 'explosion2', 'Explosion 2', poly(explosion([
    [1.0, 0.5, 0.15, 0.1], [0.7, 0.45, 0, -0.1], [0.88, 0.52, -0.15], [1.0, 0.48, 0.1, 0.1], [0.72, 0.46, 0.05],
    [0.9, 0.5, -0.1, -0.1], [1.0, 0.52, 0.12], [0.75, 0.44, -0.05, 0.1], [0.86, 0.5, 0.1], [1.0, 0.47, -0.12, -0.05],
    [0.7, 0.46, 0.1], [0.92, 0.5, 0, 0.1], [0.8, 0.48, -0.1], [1.0, 0.5, 0.05, -0.1]
  ])), [0.27, 0.28, 0.27, 0.28]);

  function ribbon(up) {
    return function (w, h) {
      var b = B(w, h);
      function y(v) { return up ? v : 1 - v; }
      var outline = [[0.2, 0], [0.8, 0], [0.8, 0.25], [1, 0.25], [0.9, 0.625], [1, 1], [0.7, 1], [0.7, 0.75],
        [0.3, 0.75], [0.3, 1], [0, 1], [0.1, 0.625], [0, 0.25], [0.2, 0.25]].map(function (p) { return [p[0], y(p[1])]; });
      if (!up) outline.reverse();
      b.poly(outline);
      b.line(0.2, y(0.25), 0.2, y(0.75)).line(0.2, y(0.75), 0.3, y(1));
      b.line(0.8, y(0.25), 0.8, y(0.75)).line(0.8, y(0.75), 0.7, y(1));
      return b.end();
    };
  }
  add(G, 'ribbonUp', 'Up Ribbon', ribbon(true), [0.22, 0.05, 0.22, 0.3]);
  add(G, 'ribbonDown', 'Down Ribbon', ribbon(false), [0.22, 0.3, 0.22, 0.05]);
  add(G, 'wave', 'Wave', function (w, h) {
    return B(w, h).m(0, 0.125).c(0.17, -0.042, 0.33, -0.042, 0.5, 0.125).c(0.67, 0.292, 0.83, 0.292, 1, 0.125)
      .l(1, 0.875).c(0.83, 1.042, 0.67, 1.042, 0.5, 0.875).c(0.33, 0.708, 0.17, 0.708, 0, 0.875).z().end();
  }, [0.04, 0.27, 0.04, 0.27]);
  add(G, 'scroll', 'Scroll', function (w, h) {
    var a = Math.min(w, h) / 8;
    return roundRectPath(0, 0, w, 2 * a, a) + 'M' + n(a) + ' ' + n(2 * a) + 'H' + n(w - a) + 'V' + n(h - 2 * a) + 'H' + n(a) + 'Z' +
      roundRectPath(0, h - 2 * a, w, 2 * a, a);
  }, [0.14, 0.27, 0.14, 0.27]);

  /* =============================== Callouts =============================== */
  G = 'Callouts';

  add(G, 'calloutRect', 'Rectangular Callout', poly([[0, 0], [1, 0], [1, 0.75], [0.4, 0.75], [0.12, 1], [0.18, 0.75], [0, 0.75]]), [0, 0, 0, 0.25]);
  add(G, 'calloutRound', 'Rounded Rectangular Callout', function (w, h) {
    var bh = h * 0.75, r = Math.min(Math.min(w, bh) * 0.2, w * 0.15);
    return 'M' + n(r) + ' 0H' + n(w - r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(w) + ' ' + n(r) +
      'V' + n(bh - r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(w - r) + ' ' + n(bh) +
      'H' + n(w * 0.4) + 'L' + n(w * 0.12) + ' ' + n(h) + 'L' + n(w * 0.18) + ' ' + n(bh) + 'H' + n(r) +
      'A' + n(r) + ' ' + n(r) + ' 0 0 1 0 ' + n(bh - r) + 'V' + n(r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(r) + ' 0Z';
  }, [0.03, 0.02, 0.03, 0.27]);
  add(G, 'calloutOval', 'Oval Callout', function (w, h) {
    var cx = 0.5, cy = 0.4, rx = 0.5, ry = 0.4;
    function P(deg) { var a = deg * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; }
    var p1 = P(142), p2 = P(112);
    return B(w, h).m(p1[0], p1[1]).a(rx, ry, 1, 1, p2[0], p2[1]).l(0.14, 1).z().end();
  }, [0.146, 0.12, 0.146, 0.32]);
  add(G, 'calloutCloud', 'Cloud Callout', function (w, h) {
    var b = cloudInto(B(w, h), 0, 0, 1, 0.78);
    return b.oval(0.25, 0.83, 0.055, 0.04).oval(0.16, 0.91, 0.04, 0.03).oval(0.09, 0.975, 0.028, 0.022).end();
  }, [0.17, 0.18, 0.17, 0.38]);

  var byId = {};
  list.forEach(function (s) { byId[s.id] = s; });

  PJ.shapes = {
    list: list,
    groups: ['Basic Shapes', 'Block Arrows', 'Stars and Banners', 'Callouts'],
    get: function (id) { return byId[id] || null; },
    /** The d string for a shape id. An unknown id gives a rectangle. */
    path: function (id, w, h) { return (byId[id] || byId.rect).path(w, h); }
  };
})();
