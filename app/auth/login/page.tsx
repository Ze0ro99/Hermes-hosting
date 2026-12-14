import Link from 'next/link';
import EmailOtpForm from '@/components/auth/EmailOtpForm';
import { safeAccountNextPath } from '@/lib/supabase/protected-paths.mjs';

export const dynamic = 'force-dynamic';

type LoginPageProps = {
  searchParams: Promise<{
    next?: string | string[];
    reason?: string | string[];
    lang?: string | string[];
  }>;
};

const REASON_COPY: Record<string, { ar: string; en: string }> = {
  session_required: {
    ar: 'يلزم تسجيل الدخول للوصول إلى هذه الصفحة.',
    en: 'Sign in is required to open that page.',
  },
  auth_unavailable: {
    ar: 'خدمة المصادقة غير متاحة مؤقتاً. لم يتم فتح الصفحة المحمية.',
    en: 'Authentication is temporarily unavailable. The protected page remains closed.',
  },
  auth_not_configured: {
    ar: 'لم تكتمل إعدادات Supabase Auth لهذا النشر بعد.',
    en: 'Supabase Auth has not been configured for this deployment yet.',
  },
  callback_failed: {
    ar: 'انتهت صلاحية رابط الدخول أو تعذر التحقق منه. اطلب رابطاً جديداً.',
    en: 'The sign-in link expired or could not be verified. Request a new link.',
  },
  signed_out: {
    ar: 'تم تسجيل الخروج من هذا المتصفح.',
    en: 'You have been signed out on this browser.',
  },
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  const rawReason = Array.isArray(params.reason) ? params.reason[0] : params.reason;
  const rawLocale = Array.isArray(params.lang) ? params.lang[0] : params.lang;
  const locale = rawLocale === 'ar' ? 'ar' : 'en';
  const ar = locale === 'ar';
  const nextPath = safeAccountNextPath(rawNext);
  const reason = rawReason ? REASON_COPY[rawReason] : undefined;
  const authConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#07070B] px-4 py-12 text-white">
      <section className="w-full max-w-md rounded-2xl border border-cyan-200/15 bg-[#0D111B] p-6 shadow-2xl shadow-black/30 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-200/70">
          Foresight Paths · Secure Account
        </p>
        <h1 className="mt-3 text-2xl font-bold">
          {ar ? 'تسجيل الدخول الآمن' : 'Secure sign in'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-white/65">
          {ar
            ? 'استخدم رابط دخول لمرة واحدة يُرسل إلى بريد الحساب المسجل.'
            : 'Use a one-time sign-in link sent to the email address of an existing account.'}
        </p>

        {reason && (
          <p className="mt-5 rounded-xl border border-amber-200/20 bg-amber-200/5 px-4 py-3 text-sm leading-6 text-amber-100">
            {ar ? reason.ar : reason.en}
          </p>
        )}

        {!authConfigured ? (
          <p className="mt-6 rounded-xl border border-rose-200/20 bg-rose-200/5 px-4 py-3 text-sm leading-6 text-rose-100">
            {ar
              ? 'إعدادات عنوان Supabase ومفتاح النشر العام مفقودة في هذا النشر.'
              : 'The Supabase URL and public publishable key are missing from this deployment.'}
          </p>
        ) : (
          <div className="mt-6">
            <EmailOtpForm nextPath={nextPath} locale={locale} />
          </div>
        )}

        <p className="mt-5 text-xs leading-5 text-white/45">
          {ar
            ? 'تسجيل الدخول متاح للحسابات المنشأة مسبقاً فقط. لا تُطلب عبارة محفظة Pi أو مفاتيح سرية.'
            : 'Only pre-existing accounts can sign in. A Pi wallet passphrase or private key is never requested.'}
        </p>

        <Link
          href="/"
          className="mt-6 inline-flex text-sm text-cyan-200/80 underline decoration-cyan-200/25 underline-offset-4 hover:text-cyan-100"
        >
          {ar ? 'العودة إلى التطبيق العام' : 'Back to the public application'}
        </Link>
      </section>
    </main>
  );
}
