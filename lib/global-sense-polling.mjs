/**
 * Keep browser refreshes aligned with the global-sense source-refresh lease.
 * The endpoint is CDN-cached for 60s and source persistence is leased for 90s.
 */
export const GLOBAL_SENSE_POLL_INTERVAL_MS = 90_000;
