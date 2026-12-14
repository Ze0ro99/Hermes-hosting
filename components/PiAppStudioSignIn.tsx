'use client';

import { useEffect, useState } from 'react';
import { initializePiSdk } from '@/lib/pi-sdk-client';

const REFERRAL_STORAGE_KEY = 'foresight_pi_referral_code';

function captureReferralCodeFromUrl() {
  try {
    const code = new URLSearchParams(window.location.search).get('ref');
    if (code && /^[A-F0-9]{16}$/i.test(code.trim())) {
      sessionStorage.setItem(REFERRAL_STORAGE_KEY, code.trim().toUpperCase());
    }
  } catch {
    // Referral attribution is optional; authentication must remain available.
  }
}

async function enrollAfterPiSignIn() {
  try {
    const referralCode = sessionStorage.getItem(REFERRAL_STORAGE_KEY);
    const response = await fetch('/api/pi/referrals', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ referralCode }),
    });
    if (response.ok) sessionStorage.removeItem(REFERRAL_STORAGE_KEY);
  } catch {
    // Keep the invite code for retry after a transient network or database failure.
  }
}

export default function PiAppStudioSignIn() {
  const [username, setUsername] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    captureReferralCodeFromUrl();

    Promise.all([
      fetch('/api/pi/auth', { credentials: 'same-origin', cache: 'no-store' }),
      fetch('/api/pi/oauth-auth', { credentials: 'same-origin', cache: 'no-store' }),
    ])
      .then(async ([appAuthResponse, oauthResponse]) => {
        const appAuth = appAuthResponse.ok ? await appAuthResponse.json() : null;
        const oauthAuth = oauthResponse.ok ? await oauthResponse.json() : null;
        const user = appAuth?.authenticated ? appAuth.user : oauthAuth?.authenticated ? oauthAuth.user : null;
        if (typeof user?.username === 'string') {
          setUsername(user.username);
          await enrollAfterPiSignIn();
        }
      })
      .catch(() => {});

    const params = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = params.get('access_token');
    const oauthError = params.get('error');
    if (!accessToken && !oauthError) return;

    const expectedState = sessionStorage.getItem('pi_oauth_state');
    sessionStorage.removeItem('pi_oauth_state');
    window.history.replaceState(null, '', window.location.pathname + window.location.search);

    if (!expectedState || params.get('state') !== expectedState) {
      queueMicrotask(() => setError('Pi OAuth state validation failed. Please start sign-in again.'));
      return;
    }
    if (oauthError) {
      queueMicrotask(() => setError(`Pi Sign-In was not completed: ${oauthError}`));
      return;
    }

    queueMicrotask(() => setBusy(true));
    fetch('/api/pi/oauth-auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessToken }),
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.authenticated || typeof data.user?.username !== 'string') {
          throw new Error(data.error || 'Pi OAuth identity verification failed.');
        }
        await enrollAfterPiSignIn();
        setUsername(data.user.username);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Pi OAuth sign-in failed.'))
      .finally(() => setBusy(false));
  }, []);

  async function signIn() {
    setBusy(true);
    setError(null);
    try {
      if (!window.Pi) throw new Error('Pi SDK is not available. Open this app in Pi Browser and try again.');
      await initializePiSdk();
      const auth = await window.Pi.authenticate(['username'], () => {
        // This app does not initiate payments; leave incomplete-payment recovery to the payment flow.
      });
      if (!auth?.accessToken) throw new Error('Pi authentication did not return an access token.');
      const response = await fetch('/api/pi/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: auth.accessToken }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.authenticated || typeof data.user?.username !== 'string') {
        throw new Error(data.error || 'Pi Platform API could not verify this account.');
      }
      await enrollAfterPiSignIn();
      setUsername(data.user.username);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Pi sign-in failed.');
    } finally {
      setBusy(false);
    }
  }

  async function signInWithOAuth() {
    setBusy(true);
    setError(null);
    try {
      const clientId = process.env.NEXT_PUBLIC_PI_OAUTH_CLIENT_ID;
      const redirectUri = process.env.NEXT_PUBLIC_PI_OAUTH_REDIRECT_URI;
      if (!clientId) throw new Error('Pi OAuth Client ID is not configured for this deployment.');
      if (!redirectUri) throw new Error('The exact Pi OAuth redirect URI is not configured.');
      const registeredRedirect = new URL(redirectUri);
      if (registeredRedirect.protocol !== 'https:' || registeredRedirect.origin !== window.location.origin) {
        throw new Error('Pi OAuth is enabled only on its registered HTTPS domain. Open the production app URL in Pi Browser.');
      }
      if (!window.Pi) throw new Error('Pi SDK is not available. Open this app in Pi Browser and try again.');
      await initializePiSdk();
      const state = window.crypto.randomUUID();
      sessionStorage.setItem('pi_oauth_state', state);
      if (!window.Pi.signIn) throw new Error('Pi OAuth sign-in is not available in this SDK.');
      window.Pi.signIn({
        clientId,
        redirectUri,
        scopes: ['username'],
        state,
      });
    } catch (cause) {
      sessionStorage.removeItem('pi_oauth_state');
      setError(cause instanceof Error ? cause.message : 'Pi OAuth sign-in could not start.');
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      await Promise.all([
        fetch('/api/pi/auth', { method: 'DELETE', credentials: 'same-origin' }),
        fetch('/api/pi/oauth-auth', { method: 'DELETE', credentials: 'same-origin' }),
      ]);
    } finally {
      setUsername(null);
    }
  }

  return (
    <div className="fixed bottom-4 left-4 z-[70] flex items-center gap-2 rounded-lg border border-white/15 bg-[#11111A]/95 p-2 text-xs text-white shadow-xl backdrop-blur">
      {username ? (
        <>
          <span className="max-w-32 truncate" title={username}>π {username}</span>
          <button type="button" onClick={signOut} className="rounded border border-white/15 px-2 py-1 hover:bg-white/10">Sign out</button>
        </>
      ) : (
        <>
          <button type="button" disabled={busy} onClick={signIn} className="rounded bg-[#7C3AED] px-3 py-2 font-semibold disabled:opacity-50">
            {busy ? 'Signing in…' : 'Pi Sign-In'}
          </button>
          {process.env.NEXT_PUBLIC_PI_OAUTH_CLIENT_ID && process.env.NEXT_PUBLIC_PI_OAUTH_REDIRECT_URI ? (
            <button type="button" disabled={busy} onClick={signInWithOAuth} className="rounded border border-white/20 px-3 py-2 font-semibold disabled:opacity-50">
              Pi OAuth Sign-In
            </button>
          ) : null}
        </>
      )}
      {error && <span role="alert" className="max-w-64 text-rose-300">{error}</span>}
    </div>
  );
}
