/*
 * PaperJam Publisher 2005 : sounds. All sounds are synthesized with the Web Audio API. No audio files.
 *   PJ.sound.play(name)      'ding' 'chord' 'click' 'tada' 'startup' 'error' 'print' 'pop' 'whoosh'
 *   PJ.sound.muted() / PJ.sound.setMuted(bool)      remembered in localStorage
 *   PJ.sound.schedule(ctx, out, name, t) -> seconds   (used by play, and by the harness to test offline)
 * The AudioContext is made on the first user gesture (browser autoplay rules). That gesture also plays
 * 'startup' one time.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var KEY = 'paperjam.muted';
  var VOLUME = 0.3;
  var ctx = null, out = null, dead = false, gestureDone = false, lastPlayed = {};
  var mute = false;
  try { mute = localStorage.getItem(KEY) === '1'; } catch (e) { /* storage is blocked */ }

  /** One tone with a fast attack and an exponential fade. o: { type, f, f2, t, d, v, a } */
  function tone(c, dest, o) {
    var osc = c.createOscillator(), g = c.createGain(), a = o.a || 0.006;
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, o.t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, o.t + o.d);
    g.gain.setValueAtTime(0.0001, o.t);
    g.gain.exponentialRampToValueAtTime(o.v, o.t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, o.t + o.d);
    osc.connect(g); g.connect(dest);
    osc.start(o.t); osc.stop(o.t + o.d + 0.02);
  }
  /** A small bell: a base tone and two partials. */
  function bell(c, dest, f, t, d, v) {
    tone(c, dest, { f: f, t: t, d: d, v: v });
    tone(c, dest, { f: f * 2.005, t: t, d: d * 0.6, v: v * 0.35 });
    tone(c, dest, { f: f * 3.01, t: t, d: d * 0.3, v: v * 0.14 });
  }
  /** Filtered noise. o: { t, d, v, type, f, f2, q, a } */
  function noise(c, dest, o) {
    var n = Math.max(1, Math.floor(c.sampleRate * o.d)), buf = c.createBuffer(1, n, c.sampleRate), data = buf.getChannelData(0);
    for (var i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    var src = c.createBufferSource(), flt = c.createBiquadFilter(), g = c.createGain(), a = o.a || 0.004;
    src.buffer = buf;
    flt.type = o.type || 'bandpass';
    flt.Q.value = o.q || 1;
    flt.frequency.setValueAtTime(o.f, o.t);
    if (o.f2) flt.frequency.exponentialRampToValueAtTime(o.f2, o.t + o.d);
    g.gain.setValueAtTime(0.0001, o.t);
    g.gain.exponentialRampToValueAtTime(o.v, o.t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, o.t + o.d);
    src.connect(flt); flt.connect(g); g.connect(dest);
    src.start(o.t); src.stop(o.t + o.d);
  }

  // Each sound: function (context, destination, start time) -> length in seconds
  var SOUNDS = {
    ding: function (c, o, t) { bell(c, o, 988, t, 0.7, 0.5); return 0.7; },
    chord: function (c, o, t) {
      [330, 392, 494].forEach(function (f) { tone(c, o, { type: 'triangle', f: f, t: t, d: 0.65, v: 0.26 }); });
      tone(c, o, { f: 165, t: t, d: 0.6, v: 0.22 });
      return 0.65;
    },
    click: function (c, o, t) { noise(c, o, { t: t, d: 0.022, v: 0.4, f: 2600, q: 0.8, a: 0.001 }); return 0.03; },
    tada: function (c, o, t) {
      // two quick steps and a bright landing
      [[392, 0], [523, 0.11]].forEach(function (n) { tone(c, o, { type: 'triangle', f: n[0], t: t + n[1], d: 0.16, v: 0.32 }); });
      [659, 784, 1047].forEach(function (f, i) { bell(c, o, f, t + 0.22 + i * 0.015, 0.95, 0.24); });
      tone(c, o, { type: 'triangle', f: 262, t: t + 0.22, d: 0.8, v: 0.2 });
      return 1.2;
    },
    startup: function (c, o, t) {
      // a soft E major pad with a small run of bells that climbs and settles
      [165, 247, 415].forEach(function (f) { tone(c, o, { type: 'triangle', f: f, t: t, d: 1.75, v: 0.11, a: 0.25 }); });
      [[494, 0], [659, 0.15], [831, 0.3], [1109, 0.45], [988, 0.72]].forEach(function (n, i) { bell(c, o, n[0], t + n[1], i === 4 ? 1.05 : 0.55, 0.26); });
      return 1.8;
    },
    error: function (c, o, t) {
      tone(c, o, { type: 'square', f: 196, t: t, d: 0.13, v: 0.13 });
      tone(c, o, { type: 'square', f: 147, t: t + 0.15, d: 0.26, v: 0.13 });
      return 0.42;
    },
    print: function (c, o, t) {
      // dot matrix passes: head buzz left, buzz right, then the line feed clunk
      for (var pass = 0; pass < 4; pass++) {
        var p = t + pass * 0.27;
        for (var k = 0; k < 9; k++) {
          tone(c, o, { type: 'sawtooth', f: pass % 2 ? 415 : 370, t: p + k * 0.022, d: 0.02, v: 0.08, a: 0.002 });
          noise(c, o, { t: p + k * 0.022, d: 0.016, v: 0.17, f: 3200, q: 1.5, a: 0.001 });
        }
        noise(c, o, { t: p + 0.215, d: 0.035, v: 0.24, f: 480, q: 1, a: 0.002 });
      }
      return 1.1;
    },
    pop: function (c, o, t) { tone(c, o, { f: 300, f2: 760, t: t, d: 0.085, v: 0.34, a: 0.003 }); return 0.09; },
    whoosh: function (c, o, t) { noise(c, o, { t: t, d: 0.26, v: 0.26, f: 1900, f2: 320, q: 0.9, a: 0.07 }); return 0.26; }
  };

  function schedule(c, dest, name, t) { return SOUNDS[name] ? SOUNDS[name](c, dest, t) : 0; }

  function open() {
    if (ctx || dead) return !!ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { dead = true; return false; }
      ctx = new AC();
      out = ctx.createGain();
      out.gain.value = VOLUME;
      out.connect(ctx.destination);
    } catch (e) { ctx = null; dead = true; }
    return !!ctx;
  }

  function play(name) {
    if (mute || !gestureDone || !SOUNDS[name] || !open()) return false;
    var now = Date.now();
    if (now - (lastPlayed[name] || 0) < 90) return false; // the same sound two times at once is only louder
    lastPlayed[name] = now;
    try {
      if (ctx.state === 'suspended') { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); }
      schedule(ctx, out, name, ctx.currentTime + 0.01);
    } catch (e) { return false; }
    return true;
  }

  function onGesture(e) {
    if (e.isTrusted === false) return;
    if (e.type === 'pointerdown' && e.pointerType && e.pointerType !== 'mouse') return; // touch: wait for the click
    if (e.type === 'keydown' && /^(Escape|Tab|Shift|Control|Alt|Meta|CapsLock)$/.test(e.key)) return; // not a gesture for the browser
    ['pointerdown', 'keydown', 'click'].forEach(function (n) { window.removeEventListener(n, onGesture, true); });
    gestureDone = true;
    play('startup');
  }
  ['pointerdown', 'keydown', 'click'].forEach(function (n) { window.addEventListener(n, onGesture, true); });

  PJ.sound = {
    names: Object.keys(SOUNDS),
    play: play,
    schedule: schedule,
    muted: function () { return mute; },
    setMuted: function (m) {
      mute = !!m;
      try { localStorage.setItem(KEY, mute ? '1' : '0'); } catch (e) { /* ignore */ }
    }
  };

  PJ.commands.register('tools.sound', {
    label: 'Sounds',
    checked: function () { return !mute; },
    run: function () { PJ.sound.setMuted(!mute); play('ding'); }
  });

  /* ---------- soft sounds for events ---------- */
  PJ.bus.on('app:ready', function () {
    PJ.bus.on('doc:changed', function (e) {
      if (e.transient) return;
      if (e.kind === 'add') play('pop');
      else if (e.kind === 'remove') play('whoosh');
    });
    PJ.bus.on('command:run', function (e) { if (e.id === 'file.print') play('print'); });
    PJ.bus.on('export:done', function (e) { if (!e || e.kind !== 'print') play('tada'); });
    // Message boxes: PJ.ui.alert and PJ.ui.confirm play 'ding' or 'chord' themselves.
  });
})();
