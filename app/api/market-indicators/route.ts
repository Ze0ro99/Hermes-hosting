import { NextResponse } from 'next/server';
import {
  MARKET_INDICATOR_SYMBOLS,
  normalizeMarketTickers,
} from '@/lib/market-indicators.mjs';

export const runtime = 'nodejs';

const MARKET_DATA_URL = 'https://data-api.binance.vision/api/v3/ticker/24hr';

export async function GET() {
  try {
    const url = new URL(MARKET_DATA_URL);
    url.searchParams.set('symbols', JSON.stringify(MARKET_INDICATOR_SYMBOLS));

    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(7000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { status: 'unavailable', errorCode: 'MARKET_SOURCE_UNAVAILABLE' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const payload: unknown = await response.json();
    const markets = normalizeMarketTickers(payload);
    if (markets.length === 0) {
      return NextResponse.json(
        { status: 'unavailable', errorCode: 'MARKET_DATA_EMPTY' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const updatedAtUtc = markets.reduce(
      (latest, item) => item.closeTimeUtc > latest ? item.closeTimeUtc : latest,
      markets[0].closeTimeUtc,
    );

    return NextResponse.json(
      {
        status: 'connected',
        source: 'Binance Spot public 24-hour ticker',
        marketWindow: '24h',
        fetchedAtUtc: new Date().toISOString(),
        updatedAtUtc,
        markets,
        measurement: '24-hour percentage movement only',
        disclaimer: 'Directional movement indicators only; not Pi, PFO, or PFOs prices, balances, or platform revenue.',
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=300',
        },
      },
    );
  } catch {
    return NextResponse.json(
      { status: 'unavailable', errorCode: 'MARKET_FETCH_FAILED' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
