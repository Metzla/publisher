/*
 * PaperJam Publisher 2005 : the in-place text editor of the stage.
 *
 * A <textarea> exactly over the text of the object: the same font, size, color, alignment, line height,
 * padding, rotation, and zoom as the SVG text, thus the text does not jump when edit mode starts or ends.
 * The SVG text of the object is hidden while the editor is open (env.editing).
 *
 * Each key stroke goes to the document as a transient change. PJ.stage.stopTextEdit() commits ONE undo
 * step ("Typing"). Format commands change the document as always, and the editor follows 'doc:changed'.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util, bus = PJ.bus;
  var st = PJ.stage._, fn = st.fn;
  var box = null, ta = null;

  var KEY_COMMANDS = {
    b: 'format.bold', i: 'format.italic', u: 'format.underline',
    l: 'format.alignLeft', e: 'format.alignCenter', r: 'format.alignRight', j: 'format.alignJustify',
    ']': 'format.grow', '[': 'format.shrink'
  };

  function ensure() {
    if (box) return;
    ta = U.el('textarea', { class: 'pj-textedit-area', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', wrap: 'soft', rows: '1',
      'aria-label': 'Text of the selected object' });
    ta.style.boxSizing = 'content-box';   // the window style sheet sets border-box on all elements
    box = U.el('div', { class: 'pj-textedit' }, [ta]);
    ta.addEventListener('input', onInput);
    ta.addEventListener('keydown', onKeyDown);
    ta.addEventListener('paste', onPaste);
    box.addEventListener('pointerdown', function (e) {
      if (e.target !== box) return;
      // a click in the box but not on a text line: put the caret at the end
      e.preventDefault();
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
    box.addEventListener('mousedown', function (e) { if (e.target === box) e.preventDefault(); });
  }

  function current() { return st.editing ? PJ.doc.byId(st.editing) : null; }

  /** Put the editor over the object and copy the text format. */
  function place() {
    var o = current();
    if (!o || !box) return;
    var T = PJ.textbox, z = st.zoom, r = T.rect(o);
    var s = box.style;
    s.left = (st.pageLeft + o.x * z) + 'px';
    s.top = (st.pageTop + o.y * z) + 'px';
    s.width = o.w + 'px';
    s.height = o.h + 'px';
    s.transform = 'scale(' + z + ') translate(' + o.w / 2 + 'px,' + o.h / 2 + 'px) rotate(' + (o.rot || 0) + 'deg) translate(' + (-o.w / 2) + 'px,' + (-o.h / 2) + 'px)';
    var t = ta.style;
    // Room around the text lines for the parts of letters that go past the line box (italic letters, script
    // swashes, long tails): a textarea cuts its content at the padding edge. The text itself does not move.
    var padX = Math.ceil(T.fontPx(o) * 0.35), padY = Math.ceil(T.fontPx(o) * 0.3);
    t.padding = padY + 'px ' + padX + 'px';
    t.left = (r.x - padX) + 'px';
    t.width = r.w + 'px';
    t.fontFamily = T.fontFamily(o);
    t.fontSize = T.fontPx(o) + 'px';
    t.fontWeight = o.bold ? 'bold' : 'normal';
    t.fontStyle = o.italic ? 'italic' : 'normal';
    t.textDecoration = 'none';
    t.textDecorationThickness = ''; t.textUnderlineOffset = ''; t.textDecorationSkipInk = '';
    if (o.underline) T.underlineCSS(o).split(';').forEach(function (rule) {
      var kv = rule.split(':');
      t.setProperty(kv[0], kv[1]);
    });
    t.color = o.color || '#000000';
    t.caretColor = o.color || '#000000';
    t.textAlign = o.align || (o.type === 'shape' ? 'center' : 'left');
    t.lineHeight = String(T.lineHeight(o));
    // height and vertical position
    var L = T.layout({ type: o.type, text: ta.value, font: o.font, size: o.size, bold: o.bold, italic: o.italic, lineHeight: o.lineHeight }, r.w);
    var valign = o.valign || (o.type === 'shape' ? 'middle' : 'top');
    var top = r.y;
    if (valign === 'middle') top = r.y + (r.h - L.height) / 2;
    else if (valign === 'bottom') top = r.y + r.h - L.height;
    t.top = U.round(top - padY, 2) + 'px';
    t.height = '0px';
    t.height = Math.max(ta.scrollHeight - 2 * padY, Math.ceil(L.height)) + 2 + 'px';
  }

  /**
   * Is this mouse event a click for the text editor? The textarea is a little bigger than the object
   * (see the padding in place()): a click on the part outside the object frame belongs to the page.
   */
  function ownsEvent(e) {
    if (!st.editing || !box || !box.contains(e.target)) return false;
    var o = current();
    if (!o || e.target === box) return true;
    var p = PJ.stage.clientToPage({ x: e.clientX, y: e.clientY });
    var q = U.rotatePoint(p.x, p.y, o.x + o.w / 2, o.y + o.h / 2, -(o.rot || 0));
    return q.x >= o.x && q.x <= o.x + o.w && q.y >= o.y && q.y <= o.y + o.h;
  }
  fn.editorOwns = ownsEvent;

  // After a pause in the typing, the text so far becomes an undo step. The autosave only keeps finished
  // steps: without this, a reload of the page in the middle of a long text loses all of it.
  var commitSoon = U.debounce(function () {
    if (st.editing && !(PJ.stage.isDragging && PJ.stage.isDragging())) PJ.doc.commit('Typing');
  }, 1500);

  function onInput() {
    var o = current();
    if (!o) return;
    if ((o.text || '') !== ta.value) { PJ.doc.update(o.id, { text: ta.value }, { transient: true, label: 'Typing' }); commitSoon(); }
    else place();
  }

  /** Text from the clipboard can hold tabs and control characters that the page can not draw: take them out. */
  function onPaste(e) {
    var data = e.clipboardData, raw = data ? data.getData('text/plain') : '';
    if (!raw) return;
    var text = PJ.textbox.clean(raw);
    if (text === raw.replace(/\r\n?/g, '\n')) return;      // nothing to repair: the browser does the paste
    e.preventDefault();
    var done = false;
    try { done = document.execCommand('insertText', false, text); } catch (err) { done = false; }   // keeps the undo of the field
    if (!done) { ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end'); onInput(); }
  }

  function onKeyDown(e) {
    var mod = (e.ctrlKey || e.metaKey) && !e.altKey;
    if (mod && !e.shiftKey && KEY_COMMANDS[e.key.toLowerCase()]) {
      e.preventDefault();
      PJ.commands.run(KEY_COMMANDS[e.key.toLowerCase()]);
      return;
    }
    if (e.key === 'Tab' && !mod && !e.altKey) {
      e.preventDefault();
      ta.setRangeText('    ', ta.selectionStart, ta.selectionEnd, 'end');
      onInput();
    }
  }

  function start(id, opts) {
    opts = opts || {};
    var o = PJ.doc.byId(id);
    if (!st.built || !o || !fn.canEditText(o) || !PJ.textbox) return false;
    if (st.editing === id) { ta.focus({ preventScroll: true }); return true; }
    if (st.editing) stop();
    if (st.tool !== 'select') PJ.stage.setTool('select');
    ensure();
    PJ.sel.set([id]);
    st.editing = id;
    st.editorEl = box;
    ta.value = o.text || '';
    st.inner.insertBefore(box, st.overlay);
    place();
    fn.updateIds([id]);
    fn.drawOverlay();
    ta.focus({ preventScroll: true });
    if (opts.selectAll) ta.select();
    else ta.setSelectionRange(ta.value.length, ta.value.length);
    if (opts.insert) {
      ta.setRangeText(opts.insert, ta.selectionStart, ta.selectionEnd, 'end');
      onInput();
    }
    bus.emit('textedit:start', { id: id });
    return true;
  }

  function close() {
    var id = st.editing;
    st.editing = null;
    st.editorEl = null;
    if (box && box.parentNode) box.parentNode.removeChild(box);
    return id;
  }

  function stop() {
    if (!st.editing) return;
    var o = current();
    if (o && (o.text || '') !== ta.value) PJ.doc.update(o.id, { text: ta.value }, { transient: true, label: 'Typing' });
    var id = close();
    PJ.doc.commit('Typing');
    fn.updateIds([id]);
    fn.drawOverlay();
    bus.emit('textedit:stop', { id: id });
  }

  /** The object is gone (delete, undo): leave edit mode with no commit. */
  function abort() {
    var id = close();
    fn.drawOverlay();
    bus.emit('textedit:stop', { id: id });
  }

  PJ.stage.startTextEdit = start;
  PJ.stage.stopTextEdit = stop;
  PJ.stage.isEditingText = function () { return !!st.editing; };
  PJ.stage.editingId = function () { return st.editing; };

  bus.on('doc:changed', function () {
    if (!st.editing) return;
    var o = current();
    if (!o || !fn.canEditText(o)) { abort(); return; }
    if ((o.text || '') !== ta.value) ta.value = o.text || '';
    place();
  });
  bus.on('sel:changed', function (e) {
    if (st.editing && (e.ids.length !== 1 || e.ids[0] !== st.editing)) stop();
  });
  bus.on('zoom:changed', place);
  bus.on('stage:layout', place);

  function isField(t) {
    return !!(t && t.tagName && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable));
  }
  // a toolbar button takes the focus: give it back to the editor after the command
  bus.on('command:run', function () {
    if (!st.editing) return;
    setTimeout(function () {
      if (!st.editing || document.body.classList.contains('pj-modal-open')) return;
      var a = document.activeElement;
      if (a !== ta && !isField(a)) ta.focus({ preventScroll: true });
    }, 0);
  });
})();
