/*
 * PaperJam Publisher 2005 : the object types `shape`, `line`, `clipart`, and `image`.
 * (The `text` type is in text.js. The `wordart` type belongs to the WordJam module.)
 *
 * All rendering is pure SVG in local coordinates (0,0)-(obj.w,obj.h).
 * Extra keys on a type definition that the stage reads:
 *   hit: 'paint'     the stage does not add a full-box hit area (the type makes its own hit areas)
 *   editable: true   the object has a `text` that the in-place editor can change
 *   isLine: true     two end point handles in place of the eight resize handles
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util, paint = PJ.paint;

  function localOffset(o, dx, dy) {
    var p = U.rotatePoint(dx, dy, 0, 0, -(o.rot || 0));
    return { x: U.round(o.flipH ? -p.x : p.x, 2), y: U.round(o.flipV ? -p.y : p.y, 2) };
  }
  function shadowOpacity(el, sh) {
    if (typeof sh.opacity === 'number' && sh.opacity < 1) el.setAttribute('opacity', sh.opacity);
    return el;
  }

  /* ================================== shape ================================== */
  PJ.types.register('shape', {
    label: 'AutoShape',
    props: ['fill', 'stroke', 'shadow', 'opacity', 'font', 'size', 'color', 'bold', 'italic', 'underline',
      'align', 'valign', 'lineHeight', 'padding', 'flipH', 'flipV', 'borderArt'],
    hit: 'paint',
    editable: true,
    minW: 4, minH: 4,
    defaults: function () {
      return {
        shape: 'rect', w: 160, h: 120,
        fill: { type: 'solid', color: '#ffffff' }, stroke: { color: '#000000', width: 1, dash: 'solid' }, shadow: null,
        text: '', font: PJ.fonts ? PJ.fonts.defaultFont : 'Arial', size: 16, color: '#000000',
        bold: false, italic: false, underline: false, align: 'center', valign: 'middle', lineHeight: 1.2, padding: 4,
        borderArt: null
      };
    },
    render: function (o, env) {
      var g = U.svg('g');
      var d = PJ.shapes.path(o.shape, o.w, o.h);
      var hasFill = !paint.isNone(o.fill);
      var hasLine = !!(o.stroke && o.stroke.width);
      var labeled = PJ.textbox && PJ.textbox.hasText(o);
      var art = o.shape === 'rect' && o.borderArt && o.borderArt.id && PJ.borders ? o.borderArt : null;
      var sh = o.shadow;
      if (sh && (hasFill || hasLine || art)) {
        var off = localOffset(o, sh.dx || 0, sh.dy || 0);
        var s = U.svg('path', { d: d, transform: 'translate(' + off.x + ' ' + off.y + ')', fill: hasFill || art ? (sh.color || '#808080') : 'none' });
        paint.stroke(s, hasLine && !art ? { color: sh.color || '#808080', width: o.stroke.width, dash: hasFill ? 'solid' : o.stroke.dash } : null);
        g.appendChild(shadowOpacity(s, sh));
      }
      if (!env.forExport) {
        // hit area: the whole outline for a filled or labeled shape (and for a very small one), only the line for an empty outline
        g.appendChild(U.svg('path', { d: d, fill: 'none', stroke: 'none', 'stroke-width': Math.max(10, (hasLine ? o.stroke.width : 0) + 8),
          'pointer-events': hasFill || labeled || env.editing || art || Math.min(o.w, o.h) < 14 ? 'all' : 'stroke' }));
      }
      var p = U.svg('path', { d: d, fill: paint.attr(o.fill, g) });
      paint.stroke(p, art ? null : o.stroke);
      g.appendChild(p);
      if (art) {
        try { var b = PJ.borders.render(art.id, o.w, o.h, art.size || 24); if (b) g.appendChild(b); } catch (e) { /* the border module is not ready */ }
      }
      if (labeled && !env.editing) g.appendChild(PJ.textbox.render(o));
      return g;
    }
  });

  /* ================================== line ================================== */
  function drawLine(o, st, color) {
    var g = U.svg('g');
    var w = o.w, h = o.h, len = Math.sqrt(w * w + h * h);
    if (len < 0.01) return g;
    var ux = w / len, uy = h / len, sw = st.width;
    var heads = (o.arrowStart ? 1 : 0) + (o.arrowEnd ? 1 : 0);
    var L = Math.min(4 * sw + 6, heads ? len * (heads === 2 ? 0.45 : 0.9) : 0);
    var hw = L * (1.6 * sw + 2.6) / (4 * sw + 6);
    var x1 = 0, y1 = 0, x2 = w, y2 = h, back = L * 0.8;
    if (o.arrowStart) { x1 += ux * back; y1 += uy * back; }
    if (o.arrowEnd) { x2 -= ux * back; y2 -= uy * back; }
    // a dash pattern starts at the arrowhead, thus the head never hangs free after a gap
    var rev = o.arrowEnd, f = U.round;
    var line = U.svg('line', { x1: f(rev ? x2 : x1, 2), y1: f(rev ? y2 : y1, 2), x2: f(rev ? x1 : x2, 2), y2: f(rev ? y1 : y2, 2), fill: 'none' });
    paint.stroke(line, { color: color, width: sw, dash: st.dash });
    g.appendChild(line);
    function head(tx, ty, dx, dy) {
      var bx = tx - dx * L, by = ty - dy * L;
      return U.svg('path', { fill: color, stroke: 'none',
        d: 'M' + U.round(tx, 2) + ' ' + U.round(ty, 2) + 'L' + U.round(bx - dy * hw, 2) + ' ' + U.round(by + dx * hw, 2) +
          'L' + U.round(bx + dy * hw, 2) + ' ' + U.round(by - dx * hw, 2) + 'Z' });
    }
    if (o.arrowEnd) g.appendChild(head(w, h, ux, uy));
    if (o.arrowStart) g.appendChild(head(0, 0, -ux, -uy));
    return g;
  }

  PJ.types.register('line', {
    label: 'Line',
    props: ['stroke', 'shadow', 'opacity', 'flipH', 'flipV', 'arrowStart', 'arrowEnd'],
    hit: 'paint',
    isLine: true,
    minW: 0, minH: 0,
    defaults: function () {
      return { w: 160, h: 0, stroke: { color: '#000000', width: 1, dash: 'solid' }, arrowStart: false, arrowEnd: false, shadow: null };
    },
    render: function (o, env) {
      var g = U.svg('g');
      var st = o.stroke && o.stroke.width ? o.stroke : null;
      if (st && o.shadow) {
        var off = localOffset(o, o.shadow.dx || 0, o.shadow.dy || 0);
        var s = drawLine(o, st, o.shadow.color || '#808080');
        s.setAttribute('transform', 'translate(' + off.x + ' ' + off.y + ')');
        g.appendChild(shadowOpacity(s, o.shadow));
      }
      if (!env.forExport) {
        g.appendChild(U.svg('line', { x1: 0, y1: 0, x2: o.w, y2: o.h, stroke: 'none', 'stroke-width': Math.max(12, (st ? st.width : 0) + 8),
          'stroke-linecap': 'round', 'pointer-events': 'stroke' }));
      }
      if (st) g.appendChild(drawLine(o, st, st.color || '#000000'));
      return g;
    }
  });

  /* ================================== clipart ================================== */
  var artCache = {};
  var instanceCount = 0;
  var URL_REF = /url\(\s*(['"]?)#([^'")\s]+)\1\s*\)/g;

  /** Parse an art string one time. The result is a template node plus the places that hold ids. */
  function parseArt(item) {
    var xml = new DOMParser().parseFromString(item.svg, 'image/svg+xml');
    var root = xml.documentElement;
    if (!root || root.localName !== 'svg' || xml.getElementsByTagName('parsererror').length) return null;
    var vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (vb.length !== 4 || vb.some(isNaN) || !(vb[2] > 0) || !(vb[3] > 0)) {
      vb = [0, 0, parseFloat(root.getAttribute('width')) || 200, parseFloat(root.getAttribute('height')) || 200];
    }
    var tpl = document.importNode(root, true);
    tpl.removeAttribute('id');
    tpl.removeAttribute('width'); tpl.removeAttribute('height');
    tpl.removeAttribute('x'); tpl.removeAttribute('y');
    tpl.setAttribute('viewBox', vb.join(' '));
    tpl.setAttribute('preserveAspectRatio', 'none');
    var all = tpl.querySelectorAll('*'), ids = {}, idAt = [], refs = [], styles = [], i, k;
    for (i = 0; i < all.length; i++) if (all[i].id) { ids[all[i].id] = true; idAt.push(i); }
    if (idAt.length) {
      for (i = 0; i < all.length; i++) {
        var el = all[i];
        if (el.localName === 'style') { if (el.textContent.indexOf('#') >= 0) styles.push(i); continue; }
        for (k = 0; k < el.attributes.length; k++) {
          var a = el.attributes[k], v = a.value;
          if (a.name === 'id' || v.indexOf('#') < 0) continue;
          if (v.indexOf('url(') >= 0 || (a.localName === 'href' && v.charAt(0) === '#')) refs.push([i, a.name]);
        }
      }
    }
    return { vb: vb, tpl: tpl, ids: ids, idAt: idAt, refs: refs, styles: styles };
  }

  function getArt(artId) {
    if (artId in artCache) return artCache[artId];
    var item = PJ.clipart.get(artId), art = null;
    if (item) {
      try { art = parseArt(item); } catch (e) { console.warn('[PJ.clipart] could not parse', artId, e); }
      artCache[artId] = art;   // an id that is not in the library yet is not cached: it can come later
    }
    return art;
  }

  /** A copy of the art with element ids (and the references to them) that are unique for this copy. */
  function instantiate(art) {
    var node = art.tpl.cloneNode(true);
    if (!art.idAt.length) return node;
    var suffix = '-pj' + (++instanceCount).toString(36);
    var all = node.querySelectorAll('*'), ids = art.ids;
    function swapUrl(m, q, id) { return ids[id] ? 'url(#' + id + suffix + ')' : m; }
    art.idAt.forEach(function (i) { all[i].setAttribute('id', all[i].getAttribute('id') + suffix); });
    art.refs.forEach(function (r) {
      var el = all[r[0]], v = el.getAttribute(r[1]);
      if (v.charAt(0) === '#') { if (ids[v.slice(1)]) el.setAttribute(r[1], v + suffix); }
      else el.setAttribute(r[1], v.replace(URL_REF, swapUrl));
    });
    art.styles.forEach(function (i) {
      all[i].textContent = all[i].textContent.replace(/#([A-Za-z_][\w-]*)/g, function (m, id) { return ids[id] ? m + suffix : m; });
    });
    return node;
  }

  PJ.types.register('clipart', {
    label: 'Clip Art',
    props: ['opacity', 'flipH', 'flipV'],
    keepAspect: true,
    minW: 8, minH: 8,
    defaults: function () { return { w: 200, h: 200, artId: '' }; },
    /** The size for a new object of this art: `longSide` px on its long side, with the aspect ratio of the viewBox. */
    size: function (artId, longSide) {
      var art = getArt(artId), L = longSide || 200;
      if (!art) return { w: L, h: L };
      var vw = art.vb[2], vh = art.vb[3];
      return vw >= vh ? { w: L, h: Math.round(L * vh / vw) } : { w: Math.round(L * vw / vh), h: L };
    },
    render: function (o) {
      var art = getArt(o.artId);
      if (!art) return null;   // the core draws a placeholder
      var node = instantiate(art);
      node.setAttribute('x', 0); node.setAttribute('y', 0);
      node.setAttribute('width', Math.max(0.01, o.w)); node.setAttribute('height', Math.max(0.01, o.h));
      node.setAttribute('pointer-events', 'none');
      return node;
    },
    // a new size needs no new copy of the art (the stage calls this during a resize)
    patchKeys: ['w', 'h'],
    patch: function (el, o) {
      if (!el || el.localName !== 'svg') return false;
      el.setAttribute('width', Math.max(0.01, o.w)); el.setAttribute('height', Math.max(0.01, o.h));
      return true;
    }
  });

  /* ================================== image ================================== */
  PJ.types.register('image', {
    label: 'Picture',
    props: ['stroke', 'shadow', 'opacity', 'flipH', 'flipV'],
    keepAspect: true,
    minW: 8, minH: 8,
    defaults: function () { return { w: 300, h: 200, src: '', stroke: null, shadow: null }; },
    render: function (o) {
      if (!o.src) return null;
      var g = U.svg('g');
      if (o.shadow) {
        var off = localOffset(o, o.shadow.dx || 0, o.shadow.dy || 0);
        g.appendChild(shadowOpacity(U.svg('rect', { class: 'pj-img-shadow', x: off.x, y: off.y, width: o.w, height: o.h, fill: o.shadow.color || '#808080' }), o.shadow));
      }
      var img = U.svg('image', { x: 0, y: 0, width: o.w, height: o.h, preserveAspectRatio: 'none', 'pointer-events': 'none' });
      img.setAttribute('href', o.src);
      g.appendChild(img);
      if (o.stroke && o.stroke.width) {
        var r = U.svg('rect', { x: 0, y: 0, width: o.w, height: o.h, fill: 'none' });
        paint.stroke(r, o.stroke);
        g.appendChild(r);
      }
      return g;
    },
    // size and rotation change in place: the picture data is not parsed again on each mouse move
    patchKeys: ['w', 'h', 'rot'],
    patch: function (el, o) {
      if (!el || el.localName !== 'g') return false;
      for (var c = el.firstChild; c; c = c.nextSibling) {
        if (c.localName !== 'rect' && c.localName !== 'image') continue;
        c.setAttribute('width', o.w); c.setAttribute('height', o.h);
        if (c.getAttribute('class') === 'pj-img-shadow' && o.shadow) {
          var off = localOffset(o, o.shadow.dx || 0, o.shadow.dy || 0);
          c.setAttribute('x', off.x); c.setAttribute('y', off.y);
        }
      }
      return true;
    }
  });
})();
