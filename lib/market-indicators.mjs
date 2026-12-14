export const MARKET_INDICATOR_SYMBOLS = Object.freeze([
  'BTCUSDT',
  'ETHUSDT',
  'BNBUSDT',
  'SOLUSDT',
  'XRPUSDT',
  'ADAUSDT',
  'DOGEUSDT',
]);

const ALLOWED_SYMBOLS = new Set(MARKET_INDICATOR_SYMBOLS);

/**
 * Keep only an allowlisted set of public 24-hour ticker changes.
 * No exact quote price or portfolio value is returned to the UI.
 *
 * @param {unknown} payload
 * @returns {{symbol: string, changePercent: number, closeTimeUtc: string}[]}
 */
export function normalizeMarketTickers(payload) {
  if (!Array.isArray(payload)) return [];

  const normalized = [];
  for (const item of payload) {
    if (!item || typeof item !== 'object') continue;
    const symbol = item.symbol;
    if (typeof symbol !== 'string' || !ALLOWED_SYMBOLS.has(symbol)) continue;

    const changePercent = Number(item.priceChangePercent);
    const closeTime = Number(item.closeTime);
    if (!Number.isFinite(changePercent) || Math.abs(changePercent) > 1000) continue;
    if (!Number.isFinite(closeTime) || closeTime <= 0) continue;

    normalized.push({
      symbol: symbol.replace(/USDT$/, ''),
      changePercent,
      closeTimeUtc: new Date(closeTime).toISOString(),
    });
  }

  const order = new Map(MARKET_INDICATOR_SYMBOLS.map((symbol, index) => [symbol.replace(/USDT$/, ''), index]));
  return normalized.sort((a, b) => order.get(a.symbol) - order.get(b.symbol));
}
