/*
 * PaperJam Publisher 2005 : hidden jokes. None of them change the document.
 *   - up up down down left right left right b a : rainbow mode for 10 seconds
 *   - the first File, Print of a session: "Paper jam in Tray 2"
 *   - type "clippy", "flip", or "xyzzy" outside a text field
 *   - big bright Comic Neue text; "asdf" or "lorem ipsum" as text
 * More are in assistant.js: Friday greeting, shaking Flip, poking Flip many times, 144 point text.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util, A = PJ.assistant;
  var KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  var recent = [], typed = '', rainbowTimer = 0;

  function inField(t) {
    return !!(t && t.tagName && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) ||
      !!(PJ.stage && PJ.stage.isEditingText && PJ.stage.isEditingText());
  }

  /* ---------- rainbow mode ---------- */
  function rainbow() {
    document.body.classList.add('pj-rainbow');
    clearTimeout(rainbowTimer);
    rainbowTimer = setTimeout(function () { document.body.classList.remove('pj-rainbow'); }, 10000);
    PJ.sound.play('tada');
    A.animate('cheer');
    A.say('RAINBOW MODE! You found the secret code. Extra lives are not included.', { timeout: 9000 });
    [2300, 4600, 6900].forEach(function (ms) { setTimeout(function () { if (document.body.classList.contains('pj-rainbow')) A.animate('cheer'); }, ms); });
  }

  /* ---------- secret words ---------- */
  var WORDS = {
    clippy: function () {
      A.animate('surprised');
      A.say('Who? I am Flip. I hold 1.44 megabytes, I have my own shoes, and I have never once been bent.');
    },
    flip: function () { PJ.sound.play('whoosh'); A.animate('flip'); },
    xyzzy: function () { A.animate('think'); A.say('Nothing happens. But it was very brave of you to try.'); }
  };

  window.addEventListener('keydown', function (e) {
    if (inField(e.target) || e.ctrlKey || e.metaKey || e.altKey || !e.key) { recent = []; typed = ''; return; }
    if (document.body.classList.contains('pj-modal-open')) return;
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    recent.push(k);
    if (recent.length > KONAMI.length) recent.shift();
    // With a shape selected, a letter key starts text editing. The last two keys of the code must not do that.
    var tail = recent.slice(k === 'b' ? -9 : -10).join();
    if ((k === 'b' && tail === KONAMI.slice(0, 9).join()) || (k === 'a' && tail === KONAMI.join())) { e.preventDefault(); e.stopImmediatePropagation(); }
    if (recent.join() === KONAMI.join()) { recent = []; rainbow(); return; }
    if (k.length !== 1) { if (k !== 'Shift') typed = ''; return; }
    typed = (typed + k).slice(-12);
    Object.keys(WORDS).forEach(function (w) { if (typed.slice(-w.length) === w) { typed = ''; WORDS[w](); } });
  }, true);

  /* ---------- paper jam in tray 2 ---------- */
  var jamDone = false;
  function jamArt() {
    return '<svg width="58" height="54" viewBox="0 0 58 54" aria-hidden="true"><g stroke="#14224f" stroke-width="2" stroke-linejoin="round">' +
      '<path d="M16 22L13 12L20 14L18 5L27 8L33 3L36 9L44 6L42 22Z" fill="#fff"/><path d="M21 17l5-5 4 5 6-6" fill="none" stroke="#8d9ab8" stroke-width="1.6"/>' +
      '<path d="M7 21H51Q54 21 54 24V42H4V24Q4 21 7 21Z" fill="#d8dce6"/><path d="M4 32H54V44Q54 47 51 47H7Q4 47 4 44Z" fill="#aab2c4"/>' +
      '<path d="M13 37H45V50H13Z" fill="#fff"/></g><circle cx="46" cy="27" r="2.6" fill="#ff3b30" stroke="#14224f"/><path d="M10 27H24" stroke="#14224f" stroke-width="2"/></svg>';
  }
  function jam() {
    // The real print has already started and does not wait for this. Both buttons only close the joke.
    PJ.sound.play('error');
    A.animate('surprised');
    var auto, dlg = PJ.ui.dialog({
      title: 'Printer Status', width: 340, className: 'pj-jam-dialog',
      body: U.el('div', { class: 'pj-jam' , html: jamArt() + '<div><p><b>Paper jam in Tray 2.</b></p><p>Open Door B, remove the crumpled field trip form, and close Door B.</p></div>' }),
      buttons: [{ label: 'Open Door B', value: 'door' }, { label: 'Just kidding, print it', value: 'print', primary: true, cancel: true }],
      onClose: function () { clearTimeout(auto); }
    });
    auto = setTimeout(function () { dlg.close('print'); }, 15000);
    dlg.result.then(function (v) {
      A.animate('print');
      A.remark('jamreply', v === 'door' ? 'You opened Door B. Behind it was Door C. Your page is fine, I promise.' : 'Just a joke. There is no Tray 2. Your page is fine.', { force: true, delay: 200 });
    });
  }
  PJ.bus.on('command:run', function (e) {
    if (e.id !== 'file.print' || jamDone) return;
    jamDone = true;
    // Wait until the real print job is done and no dialog is open.
    var printed = !PJ.exporter, off = PJ.bus.on('export:done', function (d) { if (d && d.kind === 'print') { printed = true; off(); } });
    // Printing did not work here: no joke about it.
    var stop = PJ.bus.on('export:failed', function (d) { if (d && d.kind === 'print') { clearInterval(t); off(); stop(); } });
    var calm = 0, started = Date.now();
    var t = setInterval(function () {
      if (Date.now() - started > 120000) { clearInterval(t); off(); return; }
      calm = (!printed && Date.now() - started < 20000) || document.body.classList.contains('pj-modal-open') || !document.hasFocus() ? 0 : calm + 1;
      if (calm < 4) return;
      clearInterval(t);
      A.markFired('jam');
      if (PJ.ui && PJ.ui.dialog) jam();
    }, 300);
  });

  /* ---------- text that Flip likes ---------- */
  function isBright(hex) {
    var m = /^#([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return false;
    var n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, hi = Math.max(r, g, b), lo = Math.min(r, g, b);
    return hi >= 200 && (hi - lo) / hi > 0.6;
  }
  PJ.bus.on('app:ready', function () {
    PJ.bus.on('doc:changed', function (e) {
      if (e.transient || (e.kind !== 'add' && e.kind !== 'update')) return;
      e.ids.map(PJ.doc.byId).forEach(function (o) {
        if (!o || !(o.type === 'text' || o.type === 'shape')) return;
        var text = String(o.text || '').trim();
        if (o.type === 'text' && o.font === 'Comic Neue' && o.size >= 72 && isBright(o.color)) {
          A.remark('comic', 'YES. Huge, bright, friendly letters. This is what computers were invented for.', { anim: 'cheer', force: true });
        } else if (/^(asdf|asdfjkl;?|asdfasdf)$/i.test(text)) {
          A.remark('asdf', 'asdf: the four letters every great page starts with. Your typing teacher would be proud.', { anim: 'look' });
        } else if (/^lorem ipsum/i.test(text)) {
          A.remark('lorem', 'I took one semester of Latin. This says "write something here later".', { anim: 'think' });
        }
      });
    });
  });
})();
