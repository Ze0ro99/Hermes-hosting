import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const component = readFileSync(new URL('../components/observatory/Neural4DEngine.tsx', import.meta.url), 'utf8');
const commandCenter = readFileSync(new URL('../components/observatory/CommandCenterCanvas.tsx', import.meta.url), 'utf8');

test('Neural 4D renderer uses a real depth coordinate and perspective transform', () => {
  assert.match(component, /attribute vec3 aPosition/);
  assert.match(component, /aPosition\.z/);
  assert.match(component, /uniform float uTilt/);
  assert.match(component, /cameraDistance = 4\.2 - z/);
  assert.match(component, /gl_Position = vec4\(x \* perspective, y \* perspective, depth, 1\.0\)/);
  assert.match(component, /gl\.enable\(gl\.DEPTH_TEST\)/);
});

test('four-stage phase filter is applied in shader and mapped in point buffer', () => {
  assert.match(component, /attribute float aStage/);
  assert.match(component, /uPhaseFilter < 0\.0 \|\| abs\(aStage - uPhaseFilter\)/);
  assert.match(component, /NEURAL4D_PHASES\.indexOf\(phase\)/);
  assert.match(component, /pointData\.push\(-0\.88 \+ t \* 1\.76, strand, pointZ,/);
});

test('solution action invokes integration callback or downloads a local draft instead of being a no-op', () => {
  assert.match(component, /if \(onGenerateSolution\)/);
  assert.match(component, /onGenerateSolution\(draft\)/);
  assert.match(component, /foresight-4d-agent-soroban-draft\.json/);
  assert.match(component, /onClick=\{generateSolution\}/);
  assert.match(component, /saveNeural4DDraft\(window\.localStorage, draft\)/);
  assert.match(component, /\/portals\/agent-contract-studio\?source=neural4d/);
  assert.match(component, /fetch\('\/api\/hermes\/status'/);
});

test('WebGL engine remains browser-local and uses no Three.js or external rendering endpoint', () => {
  assert.match(component, /getContext\('webgl'/);
  assert.doesNotMatch(component, /from ['"]three['"]/);
  assert.doesNotMatch(component, /https?:\/\//);
});

test('3D view supports pointer rotation without rebuilding the WebGL loop per pointer event', () => {
  assert.match(component, /rotationRef\.current\.yaw = nx \* 0\.85/);
  assert.match(component, /rotationRef\.current\.pitch = -ny \* 0\.48/);
  assert.match(component, /gl\.uniform1f\(gl\.getUniformLocation\(program, 'uRotation'\), rotationRef\.current\.yaw\)/);
  assert.match(component, /gl\.uniform1f\(gl\.getUniformLocation\(program, 'uTilt'\), rotationRef\.current\.pitch\)/);
  assert.match(component, /onPointerLeave=\{\(\) => \{ rotationRef\.current = \{ yaw: 0, pitch: 0 \}; \}\}/);
  assert.match(component, /touch-pan-y/);
  assert.match(component, /\}, \[model, phase\]\)/);
});

test('4D renderer draws connected filament segments and moving pulses', () => {
  assert.match(component, /LINE_FRAGMENT_SHADER/);
  assert.match(component, /gl\.drawArrays\(gl\.LINES/);
  assert.match(component, /gl\.drawArrays\(gl\.POINTS/);
  assert.match(component, /bezierPoint/);
});

test('Pi heartbeat polling is single-flight, time-bounded and rejects failed HTTP responses', () => {
  assert.ok(component.includes('createSingleFlightTask, derivePiLedgerPulse'));
  assert.ok(component.includes('createSingleFlightTask(async () =>'));
  assert.ok(component.includes('signal: AbortSignal.timeout(7000)'));
  assert.ok(component.includes("if (!response.ok) throw new Error('Pi Mainnet heartbeat request failed')"));
});

test('renderer uses the existing same-origin Pi index endpoint and labels measured versus proxy pulse', () => {
  assert.match(component, /fetch\('\/api\/pi\/mainnet-heartbeat'/);
  assert.match(component, /derivePiLedgerPulse/);
  assert.match(component, /pi-mainnet-measured/);
  assert.match(component, /Φπ pulse proxy/);
  assert.match(component, /piIndexerSyncedAt/);
});

test('Canvas 2D fallback is present when WebGL cannot initialize', () => {
  assert.match(component, /fallbackCanvasRef/);
  assert.match(component, /getContext\('2d'\)/);
  assert.match(component, /setRenderMode\('canvas2d'\)/);
  assert.match(component, /renderMode === 'unavailable'/);
});

test('separate line and particle buffers rebind WebGL attributes before each draw', () => {
  assert.match(component, /bindAttributes\(lineShaders\.program, lineBuffer\)/);
  assert.match(component, /bindAttributes\(pointShaders\.program, pointBuffer\)/);
  assert.match(component, /uploadGeometry\(lineBuffer, lineData\)/);
});


test('Command Center mounts the live 4D renderer in its production page composition', () => {
  assert.match(commandCenter, /import Neural4DEngine from '\.\/Neural4DEngine'/);
  assert.match(commandCenter, /<Neural4DEngine telemetry=\{telemetry\} \/>/);
});
