export const dynamic = 'force-dynamic';

export async function GET() {
  const key = process.env.PI_APP_VALIDATION_KEY?.trim() ?? '';
  if (!key || key.length > 4096 || /[\r\n]/.test(key)) {
    return new Response('Not Found', {
      status: 404,
      headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  return new Response(key, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
