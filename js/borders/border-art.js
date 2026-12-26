/*
 * PaperJam Publisher 2005 : the Border Art collection. All pictures are original.
 * Format: see borders.js. Tiles are drawn on a 100 unit high strip, for the TOP edge of the frame.
 * Tiles get a black 5 unit outline with round joints unless the markup says something else.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var B = PJ.borders.register;
  var K = '#1a1a1a';

  /* ---------- drawing helpers ---------- */
  function f(v) { return Math.round(v * 100) / 100; }
  function p(d, fill, extra) { return '<path d="' + d + '" fill="' + (fill || 'none') + '" ' + (extra || '') + '/>'; }
  function flat(d, fill) { return p(d, fill, 'stroke="none"'); }
  function line(d, color, w, extra) { return p(d, 'none', 'stroke="' + color + '" stroke-width="' + w + '" ' + (extra || '')); }
  function c(x, y, r, fill, extra) { return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + r + '" fill="' + fill + '" ' + (extra || '') + '/>'; }
  function e(x, y, rx, ry, fill, extra) { return '<ellipse cx="' + f(x) + '" cy="' + f(y) + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '" ' + (extra || '') + '/>'; }
  function r(x, y, w, h, fill, extra) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '" ' + (extra || '') + '/>'; }
  function g(tr, inner, extra) { return '<g transform="' + tr + '" ' + (extra || '') + '>' + inner + '</g>'; }
  var NS = 'stroke="none"';
  function star(x, y, R, rr, n, rot) {
    var d = '';
    for (var i = 0; i < n * 2; i++) {
      var a = Math.PI * i / n - Math.PI / 2 + (rot || 0) * Math.PI / 180, q = i % 2 ? rr : R;
      d += (i ? 'L' : 'M') + f(x + q * Math.cos(a)) + ' ' + f(y + q * Math.sin(a));
    }
    return d + 'Z';
  }
  function repeat(n, fn) { var s = ''; for (var i = 0; i < n; i++) s += fn(i); return s; }
  /** Repeatable "random" numbers, so that the art is the same each time. */
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  function frame(a, b, w, h, color) { return '<path fill="' + color + '" fill-rule="evenodd" d="' + PJ.borders.ring(a, b, w, h) + '"/>'; }

  /* =====================================================================================
   * Simple
   * ===================================================================================== */
  function lines(id, name, parts, colors) {
    // parts: [from, to] in percent of the size
    B(id, { name: name, category: 'Simple', draw: function (w, h, s) {
      return parts.map(function (q, i) { return frame(q[0] * s / 100, q[1] * s / 100, w, h, (colors && colors[i]) || '#000000'); }).join('');
    } });
  }
  lines('double-line', 'Double Line', [[20, 38], [62, 80]]);
  lines('triple-line', 'Triple Line', [[10, 24], [43, 57], [76, 90]]);
  lines('thick-thin', 'Thick and Thin', [[5, 55], [72, 84]]);
  lines('thin-thick-thin', 'Thin Thick Thin', [[5, 15], [32, 68], [85, 95]]);
  lines('award-lines', 'Navy and Gold Lines', [[0, 42], [50, 64], [72, 100]], ['#0a1f6e', '#f0b400', '#0a1f6e']);

  B('dotty', { name: 'Big Dots', category: 'Simple', upright: true, tiles: [c(50, 50, 32, K, NS)] });
  B('dots-bright', { name: 'Gumdrop Dots', category: 'Simple', upright: true,
    tiles: ['#ff2a3a', '#ffd21f', '#1f9cff', '#2fc42a', '#ff8a10', '#b03cf0'].map(function (col) {
      return c(50, 50, 36, col) + e(39, 36, 10, 6, '#fff', NS + ' transform="rotate(-35 39 36)"');
    }) });

  B('coupon', { name: 'Clip and Save', category: 'Simple', draw: function (w, h, s) {
    var m = s / 2, sw = Math.max(1, s * 0.09);
    function dash(len) { var k = Math.max(2, Math.round(len / (s * 0.75))); var u = len / k; return f(u * 0.6) + ' ' + f(u * 0.4); }
    var ww = w - 2 * m, hh = h - 2 * m, out = '';
    [['M' + m + ' ' + m + 'h' + ww, ww], ['M' + (w - m) + ' ' + m + 'v' + hh, hh], ['M' + (w - m) + ' ' + (h - m) + 'h' + -ww, ww], ['M' + m + ' ' + (h - m) + 'v' + -hh, hh]].forEach(function (q) {
      out += p(q[0], 'none', 'stroke="#000" stroke-width="' + f(sw) + '" stroke-dasharray="' + dash(q[1]) + '"');
    });
    // scissors cut along the top edge, from the left
    var k = s / 100 * 1.12, sx = Math.min(s * 1.1, Math.max(0, w - s * 2.2));
    return out + g('translate(' + f(sx) + ' ' + f(m) + ') scale(' + f(k * 100) / 100 + ')',
      p('M52 5L132 -26C138 -28 140 -22 135 -19L58 14Z', '#d8dee6') + p('M52 -5L132 26C138 28 140 22 135 19L58 -14Z', '#eef2f6') +
      line('M56 8L36 17', '#1a1a1a', 15) + line('M56 -8L36 -17', '#1a1a1a', 15) + line('M56 8L36 17M56 -8L36 -17', '#e8202a', 7) +
      e(21, 23, 19, 13, 'none', 'stroke-width="15" transform="rotate(-20 21 23)"') + e(21, -23, 19, 13, 'none', 'stroke-width="15" transform="rotate(20 21 -23)"') +
      e(21, 23, 19, 13, 'none', 'stroke="#e8202a" stroke-width="7" transform="rotate(-20 21 23)"') + e(21, -23, 19, 13, 'none', 'stroke="#e8202a" stroke-width="7" transform="rotate(20 21 -23)"') +
      c(66, 0, 4.5, '#8a929c', 'stroke-width="3"'), 'stroke="#1a1a1a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" fill="none"');
  } });

  B('scallops', { name: 'Doily Scallops', category: 'Simple', cont: true, len: 1.2,
    bands: [[50, 82, '#ffb0d8'], [82, 87, K]],
    tiles: [p('M0 52A30 30 0 0 1 60 52A30 30 0 0 1 120 52', '#ffb0d8') + c(30, 46, 9, '#fff', 'stroke-width="3.500"') + c(90, 46, 9, '#fff', 'stroke-width="3.500"') + c(0, 70, 4, '#fff', NS) + c(60, 70, 4, '#fff', NS) + c(120, 70, 4, '#fff', NS)],
    corner: p('M52 100A28 28 0 0 1 30 64A30 30 0 0 1 64 30A28 28 0 0 1 100 52', '#ffb0d8') + flat('M50 102V50H102V82H82V102Z', '#ffb0d8') + c(56, 56, 11, '#fff', 'stroke-width="3.500"') });

  // One closed path for the full frame, thus the joints are clean.
  B('zigzag', { name: 'Zig Zag', category: 'Simple', draw: function (w, h, s) {
    var hi = 0.26 * s, lo = 0.76 * s, pts = [];
    function side(len, at) {
      var a = Math.max(0, len - 2 * s), k = Math.max(1, Math.round(a / (0.8 * s))), u = a / k;
      pts.push(at(hi, hi));
      for (var i = 0; i < k; i++) { pts.push(at(s + i * u, lo)); pts.push(at(s + (i + 0.5) * u, hi)); }
      pts.push(at(s + a, lo));
    }
    side(w, function (x, y) { return [x, y]; }); side(h, function (x, y) { return [w - y, x]; });
    side(w, function (x, y) { return [w - x, h - y]; }); side(h, function (x, y) { return [y, h - x]; });
    var d = 'M' + pts.map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join('L') + 'Z';
    return line(d, K, f(s * 0.24), 'stroke-linejoin="miter" stroke-miterlimit="3"') + line(d, '#ffd21f', f(s * 0.13), 'stroke-linejoin="miter" stroke-miterlimit="3"');
  } });

  B('waves', { name: 'Wave Pool', category: 'Simple', cont: true, len: 1,
    tiles: [[[34, '#0a3fa8', 14], [56, '#1f9cff', 12], [76, '#7fe4ff', 10]].map(function (q) {
      return line('M0 ' + (q[0] - 11) + 'C25 ' + (q[0] - 11) + ' 25 ' + (q[0] + 11) + ' 50 ' + (q[0] + 11) + 'S75 ' + (q[0] - 11) + ' 100 ' + (q[0] - 11), q[1], q[2]);
    }).join('')],
    corner: [[34, '#0a3fa8', 14], [56, '#1f9cff', 12], [76, '#7fe4ff', 10]].map(function (q) {
      var a = q[0] - 11; return line('M100 ' + a + 'Q' + a + ' ' + a + ' ' + a + ' 100', q[1], q[2]);
    }).join('') });

  B('diamonds', { name: 'Diamond Row', category: 'Simple', upright: true,
    tiles: [p('M50 8L92 50L50 92L8 50Z', '#e8202a') + flat('M50 30L70 50L50 70L30 50Z', '#fff'), p('M50 8L92 50L50 92L8 50Z', '#1a4fd0') + flat('M50 30L70 50L50 70L30 50Z', '#fff')] });

  B('greek-key', { name: 'Greek Key', category: 'Simple', cont: true, len: 1,
    bands: [[0, 9, '#0a1f6e'], [68.5, 79.5, '#0a1f6e'], [91, 100, '#0a1f6e']],
    tiles: [line('M14 74V26H84V56H42V46', '#0a1f6e', 11, 'stroke-linecap="butt" stroke-linejoin="miter"')],
    corner: r(26, 26, 32, 32, '#f0b400', 'stroke="#0a1f6e" stroke-width="9" stroke-linejoin="miter"') });

  B('rope', { name: 'Lasso Rope', category: 'Simple', cont: true, len: 1,
    tiles: [repeat(5, function (i) { var x = i * 25 - 2; return line('M' + x + ' 66L' + (x + 24) + ' 34', K, 34) + line('M' + x + ' 66L' + (x + 24) + ' 34', '#d8a050', 24) + line('M' + (x + 1) + ' 58L' + (x + 17) + ' 36', '#f7d490', 5); })],
    corner: c(50, 50, 43, '#d8a050') + c(50, 50, 28, '#f0c070', 'stroke-width="4"') + c(50, 50, 12, '#d8a050', 'stroke-width="4"') + line('M21 40A31 31 0 0 1 40 21', '#fbe4b0', 6) });

  B('chain', { name: 'Bike Chain', category: 'Simple', cont: true, len: 1.4,
    tiles: [r(28, 32, 84, 36, 'none', 'rx="18" stroke-width="20"') + r(28, 32, 84, 36, 'none', 'rx="18" stroke="#b8c2ce" stroke-width="10"') + line('M40 30H98', '#fff', 3) +
      line('M-22 50H34M106 50H162', K, 20) + line('M-22 50H34M106 50H162', '#8f9baa', 10) + line('M-20 47H32M108 47H160', '#dfe6ee', 3)],
    corner: line('M50 50H112M50 50V112', K, 20) + line('M50 50H112M50 50V112', '#8f9baa', 10) + c(50, 50, 31, 'none', 'stroke-width="22"') + c(50, 50, 31, 'none', 'stroke="#b8c2ce" stroke-width="12"') + line('M24 40A29 29 0 0 1 40 24', '#fff', 3) });

  B('basket', { name: 'Basket Weave', category: 'Simple', cont: true, len: 1, bands: [[0, 100, '#7a4416']],
    tiles: [weave()], corner: weave() });
  function weave() {
    function strips(x, y, vert) {
      return repeat(3, function (i) {
        return vert ? r(x + 2 + i * 16, y - 1, 13, 52, '#f0c070', 'stroke="#7a4416" stroke-width="3"') : r(x - 1, y + 2 + i * 16, 52, 13, '#d89a40', 'stroke="#7a4416" stroke-width="3"');
      });
    }
    return strips(0, 0) + strips(50, 0, true) + strips(0, 50, true) + strips(50, 50);
  }

  B('bricks', { name: 'Brick Wall', category: 'Simple', cont: true, len: 1.2, bands: [[0, 100, '#e0d4c4']],
    tiles: [r(3, 4, 54, 27, '#c4452a', NS) + r(63, 4, 54, 27, '#a83820', NS) + r(0, 36, 27, 28, '#b83e24', NS) + r(33, 36, 54, 28, '#d05a3a', NS) + r(93, 36, 27, 28, '#b83e24', NS) + r(3, 69, 54, 27, '#a83820', NS) + r(63, 69, 54, 27, '#c4452a', NS)],
    corner: r(0, 0, 100, 100, '#e0d4c4', NS) + r(4, 4, 92, 92, '#b0aca4', NS) + flat('M4 4H96L84 16H16V84L4 96Z', '#d4d0c8') + flat('M96 96H4L16 84H84V16L96 4Z', '#7c7870') });

  /** Mitered picture frame: four sides, each shaded from the outer edge to the inner edge. */
  function mitered(stops, detail) {
    return function (w, h, s, uid) {
      var out = '<defs>', sides = [
        ['M0 0H' + w + 'L' + (w - s) + ' ' + s + 'H' + s + 'Z', 0, 0, 0, s],
        ['M' + w + ' 0V' + h + 'L' + (w - s) + ' ' + (h - s) + 'V' + s + 'Z', w, 0, w - s, 0],
        ['M' + w + ' ' + h + 'H0L' + s + ' ' + (h - s) + 'H' + (w - s) + 'Z', 0, h, 0, h - s],
        ['M0 ' + h + 'V0L' + s + ' ' + s + 'V' + (h - s) + 'Z', 0, 0, s, 0]
      ];
      sides.forEach(function (q, i) {
        var st = stops[i % 2];
        out += '<linearGradient id="' + uid + i + '" gradientUnits="userSpaceOnUse" x1="' + q[1] + '" y1="' + q[2] + '" x2="' + q[3] + '" y2="' + q[4] + '">' +
          st.map(function (t) { return '<stop offset="' + t[0] + '" stop-color="' + t[1] + '"/>'; }).join('') + '</linearGradient>';
      });
      out += '</defs>';
      sides.forEach(function (q, i) { out += '<path d="' + q[0] + '" fill="url(#' + uid + i + ')" stroke="' + detail + '" stroke-width="' + f(Math.max(0.5, s * 0.025)) + '" stroke-linejoin="round"/>'; });
      return out;
    };
  }
  B('gold-frame', { name: 'Museum Gold Frame', category: 'Simple', draw: mitered([
    [[0, '#8f5a00'], [0.12, '#ffe680'], [0.3, '#d89a10'], [0.5, '#fff7c0'], [0.68, '#b87800'], [0.84, '#ffd84a'], [0.9, '#6a4200'], [1, '#c89020']],
    [[0, '#7a4a00'], [0.12, '#f0c840'], [0.3, '#b87c08'], [0.5, '#ffeb98'], [0.68, '#985f00'], [0.84, '#e8b828'], [0.9, '#5a3800'], [1, '#a87410']]], '#6a4200') });
  B('wood-frame', { name: 'Wood Shop Frame', category: 'Simple', draw: mitered([
    [[0, '#5a2a0a'], [0.1, '#c07a3a'], [0.26, '#9a5a22'], [0.42, '#b87434'], [0.6, '#8a4a18'], [0.8, '#b06c2e'], [0.92, '#4a2006'], [1, '#7a4214']],
    [[0, '#4a2006'], [0.1, '#a86830'], [0.26, '#864c1a'], [0.42, '#a0622a'], [0.6, '#763e12'], [0.8, '#985a24'], [0.92, '#3a1804'], [1, '#683610']]], '#3a1804') });

  /* =====================================================================================
   * School
   * ===================================================================================== */
  function apple(col, dark) {
    return p('M50 31C36 18 12 22 8 48C6 74 26 95 40 95C45 95 47 92 50 92C53 92 55 95 60 95C74 95 94 74 92 48C88 22 64 18 50 31Z', col) +
      flat('M80 30C88 50 80 76 58 91C74 92 90 72 89 49C88 40 85 34 80 30Z', dark) + e(26, 46, 7, 12, '#fff', NS + ' opacity="0.85" transform="rotate(20 26 46)"') +
      line('M50 34C49 24 51 15 57 7', K, 9) + line('M50 34C49 24 51 15 57 8', '#8a5426', 4) + p('M55 21C61 6 77 3 91 7C87 22 70 30 55 21Z', '#4fc02c', 'stroke-width="4"');
  }
  B('apples', { name: 'Apples for Teacher', category: 'School', upright: true, tiles: [apple('#e8202a', '#a80f22')] });

  function pencil(col, dark) {
    return p('M8 30H26V70H8C2 70 2 30 8 30Z', '#ff8fb0') + r(26, 28, 20, 44, '#c8d0d8') + line('M33 30V70M40 30V70', '#7c8690', 3) + r(46, 28, 134, 44, col) +
      flat('M48 57H180V70H48Z', dark) + line('M48 43H180', '#fff', 5, 'opacity="0.55"') + p('M180 28L232 50L180 72C187 65 187 58 181 57C187 53 187 47 181 43C187 40 187 34 180 28Z', '#f7d8a0') + p('M214 42.500L233 50L214 57.500Z', K);
  }
  B('pencils', { name: 'No. 2 Pencils', category: 'School', len: 2.4,
    tiles: [pencil('#ffc81f', '#e09a00'), pencil('#ff4a3a', '#c02010'), pencil('#3a9cff', '#1464c8'), pencil('#4fc83a', '#26901a')],
    corner: apple('#e8202a', '#a80f22'), cornerUpright: true });

  function crayon(col, dark) {
    return p('M18 34L23 12H37L42 34Z', col) + r(10, 34, 40, 60, col) + flat('M38 36H48V92H38Z', dark) + r(10, 44, 40, 40, dark, 'stroke-width="4"') + line('M17 57Q23 50 30 57T43 57M17 71Q23 64 30 71T43 71', K, 3.5);
  }
  var CRAY = [['#ff3a3a', '#c81420'], ['#ff9a1f', '#d86a00'], ['#ffe23a', '#e0b000'], ['#4fd03a', '#22941a'], ['#3aa4ff', '#1460d0'], ['#b060f0', '#7828b8']];
  B('crayons', { name: 'Box of Crayons', category: 'School', len: 0.6, tiles: CRAY.map(function (q) { return crayon(q[0], q[1]); }),
    corner: g('rotate(-45 50 50) translate(20 -3)', crayon('#ff6ac0', '#d02890')) });

  B('ruler', { name: 'Ruler', category: 'School', cont: true, len: 1.6, bands: [[4, 96, K], [10, 90, '#ffd95a'], [78, 90, '#e8b020']],
    tiles: [line('M0 10V48M20 10V28M40 10V36M60 10V28M80 10V42M100 10V28M120 10V36M140 10V28', K, 4, 'stroke-linecap="butt"')],
    corner: r(7, 7, 86, 86, '#ff9a2a', 'stroke-width="6"') + c(50, 50, 20, '#fff') + line('M50 34V66M34 50H66', K, 4) });

  function block(col, letter) {
    return p('M10 28L26 10H92V74L76 92H10Z', K) + p('M10 28L26 10H92L76 28Z', '#fff') + p('M76 28L92 10V74L76 92Z', col, 'fill-opacity="1"') + r(10, 28, 66, 64, col) + r(18, 36, 50, 48, '#fff', 'stroke-width="3"') + line(letter, col, 9) ;
  }
  B('abc-blocks', { name: 'ABC Blocks', category: 'School', upright: true, tiles: [
    block('#e8202a', 'M30 76L43 44L56 76M35 65H51'), block('#1f6cf0', 'M33 44V76M33 44H44C54 44 54 58 44 59H33M44 59C57 60 57 76 45 76H33'), block('#1fa82a', 'M55 50C48 40 31 43 31 60S48 80 55 70')] });

  B('school-bus', { name: 'School Bus', category: 'School', upright: true, tiles: [
    p('M5 28C5 21 9 18 15 18H70C75 18 77 21 77 26V46L92 50C95 51 96 53 96 57V78H5Z', '#ffc21a') + p('M12 28H25V44H12ZM31 28H44V44H31ZM50 28H63V44H50Z', '#bfe8ff', 'stroke-width="4"') +
    line('M5 56H94M5 66H94', K, 4) + p('M68 26H77V46H68Z', '#bfe8ff', 'stroke-width="4"') + c(91, 60, 3.5, '#fff', 'stroke-width="3"') + c(25, 79, 12, '#3a3a3a') + c(25, 79, 5, '#d0d6dc', NS) + c(74, 79, 12, '#3a3a3a') + c(74, 79, 5, '#d0d6dc', NS)] });

  function goldStar(col, dark, hi) {
    return p(star(50, 53, 47, 21, 5), col) + flat('M50 53L50 97L22 92L30 60Z', 'none') + flat('M50 53L77.600 91L63 62ZM50 53L94 39L62.300 36ZM50 53L50 74L22.400 91ZM50 53L30 59.500L5.300 38.500Z', dark) + line('M50 20L43 36', hi, 5);
  }
  B('gold-stars', { name: 'Gold Star Stickers', category: 'School', upright: true, tiles: [goldStar('#ffcf1f', '#f0a000', '#fffbd0')] });

  var note1 = e(36, 78, 19, 13, K, NS + ' transform="rotate(-20 36 78)"') + line('M52 74V14', K, 7) + flat('M50 8C54 26 80 30 74 58C72 44 62 40 52 38Z', K);
  var note2 = e(22, 80, 16, 11, K, NS + ' transform="rotate(-20 22 80)"') + e(72, 72, 16, 11, K, NS + ' transform="rotate(-20 72 72)"') + line('M35 76V24M85 68V16', K, 6) + flat('M32 20L88 10V28L32 38Z', K);
  B('music-notes', { name: 'Band Practice', category: 'School', upright: true, tiles: [note1, note2] });

  B('light-bulbs', { name: 'Bright Ideas', category: 'School', upright: true, tiles: [
    line('M50 4V-2M14 18L8 12M86 18L92 12M8 48H3M92 48H97', '#ff9a10', 5) + p('M36 72C36 60 20 56 20 38C20 20 34 10 50 10S80 20 80 38C80 56 64 60 64 72Z', '#ffee4a') + line('M41 66L38 44L46 50L50 42L54 50L62 44L59 66', '#e08a00', 4) + e(33, 32, 5, 9, '#fff', NS + ' transform="rotate(25 33 32)"') + p('M36 72H64V84C64 88 58 94 50 94S36 88 36 84Z', '#b8c2cc') + line('M38 79H62M39 86H61', K, 3.5)] });

  function books() {
    function bk(x, y, w, col, dark) { return r(x, y, w, 24, col, 'rx="4"') + flat('M' + (x + 14) + ' ' + (y + 5) + 'H' + (x + w) + 'V' + (y + 19) + 'H' + (x + 14) + 'Z', '#fffbe8') + line('M' + (x + 14) + ' ' + (y + 12) + 'H' + (x + w - 3), '#c8c0a0', 2.5) + line('M' + (x + 12) + ' ' + (y + 3) + 'V' + (y + 21), dark, 4) + r(x, y, w, 24, 'none', 'rx="4"'); }
    return bk(6, 70, 86, '#1f6cf0', '#0a3a98') + bk(14, 46, 76, '#e8202a', '#8a0a18') + bk(8, 22, 74, '#2fb43a', '#0f6a1a');
  }
  B('book-stacks', { name: 'Library Books', category: 'School', upright: true, tiles: [books() + g('translate(30 -6) scale(0.32)', apple('#ff3a3a', '#b01020'), 'stroke-width="9"')] });

  /* =====================================================================================
   * Holidays
   * ===================================================================================== */
  B('pumpkins', { name: "Jack-o'-Lanterns", category: 'Holidays', upright: true, tiles: [
    p('M44 28C42 18 44 10 54 5L64 10C57 15 56 20 57 28Z', '#3f9a2a') + e(25, 60, 20, 31, '#f07a10') + e(75, 60, 20, 31, '#f07a10') + e(50, 60, 27, 34, '#ff9420') +
    flat('M30 56L40 40L48 56ZM52 56L60 40L70 56Z', K) + flat('M20 66C34 74 66 74 80 66C76 84 64 90 50 90S24 84 20 66Z', K) + flat('M36 71H45V79H36ZM56 71H65V79H56ZM46 90V81H55V90Z', '#ffc21a')] });
  B('candy-corn', { name: 'Candy Corn', category: 'Holidays', upright: true, tiles: [0, 1].map(function (i) {
    return g('rotate(' + (i ? 14 : -14) + ' 50 50)', '<clipPath id="@k' + i + '"><path d="M50 6C58 6 88 74 86 84C84 94 16 94 14 84C12 74 42 6 50 6Z"/></clipPath><g clip-path="url(#@k' + i + ')">' + r(0, 0, 100, 38, '#fffdf0', NS) + r(0, 36, 100, 32, '#ff8a10', NS) + r(0, 66, 100, 34, '#ffd21f', NS) + '</g>' +
      p('M50 6C58 6 88 74 86 84C84 94 16 94 14 84C12 74 42 6 50 6Z') + line('M46 20L30 60', '#fff', 5, 'opacity="0.7"'));
  }) });
  B('ghosts', { name: 'Friendly Ghosts', category: 'Holidays', upright: true, tiles: [
    p('M14 92V44C14 20 30 6 50 6S86 20 86 44V92L74 82L62 93L50 82L38 93L26 82Z', '#ffffff') + flat('M76 26C84 44 78 70 68 80L74 80L84 89V44C84 36 80 30 76 26Z', '#cfd8f4') + e(38, 42, 6, 9, K, NS) + e(60, 42, 6, 9, K, NS) + e(49, 62, 7, 9, K, NS) + c(27, 55, 5, '#ffb0c8', NS) + c(72, 55, 5, '#ffb0c8', NS),
    p('M50 40C40 20 24 24 4 22C14 32 12 44 16 58C24 50 30 54 34 62C40 56 46 60 50 72C54 60 60 56 66 62C70 54 76 50 84 58C88 44 86 32 96 22C76 24 60 20 50 40Z', '#5a3a8c') + p('M40 34L42 18L50 28L58 18L60 34C60 54 40 54 40 34Z', '#5a3a8c', 'stroke-width="4"') + c(46, 36, 3, '#ffe23a', NS) + c(54, 36, 3, '#ffe23a', NS)] });

  function cane(mir) {
    var d = 'M38 90V34C38 10 72 10 72 34V42';
    return g(mir ? 'translate(102 2) scale(-0.93 0.93)' : 'translate(-2 2) scale(0.93)', line(d, K, 26) + line(d, '#fff', 17) + line(d, '#e8202a', 17, 'stroke-linecap="butt" stroke-dasharray="11 11"')) +
      '';
  }
  B('candy-canes', { name: 'Candy Canes', category: 'Holidays', upright: true, tiles: [cane(false), cane(true)] });

  function leaf(tr, col) { return g(tr, p('M0 0Q7 -5 8 -15Q14 -9 21 -9Q23 -16 28 -18Q31 -9 38 -7Q42 -4 52 0Q42 4 38 7Q31 9 28 18Q23 16 21 9Q14 9 8 15Q7 5 0 0Z', col, 'stroke-width="4"') + line('M6 0H42', '#0f5a14', 3)); }
  B('holly', { name: 'Holly and Berries', category: 'Holidays', upright: true, tiles: [
    leaf('translate(52 56) rotate(-148)', '#2fa82a') + leaf('translate(48 56) rotate(-32)', '#2fa82a') + leaf('translate(50 54) rotate(90) scale(0.85)', '#1f8a1f') + [[38, 54], [62, 54], [50, 70]].map(function (q) { return c(q[0], q[1], 12, '#f01f2a', 'stroke-width="4"') + c(q[0] - 4, q[1] - 4, 3, '#fff', NS); }).join('')] });

  function flake(col, R) {
    var d = repeat(6, function (i) {
      function pt(rad, off) { var a = (i * 60 + off) * Math.PI / 180; return f(50 + rad * Math.sin(a)) + ' ' + f(50 - rad * Math.cos(a)); }
      return 'M50 50L' + pt(R, 0) + 'M' + pt(R * 0.86, 22) + 'L' + pt(R * 0.56, 0) + 'L' + pt(R * 0.86, -22);
    });
    return line(d, '#0a4aa8', 13) + line(d, col, 6.5) + c(50, 50, 6, '#fff', NS);
  }
  B('snowflakes', { name: 'Snow Day', category: 'Holidays', upright: true, tiles: [flake('#aee8ff', 43), flake('#ffffff', 32)] });

  B('xmas-trees', { name: 'Tree Lot', category: 'Holidays', upright: true, tiles: [
    r(42, 80, 16, 15, '#8a5426') + p('M50 12L72 40H62L82 62H70L90 84H10L30 62H18L38 40H28Z', '#1fa03a') + [[46, 34, '#ffe23a'], [56, 52, '#ff3a3a'], [36, 58, '#4ab4ff'], [30, 76, '#ff3a3a'], [52, 72, '#ffe23a'], [70, 76, '#ff8af0']].map(function (q) { return c(q[0], q[1], 5, q[2], 'stroke-width="2.500"'); }).join('') + p(star(50, 13, 13, 5.5, 5), '#ffd21f', 'stroke-width="3"')] });

  function bulb(col) {
    return line('M0 16C20 16 20 26 40 26S60 16 80 16', '#0f5a1a', 7) + r(31, 25, 18, 16, '#1f8a2a', 'stroke-width="4"') + p('M31 41H49C60 56 56 78 40 94C24 78 20 56 31 41Z', col, 'stroke-width="4.500"') + line('M32 54C30 62 32 68 34 74', '#fff', 5, 'opacity="0.85"');
  }
  B('holiday-lights', { name: 'String of Lights', category: 'Holidays', cont: true, len: 0.8, tiles: ['#ff2a2a', '#ffd21f', '#2a8cff', '#2fd03a', '#ff7ad8'].map(bulb),
    corner: line('M100 16Q16 16 16 100', '#0f5a1a', 7) + p(star(58, 60, 32, 14, 5, -45), '#ffd21f', 'stroke-width="4.500"') });

  function gift(col, dark, rib) {
    return r(14, 44, 72, 50, col) + flat('M66 47H84V92H66Z', dark) + r(8, 32, 84, 18, col) + r(42, 32, 16, 62, rib, 'stroke-width="4"') + p('M50 31C40 8 16 4 20 20C22 30 38 32 50 31C62 32 78 30 80 20C84 4 60 8 50 31Z', rib, 'stroke-width="4"') + c(50, 29, 7, rib, 'stroke-width="4"');
  }
  B('presents', { name: 'Presents', category: 'Holidays', upright: true, tiles: [gift('#ff3a4a', '#b81428', '#ffe23a'), gift('#2a9cff', '#1058c0', '#ffffff'), gift('#3ac83a', '#1a8a22', '#ff6ac0')] });

  var HEART = 'M50 92C20 68 6 52 6 33C6 17 18 8 29 8C39 8 46 14 50 25C54 14 61 8 71 8C82 8 94 17 94 33C94 52 80 68 50 92Z';
  function heart(col, dark) { return p(HEART, col) + flat('M80 14C88 34 76 58 46 84L50 88C78 66 91 50 91 33C91 24 86 18 80 14Z', dark) + e(25, 29, 7, 11, '#fff', NS + ' opacity="0.9" transform="rotate(38 25 29)"'); }
  B('hearts', { name: 'Valentine Hearts', category: 'Holidays', upright: true, tiles: [heart('#ff1f3a', '#b80a28'), heart('#ff8ac8', '#e84a9c')] });

  function clover(n) {
    var out = p('M48 54C50 72 46 84 34 92L42 97C54 88 58 74 54 54Z', '#1f8a22', 'stroke-width="4"');
    for (var i = 0; i < n; i++) {
      var a = n === 3 ? [-108, 0, 108][i] : 45 + i * 90;
      out += g('translate(50 ' + (n === 3 ? 52 : 50) + ') rotate(' + a + ') scale(0.5) translate(-50 -94)', p(HEART, '#2fc03a', 'stroke-width="9"') + line('M50 80V42', '#128022', 7));
    }
    return out;
  }
  // One lucky clover in each border has four leaves.
  B('shamrocks', { name: 'Lucky Shamrocks', category: 'Holidays', upright: true, tiles: [clover(3)], rare: clover(4) });

  function egg(col, a, b, i) {
    var d = 'M50 5C70 5 88 38 88 60C88 82 72 95 50 95S12 82 12 60C12 38 30 5 50 5Z';
    return '<clipPath id="@e' + i + '"><path d="' + d + '"/></clipPath><g clip-path="url(#@e' + i + ')">' + r(0, 0, 100, 100, col, NS) +
      (i % 2 ? line('M0 40L12 30L25 40L37 30L50 40L62 30L75 40L87 30L100 40', a, 8) + line('M0 74L12 64L25 74L37 64L50 74L62 64L75 74L87 64L100 74', b, 8) + repeat(5, function (k) { return c(14 + k * 18, 52, 5, '#fff', NS); })
        : r(0, 34, 100, 12, a, NS) + r(0, 62, 100, 12, b, NS) + repeat(5, function (k) { return c(14 + k * 18, 54, 5, a, NS); })) + '</g>' + p(d) + e(34, 24, 4, 9, '#fff', NS + ' transform="rotate(28 34 24)"');
  }
  B('easter-eggs', { name: 'Egg Hunt', category: 'Holidays', upright: true, tiles: [egg('#ffb0dc', '#ff4aa0', '#8a5af0', 0), egg('#a8e8ff', '#ffe23a', '#2a8cff', 1), egg('#fff29a', '#ff8a2a', '#3ac04a', 2), egg('#c8f7b0', '#b060f0', '#ff5a8a', 3)] });

  B('stars-stripes', { name: 'Stars and Stripes', category: 'Holidays', cont: true, len: 1, bands: [[0, 100, K], [5, 23, '#e01f2a'], [23, 41, '#fff'], [41, 59, '#e01f2a'], [59, 77, '#fff'], [77, 95, '#e01f2a']],
    tiles: [''], corner: r(2.5, 2.5, 95, 95, '#1a3a9c') + p(star(50, 53, 38, 15.5, 5), '#fff', NS), cornerUpright: true });
  B('firecrackers', { name: 'Fourth of July Stars', category: 'Holidays', upright: true, tiles: [p(star(50, 53, 46, 19, 5), '#e01f2a') + p(star(50, 53, 22, 9, 5), '#fff', NS), p(star(50, 53, 46, 19, 5), '#fff'), p(star(50, 53, 46, 19, 5), '#1f4fd0') + p(star(50, 53, 22, 9, 5), '#fff', NS)] });

  /* =====================================================================================
   * Nature
   * ===================================================================================== */
  function daisy(col, mid) {
    return repeat(8, function (i) { return e(50, 24, 12.5, 20, col, 'stroke-width="4" transform="rotate(' + i * 45 + ' 50 50)"'); }) + c(50, 50, 15, mid, 'stroke-width="4"') + flat('M40 52A11 11 0 0 0 60 54A14 14 0 0 1 40 52Z', '#e08a00');
  }
  B('daisies', { name: 'Daisy Chain', category: 'Nature', upright: true, tiles: [daisy('#ffffff', '#ffd21f'), daisy('#ff8ac8', '#ffe23a'), daisy('#8ac4ff', '#ffe23a')] });

  function tulip(col, dark) {
    return line('M50 92V50', K, 12) + line('M50 91V50', '#2fa82a', 5) + p('M49 94C30 92 18 78 16 58C34 62 46 74 49 94Z', '#4fc83a', 'stroke-width="4"') + p('M51 94C70 92 82 78 84 58C66 62 54 74 51 94Z', '#4fc83a', 'stroke-width="4"') +
      p('M26 10L39 22L50 6L61 22L74 10C80 36 70 54 50 54S20 36 26 10Z', col) + flat('M70 18C74 36 66 50 52 51C62 44 66 32 64 24Z', dark) + line('M50 14C42 24 40 36 44 46', dark, 4);
  }
  B('tulips', { name: 'Spring Tulips', category: 'Nature', upright: true, tiles: [tulip('#ff3a5a', '#b81438'), tulip('#ffd21f', '#e09400'), tulip('#c070f0', '#7a2cb0')] });

  function vleaf(tr) { return g(tr, p('M0 0C6 -18 24 -24 40 -20C36 -4 20 8 0 0Z', '#4fc02c', 'stroke-width="4"') + line('M5 -2Q18 -8 28 -14', '#1f7a1a', 3)); }
  B('vine', { name: 'Garden Vine', category: 'Nature', cont: true, len: 1.6, tiles: [
    line('M-1 38C40 38 40 64 80 64S120 38 161 38', K, 12) + line('M-2 38C40 38 40 64 80 64S120 38 162 38', '#2f8a22', 6) + vleaf('translate(28 43) rotate(-14)') + vleaf('translate(56 60) rotate(80)') + vleaf('translate(108 57) rotate(-50)') + vleaf('translate(134 42) rotate(60)')],
    corner: line('M101 38Q38 38 38 101', K, 12) + line('M102 38Q38 38 38 102', '#2f8a22', 6) + g('translate(8 8) scale(0.9)', daisy('#ff8ac8', '#ffe23a')) });

  B('suns', { name: 'Sunny Days', category: 'Nature', upright: true, tiles: [
    p(star(50, 50, 48, 30, 12), '#ff9a10', 'stroke-width="4"') + c(50, 50, 27, '#ffe23a', 'stroke-width="4"') + e(41, 45, 3.5, 5, K, NS) + e(59, 45, 3.5, 5, K, NS) + line('M37 56Q50 70 63 56', K, 4) + c(33, 55, 4, '#ff9a6a', NS) + c(67, 55, 4, '#ff9a6a', NS)] });

  B('moon-stars', { name: 'Moon and Stars', category: 'Nature', upright: true, tiles: [
    p('M62 8C36 6 12 24 12 52S38 96 66 90C46 84 36 68 36 50S46 16 62 8Z', '#ffe680') + p(star(72, 48, 20, 8, 5), '#ffd21f', 'stroke-width="4"'), p(star(50, 52, 34, 14, 5), '#5a8cff')] });

  function paw(col) { return e(50, 67, 25, 21, col, NS) + e(17, 46, 10, 14, col, NS + ' transform="rotate(-24 17 46)"') + e(38, 25, 10.5, 15, col, NS + ' transform="rotate(-6 38 25)"') + e(62, 25, 10.5, 15, col, NS + ' transform="rotate(6 62 25)"') + e(83, 46, 10, 14, col, NS + ' transform="rotate(24 83 46)"'); }
  B('paw-prints', { name: 'Muddy Paws', category: 'Nature', len: 0.8, tiles: [g('translate(12 0) scale(0.6) rotate(84 50 50)', paw('#6a3a14')), g('translate(12 40) scale(0.6) rotate(96 50 50)', paw('#6a3a14'))],
    corner: g('translate(16 16) scale(0.68) rotate(45 50 50)', paw('#6a3a14')) });

  function foot(col) { return flat('M46 96C34 96 32 84 36 72C40 60 24 54 26 38C28 26 42 22 56 24C72 26 76 40 70 54C64 68 66 96 46 96Z', col) + e(32, 14, 9, 11, col, NS) + c(48, 11, 6.5, col, NS) + c(60, 13, 5.5, col, NS) + c(70, 18, 5, col, NS) + c(78, 26, 4.5, col, NS); }
  B('footprints', { name: 'Beach Footprints', category: 'Nature', len: 0.8, tiles: [g('translate(12 -1) scale(0.58) translate(100 0) scale(-1 1) rotate(-86 50 50)', foot('#d8903a')), g('translate(12 43) scale(0.58) rotate(94 50 50)', foot('#d8903a'))],
    corner: g('translate(18 18) scale(0.64) rotate(45 50 50)', foot('#d8903a')) });

  function butterfly(col, spot, body) {
    return p('M50 50C40 20 14 4 6 16C0 30 10 50 50 54Z', col) + p('M50 50C60 20 86 4 94 16C100 30 90 50 50 54Z', col) + p('M50 54C26 52 12 66 18 80C26 94 46 80 50 56Z', spot) + p('M50 54C74 52 88 66 82 80C74 94 54 80 50 56Z', spot) + c(23, 28, 7, '#fff', NS) + c(77, 28, 7, '#fff', NS) + c(30, 72, 5, '#fff', NS) + c(70, 72, 5, '#fff', NS) +
      line('M49 30Q44 16 36 10M51 30Q56 16 64 10', K, 4) + e(50, 54, 5.5, 26, body, 'stroke-width="4"');
  }
  B('butterflies', { name: 'Butterfly Garden', category: 'Nature', upright: true, tiles: [butterfly('#ff9a1f', '#ffd21f', '#5a3214'), butterfly('#4aa8ff', '#b07af7', '#2a2a5a'), butterfly('#ff7ac0', '#ffb0a0', '#5a1a4a')] });

  B('ladybugs', { name: 'Ladybug Parade', category: 'Nature', len: 1, tiles: [
    line('M36 24L28 10M50 20V6M64 24L72 10M36 76L28 90M50 80V94M64 76L72 90', K, 5) + c(77, 50, 17, K) + line('M88 38Q92 30 97 32M88 62Q92 70 97 68', K, 4) + c(82, 43, 4, '#fff', NS) + c(82, 57, 4, '#fff', NS) + e(45, 50, 35, 32, '#f0202a') + line('M12 50H78', K, 5) + [[30, 34], [52, 30], [30, 66], [52, 70], [66, 40], [66, 60]].map(function (q) { return c(q[0], q[1], 6, K, NS); }).join('') + line('M20 38Q26 26 38 23', '#ff9a90', 4)],
    corner: daisy('#ffffff', '#ffd21f'), cornerUpright: true });

  function fish(col, stripe) {
    return p('M66 50L95 26C90 42 90 58 95 74Z', stripe) + p('M34 24C44 8 60 10 66 28ZM40 74C46 88 58 88 62 74Z', stripe, 'stroke-width="4"') + p('M5 52C14 28 34 20 48 22C62 24 74 38 78 50C72 64 60 76 46 78C30 80 14 72 5 52Z', col) + line('M42 25Q34 50 42 76M58 29Q50 50 58 72', stripe, 7) + c(23, 44, 7, '#fff', 'stroke-width="3"') + c(22, 45, 3, K, NS) + line('M8 57Q16 62 22 58', K, 4);
  }
  B('fish', { name: 'Fish Tank', category: 'Nature', upright: true, tiles: [fish('#ff9a1f', '#ff5a10'), fish('#4ac4ff', '#1464d8'), fish('#ffe23a', '#3ab43a')] });

  function maple(col, dark) {
    var d = 'M50 78L30 82L34 72L8 62L16 55L10 38L24 40L28 32L40 46L36 20L44 24L50 6L56 24L64 20L60 46L72 32L76 40L90 38L84 55L92 62L66 72L70 82Z';
    return line('M50 76Q50 88 56 97', K, 9) + line('M50 76Q50 88 56 96', dark, 4) + p(d, col) + line('M50 76V28M50 70L24 58M50 70L76 58M50 58L36 46M50 58L64 46', dark, 3.5);
  }
  B('fall-leaves', { name: 'Fall Leaves', category: 'Nature', upright: true, tiles: [g('rotate(-12 50 50)', maple('#f0541a', '#9a2408')), g('rotate(14 50 50)', maple('#ffc21a', '#c07a00')), g('rotate(-6 50 50)', maple('#c8241a', '#6e0a0a'))] });

  B('storm', { name: 'Storm Clouds', category: 'Nature', upright: true, tiles: [
    p('M52 50L34 74H48L38 97L70 66H55L66 50Z', '#ffe23a', 'stroke-width="4"') + p('M24 58C8 58 4 42 14 35C12 22 26 14 36 20C44 4 70 6 74 22C88 18 98 32 92 44C92 54 84 58 76 58Z', '#a8b8d0') + line('M24 34Q30 26 38 30M56 20Q64 18 66 26', '#fff', 5),
    p('M50 8C62 32 76 46 76 64C76 82 64 92 50 92S24 82 24 64C24 46 38 32 50 8Z', '#3aa4ff') + line('M37 60C36 72 42 78 48 80', '#fff', 6)] });

  /* =====================================================================================
   * Fun
   * ===================================================================================== */
  var RB = ['#ff2a2a', '#ff9410', '#ffe21f', '#2fc83a', '#2a7cff', '#a040f0'];
  B('rainbow-stars', { name: 'Rainbow Stars', category: 'Fun', upright: true, tiles: RB.map(function (col) { return p(star(50, 53, 47, 21, 5), col) + line('M50 21L43 38L29 40', '#fff', 5, 'opacity="0.8"'); }) });
  B('shooting-stars', { name: 'Shooting Stars', category: 'Fun', len: 2, tiles: [
    flat('M8 38L140 30V44Z', '#ff3a6a') + flat('M24 52L140 44V58Z', '#ffd21f') + flat('M4 66L140 58V74Z', '#2a9cff') + p(star(150, 52, 46, 20, 5, 12), '#ffe23a') + line('M148 20L143 36', '#fff', 5)],
    corner: p(star(50, 50, 42, 24, 8), '#ff8a10') + p(star(50, 50, 22, 12, 8), '#ffe23a', NS) });

  function balloon(col, dark) {
    return line('M50 78C42 84 58 90 50 98', K, 4) + p('M50 72L42 81H58Z', col, 'stroke-width="4"') + p('M50 4C70 4 80 20 80 36C80 56 64 74 50 74S20 56 20 36C20 20 30 4 50 4Z', col) + flat('M68 14C78 34 70 58 52 71C64 68 77 52 77 36C77 26 74 18 68 14Z', dark) + e(35, 26, 6, 11, '#fff', NS + ' opacity="0.9" transform="rotate(25 35 26)"');
  }
  B('balloons', { name: 'Party Balloons', category: 'Fun', upright: true, tiles: [balloon('#ff2a3a', '#b80a20'), balloon('#ffd21f', '#e09a00'), balloon('#2a8cff', '#1050c0'), balloon('#3ac83a', '#18881e'), balloon('#c050f0', '#7a1cb0')] });

  function confetti(seed, w, n) {
    var R = rng(seed), out = '', cols = RB.concat(['#ff6ac0', '#1fd0d0']);
    for (var i = 0; i < n; i++) {
      // a loose grid keeps the pieces apart
      var col = cols[Math.floor(R() * cols.length)], gx = i % (n / 3), gy = Math.floor(i / (n / 3)), cw = w / (n / 3);
      var x = f((gx + 0.3 + 0.4 * R()) * cw), y = f(8 + (gy + 0.25 + 0.5 * R()) * 28), a = Math.floor(R() * 180), t = Math.floor(R() * 4);
      out += t === 0 ? c(x, y, 6.5, col, NS) : t === 1 ? line('M-11 0q5.500 -10 11 0t11 0', col, 4.5, 'transform="translate(' + x + ' ' + y + ') rotate(' + a + ') scale(0.9)"') : t === 2 ? r(-9, -4.5, 18, 9, col, NS + ' transform="translate(' + x + ' ' + y + ') rotate(' + a + ')"') : p('M0 -9L8.500 6.500H-8.500Z', col, NS + ' transform="translate(' + x + ' ' + y + ') rotate(' + a + ')"');
    }
    return out;
  }
  B('confetti', { name: 'Confetti', category: 'Fun', cont: true, len: 1.5, tiles: [confetti(11, 150, 15), confetti(77, 150, 15), confetti(402, 150, 15)], corner: confetti(900, 100, 9) });

  B('streamers', { name: 'Squiggle Streamers', category: 'Fun', cont: true, len: 1.2, tiles: [
    line('M0 28C30 28 30 72 60 72S90 28 120 28', '#ff3a9a', 13) + line('M0 72C30 72 30 28 60 28S90 72 120 72', '#1fc8d0', 13) + line('M0 28C15 28 22 39 30 50', '#ff3a9a', 13) + c(60, 50, 7, '#ffd21f', NS) + c(0, 50, 7, '#ffd21f', NS) + c(120, 50, 7, '#ffd21f', NS)],
    corner: line('M100 72H84Q72 72 72 84V100', '#1fc8d0', 13) + line('M100 28H60Q28 28 28 60V100', '#ff3a9a', 13) + p(star(52, 52, 20, 9, 5, -45), '#ffd21f', NS) });

  B('flames', { name: 'Hot Rod Flames', category: 'Fun', cont: true, len: 1, bands: [[88, 100, '#ffe23a']], tiles: [
    flat('M-1 99V52C8 56 12 48 10 30C22 38 26 50 28 58C36 46 34 22 26 4C52 18 58 42 56 60C64 54 66 40 62 24C78 34 84 46 84 58C90 60 96 56 101 52V99Z', '#e01f10') +
    flat('M-1 99V70C10 72 16 64 16 52C24 60 26 68 30 74C40 62 42 44 38 26C52 42 54 60 54 74C64 70 70 60 69 46C78 56 80 66 82 74C90 76 96 72 101 70V99Z', '#ff8a10') +
    flat('M-4 100.5V86H-1C12 86 18 80 20 72C26 82 32 86 36 86C44 76 46 64 44 52C54 66 54 78 56 86C64 84 70 76 71 66C78 78 84 86 101 86H104V100.5Z', '#ffe23a')],
    corner: flat('M101 101V52C92 56 86 44 88 28C76 34 70 40 68 50C62 34 40 24 6 6C24 40 34 62 50 68C40 70 34 76 28 88C44 86 56 92 52 101Z', '#e01f10') + flat('M101 101V70C90 72 82 62 82 50C76 56 72 62 70 68C58 48 44 38 24 24C38 44 48 58 68 70C62 72 56 76 50 82C62 82 72 90 70 101Z', '#ff8a10') + flat('M101 101V86C88 84 82 76 80 70C70 66 58 56 46 46C56 58 66 70 70 80C76 82 84 88 86 101Z', '#ffe23a') });

  B('checkered-flag', { name: 'Checkered Flag', category: 'Fun', draw: function (w, h, s) {
    // one grid for the whole frame, thus the checks always meet at the corners
    var rows = 4, u = s / rows, nx = Math.max(2 * rows, Math.round(w / u)), ny = Math.max(2 * rows, Math.round(h / u));
    if (nx % 2 === 0) nx = Math.max(2 * rows + 1, nx - 1);
    if (ny % 2 === 0) ny = Math.max(2 * rows + 1, ny - 1);
    var cx = w / nx, cy = h / ny, d = '';
    for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
      if (i >= rows && i < nx - rows && j >= rows && j < ny - rows) { i = nx - rows - 1; continue; }
      if ((i + j) % 2 === 0) d += 'M' + f(i * cx) + ' ' + f(j * cy) + 'h' + f(cx) + 'v' + f(cy) + 'h' + f(-cx) + 'z';
    }
    var x = rows * cx, y = rows * cy, sw = Math.max(0.5, s * 0.05), o = sw / 2;
    return p('M0 0H' + w + 'V' + h + 'H0ZM' + f(x) + ' ' + f(y) + 'V' + f(h - y) + 'H' + f(w - x) + 'V' + f(y) + 'Z', '#ffffff') + p(d, '#000000') +
      p('M' + o + ' ' + o + 'H' + (w - o) + 'V' + (h - o) + 'H' + o + 'ZM' + f(x) + ' ' + f(y) + 'V' + f(h - y) + 'H' + f(w - x) + 'V' + f(y) + 'Z', 'none', 'stroke="#000" stroke-width="' + f(sw) + '"');
  } });

  B('film-strip', { name: 'Movie Night Film', category: 'Fun', cont: true, len: 1.2, bands: [[0, 100, '#1c1c20']],
    tiles: [r(7, 28, 106, 44, '#8fd4ff', NS + ' rx="4"') + flat('M7 68V60Q30 44 52 58T113 54V68A4 4 0 0 1 109 72H11A4 4 0 0 1 7 68Z', '#4ab03a') + c(90, 40, 7, '#ffe23a', NS) + repeat(4, function (i) { return r(7 + i * 30, 7, 15, 13, '#fff', NS + ' rx="3"') + r(7 + i * 30, 80, 15, 13, '#fff', NS + ' rx="3"'); }),
      r(7, 28, 106, 44, '#ffc48a', NS + ' rx="4"') + c(60, 50, 17, '#ff5a3a', NS) + flat('M7 60H113V68A4 4 0 0 1 109 72H11A4 4 0 0 1 7 68Z', '#7a3a8c') + repeat(4, function (i) { return r(7 + i * 30, 7, 15, 13, '#fff', NS + ' rx="3"') + r(7 + i * 30, 80, 15, 13, '#fff', NS + ' rx="3"'); })],
    corner: r(0, 0, 100, 100, '#1c1c20', NS) + p(star(50, 53, 37, 16, 5), '#ffd21f', NS), cornerUpright: true });

  // ADMIT ONE, drawn with lines so that no font is necessary
  var ADMIT = 'M0 20L7 0L14 20M3 13H11M20 0V20H25C35 20 35 0 25 0ZM40 20V0L48 12L56 0V20M63 0V20M69 0H83M76 0V20';
  var ONE = 'M9 0C-3 0 -3 20 9 20S21 0 9 0ZM26 20V0L40 20V0M60 0H47V20H60M47 10H57';
  function ticket(col, dark) {
    return p('M6 12H214V34A12 12 0 0 0 214 66V88H6V66A12 12 0 0 0 6 34Z', col) + p('M34 22H186V78H34Z', 'none', 'stroke="' + dark + '" stroke-width="3.500"') + g('translate(68 27)', p(ADMIT, 'none', 'stroke="' + dark + '" stroke-width="5"')) + g('translate(80 54)', p(ONE, 'none', 'stroke="' + dark + '" stroke-width="5"')) + p(star(50, 51, 10, 4, 5), dark, NS) + p(star(170, 51, 10, 4, 5), dark, NS);
  }
  B('tickets', { name: 'Carnival Tickets', category: 'Fun', len: 2.2, tiles: [ticket('#ffb01f', '#a02a00'), ticket('#ff7a8a', '#8a0a28')], corner: c(50, 50, 42, '#ffe23a') + p(star(50, 53, 32, 13, 5), '#e01f2a', 'stroke-width="4"'), cornerUpright: true });

  B('rainbow-stripes', { name: 'Rainbow Stripes', category: 'Fun', draw: function (w, h, s) {
    return RB.map(function (col, i) { return frame(s * i / 6, i === 5 ? s : s * (i + 1.15) / 6, w, h, col); }).join('');
  } });
  B('hazard', { name: 'Caution Tape', category: 'Fun', cont: true, len: 1, bands: [[0, 100, K], [7, 93, '#ffd400']],
    tiles: [flat('M0 93L25 93L50 7H25ZM50 93H75L100 7H75Z', K)], corner: r(4, 4, 92, 92, '#ffd400', 'stroke-width="8"') + line('M50 26V54', K, 13) + c(50, 74, 7.5, K, NS), cornerUpright: true });

  function smiley(col, dark) { return c(50, 50, 44, col) + flat('M78 20C90 44 80 76 48 88A40 40 0 0 0 78 20Z', dark) + e(36, 40, 5.5, 9, K, NS) + e(62, 40, 5.5, 9, K, NS) + line('M26 58Q49 84 73 58', K, 6) + e(27, 27, 8, 4.5, '#fff', NS + ' transform="rotate(-40 27 27)"'); }
  // One face in each border sticks its tongue out.
  B('smileys', { name: 'Have a Nice Day', category: 'Fun', upright: true, tiles: [smiley('#ffe21f', '#f0b400')], rare: smiley('#ffe21f', '#f0b400') + p('M46 71C46 84 64 84 62 67Q54 72 46 71Z', '#ff6a8a', 'stroke-width="4"') });

  B('sports-balls', { name: 'Gym Class', category: 'Fun', upright: true, tiles: [
    c(50, 50, 44, '#ff8a2a') + line('M50 6V94M6 50H94M20 18Q46 50 20 82M80 18Q54 50 80 82', K, 4.5),
    c(50, 50, 44, '#fff') + flat(star(50, 50, 19, 15.4, 5), K) + line('M50 32V20M67 44L79 40M61 65L68 75M39 65L32 75M33 44L21 40', K, 4.5) + flat('M36 8.500L50 20L64 8.500A44 44 0 0 0 36 8.500ZM92 38L79 40L80 24A44 44 0 0 1 92 38ZM82 80L68 75L65 91A44 44 0 0 0 82 80ZM18 80L32 75L35 91A44 44 0 0 1 18 80ZM8 38L21 40L20 24A44 44 0 0 0 8 38Z', K) + c(50, 50, 44, 'none'),
    c(50, 50, 44, '#fffaf0') + line('M22 18Q44 50 22 82M78 18Q56 50 78 82', '#e01f2a', 4) + line('M24 30L35 27M29 43L39 42M29 57L39 58M24 70L35 73M76 30L65 27M71 43L61 42M71 57L61 58M76 70L65 73', '#e01f2a', 3.5),
    c(50, 50, 44, '#d4f02a') + line('M16 24Q48 44 28 86M84 76Q52 56 72 14', '#fff', 6)] });

  function cupcake(top, dark, wrap) {
    return p('M20 56H80L72 94H28Z', wrap) + line('M34 60L38 91M50 60V91M66 60L62 91', K, 3.5, 'opacity="0.55"') + p('M18 60C4 58 6 42 18 42C16 28 28 24 32 28C36 12 62 10 66 28C76 24 86 32 82 42C94 44 94 58 82 60Z', top) + line('M26 48Q48 56 74 46M38 33Q50 38 62 32', dark, 5) + c(50, 13, 9, '#f01f2a', 'stroke-width="4"') + [[28, 38, '#ffe23a'], [56, 44, '#2a8cff'], [72, 38, '#3ac83a'], [40, 45, '#fff']].map(function (q) { return c(q[0], q[1], 3, q[2], NS); }).join('');
  }
  B('cupcakes', { name: 'Bake Sale', category: 'Fun', upright: true, tiles: [cupcake('#ff9ad0', '#f05aa8', '#8ad4ff'), cupcake('#8a5230', '#5a2e14', '#ffd21f'), cupcake('#fffbe8', '#e8d4a0', '#ff7a8a')] });

  B('piano-keys', { name: 'Piano Keys', category: 'Fun', cont: true, len: 1.75, bands: [[0, 100, K], [5, 95, '#fff']],
    tiles: [line('M0 2V98M25 2V98M50 2V98M75 2V98M100 2V98M125 2V98M150 2V98', K, 3.5, 'stroke-linecap="butt"') + flat('M17 2H33V60H17ZM42 2H58V60H42ZM92 2H108V60H92ZM117 2H133V60H117ZM142 2H158V60H142Z', K)],
    corner: r(0, 0, 100, 100, '#c8141f', 'stroke="none"') + r(3, 3, 94, 94, 'none', 'stroke-width="6"') + g('translate(17 14) scale(0.72)', note2.replace(/#1a1a1a/g, '#ffffff')), cornerUpright: true });

  B('pennants', { name: 'Pep Rally Pennants', category: 'Fun', cont: true, len: 0.8, tiles: ['#ff2a3a', '#ffd21f', '#2a7cff', '#2fc03a', '#ff8a10'].map(function (col) {
    return p('M8 18H72L40 90Z', col) + line('M20 30H60', '#fff', 5, 'opacity="0.7"') + line('M0 16H80', K, 8, 'stroke-linecap="butt"');
  }), corner: line('M100 16H16V100', K, 8, 'stroke-linecap="butt"') + p(star(46, 47, 36, 16, 5, -45), '#ffe23a') });

  function mint(col) {
    return c(50, 50, 43, '#fff') + repeat(6, function (i) { return flat('M50 50C46 34 56 20 50 9.500A40.500 40.500 0 0 1 75 18C72 30 60 36 50 50Z', col).replace('/>', 'transform="rotate(' + i * 60 + ' 50 50)"/>'); }) + c(50, 50, 43, 'none') + line('M22 34Q28 24 38 19', '#fff', 5, 'opacity="0.8"');
  }
  B('candy-stripe', { name: 'Peppermint Stick', category: 'Fun', cont: true, len: 1, bands: [[14, 86, K], [20, 80, '#fff']],
    tiles: [flat('M0 80L16 80L46 20H30ZM50 80H66L96 20H80Z', '#e8202a') + flat('M26 80H32L62 20H56ZM76 80H82L112 20H106Z', '#e8202a')], corner: mint('#e8202a'), cornerUpright: true });
  B('peppermints', { name: 'Peppermints', category: 'Fun', upright: true, tiles: [mint('#e8202a'), mint('#1fa83a')] });

  var BOLT = 'M58 3L18 56H42L30 97L82 38H56L74 3Z';
  B('lightning', { name: 'Lightning Bolts', category: 'Fun', upright: true, tiles: [p(BOLT, '#ffe21f') + line('M60 10L32 48', '#fff', 5), p(BOLT, '#3ad0ff') + line('M60 10L32 48', '#fff', 5)] });

  B('dog-bones', { name: 'Dog Bones', category: 'Fun', len: 1.7, tiles: [
    p('M38 36H132C126 18 144 8 153 18C164 16 170 32 160 42C158 48 158 52 160 58C170 68 164 84 153 82C144 92 126 82 132 64H38C44 82 26 92 17 82C6 84 0 68 10 58C12 52 12 48 10 42C0 32 6 16 17 18C26 8 44 18 38 36Z', '#fff4d8') + line('M44 57H128', '#e0c890', 5)],
    corner: g('translate(6 4) scale(0.88)', paw('#6a3a14')), cornerUpright: true });

  function floppy(col, dark) {
    return p('M8 8H82L92 18V92H8Z', col) + r(26, 8, 46, 28, '#d4dae0', 'stroke-width="4"') + r(54, 13, 11, 18, dark, NS) + r(20, 48, 60, 44, '#fff', 'stroke-width="4"') + line('M28 60H72M28 71H72M28 82H56', '#8a94a0', 3.5);
  }
  B('floppy-disks', { name: 'Save Early, Save Often', category: 'Fun', upright: true, tiles: [floppy('#2a5ad0', '#14307a'), floppy('#e8303a', '#8a0f18'), floppy('#3a3a44', '#101014'), floppy('#1fa87a', '#0a5a40')] });

  function neon(x, y, a, col, d) { return line(d, col, 7, 'transform="translate(' + x + ' ' + y + ') rotate(' + a + ')"'); }
  B('roller-rink', { name: 'Roller Rink Carpet', category: 'Fun', cont: true, len: 2, bands: [[0, 100, '#160a3c']],
    tiles: [neon(28, 30, -20, '#ff3ab0', 'M-18 0q9 -16 18 0t18 0') + neon(78, 68, 15, '#2af0e0', 'M0 -16L16 12H-16Z') + neon(124, 28, 30, '#ffe83a', 'M-18 8L-6 -8L6 8L18 -8') + neon(166, 66, 0, '#5aff4a', 'M14 0A14 14 0 1 1 0 -14') +
      c(66, 22, 6, '#ff9a1f', NS) + c(24, 76, 6, '#5aff4a', NS) + c(122, 78, 6, '#ff3ab0', NS) + c(176, 22, 6, '#2af0e0', NS)],
    corner: r(0, 0, 100, 100, '#160a3c', NS) + p(star(50, 53, 36, 15, 5), 'none', 'stroke="#ff3ab0" stroke-width="8"') + c(50, 53, 6, '#ffe83a', NS), cornerUpright: true });

  // Tidy order: the categories in the order of the dialog.
  var ORDER = ['Simple', 'School', 'Holidays', 'Nature', 'Fun'];
  PJ.borders.list.sort(function (a, b) { return ORDER.indexOf(a.category) - ORDER.indexOf(b.category); });
})();
