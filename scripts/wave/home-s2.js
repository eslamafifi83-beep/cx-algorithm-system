<script>
/* Season 2 homepage (Dec 2026). Everything below fills itself from /api/content (admin), so a new episode,
   guest, quote, stat or platform shows here without a code change. The server runs this same script to
   prerender the page (lib/prerender.js), so it must never throw: every step is guarded. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); };
  var img = function (src, w) { return window.CXImg ? CXImg(src, w) : src; };
  var slug = function (s) { return window.CXLinks ? CXLinks.slugify(s) : String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  // Markdown-lite used by the admin: *word* = emphasis
  var md = function (s, tag) { return esc(s).replace(/\*([^*]+)\*/g, '<' + tag + '>$1</' + tag + '>'); };
  var plain = function (s) { return String(s || '').replace(/\*/g, ''); };
  var num = function (ep) { var m = String((ep && ep.eyebrow) || '').match(/\d+/); return m ? m[0].padStart(2, '0') : ''; };
  var mins = function (ep) { var m = String((ep && ep.duration) || '').match(/\d+/); return m ? +m[0] : 0; };
  var split = function (t) { t = String(t || ''); var i = t.indexOf(' — '); return i > 0 ? [t.slice(0, i), t.slice(i + 3)] : [t, '']; };
  // Hand-framed soundwave portraits (assets/wave/<name>.jpg, built by scripts/wave/norm.py). A guest without one uses the admin photo.
  var WAVE_FILES = { 'prof-kiron-ravindran': 1, 'david-carro': 1, 'ana-herranz': 1, 'kate-couling': 1, 'mohamed-soliman': 1, 'oleksandr-sasha-zablotskyi': 1, 'alexei-krasnov': 1, 'dr-jacqueline-baker': 1, 'jonathan-rabiei': 1, 'linda-trusler': 1, 'jeyhun-baloghlanov': 1, 'fouad-benyoub': 1, 'fouad-benyoub': 1, 'fouad-benyoub': 1, 'fouad-benyoub': 1, 'fouad-benyoub': 1, 'dr-eslam-afifi': 1 };
  var portrait = function (name, fallback) { var s = slug(name); return WAVE_FILES[s] ? '/assets/wave/' + s + '.jpg' : fallback; };
  var TINT = ['#2F9BFF', '#3A92FF', '#5287FF', '#6E7EF2', '#8C78DA', '#B98BB4', '#D9955F', '#E9A043', '#EE9338', '#F18631', '#F07A2B', '#EB6F26'];
  var HEIGHTS = [64, 76, 86, 70, 92, 80, 90, 74, 84, 68, 80, 72];

  var state = { eps: [], wave: [], sp: 0, quotes: [], q: 0 };
  var timers = [];

  /* ---------- hero copy ---------- */
  function renderHero(c) {
    var h = c.hero || {};
    var legacy = /where\s*\*?creativity|meets\s*\*?innovation|^explore how the world's leading brands/i;
    if (h.headlineLine1 && h.headlineLine2 && !legacy.test(h.headlineLine1 + ' ' + h.headlineLine2)) {
      $('xH1a').textContent = plain(h.headlineLine1);
      $('xH1b').textContent = plain(h.headlineLine2);
    }
    if (h.lede && !legacy.test(h.lede)) $('xLede').innerHTML = md(h.lede, 'strong');
  }

  function renderStats(c, eps) {
    var list = ((c.hero && c.hero.stats) || []).filter(function (s) { return s && s.value; });
    var out = [];
    list.forEach(function (s, i) {
      out.push(s);
      if (i === 0 && eps.length) out.push({ value: String(eps.length), label: 'Episodes' });
    });
    if (!list.length && eps.length) out.push({ value: String(eps.length), label: 'Episodes' });
    $('xStats').innerHTML = out.map(function (s) { return '<div class="x-stat"><b>' + esc(s.value) + '</b><span>' + esc(s.label) + '</span></div>'; }).join('');
  }

  function renderPlatforms(c) {
    if (!window.CXPlatforms) return;
    var list = CXPlatforms.resolve(c);
    var top = list.filter(function (p) { return /spotify|apple|youtube|amazon|pocketcasts/.test(p.key); });
    $('xListen').innerHTML = '<small>Listen on</small>' + top.map(function (p) {
      return '<a class="x-plat" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">' + CXPlatforms.icon(p, 26) + '<span>' + esc(p.name) + '</span></a>';
    }).join('');
    $('xListen').hidden = !top.length;
    var foot = $('footerPlatforms');
    if (foot) foot.innerHTML = list.map(function (p) {
      return '<a class="platform" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer" aria-label="Listen on ' + esc(p.name) + '">' + CXPlatforms.icon(p, 28) + '<span>' + esc(p.name) + '</span></a>';
    }).join('');
  }

  /* ---------- the soundwave of guests ---------- */
  function renderWave(c, eps) {
    var guests = ((c.guests && c.guests.items) || []).filter(function (g) { return g && g.name; });
    var byNum = {};
    eps.forEach(function (e, i) { byNum[num(e)] = i; });
    var items = guests.map(function (g) {
      var n = (String(g.episodeLabel || '').match(/\d+/) || [''])[0].padStart(2, '0');
      return { name: g.name, sub: g.company || '', label: n ? 'EP' + n : 'GUEST', n: +n || 99, photo: portrait(g.name, g.photo), epIdx: byNum[n] };
    }).sort(function (a, b) { return a.n - b.n; });
    var host = c.host || {};
    var hostItem = { name: 'Dr Eslam Afifi', sub: 'Your host', label: 'HOST', photo: portrait('Dr Eslam Afifi', host.photo || '/assets/dr-eslam-afifi.png'), host: true };
    items.splice(Math.min(5, items.length), 0, hostItem);
    state.wave = items;
    var last = 0;
    items.forEach(function (it, i) { if (!it.host) last = i; });
    state.sp = last;
    $('xWave').innerHTML = items.map(function (it, i) {
      var tint = TINT[i % TINT.length];
      return '<button type="button" class="x-bar' + (it.host ? ' host' : '') + '" data-i="' + i + '" aria-label="' + esc(it.name + (it.sub ? ', ' + it.sub : '')) + '" style="height:' + HEIGHTS[i % HEIGHTS.length] + '%;--x-tint:' + tint + ';background:linear-gradient(180deg,' + tint + '33,' + tint + '0d);animation-delay:-' + ((i * 0.6) % 4.8).toFixed(1) + 's">' +
        '<img src="' + esc(img(it.photo, 384)) + '" alt="" loading="' + (i === last ? 'eager' : 'lazy') + '" />' +
        '<span class="x-shade"></span><span class="x-cap"><span>' + esc(it.label) + '</span><b>' + esc(it.name) + '</b></span></button>';
    }).join('');
    setSpeaker(state.sp);
  }

  function setSpeaker(i) {
    var it = state.wave[i];
    if (!it) return;
    state.sp = i;
    var bars = $('xWave').querySelectorAll('.x-bar');
    for (var k = 0; k < bars.length; k++) bars[k].classList.toggle('on', k === i);
    $('xSpeaking').textContent = [it.label === 'HOST' ? 'Host' : it.label, it.name, it.sub].filter(Boolean).join(' · ');
  }

  function wireWave() {
    var box = $('xWave');
    var hold = false;
    var pick = function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('.x-bar') : null;
      if (b) setSpeaker(+b.getAttribute('data-i'));
    };
    box.addEventListener('mouseover', function (ev) { hold = true; pick(ev); });
    box.addEventListener('focusin', function (ev) { hold = true; pick(ev); });
    box.addEventListener('mouseleave', function () { hold = false; });
    box.addEventListener('focusout', function () { hold = false; });
    box.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('.x-bar') : null;
      if (!b) return;
      var it = state.wave[+b.getAttribute('data-i')];
      if (!b.classList.contains('on')) { setSpeaker(+b.getAttribute('data-i')); return; }
      // Second tap on the open portrait: that guest's episode (or the host page)
      if (it.host) location.href = '/about';
      else if (it.epIdx != null && window.CXLinks) location.href = CXLinks.episodeUrl(state.eps, it.epIdx);
    });
    if (!reduce) timers.push(setInterval(function () { if (!hold && state.wave.length) setSpeaker((state.sp + 1) % state.wave.length); }, 2800));
  }

  /* ---------- guest logos ---------- */
  function renderLogos(c) {
    var m = c.marquee || {};
    if (m.label) $('xLogosLabel').textContent = m.label;
    var items = (m.items || []).filter(function (x) { return x && x.logo; });
    if (!items.length) return;
    var one = items.map(function (x) { return '<span class="x-chip"><img src="' + esc(img(x.logo, 256)) + '" alt="' + esc(x.name || '') + '" loading="lazy" /></span>'; }).join('');
    $('xMarq').innerHTML = one + one;
  }

  /* ---------- latest episode ---------- */
  function secs(t) { var p = String(t).trim().split(':').map(Number); var s = 0; p.forEach(function (v) { s = s * 60 + (v || 0); }); return s; }
  function renderLatest(c, eps) {
    if (!eps.length) return;
    var i = eps.length - 1, e = eps[i];
    var href = window.CXLinks ? CXLinks.episodeUrl(eps, i) : '/episodes';
    var watch = e.video || href;
    var n = num(e), season = +n > 10 ? 'Season 2 · Episode ' + (+n - 10) : 'Episode ' + n;
    var t = split(e.title);
    $('xOnAir').innerHTML = esc(season) + ' out now — <a href="' + esc(href) + '">' + esc(t[0]) + (e.guest ? ' with ' + esc(e.guest) : '') + '</a>';
    $('xEyebrow').textContent = (+n > 10 ? 'Season 2' : 'Latest episode') + ' · Now streaming';
    $('xPlay').href = watch;
    if (/^https?:/.test(watch)) { $('xPlay').target = '_blank'; $('xPlay').rel = 'noopener'; }
    $('xPlayText').textContent = 'Watch ' + season.replace(' · ', ', ');
    $('xShot').href = watch;
    if (/^https?:/.test(watch)) { $('xShot').target = '_blank'; $('xShot').rel = 'noopener'; }
    $('xShotImg').src = img(e.image || '/assets/logo.png', 640);
    $('xShotImg').alt = e.title || '';
    $('xShotLen').textContent = 'PLAY' + (mins(e) ? ' · ' + mins(e) + ' MIN' : '');
    $('xNowLabel').textContent = 'Now showing · ' + season;
    $('xNowT').textContent = t[0];
    $('xNowS').textContent = t[1];
    if (e.guest) $('xGuestLine').innerHTML = '<img src="' + esc(img(portrait(e.guest, e.image), 128)) + '" alt="" /><div><b>' + esc(e.guest) + '</b><br /><span>' + esc(e.role || '') + '</span></div>';
    // Chapters as ticks on a timeline; each opens the video at that moment
    var total = mins(e) * 60;
    var ch = String(e.chapters || '').split('\n').map(function (l) { var p = l.split('|'); return p.length > 1 ? { s: secs(p[0]), t: p.slice(1).join('|').trim() } : null; }).filter(Boolean);
    if (ch.length && total) {
      var yt = /youtu/.test(e.video || '') ? e.video : '';
      $('xTrack').innerHTML = ch.map(function (x, k) {
        var pct = Math.min(99, Math.max(0.5, (x.s / total) * 100)).toFixed(2);
        var mm = Math.floor(x.s / 60) + ':' + String(x.s % 60).padStart(2, '0');
        var url = yt ? yt + (yt.indexOf('?') > -1 ? '&' : '?') + 't=' + x.s : href;
        return '<a class="x-tick" style="left:' + pct + '%" href="' + esc(url) + '"' + (yt ? ' target="_blank" rel="noopener"' : '') + ' data-k="' + k + '" aria-label="' + esc(mm + ' ' + x.t) + '"></a>';
      }).join('');
      var chap = $('xChap');
      var show = function (k) { var x = ch[k]; if (x) chap.textContent = Math.floor(x.s / 60) + ':' + String(x.s % 60).padStart(2, '0') + ' · ' + x.t; };
      show(0);
      var onTick = function (ev) { var a = ev.target && ev.target.closest ? ev.target.closest('.x-tick') : null; if (a) show(+a.getAttribute('data-k')); };
      $('xTrack').addEventListener('mouseover', onTick);
      $('xTrack').addEventListener('focusin', onTick);
      chap.textContent = ch.length + ' chapters · ' + chap.textContent;
    } else { $('xTrack').hidden = true; $('xChap').hidden = true; }
    // Watch + listen buttons
    var P = window.CXPlatforms ? CXPlatforms.resolve(c) : [];
    var icon = function (key) { for (var k = 0; k < P.length; k++) if (P[k].key === key) return CXPlatforms.icon(P[k], 22); return ''; };
    var url = function (key) { for (var k = 0; k < P.length; k++) if (P[k].key === key) return P[k].url; return ''; };
    var a = [];
    a.push('<a class="x-watch" href="' + esc(watch) + '"' + (/^https?:/.test(watch) ? ' target="_blank" rel="noopener"' : '') + '><i aria-hidden="true"><svg width="10" height="10" viewBox="0 0 12 12"><path d="M3 1.5v9l7.5-4.5z" fill="#E9A33D"/></svg></i>Watch now</a>');
    var sp = e.audio || url('spotify');
    if (sp && icon('spotify')) a.push('<a class="x-round" href="' + esc(sp) + '" target="_blank" rel="noopener" aria-label="Listen on Spotify" title="Spotify">' + icon('spotify') + '</a>');
    ['apple', 'amazon'].forEach(function (k) { if (url(k)) a.push('<a class="x-round" href="' + esc(url(k)) + '" target="_blank" rel="noopener" aria-label="Listen on ' + (k === 'apple' ? 'Apple Podcasts' : 'Amazon Music') + '">' + icon(k) + '</a>'); });
    a.push('<a href="' + esc(href) + '" style="font-size:14px;font-weight:500;margin-left:6px">Notes and transcript →</a>');
    $('xActions').innerHTML = a.join('');
  }

  /* ---------- season 1 reel ---------- */
  function renderReel(eps) {
    var s1 = eps.map(function (e, i) { return { e: e, i: i }; }).filter(function (x) { var n = +num(x.e); return n && n <= 10; });
    if (!s1.length) return;
    var total = s1.reduce(function (t, x) { return t + mins(x.e); }, 0);
    $('xS1Label').textContent = 'Season 1 · The complete collection · ' + s1.length + ' episodes' + (total ? ' · ' + total + ' min' : '');
    $('xReel').innerHTML = s1.map(function (x) {
      var e = x.e, href = window.CXLinks ? CXLinks.episodeUrl(eps, x.i) : '/episodes';
      var role = String(e.role || '');
      return '<a class="x-card" href="' + esc(href) + '"><div class="x-card-img"><img src="' + esc(img(portrait(e.guest, e.image), 256)) + '" alt="" loading="lazy" /><span class="x-duo"></span>' +
        '<span class="x-pill">EP ' + esc(num(e)) + (mins(e) ? ' · ' + mins(e) + ' MIN' : '') + '</span>' +
        '<span class="x-who"><b>' + esc(e.guest || '') + '</b><span>' + esc(role.length > 70 ? role.slice(0, 68) + '…' : role) + '</span></span></div>' +
        '<div class="x-card-t">' + esc(e.title || '') + '</div></a>';
    }).join('');
  }

  /* ---------- quotes ---------- */
  function renderQuotes(eps) {
    var qs = eps.map(function (e, i) { return { e: e, i: i }; }).filter(function (x) { var q = String(x.e.guestQuote || ''); return q && q.length < 240; });
    state.quotes = qs;
    if (!qs.length) return;
    $('xDots').innerHTML = qs.map(function (x, k) { return '<button type="button" data-k="' + k + '" aria-label="Quote from ' + esc(x.e.guest || '') + '"><i></i></button>'; }).join('');
    $('xDots').addEventListener('click', function (ev) { var b = ev.target && ev.target.closest ? ev.target.closest('button') : null; if (b) { showQuote(+b.getAttribute('data-k')); restartQuotes(); } });
    showQuote(qs.length - 1);
    restartQuotes();
  }
  var qTimer = 0;
  function restartQuotes() { if (reduce) return; clearInterval(qTimer); qTimer = setInterval(function () { showQuote((state.q + 1) % state.quotes.length); }, 7000); }
  function showQuote(k) {
    var x = state.quotes[k];
    if (!x) return;
    state.q = k;
    var e = x.e, href = window.CXLinks ? CXLinks.episodeUrl(state.eps, x.i) : '/episodes';
    $('xQuote').textContent = '“' + String(e.guestQuote).trim().replace(/^["“]|["”]$/g, '') + '”';
    $('xQuoteWho').innerHTML = '<img src="' + esc(img(portrait(e.guest, e.image), 128)) + '" alt="" /><div><b>' + esc(e.guest || '') + '</b><span>' + esc(String(e.role || '').split(',').pop().trim()) + ' · <a href="' + esc(href) + '">EP ' + esc(num(e)) + '</a></span></div>';
    var dots = $('xDots').querySelectorAll('button');
    for (var d = 0; d < dots.length; d++) dots[d].classList.toggle('on', d === k);
  }

  /* ---------- running timecode in the on-air strip ---------- */
  function startClock() {
    var t0 = 3 * 3600 + 12 * 60 + 41;
    var tick = function () { t0++; var h = Math.floor(t0 / 3600), m = Math.floor(t0 / 60) % 60, s = t0 % 60; $('xTc').textContent = [h, m, s].map(function (v) { return String(v).padStart(2, '0'); }).join(':'); };
    if (!reduce) timers.push(setInterval(tick, 1000));
  }

  async function hydrate() {
    renderPlatforms(null);
    try {
      var res = await fetch('/api/content', { cache: 'no-store' });
      if (!res.ok) return;
      var c = await res.json();
      var eps = (Array.isArray(c.episodes) ? c.episodes : []).filter(function (e) { return e && e.title; });
      state.eps = eps;
      var steps = [
        function () { renderHero(c); }, function () { renderStats(c, eps); }, function () { renderPlatforms(c); },
        function () { renderWave(c, eps); }, function () { renderLogos(c); }, function () { renderLatest(c, eps); },
        function () { renderReel(eps); }, function () { renderQuotes(eps); },
        function () {
          var news = (c.blog && c.blog.newsletterUrl) || (c.links && c.links.linkedin);
          if (news) $('xNews').href = news;
          [['linkLinkedin', c.links && c.links.linkedin], ['linkX', c.links && c.links.x], ['linkInstagram', c.links && c.links.instagram]].forEach(function (p) {
            var el = $(p[0]); if (!el) return; if (p[1]) { el.href = p[1]; el.hidden = false; } else el.hidden = true;
          });
        }
      ];
      steps.forEach(function (f) { try { f(); } catch (e) { console.error('home', e); } });
    } catch (e) { /* the baked-in page stays */ }
  }

  // The prerendered page already holds the filled-in markup; the browser builds it again from fresh content
  wireWave();
  startClock();
  hydrate();

  var toggle = $('navToggle'), nav = $('siteNav');
  if (toggle && nav) toggle.addEventListener('click', function () { var open = nav.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(open)); });
})();
</script>
