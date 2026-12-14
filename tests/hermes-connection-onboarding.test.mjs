import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const ui = await readFile(new URL('../components/CloudAgentView.tsx', import.meta.url), 'utf8');
const soloHost = await readFile(new URL('../solohost/hermes/README.md', import.meta.url), 'utf8');
const mcpGuide = await readFile(new URL('../docs/HERMES_MCP_INTEGRATION.md', import.meta.url), 'utf8');

test('Hermes workbench distinguishes public MCP from optional private device pairing', () => {
  assert.match(ui, /public MCP tools without pairing/);
  assert.match(ui, /single-use code \(valid for 30 minutes\)/);
  assert.match(ui, /Supabase publishable key only/);
  assert.match(ui, /status could not be checked/i);
  assert.match(ui, /Refresh the workbench before treating the device as unpaired/);
});

test('Hermes setup docs explain public MCP access independently from pairing', () => {
  assert.match(soloHost, /Public Foresight MCP does not require device pairing/);
  assert.match(soloHost, /signed liveness heartbeats/);
  assert.match(mcpGuide, /public Foresight MCP connector does not require a Pioneer login/);
  assert.match(mcpGuide, /not task attestation, compute, a subscription, or an automatic PFO reward/);
});
