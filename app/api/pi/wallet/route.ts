import { NextRequest, NextResponse } from 'next/server';
import { PI_APP_SESSION_COOKIE, openPiAppStudioSession } from '@/lib/pi-appstudio-session.mjs';
import { exchangePiAccessToken } from '@/lib/pi-appstudio-auth.mjs';
import { getStoredPremiumEntitlement } from '@/lib/pi-monthly-entitlement.mjs';
import {
  getSupabaseServerHeaders,
  getSupabaseServerKey,
  getSupabaseServerKeyKind,
  getSupabaseServerUrl,
} from '@/lib/supabase-server-headers.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store, private', Vary: 'Cookie' },
  });
}

function validDecimal(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value)) return value;
  return '0';
}

function stroopsToPi(value: unknown): string | null {
  const raw = typeof value === 'number' && Number.isSafeInteger(value)
    ? String(value)
    : typeof value === 'string' && /^\d{1,18}$/.test(value)
      ? value
      : '';
  if (!raw) return null;
  const amount = BigInt(raw);
  const whole = amount / 10_000_000n;
  const fraction = (amount % 10_000_000n).toString().padStart(7, '0').replace(/0+$/, '');
  return fraction ? whole.toString() + '.' + fraction : whole.toString();
}

async function readRows<T>(base: string, headers: Record<string, string>, table: string, params: URLSearchParams): Promise<T[] | null> {
  try {
    const url = new URL('/rest/v1/' + table, base);
    url.search = params.toString();
    const response = await fetch(url, {
      method: 'GET',
      headers: { ...headers, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    return Array.isArray(payload) ? payload as T[] : null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const secret = process.env.PI_APP_SESSION_SECRET || '';
  if (secret.length < 32) return reply({ ok: false, error: 'Pi account sessions are not configured.' }, 503);

  const encrypted = request.cookies.get(PI_APP_SESSION_COOKIE)?.value
    || request.cookies.get('foresight_pi_oauth_session')?.value
    || '';
  const session = openPiAppStudioSession(encrypted, secret);
  if (!session) return reply({ ok: false, authenticated: false, error: 'Sign in with Pi Browser to view your Foresight Wallet.' }, 401);

  try {
    const identity = await exchangePiAccessToken(session.sessionToken);
    if (identity.user.uid !== session.uid) {
      return reply({ ok: false, authenticated: false, error: 'Pi identity does not match this secure session.' }, 401);
    }

    const base = getSupabaseServerUrl();
    const key = getSupabaseServerKey();
    const kind = getSupabaseServerKeyKind(key);
    if (!base || (kind !== 'secret_key' && kind !== 'legacy_service_role_jwt')) {
      return reply({ ok: false, error: 'The private wallet ledger is not configured.' }, 503);
    }
    const headers = getSupabaseServerHeaders(key);
    const uid = identity.user.uid;
    const owner = 'eq.' + uid;

    const [walletRows, ledgerRows, paymentsRows, entitlement] = await Promise.all([
      readRows<Record<string, unknown>>(base, headers, 'user_wallets', new URLSearchParams({
        select: 'pfos_balance,approved_prizes_rewards,fpo_locked,pfo_accrued_earnings,updated_at',
        pi_uid: owner,
        limit: '1',
      })),
      readRows<Record<string, unknown>>(base, headers, 'pi_economy_ledger', new URLSearchParams({
        select: 'action_type,pfos_delta,approved_rewards_delta,pfo_accrued_delta,created_at',
        pi_uid: owner,
        order: 'created_at.desc',
        limit: '50',
      })),
      readRows<Record<string, unknown>>(base, headers, 'pi_subscription_payments', new URLSearchParams({
        select: 'network,plan_key,amount_stroops,completed_at,entitlement_expires_at',
        owner_pi_uid: owner,
        order: 'completed_at.desc',
        limit: '20',
      })),
      getStoredPremiumEntitlement(uid),
    ]);

    if (!walletRows || !ledgerRows || !paymentsRows) {
      return reply({ ok: false, error: 'The private wallet or payment history ledger is temporarily unavailable.' }, 503);
    }
    if (entitlement.status === 'ledger_unavailable') {
      return reply({ ok: false, error: 'Premium entitlement status is temporarily unavailable.' }, 503);
    }

    const wallet = walletRows[0] || null;
    return reply({
      ok: true,
      authenticated: true,
      wallet: {
        accountExists: Boolean(wallet),
        pfosBalance: validDecimal(wallet?.pfos_balance),
        approvedRewards: validDecimal(wallet?.approved_prizes_rewards),
        lockedRewards: validDecimal(wallet?.fpo_locked),
        accruedPfo: validDecimal(wallet?.pfo_accrued_earnings),
        updatedAt: typeof wallet?.updated_at === 'string' ? wallet.updated_at : null,
      },
      membership: {
        active: entitlement.active === true,
        status: entitlement.status,
        source: entitlement.entitlement?.source ?? null,
        planKey: entitlement.entitlement?.plan_key ?? null,
        startedAt: entitlement.entitlement?.started_at ?? null,
        expiresAt: entitlement.entitlement?.expires_at ?? null,
      },
      ledger: ledgerRows.map((row) => ({
        actionType: typeof row.action_type === 'string' ? row.action_type : 'accounting_entry',
        pfosDelta: validDecimal(row.pfos_delta),
        approvedRewardsDelta: validDecimal(row.approved_rewards_delta),
        accruedPfoDelta: validDecimal(row.pfo_accrued_delta),
        createdAt: typeof row.created_at === 'string' ? row.created_at : null,
      })),
      payments: paymentsRows.map((row) => ({
        network: typeof row.network === 'string' ? row.network : 'Pi Network',
        planKey: typeof row.plan_key === 'string' ? row.plan_key : 'monthly-30d',
        amountPi: stroopsToPi(row.amount_stroops),
        completedAt: typeof row.completed_at === 'string' ? row.completed_at : null,
        expiresAt: typeof row.entitlement_expires_at === 'string' ? row.entitlement_expires_at : null,
      })),
      notices: {
        internalCreditsOnly: true,
        piWalletCustody: false,
        transfersEnabled: false,
        withdrawalsEnabled: false,
        signingEnabled: false,
        pfoSettlementEnabled: false,
      },
    });
  } catch {
    return reply({ ok: false, error: 'The secure Pi wallet session could not be verified.' }, 503);
  }
}
