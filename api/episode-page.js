// GET /episodes/<address>   (vercel.json rewrites it here; also /episode?ep=N, the old player address)
// Serves each episode as its own page, with its title, description, share image and structured
// data already in the HTML, so search engines and link previews see the episode without running
// JavaScript. Cached at the edge for 5 minutes, so admin edits show up quickly.
const { supabase } = require('../lib/supabase');
const { route, render, notFoundPage, spotifyId } = require('../lib/episode-page');
const { fromEmbedPage } = require('../lib/spotify-meta');
const { feedItems, matchItem } = require('../lib/podcast-feed');

module.exports = async (req, res) => {
  const q = req.query || {};
  let content;
  try {
    const { data, error } = await supabase.from('site_content').select('data').eq('id', 1).maybeSingle();
    if (error) throw error;
    content = (data && data.data) || {};
  } catch (e) {
    content = null;
  }

  if (!content) {
    // Content store unreachable: send the plain player, which finds the episode from the address itself
    try {
      const own = String(q.slug || '').toLowerCase();
      // It names the address asked for as the page's own, not the retired /episode
      const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'templates', 'episode.html'), 'utf8')
        .replace(/https:\/\/www\.thecxalgorithm\.com\/episode(?=")/g, 'https://www.thecxalgorithm.com/episodes' + (/^[a-z0-9-]+$/.test(own) ? '/' + own : ''));
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=10');
      return res.status(200).send(html);
    } catch (e) {
      return res.status(500).send('Temporarily unavailable');
    }
  }

  const to = route(content, q.slug, q);
  if (to.location) {
    res.setHeader('Location', to.location);
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
    return res.status(to.permanent ? 301 : 302).end();
  }
  if (!(to.idx >= 0)) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    return res.status(404).send(notFoundPage());
  }

  // Release date, duration and notes from the podcast feed; Spotify's embed page as a fallback
  const ep = content.episodes[to.idx] || {};
  const number = parseInt((/\d+/.exec(ep.eyebrow || '') || [to.idx + 1])[0], 10);
  const item = matchItem(await feedItems(2000), ep.title, number);
  let meta = item ? { durationMs: item.durationMs, releaseDate: item.releaseDate, audioUrl: item.audioUrl, notes: item.notes, learn: item.learn } : {};
  const sid = spotifyId(ep.audio) || spotifyId(ep.video);
  if (sid && !(meta.durationMs && meta.releaseDate)) {
    const emb = await fromEmbedPage(sid, 1500);
    meta = Object.assign({}, meta, { durationMs: meta.durationMs || emb.durationMs || 0, releaseDate: meta.releaseDate || emb.releaseDate || '' });
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
  return res.status(200).send(render(content, to.idx, meta));
};
