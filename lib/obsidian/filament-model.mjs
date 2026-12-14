export const MAX_NEURAL_FILAMENTS = 72;

export function sourceFilamentCount(recordCount, status) {
  if (status !== 'live' && status !== 'cached') return 0;
  if (typeof recordCount !== 'number' || !Number.isFinite(recordCount) || recordCount <= 0) return 0;
  return Math.min(6, Math.max(2, Math.ceil(Math.log2(recordCount + 1))));
}

export function scenarioFilamentCount(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(8, Math.max(1, Math.round(Math.min(100, value) / 12.5)));
}

export function normalizedRisk(value) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : 0;
}
