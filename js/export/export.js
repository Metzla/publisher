/*
 * PaperJam Publisher 2005 : print, save as picture (PNG), save as PDF.
 *
 *   PJ.exporter.toCanvas({ dpi, transparent })        -> Promise<HTMLCanvasElement>
 *   PJ.exporter.toPNGBlob({ dpi, transparent })       -> Promise<Blob>
 *   PJ.exporter.toPDFBytes({ dpi, title })            -> Promise<Uint8Array>
 *   PJ.exporter.print()                               -> Promise, resolved when the print window closes
 *   PJ.exporter.pixelSize(dpi)                        -> { w, h, scale, limited }
 *
 * PNG and PDF: page SVG (PJ.render.svgString, fonts embedded) -> <img> -> canvas -> file.
 * Print: the page SVG itself goes to the printer, thus print output is vector.
 *
 * Commands: file.print, file.exportPNG, file.exportPDF.
 * Event: 'export:done' { kind: 'png' | 'pdf' | 'print' }, or 'export:failed' { kind } when nothing was saved or printed.
 *
 * The app can also run in a sandboxed frame of a host page. There a download link and window.print() do nothing.
 * Saving then uses the save API of the host (window.claude) if it has one, else the picture opens in a dialog.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util;
  var MAX_SIDE = 8192;          // canvas limit that all target browsers can handle
  var busy = false;
  var lastName = 'My Publication';

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function status(text) { if (PJ.ui && PJ.ui.status) PJ.ui.status(text); }
  function canExport() { return !!(PJ.render && PJ.render.pageSVG && PJ.render.svgString); }

  /** An error with a message that is good enough to show to the user. */
  function plainError(message) { var e = new Error(message); e.plain = true; return e; }

  function inFrame() { try { return window.self !== window.top; } catch (e) { return true; } }

  /** An error that the user already knows about. runJob shows no message for it. */
  function quietError(statusText) { var e = new Error(statusText); e.quiet = true; return e; }

  // The save API of the host page. The lookup can take long: an export never waits for it.
  var saver = null;
  function findSaver() {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') return;
      Promise.resolve(window.claude.use('downloads')).then(function (d) { saver = d && typeof d.save === 'function' ? d : null; }, function () {});
    } catch (e) { /* no host */ }
  }
  PJ.bus.on('app:ready', findSaver);

  /** Text that is still being typed on the page must be in the document before we draw it. */
  function finishTyping() {
    var s = PJ.stage;
    if (s && s.isEditingText && s.stopTextEdit && s.isEditingText()) s.stopTextEdit();
  }

  /* =====================================================================================
   * Page -> canvas
   * ===================================================================================== */
  function pixelSize(dpi) {
    var page = PJ.doc.page();
    var want = (dpi || PJ.DPI) / PJ.DPI;
    var scale = Math.min(want, MAX_SIDE / Math.max(page.w, page.h));
    return {
      w: Math.max(1, Math.round(page.w * scale)),
      h: Math.max(1, Math.round(page.h * scale)),
      scale: scale,
      limited: scale < want
    };
  }

  /** The plain white paper rectangle that the page SVG starts with, or null. */
  function findPaper(root, page) {
    var fill = page.fill;
    if (fill && fill.type === 'solid' && !/^(#fff|#ffffff|white)$/i.test(fill.color)) return null;
    var rects = root.getElementsByTagName('rect');
    for (var i = 0; i < rects.length; i++) {
      var r = rects[i];
      if (r.closest('defs, [data-id]')) continue;
      var white = /^(#fff|#ffffff|white)$/i.test(r.getAttribute('fill') || '');
      var full = parseFloat(r.getAttribute('width')) >= page.w && parseFloat(r.getAttribute('height')) >= page.h;
      return white && full ? r : null;      // only the first drawn rectangle can be the paper
    }
    return null;
  }

  /** Page SVG as text, at the target pixel size so that no browser scales up a small bitmap. */
  function sizedSVG(size, transparent) {
    var page = PJ.doc.page();
    var text = PJ.render.svgString({ forExport: true, embedFonts: true });
    // Characters that XML does not allow (they can come in with pasted text) and broken surrogate pairs.
    text = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
      .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g, function (m) { return m.length === 2 ? m : ''; });
    var xml = new DOMParser().parseFromString(text, 'image/svg+xml');
    var root = xml.documentElement;
    if (root.nodeName !== 'svg' || xml.getElementsByTagName('parsererror').length) throw new Error('The page SVG is not valid XML');
    if (!root.getAttribute('viewBox')) root.setAttribute('viewBox', '0 0 ' + page.w + ' ' + page.h);
    root.setAttribute('width', size.w);
    root.setAttribute('height', size.h);
    root.setAttribute('preserveAspectRatio', 'none');   // the pixel size is rounded: avoid a hairline at the edge
    if (transparent) {
      var paper = findPaper(root, page);
      if (paper) paper.parentNode.removeChild(paper);
    }
    return new XMLSerializer().serializeToString(root);
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('The browser could not draw the page SVG')); };
      img.src = src;
    });
  }

  async function toCanvas(opts) {
    opts = opts || {};
    if (!canExport()) throw plainError('The page cannot be drawn right now.');
    finishTyping();
    if (PJ.fonts && PJ.fonts.ready) await PJ.fonts.ready;
    var size = pixelSize(opts.dpi);
    // A data URL, not a blob URL: Safari taints the canvas for an SVG from a blob URL.
    var img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sizedSVG(size, opts.transparent)));
    if (img.decode) { try { await img.decode(); } catch (e) { /* some browsers refuse decode() for SVG: onload is enough */ } }

    var canvas = document.createElement('canvas');
    canvas.width = size.w;
    canvas.height = size.h;
    var ctx = canvas.getContext('2d');
    if (!ctx) throw plainError('There is not enough memory for a picture of this size. Try a lower quality.');
    function draw() {
      ctx.clearRect(0, 0, size.w, size.h);
      if (!opts.transparent) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size.w, size.h); }
      ctx.drawImage(img, 0, 0, size.w, size.h);
    }
    // The first draw can start the load of the embedded fonts and pictures instead of showing them.
    // Thus: draw, give the browser time, and draw again.
    draw();
    await wait(150);
    draw();
    return canvas;
  }

  /* =====================================================================================
   * PNG
   * ===================================================================================== */
  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
      c ^= bytes[i];
      for (var k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1;
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /** The pHYs chunk: tells other programs the resolution, so that the picture opens at the page size. */
  function physChunk(dpi) {
    var chunk = new Uint8Array(21), v = new DataView(chunk.buffer), ppm = Math.round(dpi / 0.0254);
    v.setUint32(0, 9);
    chunk.set([0x70, 0x48, 0x59, 0x73], 4);
    v.setUint32(8, ppm);
    v.setUint32(12, ppm);
    chunk[16] = 1;
    v.setUint32(17, crc32(chunk.subarray(4, 17)));
    return chunk;
  }

  async function toPNGBlob(opts) {
    opts = opts || {};
    var canvas = await toCanvas(opts);
    var blob = await new Promise(function (resolve) { canvas.toBlob(resolve, 'image/png'); });
    if (!blob) throw plainError('There is not enough memory for a picture of this size. Try a lower quality.');
    var IHDR_END = 33;          // 8 byte signature + 25 byte IHDR chunk, always first
    return new Blob([blob.slice(0, IHDR_END), physChunk(pixelSize(opts.dpi).scale * PJ.DPI), blob.slice(IHDR_END)], { type: 'image/png' });
  }

  /* =====================================================================================
   * PDF: one page, one full-page JPEG
   * ===================================================================================== */
  function ascii(s) {
    var b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  /** PDF text string in UTF-16BE hex, thus any title is safe. */
  function pdfText(s) {
    var hex = 'FEFF';
    for (var i = 0; i < s.length; i++) hex += ('000' + s.charCodeAt(i).toString(16)).slice(-4).toUpperCase();
    return '<' + hex + '>';
  }

  function pdfDate(d) {
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return '(D:' + d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z)';
  }

  /** jpeg: { bytes, w, h } in pixels. page: { w, h } in points. */
  function buildPDF(jpeg, page, title) {
    var parts = [], length = 0, offsets = [];
    function put(data) {
      var b = typeof data === 'string' ? ascii(data) : data;
      parts.push(b);
      length += b.length;
    }
    function object(n, dict, stream) {
      offsets[n] = length;
      put(n + ' 0 obj\n' + dict + '\n');
      if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); }
      put('endobj\n');
    }
    var w = U.round(page.w, 3), h = U.round(page.h, 3);
    var content = ascii('q\n' + w + ' 0 0 ' + h + ' 0 0 cm\n/Im0 Do\nQ');

    put('%PDF-1.4\n');
    put(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));    // marks the file as binary
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    object(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + w + ' ' + h + '] ' +
      '/Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>');
    object(4, '<< /Length ' + content.length + ' >>', content);
    object(5, '<< /Type /XObject /Subtype /Image /Width ' + jpeg.w + ' /Height ' + jpeg.h +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.bytes.length + ' >>', jpeg.bytes);
    object(6, '<< /Title ' + pdfText(title) + ' /Creator ' + pdfText(PJ.APP_NAME) + ' /Producer ' + pdfText(PJ.APP_NAME) +
      ' /CreationDate ' + pdfDate(new Date()) + ' >>');

    var xref = length;
    var table = 'xref\n0 7\n0000000000 65535 f \n';
    for (var n = 1; n <= 6; n++) table += ('000000000' + offsets[n]).slice(-10) + ' 00000 n \n';
    put(table + 'trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');

    var out = new Uint8Array(length), at = 0;
    parts.forEach(function (b) { out.set(b, at); at += b.length; });
    return out;
  }

  async function toPDFBytes(opts) {
    opts = opts || {};
    var page = PJ.doc.page();
    var points = { w: page.w * 72 / PJ.DPI, h: page.h * 72 / PJ.DPI };
    var canvas = await toCanvas({ dpi: opts.dpi || 150 });
    var url = canvas.toDataURL('image/jpeg', 0.92);
    if (url.indexOf('data:image/jpeg') !== 0) throw plainError('There is not enough memory for a page of this quality. Try a lower quality.');
    var jpeg = ascii(atob(url.slice(url.indexOf(',') + 1)));
    return buildPDF({ bytes: jpeg, w: canvas.width, h: canvas.height }, points, opts.title || lastName);
  }

  /* =====================================================================================
   * Print
   * ===================================================================================== */
  var job = null;       // { nodes: [...], timer, done }

  /**
   * Give all ids in the print copy a prefix. The page on the screen has the same ids, it comes first in the
   * document, and it is display:none in print. Chrome then finds the hidden gradient and paints nothing.
   */
  function isolateIds(svg) {
    var ids = {}, count = 0;
    svg.querySelectorAll('[id]').forEach(function (e) { ids[e.id] = 'pjx-' + e.id; e.id = ids[e.id]; count++; });
    if (!count) return;
    function urls(text) {
      return text.replace(/url\(\s*(["']?)#([^"')]+)\1\s*\)/g, function (all, q, id) { return ids[id] ? 'url(#' + ids[id] + ')' : all; });
    }
    svg.querySelectorAll('*').forEach(function (e) {
      for (var i = 0; i < e.attributes.length; i++) {
        var a = e.attributes[i], v = a.value;
        if (a.localName === 'href') { if (v.charAt(0) === '#' && ids[v.slice(1)]) a.value = '#' + ids[v.slice(1)]; }
        else if (v.indexOf('url(') >= 0) a.value = urls(v);
      }
      if (e.localName === 'style' && e.textContent.indexOf('url(#') >= 0) e.textContent = urls(e.textContent);
    });
  }

  /** CSS length of a page side. A4 in whole pixels is a bit too small: use the true size, or a white hairline shows. */
  function paperLength(px) {
    if (px === 794) return '210.23mm';      // 595.92 pt, the A4 width that Chrome gives to the printer
    if (px === 1123) return '297.01mm';     // 841.92 pt
    return U.round(px / PJ.DPI, 4) + 'in';
  }

  /** Put the print copy of the page in the document. Synchronous, so that it also works in 'beforeprint'. */
  function preparePrint() {
    cleanPrint();
    finishTyping();
    var page = PJ.doc.page();
    var w = paperLength(page.w), h = paperLength(page.h);
    var svg = PJ.render.pageSVG({ forExport: true });
    if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', '0 0 ' + page.w + ' ' + page.h);
    svg.setAttribute('preserveAspectRatio', 'none');
    isolateIds(svg);
    var holder = U.el('div', { class: 'pj-ex-print', 'aria-hidden': 'true' });
    holder.appendChild(svg);
    var style = U.el('style', { text:
      '@page { size: ' + w + ' ' + h + '; margin: 0; }\n' +
      '@media print { html, body, .pj-ex-print { width: ' + w + ' !important; height: ' + h + ' !important; } }' });
    document.head.appendChild(style);
    document.body.appendChild(holder);
    document.documentElement.classList.add('pj-ex-printing');
    job = { nodes: [style, holder] };
    return svg;
  }

  function cleanPrint() {
    if (!job) return;
    var j = job;
    job = null;
    clearTimeout(j.timer);
    j.nodes.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    document.documentElement.classList.remove('pj-ex-printing');
    if (j.done) j.done();
  }

  var printStarted = false;
  function noPrinting() {
    PJ.ui.alert('Printing is not available in this window. ' + (saver ? 'Use File, Save as PDF or Save as Picture, then open that file and print it.'
      : 'Use File, Save as Picture, then open the picture and print it.'), { title: 'Print', icon: 'warning' });
    return quietError('Printing is not available in this window');
  }

  async function print() {
    if (!canExport()) throw plainError('The page cannot be printed right now.');
    if (PJ.fonts && PJ.fonts.ready) await PJ.fonts.ready;
    var svg = preparePrint();
    var mine = job;
    var finished = new Promise(function (resolve) { mine.done = resolve; });
    try {
      // Pictures load in the background, also from a data URL. The printer must not get an empty frame.
      var pictures = [].map.call(svg.querySelectorAll('image'), function (im) {
        var src = im.getAttribute('href') || im.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
        return src ? loadImage(src).catch(function () {}) : null;
      });
      await Promise.race([Promise.all(pictures), wait(5000)]);
      await wait(50);
      if (job !== mine) return finished;
      printStarted = false;
      if (inFrame()) {
        // A sandboxed frame ignores print() without an error. A print window always starts with 'beforeprint'.
        try { window.print(); } catch (e) { throw noPrinting(); }
        for (var i = 0; i < 10 && !printStarted; i++) await wait(100);
        if (!printStarted) throw noPrinting();
      } else window.print();
    } catch (e) {
      cleanPrint();
      throw e;
    }
    // 'afterprint' normally cleans up. This is for browsers that never send it.
    if (job === mine) mine.timer = setTimeout(cleanPrint, 60000);
    return finished;
  }

  // The Print item in the browser's own menu gives the page too, not a picture of the program window.
  window.addEventListener('beforeprint', function () {
    printStarted = true;
    if (job || !canExport()) return;
    try { preparePrint(); } catch (e) { console.error('[PJ.exporter] print preparation failed', e); cleanPrint(); }
  });
  window.addEventListener('afterprint', cleanPrint);

  /* =====================================================================================
   * Dialogs and commands
   * ===================================================================================== */
  function cleanFileName(name, ext) {
    name = String(name).replace(/[\u0000-\u001f\\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
    if (name.toLowerCase().slice(-ext.length) === ext) name = name.slice(0, -ext.length);
    return name.replace(/^[. ]+|[. ]+$/g, '').slice(0, 120) || 'My Publication';
  }

  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = U.el('a', { href: url, download: filename, style: { display: 'none' } });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  /**
   * Give the finished file to the user: the save API of the host, a normal download, or a picture in a dialog.
   * makePicture() -> Promise<Blob>, used when the file itself cannot be saved.
   */
  async function deliver(blob, filename, makePicture) {
    if (saver) {
      try {
        await saver.save({ filename: filename, data: blob });
        return;
      } catch (e) {
        var code = e && e.code;
        if (code === 'declined') throw quietError('Not saved');
        if (code === 'rate_limited') throw plainError('The window is still busy with an earlier save. Wait a moment and try again.');
        // any other answer: saving does not work here
      }
    } else if (!inFrame()) {
      download(blob, filename);
      return;
    }
    await showPicture(makePicture ? await makePicture() : blob, !!makePicture);
    throw quietError(makePicture ? 'The PDF was not saved' : 'Right-click the picture to save it');
  }

  /** The way out when no file can be saved: the browser itself can save a picture. */
  async function showPicture(blob, isPDF) {
    var url = await new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
      r.readAsDataURL(blob);
    });
    var img = U.el('img', { class: 'pj-ex-result pj-native-menu', src: url, alt: 'Your page' });
    // The dialog takes its position from its height, thus the picture must have its size first.
    try { await img.decode(); } catch (e) { /* it shows when it is ready */ }
    PJ.ui.dialog({
      title: 'Your Picture', width: 480, className: 'pj-ex-dialog',
      body: U.el('div', { class: 'pj-col pj-ex-body' }, [
        isPDF ? U.el('div', { text: 'The PDF file cannot be saved from this window. Here is your page as a PNG picture instead. You can save it and print it.' }) : null,
        U.el('b', { text: 'Right-click the picture and choose Save Image As.' }),
        U.el('div', { class: 'pj-sunken pj-ex-resultbox' }, [img])
      ]),
      buttons: [{ label: 'Close', value: true, primary: true, cancel: true }]
    });
  }

  /** Run one job: no second job at the same time, plain error messages, the event after success. */
  async function runJob(kind, startText, doneText, fn) {
    if (busy) return;
    busy = true;
    status(startText);
    try {
      await wait(30);          // let the status bar paint before the heavy work
      await fn();
      status(doneText);
      PJ.bus.emit('export:done', { kind: kind });
    } catch (e) {
      PJ.bus.emit('export:failed', { kind: kind });
      if (e && e.quiet) { status(e.message); return; }
      if (!e || !e.plain) console.error('[PJ.exporter] ' + kind + ' failed', e);
      status('Ready');
      var what = { png: 'The picture was not saved.', pdf: 'The PDF was not saved.', print: 'The page was not printed.' }[kind];
      if (PJ.ui) PJ.ui.alert(what + ' ' + (e && e.plain ? e.message : 'Something on the page could not be drawn.'), { icon: 'error' });
    } finally {
      busy = false;
    }
  }

  /** o: { title, ext, choices: [[dpi, label]], dpi, transparent } -> Promise<{ name, dpi, transparent } | null> */
  function saveDialog(o) {
    var group = U.uid('pj-ex-quality');
    var name = U.el('input', { type: 'text', class: 'pj-input pj-ex-name', value: lastName, maxlength: 120, id: group + '-name' });
    var radios = o.choices.map(function (c) {
      return U.el('input', { type: 'radio', name: group, value: c[0], checked: c[0] === o.dpi, onchange: refresh });
    });
    var clear = o.transparent && U.el('input', { type: 'checkbox', class: 'pj-ex-clear' });
    var size = U.el('div', { class: 'pj-ex-size' });
    var note = U.el('div', { class: 'pj-ex-note' });

    function dpi() { return +radios.filter(function (r) { return r.checked; })[0].value; }
    function refresh() {
      var s = pixelSize(dpi()), page = PJ.doc.page();
      size.textContent = (o.transparent ? 'Picture size: ' : 'Page size: ' + (page.w / PJ.DPI).toFixed(2) + ' x ' + (page.h / PJ.DPI).toFixed(2) + ' in, ') +
        s.w + ' x ' + s.h + ' pixels';
      note.textContent = s.limited ? 'This page is very large. The long side is limited to ' + MAX_SIDE + ' pixels.' : '';
    }

    var body = U.el('div', { class: 'pj-col pj-ex-body' }, [
      U.el('div', { class: 'pj-row' }, [
        U.el('label', { class: 'pj-label', for: group + '-name', text: 'File name:' }), name, U.el('span', { class: 'pj-label', text: o.ext })
      ]),
      U.el('fieldset', { class: 'pj-group' }, [U.el('legend', { text: 'Quality' })].concat(o.choices.map(function (c, i) {
        return U.el('label', { class: 'pj-ex-choice' }, [radios[i], c[1]]);
      }))),
      clear && U.el('label', { class: 'pj-check' }, [clear, 'Transparent background']),
      size, note
    ]);
    refresh();
    return PJ.ui.dialog({
      title: o.title, body: body, width: 360, className: 'pj-ex-dialog',
      buttons: [{ label: 'Save', value: 'save', primary: true }, { label: 'Cancel', value: null, cancel: true }],
      onShow: function () { setTimeout(function () { name.focus(); name.select(); }, 0); }
    }).result.then(function (v) {
      if (v !== 'save') return null;
      lastName = cleanFileName(name.value, o.ext);
      return { name: lastName, dpi: dpi(), transparent: !!(clear && clear.checked) };
    });
  }

  var SCREEN = [96, 'Screen (96 dpi)'], GOOD = [150, 'Good (150 dpi)'], PRINT = [300, 'Print (300 dpi)'];

  async function exportPNG() {
    var o = await saveDialog({ title: 'Save as Picture', ext: '.png', choices: [SCREEN, GOOD, PRINT], dpi: 150, transparent: true });
    if (!o) return;
    await runJob('png', 'Saving picture...', 'Saved ' + o.name + '.png', async function () {
      await deliver(await toPNGBlob(o), o.name + '.png');
    });
  }

  async function exportPDF() {
    var o = await saveDialog({ title: 'Save as PDF', ext: '.pdf', choices: [GOOD, PRINT], dpi: 150 });
    if (!o) return;
    await runJob('pdf', 'Saving PDF...', 'Saved ' + o.name + '.pdf', async function () {
      var pdf = new Blob([await toPDFBytes({ dpi: o.dpi, title: o.name })], { type: 'application/pdf' });
      await deliver(pdf, o.name + '.pdf', function () { return toPNGBlob({ dpi: o.dpi }); });
    });
  }

  PJ.exporter = { toCanvas: toCanvas, toPNGBlob: toPNGBlob, toPDFBytes: toPDFBytes, print: print, pixelSize: pixelSize };

  PJ.commands.register('file.print', {
    label: 'Print...', shortcut: 'Ctrl+P', whileTyping: true, icon: 'print', enabled: canExport,
    run: function () { runJob('print', 'Printing...', 'Ready', print); }
  });
  PJ.commands.register('file.exportPNG', { label: 'Save as Picture (PNG)...', icon: 'export-png', enabled: canExport, run: function () { exportPNG(); } });
  PJ.commands.register('file.exportPDF', { label: 'Save as PDF...', icon: 'export-pdf', enabled: canExport, run: function () { exportPDF(); } });
})();
