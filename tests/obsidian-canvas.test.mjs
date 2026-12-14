import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import * as ts from 'typescript';

const mapperSource = await readFile(new URL('../lib/obsidian/canvas-mapper.ts', import.meta.url), 'utf8');
const transpiled = ts.transpileModule(mapperSource, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
});
const moduleSandbox = { exports: {}, module: { exports: {} } };
moduleSandbox.exports = moduleSandbox.module.exports;
runInNewContext(transpiled.outputText, moduleSandbox);
const mapper = moduleSandbox.module.exports;

function telemetry(overrides = {}) {
  const sources = {
    usgs: 8, nasaEonet: 4, nasaFirms: 0, gdacs: 0,
    gdelt: 0, cisaKev: 0, who: 0, cneos: 0,
  };
  const sourceStatus = Object.fromEntries(Object.keys(sources).map((key) => [key, 'unknown']));
  const metrics = {
    analysisRecords: 3,
    evidenceDocumented: 2,
    evidenceDisputed: 1,
    evidenceSymbolic: 0,
    disinfoPeak: 50,
    impactBps: 12,
    resilienceScore: 0,
    activeAgents: 0,
    draftContracts: 0,
    pfoBalanceReadOnly: 0,
  };
  return {
    sources: { ...sources, ...(overrides.sources || {}) },
    sourceStatus: { ...sourceStatus, ...(overrides.sourceStatus || {}) },
    piNetwork: {
      sdkConnected: false,
      premiumActive: false,
      hermesPaired: false,
      localModel: 'Client-side deterministic analysis',
    },
    metrics: { ...metrics, ...(overrides.metrics || {}) },
    metricAvailability: {
      activeAgents: 'unknown',
      draftContracts: 'unknown',
      pfoBalanceReadOnly: 'unknown',
    },
    scenarios: {
      chronicFragility: 0,
      digitalFragmentation: 0,
      structuralAdaptation: 0,
      cyberEscalation: 0,
    },
    recentSignalCount: 3,
    ...overrides,
  };
}

test('derived indicators stay within documented bounds', () => {
  const result = mapper.deriveObservatoryTelemetry(telemetry());
  assert.ok(result.metrics.phiPi >= 0 && result.metrics.phiPi <= Math.PI);
  assert.ok(result.metrics.entropyHpi >= 0 && result.metrics.entropyHpi <= 1);
  assert.ok(result.metrics.rNext >= 0 && result.metrics.rNext <= 1);
});

test('zero source counts produce finite neutral indicators', () => {
  const input = telemetry({
    sources: {
      usgs: 0, nasaEonet: 0, nasaFirms: 0, gdacs: 0,
      gdelt: 0, cisaKev: 0, who: 0, cneos: 0,
    },
    recentSignalCount: 0,
    metrics: { evidenceDocumented: 0, evidenceDisputed: 0, evidenceSymbolic: 0, disinfoPeak: 0 },
  });
  const result = mapper.deriveObservatoryTelemetry(input);
  for (const value of [result.metrics.phiPi, result.metrics.entropyHpi, result.metrics.rNext]) {
    assert.ok(Number.isFinite(value));
  }
});

test('Canvas export is valid JSON Canvas text-node and edge structure', () => {
  const derived = mapper.deriveObservatoryTelemetry(telemetry({
    mapFocus: { lat: 31.95, lng: 35.91, eventId: 'event-1', region: 'Amman' },
  }));
  const document = mapper.exportToObsidianJsonCanvas(derived);
  const parsed = JSON.parse(JSON.stringify(document));
  assert.ok(Array.isArray(parsed.nodes));
  assert.ok(Array.isArray(parsed.edges));

  const ids = new Set();
  for (const node of parsed.nodes) {
    assert.equal(node.type, 'text');
    for (const field of ['id', 'text', 'color']) assert.equal(typeof node[field], 'string');
    for (const field of ['x', 'y', 'width', 'height']) {
      assert.equal(typeof node[field], 'number');
      assert.ok(Number.isInteger(node[field]), field + ' must be an integer in JSON Canvas 1.0');
    }
    assert.ok(!ids.has(node.id), 'node IDs must be unique');
    ids.add(node.id);
  }
  for (const edge of parsed.edges) {
    assert.ok(!ids.has(edge.id), 'edge IDs must not collide with node or edge IDs');
    ids.add(edge.id);
    for (const field of ['id', 'fromNode', 'fromSide', 'toNode', 'toSide']) {
      assert.equal(typeof edge[field], 'string');
    }
    assert.ok(ids.has(edge.fromNode), 'edge source must exist');
    assert.ok(ids.has(edge.toNode), 'edge target must exist');
    assert.ok(['top', 'right', 'bottom', 'left'].includes(edge.fromSide));
    assert.ok(['top', 'right', 'bottom', 'left'].includes(edge.toSide));
  }
  assert.ok(ids.has('map-focus'));
  const hermesNode = parsed.nodes.find((item) => item.id === 'hermes-local');
  assert.match(hermesNode.text, /Active agents: Not available/);
  assert.match(hermesNode.text, /Draft contracts: Not available/);
  assert.match(hermesNode.text, /PFO balance \(read-only\): Not available/);
});

test('identical telemetry creates a deterministic canvas graph', () => {
  const input = mapper.deriveObservatoryTelemetry(telemetry());
  assert.deepEqual(
    JSON.parse(JSON.stringify(mapper.exportToObsidianJsonCanvas(input))),
    JSON.parse(JSON.stringify(mapper.exportToObsidianJsonCanvas(input))),
  );
});

const graphSource = await readFile(new URL('../components/observatory/DynamicNeuralGraph.tsx', import.meta.url), 'utf8');

test('dynamic neural graph uses an interactive React Flow canvas without fabricated data', () => {
  assert.ok(graphSource.includes("from '@xyflow/react'"));
  assert.ok(graphSource.includes('useNodesState'));
  assert.ok(graphSource.includes('nodesDraggable'));
  assert.ok(graphSource.includes('panOnDrag'));
  assert.ok(graphSource.includes('zoomOnScroll'));
  assert.ok(graphSource.includes('<MiniMap'));
  assert.ok(graphSource.includes('<Controls'));
  assert.ok(graphSource.includes('nodesConnectable={false}'));
  assert.ok(graphSource.includes('attributionPosition="bottom-right"'));
  assert.equal(graphSource.includes('<svg'), false);
});


test('expanded multi-publisher RSS providers contribute to Observatory news source coverage', () => {
  assert.deepEqual(Array.from(mapper.OBSERVATORY_NEWS_SOURCE_DOMAINS), ['gdeltproject.org', 'bbc.co.uk', 'bbc.com', 'aljazeera.com', 'dw.com', 'theguardian.com', 'npr.org', 'france24.com']);
  for (const alias of ['multi-publisher rss fallback', 'al jazeera', 'deutsche welle', 'the guardian', 'npr', 'france 24']) assert.ok(Array.from(mapper.OBSERVATORY_NEWS_SOURCE_REGISTRY_ALIASES).includes(alias), 'missing alias ' + alias);
  assert.equal(mapper.OBSERVATORY_SOURCE_LABELS.gdelt, 'GDELT / multi-publisher RSS');
});

test('an unverified Hermes pairing is not exported as a confirmed negative state', () => {
  const input = telemetry({ piNetwork: { sdkConnected: false, premiumActive: false, hermesPaired: null, localModel: 'unknown' } });
  const exported = mapper.exportToObsidianJsonCanvas(mapper.deriveObservatoryTelemetry(input));
  const hermesNode = exported.nodes.find((item) => item.id === 'hermes-local');
  assert.match(hermesNode.text, /Paired: Not verified in this snapshot/);
});
