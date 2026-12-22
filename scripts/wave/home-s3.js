<script>
/* Homepage v3 (22 Dec 2026). Everything fills itself from /api/content (admin): guests, latest episode, chapters, numbers,
   platforms. The server runs this same script to prerender the page (lib/prerender.js), so it must never throw there.
   New episode: add the guest's clip and logo (assets/home-voices.js) and list the episode under a topic (TOPICS). Until then
   the guest still shows: company name instead of a logo, and their admin quote instead of a sound clip. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); };
  var img = function (src, w) { return window.CXImg ? CXImg(src, w) : src; };
  var slug = function (s) { return window.CXLinks ? CXLinks.slugify(s) : String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  var md = function (s, tag) { return esc(s).replace(/\*([^*]+)\*/g, '<' + tag + '>$1</' + tag + '>'); };
  var plain = function (s) { return String(s || '').replace(/\*/g, ''); };
  var num = function (s) { var m = String(s || '').match(/\d+/); return m ? +m[0] : 0; };
  var split = function (t) { t = String(t || ''); var i = t.indexOf(' — '); return i > 0 ? [t.slice(0, i), t.slice(i + 3)] : [t, '']; };
  var mm = function (s) { return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
  var secs = function (t) { return String(t).trim().split(':').reduce(function (a, v) { return a * 60 + (+v || 0); }, 0); };
  var ext = function (u) { return /^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ''; };
  var link = function (el, u) { el.href = u; if (/^https?:/.test(u)) { el.target = '_blank'; el.rel = 'noopener'; } };
  var calm = false;
  try { calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  var VOICES = window.CXVoices || {};
  // Portraits framed for the bars (scripts/wave/norm.py). A guest without one uses the admin photo.
  var PORTRAITS = { 'prof-kiron-ravindran': 1, 'david-carro': 1, 'ana-herranz': 1, 'kate-couling': 1, 'mohamed-soliman': 1, 'oleksandr-sasha-zablotskyi': 1, 'alexei-krasnov': 1, 'dr-jacqueline-baker': 1, 'jonathan-rabiei': 1, 'linda-trusler': 1, 'jeyhun-baloghlanov': 1, 'fouad-benyoub': 1 };
  // Topic, the question behind it, and the episode numbers that answer it
  var TOPICS = [
    ['AI and real value', 'Is AI really paying off?', [1, 12]],
    ['Customer trust', 'Do our customers trust us?', [10, 4]],
    ['Growth and relevance', 'Are we still relevant?', [2, 9]],
    ['Effortless experience', 'How do we make it effortless?', [7, 11]],
    ['Strategy and priorities', 'What should we fix first?', [6, 5]],
    ['The human side', 'What are we not seeing?', [8, 3]]
  ];
  // Optional headline for an episode's homepage band; without one its title is used
  var HOOKS = { 12: ['Was it a good decision,', 'or good luck?', 'on making better calls with AI, evidence and human judgement.'] };
  var FIRST = [47, 155, 255], MID = [109, 107, 168], LASTC = [233, 163, 61];
  var HEIGHTS = [40, 62, 50, 78, 88, 72, 97, 100, 84, 92, 66, 76];

  function colour(t) {
    var a = t < 0.33 ? FIRST : MID, b = t < 0.33 ? MID : LASTC, k = t < 0.33 ? t / 0.33 : (t - 0.33) / 0.67;
    return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * k); }).join(',') + ')';
  }
  // Leaves the prerendered markup alone when it's already right, so nothing flickers
  function fill(el, html) { var k = String(html.length) + ':' + slug(html).slice(-40); if (el.getAttribute('data-k') === k) return false; el.innerHTML = html; el.setAttribute('data-k', k); return true; }

  var G = [], B = [], H = [], cur = -1, open = 0, all = false, raf = 0, au = null, hold = false, homeTimer = 0;
  var hero = $('hero'), bars = $('xBars');

  /* ---------- content ---------- */
  function renderHero(c, eps) {
    var h = c.hero || {}, e = eps[eps.length - 1];
    if (h.headlineLine1 && h.headlineLine2) { $('xH1a').textContent = plain(h.headlineLine1); $('xH1b').textContent = plain(h.headlineLine2); }
    if (h.lede) $('xLede').innerHTML = md(h.lede, 'strong');
    $('xStats').innerHTML = (h.stats || []).filter(function (s) { return s && s.value; }).map(function (s) { return '<span><b>' + esc(s.value) + '</b> ' + esc(String(s.label || '').toLowerCase()) + '</span>'; }).join('');
    if (e) { $('xPill').href = url(eps, eps.length - 1); $('xPillText').textContent = split(e.title)[0] + (e.guest ? ', with ' + e.guest : ''); }
  }
  function url(eps, i) { return window.CXLinks ? CXLinks.episodeUrl(eps, i) : '/episodes'; }
  function portrait(name, fallback, w) { var s = slug(name); return img(PORTRAITS[s] ? '/assets/wave/' + s + '.jpg' : fallback, w); }

  function renderPlatforms(c) {
    if (!window.CXPlatforms) return;
    var list = CXPlatforms.resolve(c);
    $('xListen').innerHTML = ['spotify', 'apple', 'youtube', 'amazon'].map(function (k) {
      var p = list.filter(function (x) { return x.key === k; })[0] || list.filter(function (x) { return String(x.key).indexOf(k) === 0; })[0];
      return p ? '<a href="' + esc(p.url) + '" target="_blank" rel="noopener">' + CXPlatforms.icon(p, 22) + '<span>' + esc(p.name) + '</span></a>' : '';
    }).join('');
    var foot = $('footerPlatforms');
    if (foot) foot.innerHTML = list.map(function (p) {
      return '<a class="platform" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer" aria-label="Listen on ' + esc(p.name) + '">' + CXPlatforms.icon(p, 28) + '<span>' + esc(p.name) + '</span></a>';
    }).join('');
  }

  function renderGuests(c, eps) {
    var byNum = {};
    eps.forEach(function (e, i) { byNum[num(e.eyebrow)] = i; });
    G = ((c.guests && c.guests.items) || []).filter(function (g) { return g && g.name; }).map(function (g) {
      var n = num(g.episodeLabel), i = byNum[n], e = eps[i], s = slug(g.name);
      return { name: g.name, co: g.company || '', n: n || 999, slug: s, photo: g.photo, url: e ? url(eps, i) : '/guests', mins: e ? num(e.duration) : 0, quote: e ? String(e.guestQuote || '').trim().replace(/^["“]|["”]$/g, '') : '', v: VOICES[s] || null };
    }).sort(function (a, b) { return a.n - b.n; }).slice(-12);
    if (!G.length) return;
    H = G.map(function (g, i) { return HEIGHTS[i % 12]; }); H.push(46);
    open = G.length - 1;
    fill(bars, G.map(function (g, i) {
      return '<button type="button" class="x-bar' + (i === open ? ' big' : '') + '" data-i="' + i + '" aria-label="' + (g.v ? 'Hear ' : 'Read ') + esc(g.name + (g.co ? ', ' + g.co : '')) + '" style="--h:' + (i === open ? 94 : H[i]) + ';--c:' + colour(i / G.length) + '"><img alt="" draggable="false" src="' + esc(portrait(g.name, g.photo, 256)) + '" /><u></u>' +
        '<span class="x-cap"><b>' + esc(g.name) + '</b><small>' + esc(g.co) + '</small><em><svg width="9" height="9" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 .8v10.4L11.4 6z" fill="#0C1128"/></svg><span>' + (g.v ? '<i>Tap to </i>hear' : '<i>Tap to </i>read') + '</span></em></span></button>';
    }).join('') + '<a class="x-bar me" href="#press-kit" aria-label="The next voice could be yours" title="The next voice could be yours" style="--h:46;--c:#E9A33D"><span>+</span></a>');
    B = [].slice.call(bars.children);
    fill($('xMini'), H.map(function (h, i) { return '<i style="--h:' + h + ';--c:' + colour(i / G.length) + ';--i:' + i + '"></i>'; }).join(''));
    fill($('xStill'), G.map(function (g, i) {
      return '<li data-i="' + i + '">' + (g.v && g.v.logo ? '<img src="/assets/home/logos/' + g.slug + '.' + g.v.logo + '" alt="' + esc(g.co) + '" />' : '<span>' + esc(g.co) + '</span>') + '</li>';
    }).join(''));
  }

  function renderLatest(eps) {
    var i = eps.length - 1, e = eps[i];
    if (!e) return;
    var n = num(e.eyebrow), href = url(eps, i), watch = e.video || href, t = split(e.title), k = HOOKS[n], m = num(e.duration);
    link($('xArt'), watch); link($('xNowW'), watch);
    $('xNowW').textContent = 'Watch' + (m ? ', ' + m + ' min' : ' now');
    $('xNowN').href = href;
    $('xArtImg').src = img(e.image || '/assets/og-image.png', 640);
    $('xArtImg').alt = plain(e.title) + (e.guest ? ', with ' + e.guest : '');
    $('xNowT').textContent = k ? k[0] : t[0];
    $('xNowS').textContent = k ? k[1] : t[1];
    var season = n > 10 ? 'Season 2, Episode ' + (n - 10) + '.' : 'Episode ' + n + '.';
    $('xNowP').textContent = (k ? e.guest + ', ' + e.role + ', ' + k[2] : [e.guest, e.role].filter(Boolean).join(', ') + '.') + ' ' + season;
    var ch = String(e.chapters || '').split('\n').map(function (l) { var p = l.split('|'); return p.length > 1 ? [secs(p[0]), p.slice(1).join('|').trim()] : null; }).filter(Boolean);
    if (!ch.length || !m) return;
    var end = Math.max(m * 60, ch[ch.length - 1][0] + 60), N = 138, seed = n * 7919 + 13, st = end / N, w = [];
    for (var j = 0; j < N; j++) { seed = (seed * 1103515245 + 12345) % 2147483648; w.push(Math.round(30 + 40 * Math.abs(Math.sin(j * 0.37 + n)) + 30 * seed / 2147483648)); }
    var yt = /youtu/.test(e.video || '') ? e.video : '';
    $('xCh').innerHTML = ch.map(function (x, q) {
      var d = (ch[q + 1] ? ch[q + 1][0] : end) - x[0], u = yt ? yt + (yt.indexOf('?') > -1 ? '&' : '?') + 't=' + x[0] : href, b = '';
      w.forEach(function (h, j) { var c = (j + 0.5) * st; if (c >= x[0] && c < x[0] + d) b += '<i style="--y:' + h + '"></i>'; });
      return '<a href="' + esc(u) + '"' + ext(u) + ' data-q="' + q + '" aria-label="' + esc(mm(x[0]) + ' ' + x[1]) + '" style="--w:' + d + ';--c:' + colour(q / Math.max(1, ch.length - 1)) + '">' + b + '</a>';
    }).join('');
    $('xChaps').hidden = false;
    var show = function (q) { var l = $('xChl').children; l[0].textContent = mm(ch[q][0]); l[1].textContent = ch[q][1]; [].forEach.call($('xCh').children, function (a, z) { a.classList.toggle('on', z === q); }); };
    var over = function (ev) { var a = ev.target.closest && ev.target.closest('a'); if (a) show(+a.getAttribute('data-q')); };
    $('xCh').onmouseover = over; $('xCh').onfocusin = over; $('xCh').addEventListener('focusin', over);
    show(0);
  }

  function renderTopics(eps) {
    var at = {};
    eps.forEach(function (e, i) { at[num(e.eyebrow)] = i; });
    var list = TOPICS.map(function (t) { return [t[0], t[1], t[2].filter(function (n) { return at[n] != null; })]; }).filter(function (t) { return t[2].length; });
    fill($('xQs'), list.map(function (t, k) {
      return '<li' + (k ? '' : ' class="on"') + '><button type="button" class="x-qb" aria-expanded="' + !k + '"><span><b>' + esc(t[0]) + '</b>' + esc(t[1]) + '</span></button><div class="x-ans">' + t[2].slice(0, 2).map(function (n) {
        var e = eps[at[n]], s = split(e.title)[0];
        return '<a class="x-ep" href="' + esc(url(eps, at[n])) + '"><img loading="lazy" alt="" src="' + esc(portrait(e.guest, e.image, 256)) + '" /><span><b>' + esc(s) + '</b>' + esc(e.guest || '') + '<em>' + num(e.duration) + ' min</em></span></a>';
      }).join('') + '</div></li>';
    }).join(''));
  }

  /* ---------- the hero player ---------- */
  function big(i) { open = i; B.forEach(function (b, k) { b.classList.toggle('big', k === i); }); }
  function rest() { B.forEach(function (b, k) { b.style.setProperty('--h', k === open ? 94 : H[k]); }); }
  function pane(said) { $('xIntro').toggleAttribute('inert', said); $('xSaid').toggleAttribute('inert', !said); }
  function playing() { return hero.classList.contains('playing'); }
  function show(i) {
    var g = G[i], w = (g.v ? g.v.q : g.quote || g.name).split(' ');
    cur = i; clearTimeout(homeTimer);
    $('xQ').className = w.length > 22 ? 'long' : '';
    $('xQ').innerHTML = w.map(function (x) { return '<span' + (g.v ? '' : ' class="on"') + '>' + esc(x) + '</span>'; }).join(' ');
    $('xWn').textContent = g.name; $('xWr').textContent = g.co;
    $('xWl').href = g.url; $('xWl').textContent = 'Hear the full episode' + (g.mins ? ', ' + g.mins + ' min' : '');
    big(i); pane(true);
  }
  function say(i) {
    show(i);
    if (!G[i].v) { all = false; idle(); return; }
    if (!au) { au = new Audio(); au.ontimeupdate = function () { draw(au.currentTime); }; au.onended = ended; }
    hero.classList.add('playing');
    $('xPpt').textContent = 'Pause'; $('xPps').textContent = G[i].name;
    au.src = '/assets/home/voice/' + G[i].slug + '.mp3';
    var p = au.play(); if (p) p.catch(function (e) { if (e && e.name !== 'AbortError') stop(); });
    cancelAnimationFrame(raf); loop();
  }
  function draw(t) {
    var g = G[cur], v = g && g.v; if (!v || !playing()) return;
    var W = $('xQ').children;
    for (var i = 0; i < W.length; i++) { var on = t >= v.t[i] - 0.05; W[i].className = on ? ((i + 1 < W.length && t >= v.t[i + 1] - 0.05) || t > v.d - 0.4 ? 'on' : 'on at') : ''; }
    B.forEach(function (b, k) { var d = Math.abs(k - cur), f = Math.round((t - d * 0.05) * 25), e = f >= 0 && f < v.e.length ? parseInt(v.e[f], 36) / 35 : 0; b.style.setProperty('--h', d === 0 ? 90 + 10 * e : Math.max(9, H[k] * (0.16 + 0.84 * e * (1 - d * 0.025)))); });
  }
  function loop() { draw(au.currentTime); if (playing()) raf = requestAnimationFrame(loop); }
  function idle() { hero.classList.remove('playing'); $('xPpt').textContent = cur >= 0 ? 'Hear all the voices' : 'Hear the show'; $('xPps').textContent = 'Our guests in their own words, or tap any bar'; rest(); }
  function stop() { all = false; if (au) au.pause(); cancelAnimationFrame(raf); idle(); }
  function home() { clearTimeout(homeTimer); cur = -1; pane(false); stop(); }
  function next(from) { for (var i = from; i < G.length; i++) if (G[i].v) return i; return -1; }
  function ended() {
    draw(99);
    var n = next(cur + 1), was = cur;
    if (all && n > -1) { setTimeout(function () { if (all && cur === was) say(n); }, 420); return; }
    stop();
    // The headline comes back by itself a few seconds after a voice ends, unless the visitor is on the quote or its buttons
    var back = function () { if (cur !== was || playing()) return; var s = $('xSaid'); if (s.matches(':hover') || s.contains(document.activeElement)) homeTimer = setTimeout(back, 3000); else home(); };
    homeTimer = setTimeout(back, 5000);
  }
  function tap(i) { if (cur === i && playing()) { stop(); return; } all = false; say(i); }

  function wire() {
    var barOf = function (ev) { var b = ev.target.closest && ev.target.closest('.x-bar'); return b && b.hasAttribute('data-i') ? +b.getAttribute('data-i') : -1; };
    var peek = function (ev) { hold = true; var i = barOf(ev); if (i > -1 && cur < 0 && i !== open) { big(i); rest(); } };
    bars.addEventListener('pointerover', function (ev) { if (ev.pointerType === 'mouse') peek(ev); });
    bars.addEventListener('pointerleave', function () { hold = false; });
    bars.addEventListener('focusin', function (ev) { if (ev.target.matches(':focus-visible')) peek(ev); });
    bars.addEventListener('focusout', function () { hold = false; });
    bars.addEventListener('click', function (ev) { var i = barOf(ev); if (i > -1) tap(i); });
    $('xPp').addEventListener('click', function () { if (playing()) { stop(); return; } var n = next(0); if (n > -1) { all = true; say(n); } });
    $('xBk').addEventListener('click', home);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cur >= 0) home(); });
    new IntersectionObserver(function (x) { if (!x[0].isIntersecting && playing()) stop(); }, { threshold: 0.05 }).observe(hero);
    // The open portrait moves to the next guest by itself until someone plays a voice
    if (!calm) setInterval(function () { if (cur < 0 && !hold && G.length && !document.hidden) { big((open + 1) % G.length); rest(); } }, 3400);
    var pick = function (ev, hover) {
      var b = ev.target.closest && ev.target.closest('.x-qb'); if (!b || (hover && (ev.pointerType !== 'mouse' || innerWidth <= 900))) return;
      [].forEach.call($('xQs').children, function (li) { var on = li.contains(b); li.classList.toggle('on', on); li.firstElementChild.setAttribute('aria-expanded', on); });
    };
    $('xQs').addEventListener('click', function (ev) { pick(ev, false); });
    $('xQs').addEventListener('pointerover', function (ev) { pick(ev, true); });
  }

  /* ---------- logos: sound at the edges, a clear logo in the middle ---------- */
  function startLogos() {
    var F = $('xFrom'), cv = $('xWave'), lb = $('xFl'), x = cv.getContext && cv.getContext('2d');
    if (!G.length) return;
    if (calm || !x || !x.roundRect) { F.classList.add('calm'); return; }
    var A = { 'kate-couling': 1.12, 'oleksandr-sasha-zablotskyi': 1.18, 'dr-jacqueline-baker': 0.95, 'jonathan-rabiei': 0.95, 'fouad-benyoub': 0.82, 'linda-trusler': 1.05, 'jeyhun-baloghlanov': 1.08, 'prof-kiron-ravindran': 0.92, 'mohamed-soliman': 1.25, 'alexei-krasnov': 1.25 };
    var off = document.createElement('canvas'), o = off.getContext('2d'), W = 0, HH, D, I = [], T = 0, pos = 0, vel = 0, hov = -1, mx = -1, vis = true, last = 0, P = 9, gap, tint;
    // A company without a prepared logo is written out in the brand font
    var word = function (t) { var c = document.createElement('canvas'), k = c.getContext('2d'), f = '600 60px Poppins, sans-serif'; k.font = f; c.width = Math.ceil(k.measureText(t).width) + 8; c.height = 84; k = c.getContext('2d'); k.font = f; k.fillStyle = '#fff'; k.textBaseline = 'middle'; k.fillText(t, 4, 44); return c; };
    var art = [].map.call($('xStill').children, function (li, i) { var m = li.querySelector('img'); return m || word(G[i].co || G[i].name); });
    function size() {
      D = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; HH = cv.clientHeight; if (!W) return;
      cv.width = off.width = W * D; cv.height = off.height = HH * D;
      var s = W < 620 ? 0.72 : Math.min(1.12, Math.max(0.9, W / 1440)); gap = 74 * s; T = 0;
      I = art.map(function (m, i) { var r = ((m.naturalWidth || m.width) / (m.naturalHeight || m.height)) || 3, h = Math.min(62 * s, Math.sqrt(5600 / r) * (A[G[i].slug] || 1) * s), w = h * r, b = { m: m, i: i, x: T, w: w, h: h }; T += w + gap; return b; });
      while (T < W + 400 && I.length) { var u = T; I = I.concat(I.map(function (b) { return { m: b.m, i: b.i, x: b.x + u, w: b.w, h: b.h }; })); T = u * 2; }
      P = W < 620 ? 7 : 9;
      tint = o.createLinearGradient(0, 0, W, 0); tint.addColorStop(0, '#2F9BFF'); tint.addColorStop(0.24, 'rgba(47,155,255,0)'); tint.addColorStop(0.76, 'rgba(233,163,61,0)'); tint.addColorStop(1, '#E9A33D');
    }
    function at(b) { var c = ((b.x + b.w / 2 - pos) % T + T) % T; return c > T / 2 ? c - T : c; }
    function under(px) { var n = -1; I.forEach(function (b) { if (Math.abs(px - W / 2 - at(b)) < b.w / 2 + gap / 2) n = b.i; }); return n; }
    function edge(px) { var a = W < 620 ? 0.5 : 0.62, d = Math.max(0, (Math.abs(px - W / 2) / (W / 2) - a) / (1 - a)); return d * d * (3 - 2 * d); }
    function paint(dt, t) {
      if (!W) { size(); if (!W) return; }
      var tg = playing() ? cur : -1, v = tg > -1 ? G[tg].v : null, lev = 0, near = null;
      if (v) { var k = Math.round(au.currentTime * 25); lev = k < v.e.length ? parseInt(v.e[k], 36) / 35 || 0 : 0; I.forEach(function (b) { if (b.i === tg && (!near || Math.abs(at(b)) < Math.abs(at(near)))) near = b; }); }
      if (near) { pos += at(near) * (1 - Math.exp(-dt * 3.2)); vel = 0; } else { vel += ((hov > -1 ? 0 : 26) - vel) * (1 - Math.exp(-dt * 4)); pos += vel * dt; }
      pos = (pos % T + T) % T;
      hov = mx >= 0 ? under(mx) : -1; cv.style.cursor = hov > -1 ? 'pointer' : '';
      o.setTransform(D, 0, 0, D, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, W, HH);
      I.forEach(function (b) {
        var c = W / 2 + at(b); if (c + b.w / 2 < 0 || c - b.w / 2 > W) return;
        o.globalAlpha = tg > -1 ? (b === near ? 1 : 0.34) : hov > -1 ? (b.i === hov ? 1 : 0.45) : 0.92;
        try { o.drawImage(b.m, c - b.w / 2, (HH - b.h) / 2, b.w, b.h); } catch (e) {}
        if (b === near || (tg < 0 && b.i === hov)) { o.globalAlpha = 1; o.globalCompositeOperation = 'source-atop'; o.fillStyle = '#FFC15E'; o.fillRect(c - b.w / 2, 0, b.w * (near ? Math.min(1, au.currentTime / v.d) : 1), HH); o.globalCompositeOperation = 'source-over'; }
      });
      o.globalAlpha = 1; o.globalCompositeOperation = 'source-atop'; o.fillStyle = tint; o.fillRect(0, 0, W, HH);
      var s = tg > -1 ? tg : hov, l = s > -1 ? (tg > -1 ? '' : 'Hear ') + G[s].name + ', ' + G[s].co : 'Featuring guests from';
      if (lb.textContent !== l) { lb.textContent = l; lb.className = s > -1 ? 'hot' : ''; }
      x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, HH);
      var N = Math.floor(W / 2 / P) + 1;
      for (var i = -N; i <= N; i++) {
        var px = W / 2 + i * P, e = edge(px), w = P * (1 - e * 0.62), l0 = Math.max(0, px - w / 2), r0 = Math.min(W, px + w / 2);
        if (r0 <= l0) continue;
        x.drawImage(off, l0 * D, 0, (r0 - l0) * D, HH * D, l0, 0, r0 - l0, HH);
        if (e > 0.25) { var h = HH * Math.min(0.96, (e - 0.25) * 1.33 * (0.16 + 0.62 * (0.5 + 0.5 * Math.sin(i * 1.7 + t * 0.9) * Math.sin(i * 0.61 - t * 0.55)) + lev * 0.5)); x.globalAlpha = 0.16 + 0.5 * e; x.fillStyle = i < 0 ? '#2F9BFF' : '#E9A33D'; x.beginPath(); x.roundRect(px - w / 2, (HH - h) / 2, w, h, w / 2); x.fill(); x.globalAlpha = 1; }
      }
    }
    function frame(now) { requestAnimationFrame(frame); var dt = Math.min(0.05, (now - last) / 1000); last = now; if (vis) paint(dt, now / 1000); }
    var px = function (e) { return e.clientX - cv.getBoundingClientRect().left; };
    cv.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') mx = px(e); });
    cv.addEventListener('pointerleave', function () { mx = -1; });
    cv.addEventListener('click', function (e) { var n = under(px(e)); if (n < 0) return; tap(n); if (playing() && $('xSaid').getBoundingClientRect().top < 70) hero.scrollIntoView({ behavior: 'smooth' }); });
    window.addEventListener('resize', size);
    new IntersectionObserver(function (z) { vis = z[0].isIntersecting; }).observe(cv);
    Promise.all(art.map(function (m) { return m.decode ? m.decode().catch(function () {}) : 0; })).then(function () { size(); pos = T - W * 0.1; requestAnimationFrame(frame); });
    window.__cxLogos = paint;
  }

  async function hydrate() {
    renderPlatforms(null);
    try {
      var res = await fetch('/api/content', { cache: 'no-store' });
      if (!res.ok) return;
      var c = await res.json();
      var eps = (Array.isArray(c.episodes) ? c.episodes : []).filter(function (e) { return e && e.title; });
      [function () { renderHero(c, eps); }, function () { renderPlatforms(c); }, function () { renderGuests(c, eps); }, function () { renderLatest(eps); }, function () { renderTopics(eps); },
        function () {
          var news = (c.blog && c.blog.newsletterUrl) || (c.links && c.links.linkedin);
          if (news) $('xNews').href = news;
          [['linkLinkedin', c.links && c.links.linkedin], ['linkX', c.links && c.links.x], ['linkInstagram', c.links && c.links.instagram]].forEach(function (p) {
            var el = $(p[0]); if (!el) return; if (p[1]) { el.href = p[1]; el.hidden = false; } else el.hidden = true;
          });
        },
        function () { if (navigator.userAgent !== 'prerender') { wire(); startLogos(); } }
      ].forEach(function (f) { try { f(); } catch (e) { console.error('home', e); } });
    } catch (e) { /* the baked-in page stays */ }
  }
  hydrate();
  // Footer blocks use the shared .reveal class
  [].forEach.call(document.querySelectorAll('.reveal'), function (el) { el.classList.add('in'); });

  var toggle = $('navToggle'), nav = $('siteNav');
  if (toggle && nav) toggle.addEventListener('click', function () { var o = nav.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(o)); });
})();
</script>
