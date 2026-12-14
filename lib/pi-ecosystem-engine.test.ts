import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeThreatAndGenerateBundle,
  computeFeeEconomicsStrategies,
  DEFAULT_PLAN_PRICE_PI,
} from './pi-ecosystem-engine';

test('fee strategy catalogue makes no unsupported fixed-fee or savings claims', () => {
  const strategies = computeFeeEconomicsStrategies();
  assert.equal(DEFAULT_PLAN_PRICE_PI, 0);
  assert.ok(strategies.length >= 5);
  assert.ok(strategies.every((strategy) => strategy.effectiveGasRatioPct === null));
  assert.ok(strategies.some((strategy) => strategy.id === 'direct-onchain' && strategy.readinessStatusAr.includes('Mainnet') && strategy.readinessStatusAr.includes('Testnet')));
  assert.ok(strategies.some((strategy) => strategy.id === 'x402-batch' && strategy.readinessStatusAr.toLowerCase().includes('disabled')));
});

function generatedArtifacts(bundle: ReturnType<typeof analyzeThreatAndGenerateBundle>) {
  return [
    bundle.mcpAgentCode,
    bundle.agentsMarkdown,
    bundle.soloHostManifest,
    bundle.sorobanContractCode,
    bundle.subscriptionSpecJson,
  ].join('\n');
}

test('scenario generator exports read-only MCP/Soroban scaffolds with qualitative risk only', () => {
  const bundle = analyzeThreatAndGenerateBundle({
    title: 'PHP2Shell Critical Gateway Exploit',
    threatCategory: 'web_exploit',
    severity: 9,
    probabilityPct: 75,
    dependencyFactor: 8,
  });

  assert.equal(bundle.riskLevel, 'critical');
  assert.equal(typeof bundle.riskScorePct, 'number');
  assert.ok(bundle.precautionarySteps.length >= 3);
  assert.ok(bundle.mcpAgentCode.includes('READ-ONLY AGENT STARTER TEMPLATE'));
  assert.ok(bundle.mcpAgentCode.includes('paymentSubmission: false'));
  assert.ok(!bundle.mcpAgentCode.includes('createX402McpServer'));
  assert.ok(bundle.sorobanContractCode.includes('authorize_pirc2'));
  assert.ok(bundle.sorobanContractCode.includes('circuit_halted: false'));
  assert.ok(bundle.soloHostManifest.includes('solohost.pi.agent-design/v1'));
  assert.ok(bundle.subscriptionSpecJson.includes('Pi Native Subscription Contract v1 (Testnet-only reference; unavailable on Mainnet)'));
  assert.ok(bundle.subscriptionSpecJson.includes('"submitModeEnabled": false'));
  assert.ok(bundle.subscriptionSpecJson.includes('"entitlementGrantEnabled": false'));
  assert.ok(bundle.agentsMarkdown.includes('Hermes handoff'));
  assert.ok(bundle.agentsMarkdown.includes('not a deployed or executing agent'));
  assert.ok(bundle.soloHostManifest.includes('not_installable_without_verified_public_image'));
  assert.ok(bundle.subscriptionSpecJson.includes('"x402Integration": "not_implemented"'));
  assert.ok(!generatedArtifacts(bundle).match(/\bUSD\b|\bUSDT\b|PI\/USD|dollar|exchange rate|scenarioBudgetEquivalentPi|assumedPiUsdPrice/i));
});

test('payment processing risk assessment works without price, oracle, or cost assumptions', () => {
  const bundle = analyzeThreatAndGenerateBundle({
    title: 'Payment Provider Outage',
    threatCategory: 'payment_liquidity',
    severity: 7,
    probabilityPct: 60,
    dependencyFactor: 6,
  });

  assert.equal(bundle.riskLevel, 'high');
  assert.ok(bundle.precautionarySteps.some((step) => /transaction|entitlement|payment/i.test(step)));
  assert.ok(!generatedArtifacts(bundle).match(/\bUSD\b|\bUSDT\b|PI\/USD|dollar|exchange rate|scenarioBudgetEquivalentPi|assumedPiUsdPrice/i));
});
