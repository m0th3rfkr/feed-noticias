// news-service/app.js
// Solo noticias RSS combinadas + dedupe
const express = require('express');
const Parser = require('rss-parser');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const parser = new Parser({
  timeout: 15000,
  headers: { 'User-Agent': 'CDMX-MVP/1.0 (RSS aggregator)' }
});

function normalizeText(s = '') {
  return s.toLowerCase()
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}
function buildDedupeKey(item) {
  const title = normalizeText(item.title || '');
  const link = (item.link || '').split('?')[0];
  return title || link || (item.guid || '');
}
function toEpoch(dateStr) {
  const t = Date.parse(dateStr);
  return Number.isFinite(t) ? t : 0;
}

// GET /news  (acepta ?feeds=... , ?q= , ?hours= )
app.get('/news', async (req, res) => {
  try {
    const feedEnv = process.env.FEEDS || '';
    const feeds = (req.query.feeds ? String(req.query.feeds) : feedEnv)
      .split(',').map(s => s.trim()).filter(Boolean);
    if (feeds.length === 0) {
      return res.status(400).json({ error: 'No hay feeds configurados. Usa env FEEDS o ?feeds=url1,url2' });
    }

    const results = await Promise.allSettled(
      feeds.map(async (url) => {
        const feed = await parser.parseURL(url);
        return (feed.items || []).map(i => ({
          source: feed.title || url,
          title: i.title || '',
          link: i.link || '',
          pubDate: i.isoDate || i.pubDate || null,
          summary: i.contentSnippet || i.content || '',
          guid: i.guid || '',
        }));
      })
    );

    const items = results.flatMap(r => (r.status === 'fulfilled' ? r.value : []));

    const map = new Map();
    for (const it of items) {
      const key = buildDedupeKey(it);
      const prev = map.get(key);
      if (!prev) map.set(key, it);
      else {
        const tNew = toEpoch(it.pubDate);
        const tOld = toEpoch(prev.pubDate);
        if (tNew >= tOld) map.set(key, it);
      }
    }

    let deduped = Array.from(map.values()).sort((a, b) => toEpoch(b.pubDate) - toEpoch(a.pubDate));

    const q = (req.query.q ? String(req.query.q) : '').toLowerCase();
    if (q) deduped = deduped.filter(x => (`${x.title} ${x.summary}`).toLowerCase().includes(q));

    const hours = Number(req.query.hours || 0);
    if (hours > 0) {
      const cutoff = Date.now() - hours * 3600 * 1000;
      deduped = deduped.filter(x => toEpoch(x.pubDate) >= cutoff);
    }

    res.json({ count: deduped.length, feeds, filters: { q, hours }, items: deduped });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Fallo al agregar RSS', details: String(err) });
  }
});

app.get('/health', (_req, res) => res.json({ ok: true, service: 'news' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`news-service listo en http://localhost:${PORT}`));
