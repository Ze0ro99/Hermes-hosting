import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKET_INDICATOR_SYMBOLS, normalizeMarketTickers } from '../lib/market-indicators.mjs';

test('market symbol allowlist is small, fixed, and does not imply Pi or PFO prices', () => {
  assert.deepEqual(MARKET_INDICATOR_SYMBOLS, [
    'BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT','ADAUSDT','DOGEUSDT'
  ]);
  assert.equal(MARKET_INDICATOR_SYMBOLS.some(symbol => symbol.startsWith('PI') || symbol.startsWith('PFO')), false);
});

test('normalizer retains only valid allowlisted 24-hour percentage changes and source times', () => {
  const result = normalizeMarketTickers([
    {symbol:'ETHUSDT',priceChangePercent:'-1.25',closeTime:1797120000000},
    {symbol:'BTCUSDT',priceChangePercent:'2.5',closeTime:1797120000000},
    {symbol:'PIUSDT',priceChangePercent:'7.0',closeTime:1797120000000},
    {symbol:'DOGEUSDT',priceChangePercent:'NaN',closeTime:1797120000000},
    {symbol:'ADAUSDT',priceChangePercent:'5',closeTime:0},
  ]);
  assert.deepEqual(result.map(x=>x.symbol),['BTC','ETH']);
  assert.equal(result[0].changePercent,2.5);
  assert.equal(result[1].changePercent,-1.25);
  assert.equal(result[0].closeTimeUtc,'2026-12-13T00:00:00.000Z');
  assert.equal('lastPrice' in result[0],false);
  assert.equal('pair' in result[0],false);
});

test('malformed provider responses fail closed', () => {
  assert.deepEqual(normalizeMarketTickers(null),[]);
  assert.deepEqual(normalizeMarketTickers({}),[]);
});
