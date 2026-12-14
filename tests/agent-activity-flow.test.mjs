import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAgentActivityRuns } from '../lib/agent-activity-flow.mjs';

test('normalizes saved agent runs into newest-first activity records', () => {
  const runs = [
    {
      id: 'run-old',
      agent_id: 'agent-1',
      run_status: 'completed',
      execution_mode: 'simulation',
      created_at: '2026-12-12T10:00:00.000Z',
      result: { summary: 'Older run', findings: [{ title: 'A' }], riskScore: 42 },
    },
    {
      id: 'run-new',
      agent_id: 'agent-1',
      run_status: 'partial',
      execution_mode: 'simulation',
      created_at: '2026-12-13T10:00:00.000Z',
      result: { summary: 'Newer run', findings: [{ title: 'A' }, { title: 'B' }], riskScore: 0 },
    },
  ];

  const actual = normalizeAgentActivityRuns(runs, [{ id: 'agent-1', name: 'Threat Watch' }]);
  assert.deepEqual(actual.map((item) => item.id), ['run-new', 'run-old']);
  assert.equal(actual[0].agentName, 'Threat Watch');
  assert.equal(actual[0].findingsCount, 2);
  assert.equal(actual[0].riskScore, 0);
  assert.equal(actual[1].summary, 'Older run');
});

test('drops malformed run records and caps the rendered history', () => {
  const runs = [
    { id: '', agent_id: 'agent', created_at: '2026-12-13T10:00:00Z' },
    { id: 'bad-time', agent_id: 'agent', created_at: 'not-a-date' },
    ...Array.from({ length: 10 }, (_, index) => ({
      id: 'run-' + index,
      agent_id: 'agent',
      run_status: 'completed',
      created_at: new Date(Date.UTC(2026, 11, 13, 10, index)).toISOString(),
    })),
  ];

  assert.equal(normalizeAgentActivityRuns(runs, [], 5).length, 5);
});

test('does not accept non-numeric or out-of-range risk scores as evidence', () => {
  const runs = [
    { id: 'string-score', agent_id: 'agent', created_at: '2026-12-13T10:00:00Z', result: { riskScore: '99' } },
    { id: 'out-of-range', agent_id: 'agent', created_at: '2026-12-13T09:00:00Z', result: { riskScore: 120 } },
  ];
  const actual = normalizeAgentActivityRuns(runs, []);
  assert.deepEqual(actual.map((item) => item.riskScore), [null, null]);
});
