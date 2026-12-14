import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function AccountPage() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    redirect('/auth/login?reason=auth_not_configured&next=%2Faccount');
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect('/auth/login?reason=session_required&next=%2Faccount');
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#07070B] px-4 py-12 text-white">
      <section className="w-full max-w-xl rounded-2xl border border-cyan-200/15 bg-[#0D111B] p-6 shadow-2xl shadow-black/30 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-200/70">
          Foresight Paths · Protected Area
        </p>
        <h1 className="mt-3 text-2xl font-bold">Your account</h1>
        <p className="mt-2 text-sm leading-6 text-white/60">
          This page is protected by a server-verified Supabase Auth session.
          The public Pi Browser workspace remains accessible without signing in.
        </p>

        <div className="mt-6 rounded-xl border border-white/10 bg-black/20 p-4">
          <p className="text-xs uppercase tracking-wider text-white/45">Signed in as</p>
          <p className="mt-2 break-all text-sm font-medium text-cyan-100">
            {user.email ?? 'Authenticated user'}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <form method="post" action="/auth/signout">
            <button
              type="submit"
              className="rounded-xl border border-rose-200/25 bg-rose-300/10 px-4 py-2.5 text-sm font-semibold text-rose-100 transition hover:bg-rose-300/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-200"
            >
              Sign out
            </button>
          </form>
          <Link
            href="/"
            className="text-sm text-cyan-200/80 underline decoration-cyan-200/25 underline-offset-4 hover:text-cyan-100"
          >
            Return to public application
          </Link>
        </div>
      </section>
    </main>
  );
}
