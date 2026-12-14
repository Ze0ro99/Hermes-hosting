import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { safeAccountNextPath } from '@/lib/supabase/protected-paths.mjs';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const nextPath = safeAccountNextPath(
    request.nextUrl.searchParams.get('next'),
  );

  const loginUrl = new URL('/auth/login', request.url);
  loginUrl.searchParams.set('next', nextPath);

  if (!code) {
    loginUrl.searchParams.set('reason', 'callback_failed');
    return NextResponse.redirect(loginUrl);
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      loginUrl.searchParams.set('reason', 'callback_failed');
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.redirect(new URL(nextPath, request.url));
  } catch {
    loginUrl.searchParams.set('reason', 'callback_failed');
    return NextResponse.redirect(loginUrl);
  }
}
