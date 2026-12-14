import { NextResponse } from 'next/server';
import {
  buildPiProtocolCompatibility,
  normalizePiMainnetLedgerProtocol,
} from '@/lib/pi-protocol-readiness.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 8;

const PI_MAINNET_HORIZON = 'https://api.mainnet.minepi.com';

export async function GET() {
  let payload: unknown;
  try {
    const response = await fetch(
      PI_MAINNET_HORIZON + '/ledgers?order=desc&limit=1',
      {
        headers: { Accept: 'application/hal+json, application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) {
      return NextResponse.json({
        ok: false,
        network: 'Pi Mainnet',
        status: 'horizon_unavailable',
        error: 'Pi Mainnet Horizon did not return the latest ledger.',
      }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
    payload = await response.json();
  } catch {
    return NextResponse.json({
      ok: false,
      network: 'Pi Mainnet',
      status: 'horizon_unavailable',
      error: 'The latest Pi Mainnet ledger could not be fetched.',
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  const latestLedger = normalizePiMainnetLedgerProtocol(payload);
  if (!latestLedger) {
    return NextResponse.json({
      ok: false,
      network: 'Pi Mainnet',
      status: 'invalid_horizon_response',
      error: 'Pi Mainnet Horizon returned an unexpected latest-ledger response.',
    }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }

  return NextResponse.json({
    ok: true,
    network: 'Pi Mainnet',
    source: 'https://api.mainnet.minepi.com/ledgers?order=desc&limit=1',
    checkedAt: new Date().toISOString(),
    latestLedger,
    compatibility: buildPiProtocolCompatibility(latestLedger.protocolVersion),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
