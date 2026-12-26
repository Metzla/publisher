/*
 * PaperJam Publisher 2005 : PJ.render, a standalone SVG of the page for export and print.
 *
 *   PJ.render.pageSVG({ forExport: true, embedFonts: true }) -> SVGSVGElement
 *   PJ.render.svgString(opts) -> string
 *   PJ.render.background(page, env) -> SVG <g> with the page fill and the page Border Art
 *   PJ.render.fontsInUse() -> [font names]
 *
 * The SVG is built from the document each time (it is not a clone of the stage): it has no selection
 * handles, guides, boundaries, or hit areas.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util;

  function background(page, env) {
    var g = U.svg('g', { class: 'pj-bg' });
    var fill = page.fill;
    if (!PJ.paint.isNone(fill)) {
      g.appendChild(U.svg('rect', { x: 0, y: 0, width: page.w, height: page.h, fill: PJ.paint.attr(fill, g) }));
    }
    var b = page.border;
    if (b && b.id && PJ.borders && PJ.borders.render) {
      try {
        var inset = b.inset || 0;
        var art = PJ.borders.render(b.id, page.w - 2 * inset, page.h - 2 * inset, b.size || 24);
        if (art) g.appendChild(inset ? U.svg('g', { transform: 'translate(' + inset + ' ' + inset + ')' }, [art]) : art);
      } catch (e) { console.error('[PJ.render] page border failed', e); }
    }
    void env;
    return g;
  }

  var bundledNames = null;
  function isBundled(name) {
    if (!bundledNames) {
      bundledNames = {};
      ((PJ.fonts && PJ.fonts.list) || []).forEach(function (f) { if (f.bundled) bundledNames[f.name] = true; });
    }
    return bundledNames[name] === true;
  }

  /**
   * The fonts that the page needs. For a system font (which the computer may not have) the list also
   * has the first bundled font of its fallback chain, thus an exported page looks like the screen.
   */
  function fontsInUse() {
    var seen = {}, out = [];
    function add(f) { if (f && !seen[f]) { seen[f] = true; out.push(f); } }
    PJ.doc.objects().forEach(function (o) {
      var f = o.font;
      if (!f && typeof o.text === 'string' && PJ.fonts) f = PJ.fonts.defaultFont;
      if (!f) return;
      add(f);
      if (PJ.fonts && !isBundled(f)) {
        var chain = PJ.fonts.css(f).split(',').map(function (s) { return s.trim().replace(/^["']|["']$/g, ''); });
        for (var i = 1; i < chain.length; i++) if (isBundled(chain[i])) { add(chain[i]); break; }
      }
    });
    return out;
  }

  function pageSVG(opts) {
    opts = opts || {};
    var env = { forExport: opts.forExport !== false, editing: false };
    var page = PJ.doc.page();
    var svg = U.svg('svg', { width: page.w, height: page.h, viewBox: '0 0 ' + page.w + ' ' + page.h });
    if (opts.embedFonts && PJ.fonts) {
      var css = PJ.fonts.fontFaceCSS(fontsInUse());
      if (css) {
        var style = U.svg('style');
        style.textContent = css;
        svg.appendChild(U.svg('defs', null, [style]));
      }
    }
    svg.appendChild(background(page, env));
    var layer = U.svg('g', { class: 'pj-objects' });
    PJ.doc.objects().forEach(function (o) { layer.appendChild(PJ.types.render(o, env)); });
    svg.appendChild(layer);
    return svg;
  }

  PJ.render = {
    pageSVG: pageSVG,
    svgString: function (opts) { return new XMLSerializer().serializeToString(pageSVG(opts)); },
    background: background,
    fontsInUse: fontsInUse
  };
})();
