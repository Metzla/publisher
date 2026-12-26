/*
 * PaperJam Publisher 2005 : gradient presets and pattern fills (content for PJ.paint).
 * The dialogs that use them are in dialogs.js. Border Art is in border-art.js and borders.js.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var P = PJ.paint;

  /* =====================================================================================
   * Gradient presets. Stops: '#color' (spread evenly) or '#color@percent'.
   * ===================================================================================== */
  function stops(str) {
    var list = str.split(' ');
    return list.map(function (s, i) {
      var p = s.split('@');
      return { at: p[1] !== undefined ? parseFloat(p[1]) / 100 : i / (list.length - 1), color: p[0] };
    });
  }
  [
    ['beach-sunset', 'Beach Sunset', '#2a0a5e #8a1c8c@25 #f0286e@48 #ff7a1a@68 #ffd21f@86 #fff6a8'],
    ['early-bird', 'Early Bird Sunrise', '#1d3f9c #7a6fd0@30 #ffb0c4@55 #ffd98a@75 #fffbe0'],
    ['roy-g-biv', 'Roy G. Biv Rainbow', '#ff0000 #ff8c00@18 #ffee00@36 #00c22a@54 #0066ff@72 #4b1fd0@86 #b000d8'],
    ['pastel-rainbow', 'Sidewalk Chalk Rainbow', '#ffb3c6 #ffd9a8 #fff7a6 #b8f2b8 #a9dcff #cdb8ff #ffb8ee'],
    ['deep-end', 'Deep End', '#c8fff6 #35d6e6@22 #0a8fd6@50 #0a3fa8@76 #04124a'],
    ['tropical-lagoon', 'Tropical Lagoon', '#fff3b8 #7ff0c0@25 #12c9b8@50 #0088b8@75 #00407a'],
    ['campfire', 'Campfire', '#5a0000 #c80f00@25 #ff5a00@50 #ffb400@74 #fff79a'],
    ['hot-lava', 'Hot Lava', '#1a0505 #6e0a00@22 #ff3a00@38 #ffc21a@50 #ff3a00@62 #6e0a00@78 #1a0505'],
    ['chrome-bumper', 'Chrome Bumper', '#1c4f9c #9fd0ff@28 #ffffff@47 #3a2a1c@51 #a8743a@68 #ffe9c0@90 #ffffff'],
    ['chrome-robot', 'Robot Chrome', '#fdfdff #9aa6b8@18 #eef3fa@34 #4a5468@50 #12161f@53 #8f9cb0@72 #ffffff@88 #a8b2c2'],
    ['trophy-gold', 'Trophy Gold', '#7a4a00 #f0b400@20 #fff7b0@38 #e8a200@52 #8f5a00@66 #ffd84a@84 #fffbd0'],
    ['band-brass', 'Marching Band Brass', '#4a3408 #b8903a@24 #f7e6a0@44 #a87820@58 #e8c870@78 #5a3f0c'],
    ['second-place', 'Second Place Silver', '#6a6f78 #dfe3ea@22 #ffffff@40 #9aa0ac@58 #e8ecf2@80 #5c616b'],
    ['lucky-penny', 'Lucky Penny Copper', '#4a1604 #b8541c@25 #ffc79a@45 #c0602a@60 #f0a070@80 #5c1e08'],
    ['peacock-parade', 'Peacock Parade', '#0c1f6e #0a62c8@22 #00b8b0@44 #1fae3c@62 #b8c820@78 #5a1a8c'],
    ['forest-moss', 'Forest Moss', '#e6f0a0 #a4c43c@28 #5a8f1e@55 #2a5a14@80 #12300a'],
    ['morning-fog', 'Morning Fog', '#7d92ac #b8c8d8@28 #f4f7fa@52 #ccd6de@74 #93a5b5'],
    ['desert-road', 'Desert Road', '#2f8fdc #bfe6ff@38 #fff4d0@50 #e8a04a@52 #c8641e@76 #6e2a0c'],
    ['night-sky', 'Planetarium', '#000010 #0a0a4a@35 #2a1f8c@64 #6a4ad0@84 #c8a8ff'],
    ['bubblegum', 'Bubblegum', '#ff2f9a #ff8fcf@28 #ffe0f2@50 #ff8fcf@72 #ff2f9a'],
    ['lime-soda', 'Lime Soda', '#f8ffd0 #ccff33@28 #7be000@58 #2f9e00@84 #0f6a10'],
    ['grape-slush', 'Grape Slush', '#f4d8ff #c070f0@28 #8a1fd0@56 #54088f@80 #26003f'],
    ['blue-raspberry', 'Blue Raspberry', '#e8ffff #4fe0ff@30 #0090ff@58 #0038d8@82 #1a0070'],
    ['ice-rink', 'Ice Rink', '#ffffff #d0f2ff@24 #8fd4f7@46 #f4fcff@58 #a4dcf4@78 #4a9cd0'],
    ['treasure-map', 'Treasure Map', '#f0d9a0 #fff6da@28 #f7e4b4@52 #e8c888@76 #b8864a'],
    ['mahogany-desk', "Principal's Desk", '#2a0a04 #7a2412@20 #a8401f@34 #5a160a@50 #94341a@68 #6a1e0e@84 #240802'],
    ['orange-cream', 'Orange Cream Bar', '#ff7a00 #ffb04a@28 #fff8ea@52 #ffc470@76 #ff8a10'],
    ['cotton-candy', 'Cotton Candy', '#7fd4ff #c8c4ff@40 #ffb0e0@72 #ff7cc4'],
    ['watermelon', 'Watermelon Slice', '#ff2a4a #ff5a6a@55 #ffd0c8@72 #f4ffd8@79 #7ad04a@85 #0f7a2a'],
    ['laser-tag', 'Laser Tag', '#000000 #0a0040@20 #ff00c8@42 #ffffff@50 #00e8ff@58 #002a50@80 #000000'],
    ['stars-stripes', 'Fourth of July', '#c80a1e #ff4a4a@25 #ffffff@50 #4a7aff@75 #0a1f8c'],
    ['gym-floor', 'Gym Floor', '#fff0c0 #f0c070@30 #d8943c@55 #f4cc84@74 #a8641c']
  ].forEach(function (g) { P.registerPreset(g[0], g[1], { type: 'linear', angle: 90, stops: stops(g[2]) }); });

  /* =====================================================================================
   * Pattern fills. Each tile repeats in x and y without a seam: shapes that cross an edge are
   * drawn again on the other side.
   * ===================================================================================== */
  function reg(id, name, w, h, draw) { P.registerPattern(id, { name: name, w: w, h: h, draw: draw }); }

  /** Pixel art tile: rows of '#' and '.', each pixel `u` units. Runs in a row are merged. */
  function bits(id, name, rows, u) {
    var d = '';
    rows.forEach(function (row, y) {
      row.replace(/#+/g, function (m, x) { d += 'M' + x * u + ' ' + y * u + 'h' + m.length * u + 'v' + u + 'h' + -m.length * u + 'z'; return m; });
    });
    reg(id, name, rows[0].length * u, rows.length * u, function (fg) {
      return '<path shape-rendering="crispEdges" fill="' + fg + '" d="' + d + '"/>';
    });
  }
  function fillPath(id, name, w, h, d) {
    reg(id, name, w, h, function (fg) { return '<path fill="' + fg + '" d="' + d + '"/>'; });
  }
  function linePath(id, name, w, h, sw, d, extra) {
    reg(id, name, w, h, function (fg) {
      return '<path fill="none" stroke="' + fg + '" stroke-width="' + sw + '" ' + (extra || '') + ' d="' + d + '"/>';
    });
  }
  function rect(x, y, w, h) { return 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h' + -w + 'z'; }
  function circle(x, y, r) { return 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0z'; }
  /** The same shape at the center and at the four corners of a tile (a half drop repeat). */
  function drop(fn, w, h) { return [[w / 2, h / 2], [0, 0], [w, 0], [0, h], [w, h]].map(function (p) { return fn(p[0], p[1]); }).join(''); }

  bits('dots-5', '5% Dots', ['#.......', '........', '........', '........', '....#...', '........', '........', '........'], 2);
  bits('dots-10', '10% Dots', ['#...', '....', '..#.', '....'], 2);
  bits('dots-25', '25% Dots', ['#...', '..#.'], 2);
  bits('dots-50', '50% Dots', ['#.', '.#'], 2);
  bits('dots-75', '75% Dots', ['.###', '##.#'], 2);

  fillPath('h-narrow', 'Narrow Horizontal', 4, 4, rect(0, 0, 4, 1.5));
  fillPath('h-wide', 'Wide Horizontal', 16, 16, rect(0, 0, 16, 8));
  fillPath('v-narrow', 'Narrow Vertical', 4, 4, rect(0, 0, 1.5, 4));
  fillPath('v-wide', 'Wide Vertical', 16, 16, rect(0, 0, 8, 16));

  function up(p) { return 'M-2 2L2 -2M-2 ' + (p + 2) + 'L' + (p + 2) + ' -2M' + (p - 2) + ' ' + (p + 2) + 'L' + (p + 2) + ' ' + (p - 2); }
  function down(p) { return 'M-2 ' + (p - 2) + 'L2 ' + (p + 2) + 'M-2 -2L' + (p + 2) + ' ' + (p + 2) + 'M' + (p - 2) + ' -2L' + (p + 2) + ' 2'; }
  linePath('up-narrow', 'Narrow Upward Diagonal', 6, 6, 1.5, up(6));
  linePath('down-narrow', 'Narrow Downward Diagonal', 6, 6, 1.5, down(6));
  fillPath('up-wide', 'Wide Upward Diagonal', 16, 16, 'M0 0H8L0 8ZM0 16L16 0V8L8 16Z');
  fillPath('down-wide', 'Wide Downward Diagonal', 16, 16, 'M16 0H8L16 8ZM16 16L0 0V8L8 16Z');
  fillPath('h-dashed', 'Dashed Horizontal', 16, 12, rect(0, 2, 9, 2) + rect(8, 8, 8, 2) + rect(0, 8, 1, 2));
  fillPath('candy-stripe', 'Thick and Thin Stripes', 20, 20, rect(0, 0, 9, 20) + rect(12, 0, 2, 20) + rect(16, 0, 2, 20));

  fillPath('grid-small', 'Small Grid', 8, 8, rect(0, 0, 8, 1) + rect(0, 0, 1, 8));
  fillPath('grid-large', 'Large Grid', 20, 20, rect(0, 0, 20, 1.5) + rect(0, 0, 1.5, 20));
  fillPath('grid-dotted', 'Dotted Grid', 16, 16, [0, 4, 8, 12].map(function (i) { return rect(i, 0, 1.5, 1.5) + (i ? rect(0, i, 1.5, 1.5) : ''); }).join(''));
  linePath('cross-hatch', 'Diagonal Cross Hatch', 8, 8, 1.1, up(8) + down(8));
  linePath('net', 'Butterfly Net', 20, 20, 2.4, up(20) + down(20));

  fillPath('check-small', 'Small Checkerboard', 8, 8, rect(0, 0, 4, 4) + rect(4, 4, 4, 4));
  fillPath('check-large', 'Large Checkerboard', 24, 24, rect(0, 0, 12, 12) + rect(12, 12, 12, 12));
  reg('gingham', 'Picnic Table', 20, 20, function (fg) {
    return '<path fill="' + fg + '" fill-opacity="0.45" d="' + rect(0, 0, 10, 20) + '"/><path fill="' + fg + '" fill-opacity="0.45" d="' + rect(0, 0, 20, 10) + '"/>';
  });
  reg('plaid', 'Flannel Plaid', 32, 32, function (fg) {
    function p(o, d) { return '<path fill="' + fg + '" fill-opacity="' + o + '" d="' + d + '"/>'; }
    return p(0.4, rect(0, 0, 14, 32)) + p(0.4, rect(0, 0, 32, 14)) + p(0.75, rect(21, 0, 2, 32) + rect(26, 0, 2, 32)) + p(0.75, rect(0, 21, 32, 2) + rect(0, 26, 32, 2));
  });

  linePath('brick-h', 'Horizontal Brick', 24, 16, 1.6, 'M0 0H24M0 8H24M0 16H24M6 0V8M18 8V16');
  linePath('brick-d', 'Diagonal Brick', 16, 16, 1.5, up(16) + 'M0 0L8 8');
  // Over and under straps. Each strap end stops at the strap that crosses over it.
  linePath('weave', 'Basket Weave', 24, 24, 1.4, 'M0 1.5H12M0 6H12M0 10.5H12M12 13.5H24M12 18H24M12 22.5H24M13.5 0V12M18 0V12M22.5 0V12M1.5 12V24M6 12V24M10.5 12V24');
  linePath('zig-zag', 'Zig Zag', 16, 10, 2.4, 'M-4 6L0 10L8 2L16 10L20 6M-4 -4L0 0L8 -8L16 0L20 -4M-4 16L0 20L8 12L16 20', 'stroke-linejoin="miter"');
  linePath('waves', 'Waves', 24, 10, 2, 'M-6 7.5Q-3 7.5 0 5Q6 0 12 5T24 5T36 5');
  linePath('shingles', 'Shingles', 20, 20, 1.6, 'M0 0A10 10 0 0 0 20 0M-10 10A10 10 0 0 0 10 10A10 10 0 0 0 30 10M-20 20A10 10 0 0 0 0 20A10 10 0 0 0 20 20A10 10 0 0 0 40 20M-10 -10A10 10 0 0 0 10 -10A10 10 0 0 0 30 -10');
  reg('trellis', 'Trellis', 16, 16, function (fg, bg) {
    return '<rect width="16" height="16" fill="' + fg + '"/><path fill="' + bg + '" d="' + drop(function (x, y) { return 'M' + x + ' ' + (y - 5.6) + 'L' + (x + 5.6) + ' ' + y + 'L' + x + ' ' + (y + 5.6) + 'L' + (x - 5.6) + ' ' + y + 'Z'; }, 16, 16) + '"/>';
  });
  reg('spheres', 'Spheres', 20, 20, function (fg, bg) {
    return drop(function (x, y) {
      return '<circle cx="' + x + '" cy="' + y + '" r="6.4" fill="' + fg + '"/><ellipse cx="' + (x - 2) + '" cy="' + (y - 2.4) + '" rx="2" ry="1.5" transform="rotate(-35 ' + (x - 2) + ' ' + (y - 2.4) + ')" fill="' + bg + '"/>';
    }, 20, 20);
  });
  fillPath('polka', 'Polka Dots', 20, 20, drop(function (x, y) { return circle(x, y, 3.8); }, 20, 20));
  fillPath('confetti-small', 'Small Confetti', 20, 20, rect(1, 2, 2.5, 2.5) + rect(8, 1, 2.5, 2.5) + rect(15, 4, 2.5, 2.5) + rect(4, 8, 2.5, 2.5) + rect(11, 9, 2.5, 2.5) + rect(17, 12, 2.5, 2.5) + rect(1, 15, 2.5, 2.5) + rect(7, 14, 2.5, 2.5) + rect(13, 16, 2.5, 2.5));
  fillPath('confetti-large', 'Large Confetti', 40, 40, 'M3 4l6 -2l2 5l-6 2zM19 3l5 3l-3 5l-5 -3zM32 7l6 1l-1 5l-6 -1zM10 16l5 -3l3 5l-5 3zM25 17l6 -1l1 5.5l-6 1zM2 24l5.5 2l-2 5l-5.5 -2zM14 28l6 1l-1 5.5l-6 -1zM27 29l4 -4l4 4l-4 4zM21 36l4 -2l1 3l-4 2zM35 21l3 -1l1 3l-3 1z');
  linePath('diamond-outline', 'Outlined Diamonds', 16, 24, 1.3, 'M10 -3L-2 15M6 -3L18 15M-2 9L10 27M18 9L6 27');
  fillPath('diamond-solid', 'Solid Diamonds', 16, 16, 'M8 0L16 8L8 16L0 8Z');
  reg('argyle', 'Argyle Socks', 28, 40, function (fg) {
    return '<path fill="' + fg + '" fill-opacity="0.55" d="M14 0L28 20L14 40L0 20Z"/><path fill="none" stroke="' + fg + '" stroke-width="1.3" stroke-dasharray="3 2.2" d="M0 0L28 40M28 0L0 40"/>';
  });
  // A real 2/2 twill: four dark and four light threads each way.
  bits('houndstooth', 'Substitute Teacher', [0, 1, 2, 3, 4, 5, 6, 7].map(function (y) {
    return [0, 1, 2, 3, 4, 5, 6, 7].map(function (x) { return ((x + y) % 4 < 2 ? x < 4 : y < 4) ? '#' : '.'; }).join('');
  }), 2);
  fillPath('divots', 'Divots', 16, 16, 'M2 2h2v2h2v2h-2v-2h-2zM12 10h2v2h-2v2h-2v-2h2z');
  fillPath('stars', 'Starry Notebook', 28, 28, drop(function (x, y) {
    var d = '';
    for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 2.7 : 6.6; d += (i ? 'L' : 'M') + (x + r * Math.cos(a)).toFixed(2) + ' ' + (y + r * Math.sin(a)).toFixed(2); }
    return d + 'Z';
  }, 28, 28));
  fillPath('hearts', 'Passed Notes', 26, 26, drop(function (x, y) {
    return 'M' + x + ' ' + (y + 6) + 'c-5 -4 -7 -6 -7 -8.5c0 -4.500 5.5 -5 7 -1.200c1.500 -3.800 7 -3.300 7 1.200c0 2.500 -2 4.500 -7 8.5z';
  }, 26, 26));
  linePath('squiggles', 'Bus Seat', 32, 32, 2.6, 'M3 7q3 -5 6 0t6 0M20 12l5 -5l4 6M8 18l-4 7h8zM19 24q3 -5 6 0t5 0', 'stroke-linecap="round" stroke-linejoin="round"');
  linePath('plus', 'Plus Signs', 16, 16, 2, 'M4 1V7M1 4H7M12 9V15M9 12H15');
})();
