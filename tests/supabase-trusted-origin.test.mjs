import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSupabaseConnectOrigin } from '../lib/supabase/trusted-origin.mjs';

test('CSP follows the isolated Supabase Development project in Preview', () => {
  assert.equal(
    resolveSupabaseConnectOrigin('https://mlrbbnjoczpfmbgewgrm.supabase.co'),
    'https://mlrbbnjoczpfmbgewgrm.supabase.co',
  );
});

test('CSP follows the Mainnet Supabase project in Production', () => {
  assert.equal(
    resolveSupabaseConnectOrigin('https://zbnhrfndkonltgvwsiev.supabase.co'),
    'https://zbnhrfndkonltgvwsiev.supabase.co',
  );
});

test('CSP rejects insecure, malformed, and non-Supabase origins', () => {
  const fallback = 'https://zbnhrfndkonltgvwsiev.supabase.co';
  for (const value of [
    undefined,
    '',
    'not-a-url',
    'http://mlrbbnjoczpfmbgewgrm.supabase.co',
    'https://mlrbbnjoczpfmbgewgrm.supabase.co.evil.example',
    'https://attacker.example',
    'https://user:pass@mlrbbnjoczpfmbgewgrm.supabase.co',
    'https://mlrbbnjoczpfmbgewgrm.supabase.co:8443',
    'https://mlrbbnjoczpfmbgewgrm.supabase.co/path',
    'https://mlrbbnjoczpfmbgewgrm.supabase.co/?query=1',
  ]) {
    assert.equal(resolveSupabaseConnectOrigin(value), fallback, String(value));
  }
});
