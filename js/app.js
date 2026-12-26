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

  var touched = false;

  function load(json) {
    if (!json) return false;
    try { PJ.doc.load(json); return true; } catch (e) { return false; }
  }

  /**
   * A host page can reload the app (window.claude.hot) and give back the document that was open.
   * Promise<document JSON | null>. It waits for the host for a short time only.
   */
  function hotDoc() {
    return new Promise(function (resolve) {
      var waiting = true;
      function done(data) {
        var doc = (data && data.doc) || null;
        if (waiting) { waiting = false; resolve(doc); }
        else if (doc && !touched) load(doc);          // late answer: only if the user has not started yet
      }
      try {
        var hot = window.claude && window.claude.hot;
        if (hot && hot.data && hot.data.doc) done(hot.data);
        else if (hot && typeof hot.ready === 'function') { hot.ready(done); setTimeout(done, 1500); }
        else done();
      } catch (e) { done(); }
    });
  }

  function restore() {
    try {
      var raw = window.localStorage && localStorage.getItem(AUTOSAVE_KEY);
      if (raw) { PJ.doc.load(JSON.parse(raw)); return true; }
    } catch (e) { /* storage is blocked or the data is bad: start blank */ }
    return false;
  }

  function saveNow() {
    try { localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(PJ.doc.get())); } catch (e) { /* ignore */ }
  }
  var save = PJ.util.debounce(saveNow, 800);
  // Do not lose the last change when the tab closes or goes to the background.
  window.addEventListener('pagehide', function () { if (touched) saveNow(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && touched) saveNow(); });

  /**
   * On a host page that offers its own Share, Comment, and People buttons (as custom elements),
   * put them at the right side of the title bar, before the window buttons. They show nothing
   * where the host does not offer them, and the plain app (no host) never adds them.
   */
  function hostButtons() {
    try {
      if (!window.claude || !document.getElementById('pj-titlebar')) return;
      var box = document.createElement('div');
      box.id = 'pj-hostbar';
      box.style.cssText = 'position:fixed;top:3px;right:84px;z-index:6;display:flex;gap:4px;align-items:center;' +
        '--claude-color:#ffffff;--claude-background:transparent;--claude-height:22px;--claude-radius:3px;' +
        '--claude-font-family:Tahoma,"Segoe UI",Verdana,sans-serif;';
      ['claude-people', 'claude-comment', 'claude-share'].forEach(function (tag) { box.appendChild(document.createElement(tag)); });
      document.body.appendChild(box);
    } catch (e) { /* no host buttons */ }
  }

  function boot() {
    PJ.bus.emit('app:init');
    hostButtons();
    var fontsReady = (PJ.fonts && PJ.fonts.ready) || Promise.resolve();
    Promise.all([fontsReady, hotDoc()]).then(function (r) {
      PJ.restored = load(r[1]) || restore();
      PJ.bus.on('doc:changed', function (e) { if (!e.transient) { touched = true; save(); } });
      try {
        var hot = window.claude && window.claude.hot;
        if (hot && hot.snapshot) hot.snapshot(function () { return { doc: PJ.doc.toJSON() }; });
      } catch (e) { /* the host has no reload support */ }
      PJ.bus.emit('app:ready', { restored: PJ.restored });
      document.documentElement.classList.add('pj-ready');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
