-- Remove the unused parallel pi_mainnet_* trial schema.
-- The canonical production indexer uses pi_chain_* and the
-- pi-mainnet-chain-indexer cron job; keep that canonical pipeline intact.

DROP FUNCTION IF EXISTS public.pi_mainnet_compute_summary();
DROP FUNCTION IF EXISTS public.claim_pi_mainnet_indexer_slot(integer);

DELETE FROM public.source_registry
WHERE source_key = 'pi-mainnet-horizon';

DROP TABLE IF EXISTS public.pi_mainnet_analysis_snapshots;
DROP TABLE IF EXISTS public.pi_mainnet_proposals;
DROP TABLE IF EXISTS public.pi_mainnet_operations;
DROP TABLE IF EXISTS public.pi_mainnet_transactions;
DROP TABLE IF EXISTS public.pi_mainnet_ledgers;
DROP TABLE IF EXISTS public.pi_mainnet_sync_state;
