import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { normalizeNewsRefreshPayload } from '../lib/news-refresh-response.mjs';

const NOW = Date.parse('2026-12-02T12:00:00.000Z');

test('preserves BBC RSS attribution, summary, and publisher publication time', () => {
  const payload = normalizeNewsRefreshPayload({
    fetchedAtUtc: '2026-12-02T12:00:00.000Z',
    status: 'partial',
    persistence: 'persisted:3',
    sourceError: 'GDELT_TimeoutError',
    fallbackProvider: 'BBC News RSS',
    articles: [{
      title: 'Cyber security update',
      url: 'https://www.bbc.com/news/technology-1',
      category: 'cyber',
      source: 'BBC News — Technology',
      summary: 'Officials issued new guidance.',
      publishedAt: '2026-12-02T11:30:00.000Z',
      observedAt: '2026-12-02T12:00:00.000Z',
    }],
  }, NOW);
  assert.equal(payload.source, 'BBC News RSS');
  assert.equal(payload.fallbackProvider, 'BBC News RSS');
  assert.equal(payload.status, 'partial');
  assert.equal(payload.categoriesUnavailable.length, 0);
  assert.equal(payload.articles[0].source, 'BBC News — Technology');
  assert.equal(payload.articles[0].publishedAt, '2026-12-02T11:30:00.000Z');
  assert.equal(payload.articles[0].observedAt, '2026-12-02T12:00:00.000Z');
  assert.equal(payload.articles[0].summary, 'Officials issued new guidance.');
  assert.match(payload.note, /publication time and our observation time are shown separately/);
});

test('preserves historical publisher dates and ranks archived records by their real publication time', () => {
  const payload = normalizeNewsRefreshPayload({
    fetchedAtUtc: '2026-12-02T12:00:00.000Z',
    status: 'partial',
    persistence: 'served_cache',
    articles: [
      {
        title: 'Archived WHO outbreak notice',
        url: 'https://www.who.int/emergencies/disease-outbreak-news/item/19-december-2017-mers-saudi-arabia-en',
        category: 'health',
        publishedAt: '2017-12-19T00:00:00.000Z',
        observedAt: '2026-12-02T11:50:00.000Z',
      },
      {
        title: 'Current publisher bulletin',
        url: 'https://example.org/current-bulletin',
        category: 'health',
        publishedAt: '2026-12-02T11:45:00.000Z',
        observedAt: '2026-12-02T11:50:00.000Z',
      },
      {
        title: 'Recent GDELT observation',
        url: 'https://example.org/gdelt-observation',
        category: 'other',
        publishedAt: null,
        observedAt: '2026-12-02T11:55:00.000Z',
      },
    ],
  }, NOW);

  const archived = payload.articles.find((article) => article.title === 'Archived WHO outbreak notice');
  assert.equal(archived.publishedAt, '2017-12-19T00:00:00.000Z');
  assert.equal(payload.articles.at(-1).title, 'Archived WHO outbreak notice');
  assert.equal(payload.articles.at(-1).observedAt, '2026-12-02T11:50:00.000Z');
});

test('keeps GDELT observation-only timestamps and marks empty source coverage unavailable', () => {
  const payload = normalizeNewsRefreshPayload({
    fetchedAtUtc: '2026-12-02T12:00:00.000Z',
    status: 'unavailable',
    persistence: 'skipped_source_unavailable',
    sourceError: 'GDELT_TimeoutError',
    articles: [],
  }, NOW);
  assert.equal(payload.source, 'GDELT DOC 2.0');
  assert.equal(payload.articles.length, 0);
  assert.equal(payload.categoriesUnavailable.length, 8);
});

test('normalizes expanded multi-publisher RSS fallback and keeps each publisher attribution', () => {
  const payload = normalizeNewsRefreshPayload({
    fetchedAtUtc: '2026-12-02T12:00:00.000Z',
    status: 'partial',
    persistence: 'persisted:2',
    sourceError: 'GDELT_TimeoutError',
    fallbackProvider: 'Multi-publisher RSS (BBC, Al Jazeera, DW, Guardian, NPR, France 24)',
    articles: [
      {
        title: 'World update from Doha',
        url: 'https://www.aljazeera.com/news/2026/12/2/example',
        category: 'politics',
        source: 'Al Jazeera — World',
        publishedAt: '2026-12-02T11:30:00.000Z',
        observedAt: '2026-12-02T12:00:00.000Z',
      },
      {
        title: 'European news bulletin',
        url: 'https://www.theguardian.com/world/2026/dec/02/example',
        category: 'politics',
        source: 'The Guardian — World',
        publishedAt: '2026-12-02T11:25:00.000Z',
        observedAt: '2026-12-02T12:00:00.000Z',
      },
    ],
  }, NOW);
  assert.equal(payload.source, 'Multi-publisher RSS');
  assert.equal(payload.fallbackProvider, 'Multi-publisher RSS');
  assert.match(payload.note, /multiple publisher RSS feeds/);
  assert.equal(payload.articles.find((article) => article.source.startsWith('Al Jazeera')).source, 'Al Jazeera — World');
  assert.equal(payload.articles.find((article) => article.source.startsWith('The Guardian')).source, 'The Guardian — World');
});


test('supplemental WHO and NASA official feeds use a bounded extended fetch timeout', () => {
  const source = readFileSync(new URL('../supabase/functions/news-refresh/index.ts', import.meta.url), 'utf8');
  assert.match(source, /const OFFICIAL_SOURCE_TIMEOUT_MS = 10_000;/);
  assert.ok(source.includes('signal: AbortSignal.timeout(OFFICIAL_SOURCE_TIMEOUT_MS),'));
});
