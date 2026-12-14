# Public source-feed CDN caching

The public news and global-sense endpoints contain source-attributed, non-user-specific observations. Previously both routes returned `Cache-Control: no-store`, forcing each browser navigation to trigger the Supabase Edge/PostgREST refresh path.

Successful and partial feed responses are now eligible for a short Vercel CDN cache window:
- Shared cache age: 60 seconds.
- Stale-while-revalidate: 300 seconds.
- Browser max-age: 0, so clients revalidate through the CDN.
- The Vercel-specific CDN header is set explicitly.

Unavailable responses and non-200 transport failures remain `no-store`; an outage is never cached as a success. Existing source timestamps, partial/unavailable labels, bounded upstream timeouts and Supabase source-refresh leases are unchanged. This reduces duplicate reads but does not replace fixing the underlying Supabase Postgres/PostgREST capacity incident.


## Browser refresh budget

The Global Sense panel refreshes automatically every 90 seconds while its browser tab is visible. Hidden tabs skip the scheduled request, and an in-flight guard prevents overlapping refreshes. This cadence is aligned with the endpoint's 60-second shared CDN cache and the 90-second Supabase source-refresh lease. The manual refresh action remains available at any time. The interval constant and visibility guard are covered by a regression test.
