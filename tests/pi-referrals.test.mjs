import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('referral database migration is private, idempotent and awards one 30-day month per five unique Pi UIDs', async () => {
  const sql = await read('../supabase/migrations/20261207224000_pi_referral_rewards.sql');
  assert.match(sql, /create table if not exists public\.pi_referral_profiles/i);
  assert.match(sql, /referred_pi_uid text primary key/i);
  assert.match(sql, /pi_referrals_no_self_referral/i);
  assert.match(sql, /qualified_referrals integer not null check \(qualified_referrals = milestone_number \* 5\)/i);
  assert.match(sql, /reward_days integer not null default 30 check \(reward_days = 30\)/i);
  assert.match(sql, /v_qualified < v_milestone \* 5/i);
  assert.match(sql, /interval '30 days'/i);
  assert.match(sql, /alter column last_payment_id drop not null/i);
  assert.match(sql, /insert into public\.pi_referral_profiles\(pi_uid, referral_code\)[\s\S]*from public\.user_wallets/i);
  assert.match(sql, /alter table public\.pi_referrals enable row level security/i);
  assert.match(sql, /revoke all on table public\.pi_referrals from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\.register_pi_referral_user\(text, text\) to service_role/i);
  assert.equal((sql.match(/security invoker/gi) ?? []).length, 3);
  assert.doesNotMatch(sql, /security definer/i);
  assert.match(sql, /grant execute on function public\.get_pi_referral_dashboard\(text\) to service_role/i);
});

test('referral API derives identity from encrypted Pi session and revalidates it with Pi Platform', async () => {
  const route = await read('../app/api/pi/referrals/route.ts');
  assert.match(route, /openPiAppStudioSession/);
  assert.match(route, /exchangePiAccessToken\(session\.sessionToken\)/);
  assert.match(route, /identity\.user\.uid === session\.uid/);
  assert.match(route, /registerPiReferralUser/);
  assert.match(route, /getPiReferralDashboard/);
  assert.doesNotMatch(route, /parsed\.value\.uid|parsed\.value\.referrer/);
});

test('Pi sign-in preserves invite code and enrolls only after successful server-set session', async () => {
  const login = await read('../components/PiAppStudioSignIn.tsx');
  assert.match(login, /foresight_pi_referral_code/);
  assert.match(login, /new URLSearchParams\(window\.location\.search\)/);
  assert.match(login, /fetch\('\/api\/pi\/referrals'/);
  assert.match(login, /await enrollAfterPiSignIn\(\)/);
  assert.match(login, /authenticate\(\s*\[\s*'username'\s*\]/);
});

test('the public referral portal explains verified UID qualification and app-only rewards', async () => {
  const page = await read('../app/portals/referral-rewards/page.tsx');
  assert.match(page, /five new verified Pi users/i);
  assert.match(page, /30 consecutive days/i);
  assert.match(page, /This is an app-access reward only/i);
  assert.match(page, /\?ref=/);
  assert.match(page, /remainingToNextReward/);
});

test('referral reward source is recognized as a Premium entitlement source', async () => {
  const entitlement = await read('../lib/pi-monthly-entitlement.mjs');
  assert.match(entitlement, /entitlement_source/);
  assert.match(entitlement, /referral_reward/);
  assert.match(entitlement, /combined_paid_and_referral/);
});
