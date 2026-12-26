/*
 * PaperJam Publisher 2005 : Flip the Helper. Position, animation, speech balloon, menu, and remarks.
 *
 *   PJ.assistant.show() / hide() / toggle() / visible()
 *   PJ.assistant.say(text, { choices:[{ label, run }], timeout, title })   timeout in ms, 0 = stays open
 *   PJ.assistant.animate(name)      see PJ.assistant.animations
 *   PJ.assistant.tip() / joke() / trick()
 *   PJ.assistant.remark(key, text, opts)    an UNPROMPTED line: one time per session for each key, at most
 *                                           one in 45 seconds, never over a dialog or an open balloon
 * say() does nothing while Flip is hidden.
 */
(function () {
  'use strict';
  var PJ = (window.PJ = window.PJ || {});
  var U = PJ.util, bus = PJ.bus;
  var KEY = 'paperjam.flip';
  var SIZE = 118, EDGE = 10, REMARK_GAP = 45000, SLEEP_AFTER = 120000, STARTER_AFTER = 50000;

  // name -> [length in ms (0 = until something else happens), mouth]
  var ANIMS = {
    idle: [0, 'smile'], look: [2600, 'smile'], wave: [2000, 'open'], think: [2800, 'hmm'], cheer: [2100, 'open'],
    print: [3000, 'oh'], sleep: [0, 'sleep'], surprised: [1300, 'oh'], dizzy: [2600, 'hmm'],
    flip: [1100, 'open'], twirl: [1500, 'open'], compress: [2600, 'oh'], enter: [900, 'open'], exit: [700, 'smile']
  };

  var host = null, svg = null, pupils = [];
  var shown = false, anim = 'idle', animTimer = 0;
  var pos = { r: 24, b: null };              // distance from the right and bottom edges of the window
  var balloon = null;                        // { el, tail, timer, close }
  var lastActivity = Date.now(), lastRemark = -Infinity, pendingRemark = false, fired = {};
  var dragging = false, mouseDown = false;

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(patch) { try { localStorage.setItem(KEY, JSON.stringify(U.assign(load(), patch))); } catch (e) { /* ignore */ } }
  function modalOpen() { return document.body.classList.contains('pj-modal-open'); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function sound(name) { if (PJ.sound) PJ.sound.play(name); }

  /** Gives all items in a random order before it repeats one. */
  function deck(items) {
    var left = [];
    return function () {
      if (!left.length) left = items.slice();
      return left.splice(Math.floor(Math.random() * left.length), 1)[0];
    };
  }
  var nextTip = deck(PJ.flipTips), nextJoke = deck(PJ.flipJokes), nextTrick = deck(['flip', 'twirl', 'compress']);

  /* ---------- position ---------- */
  function applyPos() {
    if (!host) return;
    var bar = document.getElementById('pj-statusbar');
    var b = pos.b === null ? ((bar && bar.offsetHeight) || 0) + 20 : pos.b;
    var x = U.clamp(window.innerWidth - pos.r - SIZE, 4, Math.max(4, window.innerWidth - SIZE - EDGE));
    var y = U.clamp(window.innerHeight - b - SIZE, 0, Math.max(0, window.innerHeight - SIZE));
    host.style.left = Math.round(x) + 'px';
    host.style.top = Math.round(y) + 'px';
    placeBalloon();
  }

  /* ---------- animation ---------- */
  function setAnim(name) {
    clearTimeout(animTimer);
    anim = name;
    svg.setAttribute('data-mouth', ANIMS[name][1]);
    svg.removeAttribute('data-anim');
    if (name === 'idle') return;
    void svg.getBoundingClientRect();        // restart the keyframes if the same animation runs again
    svg.setAttribute('data-anim', name);
    if (ANIMS[name][0]) animTimer = setTimeout(function () { setAnim('idle'); }, ANIMS[name][0]);
  }
  function animate(name) {
    if (!host || !shown || !ANIMS[name] || leaving) return false;
    setAnim(name);
    return true;
  }

  function blinkLoop() {
    setTimeout(function () {
      if (shown && anim !== 'sleep' && anim !== 'surprised' && !document.hidden) {
        host.classList.add('blink');
        setTimeout(function () { host.classList.remove('blink'); }, 130);
      }
      blinkLoop();
    }, 2200 + Math.random() * 3800);
  }
  function lookLoop() {
    setTimeout(function () {
      if (shown && anim === 'idle' && !balloon && !dragging && !document.hidden) setAnim('look');
      lookLoop();
    }, 14000 + Math.random() * 14000);
  }

  var eyeFrame = 0, mouse = { x: 0, y: 0 };
  function trackEyes() {
    eyeFrame = 0;
    if (!shown || !host) return;
    var r = host.getBoundingClientRect();
    var dx = mouse.x - (r.left + SIZE / 2), dy = mouse.y - (r.top + 47), d = Math.sqrt(dx * dx + dy * dy) || 1;
    var k = Math.min(1, d / 160);
    var t = 'translate(' + (dx / d * 3.6 * k).toFixed(2) + 'px,' + (dy / d * 4.4 * k - 0.6).toFixed(2) + 'px)';
    pupils.forEach(function (p) { p.style.transform = t; });
  }

  /* ---------- show and hide ---------- */
  var leaving = false;
  function show(opts) {
    if (!host) build();
    if (shown && !leaving) return;
    leaving = false;
    shown = true;
    host.hidden = false;
    applyPos();
    setAnim('enter');
    if (!opts || !opts.quiet) save({ hidden: false });
  }
  function hide() {
    if (!host || !shown || leaving) return;
    closeBalloon();
    leaving = true;
    setAnim('exit');
    save({ hidden: true });
    clearTimeout(animTimer);
    animTimer = setTimeout(function () {
      if (!leaving) return;
      leaving = false; shown = false;
      host.hidden = true;
      setAnim('idle');
    }, ANIMS.exit[0]);
  }
  function visible() { return shown && !leaving; }

  /* ---------- speech balloon ---------- */
  function closeBalloon() {
    if (!balloon) return;
    var b = balloon;
    balloon = null;
    clearTimeout(b.timer);
    if (b.el.parentNode) b.el.parentNode.removeChild(b.el);
  }

  function placeBalloon() {
    if (!balloon || !host) return;
    var el = balloon.el, M = 6, GAP = 13;
    var r = host.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, W = window.innerWidth, H = window.innerHeight;
    var cx = r.left + SIZE / 2, side, x, y;
    if (r.top - GAP - h >= M) side = 'above';
    else if (r.bottom + GAP + h <= H - M) side = 'below';
    else side = cx > W / 2 ? 'left' : 'right';
    if (side === 'above' || side === 'below') {
      // The balloon leans toward the middle of the window.
      x = U.clamp(cx > W / 2 ? r.right - w : r.left, M, Math.max(M, W - w - M));
      y = side === 'above' ? r.top - GAP - h : r.bottom + GAP;
    } else {
      x = side === 'left' ? r.left - GAP - w : r.right + GAP;
      y = U.clamp(r.top + 10, M, Math.max(M, H - h - M));
      x = U.clamp(x, M, Math.max(M, W - w - M));
    }
    x = Math.round(x); y = Math.round(y);
    el.style.left = x + 'px';
    el.style.top = y + 'px';

    // The tail: its base covers the balloon border, its tip points at Flip.
    var t = balloon.tail, s = t.style, bx, tip;
    s.left = s.right = s.top = s.bottom = '';
    if (side === 'above' || side === 'below') {
      bx = U.clamp(cx - x - 8, 12, w - 30);
      tip = U.clamp(cx - x - bx, -4, 22);
      s.left = bx + 'px';
      s[side === 'above' ? 'bottom' : 'top'] = '-15px';
      t.innerHTML = side === 'above' ? tailPath('M2 0L' + tip + ' 13L15 0') : tailPath('M2 15L' + tip + ' 2L15 15');
    } else {
      s.top = U.clamp(r.top + 42 - y, 8, Math.max(8, h - 26)) + 'px';
      s[side === 'left' ? 'right' : 'left'] = '-20px';
      t.innerHTML = side === 'left' ? tailPath('M0 1L13 9L0 14') : tailPath('M20 1L7 9L20 14');
    }
  }
  function tailPath(d) { return '<path d="' + d + '" fill="#ffffcc" stroke="#000" stroke-width="1" stroke-linejoin="round"/>'; }

  function say(text, opts) {
    opts = opts || {};
    if (!host || !visible()) return null;
    if (anim === 'sleep') setAnim('idle');
    closeBalloon();
    lastActivity = Date.now();
    var me = {}, choices = opts.choices || [];
    var tail = U.svg('svg', { class: 'pj-balloon-tail', viewBox: '0 0 20 15', width: 20, height: 15 });
    var el = U.el('div', { class: 'pj-balloon', role: 'status', 'aria-live': 'polite' }, [
      opts.title ? U.el('div', { class: 'pj-balloon-title', text: opts.title }) : null,
      U.el('div', { class: 'pj-balloon-text', text: text }),
      choices.length ? U.el('div', { class: 'pj-balloon-choices' }, choices.map(function (c) {
        return U.el('button', { type: 'button', class: 'pj-balloon-choice', text: c.label, onclick: function () {
          me.close();
          if (c.run) c.run();
        } });
      })) : null,
      U.el('button', { type: 'button', class: 'pj-balloon-close', 'aria-label': 'Close', onclick: function () { me.close(); } }),
      tail
    ]);
    // Keep the focus and the selection of the editor.
    el.addEventListener('mousedown', function (e) { e.preventDefault(); e.stopPropagation(); });
    el.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var ms = typeof opts.timeout === 'number' ? opts.timeout : choices.length ? 25000 : 3500 + text.length * 65;
    function arm() { clearTimeout(me.timer); if (ms > 0) me.timer = setTimeout(me.close, ms); }
    me.el = el; me.tail = tail;
    me.close = function () { if (balloon === me) closeBalloon(); };
    el.addEventListener('mouseenter', function () { clearTimeout(me.timer); });
    el.addEventListener('mouseleave', arm);
    balloon = me;
    document.body.appendChild(el);
    placeBalloon();
    arm();
    return { close: me.close };
  }

  /* ---------- things Flip can do when asked ---------- */
  function tip() {
    if (!visible()) show();
    animate('think');
    say(nextTip(), { title: 'Tip', timeout: 20000, choices: [{ label: 'Another tip', run: tip }, { label: 'Thanks' }] });
  }
  function joke() {
    if (!visible()) show();
    var j = nextJoke();
    animate('think');
    say(j[0], { timeout: 40000, choices: [{ label: 'I give up. Tell me.', run: function () {
      animate('cheer');
      sound('ding');
      say(j[1], { timeout: 15000, choices: [{ label: 'One more', run: joke }, { label: 'Back to work' }] });
    } }] });
  }
  var TRICKS = {
    flip: 'A flip, by Flip. I practiced.',
    twirl: 'And that is what my back looks like. It is also my front.',
    compress: 'I compressed myself to 720K. It is roomy in here.'
  };
  function trick() {
    if (!visible()) show();
    var t = nextTrick();
    closeBalloon();
    animate(t);
    sound('whoosh');
    setTimeout(function () { if (visible() && !balloon) { say(TRICKS[t]); sound('pop'); } }, ANIMS[t][0]);
  }
  function goAway() {
    say('OK, I will be in the drawer. To bring me back, use the Help menu: Show Flip the Helper.', { timeout: 0 });
    animate('wave');
    setTimeout(hide, 3600);
  }
  function menu() {
    animate('wave');
    say(pick(['What can I do for you?', 'Hi. How can I help?', 'Flip here. What do you need?']), { choices: [
      { label: 'Give me a tip', run: tip },
      { label: 'Tell me a joke', run: joke },
      { label: 'Do a trick', run: trick },
      { label: 'Go away', run: goAway }
    ] });
  }

  /* ---------- drag, click, and pokes ---------- */
  var pokes = [];
  function onDown(e) {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    var r = host.getBoundingClientRect(), start = { x: e.clientX, y: e.clientY }, moved = false;
    var lastX = e.clientX, dir = 0, turns = [];
    try { svg.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    function move(ev) {
      var dx = ev.clientX - start.x, dy = ev.clientY - start.y;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      if (!moved) { moved = dragging = true; host.classList.add('dragging'); if (anim !== 'idle') setAnim('idle'); svg.setAttribute('data-mouth', 'oh'); }
      pos.r = window.innerWidth - SIZE - U.clamp(r.left + dx, 4, Math.max(4, window.innerWidth - SIZE - EDGE));
      pos.b = window.innerHeight - SIZE - U.clamp(r.top + dy, 0, window.innerHeight - SIZE);
      applyPos();
      // Count quick changes of direction: that is a shake.
      var step = ev.clientX - lastX;
      if (Math.abs(step) > 12) {
        var d = step > 0 ? 1 : -1;
        if (dir && d !== dir) turns.push(Date.now());
        dir = d; lastX = ev.clientX;
      }
    }
    function up(ev) {
      svg.removeEventListener('pointermove', move);
      svg.removeEventListener('pointerup', up);
      svg.removeEventListener('pointercancel', up);
      host.classList.remove('dragging');
      dragging = mouseDown = false;
      if (moved) {
        save({ r: pos.r, b: pos.b });
        setAnim('idle');
        var now = Date.now();
        if (turns.filter(function (t) { return now - t < 1800; }).length >= 5) {
          animate('dizzy');
          say(pick(['Whoa. Please do not shake the disk. That is how homework gets lost.', 'I think my sectors moved. Give me a second.']));
        }
      } else if (ev.type === 'pointerup') poke();
    }
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
  }
  function poke() {
    var now = Date.now();
    pokes = pokes.filter(function (t) { return now - t < 2500; });
    pokes.push(now);
    if (pokes.length >= 6) {
      pokes = [];
      animate('surprised');
      say('Hey! That tickles my write-protect tab.');
      return;
    }
    if (balloon && balloon.isMenu) { closeBalloon(); return; }
    menu();
    if (balloon) balloon.isMenu = true;
  }

  /* ---------- remarks ---------- */
  function remark(key, text, opts) {
    opts = opts || {};
    var now = Date.now();
    if (!host || !visible() || fired[key] || pendingRemark) return false;
    if (!opts.force && now - lastRemark < REMARK_GAP) return false;
    if (balloon && !opts.force) return false;
    pendingRemark = true;
    var tries = 0;
    (function attempt() {
      setTimeout(function () {
        // Wait for a dialog or a mouse drag to end, but not forever.
        if ((modalOpen() || mouseDown) && tries++ < 20) { attempt(); return; }
        pendingRemark = false;
        if (!visible() || modalOpen() || mouseDown || (balloon && !opts.force)) return;
        if (opts.still && !opts.still()) return;
        fired[key] = true;
        lastRemark = Date.now();
        if (opts.anim) animate(opts.anim);
        say(text, { choices: opts.choices, timeout: opts.timeout });
      }, tries ? 500 : (opts.delay === undefined ? 700 : opts.delay));
    })();
    return true;
  }
  function choice(label, command) {
    return PJ.commands.has(command) ? { label: label, run: function () { PJ.commands.run(command); } } : null;
  }
  function choices(list) { return list.filter(Boolean); }

  function isLoudFill(f) {
    if (!f || (f.type !== 'linear' && f.type !== 'radial')) return false;
    if ((f.stops || []).length >= 4) return true;
    return PJ.paint.presets().some(function (p) { return U.equal(p.fill, f); });
  }
  function fontsInUse() {
    var seen = {};
    PJ.doc.objects().forEach(function (o) { if (o.font && (o.text || o.type === 'text' || o.type === 'wordart')) seen[o.font] = 1; });
    return Object.keys(seen).length;
  }
  function countType(type) { return PJ.doc.objects().filter(function (o) { return o.type === type; }).length; }
  function offPage(o) {
    var b = U.bounds(o), p = PJ.doc.page();
    return b.x >= p.w || b.y >= p.h || b.x + b.w <= 0 || b.y + b.h <= 0;
  }

  function onDocChanged(e) {
    if (e.transient || e.kind === 'load') return;
    undoRun = 0;
    var objs = (e.ids || []).map(PJ.doc.byId).filter(Boolean), page = PJ.doc.page();
    function some(fn) { return objs.some(fn); }

    if (e.kind === 'update' || e.kind === 'order') {
      var lost = objs.filter(offPage);
      if (lost.length) {
        var ids = lost.map(function (o) { return o.id; });
        remark('offpage', lost.length > 1 ? 'Those went right off the page. They will not print from out there.' : 'That one went right off the page. It will not print from out there.', {
          anim: 'surprised',
          still: function () { return ids.some(function (id) { var o = PJ.doc.byId(id); return o && offPage(o); }); },
          choices: [{ label: 'Bring it back', run: function () {
            PJ.doc.update(ids, function (o) {
              var b = U.bounds(o), p = PJ.doc.page();
              return { x: Math.round(o.x + U.clamp(b.x, 0, Math.max(0, p.w - b.w)) - b.x), y: Math.round(o.y + U.clamp(b.y, 0, Math.max(0, p.h - b.h)) - b.y) };
            }, { label: 'Move' });
          } }, { label: 'Leave it. I have a plan.' }]
        });
      }
    }
    if (e.kind === 'add') {
      if (some(function (o) { return o.type === 'wordart'; })) {
        if (countType('wordart') >= 3) remark('wordart3', 'Another WordJam! Some people say less is more. I say more is more.', { anim: 'cheer' });
        else remark('wordart1', 'Now THAT is a headline. Pull the handles to stretch it as far as it will go.', { anim: 'cheer' });
      }
      if (some(function (o) { return o.type === 'text'; })) remark('text1', 'Nice text box. Double click it any time to change the words.', { anim: 'look' });
      if (some(function (o) { return o.type === 'clipart'; })) remark('clipart1', 'Good pick. Drag a corner to change the size, or press Ctrl+D for a whole row of them.', { anim: 'wave' });
    }
    if ((e.kind === 'page' && isLoudFill(page.fill)) || some(function (o) { return isLoudFill(o.fill); })) {
      remark('rainbow', 'Ooh, all the colors. The printer will need a snack after this one.', { anim: 'cheer' });
    }
    if ((e.kind === 'page' && page.border) || some(function (o) { return o.borderArt; })) {
      remark('border1', 'Border Art! Every great flyer and bake sale sign started this way.', { anim: 'cheer' });
    }
    if (some(function (o) { return o.size >= 120; })) {
      remark('bigfont', some(function (o) { return o.size === 144; }) ? '144 points! Move the dot and you get 1.44, my favorite number.' : 'That is some big text. They will read it from the bus.', { anim: 'surprised' });
    }
    if (fontsInUse() > 6) remark('fonts', 'I count ' + fontsInUse() + ' fonts on this page. Bold choice. And italic choice. And spooky choice.', { anim: 'think' });
    if (PJ.doc.objects().length >= 20) remark('twenty', 'That is 20 things on one page. Busy! If something gets lost, try Bring to Front.', { anim: 'think' });
  }

  var undoRun = 0;
  function onCommand(e) {
    if (e.id === 'edit.undo') {
      if (++undoRun >= 5) { undoRun = 0; remark('undo5', 'Going back in time? Ctrl+Y brings things back if you go too far.', { anim: 'look' }); }
    } else undoRun = 0;
    if (e.id === 'file.print' && fired.jam) {
      animate('print');
      remark('print', 'Off to the printer. Go and stand near it and look important.', { delay: 1500 });
    }
  }
  function onExport(e) {
    var kind = String((e && e.kind) || '').toLowerCase();
    if (kind === 'print') return;
    animate('cheer');
    remark('export', (kind === 'pdf' ? 'Your PDF is ready.' : kind === 'png' ? 'Your picture is ready.' : 'All done.') + ' Too big for me to carry, but I am proud of you.', { anim: 'cheer' });
  }

  function starter() {
    remark('starter', 'A blank page! My favorite kind. Want to start with one of these?', { anim: 'wave', delay: 0,
      still: function () { return !PJ.doc.objects().length; },
      choices: choices([
        choice('Make a WordJam headline', 'insert.wordArt'), choice('Pick some clip art', 'insert.clipArt'),
        choice('Add a text box', 'insert.textBox'), choice('Color the background', 'format.pageBackground'),
        { label: 'I am thinking' }]) });
  }

  function tick() {
    if (!visible() || document.hidden) return;
    var quiet = Date.now() - lastActivity;
    if (quiet > SLEEP_AFTER) {
      if (anim !== 'sleep' && !modalOpen()) { closeBalloon(); setAnim('sleep'); }
    } else if (quiet > STARTER_AFTER && !PJ.doc.objects().length && !modalOpen()) starter();
  }
  function onActivity() {
    lastActivity = Date.now();
    if (anim === 'sleep') setAnim('surprised');
  }

  /* ---------- greeting ---------- */
  function greet(restored) {
    var day = new Date().getDay(), hour = new Date().getHours(), text;
    if (day === 5) {
      text = restored ? 'Happy Friday! Your page from last time is right where you left it. Finish it and the weekend is yours.'
        : 'Happy Friday! Rules say every Friday flyer needs one more starburst than usual.';
    } else if (restored) {
      text = pick(['Welcome back! Your page from last time is right where you left it.', 'You are back! I kept your page safe. It is what disks do.']);
    } else {
      text = pick(['Hi, I am Flip! Pick something from the Insert menu to begin, or click me for a tip.',
        hour < 12 ? 'Good morning! I am Flip. Click me if you need a tip, a joke, or a trick.' : 'Hello! I am Flip. Click me if you need a tip, a joke, or a trick.']);
    }
    remark('greeting', text, { anim: 'wave', delay: 900, timeout: 9000 });
  }

  /* ---------- build ---------- */
  function build() {
    if (host) return;
    svg = PJ.flipArt.create();
    svg.setAttribute('data-mouth', 'smile');
    host = U.el('div', { class: 'pj-flip', title: '' }, [svg]);
    host.hidden = true;
    pupils = Array.prototype.slice.call(svg.querySelectorAll('.f-pupil'));
    var body = svg.querySelector('.f-jump');
    body.addEventListener('pointerdown', onDown);
    body.addEventListener('mousedown', function (e) { e.preventDefault(); e.stopPropagation(); });
    body.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); menu(); });
    document.body.appendChild(host);

    var saved = load();
    if (typeof saved.r === 'number' && typeof saved.b === 'number') pos = { r: saved.r, b: saved.b };
    window.addEventListener('resize', applyPos);
    window.addEventListener('mousemove', function (e) {
      mouse.x = e.clientX; mouse.y = e.clientY;
      onActivity();
      if (!eyeFrame) eyeFrame = requestAnimationFrame(trackEyes);
    }, { passive: true });
    ['pointerdown', 'keydown', 'wheel'].forEach(function (n) { window.addEventListener(n, onActivity, { capture: true, passive: true }); });
    window.addEventListener('pointerdown', function () { mouseDown = true; }, true);
    ['pointerup', 'pointercancel', 'blur'].forEach(function (n) { window.addEventListener(n, function () { mouseDown = false; }, true); });
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modalOpen()) closeBalloon(); });
    blinkLoop();
    lookLoop();
    setInterval(tick, 1000);
  }

  PJ.assistant = {
    animations: Object.keys(ANIMS),
    show: function () { show(); },
    hide: hide,
    toggle: function () { if (visible()) hide(); else show(); },
    visible: visible,
    say: say,
    quiet: closeBalloon,
    animate: animate,
    tip: tip, joke: joke, trick: trick, menu: menu,
    remark: remark,
    /** Mark a one-time remark as used. */
    markFired: function (key) { fired[key] = true; }
  };

  PJ.commands.register('help.assistant', { label: 'Show Flip the Helper', checked: visible, run: PJ.assistant.toggle });
  PJ.commands.register('help.ask', { label: 'Ask Flip for Help', shortcut: 'F1', whileTyping: true, run: function () { if (!visible()) show(); menu(); if (balloon) balloon.isMenu = true; } });
  PJ.commands.register('help.tip', { label: 'Tip of the Day', run: tip });

  bus.on('app:init', build);
  bus.on('app:ready', function (e) {
    build();
    var gone = (PJ.splash && PJ.splash.done) || Promise.resolve();
    gone.then(function () {
      // A restored page can already have many fonts or objects: that is not news.
      if (fontsInUse() > 6) fired.fonts = true;
      if (PJ.doc.objects().length >= 20) fired.twenty = true;
      bus.on('doc:changed', onDocChanged);
      bus.on('command:run', onCommand);
      bus.on('export:done', onExport);
      if (load().hidden) return;
      show({ quiet: true });
      greet(!!(e && e.restored));
    });
  });
})();
