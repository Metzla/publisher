/*
 * PaperJam Publisher 2005 : the WordJam Gallery. 30 original styles, shown as a 6 x 5 grid.
 * Effect sizes (outline, shadow, 3D depth) are in pixels at the natural size (80 px per em).
 * Each preset: { id, name, style: { font, fill, stroke, shadow, warp, extrude, bold, italic, spacing, sameHeights } }
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var WA = (PJ.wordart = PJ.wordart || {});

  function solid(c) { return { type: 'solid', color: c }; }
  /** lin(90, '#fff', '#000') spreads the colors evenly. lin(90, [0, '#fff'], [0.4, '#888'], ...) gives positions. */
  function lin(angle) {
    var cols = Array.prototype.slice.call(arguments, 1);
    return { type: 'linear', angle: angle, stops: cols.map(function (c, i) {
      return Array.isArray(c) ? { at: c[0], color: c[1] } : { at: cols.length > 1 ? i / (cols.length - 1) : 0, color: c };
    }) };
  }
  /** Hard stripes: bands of the given colors, repeated `times`. */
  function stripes(angle, colors, times) {
    var stops = [], n = colors.length * times;
    for (var i = 0; i < n; i++) {
      var c = colors[i % colors.length];
      stops.push({ at: i / n, color: c }, { at: (i + 1) / n, color: c });
    }
    return { type: 'linear', angle: angle, stops: stops };
  }
  function line(c, w) { return { color: c, width: w, dash: 'solid' }; }
  function drop(dx, dy, c, op) { return { dx: dx, dy: dy, color: c, opacity: op === undefined ? 1 : op }; }
  function ground(dx, dy, c, op) { return { mode: 'ground', dx: dx, dy: dy, color: c, opacity: op === undefined ? 0.5 : op }; }
  function warp(type, amount) { return { type: type, amount: amount === undefined ? 0.5 : amount }; }
  function block(depth, angle, c) { return { depth: depth, angle: angle, color: c }; }

  var P = [
    /* ---- row 1 ---- */
    { id: 'paper-cutout', name: 'Paper Cutout', style: {
      font: 'Archivo Black', fill: solid('#ffffff'), stroke: line('#000000', 2), shadow: drop(4, 4, '#9a9a9a') } },
    { id: 'thin-slant', name: 'Thin Slant', style: {
      font: 'Tinos', italic: true, fill: null, stroke: line('#1b3a8c', 1.6), warp: warp('slantUp', 0.2) } },
    { id: 'rainbow-arch', name: 'Rainbow Arch', style: {
      font: 'Titan One', fill: lin(0, '#ff1e1e', '#ff9a00', '#ffe600', '#22c11f', '#1e6bff', '#8a2be2'),
      stroke: line('#2b0a57', 1.8), shadow: drop(3, 3, '#a0a0a0'), warp: warp('archUp', 0.3) } },
    { id: 'blue-chrome', name: 'Blue Chrome', style: {
      font: 'Anton', fill: lin(90, [0, '#f4fbff'], [0.47, '#63adff'], [0.5, '#0d2f8f'], [0.76, '#2f7df0'], [1, '#d4ecff']),
      stroke: line('#0a2466', 1.5), extrude: block(12, 38, '#1a49ad') } },
    { id: 'campfire', name: 'Campfire', style: {
      font: 'Spicy Rice', fill: lin(90, [0, '#fff45c'], [0.4, '#ffb300'], [0.75, '#ff5a00'], [1, '#c41a00']),
      stroke: line('#571000', 2), shadow: drop(4, 4, '#000000'), warp: warp('inflateTop', 0.28) } },
    { id: 'purple-wave', name: 'Purple Wave', style: {
      font: 'Lobster', fill: lin(90, '#d59bff', '#7b2cbf', '#3c096c'),
      stroke: line('#c3c7d6', 2.2), shadow: drop(3, 3, '#3d3d52', 0.75), warp: warp('wave', 0.42) } },

    /* ---- row 2 ---- */
    { id: 'slime-time', name: 'Slime Time', style: {
      font: 'Creepster', fill: lin(90, '#eaff62', '#58d32c', '#0d7a1c'),
      stroke: line('#06390b', 2), warp: warp('inflateBottom', 0.32) } },
    { id: 'heavy-duty', name: 'Heavy Duty', style: {
      font: 'Gravitas One', fill: solid('#000000'), shadow: drop(5, 5, '#e2001a') } },
    { id: 'gold-medal', name: 'Gold Medal', style: {
      font: 'Cinzel Decorative', bold: true,
      fill: lin(90, [0, '#fff8c9'], [0.3, '#ffd94d'], [0.52, '#b98708'], [0.58, '#ffe680'], [1, '#8e5d00']),
      stroke: line('#5e3c00', 1.2), extrude: block(6, 45, '#8a5a00'), warp: warp('canUp', 0.22) } },
    { id: 'pastel-dream', name: 'Pastel Dream', style: {
      font: 'Pacifico', fill: lin(90, '#ff9ecf', '#c5a3ff', '#8fd3ff'),
      stroke: line('#7a5cc7', 1.2), shadow: ground(5, -5, '#b3a1e6', 0.6) } },
    { id: 'building-blocks', name: 'Building Blocks', style: {
      font: 'Luckiest Guy', sameHeights: true, fill: solid('#ffd21f'),
      stroke: line('#111111', 2.5), extrude: block(12, 45, '#d62828') } },
    { id: 'stencil-crate', name: 'Stencil Crate', style: {
      font: 'Black Ops One', fill: solid('#4b5d2a'), shadow: drop(3, 3, '#c9c49a'), spacing: 1.1 } },

    /* ---- row 3 ---- */
    { id: 'comic-burst', name: 'Comic Burst', style: {
      font: 'Bangers', italic: true, fill: lin(90, '#fff675', '#ffc400'),
      stroke: line('#000000', 2.5), extrude: block(8, 35, '#e2001a'), warp: warp('inflate', 0.28) } },
    { id: 'haunted', name: 'Haunted', style: {
      font: 'Butcherman', fill: lin(90, '#ffa51f', '#d42a00'),
      stroke: line('#1a0a00', 1.5), shadow: drop(4, 4, '#4b0082'), warp: warp('doubleWave', 0.25) } },
    { id: 'outer-space', name: 'Outer Space', style: {
      font: 'Orbitron', bold: true, fill: lin(90, '#86fbff', '#2a6bff', '#5b1fd1'),
      stroke: line('#0a1a4d', 1.5), extrude: block(10, -45, '#0d2187'), warp: warp('canUp', 0.3) } },
    { id: 'wild-west', name: 'Wild West', style: {
      font: 'Rye', fill: lin(90, '#dba561', '#8a4b17'),
      stroke: line('#3a1c00', 1.5), shadow: drop(3, 3, '#2a1400', 0.55), warp: warp('deflate', 0.3) } },
    { id: 'bubble-gum', name: 'Bubble Gum', style: {
      font: 'Chewy', fill: lin(90, '#ffd6ec', '#ff7dbd', '#ff3d9a'),
      stroke: line('#a80f63', 2), shadow: drop(4, 4, '#ffb8dc'), warp: warp('archDown', 0.16) } },
    { id: 'ocean-wave', name: 'Ocean Wave', style: {
      font: 'Kaushan Script', fill: lin(90, '#a4ebff', '#0a84d6', '#053a7a'),
      stroke: line('#032a5a', 1), shadow: ground(4, 4, '#6fbdf0', 0.45), warp: warp('flag', 0.45) } },

    /* ---- row 4 ---- */
    { id: 'neon-lights', name: 'Neon Lights', style: {
      font: 'Monoton', fill: lin(0, '#ff2bd6', '#ff8a00'), shadow: drop(2.5, 2.5, '#2b0a4a') } },
    { id: 'arcade', name: 'Arcade', style: {
      font: 'Press Start 2P', fill: lin(90, '#ffffff', '#ffe600', '#ff8a00'),
      stroke: line('#2a1a8a', 2), extrude: block(7, 45, '#c2185b') } },
    { id: 'home-team', name: 'Home Team', style: {
      font: 'Bungee Inline', fill: solid('#a3122a'), stroke: line('#f5c518', 2.5),
      shadow: drop(3, 3, '#3a0610'), warp: warp('archUp', 0.2) } },
    { id: 'ye-olde', name: 'Ye Olde', style: {
      font: 'UnifrakturMaguntia', fill: solid('#4a2c12'), shadow: drop(2.5, 2.5, '#d9c29a'), warp: warp('canDown', 0.22) } },
    { id: 'candy-cane', name: 'Candy Cane', style: {
      font: 'Mountains of Christmas', bold: true, fill: stripes(45, ['#e2001a', '#ffffff'], 7),
      stroke: line('#96000f', 1.6), shadow: drop(3, 3, '#bfe3c0') } },
    { id: 'sunset-strip', name: 'Sunset Strip', style: {
      font: 'Righteous', fill: lin(90, '#ffe25a', '#ff7a3d', '#d1206e', '#4b1b7a'),
      stroke: line('#35104f', 1.2), shadow: ground(5, -5, '#ff9a5a', 0.5), warp: warp('fadeRight', 0.36) } },

    /* ---- row 5 ---- */
    { id: 'highlighter', name: 'Highlighter', style: {
      font: 'Permanent Marker', fill: solid('#141414'), shadow: drop(5, 5, '#fff200'), warp: warp('slantUp', 0.08) } },
    { id: 'robot-factory', name: 'Robot Factory', style: {
      font: 'Wallpoet', fill: lin(90, [0, '#f4f4f4'], [0.45, '#9c9c9c'], [0.5, '#585858'], [0.56, '#cacaca'], [1, '#707070']),
      stroke: line('#222222', 1.2), extrude: block(8, 45, '#4a4a4a'), warp: warp('chevronUp', 0.22) } },
    { id: 'big-top', name: 'Big Top', style: {
      font: 'Ewert', fill: solid('#d62828'), stroke: line('#1b3a8c', 1.5),
      shadow: drop(4, 4, '#ffcc00'), warp: warp('triangleUp', 0.22) } },
    { id: 'ice-cold', name: 'Ice Cold', style: {
      font: 'Audiowide', fill: lin(90, '#ffffff', '#c8f0ff', '#4ab0e8'),
      stroke: line('#135a8c', 1.5), shadow: drop(3, 3, '#a9dcf7'), warp: warp('cascadeDown', 0.34) } },
    { id: 'love-letter', name: 'Love Letter', style: {
      font: 'Great Vibes', fill: lin(90, '#ff6b8f', '#c2003a'), shadow: drop(2.5, 2.5, '#ffc2d1'), warp: warp('curveUp', 0.2) } },
    { id: 'notebook-doodle', name: 'Notebook Doodle', style: {
      font: 'Londrina Shadow', fill: solid('#1f3fbf'), warp: warp('cascadeUp', 0.3) } }
  ];

  WA.presets = P;
})();
