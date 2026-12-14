import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');

  if (!origin || origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // Continue to the local sign-out response even if the remote logout API is unavailable.
  }

  const response = NextResponse.redirect(
    new URL('/auth/login?reason=signed_out', request.url),
    303,
  );
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return response;
}
