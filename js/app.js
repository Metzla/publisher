/*
 * PaperJam Publisher 2005 : boot sequence. This is the LAST script.
 *
 * Lifecycle events on PJ.bus:
 *   'app:init'   The DOM is ready and all scripts are loaded. Modules build their UI here.
 *   'app:ready'  Fonts are loaded and the UI exists. Modules can show welcome content here.
 */
(function () {
  'use strict';
  var PJ = window.PJ;
  var AUTOSAVE_KEY = 'paperjam.autosave.v1';

  function restore() {
    try {
      var raw = window.localStorage && localStorage.getItem(AUTOSAVE_KEY);
      if (raw) { PJ.doc.load(JSON.parse(raw)); return true; }
    } catch (e) { /* storage is blocked or the data is bad: start blank */ }
    return false;
  }

  var save = PJ.util.debounce(function () {
    try { localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(PJ.doc.get())); } catch (e) { /* ignore */ }
  }, 800);

  function boot() {
    PJ.bus.emit('app:init');
    var fontsReady = (PJ.fonts && PJ.fonts.ready) || Promise.resolve();
    fontsReady.then(function () {
      PJ.restored = restore();
      PJ.bus.on('doc:changed', function (e) { if (!e.transient) save(); });
      PJ.bus.emit('app:ready', { restored: PJ.restored });
      document.documentElement.classList.add('pj-ready');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
