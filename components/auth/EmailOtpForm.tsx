'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { safeAccountNextPath } from '@/lib/supabase/protected-paths.mjs';

type EmailOtpFormProps = {
  nextPath: string;
  locale: 'ar' | 'en';
};

export default function EmailOtpForm({
  nextPath,
  locale,
}: EmailOtpFormProps) {
  const ar = locale === 'ar';
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const submitLabel = busy
    ? (ar ? 'جارٍ إرسال الرابط…' : 'Sending link…')
    : (ar ? 'إرسال رابط الدخول' : 'Send sign-in link');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    setError(false);

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError(true);
      setMessage(ar ? 'أدخل بريداً إلكترونياً صالحاً.' : 'Enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = new URL('/auth/callback', window.location.origin);
      callbackUrl.searchParams.set('next', safeAccountNextPath(nextPath));

      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: {
          emailRedirectTo: callbackUrl.toString(),
          shouldCreateUser: false,
        },
      });

      if (signInError) throw signInError;

      setMessage(
        ar
          ? 'أرسلنا رابط دخول آمن إلى بريدك. افتحه في المتصفح نفسه لإكمال تسجيل الدخول.'
          : 'A secure sign-in link was sent. Open it in this same browser to finish signing in.',
      );
      setEmail('');
    } catch {
      setError(true);
      setMessage(
        ar
          ? 'تعذر إرسال الرابط. تحقق من إعداد Auth ومن وجود الحساب، ثم حاول مجدداً.'
          : 'Could not send the link. Check Auth configuration and that the account exists, then try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" dir={ar ? 'rtl' : 'ltr'}>
      <div className="space-y-2">
        <label htmlFor="account-email" className="block text-sm font-medium text-white/85">
          {ar ? 'البريد الإلكتروني' : 'Email address'}
        </label>
        <input
          id="account-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          className="w-full rounded-xl border border-cyan-200/20 bg-black/30 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-300 focus:ring-2 focus:ring-cyan-300/20"
        />
      </div>

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl border border-cyan-200/30 bg-cyan-300/10 px-4 py-3 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-300/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitLabel}
      </button>

      {message && (
        <p
          role="status"
          aria-live="polite"
          className={error ? 'text-sm text-rose-300' : 'text-sm text-emerald-200'}
        >
          {message}
        </p>
      )}
    </form>
  );
}
