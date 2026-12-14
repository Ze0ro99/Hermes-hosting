const WINDOW_MINUTES = { '15m': 15, '1h': 60, '24h': 1440 };

const OPERATION_FAMILIES = [
  { id: 'payments', matches: ['payment', 'path_payment', 'path_payment_strict_receive', 'path_payment_strict_send'] },
  { id: 'claimable_balances', matches: ['create_claimable_balance', 'claim_claimable_balance'] },
  { id: 'smart_contracts', matches: ['invoke_host_function', 'extend_footprint_ttl', 'restore_footprint'] },
  { id: 'account_and_trust', matches: ['create_account', 'change_trust', 'allow_trust', 'set_options', 'manage_data', 'account_merge'] },
  { id: 'exchange_and_liquidity', matches: ['manage_offer', 'manage_buy_offer', 'manage_sell_offer', 'create_passive_sell_offer'] },
];

function numeric(value) {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function operationFamily(operationType) {
  const normalized = String(operationType ?? '').toLowerCase();
  return OPERATION_FAMILIES.find((family) => family.matches.includes(normalized))?.id ?? 'other';
}

/**
 * Derives transparent network pace, operation-family, and sampled-node indicators.
 * All node counts are limited to the supplied recent flow sample; no account IDs
 * are copied into the report object.
 *
 * @param {{windows?: any[], flow?: any[], recent?: any[], generatedAtUtc?: string}} [input]
 */
export function buildPiMainnetNetworkInsights({ windows = [], flow = [], recent = [], generatedAtUtc = null } = {}) {
  const velocity = windows.map((row) => {
    const key = String(row?.window_key ?? '');
    const minutes = WINDOW_MINUTES[key];
    const operations = numeric(row?.operation_count);
    const payments = numeric(row?.payment_count);
    const volume = numeric(row?.native_payment_volume);
    return {
      window: key,
      minutes: minutes ?? null,
      operations,
      payments,
      nativePaymentVolume: volume,
      uniqueSenders: numeric(row?.unique_senders),
      uniqueReceivers: numeric(row?.unique_receivers),
      operationsPerMinute: minutes ? operations / minutes : null,
      paymentsPerMinute: minutes ? payments / minutes : null,
      nativeVolumePerMinute: minutes ? volume / minutes : null,
    };
  });

  const shortWindow = velocity.find((row) => row.window === '15m') ?? null;
  const hourlyWindow = velocity.find((row) => row.window === '1h') ?? null;
  const momentumPct = shortWindow?.operationsPerMinute !== null && shortWindow?.operationsPerMinute !== undefined
    && hourlyWindow?.operationsPerMinute > 0
    ? ((shortWindow.operationsPerMinute / hourlyWindow.operationsPerMinute) - 1) * 100
    : null;

  const familyCounts = new Map(OPERATION_FAMILIES.map((family) => [family.id, 0]));
  familyCounts.set('other', 0);
  for (const row of recent) {
    const family = operationFamily(row?.operation_type);
    familyCounts.set(family, (familyCounts.get(family) ?? 0) + 1);
  }
  const recentOperationLayers = Array.from(familyCounts.entries())
    .map(([id, count]) => ({ id, count, percentage: recent.length ? (count / recent.length) * 100 : 0 }))
    .filter((layer) => layer.count > 0)
    .sort((a, b) => b.count - a.count);

  const senders = new Set();
  const receivers = new Set();
  const allNodes = new Set();
  for (const row of flow) {
    const sender = row?.from_account ?? row?.source_account;
    const receiver = row?.to_account;
    if (typeof sender === 'string' && sender.length) { senders.add(sender); allNodes.add(sender); }
    if (typeof receiver === 'string' && receiver.length) { receivers.add(receiver); allNodes.add(receiver); }
  }
  const nodeSample = {
    flowRecords: flow.length,
    uniqueSenders: senders.size,
    uniqueReceivers: receivers.size,
    uniqueNodes: allNodes.size,
    scope: 'recent_flow_sample_only',
  };

  const observedPayments = familyCounts.get('payments') ?? 0;
  const observedClaimable = familyCounts.get('claimable_balances') ?? 0;
  const observedContracts = familyCounts.get('smart_contracts') ?? 0;
  const recommendations = [
    {
      kind: 'agent',
      title: 'Pi Ledger Velocity Monitor Agent',
      priority: 'high',
      evidence: windows.length ? 'Uses the available 15m, 1h, and 24h aggregate windows to report operation pace, payment pace, and changes against the hourly rolling baseline.' : 'Design-only draft: rolling aggregate windows are deferred, so no current network pace or momentum is inferred.',
      problem: 'Operators need a repeatable way to distinguish a change in sampled network activity from normal variation without turning a single rolling window into an alarm.',
      expectedOutput: 'A timestamped digest of operation/payment pace, sampled family mix, data freshness, baseline coverage, and an exception list for human review.',
      requiredInputs: [windows.length ? '15m, 1h and 24h aggregate operation/payment windows' : '15m, 1h and 24h aggregate windows after a low-cost read path is restored', 'A generated-at timestamp and unavailable-source flags'],
      implementationSteps: [
        'Read the existing aggregate windows and preserve their window keys and generated-at timestamps.',
        'Compare the 15m rate with the 1h rolling rate and show the 24h rate as wider context.',
        'Flag only configurable threshold crossings; label a missing or zero baseline as unavailable rather than inventing a percentage.',
        'Attach feed coverage and sampled-operation counts to every report.',
        'Require a Pioneer to review, annotate and dismiss each draft alert; do not initiate a payment or transaction.',
      ],
      acceptanceChecks: [
        'Known synthetic windows reproduce exact per-minute rates and momentum values.',
        'Missing windows and zero baselines remain unavailable.',
        'Each alert contains its source window, timestamp and sample-size caveat.',
        'No wallet signing, transaction submission, or autonomous execution endpoint is called.',
      ],
      requiredAccess: ['Read-only Pi Mainnet aggregate API', 'No wallet or transaction-signing permission'],
      evidenceScope: 'Rolling 15m/1h/24h aggregates; not a complete historical ledger archive.',
      status: 'draft_only',
    },
    {
      kind: 'contract',
      title: 'Soroban Evidence Snapshot Registry — draft specification',
      priority: 'exploratory',
      evidence: 'Could anchor hashes of reviewed, source-attributed network reports after an oracle design, threat model, and independent contract audit are approved.',
      problem: 'A reviewed network report may need a tamper-evident reference without publishing Pioneer identifiers, account addresses or full transaction details.',
      expectedOutput: 'A contract design that stores an approved report hash, schema version, evidence time and issuer key reference, with a separate off-chain evidence bundle.',
      requiredInputs: ['Reviewed report hash and schema version', 'Approved publisher identity and key-custody design', 'Privacy and retention review'],
      implementationSteps: [
        'Define the minimal hash-only state model and reject raw account identifiers or transaction payloads.',
        'Specify issuer authorization, versioning, duplicate protection and correction/supersession semantics.',
        'Build local unit tests and reproducible Soroban builds against a test environment.',
        'Obtain independent contract, privacy and key-custody review before any testnet deployment.',
        'Keep Mainnet invocation and state-changing functions disabled until an explicit release approval.',
      ],
      acceptanceChecks: [
        'No Pioneer UID, wallet address, transaction envelope or personal data is stored on-chain.',
        'Unauthorized publishers and duplicate submissions are rejected by deterministic tests.',
        'Build artifacts and schema hashes are reproducible and reviewed.',
        'No contract is signed, deployed or invoked by the observatory.',
      ],
      requiredAccess: ['Read-only report input during design', 'Separate signer and deployment approval required later'],
      evidenceScope: 'Publicly indexed, sampled and reviewed report snapshots only; no full archive guarantee.',
      status: 'draft_only',
    },
  ];
  if (observedClaimable > 0) recommendations.push({
    kind: 'agent',
    title: 'Claimable Balance Lifecycle Monitor Agent',
    priority: 'medium',
    evidence: `${observedClaimable} claimable-balance operations appear in the recent operation sample.`,
    problem: 'Observed claimable-balance operations need lifecycle visibility without inferring account ownership or claimability from a bounded sample.',
    expectedOutput: 'A sampled create/claim activity digest with timestamp, operation counts and follow-up evidence requirements.',
    requiredInputs: ['Recent operation types for create_claimable_balance and claim_claimable_balance', 'Ledger/time metadata where present'],
    implementationSteps: [
      'Group only observed create/claim operations from the recent indexed sample.',
      'Preserve ledger sequence and timestamp provenance when the API supplies them.',
      'Report unmatched or missing lifecycle references as unknown rather than reconstructing absent history.',
      'Create a review task for an operator; do not claim or cancel balances.',
    ],
    acceptanceChecks: [
      'Create and claim counts equal the supplied fixture sample.',
      'No account identifiers or claim secrets appear in the generated report.',
      'Missing historical operations are reported as incomplete coverage.',
      'No claim or transaction submission method is invoked.',
    ],
    requiredAccess: ['Read-only recent operation sample', 'No claimable-balance signer permission'],
    evidenceScope: 'Only claimable-balance operations in the recent sample.',
    status: 'draft_only',
  });
  if (observedContracts > 0) recommendations.push({
    kind: 'agent',
    title: 'Soroban Activity Auditor Agent',
    priority: 'medium',
    evidence: `${observedContracts} smart-contract operations appear in the recent operation sample.`,
    problem: 'The operator needs a structured way to triage sampled contract invocations and identify where additional event/transaction evidence is missing.',
    expectedOutput: 'A read-only contract-activity summary with sampled invocation counts, event evidence availability and a manual review queue.',
    requiredInputs: ['Recent invoke_host_function operation records', 'Available transaction result/event metadata and source timestamps'],
    implementationSteps: [
      'Count only observed invoke_host_function operations in the supplied sample.',
      'Join events only where the current indexed API provides a verified transaction reference.',
      'Separate operation presence from successful contract outcome and from business interpretation.',
      'Create a draft review checklist for missing source events and test coverage.',
    ],
    acceptanceChecks: [
      'Sampled invocation counts match the input fixture.',
      'Missing event/transaction details remain explicitly unavailable.',
      'The agent makes no state-changing contract invocation.',
      'All generated findings retain the time and sample-scope caveat.',
    ],
    requiredAccess: ['Read-only sampled operations and event metadata', 'No contract invocation or signer permission'],
    evidenceScope: 'Recent sampled Soroban operation records, not a complete contract history.',
    status: 'draft_only',
  });

  const coverage = {
    recentOperationRecords: recent.length,
    flowRecords: flow.length,
    completeHistoricalArchive: false,
    note: windows.length ? 'Velocity uses the available rolling aggregate windows. Operation families use only the recent operation sample; node counts use only the recent flow sample. These are not full-network node totals or a complete historical archive.' : 'Rolling velocity and momentum are unavailable while aggregate windows are deferred; no network-wide pace is inferred. Operation families use only the recent operation sample and node counts use only the recent flow sample.',
  };

  return {
    velocity,
    shortWindowMomentumPct: momentumPct,
    recentOperationLayers,
    nodeSample,
    recommendations,
    coverage,
    report: {
      network: 'Pi Mainnet',
      source: 'public Horizon API and the application read-only indexer',
      generatedAtUtc,
      velocity,
      shortWindowMomentumPct: momentumPct,
      recentOperationLayers,
      nodeSample,
      recommendations,
      coverage,
    },
  };
}
