/*
 * PaperJam Publisher 2005 : the 16 x 16 toolbar icon set (original drawings, inline SVG).
 *
 *   PJ.icons.svg(name)   -> SVG markup string (a neutral blank page for an unknown name)
 *   PJ.icons.has(name)
 *   PJ.icons.names()     -> list of the drawn icons, without aliases
 *   PJ.icons.big[name]   -> 32 x 32 message box icons: info, warning, error, question
 *
 * The icons 'fill', 'line-color', and 'font-color' have a color bar that reads the CSS variable --pj-bar.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});

  var INK = '#26426e', NAVY = '#1c3c8c', GRAY = '#6f7f96', DARK = '#303030';

  /* ---------- drawing helpers ---------- */
  function r(x, y, w, h, fill) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '" shape-rendering="crispEdges"/>'; }
  // outlined box: 1 px border inside the given pixel rectangle
  function box(x, y, w, h, fill, line) { return r(x, y, w, h, line || INK) + r(x + 1, y + 1, w - 2, h - 2, fill); }
  function p(d, fill, stroke, sw, extra) {
    return '<path d="' + d + '" fill="' + (fill || 'none') + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || 1) + '"' : '') + (extra ? ' ' + extra : '') + '/>';
  }
  function c(cx, cy, rad, fill, stroke, sw) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + rad + '" fill="' + (fill || 'none') + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || 1) + '"' : '') + '/>'; }
  // pixel art: rows of characters, `pal` maps a character to a color
  function px(x, y, rows, pal) {
    var out = '';
    rows.forEach(function (row, j) {
      for (var i = 0; i < row.length;) {
        var ch = row[i], n = 1;
        while (i + n < row.length && row[i + n] === ch) n++;
        if (pal[ch]) out += r(x + i, y + j, n, 1, pal[ch]);
        i += n;
      }
    });
    return out;
  }
  function lines(list, color) { return list.map(function (l) { return r(l[0], l[1], l[2], 1, color || DARK); }).join(''); }
  // sheet of paper with a folded corner
  function page(x, y, w, h, fill) {
    var f = 3;
    return p('M' + (x + 0.5) + ' ' + (y + 0.5) + 'h' + (w - 1 - f) + 'l' + f + ' ' + f + 'v' + (h - 1 - f) + 'h' + -(w - 1) + 'z', fill || '#ffffff', INK) +
      p('M' + (x + w - 0.5 - f) + ' ' + (y + 0.5) + 'v' + f + 'h' + f, '#c9d9f2', INK);
  }
  function lens(inner) {
    return p('M9.6 9.6L14 14', null, '#7a4a12', 3, 'stroke-linecap="round"') + p('M10 10L13.8 13.8', null, '#e0a040', 1.4, 'stroke-linecap="round"') +
      c(6.5, 6.5, 5, '#dcefff', INK, 1.3) + inner;
  }
  function bar() { return r(0, 12, 16, 4, '#5b6f94') + r(1, 13, 14, 2, 'var(--pj-bar, #ff0000)'); }
  var A_BIG = ['...##...', '...##...', '..#.##..', '..#.##..', '.#...##.', '.######.', '.#...##.', '###.####'];
  var A_SMALL = ['..#..', '..#..', '.#.#.', '.###.', '#...#', '#...#'];
  function floppy(face) {
    return p('M1.5 1.5h11l2 2v11h-13z', '#3d6fd6', '#14306e') + r(4, 2, 7, 4, '#d5dce8') + r(8, 2, 2, 3, '#3a4a68') + r(3, 8, 10, 6, '#ffffff') + face;
  }
  function goArrow() { return p('M7.5 9.5h3v-2.5l5 4-5 4v-2.5h-3z', '#3fbf3f', '#14661a'); }
  function sheets(back, front) { return back + front; }
  var YEL = '#ffd75e', BLU = '#7fb0f5';

  var I = {
    /* ----- file ----- */
    'new': page(3, 1, 10, 14),
    'open': p('M1.5 13.5v-10h4l1.5 1.5h5.5v2', '#ffe9a0', '#8a6414') + p('M1.5 13.5l2.5-6.5h11l-2.5 6.5z', '#ffcf52', '#8a6414'),
    'save': floppy(lines([[4, 10, 8], [4, 12, 8]], '#8fa3c4')),
    'print': box(4, 1, 8, 6, '#ffffff', GRAY) + lines([[6, 3, 4], [6, 5, 4]], '#9fb4d6') + p('M1.5 6.5h13v5h-13z', '#c7d2e4', INK) + r(2, 7, 12, 1, '#eef3fb') + r(11, 8, 2, 1, '#39c539') +
      box(3, 10, 10, 5, '#ffffff', INK) + lines([[5, 12, 6]], '#7f9dd0'),
    'export-png': box(1, 1, 12, 10, '#9fd4ff') + c(4.5, 4, 1.4, '#fff06a', '#d79b00', 0.6) + p('M2 10l3-3.5 2 2 2.5-3.5 2.5 3v2z', '#4aa84a') + goArrow(),
    'export-pdf': page(1, 1, 10, 14) + r(2, 6, 8, 3, '#d8261c') + lines([[3, 4, 4], [3, 11, 4]], '#9fb4d6') + goArrow(),
    'exit': box(2, 1, 8, 14, '#a9713a', '#5a3812') + r(3, 2, 6, 12, '#c98f52') + r(7, 8, 1, 2, '#ffe27a') + p('M8.5 7.5h3v-2.5l4 3.5-4 3.5v-2.5h-3z', '#ff7a5c', '#94210c'),
    'page-setup': page(1, 1, 10, 13) + lines([[3, 5, 5], [3, 7, 6]], '#9fb4d6') + p('M5.5 14.5h10v-9z', '#ffd75e', '#8a6414') + p('M10.5 12h2.5v-2.4z', '#fff', '#8a6414', 0.8),
    'page-background': '<g>' + page(1, 1, 11, 14, '#b7d6ff') + r(2, 9, 9, 5, '#7dc97d') + r(2, 7, 9, 2, '#cfe6b0') + c(5, 5, 1.5, '#ffe25a') + p('M9.5 13.5l4.5-6 1.5 1.2-4.6 5.9-1.9.8z', '#ff9c3a', '#7a3d06', 0.9) + '</g>',

    /* ----- edit ----- */
    'cut': p('M5 1.5L9.4 10M11 1.5L6.6 10', null, '#5a6a80', 1.6) + p('M5 1.5l2.2 4.3M11 1.5L8.8 5.800', null, '#aebdd2', 0.6) + c(4.8, 12, 2.1, null, '#1f4fc0', 1.5) + c(11.200, 12, 2.1, null, '#1f4fc0', 1.5),
    'copy': page(1, 1, 8, 10) + lines([[3, 5, 4], [3, 7, 4]], '#7f9dd0') + page(6, 5, 9, 11) + lines([[8, 9, 5], [8, 11, 5], [8, 13, 5]], '#7f9dd0'),
    'paste': p('M1.500 2.500h10v12h-10z', '#d9a05a', '#6e4310') + r(4, 1, 5, 3, '#c5cedd') + p('M4.500 3.500v-2h1.500v-1h1v1h1.500v2z', '#dfe6f2', '#5b6675') + page(6, 6, 9, 10) + lines([[8, 10, 5], [8, 12, 5]], '#7f9dd0'),
    'duplicate': box(1, 1, 9, 9, BLU) + box(5, 5, 10, 10, '#cfe2ff') + r(9, 7, 2, 6, NAVY) + r(7, 9, 6, 2, NAVY),
    'undo': p('M5.500 6.500C9 3.500 13.500 5 13.500 9c0 2.600-2 4.300-4.500 4.500', null, '#1b48b4', 2.2) + p('M1.500 7.500l5.500-5v7.500z', '#4f86f0', '#1b3f9c', 0.9),
    'redo': p('M10.500 6.500C7 3.500 2.500 5 2.500 9c0 2.600 2 4.300 4.500 4.500', null, '#1b48b4', 2.2) + p('M14.500 7.500l-5.500-5v7.500z', '#4f86f0', '#1b3f9c', 0.9),
    'delete': p('M3 3l10 10M13 3L3 13', null, '#7d1208', 3.400, 'stroke-linecap="round"') + p('M3 3l10 10M13 3L3 13', null, '#e8382a', 2, 'stroke-linecap="round"'),
    'select-all': p('M2.500 2.500h11v11h-11z', '#e4eeff', NAVY, 1, 'stroke-dasharray="2 1" shape-rendering="crispEdges"') + [[1, 1], [12, 1], [1, 12], [12, 12]].map(function (q) { return box(q[0], q[1], 3, 3, '#ffffff', INK); }).join('') + box(5, 5, 6, 6, BLU),
    'edit-text': box(1, 3, 11, 10, '#ffffff') + px(3, 5, A_SMALL, { '#': DARK }) + r(9, 5, 1, 6, '#d8261c') + p('M8.500 14l1-2.800 4.400-5.200 1.700 1.400-4.400 5.300z', '#ffd24a', '#7a5206', 0.9),

    /* ----- view ----- */
    'zoom': lens(p('M4 6a2.700 2.700 0 0 1 2.500-2.200', null, '#ffffff', 1.300)),
    'zoom-in': lens(r(4, 6, 5, 1, '#c02014') + r(6, 4, 1, 5, '#c02014')),
    'zoom-out': lens(r(4, 6, 5, 1, '#c02014')),
    'zoom-page': page(1, 1, 9, 12) + '<g transform="translate(5.500 5.500) scale(.66)">' + lens('') + '</g>',
    'zoom-width': page(3, 1, 10, 14) + p('M1 9.500l3-2.500v5zM15 9.500l-3-2.500v5z', '#d8261c') + r(4, 9, 8, 1, '#d8261c'),
    'task-pane': box(1, 2, 14, 12, '#ffffff') + r(2, 3, 12, 2, '#3f78e0') + r(2, 5, 4, 8, '#bcd2f8') + r(6, 5, 1, 8, INK) + lines([[3, 7, 2], [3, 9, 2], [3, 11, 2]], '#1f4fc0'),
    'rulers': box(1, 1, 14, 5, '#ffe9a0', '#8a6414') + box(1, 1, 5, 14, '#ffe9a0', '#8a6414') + r(2, 2, 3, 3, '#ffd75e') + [7, 9, 11, 13].map(function (v) { return r(v, 3, 1, 2, '#8a6414') + r(3, v, 2, 1, '#8a6414'); }).join(''),
    'boundaries': p('M2.500 2.500h11v11h-11z', '#ffffff', '#3f78e0', 1, 'stroke-dasharray="1 1" shape-rendering="crispEdges"') + p('M4.500 4.500h7v7h-7z', '#eef4ff', '#e06a9a', 1, 'stroke-dasharray="2 1" shape-rendering="crispEdges"'),

    /* ----- text ----- */
    'bold': px(4, 3, ['######..', '.##..##.', '.##..##.', '.##..##.', '.#####..', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '######..'], { '#': '#111111' }),
    'italic': px(4, 3, ['...#####', '.....##.', '.....#..', '....##..', '....#...', '...##...', '...#....', '..##....', '..#.....', '#####...'], { '#': '#111111' }),
    'underline': px(4, 2, ['###..###', '.#....#.', '.#....#.', '.#....#.', '.#....#.', '.#....#.', '.#....#.', '.##..##.', '..####..', '........', '########'], { '#': '#111111' }),
    'align-left': lines([[2, 3, 12], [2, 5, 8], [2, 7, 12], [2, 9, 7], [2, 11, 12], [2, 13, 5]]),
    'align-center': lines([[2, 3, 12], [4, 5, 8], [2, 7, 12], [4, 9, 8], [2, 11, 12], [5, 13, 6]]),
    'align-right': lines([[2, 3, 12], [6, 5, 8], [2, 7, 12], [7, 9, 7], [2, 11, 12], [9, 13, 5]]),
    'align-justify': lines([[2, 3, 12], [2, 5, 12], [2, 7, 12], [2, 9, 12], [2, 11, 12], [2, 13, 12]]),
    'grow': px(1, 5, A_BIG, { '#': '#111111' }) + p('M9.500 5h6L12.500 1.500z', '#1f4fc0'),
    'shrink': px(2, 7, A_SMALL, { '#': '#111111' }) + p('M9.500 2h6L12.500 5.500z', '#1f4fc0'),
    'font': px(1, 6, A_BIG, { '#': '#1f4fc0' }) + px(9, 3, A_BIG.map(function (s) { return s.slice(0, 7); }), { '#': '#c8241a' }),
    'font-color': px(4, 2, A_BIG, { '#': '#111111' }) + bar(),
    'spelling': px(1, 1, ['.#..##...##', '#.#.#.#.#..', '###.##..#..', '#.#.#.#.#..', '#.#.##...##'], { '#': '#111111' }) + p('M4 10.500l3 3L13.500 7', null, '#0f4d12', 3) + p('M4 10.500l3 3L13.500 7', null, '#36b53a', 1.700),

    /* ----- fill, line, shadow ----- */
    'fill': p('M3 6.500L8 1.500l5 4.500-5 5z', '#f2f6fc', INK) + p('M4.500 6.500h7.700L8 10.200z', '#6aa0f0') + p('M6.500 4.500V1.500a1.400 1.400 0 0 1 2.800 0V5', null, '#5a6a80', 1) + p('M13 6c1.700 1.500 2 3 1.800 5-1.600-.5-2-2.500-1.800-5z', '#3f78e0') + bar(),
    'line-color': p('M4 10l1.200-3.500L11.500.800l2.200 2.200-6 6z', '#ffd24a', '#7a5206', 0.9) + p('M4 10l1.200-3.500 2.300 2.300z', '#f7dfb8', '#7a5206', 0.700) + p('M10.200 2l2.300 2.300', null, '#d85a78', 1.600) + p('M4 10l.6-1.500.9.900z', '#222222') + bar(),
    'fill-effects': box(1, 1, 14, 14, '#ffffff') + ['#1f4fc0', '#3f6fd8', '#6f8fe6', '#a08fe0', '#d888c8', '#f08fa0', '#f8a878', '#fcc85c', '#ffe25a', '#fff2a0', '#fffbe0', '#ffffff'].map(function (k, i) { return r(2, 2 + i, 12, 1, k); }).join(''),
    'line-style': r(2, 3, 12, 1, DARK) + r(2, 6, 12, 2, DARK) + r(2, 10, 12, 4, DARK),
    'dash-style': [2, 5, 8, 11].map(function (v) { return r(v, 4, 2, 1, DARK); }).join('') + r(2, 8, 4, 1, DARK) + r(8, 8, 4, 1, DARK) + r(2, 12, 5, 1, DARK) + r(8, 12, 1, 1, DARK) + r(10, 12, 4, 1, DARK),
    'arrow-style': r(2, 4, 9, 1, DARK) + p('M10 1.500l5 3-5 3z', DARK) + r(5, 11, 6, 1, DARK) + p('M10 8.500l5 3-5 3zM6 8.500l-5 3 5 3z', DARK),
    'shadow': r(5, 5, 10, 10, '#8c97a8') + box(2, 2, 10, 10, '#ffe27a'),

    /* ----- insert ----- */
    'select': p('M4.500 1.500v11.200l2.700-2.500 1.900 4.300 2-.9-1.900-4.200h3.600z', '#ffffff', '#111111', 1.100),
    'text-box': box(1, 2, 14, 12, '#ffffff') + px(3, 4, A_SMALL, { '#': '#111111' }) + lines([[9, 5, 4], [9, 7, 4], [9, 9, 4], [3, 11, 10]], '#7f9dd0'),
    // headline letters on a wave, with a side in a darker color
    'wordjam': p('M2 13.500L5 3l3 8.500M3 10h3.800', null, '#7a1c5c', 3) + p('M8.500 4.500c1-2 5-2 5 .5 0 2.200-3.500 1.800-3.500 1.800 4 0 5 1.200 4.300 3.200-.8 2.300-4.300 2.500-5.500 1.200z', '#1a3a94', '#1a3a94', 1.600) +
      p('M1.500 12.500L4.500 2.500l3 8.500M2.500 9.200h3.800', null, '#ff5a3a', 1.900) + p('M8 4c1-2 5-2 5 .3 0 2-3.500 1.900-3.500 1.900 4 0 5 1.200 4.300 3-.8 2-4.300 2.400-5.500 1.300z', '#ffcf3a', '#ff9a1a', 0.900) + c(10.500, 4.300, 0.700, '#1a3a94') + c(11, 8.600, 0.800, '#1a3a94'),
    'word-shape': p('M1.500 5.500Q8-1.500 14.500 5.500V13.500Q8 7 1.500 13.500z', '#ffe27a', '#a86a08') + p('M4 10.800V5.300M7 9.300v-6M4 7.600L7 6.200M9.500 9.400v-6M9.500 3.500c4-.5 3.500 3.500 0 3', null, '#1f4fc0', 1.300),
    'gallery': [[1, 1, '#ff7a5c'], [9, 1, '#ffd24a'], [1, 9, '#5fbf5f'], [9, 9, '#5f8ff0']].map(function (q) { return box(q[0], q[1], 6, 6, q[2]); }).join(''),
    'picture': box(1, 2, 14, 12, '#a8d8ff') + c(11.500, 5.500, 1.700, '#ffe84a', '#e0a000', 0.600) + p('M2 13V10l3.500-4 3 3.500 2-2 3.500 3.500v2z', '#3f9a3f') + p('M2 13v-1.500c4-2 8-1.500 12 0V13z', '#7fd06a'),
    'clip-art': page(1, 2, 12, 13) + c(7, 9, 4, '#ffdd3c', '#a87400') + r(5, 7, 1, 2, '#111111') + r(8, 7, 1, 2, '#111111') + p('M4.800 10.200q2.200 2.200 4.400 0', null, '#111111', 1) + p('M15 3.500v4.700a1.700 1.700 0 0 1-3.400 0V2.500a1.200 1.200 0 0 1 2.300 0V7.500', null, '#5a6f96', 1),
    'line': p('M2.500 13.500l11-11', null, '#111111', 1.300),
    'arrow': p('M2.500 13.500L11 5', null, '#111111', 1.300) + p('M14.500 1.500l-2 6.500-4.500-4.500z', '#111111'),
    'oval': '<ellipse cx="8" cy="8" rx="6.500" ry="5" fill="#cfe2ff" stroke="' + INK + '"/>',
    'rectangle': box(1, 3, 14, 10, '#cfe2ff'),
    'autoshapes': box(1, 1, 8, 8, '#ff9a6a', '#8c2c08') + c(11, 6, 3.900, '#7fc0ff', '#1b3f9c') + p('M7 7.500l4.500 7.500h-9z', '#ffe05a', '#8a6414'),
    'star': p('M8 1l2 4.700 5.200.4-4 3.300 1.300 5L8 11.700l-4.500 2.700 1.300-5-4-3.300L6 5.700z', '#ffe05a', '#a86a08'),
    'border-art': r(1, 1, 14, 14, INK) + r(2, 2, 12, 12, '#fff3c4') + r(5, 5, 6, 6, INK) + r(6, 6, 4, 4, '#ffffff') + [[2, 2], [6, 2], [10, 2], [2, 6], [11, 6], [2, 10], [6, 11], [10, 11]].map(function (q, i) { return r(q[0] + 0, q[1] + 0, 3, 3, ['#e8382a', '#2f9a3a'][i % 2]) + r(q[0] + 1, q[1] + 1, 1, 1, '#ffe27a'); }).join(''),

    /* ----- arrange ----- */
    'order-front': sheets(box(1, 1, 7, 7, BLU) + box(8, 8, 7, 7, BLU), box(4, 4, 8, 8, YEL)),
    'order-back': sheets(box(4, 4, 8, 8, YEL), box(1, 1, 7, 7, BLU) + box(8, 8, 7, 7, BLU)),
    'order-forward': sheets(box(1, 1, 9, 9, BLU), box(5, 5, 10, 10, YEL)),
    'order-backward': sheets(box(1, 1, 9, 9, YEL), box(5, 5, 10, 10, BLU)),
    'obj-align-left': r(1, 1, 1, 14, '#d8261c') + box(3, 3, 11, 4, BLU) + box(3, 9, 7, 4, YEL),
    'obj-align-center': box(2, 3, 12, 4, BLU) + box(4, 9, 8, 4, YEL) + r(8, 1, 1, 14, '#d8261c'),
    'obj-align-right': r(14, 1, 1, 14, '#d8261c') + box(2, 3, 11, 4, BLU) + box(6, 9, 7, 4, YEL),
    'obj-align-top': r(1, 1, 14, 1, '#d8261c') + box(3, 3, 4, 11, BLU) + box(9, 3, 4, 7, YEL),
    'obj-align-middle': box(3, 2, 4, 12, BLU) + box(9, 4, 4, 8, YEL) + r(1, 8, 14, 1, '#d8261c'),
    'obj-align-bottom': r(1, 14, 14, 1, '#d8261c') + box(3, 2, 4, 11, BLU) + box(9, 6, 4, 7, YEL),
    'rotate-left': p('M7.500 14.500h7L7.500 6z', BLU, INK) + p('M12.500 7.500C12.500 3.500 8.500 2.500 6 4', null, '#1d7a24', 1.700) + p('M2.500 5.500L7 1.500l.500 5.500z', '#3fbf3f', '#14661a', 0.800),
    'rotate-right': p('M8.500 14.500h-7L8.500 6z', BLU, INK) + p('M3.500 7.500C3.500 3.500 7.500 2.500 10 4', null, '#1d7a24', 1.700) + p('M13.500 5.500L9 1.500l-.500 5.500z', '#3fbf3f', '#14661a', 0.800),
    'rotate-reset': box(4, 6, 8, 8, BLU) + r(8, 3, 1, 3, INK) + c(8.500, 2.500, 1.800, '#3fbf3f', '#14661a'),
    'flip-h': p('M6.500 3v10.500h-5.500z', YEL, '#8a6414') + p('M9.500 3v10.500h5.500z', BLU, INK) + [1, 4, 7, 10, 13].map(function (v) { return r(8, v, 1, 2, '#d8261c'); }).join('').replace(/x="8"/g, 'x="7.500"').replace(/ shape-rendering="crispEdges"/g, ''),
    'flip-v': p('M3 6.500h10.500V1z', YEL, '#8a6414') + p('M3 9.500h10.500V15z', BLU, INK) + [1, 4, 7, 10, 13].map(function (v) { return '<rect x="' + v + '" y="7.500" width="2" height="1" fill="#d8261c"/>'; }).join(''),
    'align-objects': r(1, 1, 1, 14, '#d8261c') + box(3, 3, 8, 4, BLU) + box(3, 9, 11, 4, YEL),

    /* ----- help, helper, sound ----- */
    'help': c(8, 8, 6.800, '#2f6fe0', '#143a8c') + p('M3 6a5.500 5.500 0 0 1 10 0q-5 2.500-10 0z', '#8fbcff') + px(5, 4, ['.####.', '##..##', '....##', '...##.', '..##..', '......', '..##..', '..##..'], { '#': '#ffffff' }),
    'about': c(8, 8, 6.800, '#ffffff', '#1f4fc0') + r(7, 4, 2, 2, '#1f4fc0') + r(6, 7, 3, 1, '#1f4fc0') + r(7, 7, 2, 5, '#1f4fc0') + r(6, 11, 4, 1, '#1f4fc0'),
    'helper': floppy(r(5, 9, 2, 2, '#111111') + r(9, 9, 2, 2, '#111111') + p('M5 12q3 1.800 6 0', null, '#c8241a', 1)),
    'tip': p('M8 1a4.700 4.700 0 0 0-2.800 8.500c.6.600.800 1 .8 2h4c0-1 .2-1.400.8-2A4.700 4.700 0 0 0 8 1z', '#fff07a', '#a87400') + r(6, 12, 4, 1, '#8c97a8') + r(6, 13, 4, 1, '#5b6675') + r(7, 14, 2, 1, '#5b6675') + p('M6.500 4.500A2.500 2.500 0 0 1 8 3.200', null, '#ffffff', 1.200),
    'sound': p('M1.500 5.500h3L8.500 2v12L4.500 10.500h-3z', '#f2c14a', '#7a5206') + p('M10.500 5.500q2 2.500 0 5M12.500 3.500q3.500 4.500 0 9', null, '#1f4fc0', 1.300),
    'mute': p('M1.500 5.500h3L8.500 2v12L4.500 10.500h-3z', '#d5dae2', '#5b6675') + p('M10.500 5.500l4 5M14.500 5.500l-4 5', null, '#d8261c', 1.600),
    'more-colors': p('M8 2C4 2 1 4.500 1 8s3 6 6.500 6c1.600 0 1.300-1.500 1-2.200-.4-1.200.5-1.800 1.700-1.800H12c2 0 3-1 3-2.600C15 4.200 12 2 8 2z', '#e8c48a', '#7a5206') + c(4.500, 7.500, 1.300, '#e8382a') + c(6.500, 4.800, 1.300, '#ffe24a') + c(10, 4.500, 1.300, '#3fa84a') + c(12.500, 6.800, 1.200, '#2f6fe0') + c(5.300, 10.700, 1.200, '#9a4ac8'),

    /* ----- small interface marks ----- */
    'position': r(2, 8, 12, 1, '#111111') + r(7, 3, 1, 11, '#111111') + box(8, 9, 6, 5, BLU),
    'size': box(5, 5, 9, 9, '#cfe2ff') + r(5, 2, 9, 1, '#111111') + r(5, 1, 1, 3, '#111111') + r(13, 1, 1, 3, '#111111') + r(2, 5, 1, 9, '#111111') + r(1, 5, 3, 1, '#111111') + r(1, 13, 3, 1, '#111111'),
    'check': px(4, 4, ['.......#', '......##', '#....##.', '##..##..', '.####...', '..##....'], { '#': '#111111' }),
    'bullet': c(8, 8, 3, '#111111'),
    'search': lens(''),
    'home': p('M1.500 8.500L8 2l6.500 6.500', null, '#94210c', 2) + p('M3.500 8.500v6h9v-6L8 4z', '#fff3c4', '#8a6414') + r(7, 10, 2, 4, '#a9713a'),
    'back': c(8, 8, 6.800, '#3fae3f', '#14661a') + p('M9.500 4L5.500 8l4 4M6 8h6', null, '#ffffff', 1.700),
    'forward': c(8, 8, 6.800, '#3fae3f', '#14661a') + p('M6.500 4l4 4-4 4M10 8H4', null, '#ffffff', 1.700),
    'music': p('M6.500 12V3.500l7-1.500v8.500', null, '#1f3f8c', 1.600) + c(4.700, 12.300, 2, '#1f3f8c') + c(11.700, 10.800, 2, '#1f3f8c'),
    // the program icon: a crumpled sheet that is stuck in a slot
    'app': p('M3.500 9.500L2.800 6l1.400-1.200L3.600 2l3 .8L8 .800l1.800 1.700 3-1L12.500 5l1 1.500-1 3z', '#ffffff', '#33507f', 0.9) + p('M4.200 4.800l2.500 1.500L8 4l1.600 2.200 2.900-1.200M6.700 6.300L6 9.500M9.600 6.200l1 3.300', null, '#8fa6cc', 0.800) +
      p('M.500 8.500h15v5a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1z', '#ffb02e', '#7a4a06', 0.9) + r(2, 9, 12, 1, '#5a3406') + r(11, 12, 3, 1, '#d8261c') + r(2, 12, 5, 1, '#ffe08a')
  };

  var ALIAS = {
    'textbox': 'text-box', 'text': 'text-box', 'insert-text': 'text-box', 'wordart': 'wordjam', 'word-art': 'wordjam', 'word-jam': 'wordjam', 'warp': 'word-shape', 'wordart-shape': 'word-shape',
    'image': 'picture', 'insert-picture': 'picture', 'clipart': 'clip-art', 'rect': 'rectangle', 'ellipse': 'oval', 'circle': 'oval', 'shapes': 'autoshapes', 'shape': 'autoshapes', 'auto-shapes': 'autoshapes',
    'pointer': 'select', 'cursor': 'select', 'png': 'export-png', 'pdf': 'export-pdf', 'export': 'export-png', 'image-export': 'export-png', 'bucket': 'fill', 'fill-color': 'fill', 'line-weight': 'line-style', 'linestyle': 'line-style', 'dash': 'dash-style',
    'pagesetup': 'page-setup', 'page': 'new', 'background': 'page-background', 'border': 'border-art', 'borderart': 'border-art', 'borders': 'border-art', 'gradient': 'fill-effects', 'filleffects': 'fill-effects', 'effects': 'fill-effects',
    'assistant': 'helper', 'flip': 'helper', 'floppy': 'helper', 'lightbulb': 'tip', 'bulb': 'tip', 'speaker': 'sound', 'sound-off': 'mute', 'taskpane': 'task-pane', 'ruler': 'rulers', 'info': 'about',
    'zoomin': 'zoom-in', 'zoomout': 'zoom-out', 'whole-page': 'zoom-page', 'page-width': 'zoom-width', 'front': 'order-front', 'back-order': 'order-back', 'colors': 'more-colors', 'palette': 'more-colors', 'edit': 'edit-text', 'close': 'delete',
    'justify': 'align-justify', 'selectall': 'select-all', 'fontcolor': 'font-color', 'linecolor': 'line-color', 'spell': 'spelling', 'orientation': 'page-setup'
  };

  function big(inner) { return '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">' + inner + '</svg>'; }
  function shine(d) { return p(d, '#ffffff', null, 0, 'opacity="0.350"'); }

  PJ.icons = {
    has: function (n) { return !!(I[n] || I[ALIAS[n]]); },
    names: function () { return Object.keys(I); },
    svg: function (n) {
      return '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" focusable="false" aria-hidden="true">' + (I[n] || I[ALIAS[n]] || I['new']) + '</svg>';
    },
    big: {
      info: big('<ellipse cx="17" cy="29.500" rx="11" ry="1.500" fill="#000" opacity=".18"/>' + p('M16 2c8 0 14 5 14 12s-6 12-13 12l-6 5v-5.500C5.500 24 2 20 2 14 2 7 8 2 16 2z', '#ffffff', '#8a97b0') + c(16, 8, 2.200, '#1f55d0') + p('M12.500 12h5.500v8.500h2.200v1.800h-8v-1.800h2.300v-6.700h-2z', '#1f55d0')),
      warning: big(p('M16 2.500c1 0 1.700.5 2.200 1.400l12 21.500c1 1.800 0 3.600-2 3.600H3.800c-2 0-3-1.800-2-3.600l12-21.500c.5-.9 1.200-1.400 2.200-1.400z', '#ffd21f', '#a87400') + shine('M16 4c.7 0 1 .3 1.300.9L24 17C17 14 11 16 6 21l8.700-16.100C15 4.300 15.300 4 16 4z') + p('M14 10h4l-.8 9.500h-2.400z', '#1a1a1a') + c(16, 23.500, 2, '#1a1a1a')),
      error: big('<ellipse cx="17" cy="29.800" rx="10" ry="1.500" fill="#000" opacity=".18"/>' + c(16, 15.500, 13.500, '#e0301e', '#8c1408') + shine('M16 3.500c6 0 10.500 3.500 11.500 9C21 9 11 10 4.800 13.500 5.500 7.500 10 3.500 16 3.500z') + p('M10.500 10l11 11M21.500 10l-11 11', null, '#ffffff', 3.600)),
      question: big('<ellipse cx="17" cy="29.500" rx="11" ry="1.500" fill="#000" opacity=".18"/>' + p('M16 2c8 0 14 5 14 12s-6 12-13 12l-6 5v-5.500C5.500 24 2 20 2 14 2 7 8 2 16 2z', '#ffffff', '#8a97b0') + p('M11.500 11c0-6 9.500-6 9.500-.5 0 3.500-4.500 3.800-4.500 7', null, '#1f55d0', 3) + c(16.400, 21.800, 2, '#1f55d0'))
    }
  };
})();
