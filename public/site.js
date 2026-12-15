/* Wyonolux site behaviour: phone menu, category carousel, newsletter form, search, tech calendar. */
(function () {
  'use strict';
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var show = function (key, on) { $$('[data-if="' + key + '"]').forEach(function (el) { el.hidden = !on; }); };
  var today = new Date().toISOString().slice(0, 10);

  /* ---------- Phone menu ---------- */
  var lastFocus = null;
  function setMenu(open) {
    show('menuOpen', open);
    $$('[data-on-click="openMenu"]').forEach(function (b) { b.setAttribute('aria-expanded', open ? 'true' : 'false'); });
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (open) {
      lastFocus = document.activeElement;
      var close = $('[data-if="menuOpen"] nav [data-on-click="closeMenu"]');
      if (close) close.focus();
    } else if (lastFocus && lastFocus.focus) {
      lastFocus.focus();
    }
  }
  $$('[data-on-click="openMenu"]').forEach(function (b) { b.addEventListener('click', function () { setMenu(true); }); });
  $$('[data-on-click="closeMenu"]').forEach(function (b) { b.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) {
    var panel = $('[data-if="menuOpen"]');
    if (e.key === 'Escape' && panel && !panel.hidden) setMenu(false);
  });

  /* ---------- Featured categories carousel ---------- */
  var track = $('[data-ref="setTrack"]');
  var prev = $('[data-on-click="prevCats"]');
  var next = $('[data-on-click="nextCats"]');
  function paint(btn, off) {
    if (!btn) return;
    btn.disabled = off;
    btn.style.background = off ? '#FFFFFF' : '#0A0A0B';
    btn.style.color = off ? '#A1A1AA' : '#FFFFFF';
    btn.style.borderColor = off ? '#C9C9CF' : '#0A0A0B';
    btn.style.cursor = off ? 'default' : 'pointer';
  }
  function measure() {
    if (!track) return;
    paint(prev, track.scrollLeft <= 4);
    paint(next, track.scrollLeft + track.clientWidth >= track.scrollWidth - 4);
  }
  function step(dir) {
    if (track) track.scrollBy({ left: dir * Math.max(288, track.clientWidth * 0.8), behavior: 'smooth' });
  }
  if (track) {
    track.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    if (prev) prev.addEventListener('click', function () { step(-1); });
    if (next) next.addEventListener('click', function () { step(1); });
    measure();
  }

  /* ---------- Tech calendar: hide past events ---------- */
  var homeEvents = $$('#events [data-end]');
  var shown = 0;
  homeEvents.forEach(function (el) {
    var keep = el.getAttribute('data-end') >= today && shown < 4;
    if (keep) shown++;
    el.hidden = !keep;
  });
  var calendar = $$('article[data-end]');
  if (calendar.length) {
    var left = 0;
    calendar.forEach(function (el) { var keep = el.getAttribute('data-end') >= today; el.hidden = !keep; if (keep) left++; });
    show('none', left === 0);
  }

  /* ---------- Newsletter form ---------- */
  var form = $('form[data-on-submit="subscribe"]');
  if (form) {
    var input = $('#email', form);
    var trap = $('#company', form);
    var btn = $('button[type="submit"]', form);
    var msg = $('#sub-msg');
    var busy = false;
    var say = function (t) { if (msg) msg.textContent = t; };
    var fail = 'We couldn’t sign you up just now. Please try again in a minute.';
    input.addEventListener('input', function () { say(''); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var email = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { say('Please enter a valid email address.'); input.focus(); return; }
      busy = true; btn.disabled = true; btn.textContent = 'JOINING…'; say('');
      fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email, company: trap ? trap.value : '' })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (res.ok && data.ok) { show('subOpen', false); show('subDone', true); }
          else say(data.message || fail);
        });
      }).catch(function () { say(fail); }).then(function () {
        busy = false; btn.disabled = false; btn.textContent = 'JOIN FREE';
      });
    });
  }

  /* ---------- Homepage: category filter + load more ---------- */
  var latest = $('#wx-latest');
  if (latest) {
    var PAGE = 12;
    var all = $$('[data-cat]', latest);
    var chips = $$('[data-filter]');
    var moreBtn = $('#wx-more');
    var countEl = $('#wx-latest-count');
    var filter = 'all', limit = PAGE;
    var paintChip = function (c, on) {
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
      c.style.background = on ? '#0A0A0B' : 'transparent';
      c.style.color = on ? '#FFFFFF' : '#0A0A0B';
    };
    var draw = function () {
      var pool = all.filter(function (c) { return filter === 'all' || c.getAttribute('data-cat') === filter; });
      all.forEach(function (c) { c.hidden = true; });
      pool.forEach(function (c, i) { c.hidden = i >= limit; });
      var shownN = Math.min(limit, pool.length);
      if (countEl) countEl.textContent = 'Showing ' + shownN + ' of ' + pool.length + ' articles';
      if (moreBtn) moreBtn.hidden = shownN >= pool.length;
    };
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        filter = c.getAttribute('data-filter'); limit = PAGE;
        chips.forEach(function (o) { paintChip(o, o === c); });
        draw();
      });
    });
    if (moreBtn) moreBtn.addEventListener('click', function () {
      var firstNew = $$('[data-cat]', latest).filter(function (c) { return c.hidden && (filter === 'all' || c.getAttribute('data-cat') === filter); })[0];
      limit += PAGE; draw();
      if (firstNew) { var link = firstNew.focus ? firstNew : null; if (link) link.focus({ preventScroll: true }); }
    });
    draw();
  }

  /* ---------- Article: reading progress + back to top ---------- */
  var bar = $('.wx-progress');
  var toTop = $('.wx-totop');
  var article = $('article.wx-body');
  if (bar || toTop) {
    var ticking = false;
    var onScroll = function () {
      ticking = false;
      var y = window.scrollY || document.documentElement.scrollTop;
      if (bar && article) {
        var start = article.offsetTop - window.innerHeight * 0.3;
        var end = article.offsetTop + article.offsetHeight - window.innerHeight;
        var pct = Math.min(1, Math.max(0, (y - start) / Math.max(1, end - start)));
        bar.style.width = (pct * 100).toFixed(2) + '%';
      }
      if (toTop) toTop.classList.toggle('wx-show', y > window.innerHeight * 1.2);
    };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
  }

  /* ---------- Article: share buttons ---------- */
  var shareBox = $('[data-share]');
  if (shareBox) {
    var pageUrl = window.location.origin + window.location.pathname;
    var pageTitle = (document.querySelector('h1') || {}).textContent || document.title;
    var enc = encodeURIComponent;
    var links = {
      x: 'https://twitter.com/intent/tweet?text=' + enc(pageTitle) + '&url=' + enc(pageUrl),
      facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + enc(pageUrl),
      linkedin: 'https://www.linkedin.com/sharing/share-offsite/?url=' + enc(pageUrl),
      email: 'mailto:?subject=' + enc(pageTitle) + '&body=' + enc('Thought you might like this from Wyonolux: ' + pageUrl)
    };
    $$('a[data-share]').forEach(function (a) { var k = a.getAttribute('data-share'); if (links[k]) a.href = links[k]; });
    var native = $('[data-share="native"]');
    if (native && navigator.share) {
      native.hidden = false;
      native.addEventListener('click', function () { navigator.share({ title: pageTitle, url: pageUrl }).catch(function () {}); });
    }
    var copy = $('[data-share="copy"]');
    if (copy) copy.addEventListener('click', function () {
      var label = copy.querySelector('span') || copy;
      var done = function () { label.textContent = 'Copied!'; setTimeout(function () { label.textContent = 'Copy link'; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(pageUrl).then(done, function () { window.prompt('Copy this link:', pageUrl); });
      else window.prompt('Copy this link:', pageUrl);
    });
  }

  /* ---------- Search ---------- */
  var q = $('#wx-q');
  if (q) {
    var grid = $('[data-hay]') && $('[data-hay]').parentNode;
    var cards = $$('[data-hay]');
    var summary = $('#wx-summary');
    var total = cards.length;
    var run = function () {
      var raw = q.value;
      var words = raw.toLowerCase().split(/\s+/).filter(Boolean);
      var hit = function (c, w) { var h = c.getAttribute('data-hay'); return h.indexOf(w) > -1 || h.indexOf(w.replace(/-/g, '')) > -1; };
      var inTitle = function (c) { var t = c.getAttribute('data-title'); return words.every(function (w) { return t.indexOf(w) > -1; }); };
      var matches = words.length ? cards.filter(function (c) { return words.every(function (w) { return hit(c, w); }); }) : cards.slice();
      if (words.length) matches = matches.filter(inTitle).concat(matches.filter(function (c) { return !inTitle(c); }));
      cards.forEach(function (c) { c.hidden = true; });
      matches.forEach(function (c) { c.hidden = false; grid.appendChild(c); });
      var n = matches.length;
      summary.textContent = !words.length ? 'All ' + total + ' articles'
        : n + (n === 1 ? ' result' : ' results') + ' for “' + raw.trim() + '”';
      show('hasQuery', words.length > 0);
      show('none', words.length > 0 && n === 0);
      var url = new URL(window.location.href);
      if (words.length) url.searchParams.set('q', raw.trim()); else url.searchParams.delete('q');
      history.replaceState(null, '', url);
    };
    q.addEventListener('input', run);
    $$('[data-on-click="k.pick"]').forEach(function (b) { b.addEventListener('click', function () { q.value = b.textContent.trim(); run(); q.focus(); }); });
    $$('[data-on-click="clear"]').forEach(function (b) { b.addEventListener('click', function () { q.value = ''; run(); q.focus(); }); });
    var start = new URL(window.location.href).searchParams.get('q');
    if (start) { q.value = start; run(); }
  }
})();
