import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeNewsRefreshPayload } from '../lib/news-refresh-response.mjs';

test('Mainnet news category labels are English and group consistently', () => {
  const now = Date.parse('2026-12-02T10:00:00.000Z');
  const payload = normalizeNewsRefreshPayload({
    fetchedAtUtc: '2026-12-02T09:59:00.000Z',
    status: 'ok',
    persistence: 'persisted:1',
    articles: [{
      title: 'A major earthquake is reported',
      url: 'https://news.example.org/earthquake',
      observedAt: '2026-12-02T09:58:00.000Z',
      category: 'disasters',
    }],
  }, now);
  assert.equal(payload.articles[0].categoryLabel, 'Disasters & Emergencies');
  assert.equal(payload.articles[0].source, 'GDELT DOC 2.0');
});
