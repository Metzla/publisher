window.PJ = window.PJ || {};

// Bundled and system font registry. Needs js/fonts/fonts-data.js loaded first.
// vendor/opentype.min.js is optional and only used by getOT().
(function (PJ) {
  'use strict';

  var CATEGORIES = ['Basic', 'Casual', 'Comic and Loud', 'Spooky', 'Space and Tech',
    'Retro and Showtime', 'Western', 'Fancy and Old', 'Script', 'System'];

  // CSS fallbacks for bundled fonts, by category.
  var FALLBACKS = {
    'Basic': 'Arial, sans-serif',
    'Casual': '"Comic Sans MS", cursive',
    'Comic and Loud': 'Impact, "Comic Sans MS", fantasy',
    'Spooky': 'Impact, fantasy',
    'Space and Tech': '"Lucida Console", monospace',
    'Retro and Showtime': 'Impact, fantasy',
    'Western': 'Georgia, serif',
    'Fancy and Old': 'Georgia, serif',
    'Script': '"Brush Script MT", cursive'
  };

  // Fallbacks that differ from the category's.
  var OVERRIDES = {
    'Tinos': '"Times New Roman", serif',
    'Cousine': '"Courier New", monospace',
    'Special Elite': '"Courier New", monospace'
  };

  var SYSTEM = {
    'Arial': 'Helvetica, "Liberation Sans", Arimo, sans-serif',
    'Arial Black': '"Archivo Black", Gadget, Impact, sans-serif',
    'Times New Roman': 'Times, "Liberation Serif", Tinos, serif',
    'Courier New': 'Courier, "Liberation Mono", Cousine, monospace',
    'Georgia': '"Times New Roman", Tinos, serif',
    'Verdana': 'Geneva, "DejaVu Sans", sans-serif',
    'Tahoma': 'Geneva, Verdana, sans-serif',
    'Trebuchet MS': '"Lucida Grande", Tahoma, sans-serif',
    'Comic Sans MS': '"Comic Sans", "Comic Neue", cursive',
    'Impact': 'Haettenschweiler, Anton, "Arial Narrow Bold", sans-serif',
    'Papyrus': '"Indie Flower", fantasy',
    'Brush Script MT': '"Brush Script Std", "Kaushan Script", cursive',
    'Lucida Console': '"Lucida Sans Typewriter", Monaco, Cousine, monospace'
  };

  function has(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function quote(name) {
    return '"' + String(name).replace(/[\\"]/g, '\\$&').replace(/[\n\r\f]/g, ' ') + '"';
  }

  var list = [];
  var byName = Object.create(null);   // name -> list entry
  var bundled = Object.create(null);  // name -> PJ_FONTS record
  var parsed = Object.create(null);   // name -> opentype Font or null

  function addEntry(name, category, isBundled, fallback) {
    var entry = {
      name: name,
      category: category,
      bundled: isBundled,
      css: quote(name) + ', ' + fallback
    };
    byName[name] = entry;
    list.push(entry);
  }

  (window.PJ_FONTS || []).forEach(function (font) {
    bundled[font.name] = font;
    var fallback = has(OVERRIDES, font.name) ? OVERRIDES[font.name]
      : (FALLBACKS[font.category] || 'sans-serif');
    addEntry(font.name, font.category, true, fallback);
  });
  Object.keys(SYSTEM).forEach(function (name) {
    addEntry(name, 'System', false, SYSTEM[name]);
  });

  function categoryRank(category) {
    var i = CATEGORIES.indexOf(category);
    return i < 0 ? CATEGORIES.length : i;
  }

  list.sort(function (a, b) {
    return categoryRank(a.category) - categoryRank(b.category) ||
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
  });

  var categories = CATEGORIES.slice();
  list.forEach(function (entry) {
    if (categories.indexOf(entry.category) < 0) categories.push(entry.category);
  });
  categories = categories.filter(function (category) {
    return list.some(function (entry) { return entry.category === category; });
  });

  function toArrayBuffer(base64) {
    var binary = atob(base64);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  function register(name) {
    function fail(err) {
      byName[name].failed = true;
      console.warn('PJ.fonts: could not load "' + name + '"', err);
    }
    try {
      var face = new FontFace(name, toArrayBuffer(bundled[name].data), {
        weight: String(bundled[name].weight || 400),
        style: 'normal'
      });
      return face.load().then(function (loaded) {
        document.fonts.add(loaded);
      }).catch(fail);
    } catch (err) {
      fail(err);
      return Promise.resolve();
    }
  }

  var ready = Promise.all(Object.keys(bundled).map(register)).then(function () {});

  function getOT(name) {
    if (name in parsed) return parsed[name];
    if (!(name in bundled) || !window.opentype) return null;
    var font = null;
    try {
      font = window.opentype.parse(toArrayBuffer(bundled[name].data));
    } catch (err) {
      console.warn('PJ.fonts: opentype.js could not parse "' + name + '"', err);
    }
    parsed[name] = font;
    return font;
  }

  function fontFaceCSS(names) {
    if (names === undefined || names === null) names = Object.keys(bundled);
    else if (typeof names === 'string') names = [names];
    var seen = Object.create(null);
    var rules = [];
    Array.prototype.forEach.call(names, function (name) {
      if (!(name in bundled) || seen[name]) return;
      seen[name] = true;
      var font = bundled[name];
      rules.push('@font-face{font-family:' + quote(name) +
        ';font-style:normal;font-weight:' + (font.weight || 400) +
        ';src:url(data:font/woff;base64,' + font.data + ') format("woff");}');
    });
    return rules.join('\n');
  }

  PJ.fonts = {
    list: list,
    categories: categories,
    ready: ready,
    has: function (name) { return name in byName; },
    css: function (name) {
      return name in byName ? byName[name].css : quote(name) + ', sans-serif';
    },
    getOT: getOT,
    fontFaceCSS: fontFaceCSS,
    defaultFont: 'Comic Neue'
  };
})(window.PJ);
