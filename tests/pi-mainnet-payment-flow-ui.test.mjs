import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('Mainnet activity API requests only a bounded sample of successful native Pi payments for the graph', async () => {
  const route = await read('../app/api/pi/mainnet-activity/route.ts');
  assert.ok(route.includes("flow: 'pi_chain_recent_activity?select="));
  assert.ok(route.includes('operation_type=eq.payment'));
  assert.ok(route.includes('asset_type=eq.native'));
  assert.ok(route.includes('transaction_successful=eq.true'));
  assert.ok(route.includes('limit=150'));
  assert.ok(route.includes('signsOrSubmitsTransactions: false'));
});

test('observatory renders the real account-to-account payment-flow graph', async () => {
  const page = await read('../app/portals/pi-mainnet-observatory/page.tsx');
  const component = await read('../components/observatory/PiTransactionFlowGraph.tsx');
  assert.ok(page.includes('PiTransactionFlowGraph'));
  assert.ok(page.includes('operations={data?.flow ?? []}'));
  assert.ok(component.includes('buildPiNativePaymentNetwork'));
  assert.ok(component.includes('nodesDraggable'));
  assert.ok(component.includes('panOnDrag'));
  assert.ok(component.includes('zoomOnPinch'));
  assert.ok(component.includes('onEdgeClick'));
  assert.ok(component.includes('<animateMotion'));
  assert.ok(component.includes('api.mainnet.minepi.com/transactions/'));
  assert.ok(!component.includes('Math.random'));
  assert.ok(!component.includes('randomUUID'));
});

test('agent selector filters to Mainnet-enabled, credential-free prototype templates', async () => {
  const cloud = await read('../components/CloudAgentView.tsx');
  assert.ok(cloud.includes('mainnet_enabled: boolean'));
  assert.ok(cloud.includes('item.mainnet_enabled === true'));
  assert.ok(cloud.includes("['prototype', 'demo'].includes(item.capability_level)"));
  assert.ok(cloud.includes('item.requires_external_credentials === false'));
  assert.ok(cloud.includes('user-triggered read-only analyses'));
});
