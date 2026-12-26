/*
 * PaperJam Publisher 2005 : the Clip Art task pane.
 *
 * Task pane id 'clipart', command 'insert.clipArt'. Search box, collection list, thumbnail grid.
 * A click inserts the picture; a drag carries 'application/x-pj-clipart' (the art id) to the page.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util;

  var DRAG_TYPE = 'application/x-pj-clipart';
  var LONG_SIDE = 220;     // px on the page
  var PAGE_SHARE = 0.4;    // of the smaller page side, if that is smaller than LONG_SIDE

  // Kept while the page is open: render() runs again each time the pane is shown.
  var lastQuery = '';
  var lastCategory = '';   // '' = all collections
  var lastScroll = 0;

  var view = null;         // elements of the pane that is on screen now
  var urls = {};           // art id -> data URL

  function artUrl(art) {
    return urls[art.id] || (urls[art.id] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art.svg));
  }

  /** Width divided by height, from the viewBox of the art. */
  function aspectOf(art) {
    var m = /viewBox\s*=\s*["']([^"']*)["']/.exec(art.svg || '');
    if (m) {
      var n = m[1].trim().split(/[\s,]+/).map(Number);
      if (n.length === 4 && n[2] > 0 && n[3] > 0) return n[2] / n[3];
    }
    return 1;
  }

  /** Size of a newly inserted picture on the current page. */
  function sizeFor(art) {
    var page = PJ.doc.page();
    var long = Math.min(LONG_SIDE, PAGE_SHARE * Math.min(page.w, page.h));
    var a = aspectOf(art);
    var w = a >= 1 ? long : long * a;
    var h = a >= 1 ? long / a : long;
    return { w: U.round(w, 2), h: U.round(h, 2) };
  }

  function status(text) {
    if (PJ.ui && PJ.ui.status) PJ.ui.status(text);
  }

  /** Add the art to the middle of the page. */
  function insert(id) {
    var art = PJ.clipart.get(id);
    if (!art) return null;
    if (PJ.stage && PJ.stage.isEditingText && PJ.stage.isEditingText()) PJ.stage.stopTextEdit();
    var size = sizeFor(art);
    var obj = PJ.doc.add({ type: 'clipart', artId: art.id, w: size.w, h: size.h }, { label: 'Insert Clip Art' });
    status('Inserted clip art: ' + art.name);
    return obj;
  }

  /* ---------- thumbnails ---------- */

  function showMenu(e, art) {
    e.preventDefault();
    e.stopPropagation();
    if (!PJ.ui || !PJ.ui.menu) return;
    var x = e.clientX, y = e.clientY;
    if (!x && !y) { // menu key: no mouse position
      var r = e.currentTarget.getBoundingClientRect();
      x = r.left + r.width / 2; y = r.top + r.height / 2;
    }
    var word = (art.keywords || [])[0];
    PJ.ui.menu({ x: x, y: y }, [
      { label: 'Insert', run: function () { insert(art.id); } },
      { label: 'Find similar style', disabled: !word, run: function () { search(word, ''); } }
    ]);
  }

  function makeCell(art) {
    var img = U.el('img', { class: 'pj-cap-img', alt: art.name, draggable: 'false' });
    var cell = U.el('div', {
      class: 'pj-cap-cell',
      tabindex: '0',
      role: 'button',
      draggable: 'true',
      'data-art': art.id,
      'aria-label': art.name,
      title: art.name + '\nKeywords: ' + (art.keywords || []).join(', ')
    }, [img]);
    cell.addEventListener('click', function () { insert(art.id); });
    cell.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      insert(art.id);
    });
    cell.addEventListener('contextmenu', function (e) { showMenu(e, art); });
    cell.addEventListener('dragstart', function (e) {
      var dt = e.dataTransfer;
      if (!dt) return;
      dt.effectAllowed = 'copy';
      dt.setData(DRAG_TYPE, art.id);
      dt.setData('text/plain', art.id);
      if (dt.setDragImage) dt.setDragImage(img, img.offsetWidth / 2, img.offsetHeight / 2);
    });
    return cell;
  }

  function loadImg(cell) {
    var img = cell.firstChild;
    var art = PJ.clipart.get(cell.getAttribute('data-art'));
    if (img && art && !img.getAttribute('src')) img.src = artUrl(art);
  }

  /* ---------- results ---------- */

  function renderResults() {
    var v = view;
    if (!v) return;
    if (v.observer) v.observer.disconnect();
    var found = PJ.clipart.search(lastQuery, lastCategory || undefined);

    v.count.textContent = found.length
      ? found.length + (found.length === 1 ? ' picture' : ' pictures')
      : 'No pictures found. Try another word, such as: star';

    v.grid.textContent = '';
    var frag = document.createDocumentFragment();
    var cells = [];
    function addCell(art) {
      var c = makeCell(art);
      cells.push(c);
      frag.appendChild(c);
    }

    if (!lastQuery.trim() && !lastCategory) {
      PJ.clipart.categories().forEach(function (cat) {
        frag.appendChild(U.el('div', { class: 'pj-cap-heading', text: cat }));
        found.filter(function (art) { return art.category === cat; }).forEach(addCell);
      });
    } else {
      found.forEach(addCell);
    }
    v.grid.appendChild(frag);
    v.grid.scrollTop = 0;

    // Only the thumbnails near the visible part of the list get a picture: the pane opens fast.
    if (window.IntersectionObserver) {
      v.observer = new IntersectionObserver(function (entries, obs) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          loadImg(en.target);
          obs.unobserve(en.target);
        });
      }, { root: v.grid, rootMargin: '150px 0px' });
      cells.forEach(function (c) { v.observer.observe(c); });
    } else {
      cells.forEach(loadImg);
    }
  }

  /** Run a search and put the words and the collection into the form. */
  function search(query, category) {
    lastQuery = String(query || '');
    lastCategory = category || '';
    lastScroll = 0;
    if (!view) return;
    view.input.value = lastQuery;
    view.select.value = lastCategory;
    renderResults();
  }

  /* ---------- pane ---------- */

  function showTips() {
    if (!PJ.ui || !PJ.ui.alert) return;
    PJ.ui.alert(
      '1. Part of a word is enough. "foot" also finds "football".\n\n' +
      '2. Every word you type must match. Type fewer words to see more pictures.\n\n' +
      '3. Leave the box empty and click Go to see all the pictures in a collection.',
      { title: 'Tips for finding clips', icon: 'info' }
    );
  }

  function link(text, run) {
    return U.el('a', {
      class: 'pj-link pj-cap-link', href: '#', text: text,
      onclick: function (e) { e.preventDefault(); run(); }
    });
  }

  function render(container) {
    if (view && view.observer) view.observer.disconnect();

    var input = U.el('input', { class: 'pj-input pj-cap-input', type: 'text', id: 'pj-cap-search', spellcheck: 'false', autocomplete: 'off' });
    input.value = lastQuery;
    var select = U.el('select', { class: 'pj-select pj-cap-select', id: 'pj-cap-category' },
      [U.el('option', { value: '', text: 'All collections' })].concat(PJ.clipart.categories().map(function (c) {
        return U.el('option', { value: c, text: c });
      })));
    select.value = lastCategory;

    function go() { search(input.value, select.value); }
    var goBtn = U.el('button', { class: 'pj-btn pj-cap-go', type: 'button', text: 'Go', onclick: go });
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      go();
    });
    select.addEventListener('change', go);

    var count = U.el('div', { class: 'pj-cap-count', role: 'status' });
    var grid = U.el('div', { class: 'pj-sunken pj-cap-grid' });
    grid.addEventListener('scroll', function () { lastScroll = grid.scrollTop; });

    var root = U.el('div', { class: 'pj-cap-root' }, [
      U.el('label', { class: 'pj-label', for: 'pj-cap-search', text: 'Search for:' }),
      U.el('div', { class: 'pj-cap-searchrow' }, [input, goBtn]),
      U.el('label', { class: 'pj-label', for: 'pj-cap-category', text: 'Search in:' }),
      select,
      count,
      grid,
      U.el('div', { class: 'pj-cap-links' }, [
        link('Insert a picture from a file...', function () {
          if (!PJ.commands.run('insert.picture')) status('Insert picture from a file is not available.');
        }),
        link('Tips for finding clips', showTips)
      ])
    ]);

    container.appendChild(root);
    view = { input: input, select: select, count: count, grid: grid, observer: null };
    var scroll = lastScroll;
    renderResults();
    grid.scrollTop = lastScroll = scroll;
  }

  function onShow() {
    // The pane can be hidden while it is filled: set the scroll position again now.
    if (view) view.grid.scrollTop = lastScroll;
  }

  PJ.commands.register('insert.clipArt', {
    label: 'Clip Art...',
    icon: 'clipart',
    run: function () {
      if (!PJ.ui || !PJ.ui.taskpane) return;
      PJ.ui.taskpane.show('clipart');
      if (view) { view.input.focus(); view.input.select(); }
    }
  });

  PJ.bus.on('app:init', function () {
    if (PJ.ui && PJ.ui.taskpane) PJ.ui.taskpane.register('clipart', { title: 'Clip Art', render: render, onShow: onShow });
  });

  PJ.clipartPane = { insert: insert, sizeFor: sizeFor, search: search };
})();
