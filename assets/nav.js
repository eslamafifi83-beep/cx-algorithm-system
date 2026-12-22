/* Shared site navigation.
 * Renders the menu labels & order from your content (editable in /admin → Navigation),
 * with built-in defaults as the no-JS / offline fallback. The page links themselves
 * (which file each item points to) are fixed here so they can never be broken from the admin.
 */
(function () {
  var HREF = {
    home: '/', about: '/about', episodes: '/episodes',
    guests: '/guests', blog: '/blog', contact: '/contact'
  };
  var DEFAULT = [
    { id: 'home', label: 'Home' },
    { id: 'guests', label: 'Guests' },
    { id: 'about', label: 'The Host' },
    { id: 'episodes', label: 'Episodes' },
    { id: 'blog', label: 'Articles' },
    { id: 'contact', label: 'Contact' }
  ];
  // Menus saved before Guests moved to second place (navVersion < 2) that still have the
  // original order take the new order; anything the admin has re-arranged since is kept.
  var OLD_ORDER = 'home,about,episodes,guests,blog,contact';

  function reconcile(saved, version) {
    var def = {}; DEFAULT.forEach(function (d) { def[d.id] = d.label; });
    var ids = (saved || []).map(function (n) { return n && n.id; }).join(',');
    if (!(version >= 2) && ids === OLD_ORDER) {
      var labels = {}; saved.forEach(function (n) { labels[n.id] = n.label; });
      saved = DEFAULT.map(function (d) { return { id: d.id, label: labels[d.id] || d.label }; });
    }
    var out = [], seen = {};
    (saved || []).forEach(function (n) {
      if (n && HREF[n.id] && !seen[n.id]) { out.push({ id: n.id, label: n.label || def[n.id] }); seen[n.id] = 1; }
    });
    DEFAULT.forEach(function (d) { if (!seen[d.id]) out.push({ id: d.id, label: d.label }); });
    return out;
  }

  function esc(s) { var d = document.createElement('div'); d.textContent = String(s == null ? '' : s); return d.innerHTML; }

  function render(nav) {
    var el = document.getElementById('siteNav');
    if (!el) return;
    var current = el.getAttribute('data-page') || '';
    el.innerHTML = nav.map(function (n) {
      return '<a href="' + HREF[n.id] + '"' + (n.id === current ? ' aria-current="page"' : '') + '>' + esc(n.label) + '</a>';
    }).join('');
    addMenuBook(el);
  }

  // Phones: the open menu ends with "Book a call", and its button turns into a close cross.
  function addMenuBook(el) {
    if (!el || el.querySelector('.menu-book')) return;
    var a = document.createElement('a');
    a.className = 'menu-book'; a.href = '/contact#book'; a.textContent = 'Book a call';
    el.appendChild(a);
  }
  (function () {
    var st = document.createElement('style');
    st.textContent = '#siteNav .menu-book{display:none}' +
      '#siteNav.open .menu-book{display:block;width:80%;margin-top:28px;padding:.95rem 1rem;border:0;border-radius:999px;background:#E9A33D;color:#0C1128;font-size:1rem;text-align:center;opacity:1;animation:none}' +
      '#siteNav.open .menu-book::after{display:none}' +
      '#navToggle[aria-expanded="true"]>*{display:none}' +
      '#navToggle[aria-expanded="true"]::before{content:"";width:18px;height:18px;background:linear-gradient(currentColor,currentColor) center/100% 2px no-repeat,linear-gradient(currentColor,currentColor) center/2px 100% no-repeat;transform:rotate(45deg)}';
    document.head.appendChild(st);
    addMenuBook(document.getElementById('siteNav'));
  })();

  // Close the mobile menu when a link is tapped (delegated, survives re-render).
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('#siteNav a') : null;
    if (!a) return;
    var nav = document.getElementById('siteNav'), t = document.getElementById('navToggle');
    if (nav) nav.classList.remove('open');
    if (t) t.setAttribute('aria-expanded', 'false');
  });

  // "Book a call" beside the header's Contact button on every page (desktop; it hides with
  // that button on small screens, where the Contact page's own choice cards take over).
  (function () {
    var contact = document.querySelector('.header-subscribe[href="/contact"]');
    var nav = document.getElementById('siteNav');
    if (!contact || (nav && nav.getAttribute('data-page') === 'book') || document.querySelector('.header-book')) return;
    var st = document.createElement('style');
    st.textContent = '.header-book{display:inline-flex;align-items:center;gap:7px;padding:0.62rem 1.05rem;border-radius:999px;border:1.5px solid rgba(233,163,61,0.55);color:#F3C47A;font-family:var(--display);font-weight:700;font-size:0.8125rem;letter-spacing:0.1em;text-transform:uppercase;min-height:44px;text-decoration:none;white-space:nowrap;transition:background .2s,border-color .2s}' +
      '.header-book:hover{background:rgba(233,163,61,0.12);border-color:#E9A33D}' +
      '.header-book:focus-visible{outline:2px solid #E9A33D;outline-offset:3px}' +
      '@media (max-width:1180px){.header-book{display:none}}';
    document.head.appendChild(st);
    var a = document.createElement('a');
    a.className = 'header-book'; a.href = '/book';
    a.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="2.5"/><path d="M4 9h16M8 3v4M16 3v4"/></svg>Book a call';
    contact.parentNode.insertBefore(a, contact);
  })();

  // The hardcoded markup already shows the correct defaults, so we only refine
  // from saved content (avoids a flash for anyone who hasn't customised the menu).
  fetch('/api/content', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (c) { if (c && Array.isArray(c.nav) && c.nav.length) render(reconcile(c.nav, c.navVersion)); })
    .catch(function () {});
})();
