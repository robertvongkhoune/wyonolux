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

  /* ---------- Newsletter pop-up (every Subscribe button) ---------- */
  (function () {
    var css = '' +
      '.wx-nl{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(10,10,11,.72);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);opacity:0;transition:opacity .2s ease}' +
      '.wx-nl.wx-on{opacity:1}' +
      '.wx-nl[hidden]{display:none !important}' +
      '.wx-nl-box{outline:none;position:relative;width:100%;max-width:520px;max-height:calc(100vh - 40px);overflow:auto;background:#16161A;color:#FFFFFF;border-radius:28px;padding:40px 36px 32px;box-shadow:0 30px 80px rgba(0,0,0,.5);font-family:Inter,system-ui,sans-serif;transform:translateY(16px) scale(.98);transition:transform .25s ease}' +
      '.wx-nl.wx-on .wx-nl-box{transform:none}' +
      '.wx-nl-x{position:absolute;top:16px;right:16px;width:40px;height:40px;border-radius:999px;border:1px solid #3A3A40;background:transparent;color:#FFFFFF;display:flex;align-items:center;justify-content:center;cursor:pointer}' +
      '.wx-nl-x:hover{border-color:#E4FF3C;color:#E4FF3C}' +
      '.wx-nl-tag{display:inline-block;background:#E4FF3C;color:#0A0A0B;border-radius:999px;padding:6px 12px;font-size:11px;font-weight:700;letter-spacing:.1em}' +
      '.wx-nl h2{font-family:Anton,sans-serif;font-weight:400;font-size:52px;line-height:.95;margin:18px 0 12px;color:#E6E3FF;letter-spacing:.01em}' +
      '.wx-nl h2 span{color:#E4FF3C}' +
      '.wx-nl p{margin:0 0 18px;font-size:15px;line-height:1.55;color:#C9C9CF}' +
      '.wx-nl ul{list-style:none;margin:0 0 24px;padding:0;display:grid;gap:10px}' +
      '.wx-nl li{display:flex;align-items:center;gap:10px;font-size:12px;font-weight:700;letter-spacing:.1em}' +
      '.wx-nl li a{color:#FFFFFF;text-decoration:none;border-bottom:1px solid transparent}.wx-nl li a:hover{color:#E4FF3C;border-bottom-color:#E4FF3C}' +
      '.wx-nl li:before{content:"";width:8px;height:8px;border-radius:999px;background:#5B3CFF;flex:none}' +
      '.wx-nl form{display:flex;gap:10px;flex-wrap:wrap}' +
      '.wx-nl input[type=email]{flex:1 1 220px;min-width:0;height:54px;border-radius:999px;border:1px solid #3A3A40;background:#0A0A0B;color:#FFFFFF;padding:0 22px;font-size:16px;font-family:inherit;outline:none}' +
      '.wx-nl input[type=email]:focus{border-color:#E4FF3C}' +
      '.wx-nl button[type=submit]{flex:none;height:54px;padding:0 26px;border-radius:999px;border:0;background:#E4FF3C;color:#0A0A0B;font-size:13px;font-weight:800;letter-spacing:.1em;cursor:pointer;font-family:inherit}' +
      '.wx-nl button[type=submit]:disabled{opacity:.6;cursor:default}' +
      '.wx-nl-msg{min-height:20px;margin-top:10px;font-size:13px;color:#FF6B3D}' +
      '.wx-nl-fine{margin-top:6px;font-size:12px;color:#8A8A93}' +
      '.wx-nl-fine a{color:#C9C9CF;text-decoration:underline}' +
      '.wx-nl-done{text-align:center;padding:12px 0 4px}' +
      '.wx-nl-done .wx-nl-check{width:64px;height:64px;border-radius:999px;background:#E4FF3C;color:#0A0A0B;display:flex;align-items:center;justify-content:center;margin:0 auto}' +
      '@media (max-width:520px){.wx-nl{align-items:flex-end;padding:0}.wx-nl-box{border-radius:28px 28px 0 0;padding:36px 22px 28px;max-height:92vh}.wx-nl h2{font-size:42px}.wx-nl button[type=submit]{width:100%}}';
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

    var wrap = document.createElement('div');
    wrap.className = 'wx-nl'; wrap.hidden = true;
    wrap.innerHTML = '' +
      '<div class="wx-nl-box" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="wx-nl-title">' +
        '<button type="button" class="wx-nl-x" aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '<div class="wx-nl-form">' +
          '<span class="wx-nl-tag">FREE WEEKLY NEWSLETTER</span>' +
          '<h2 id="wx-nl-title">PLUG IN.<br><span>LEVEL UP.</span></h2>' +
          '<p>One email a week with the best of Wyonolux: clear guides, honest picks and tech worth your money.</p>' +
          '<ul><li><a href="/#latest">WEEKLY TECH BRIEFING</a></li><li><a href="/search.html?q=buying">NEW GUIDES &amp; BUYING ADVICE</a></li><li><a href="/search.html?q=budget">DEALS WORTH YOUR MONEY</a></li></ul>' +
          '<form novalidate>' +
            '<label for="wx-nl-email" style="position:absolute;left:-9999px">Email address</label>' +
            '<input type="email" id="wx-nl-email" placeholder="you@email.com" autocomplete="email" required>' +
            '<input type="text" name="company" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">' +
            '<button type="submit">JOIN FREE</button>' +
          '</form>' +
          '<div class="wx-nl-msg" role="status" aria-live="polite"></div>' +
          '<div class="wx-nl-fine">No spam. Unsubscribe anytime. See our <a href="/pages/privacy.html">Privacy Policy</a>.</div>' +
        '</div>' +
        '<div class="wx-nl-done" hidden>' +
          '<div class="wx-nl-check"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></div>' +
          '<h2>YOU’RE <span>IN!</span></h2>' +
          '<p>Thanks for subscribing. Your first Wyonolux briefing lands in your inbox this week.</p>' +
          '<button type="submit" class="wx-nl-ok">KEEP READING</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(wrap);

    var box = $('.wx-nl-box', wrap), f = $('form', wrap), em = $('#wx-nl-email', wrap), hp = $('input[name=company]', wrap);
    var go = $('button[type=submit]', f), msg2 = $('.wx-nl-msg', wrap), formView = $('.wx-nl-form', wrap), doneView = $('.wx-nl-done', wrap);
    var before = null, busy2 = false;
    var fail2 = 'We couldn’t sign you up just now. Please try again in a minute.';

    function open() {
      before = document.activeElement;
      if (!$('[data-if="menuOpen"]') || $('[data-if="menuOpen"]').hidden) { /* menu closed */ } else { setMenu(false); }
      wrap.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      requestAnimationFrame(function () { wrap.classList.add('wx-on'); });
      var touch = window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches;
      setTimeout(function () {
        if (!doneView.hidden) $('.wx-nl-ok', wrap).focus({ preventScroll: true });
        else if (touch) box.focus({ preventScroll: true });
        else em.focus();
      }, 60);
    }
    function close() {
      wrap.classList.remove('wx-on');
      setTimeout(function () { wrap.hidden = true; }, 180);
      document.documentElement.style.overflow = '';
      if (before && before.focus) before.focus();
    }
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href="#subscribe"], a[href="/#subscribe"]');
      if (!a) return;
      e.preventDefault();
      open();
    });
    $('.wx-nl-x', wrap).addEventListener('click', close);
    $$('ul a', wrap).forEach(function (a) { a.addEventListener('click', close); });
    $('.wx-nl-ok', wrap).addEventListener('click', close);
    wrap.addEventListener('mousedown', function (e) { if (e.target === wrap) close(); });
    document.addEventListener('keydown', function (e) {
      if (wrap.hidden) return;
      if (e.key === 'Escape') { close(); return; }
      if (e.key === 'Tab') {
        var items = $$('button, input:not([tabindex="-1"]), a[href]', box).filter(function (el) { return el.offsetParent !== null; });
        if (!items.length) return;
        var first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    em.addEventListener('input', function () { msg2.textContent = ''; });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy2) return;
      var email = em.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg2.textContent = 'Please enter a valid email address.'; em.focus(); return; }
      busy2 = true; go.disabled = true; go.textContent = 'JOINING…'; msg2.textContent = '';
      fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email, company: hp.value })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (res.ok && data.ok) {
            formView.hidden = true; doneView.hidden = false; $('.wx-nl-ok', wrap).focus();
            show('subOpen', false); show('subDone', true);
          } else msg2.textContent = data.message || fail2;
        });
      }).catch(function () { msg2.textContent = fail2; }).then(function () {
        busy2 = false; go.disabled = false; go.textContent = 'JOIN FREE';
      });
    });
  })();

  /* ---------- Contact + Advertise pages: send the form to /api/contact ---------- */
  function messageForm(formId, lineId, doneId, kind, label) {
    var cf = document.getElementById(formId);
    if (!cf) return;
    var line = document.getElementById(lineId), done = document.getElementById(doneId);
    var btn = $('button[type=submit]', cf), sending = false;
    var fail3 = 'We couldn\u2019t send your message just now. Please try again in a minute, or email ' + (kind === 'advertise' ? 'Marketing@Wyonolux.com' : 'support@wyonolux.com') + '.';
    var f = function (n) { return cf.elements[n]; };
    var val = function (n) { return f(n) ? f(n).value.trim() : ''; };
    cf.addEventListener('input', function () { line.textContent = ''; });
    cf.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;
      var name = val('name'), email = val('email'), msg = val('message');
      if (!name) { line.textContent = 'Please tell us your name.'; f('name').focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { line.textContent = 'Please enter a valid email address.'; f('email').focus(); return; }
      if (f('org') && !val('org')) { line.textContent = 'Please tell us your company or brand.'; f('org').focus(); return; }
      if (msg.length < 10) { line.textContent = 'Please write a little more so we can help.'; f('message').focus(); return; }
      sending = true; btn.disabled = true; btn.textContent = 'SENDING\u2026'; line.textContent = '';
      fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: kind, name: name, email: email, topic: val('topic'), org: val('org'), website: val('website'),
          interest: val('interest'), budget: val('budget'), message: msg, company: val('company'), page: document.referrer || '' })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (res.ok && data.ok) {
            cf.hidden = true; done.hidden = false;
            done.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } else {
            line.textContent = data.message || fail3;
            if (data.field && f(data.field)) f(data.field).focus();
          }
        });
      }).catch(function () { line.textContent = fail3; }).then(function () {
        sending = false; btn.disabled = false; btn.textContent = label;
      });
    });
  }
  messageForm('wx-contact', 'wx-c-msgline', 'wx-c-done', 'contact', 'SEND MESSAGE');
  messageForm('wx-advertise', 'wx-a-msgline', 'wx-a-done', 'advertise', 'SEND INQUIRY');

  /* ---------- Explore button: open a random article ---------- */
  // The list comes from the sitemap, so new articles join automatically.
  // Without the list (offline, or an error) the link falls back to the full article library.
  (function () {
    var pool = null;
    function load() {
      if (pool) return Promise.resolve(pool);
      return fetch('/sitemap.xml').then(function (r) { return r.text(); }).then(function (xml) {
        var found = xml.match(/<loc>[^<]*\/articles\/[^<]+<\/loc>/g) || [];
        pool = found.map(function (l) { return new URL(l.slice(5, -6)).pathname; });
        return pool;
      });
    }
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-surprise]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
      e.preventDefault();
      var fallback = a.getAttribute('href');
      load().then(function (list) {
        if (!list.length) { location.href = fallback; return; }
        var last = null;
        try { last = sessionStorage.getItem('wx-last-surprise'); } catch (err) {}
        var pick = list[Math.floor(Math.random() * list.length)];
        if (list.length > 1) while (pick === last) pick = list[Math.floor(Math.random() * list.length)];
        try { sessionStorage.setItem('wx-last-surprise', pick); } catch (err) {}
        location.href = pick;
      }).catch(function () { location.href = fallback; });
    });
    // warm the list when someone is about to tap
    $$('a[data-surprise]').forEach(function (a) {
      ['mouseenter', 'touchstart', 'focus'].forEach(function (ev) { a.addEventListener(ev, function () { load().catch(function () {}); }, { once: true, passive: true }); });
    });
  })();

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
