import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const compose = await readFile(new URL('../solohost/hermes/docker-compose.yml', import.meta.url), 'utf8');
const options = await readFile(new URL('../solohost/hermes/config_options.yml', import.meta.url), 'utf8');
const skill = await readFile(new URL('../solohost/hermes/skills/foresight-agent-builder/SKILL.md', import.meta.url), 'utf8');
const readme = await readFile(new URL('../solohost/hermes/README.md', import.meta.url), 'utf8');

test('SoloHost uses the pinned official Hermes image and a loopback-only primary dashboard', () => {
  assert.match(compose, /image: nousresearch\/hermes-agent:v0\.23\.6/);
  assert.match(compose, /pi\.ui\.primary: "true"/);
  assert.match(compose, /127\.0\.0\.1:19119:9119/);
  assert.equal((compose.match(/^\s+- "127\.0\.0\.1:/gm) || []).length, 1);
  assert.match(compose, /hermes_workspace:\/workspace/);
  assert.doesNotMatch(compose, /^version:/m);
  assert.doesNotMatch(compose, /^    privileged:/m);
});

test('SoloHost configures only the allowlisted read-only Foresight MCP tools', () => {
  assert.match(compose, /FORESIGHT_MCP_URL/);
  assert.match(compose, /foresight_paths/);
  assert.match(compose, /get_4d_observatory_snapshot.*get_global_news.*get_active_hazards.*get_risk_assessments.*get_source_status.*get_scenario_forecasts.*get_read_only_agent_templates.*get_agent_catalog_drafts.*get_pi_mainnet_fee_quote/s);
  assert.match(options, /https:\/\/foresight-paths-mainnet\.vercel\.app\/api\/mcp/);
  assert.match(options, /name: FORESIGHT_MCP_URL[\s\S]*type: hidden/);
  assert.match(readme, /one-way, read-only MCP connection/);
  assert.match(compose, /get_4d_observatory_snapshot/);
  assert.match(compose, /foresight-runtime/);
  assert.match(compose, /heartbeat\.mjs/);
  assert.match(compose, /generateKeyPairSync\("ed25519"/);
  assert.match(compose, /device-private\.pem/);
  assert.match(options, /FORESIGHT_HERMES_PAIRING_CODE/);
  assert.match(options, /FORESIGHT_SUPABASE_PUBLISHABLE_KEY[\s\S]*service_role key/);
});

test('SoloHost retains local DMR, Gemini, and custom provider options without sharing Vercel secrets', () => {
  assert.match(options, /value: dmr/);
  assert.match(options, /value: gemini/);
  assert.match(options, /value: custom/);
  assert.match(options, /name: GEMINI_API_KEY[\s\S]*type: password[\s\S]*preserve_if_blank: true/);
  assert.match(options, /name: HERMES_CUSTOM_API_KEY[\s\S]*type: password[\s\S]*preserve_if_blank: true/);
  assert.match(options, /name: HERMES_DASHBOARD_BASIC_AUTH_PASSWORD[\s\S]*type: password[\s\S]*preserve_if_blank: true/);
  assert.doesNotMatch(compose, /PINETWORK_API_KEY|PI_APP_SESSION_SECRET|SUPABASE_SECRET_KEY|PI_MAINNET_WALLET_SEED/);
});

test('Hermes refreshes the Foresight agent-builder skill from a pinned revision and keeps outputs local-only', () => {
  assert.ok(compose.includes('https://raw.githubusercontent.com/Ze0ro99/Foresight-Paths-M/'));
  assert.ok(compose.includes('skill_revision = "f1bccbbf84a868664e8ffbf18c36f1e09b43ea9f3f2babd233b0f6bcc45cdd18"'));
  assert.ok(compose.includes('"/solohost/hermes/skills/"'));
  assert.ok(compose.includes('"/SKILL.md"'));
  assert.match(skill, /get_scenario_forecasts/);
  assert.match(skill, /get_pi_mainnet_fee_quote/);
  assert.match(skill, /local_only/);
  assert.match(skill, /draft_not_deployed/);
  assert.match(skill, /Do not create signing keys/);
  assert.match(skill, /Use English by default/);
});
