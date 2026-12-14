import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRssArticles, toRssPersistenceRows } from '../supabase/functions/news-refresh/workbench.mjs';

const NOW = Date.parse('2026-12-02T12:00:00.000Z');

test('normalizes RSS items with separate publisher and observation timestamps', () => {
  const xml = `<?xml version="1.0"?>
  <rss><channel><item>
    <title><![CDATA[Global cyber security update &amp; response]]></title>
    <link>https://www.bbc.com/news/technology-12345678</link>
    <pubDate>Wed, 02 Dec 2026 11:30:00 GMT</pubDate>
    <description><![CDATA[<p>Officials published an update &amp; guidance.</p>]]></description>
  </item></channel></rss>`;
  const rows = normalizeRssArticles(xml, NOW, 'BBC News — Technology', null);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].category, 'cyber');
  assert.equal(rows[0].publishedAt, '2026-12-02T11:30:00.000Z');
  assert.equal(rows[0].observedAt, '2026-12-02T12:00:00.000Z');
  assert.equal(rows[0].summary, 'Officials published an update & guidance.');
  assert.equal(rows[0].sourceDomain, 'www.bbc.com');
});

test('rejects unsafe URLs, invalid dates, future dates, and stale items', () => {
  const xml = `<rss><channel>
    <item><title>Unsafe link</title><link>javascript:alert(1)</link><pubDate>Wed, 02 Dec 2026 11:30:00 GMT</pubDate></item>
    <item><title>Invalid date</title><link>https://www.bbc.com/news/a</link><pubDate>not a date</pubDate></item>
    <item><title>Future</title><link>https://www.bbc.com/news/b</link><pubDate>Thu, 03 Dec 2026 11:30:00 GMT</pubDate></item>
    <item><title>Stale</title><link>https://www.bbc.com/news/c</link><pubDate>Mon, 10 Nov 2026 11:30:00 GMT</pubDate></item>
  </channel></rss>`;
  assert.deepEqual(normalizeRssArticles(xml, NOW), []);
});

test('creates attributed, unverified persistence rows', () => {
  const article = normalizeRssArticles(
    `<rss><channel><item><title>Energy infrastructure report</title><link>https://www.bbc.com/news/energy-1</link><pubDate>Wed, 02 Dec 2026 11:30:00 GMT</pubDate></item></channel></rss>`,
    NOW,
  )[0];
  const [row] = toRssPersistenceRows([article]);
  assert.equal(row.evidence_class, 'unverified');
  assert.equal(row.published_at, article.publishedAt);
  assert.equal(row.observed_at, article.observedAt);
  assert.equal(row.metadata.provider, 'BBC News RSS');
});
