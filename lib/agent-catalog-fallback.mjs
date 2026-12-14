const CATALOG_KINDS = [
  { kind: 'ai_agent', kindOrder: 3, displayName: 'AI Research Agent' },
  { kind: 'smart_contract', kindOrder: 2, displayName: 'Soroban Contract Blueprint' },
  { kind: 'smart_contract_agent', kindOrder: 1, displayName: 'Smart Contract Agent' },
];

const CATALOG_CATEGORIES = [
  { category: 'analysis', categoryNo: 2, useCases: ['Compare source-attributed records', 'Explain assumptions', 'Produce evidence summaries'] },
  { category: 'conditional_logic', categoryNo: 3, useCases: ['Draft condition trees', 'Evaluate sample inputs', 'Generate dry-run explanations'] },
  { category: 'geospatial', categoryNo: 8, useCases: ['Validate geographic inputs', 'Summarize public map signals', 'Flag missing coordinates'] },
  { category: 'governance', categoryNo: 5, useCases: ['Summarize proposals', 'Compare voting rules', 'Prepare governance review notes'] },
  { category: 'liquidity', categoryNo: 9, useCases: ['Model pool parameters', 'Run local arithmetic checks', 'Explain risk assumptions'] },
  { category: 'monitoring', categoryNo: 1, useCases: ['Monitor approved public feeds', 'Summarize changes', 'Raise review-only alerts'] },
  { category: 'rental', categoryNo: 6, useCases: ['Model rental entitlements', 'Check licence parameters', 'Prepare rental test fixtures'] },
  { category: 'rewards', categoryNo: 10, useCases: ['Model reward allocation', 'Check policy constraints', 'Prepare audit summaries'] },
  { category: 'risk', categoryNo: 7, useCases: ['Classify risk signals', 'Explain confidence limits', 'Prepare mitigation checklists'] },
  { category: 'settlement', categoryNo: 4, useCases: ['Model ledger scenarios', 'Check arithmetic invariants', 'Prepare settlement test cases'] },
];

function titleCaseCategory(category) {
  return category.replace(/(^|_)([a-z])/g, (_, separator, letter) =>
    (separator ? ' ' : '') + letter.toUpperCase(),
  );
}

/**
 * Recreates the existing SQL seed definition for browsing only.
 * No database UUID is synthesized; callers must keep writes disabled.
 */
export function buildLocalSeedPreview({ kind = '', query = '', limit = 24, offset = 0 } = {}) {
  const wantedKinds = CATALOG_KINDS.filter((entry) => !kind || entry.kind === kind);
  const normalizedQuery = String(query).replace(/[,*()]/g, ' ').trim().toLocaleLowerCase();
  const items = [];
  let matched = 0;

  for (const entry of wantedKinds) {
    for (const category of CATALOG_CATEGORIES) {
      const categoryLabel = titleCaseCategory(category.category);
      for (let ordinal = category.categoryNo; ordinal <= 10_000; ordinal += 10) {
        const title = `${entry.displayName} · ${categoryLabel} · ${String(ordinal).padStart(5, '0')}`;
        if (normalizedQuery && !title.toLocaleLowerCase().includes(normalizedQuery)) continue;

        if (matched >= offset && items.length < limit) {
          const computeUnits = 1 + ((ordinal * 7 + category.categoryNo * 3 + entry.kindOrder) % 40);
          const categoryName = category.category.replace(/_/g, ' ');
          const description = entry.kind === 'smart_contract'
            ? `A Soroban-oriented source blueprint for ${categoryName}. It is a draft for local review and compilation; it is not deployed and cannot move Pi or other assets.`
            : entry.kind === 'smart_contract_agent'
              ? `A defensive, policy-bounded assistant for ${categoryName} contract workflows. It prepares checks and review artifacts only; it cannot sign, submit, settle, or invoke privileged actions.`
              : `A read-only AI research assistant for ${categoryName} workflows. It summarizes permitted public data, cites evidence, identifies uncertainty, and never performs external actions.`;

          items.push({
            id: null,
            catalog_key: `${entry.kind}-${String(ordinal).padStart(5, '0')}`,
            catalog_kind: entry.kind,
            ordinal,
            category: category.category,
            title,
            description,
            use_cases: [...category.useCases],
            estimated_compute_units: computeUnits,
            compute_tier: computeUnits <= 8 ? 'basic' : computeUnits <= 18 ? 'standard' : computeUnits <= 30 ? 'advanced' : 'intensive',
            pricing_status: 'awaiting_owner_approval',
            price_pfos: null,
            testnet_enabled: false,
            mainnet_enabled: false,
          });
        }
        matched += 1;
      }
    }
  }

  return {
    ok: true,
    items,
    total: matched,
    totalKind: normalizedQuery
      ? 'local_generated_preview_filtered_count'
      : kind
        ? 'local_generated_preview_kind_capacity'
        : 'local_generated_preview_total_capacity',
    hasMore: offset + items.length < matched,
    limit,
    offset,
    nextOffset: offset + items.length < matched ? offset + items.length : null,
    source: 'local_seed_preview',
    writeAvailable: false,
    message: 'The live catalogue is temporarily unavailable. You can browse these generated blueprints in read-only mode; saving and importing will resume when the live catalogue service is restored.',
    execution: { testnet: false, mainnet: false, mode: 'draft_only' },
  };
}
