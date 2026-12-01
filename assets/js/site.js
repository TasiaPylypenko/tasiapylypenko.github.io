/* Tetiana Pylypenko — portfolio interactions. Plain JS, no dependencies. */
(function () {
  'use strict';

  var doc = document.documentElement;
  // Links that open a new tab keep focus when you come back, and the browser then
  // draws the keyboard focus ring around them. Drop focus right after the click.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[target="_blank"]');
    if (a) setTimeout(function () { a.blur(); }, 0);
  });
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var raf = window.requestAnimationFrame.bind(window);

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  /* run fn at most once per frame, however many scroll events arrive */
  function perFrame(fn) {
    var queued = false;
    return function () { if (queued) return; queued = true; raf(function () { queued = false; fn(); }); };
  }
  /* re-measure cached positions when the page height changes (fonts, lazy images) */
  var measurers = [];
  function onMeasure(fn) { measurers.push(fn); fn(); }
  function remeasure() { measurers.forEach(function (fn) { fn(); }); }
  window.addEventListener('resize', perFrame(remeasure));
  window.addEventListener('load', remeasure);
  if ('ResizeObserver' in window) new ResizeObserver(perFrame(remeasure)).observe(document.body);

  /* ---------- intro: start the hero animation once fonts are in ---------- */
  function ready() { doc.classList.add('is-ready'); }
  /* wait for the fonts and the hero photo, so the words never show over an empty spot where the face will be */
  (function () {
    var done = false;
    function go() { if (!done) { done = true; ready(); } }
    var waits = [];
    if (document.fonts && document.fonts.ready) waits.push(document.fonts.ready);
    var heroImg = document.querySelector('.hero__photo img');
    if (heroImg && heroImg.decode) waits.push(heroImg.decode().catch(function () {}));
    if (window.Promise && waits.length) Promise.all(waits).then(go, go); else go();
    setTimeout(go, 1800);
  })();

  /* ---------- split headings into words for the reveal ---------- */
  $$('[data-split]').forEach(function (el) {
    var i = 0;
    function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.textContent.split(/(\s+)/);
          var frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'); w.className = 'word';
            var inner = document.createElement('span'); inner.textContent = p; inner.style.setProperty('--i', i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1) { walk(child); }
      });
    }
    walk(el);
    el.classList.add('split');
  });

  /* ---------- reveal on scroll ---------- */
  var revealTargets = $$('[data-reveal], .split, .step, .csec__label, .hl-group');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
    revealTargets.forEach(function (el) { io.observe(el); });
  } else {
    revealTargets.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- count-up numbers (switched off 2026-11-30: numbers show their final value at once) ---------- */
  var COUNT_UP = false;
  $$('[data-count]').forEach(function (el) {
    var to = parseFloat(el.getAttribute('data-count'));
    var from = parseFloat(el.getAttribute('data-from') || '0');
    var prefix = el.getAttribute('data-prefix') || '';
    var suffix = el.getAttribute('data-suffix') || '';
    if (!COUNT_UP || reduceMotion || !('IntersectionObserver' in window)) return;
    el.textContent = prefix + from + suffix;
    var obs = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      obs.disconnect();
      var start = null, dur = 1400;
      function step(t) {
        if (!start) start = t;
        var p = Math.min(1, (t - start) / dur);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = prefix + Math.round(from + (to - from) * eased) + suffix;
        if (p < 1) raf(step);
      }
      setTimeout(function () { raf(step); }, 250);
    }, { threshold: 0.6 });
    obs.observe(el);
  });

  /* ---------- ticker: duplicate the group for a seamless loop ---------- */
  $$('.ticker__track').forEach(function (track) {
    var group = $('.ticker__group', track);
    if (!group) return;
    var copy = group.cloneNode(true); copy.setAttribute('aria-hidden', 'true');
    track.appendChild(copy);
  });

  /* ---------- floating nav ---------- */
  var nav = $('.fnav');
  if (nav) {
    var pill = $('.fnav__pill', nav);
    var links = $$('.fnav__inner a', nav);
    var showAfter = $('[data-nav-show]');
    var sections = links.map(function (a) {
      var id = a.getAttribute('data-target');
      return id ? document.getElementById(id) : null;
    });
    var current = null;

    function movePill(a, instant) {
      if (!a) { pill.style.width = '0px'; return; }
      if (instant) pill.style.transition = 'none';
      pill.style.width = a.offsetWidth + 'px';
      pill.style.transform = 'translateX(' + a.offsetLeft + 'px)';
      if (instant) { pill.offsetWidth; pill.style.transition = ''; }
    }
    function setActive(a, instant) {
      if (a === current && !instant) return;
      current = a;
      links.forEach(function (l) { l.classList.toggle('is-active', l === a); });
      movePill(a, instant);
    }
    var defaultActive = $('a.is-default', nav);

    var tops = [], limit = 0, pageH = 0, viewH = 0, navOn = null;
    function measureNav() {
      var y = window.scrollY;
      viewH = window.innerHeight;
      limit = showAfter ? showAfter.offsetTop + showAfter.offsetHeight * 0.55 : viewH * 0.6;
      tops = sections.map(function (s) { return s ? s.getBoundingClientRect().top + y : Infinity; });
      pageH = document.documentElement.scrollHeight;
    }
    function onScroll() {
      var y = window.scrollY;
      var on = y > limit;
      if (on !== navOn) { navOn = on; nav.classList.toggle('is-on', on); }
      // active section: the last one whose top passed the middle of the screen
      var mid = y + viewH * 0.5;
      var active = defaultActive;
      tops.forEach(function (t, i) { if (t <= mid) active = links[i]; });
      // at the very bottom, Contact wins
      if (viewH + y >= pageH - 4) {
        var last = links[links.length - 1];
        if (sections[links.length - 1]) active = last;
      }
      setActive(active);
    }
    onMeasure(measureNav);
    window.addEventListener('scroll', perFrame(onScroll), { passive: true });
    window.addEventListener('resize', function () { movePill(current, true); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measureNav(); setActive(current || defaultActive, true); onScroll(); });
    setActive(defaultActive, true);
    onScroll();
  }

  /* ---------- copy email ---------- */
  var toast = null;
  function showToast(text, host) {
    if (!toast) { toast = document.createElement('div'); toast.className = 'toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast); }
    toast.textContent = text;
    toast.classList.add('is-on');
    clearTimeout(showToast.t);
    showToast.t = setTimeout(function () { toast.classList.remove('is-on'); }, 1800);
  }
  $$('[data-copy]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (!finePointer || !navigator.clipboard) return; // phones: let mailto open the mail app
      e.preventDefault();
      navigator.clipboard.writeText(a.getAttribute('data-copy')).then(function () {
        showToast('Email copied');
        cursorFlash('Copied!');
      }, function () { window.location.href = a.href; });
    });
  });

  /* ---------- lightbox for screens ---------- */
  var box = null;
  function openBox(src, alt) {
    if (!box) {
      box = document.createElement('div'); box.className = 'lightbox'; box.setAttribute('data-cursor', 'Close');
      box.innerHTML = '<img alt=""><button class="lightbox__close" type="button">Close</button>';
      document.body.appendChild(box);
      box.addEventListener('click', closeBox);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeBox(); });
    }
    var img = $('img', box); img.src = src; img.alt = alt || '';
    raf(function () { box.classList.add('is-on'); });
  }
  function closeBox() { if (box) box.classList.remove('is-on'); }
  $$('[data-zoom]').forEach(function (img) {
    img.addEventListener('click', function () { openBox(img.getAttribute('data-zoom') || img.currentSrc || img.src, img.alt); });
  });

  /* ---------- scroll-driven showcase: steps on the left, screen on the right ---------- */
  $$('.scrolly').forEach(function (el) {
    var steps = $$('.scrolly__step', el), screens = $$('.scrolly__screen', el), list = $('.scrolly__steps', el);
    var n = steps.length, cur = 0, top = 0, total = 1, lastP = -1;
    function measure() {
      top = el.getBoundingClientRect().top + window.scrollY;
      total = Math.max(1, el.offsetHeight - window.innerHeight);
    }
    function set(i) {
      if (i === cur) return; cur = i;
      steps.forEach(function (s, k) { s.classList.toggle('is-active', k === i); });
      screens.forEach(function (s, k) { s.classList.toggle('is-active', k === i); });
    }
    function update() {
      if (window.innerWidth <= 900) return;
      var p = Math.min(1, Math.max(0, (window.scrollY - top) / total));
      if (Math.abs(p - lastP) < 0.0005) return;
      lastP = p;
      list.style.setProperty('--p', p.toFixed(4));
      set(Math.min(n - 1, Math.floor(p * n)));
    }
    onMeasure(function () { measure(); lastP = -1; update(); });
    window.addEventListener('scroll', perFrame(update), { passive: true });
    steps.forEach(function (s, k) {
      s.addEventListener('click', function () {
        if (window.innerWidth <= 900) return;
        measure();
        window.scrollTo({ top: top + total * (k + 0.5) / n, behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    });
  });

  /* ---------- touch: colour photos when they reach the middle of the screen ---------- */
  if (!finePointer && 'IntersectionObserver' in window) {
    var colourIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-colour', e.isIntersecting); });
    }, { rootMargin: '-35% 0px -35% 0px' });
    $$('[data-colour]').forEach(function (el) { colourIO.observe(el); });
  }

  /* ---------- everything below is for mouse users only ---------- */
  if (!finePointer) return;

  /* custom cursor: gradient arrow (tip = hotspot) + label chip, follows the mouse exactly */
  var cursor = document.createElement('div');
  cursor.className = 'cursor is-hidden';
  cursor.setAttribute('aria-hidden', 'true');
  // 2026-12-01: back to the gradient dot, and no labels (the chip stays in the markup
  // but is hidden in CSS). The arrow version, for reference:
  //   cursor.innerHTML = '<div class="cursor__in">' +
  //     '<svg class="cursor__arrow" width="27" height="27" viewBox="0 0 27 27">' +
  //       /* same stops as --grad, which an SVG fill cannot read */
  //       '<defs><linearGradient id="cursorGrad" x1="0" y1="0" x2="1" y2="1">' +
  //         '<stop offset="0" stop-color="#E8A3B3"/><stop offset=".5" stop-color="#F3BE98"/><stop offset="1" stop-color="#F4DC8E"/>' +
  //       '</linearGradient></defs>' +
  //       '<path d="M3 3 L23 11.5 L13.75 14.25 L10.75 23.5 Z" fill="url(#cursorGrad)" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>' +
  //     '</svg>' +
  //     '<div class="cursor__chip">You</div></div>';
  cursor.innerHTML = '<div class="cursor__in"><div class="cursor__dot"></div><div class="cursor__chip">You</div></div>';
  document.body.appendChild(cursor);
  doc.classList.add('has-cursor');
  var chip = $('.cursor__chip', cursor);
  var mx = -100, my = -100, cx = -100, cy = -100;
  var label = 'You', flashUntil = 0;

  function cursorFlash(text) { chip.textContent = text; flashUntil = Date.now() + 1200; }

  document.addEventListener('mousemove', function (e) {
    mx = e.clientX; my = e.clientY;
    if (cx < -50) { cx = mx; cy = my; }
    cursor.classList.remove('is-hidden');
    var t = e.target.closest ? e.target.closest('[data-cursor]') : null;
    var next = t ? t.getAttribute('data-cursor') : 'You';
    if (next !== label && Date.now() > flashUntil) { label = next; chip.textContent = next; }
    cursor.classList.toggle('on-dark', !!(e.target.closest && e.target.closest('.footer, .lightbox')));
  }, { passive: true });
  document.addEventListener('mouseleave', function () { cursor.classList.add('is-hidden'); });
  document.addEventListener('mousedown', function () { cursor.classList.add('is-pressed'); });
  document.addEventListener('mouseup', function () { cursor.classList.remove('is-pressed'); });

  /* hover preview on the work index */
  var preview = $('.preview');
  var rows = $$('.index__row');
  var px = 0, py = 0, prevX = 0, rot = -4, activeRow = null;
  function setRow(row) {
    if (!preview || row === activeRow) return;
    activeRow = row;
    if (!row) { preview.classList.remove('is-on'); return; }
    var key = row.getAttribute('data-cover');
    $$('.cover', preview).forEach(function (c) { c.classList.toggle('is-on', c.getAttribute('data-cover') === key); });
    if (!preview.classList.contains('is-on')) { px = mx; py = my; }
    preview.classList.add('is-on');
  }
  if (preview) {
    rows.forEach(function (row) {
      row.addEventListener('mouseenter', function () { setRow(row); });
      row.addEventListener('mouseleave', function () { if (activeRow === row) setRow(null); });
    });
  }
  /* scrolling moves the page under a still cursor without mouse events, so check what is under it now */
  window.addEventListener('scroll', perFrame(function () {
    if (mx < 0) return;
    var el = document.elementFromPoint(mx, my);
    setRow(el && el.closest ? el.closest('.index__row') : null);
  }), { passive: true });

  /* hero parallax + aura that leans toward the cursor */
  var product = $('.hero__word--product');
  var designer = $('.hero__word--designer');
  var photo = $('.hero__photo');
  var aura = $('.hero__aura');
  var heroParallax = product && !reduceMotion && window.innerWidth > 860;

  /* case cover phones float slightly with the cursor */
  var cover = $('.case-cover');
  var coverPhones = cover ? $$('.case-cover__phone', cover) : [];
  var cvx = 0, cvy = 0;

  /* results panel shine follows the cursor */
  var panel = $('.panel');
  var shine = panel ? $('.panel__shine', panel) : null;

  var scale = 0.6;
  var lastCursor = '', lastPreview = '', lastScroll = -1;
  function tick() {
    var now = Date.now();
    var y = window.scrollY;

    /* 1. read layout once, before anything is written this frame */
    var cr = coverPhones.length && !reduceMotion ? cover.getBoundingClientRect() : null;
    var pr = shine ? panel.getBoundingClientRect() : null;

    /* 2. write */
    cx = mx; cy = my; // follow the mouse exactly, no trailing
    var ct = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
    if (ct !== lastCursor) { lastCursor = ct; cursor.style.transform = ct; }
    cursor.classList.toggle('is-plain', label === 'You' && now > flashUntil);
    if (now > flashUntil && chip.textContent !== label) chip.textContent = label;

    if (preview) {
      px = lerp(px, mx, 0.14); py = lerp(py, my, 0.14);
      var vx = px - prevX; prevX = px;
      rot = lerp(rot, -4 + Math.max(-12, Math.min(12, vx * 0.6)), 0.12);
      scale = lerp(scale, activeRow ? 1 : 0.6, 0.14);
      var pt = 'translate3d(' + (px + 60).toFixed(1) + 'px,' + py.toFixed(1) + 'px,0) scale(' + scale.toFixed(3) + ') rotate(' + rot.toFixed(2) + 'deg)';
      if (pt !== lastPreview) { lastPreview = pt; preview.style.transform = pt; }
    }

    if (heroParallax && y < window.innerHeight * 1.2) {
      if (y !== lastScroll) {
        lastScroll = y;
        product.style.translate = '0 ' + (y * 0.18).toFixed(1) + 'px';
        designer.style.translate = '0 ' + (y * -0.08).toFixed(1) + 'px';
        photo.style.translate = '0 ' + (y * 0.06).toFixed(1) + 'px';
      }
      aura.style.setProperty('--ax', ((mx / window.innerWidth - 0.5) * 40).toFixed(1) + 'px');
      aura.style.setProperty('--ay', ((my / window.innerHeight - 0.5) * 30).toFixed(1) + 'px');
    }

    if (cr && cr.bottom > 0 && cr.top < window.innerHeight) {
      var inside = mx > cr.left && mx < cr.right && my > cr.top && my < cr.bottom;
      var tx = inside ? ((mx - cr.left) / cr.width - 0.5) : 0;
      var ty = inside ? ((my - cr.top) / cr.height - 0.5) : 0;
      var ncx = lerp(cvx, tx, 0.08), ncy = lerp(cvy, ty, 0.08);
      if (doc.classList.contains('is-ready') && (Math.abs(ncx - cvx) > 0.0002 || Math.abs(ncy - cvy) > 0.0002)) {
        cvx = ncx; cvy = ncy;
        coverPhones.forEach(function (p, i) {
          var depth = [14, 22, 30, 22, 14][i] || 18;
          p.style.translate = (cvx * depth).toFixed(2) + 'px ' + (cvy * depth).toFixed(2) + 'px';
        });
      }
    }

    if (pr && my > pr.top && my < pr.bottom) {
      shine.style.setProperty('--sx', ((mx - pr.left) - pr.width * 0.25).toFixed(0) + 'px');
    }

    raf(tick);
  }
  raf(tick);
})();

/* onboarding prototype: each screen runs a short script (wait, tap, select an option, scroll, next) while it is on screen */
(function () {
  var root = document.querySelector('[data-proto]');
  if (!root) return;
  var screens = [].slice.call(root.querySelectorAll('.proto__screen'));
  var steps = [].slice.call(root.querySelectorAll('.proto__steps li'));
  var tap = root.querySelector('.proto__tap');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var i = 0, timers = [], visible = false, scrollPx = 0;
  var TAP = 260, MOVE = 650;
  function clear() { timers.forEach(clearTimeout); timers = []; }
  function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function parse(s) { return (s.getAttribute('data-script') || 'wait:2000;next').split(';').map(function (a) { var p = a.split(':'); return { op: p[0], arg: p[1] || '' }; }); }
  function length(s) { return parse(s).reduce(function (t, a) { return t + (a.op === 'wait' ? +a.arg : a.op === 'tap' || a.op === 'sel' ? TAP : a.op === 'scroll' ? 0 : 0); }, 0); }
  function reset(s) {
    [].forEach.call(s.querySelectorAll('.proto__sel'), function (o) { o.style.transition = 'none'; o.classList.remove('is-on'); o.getBoundingClientRect(); o.style.transition = ''; });
    var sc = s.querySelector('.proto__scroll'); if (sc) sc.style.transform = '';
  }
  function tapAt(x, y) {
    tap.style.left = (3.04 + 93.92 * x / 390) + '%';
    tap.style.top = (1.451 + 97.09 * y / 844) + '%';
    tap.classList.remove('is-on'); tap.getBoundingClientRect(); tap.classList.add('is-on');
  }
  function bar(k, ms) {
    steps.forEach(function (li) { var b = li.querySelector('.proto__bar i'); if (b) b.style.animation = 'none'; });
    var b = steps[k] && steps[k].querySelector('.proto__bar i');
    if (b && ms) { b.getBoundingClientRect(); b.style.animation = 'proto-bar ' + ms + 'ms linear forwards'; }
  }
  var EASE = 'cubic-bezier(.32, .72, 0, 1)', DUR = 500, cleanup = null;
  function place(el, tf, op, filt, z) { el.style.transform = tf; el.style.opacity = op; el.style.filter = filt; el.style.zIndex = z; }
  /* dir: 'push' (forward), 'pop' (back) or 'fade' (loop to the start) */
  function go(n, dir) {
    n = (n + screens.length) % screens.length;
    if (n === i) return;
    clearTimeout(cleanup);
    var prev = screens[i], next = screens[n];
    screens.forEach(function (s) { if (s !== prev && s !== next) { s.style.transition = 'none'; s.classList.remove('is-active', 'is-moving'); place(s, '', '', '', ''); } });
    reset(next);
    next.style.transition = 'none'; prev.style.transition = 'none';
    if (dir === 'push') { place(next, 'translateX(100%)', '1', '', 3); place(prev, 'translateX(0)', '1', 'brightness(1)', 2); }
    else if (dir === 'pop') { place(next, 'translateX(-30%)', '1', 'brightness(.85)', 2); place(prev, 'translateX(0)', '1', '', 3); }
    else { place(next, 'none', '0', '', 3); place(prev, 'none', '1', '', 2); }
    next.classList.add('is-moving'); prev.classList.add('is-moving');
    next.getBoundingClientRect();
    var tr = 'transform ' + DUR + 'ms ' + EASE + ', filter ' + DUR + 'ms ' + EASE + ', opacity ' + (dir === 'fade' ? 450 : DUR) + 'ms ease';
    next.style.transition = tr; prev.style.transition = tr;
    if (dir === 'push') { place(next, 'translateX(0)', '1', '', 3); place(prev, 'translateX(-30%)', '1', 'brightness(.85)', 2); next.style.boxShadow = '-12px 0 28px rgba(20, 16, 40, .18)'; }
    else if (dir === 'pop') { place(next, 'translateX(0)', '1', 'brightness(1)', 2); place(prev, 'translateX(100%)', '1', '', 3); prev.style.boxShadow = '-12px 0 28px rgba(20, 16, 40, .18)'; }
    else { place(next, 'none', '1', '', 3); }
    prev.classList.remove('is-active'); next.classList.add('is-active');
    steps.forEach(function (li, k) { li.classList.toggle('is-active', k === n); });
    i = n; scrollPx = 0;
    /* its own timer, so a new script never cancels it */
    cleanup = setTimeout(function () {
      screens.forEach(function (s) { if (s !== screens[i]) { s.style.transition = 'none'; s.classList.remove('is-moving'); place(s, '', '', '', ''); s.style.boxShadow = ''; reset(s); } });
      screens[i].style.boxShadow = ''; screens[i].classList.remove('is-moving');
    }, DUR + 60);
  }
  function run() {
    clear();
    if (reduce || !visible) { bar(i, 0); return; }
    var s = screens[i], acts = parse(s), H = +s.getAttribute('data-h') || 844, t = 0;
    bar(i, length(s) + 200);
    acts.forEach(function (a) {
      if (a.op === 'wait') { t += +a.arg; return; }
      if (a.op === 'tap') { var xy = a.arg.split(','); later(t, function () { tapAt(+xy[0], +xy[1]); }); t += TAP; return; }
      if (a.op === 'sel') {
        var parts = a.arg.split('@'), idx = +parts[0], xy2 = parts[1].split(',');
        later(t, function () { tapAt(+xy2[0], +xy2[1] - scrollPx); });
        later(t + 140, function () { var o = s.querySelectorAll('.proto__sel')[idx]; if (o) o.classList.toggle('is-on'); });
        t += TAP; return;
      }
      if (a.op === 'on') { var oi = +a.arg; later(t + 140, function () { var o = s.querySelectorAll('.proto__sel')[oi]; if (o) o.classList.add('is-on'); }); return; }
      if (a.op === 'scroll') { var px = +a.arg; later(t, function () { scrollPx = px; var sc = s.querySelector('.proto__scroll'); if (sc) sc.style.transform = 'translateY(' + (-px / H * 100) + '%)'; }); return; }
      if (a.op === 'next') { later(t + 120, function () { go(i + 1, i === screens.length - 1 ? 'fade' : 'push'); run(); }); }
    });
  }
  steps.forEach(function (li, k) {
    li.querySelector('button').addEventListener('click', function () { if (k === i) return; clear(); go(k, k < i ? 'pop' : 'push'); run(); });
  });
  if (reduce) { screens.forEach(function (s) { [].forEach.call(s.querySelectorAll('.proto__sel'), function (o) { o.classList.add('is-on'); }); }); }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { var v = en[0].isIntersecting; if (v !== visible) { visible = v; run(); } }, { threshold: 0.35 }).observe(root);
  } else { visible = true; run(); }
})();

/* motivation screens: each plays its loop while it is on screen */
(function () {
  var phones = [].slice.call(document.querySelectorAll('[data-live]'));
  if (!phones.length) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var C = 653.45;
  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function goal(el) {
    var prog = el.querySelector('.g-prog'), num = el.querySelector('.g-num'), t0 = 0, raf = 0;
    function set(p) { prog.style.strokeDashoffset = (C * (1 - p)).toFixed(1); num.textContent = Math.round(p * 25) + ' min'; }
    function frame(now) {
      if (!t0) t0 = now;
      var t = (now - t0) % 6800, p;
      if (t < 400) p = 0;
      else if (t < 2300) p = .8 * ease((t - 400) / 1900);
      else if (t < 2900) p = .8;
      else if (t < 3700) p = .8 + .2 * ease((t - 2900) / 800);
      else p = 1;
      el.classList.toggle('is-closed', t >= 3700 && t < 6400);
      if (t >= 6400) p = 1 - ease((t - 6400) / 400);
      set(p);
      raf = requestAnimationFrame(frame);
    }
    return { start: function () { t0 = 0; raf = requestAnimationFrame(frame); }, stop: function () { cancelAnimationFrame(raf); }, still: function () { set(1); el.classList.add('is-closed'); } };
  }
  function streak(el) {
    var num = el.querySelector('.s-num'), timers = [];
    function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function show(n) { num.textContent = n; num.classList.remove('is-tick'); num.getBoundingClientRect(); num.classList.add('is-tick'); }
    function cycle() {
      el.classList.remove('is-done', 'is-playing'); num.textContent = '9'; el.getBoundingClientRect(); el.classList.add('is-playing');
      at(1300, function () { show(10); }); at(2000, function () { show(11); }); at(2700, function () { show(12); });
      at(3100, function () { el.classList.add('is-done'); });
      at(6200, cycle);
    }
    return { start: cycle, stop: function () { timers.forEach(clearTimeout); timers = []; }, still: function () { num.textContent = '12'; el.classList.add('is-done'); } };
  }
  function freeze(el) {
    return { start: function () { el.classList.add('is-playing'); }, stop: function () { el.classList.remove('is-playing'); }, still: function () {} };
  }
  phones.forEach(function (el) {
    var kind = el.getAttribute('data-live');
    var p = kind === 'goal' ? goal(el) : kind === 'streak' ? streak(el) : freeze(el);
    if (reduce || !('IntersectionObserver' in window)) { p.still(); return; }
    var on = false;
    new IntersectionObserver(function (en) {
      var v = en[0].isIntersecting;
      if (v && !on) { on = true; p.start(); } else if (!v && on) { on = false; p.stop(); }
    }, { threshold: 0.4 }).observe(el);
  });
})();

/* Kind words carousel: arrow buttons scroll by one card; hidden when everything fits */
(function () {
  var navs = document.querySelectorAll('.cnav[data-for]');
  Array.prototype.forEach.call(navs, function (nav) {
    var track = document.getElementById(nav.getAttribute('data-for'));
    if (!track) return;
    var prev = nav.querySelector('[data-dir="-1"]'), next = nav.querySelector('[data-dir="1"]');
    function step() { var card = track.firstElementChild; if (!card) return 0; var gap = parseFloat(getComputedStyle(track).columnGap) || 0; return card.getBoundingClientRect().width + gap; }
    function update() {
      var max = track.scrollWidth - track.clientWidth;
      nav.classList.toggle('is-static', max <= 2);
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max - 2;
    }
    [prev, next].forEach(function (b) {
      b.addEventListener('click', function () { track.scrollBy({ left: step() * Number(b.getAttribute('data-dir')), behavior: 'smooth' }); });
    });
    track.addEventListener('scroll', function () { window.requestAnimationFrame(update); }, { passive: true });
    window.addEventListener('resize', update);
    update();
  });
})();

/* Case pages: the link above the title says where it leads.
   Came from the home page: "Home" and back to the same spot. Came from Work: "All work", back to the same spot.
   Opened directly or from elsewhere: "All work", to the Work page. */
(function () {
  var link = document.querySelector('[data-back]');
  if (!link || !document.referrer) return;
  var ref;
  try { ref = new URL(document.referrer); } catch (e) { return; }
  if (ref.origin !== location.origin) return;
  var clean = function (p) { return p.replace(/index\.html$/, ''); };
  var home = clean(new URL('../../', location.href).pathname);
  var work = clean(new URL('../', location.href).pathname);
  var from = clean(ref.pathname);
  var label = link.querySelector('.back__label');
  if (from === home) {
    label.textContent = 'Home';
    link.setAttribute('href', '../../');
    link.setAttribute('data-cursor', 'Home');
  } else if (from !== work) { return; }
  link.addEventListener('click', function (e) {
    if (window.history.length > 1) { e.preventDefault(); window.history.back(); }
  });
})();
