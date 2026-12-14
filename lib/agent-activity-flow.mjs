function cleanText(value, maxLength = 180) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLength)
    : '';
}

/**
 * Convert persisted workbench run records into a bounded, display-safe activity
 * timeline. This deliberately does not synthesize activity or imply live execution.
 */
export function normalizeAgentActivityRuns(runs, agents, limit = 8) {
  const safeLimit = Number.isInteger(limit) ? Math.max(1, Math.min(12, limit)) : 8;
  const agentNames = new Map();

  if (Array.isArray(agents)) {
    for (const agent of agents.slice(0, 100)) {
      const id = cleanText(agent?.id, 100);
      const name = cleanText(agent?.name, 100);
      if (id && name) agentNames.set(id, name);
    }
  }

  if (!Array.isArray(runs)) return [];

  const normalized = [];
  for (const run of runs.slice(0, 100)) {
    if (!run || typeof run !== 'object') continue;

    const id = cleanText(run.id, 100);
    const agentId = cleanText(run.agent_id, 100);
    const createdAt = cleanText(run.created_at, 80);
    const timestamp = Date.parse(createdAt);
    if (!id || !agentId || !Number.isFinite(timestamp)) continue;

    const result = run.result && typeof run.result === 'object' && !Array.isArray(run.result)
      ? run.result
      : {};
    const riskScore = typeof result.riskScore === 'number'
      && Number.isFinite(result.riskScore)
      && result.riskScore >= 0
      && result.riskScore <= 100
      ? result.riskScore
      : null;

    normalized.push({
      id,
      agentName: agentNames.get(agentId) || 'Agent',
      runStatus: cleanText(run.run_status, 40) || 'unknown',
      executionMode: cleanText(run.execution_mode, 40) || 'simulation',
      createdAt,
      timestamp,
      findingsCount: Array.isArray(result.findings) ? Math.min(result.findings.length, 1000) : 0,
      riskScore,
      summary: cleanText(result.summary, 180),
    });
  }

  normalized.sort((a, b) => b.timestamp - a.timestamp);
  return normalized.slice(0, safeLimit);
}
