import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('Pi Mainnet observatory renders the bounded native-payment flow graph', async () => {
  const component = await read('../components/observatory/PiTransactionFlowGraph.tsx');
  const helper = await read('../lib/pi-transaction-flow.mjs');
  const page = await read('../app/portals/pi-mainnet-observatory/page.tsx');

  assert.ok(component.includes("from '@xyflow/react'"));
  assert.ok(component.includes('nodesDraggable'));
  assert.ok(component.includes('zoomOnScroll'));
  assert.ok(component.includes('panOnDrag'));
  assert.ok(component.includes('zoomOnPinch'));
  assert.ok(component.includes('onEdgeClick'));
  assert.ok(component.includes('<animateMotion'));
  assert.ok(helper.includes("row.operation_type !== 'payment'"));
  assert.ok(helper.includes("row.asset_type !== 'native'"));
  assert.ok(helper.includes('row.transaction_successful !== true'));
  assert.ok(helper.includes('from_account'));
  assert.ok(helper.includes('to_account'));
  assert.ok(page.includes('PiTransactionFlowGraph'));
  assert.ok(page.includes('operations={data?.flow ?? []}'));
});

test('Pi agent workbench remains Pi-authenticated and server-gated to read-only simulation templates', async () => {
  const cloud = await read('../components/CloudAgentView.tsx');
  const workbench = await read('../supabase/functions/agent-workbench/workbench.mjs');

  assert.ok(cloud.includes('initializePiSdk'));
  assert.ok(cloud.includes('Sign in with Pi'));
  assert.ok(cloud.includes('mainnet_enabled: boolean'));
  assert.ok(cloud.includes('item.mainnet_enabled === true'));
  assert.ok(cloud.includes("['prototype', 'demo'].includes(item.capability_level)"));
  assert.ok(cloud.includes('item.requires_external_credentials === false'));
  assert.ok(workbench.includes('executionMode: "simulation"'));
  assert.ok(workbench.includes('isMainnetReadOnlyAgentTemplate'));
  assert.ok(workbench.includes('transactionsSubmitted: 0'));
  assert.ok(workbench.includes('externalActionsExecuted: 0'));
});
