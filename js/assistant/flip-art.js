/*
 * PaperJam Publisher 2005 : the drawing of Flip, the helper character (a talking 3.5 inch floppy disk).
 * PJ.flipArt.create() -> SVG element. All motion is in css/assistant.css and js/assistant/assistant.js.
 *
 * Group order (outside to inside), so that several motions can run at the same time:
 *   .f-shadow                    ground shadow
 *   .f-jump > .f-spin            whole body motion (jump, trick, enter, exit)
 *     .f-legs
 *     .f-upper                   breathing: body, face, and arms
 *       .f-page                  a small page behind the disk (print)
 *       .f-body, .f-face, .f-armL, .f-armR, .f-armThink
 *   .f-fx                        sparkles, thought gears, z letters, exclamation mark
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var INK = '#14224f';
  var count = 0;

  function arm(cls) {
    // Drawn as the left arm that hangs from the shoulder at (26,62). The right arm is a mirror image.
    return '<g class="' + cls + '">' +
      '<path d="M27 62C19 65 15 71 15 79" fill="none" stroke="' + INK + '" stroke-width="8.4" stroke-linecap="round"/>' +
      '<path d="M27 62C19 65 15 71 15 79" fill="none" stroke="#4f9bff" stroke-width="3.8" stroke-linecap="round"/>' +
      '<g class="f-hand">' +
      // open hand with spread fingers (wave, cheer, surprised)
      '<g class="f-open" stroke-linecap="round"><path d="M14 87L7.5 97M14 87L14.5 100M14 87L21 96.5M14 87L23.5 86.5" stroke="' + INK + '" stroke-width="7.6"/><circle cx="14" cy="87" r="7.4" fill="' + INK + '"/>' +
      '<path d="M14 87L7.5 97M14 87L14.5 100M14 87L21 96.5M14 87L23.5 86.5" stroke="#fff" stroke-width="3.4"/><circle cx="14" cy="87" r="5.3" fill="#fff"/></g>' +
      // relaxed hand
      '<g class="f-fist"><path d="M10.6 78.6c-3.6 2.2-5.2 6.4-3.6 9.8c1.7 3.7 6.2 5.2 10 3.7c2.4-.9 3.9-2.7 4.3-4.9' +
      'c1.7-.3 3.3-1.6 3.3-3.4c0-1.9-1.9-3-3.8-2.5c-.8-1.5-1.9-2.5-3.3-3.1z" fill="#fff" stroke="' + INK + '" stroke-width="2.3" stroke-linejoin="round"/>' +
      '<path d="M11.7 91.6l.6-3.6M15.7 91.7l-.2-3.5" stroke="' + INK + '" stroke-width="1.3" stroke-linecap="round" fill="none"/></g>' +
      '<path d="M10.2 79.3c2.6-1.4 5.2-1.5 7.8-.3" stroke="' + INK + '" stroke-width="3.6" stroke-linecap="round" fill="none"/>' +
      '<path d="M10.6 79c2.4-1.1 4.6-1.1 7-.2" stroke="#ffd23e" stroke-width="1.5" stroke-linecap="round" fill="none"/></g></g>';
  }

  function leg(x, dir) {
    var s = '<path d="M' + x + ' 88V103" stroke="' + INK + '" stroke-width="8.4" stroke-linecap="round"/>' +
      '<path d="M' + x + ' 88V103" stroke="#4f9bff" stroke-width="3.8"/>';
    return s + '<g transform="translate(' + x + ' 103) scale(' + dir + ' 1)">' +
      '<path d="M-5.5-2.5c0-1.5 1.2-2 2.5-2h6c1.4 0 2 .7 2.6 1.8c1.2 2.2 3.5 3 6 3.5c3 .7 4.7 2.9 4.7 6.2v2h-21.8z" fill="#f0322b" stroke="' + INK + '" stroke-width="2.3" stroke-linejoin="round"/>' +
      '<path d="M-3-1.8c.4 2 .1 4.2-.5 6" stroke="#ff8d7e" stroke-width="1.7" stroke-linecap="round" fill="none"/>' +
      '<path d="M4.6-.6l-2.5 1.9M7.8 1.4L5.6 3.3" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>' +
      '<path d="M-6.5 6.6H16.3v1.3c0 1.7-.9 2.5-2.4 2.5H-4.2c-1.5 0-2.3-.8-2.3-2.5z" fill="#fff" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/></g>';
  }

  function eye(cx, id, side) {
    return '<g class="f-eye f-eye' + side + '">' +
      '<ellipse cx="' + cx + '" cy="48" rx="11" ry="13" fill="#fff" stroke="' + INK + '" stroke-width="2.6"/>' +
      '<g clip-path="url(#' + id + side + ')">' +
      '<g class="f-look"><g class="f-pupil"><ellipse cx="' + cx + '" cy="50" rx="5.8" ry="7.3" fill="' + INK + '"/>' +
      '<circle cx="' + (cx + 2) + '" cy="46.6" r="2.5" fill="#fff"/><circle cx="' + (cx - 2.2) + '" cy="53.3" r="1.2" fill="#8fb8ff"/></g></g>' +
      '<g class="f-lid"><rect x="' + (cx - 13) + '" y="-2" width="26" height="50" fill="#2c74e8"/>' +
      '<path d="M' + (cx - 13) + ' 47q13 4 26 0" fill="#2c74e8" stroke="' + INK + '" stroke-width="2.2"/></g></g>' +
      '<path class="f-shut" d="M' + (cx - 8) + ' 49q8 7 16 0" fill="none" stroke="' + INK + '" stroke-width="2.8" stroke-linecap="round"/>' +
      '</g>';
  }

  function star(x, y, r, color, cls) {
    var k = r * 0.28, p = 'M0 ' + -r + 'L' + k + ' ' + -k + 'L' + r + ' 0L' + k + ' ' + k + 'L0 ' + r + 'L' + -k + ' ' + k + 'L' + -r + ' 0L' + -k + ' ' + -k + 'Z';
    return '<g transform="translate(' + x + ' ' + y + ')"><path class="f-star ' + cls + '" d="' + p + '" fill="' + color + '" stroke="' + INK + '" stroke-width="1.4" stroke-linejoin="round"/></g>';
  }

  function gear(x, y, r, color, cls) {
    var teeth = '', i;
    for (i = 0; i < 8; i++) teeth += '<rect x="' + -r * 0.22 + '" y="' + -r * 1.32 + '" width="' + r * 0.44 + '" height="' + r * 0.6 + '" transform="rotate(' + i * 45 + ')"/>';
    return '<g transform="translate(' + x + ' ' + y + ')"><g class="' + cls + '">' +
      '<g fill="' + INK + '" stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round">' + teeth + '<circle r="' + r + '"/></g>' +
      '<g fill="' + color + '">' + teeth + '<circle r="' + r + '"/></g>' +
      '<circle r="' + r * 0.4 + '" fill="#fff" stroke="' + INK + '" stroke-width="1.3"/></g></g>';
  }

  function zed(x, y, s, cls) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path class="f-z ' + cls + '" d="M0 0H9V2.6L4 8.4H9V11.4H-.4V8.8L4.7 3H0Z" fill="#fff" stroke="' + INK + '" stroke-width="1.7" stroke-linejoin="round" paint-order="stroke"/></g>';
  }

  function markup(id) {
    return '<defs>' +
      '<linearGradient id="' + id + 'body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5aa5ff"/><stop offset=".45" stop-color="#2c74e8"/><stop offset="1" stop-color="#1a4fc0"/></linearGradient>' +
      '<linearGradient id="' + id + 'metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#cfd6e2"/><stop offset="1" stop-color="#98a3b8"/></linearGradient>' +
      '<clipPath id="' + id + 'L"><ellipse cx="47.5" cy="48" rx="9.7" ry="11.7"/></clipPath>' +
      '<clipPath id="' + id + 'R"><ellipse cx="72.5" cy="48" rx="9.7" ry="11.7"/></clipPath>' +
      '</defs>' +
      '<ellipse class="f-shadow" cx="60" cy="114" rx="35" ry="4" fill="#000" opacity=".22"/>' +
      '<g class="f-jump"><g class="f-spin">' +
      '<g class="f-legs">' + leg(47, -1) + leg(73, 1) + '</g>' +
      '<g class="f-upper">' +
      '<g class="f-page"><path d="M41 10H71L79 18V52H41Z" fill="#fff" stroke="' + INK + '" stroke-width="2.3" stroke-linejoin="round"/>' +
      '<path d="M71 10V18H79Z" fill="#cfe0ff" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="M46 17H64" stroke="#f0322b" stroke-width="3.2"/><path d="M46 23H73M46 27.5H70" stroke="#8d9ab8" stroke-width="1.7"/>' +
      '<circle cx="51" cy="35" r="3.5" fill="#ffd23e"/><path d="M58 38L63 31L68 38Z" fill="#33b04a"/></g>' +
      // the disk: dark edge below and right gives it some thickness
      '<g class="f-body">' +
      '<path d="M28 11H88L97 20V86Q97 90 93 90H28Q24 90 24 86V15Q24 11 28 11Z" fill="url(#' + id + 'body)" stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round"/>' +
      '<path d="M28 84V17Q28 14.6 30.5 14.6H36" fill="none" stroke="#b9dbff" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M93.8 23V84Q93.8 86.8 91 86.8H34" fill="none" stroke="#123a99" stroke-width="1.8" stroke-linecap="round" opacity=".6"/>' +
      // metal shutter
      '<path d="M41 12.6H80V28Q80 30.5 77.5 30.5H43.5Q41 30.5 41 28Z" fill="url(#' + id + 'metal)" stroke="' + INK + '" stroke-width="2.3"/>' +
      '<rect x="65" y="15.5" width="8.5" height="11.5" rx="1" fill="#1c3f94" stroke="' + INK + '" stroke-width="1.7"/>' +
      '<path d="M45 16V26.5" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
      // write-protect holes
      '<rect x="86.3" y="78.5" width="4.6" height="5.6" rx=".8" fill="#0d1c4a"/>' +
      '<rect x="29.5" y="78.5" width="4.6" height="5.6" rx=".8" fill="#0d1c4a"/>' +
      // paper label
      '<path d="M37 53H83Q85 53 85 55V88.4H35V55Q35 53 37 53Z" fill="#fffbe6" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M36.2 82.5H83.8V87.3H36.2Z" fill="#ffd23e"/>' +
      '<path d="M36 82.3H84" stroke="#ff8a1f" stroke-width="1.5"/>' +
      '</g>' +
      '<g class="f-face">' +
      '<ellipse cx="41.5" cy="67.5" rx="4" ry="2.7" fill="#ff9d9d" opacity=".85"/><ellipse cx="78.5" cy="67.5" rx="4" ry="2.7" fill="#ff9d9d" opacity=".85"/>' +
      eye(47.5, id, 'L') + eye(72.5, id, 'R') +
      '<path class="f-brow f-browL" d="M38.5 32.5Q45 27.5 53 30.5" fill="none" stroke="' + INK + '" stroke-width="3.2" stroke-linecap="round"/>' +
      '<path class="f-brow f-browR" d="M67 30.5Q75 27.5 81.5 32.5" fill="none" stroke="' + INK + '" stroke-width="3.2" stroke-linecap="round"/>' +
      '<g class="f-mouth" fill="none" stroke="' + INK + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
      '<path class="m-smile" d="M50 68.5Q60 78.5 70 68.5M48.6 67.2l2.6 2M71.4 67.2l-2.6 2"/>' +
      '<g class="m-open"><path d="M49.5 66.5H70.5Q69 79.5 60 79.5Q51 79.5 49.5 66.5Z" fill="#8c1226"/><path d="M54.5 77Q60 71.5 65.5 77Q63 79 60 79T54.5 77Z" fill="#ff7f8c" stroke="none"/><path d="M52 68.3H68" stroke="#fff" stroke-width="2.2"/></g>' +
      '<ellipse class="m-oh" cx="60" cy="72" rx="4.3" ry="5.6" fill="#8c1226"/>' +
      '<path class="m-hmm" d="M53 73Q57 69.5 60.5 72T68 70.5"/>' +
      '<ellipse class="m-sleep" cx="60" cy="71.5" rx="3" ry="2.4" fill="#8c1226" stroke-width="2.1"/>' +
      '</g></g>' +
      arm('f-arm f-armL') + '<g transform="matrix(-1 0 0 1 121 0)">' + arm('f-arm f-armR') + '</g>' +
      // the arm that taps the chin
      '<g class="f-armThink"><path d="M95 64C108 70 107 88 90 87C82 86.5 77 84 73 81" fill="none" stroke="' + INK + '" stroke-width="8.4" stroke-linecap="round"/>' +
      '<path d="M95 64C108 70 107 88 90 87C82 86.5 77 84 73 81" fill="none" stroke="#4f9bff" stroke-width="3.8" stroke-linecap="round"/>' +
      '<g class="f-tap"><path d="M77 88.5C72 90.5 66.5 88 66 83.5C65.7 81 66.5 79.5 66.8 77.5L65.5 73.5C65 71 68.5 70 69.6 72.3L71.6 76.5C76 75.5 79.5 78 80 82C80.3 85 79.5 87.3 77 88.5Z" fill="#fff" stroke="' + INK + '" stroke-width="2.3" stroke-linejoin="round"/>' +
      '<path d="M67.5 83.2l4-.8M68.7 86.5l3.6-1.2" stroke="' + INK + '" stroke-width="1.3" stroke-linecap="round"/></g></g>' +
      '</g></g></g>' +
      '<g class="f-fx">' +
      '<g class="f-stars">' + star(12, 22, 9, '#ffe14a', 's1') + star(109, 14, 11, '#ffe14a', 's2') + star(4, 56, 6, '#ff7ac0', 's3') + star(117, 48, 7, '#6fe3ff', 's4') + star(60, -10, 8, '#8dea5a', 's5') + '</g>' +
      '<g class="f-gears">' + gear(100, 0, 8.5, '#ffb52e', 'g1') + gear(114, 11, 5.8, '#7fd0ff', 'g2') +
      '<circle class="f-dot d1" cx="92" cy="16" r="2.3" fill="#fff" stroke="' + INK + '" stroke-width="1.5"/></g>' +
      '<g class="f-zs">' + zed(84, 5, 0.8, 'z1') + zed(99, -7, 1.1, 'z2') + zed(115, -23, 1.5, 'z3') + '</g>' +
      '<g class="f-bang"><path d="M57 -16H65L63.3 -3H58.7Z" fill="#ff3b30" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/><circle cx="61" cy="3" r="2.9" fill="#ff3b30" stroke="' + INK + '" stroke-width="2"/></g>' +
      '<g class="f-dizzy">' + star(38, 2, 5, '#ffe14a', 'o1') + star(60, -4, 5, '#ff7ac0', 'o2') + star(82, 2, 5, '#6fe3ff', 'o3') + '</g>' +
      '</g>';
  }

  PJ.flipArt = {
    create: function () {
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 120 120');
      svg.setAttribute('class', 'pj-flip-svg');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', 'Flip the Helper');
      svg.innerHTML = markup('flip' + (++count) + '-');
      return svg;
    }
  };
})();
