/**
 * Keep the first authenticated area deliberately narrow.
 * Public Pi Browser routes and all API endpoints remain outside this guard.
 */
export function isProtectedPathname(pathname) {
  return pathname === '/account' || pathname.startsWith('/account/');
}

/**
 * Accept only same-site paths inside the protected account area.
 * This prevents open redirects and avoids returning users to public routes
 * after a successful sign-in.
 */
export function safeAccountNextPath(value) {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > 2048 ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return '/account';
  }

  try {
    const base = new URL('https://foresight-paths.invalid');
    const candidate = new URL(value, base);

    if (
      candidate.origin !== base.origin ||
      !isProtectedPathname(candidate.pathname)
    ) {
      return '/account';
    }

    return candidate.pathname + candidate.search + candidate.hash;
  } catch {
    return '/account';
  }
}
