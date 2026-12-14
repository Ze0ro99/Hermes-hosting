# Agent catalogue query performance

The public catalogue seed contains 10,000 draft templates for each of three kinds (30,000 total). Public page reads are bounded by `limit` and `offset`; text searches deliberately do not claim an exact match count.

The read route does not request PostgREST `count=exact` for every page. That preference adds a full matching-row count on each cache miss even when the client requests one row. The API instead returns the generated seed capacity for unfiltered/type-filtered views, returns `null` for text-search totals, and exposes `hasMore` for pagination.

The query now orders by `catalog_kind, category, ordinal`, matching the already-deployed `agent_catalog_kind_category_idx` index created by the original catalogue migration. Kind-filtered pages constrain the leading key, while all-types pages follow the same deterministic order. This avoids a new Production index build while the database is experiencing catalog/transaction lock contention.

Reads remain public, bounded and draft-only. This change does not alter catalogue content, private instances, pricing policy, wallet balances, agent execution or payment permissions. Recheck a cold catalogue page and Supabase query logs before retrying the Vercel staged Production smoke test.
