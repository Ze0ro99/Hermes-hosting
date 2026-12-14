import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculateRentalAllocation } from '../lib/pi-micro-economy.mjs';
import {
  formatStroopsAsPi,
  isMarketplaceUuid,
  normalizeMarketplaceCapabilityManifest,
  parsePiToStroops,
  parseStroops,
  parsePfos,
  formatPfos,
  parseCreatorShareBps,
  isPfoMarketplaceSettlementEnabled,
} from '../supabase/functions/agent-workbench/marketplace.mjs';

const manifest={
  execution_mode:'read_only',
  capabilities:['read_cisa_kev','report_generation'],
  input_types:['topic','region'],
  output_types:['plain_report','recommendations'],
  data_sources:['CISA_KEV'],
};

test('accepts only the bounded read-only capability manifest',()=>{
  assert.deepEqual(normalizeMarketplaceCapabilityManifest(manifest),manifest);
  assert.equal(normalizeMarketplaceCapabilityManifest({...manifest,execution_mode:'write'}),null);
  assert.equal(normalizeMarketplaceCapabilityManifest({...manifest,script:'fetch secrets'}),null);
  assert.equal(normalizeMarketplaceCapabilityManifest({...manifest,capabilities:['execute_shell']}),null);
  assert.equal(normalizeMarketplaceCapabilityManifest({...manifest,data_sources:['http://127.0.0.1']}),null);
  assert.equal(normalizeMarketplaceCapabilityManifest({...manifest,output_types:[]}),null);
});

test('parses Pi decimal prices to exact integer stroops without floating point',()=>{
  assert.equal(parsePiToStroops('0'),'0');
  assert.equal(parsePiToStroops('0.0000001'),'1');
  assert.equal(parsePiToStroops('0.1'),'1000000');
  assert.equal(parsePiToStroops('314.159'),'3141590000');
  assert.equal(parsePiToStroops('1.0000000'),'10000000');
  assert.equal(parsePiToStroops('0.00000001'),null);
  assert.equal(parsePiToStroops('-1'),null);
  assert.equal(parsePiToStroops('1e-7'),null);
  assert.equal(parsePiToStroops('01.0'),null);
  assert.equal(parsePiToStroops('922337203685.4775808'),null);
});

test('validates integer stroops and formats Pi values losslessly',()=>{
  assert.equal(parseStroops('1'),'1');
  assert.equal(parseStroops('9223372036854775807'),'9223372036854775807');
  assert.equal(parseStroops('9223372036854775808'),null);
  assert.equal(parseStroops('1.0'),null);
  assert.equal(formatStroopsAsPi('0'),'0');
  assert.equal(formatStroopsAsPi('1'),'0.0000001');
  assert.equal(formatStroopsAsPi('10000000'),'1');
  assert.equal(formatStroopsAsPi('10010000'),'1.001');
  assert.equal(formatStroopsAsPi('invalid'),null);
});

test('validates UUIDs used for listing identities and idempotency keys',()=>{
  assert.equal(isMarketplaceUuid('11111111-1111-4111-8111-111111111111'),true);
  assert.equal(isMarketplaceUuid('not-a-uuid'),false);
  assert.equal(isMarketplaceUuid('00000000-0000-0000-0000-000000000000'),false);
});

test('allows only the two additional official-source identifiers for read-only agent listings',()=> {
  const who = { ...manifest, capabilities:['read_news','report_generation'], data_sources:['WHO_DON'] };
  const cneos = { ...manifest, capabilities:['read_news','report_generation'], data_sources:['NASA_CNEOS_FIREBALLS'] };
  assert.deepEqual(normalizeMarketplaceCapabilityManifest(who), who);
  assert.deepEqual(normalizeMarketplaceCapabilityManifest(cneos), cneos);
  assert.equal(normalizeMarketplaceCapabilityManifest({ ...manifest, data_sources:['PRIVATE_ENDPOINT'] }), null);
});


test('parses internal PFO listing prices as bounded positive integers',()=>{
  assert.equal(parsePfos('1'),'1');
  assert.equal(parsePfos('10000'),'10000');
  assert.equal(parsePfos('0'),null);
  assert.equal(parsePfos('1.0'),null);
  assert.equal(parsePfos('01'),null);
  assert.equal(parsePfos('9223372036854775808'),null);
  assert.equal(formatPfos('10000'),'10000');
  assert.equal(formatPfos('10001'),'10001');
  assert.equal(formatPfos('invalid'),null);
});

test('accepts creator share only as an integer percentage and converts it to basis points',()=>{
  assert.equal(parseCreatorShareBps(70),7000);
  assert.equal(parseCreatorShareBps(0),0);
  assert.equal(parseCreatorShareBps(100),10000);
  assert.equal(parseCreatorShareBps(70.5),null);
  assert.equal(parseCreatorShareBps(-1),null);
  assert.equal(parseCreatorShareBps(101),null);
  assert.equal(parseCreatorShareBps('70'),null);
});


test('PFO marketplace settlement is explicitly opt-in and fails closed by default', () => {
  assert.equal(isPfoMarketplaceSettlementEnabled(undefined), false);
  assert.equal(isPfoMarketplaceSettlementEnabled(null), false);
  assert.equal(isPfoMarketplaceSettlementEnabled(''), false);
  assert.equal(isPfoMarketplaceSettlementEnabled('false'), false);
  assert.equal(isPfoMarketplaceSettlementEnabled('TRUE'), false);
  assert.equal(isPfoMarketplaceSettlementEnabled('true '), false);
  assert.equal(isPfoMarketplaceSettlementEnabled(true), false);
  assert.equal(isPfoMarketplaceSettlementEnabled('true'), true);
});


test('PFO rental and sale Edge Function handlers check the default-off gate before settlement RPCs', () => {
  const source = readFileSync(new URL('../supabase/functions/agent-workbench/index.ts', import.meta.url), 'utf8');
  const rentalStart = source.indexOf('async function marketplaceRentPfos');
  const saleStart = source.indexOf('async function marketplaceBuyPfos');
  const pairingStart = source.indexOf('async function createHermesPairingCode');
  assert.ok(rentalStart >= 0 && saleStart > rentalStart && pairingStart > saleStart);

  const rentalHandler = source.slice(rentalStart, saleStart);
  const saleHandler = source.slice(saleStart, pairingStart);
  const gate = /if\s*\(!isPfoMarketplaceSettlementEnabled\(Deno\.env\.get\("PFO_MARKETPLACE_SETTLEMENT_ENABLED"\)\)\)/;

  assert.match(rentalHandler, gate);
  assert.ok(rentalHandler.indexOf('PFO_MARKETPLACE_SETTLEMENT_DISABLED') < rentalHandler.indexOf('admin.rpc("process_marketplace_rental"'));
  assert.match(saleHandler, gate);
  assert.ok(saleHandler.indexOf('PFO_MARKETPLACE_SETTLEMENT_DISABLED') < saleHandler.indexOf('admin.rpc("process_marketplace_sale"'));
});


test('rental allocation preview matches the database accounting split without floating point', () => {
  const allocation = calculateRentalAllocation('10000', 7000);
  assert.deepEqual(allocation, {
    pricePfos: '10000',
    creatorShareBps: 7000,
    creatorPfos: '7000',
    platformFeePfos: '3000',
    treasuryBucketEachPfos: '750',
    totalPfosCharged: '10000',
    pfoUnitsIssued: '0',
  });
  assert.equal(formatPfos(allocation.creatorPfos), '7000');
  assert.equal(formatPfos(allocation.platformFeePfos), '3000');
  assert.equal(formatPfos(allocation.treasuryBucketEachPfos), '750');
  assert.equal(
    BigInt(allocation.treasuryBucketEachPfos) * 4n,
    BigInt(allocation.platformFeePfos),
  );
});

test('rental allocation preview validates creator percentage bounds and integer PFO prices', () => {
  assert.equal(calculateRentalAllocation('0', 7000), null);
  assert.equal(calculateRentalAllocation('10.5', 7000), null);
  assert.equal(calculateRentalAllocation('10', -1), null);
  assert.equal(calculateRentalAllocation('10', 10001), null);
  assert.equal(calculateRentalAllocation('10', 0).creatorPfos, '0');
  assert.equal(calculateRentalAllocation('10', 10000).platformFeePfos, '0');
});

test('marketplace UI saves a preview-only rental intent separately from guarded PFO settlement', () => {
  const panel = readFileSync(new URL('../components/AgentMarketplacePanel.tsx', import.meta.url), 'utf8');
  const previewStart = panel.indexOf('async function saveRentalPreview');
  const rentStart = panel.indexOf('async function rentWithPfos');
  assert.ok(previewStart >= 0 && rentStart > previewStart);
  const previewHandler = panel.slice(previewStart, rentStart);
  assert.match(previewHandler, /marketplace_rent_preview/);
  assert.match(previewHandler, /entitlementGranted !== false/);
  assert.match(previewHandler, /paymentState !== 'not_started'/);
  assert.match(previewHandler, /setNotice\(t\('previewSavedStatus', locale\)\)/);
  assert.doesNotMatch(previewHandler, /marketplace_rent_pfos|marketplace_buy_pfos/);
  assert.match(panel, /calculateRentalAllocation/);
  assert.match(panel, /previewNoCharge/);
  assert.match(panel, /!marketplaceSettlementEnabled/);
  assert.match(panel, /marketplace_my_rental_previews/);

  const edge = readFileSync(new URL('../supabase/functions/agent-workbench/index.ts', import.meta.url), 'utf8');
  const previewListStart = edge.indexOf('async function marketplaceMyRentalPreviews');
  const rentalHandlerStart = edge.indexOf('async function marketplaceRentPfos');
  assert.ok(previewListStart >= 0 && rentalHandlerStart > previewListStart);
  const previewListHandler = edge.slice(previewListStart, rentalHandlerStart);
  assert.match(previewListHandler, /from\("agent_rental_intents"\)/);
  assert.match(previewListHandler, /\.eq\("status", "preview_only"\)/);
  assert.match(previewListHandler, /paymentState: row\.payment_state/);
  assert.match(previewListHandler, /entitlementGranted: row\.entitlement_granted/);
  assert.doesNotMatch(previewListHandler, /\.insert\(|\.update\(|\.delete\(/);
});
