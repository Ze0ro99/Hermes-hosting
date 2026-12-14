import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * Cloudflare preview deployments reuse the production Worker script name.
 * Exclude events carrying the Workers preview metadata so this report only
 * describes stable Production traffic.
 *
 * @param {unknown} response Cloudflare Observability API response envelope.
 * @returns {Record<string, unknown>[]} Production events only.
 */
export function filterProductionWorkerEvents(response) {
  const events = response?.result?.events?.events ?? response?.result?.events ?? [];
  if (!Array.isArray(events)) return [];
  return events.filter((event) => {
    const preview = event?.['$workers']?.preview;
    return preview === undefined || preview === null;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const input = JSON.parse(readFileSync(0, 'utf8'));
    process.stdout.write(JSON.stringify(filterProductionWorkerEvents(input)));
  } catch {
    process.stderr.write('Invalid Cloudflare observability response JSON.\n');
    process.exitCode = 1;
  }
}
