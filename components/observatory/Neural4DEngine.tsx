'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Layers, Sparkles } from 'lucide-react';
import type { ObservatoryTelemetry } from '@/lib/obsidian/canvas-mapper';
import { createSingleFlightTask, derivePiLedgerPulse, normalizePiMainnetHeartbeat } from '@/lib/obsidian/pi-mainnet-heartbeat.mjs';
import { saveNeural4DDraft } from '@/lib/obsidian/neural4d-draft-storage.mjs';
import { createNeural4DCanvasExport, createNeural4DDraft, deriveNeural4DModel, NEURAL4D_PHASES } from '@/lib/obsidian/neural4d-model.mjs';

type PiHeartbeat = {
  status: 'unavailable' | 'stale' | 'live';
  ledgerSequence: number | null;
  lastLedgerClosedAt: string | null;
  indexerSyncedAt: string | null;
  sampledAtUtc: string | null;
  activityCount15m: number | null;
  pulseHz: number | null;
  pulseMode: string;
  ledgerIntervalMs?: number;
};

type HermesStatus = {
  status: 'live' | 'stale' | 'unpaired' | 'signed_out' | 'unavailable';
  paired: boolean;
  lastSeenAt: string | null;
  heartbeatAgeSeconds: number | null;
};

type Props = {
  telemetry: ObservatoryTelemetry;
  onGenerateSolution?: (draft: ReturnType<typeof createNeural4DDraft>) => void;
};

const VERTEX_SHADER = `
attribute vec3 aPosition;
attribute vec3 aColor;
attribute float aPhase;
attribute float aStage;
uniform float uTime;
uniform float uPulse;
uniform float uRisk;
uniform float uRotation;
uniform float uTilt;
uniform float uPhaseFilter;
varying vec3 vColor;
varying float vAlpha;
varying float vVisible;
void main() {
  float x = aPosition.x * cos(uRotation) - aPosition.z * sin(uRotation);
  float yawDepth = aPosition.x * sin(uRotation) + aPosition.z * cos(uRotation);
  float y = aPosition.y * cos(uTilt) - yawDepth * sin(uTilt);
  float z = aPosition.y * sin(uTilt) + yawDepth * cos(uTilt);
  float cameraDistance = 4.2 - z;
  float perspective = 2.35 / max(2.2, cameraDistance);
  float depth = clamp((cameraDistance - 2.2) * 0.5 - 1.0, -1.0, 1.0);
  gl_Position = vec4(x * perspective, y * perspective, depth, 1.0);
  float pulse = 0.5 + 0.5 * sin(uTime * (0.6 + uPulse) + aPhase * 6.28318);
  gl_PointSize = (2.0 + pulse * (3.0 + uRisk * 4.0)) * perspective;
  vColor = aColor;
  vAlpha = 0.25 + pulse * 0.65;
  vVisible = (uPhaseFilter < 0.0 || abs(aStage - uPhaseFilter) < 0.5) ? 1.0 : 0.0;
}
`;
const LINE_VERTEX_SHADER = VERTEX_SHADER.replace('abs(aStage - uPhaseFilter) < 0.5', 'abs(aStage - uPhaseFilter) < 0.76');
const LINE_FRAGMENT_SHADER = `
precision mediump float;
varying vec3 vColor;
varying float vAlpha;
varying float vVisible;
void main() {
  if (vVisible < 0.5) discard;
  gl_FragColor = vec4(vColor, vAlpha * 0.34);
}
`;
const FRAGMENT_SHADER = `
precision mediump float;
varying vec3 vColor;
varying float vAlpha;
varying float vVisible;
void main() {
  if (vVisible < 0.5) discard;
  vec2 p = gl_PointCoord - vec2(0.5);
  if (dot(p, p) > 0.25) discard;
  gl_FragColor = vec4(vColor, vAlpha);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Neural4DEngine({ telemetry, onGenerateSolution }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState('ALL');
  const [renderMode, setRenderMode] = useState<'webgl' | 'canvas2d' | 'unavailable'>('webgl');
  const [piHeartbeat, setPiHeartbeat] = useState<PiHeartbeat | null>(null);
  const previousHeartbeatRef = useRef<PiHeartbeat | null>(null);
  const rotationRef = useRef({ yaw: 0, pitch: 0 });
  const [hermesStatus, setHermesStatus] = useState<HermesStatus>({
    status: 'unavailable', paired: false, lastSeenAt: null, heartbeatAgeSeconds: null,
  });
  const engineTelemetry = useMemo<ObservatoryTelemetry>(() => ({
    ...telemetry,
    piNetwork: {
      ...telemetry.piNetwork,
      hermesPaired: hermesStatus.paired,
      localModel: hermesStatus.paired ? 'Hermes SoloHost (provider not inferred)' : telemetry.piNetwork.localModel,
      hermesLastSeenAt: hermesStatus.lastSeenAt,
    },
  }), [telemetry, hermesStatus]);
  const model = useMemo(() => deriveNeural4DModel(engineTelemetry, piHeartbeat), [engineTelemetry, piHeartbeat]);
  const draft = useMemo(() => createNeural4DDraft(engineTelemetry, piHeartbeat), [engineTelemetry, piHeartbeat]);


  useEffect(() => {
    let active = true;
    let pending = false;

    const refreshHermesStatus = async () => {
      if (!active || document.visibilityState === 'hidden' || pending) return;
      pending = true;
      try {
        const response = await fetch('/api/hermes/status', {
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(7000),
        });
        if (!active) return;
        if (response.status === 401) {
          setHermesStatus({ status: 'signed_out', paired: false, lastSeenAt: null, heartbeatAgeSeconds: null });
          return;
        }
        if (!response.ok) {
          setHermesStatus({ status: 'unavailable', paired: false, lastSeenAt: null, heartbeatAgeSeconds: null });
          return;
        }
        const payload = await response.json() as Record<string, unknown>;
        const status = ['live', 'stale', 'unpaired'].includes(String(payload.status))
          ? payload.status as HermesStatus['status']
          : 'unavailable';
        setHermesStatus({
          status,
          paired: status === 'live' && payload.paired === true,
          lastSeenAt: typeof payload.lastSeenAt === 'string' ? payload.lastSeenAt : null,
          heartbeatAgeSeconds: typeof payload.heartbeatAgeSeconds === 'number' && Number.isSafeInteger(payload.heartbeatAgeSeconds)
            ? payload.heartbeatAgeSeconds
            : null,
        });
      } catch {
        if (active) setHermesStatus({ status: 'unavailable', paired: false, lastSeenAt: null, heartbeatAgeSeconds: null });
      } finally {
        pending = false;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void refreshHermesStatus();
    };
    void refreshHermesStatus();
    const timer = window.setInterval(() => void refreshHermesStatus(), 60_000);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    let active = true;
    let timer = 0;

    const refreshPiHeartbeat = createSingleFlightTask(async () => {
      if (!active || document.visibilityState === 'hidden') return;
      try {
        const response = await fetch('/api/pi/mainnet-heartbeat', {
          cache: 'no-store',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(7000),
        });
        if (!response.ok) throw new Error('Pi Mainnet heartbeat request failed');
        const payload: unknown = await response.json();
        if (!active) return;
        const next = normalizePiMainnetHeartbeat(payload) as PiHeartbeat;
        const pulse = derivePiLedgerPulse(previousHeartbeatRef.current, next);
        previousHeartbeatRef.current = next;
        setPiHeartbeat(pulse ? { ...next, ...pulse } : next);
      } catch {
        if (!active) return;
        setPiHeartbeat((current) => current
          ? { ...current, status: 'stale', pulseHz: null, pulseMode: 'awaiting-verified-ledger-samples' }
          : null);
      }
    });

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void refreshPiHeartbeat();
    };

    void refreshPiHeartbeat();
    timer = window.setInterval(() => void refreshPiHeartbeat(), 60_000);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const fallbackCanvas = fallbackCanvasRef.current;
    if (!canvas || !fallbackCanvas) return;

    const startCanvasFallback = () => {
      const context = fallbackCanvas.getContext('2d');
      if (!context) {
        setRenderMode('unavailable');
        return () => undefined;
      }
      setRenderMode('canvas2d');
      let fallbackFrame = 0;
      let elapsed = 0;
      let lastFrame = 0;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
      const draw = (now: number) => {
        fallbackFrame = window.requestAnimationFrame(draw);
        if (document.hidden) return;
        if (lastFrame > 0 && now - lastFrame < (saveData ? 1000 : 1000 / 24)) return;
        const delta = lastFrame > 0 ? Math.min(0.1, (now - lastFrame) / 1000) : 0.016;
        lastFrame = now;
        if (!reducedMotion) elapsed += delta;

        const width = Math.max(1, fallbackCanvas.clientWidth);
        const height = Math.max(1, fallbackCanvas.clientHeight);
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        if (fallbackCanvas.width !== Math.round(width * dpr) || fallbackCanvas.height !== Math.round(height * dpr)) {
          fallbackCanvas.width = Math.round(width * dpr);
          fallbackCanvas.height = Math.round(height * dpr);
        }
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.clearRect(0, 0, width, height);
        const colors = ['#00e0ff', '#a66bff', '#f5a623', '#22c98b'];
        const count = model.threadCount;
        const selected = phase === 'ALL' ? -1 : NEURAL4D_PHASES.indexOf(phase);

        for (let i = 0; i < count; i += 1) {
          const offset = (Math.sin(i * 12.9898) * 0.5 + Math.cos(i * 4.1414) * 0.25) * (height * 0.28);
          for (let stage = 0; stage < 3; stage += 1) {
            if (selected >= 0 && selected !== stage && selected !== stage + 1) continue;
            const x0 = (stage / 3) * width;
            const x1 = ((stage + 1) / 3) * width;
            const y0 = height * 0.5 + offset + Math.sin(i + stage) * 9;
            const y1 = height * 0.5 + offset + Math.cos(i * 0.7 + stage) * 11;
            context.beginPath();
            context.moveTo(x0, y0);
            context.bezierCurveTo(x0 + (x1 - x0) * 0.32, y0 - offset * 0.22,
              x0 + (x1 - x0) * 0.68, y1 + offset * 0.18, x1, y1);
            context.strokeStyle = colors[stage];
            context.globalAlpha = 0.12;
            context.lineWidth = 0.7;
            context.stroke();
          }
          const progress = (elapsed * Math.max(0.05, model.pulseHz) + i / count) % 1;
          const pulseX = progress * width;
          const pulseY = height * 0.5 + offset + Math.sin(progress * Math.PI * 4 + i) * 8;
          context.beginPath();
          context.arc(pulseX, pulseY, 1.4, 0, Math.PI * 2);
          context.fillStyle = '#e4fbff';
          context.globalAlpha = 0.75;
          context.fill();
        }
        context.globalAlpha = 1;
      };
      fallbackFrame = window.requestAnimationFrame(draw);
      return () => window.cancelAnimationFrame(fallbackFrame);
    };

    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return startCanvasFallback();

    const createProgram = (fragmentSource: string, vertexSource = VERTEX_SHADER) => {
      const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
      const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
      if (!vertex || !fragment) {
        if (vertex) gl.deleteShader(vertex);
        if (fragment) gl.deleteShader(fragment);
        return null;
      }
      const program = gl.createProgram();
      if (!program) {
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
        return null;
      }
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
        return null;
      }
      return { program, vertex, fragment };
    };

    const pointShaders = createProgram(FRAGMENT_SHADER);
    const lineShaders = createProgram(LINE_FRAGMENT_SHADER, LINE_VERTEX_SHADER);
    if (!pointShaders || !lineShaders) {
      if (pointShaders) {
        gl.deleteProgram(pointShaders.program);
        gl.deleteShader(pointShaders.vertex);
        gl.deleteShader(pointShaders.fragment);
      }
      if (lineShaders) {
        gl.deleteProgram(lineShaders.program);
        gl.deleteShader(lineShaders.vertex);
        gl.deleteShader(lineShaders.fragment);
      }
      return startCanvasFallback();
    }

    const pointBuffer = gl.createBuffer();
    const lineBuffer = gl.createBuffer();
    if (!pointBuffer || !lineBuffer) {
      if (pointBuffer) gl.deleteBuffer(pointBuffer);
      if (lineBuffer) gl.deleteBuffer(lineBuffer);
      gl.deleteProgram(pointShaders.program);
      gl.deleteProgram(lineShaders.program);
      gl.deleteShader(pointShaders.vertex);
      gl.deleteShader(pointShaders.fragment);
      gl.deleteShader(lineShaders.vertex);
      gl.deleteShader(lineShaders.fragment);
      return startCanvasFallback();
    }

    const phaseColors = [[0.0, 0.88, 1.0], [0.65, 0.35, 0.95], [1.0, 0.62, 0.08], [0.12, 0.82, 0.52]];
    const count = model.threadCount;
    const pointData: number[] = [];
    const lineData: number[] = [];
    const bezierPoint = (p0: number[], p1: number[], p2: number[], p3: number[], t: number) => {
      const inverse = 1 - t;
      const a = inverse * inverse * inverse;
      const b = 3 * inverse * inverse * t;
      const c = 3 * inverse * t * t;
      const d = t * t * t;
      return [
        a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
        a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
        a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2],
      ];
    };

    for (let i = 0; i < count; i += 1) {
      const t = i / Math.max(1, count - 1);
      const strand = (Math.sin(i * 12.9898) * 0.5 + Math.cos(i * 4.1414) * 0.25) * (0.25 + model.risk * 0.38);
      const stage = i % 4;
      const pointColor = phaseColors[stage];
      const pointZ = (stage - 1.5) * 0.9 + Math.sin(i * 0.73) * 0.25;
      pointData.push(-0.88 + t * 1.76, strand, pointZ,
        pointColor[0], pointColor[1], pointColor[2], (i * 0.6180339887) % 1, stage);

      for (let segment = 0; segment < 3; segment += 1) {
        const x0 = -0.9 + (segment / 3) * 1.8;
        const x1 = -0.9 + ((segment + 1) / 3) * 1.8;
        const y0 = strand + Math.sin(i * 0.27 + segment) * 0.10;
        const y1 = strand + Math.cos(i * 0.31 + segment * 0.8) * 0.12;
        const z0 = (segment - 1.5) * 0.48 + Math.sin(i * 0.13) * 0.12;
        const z1 = (segment - 0.5) * 0.48 + Math.cos(i * 0.17) * 0.12;
        const p0 = [x0, y0, z0];
        const p1 = [x0 + 0.18, y0 + Math.sin(i + segment) * 0.2, z0 + 0.18];
        const p2 = [x1 - 0.18, y1 + Math.cos(i * 0.6 + segment) * 0.2, z1 - 0.18];
        const p3 = [x1, y1, z1];
        for (let piece = 0; piece < 4; piece += 1) {
          const start = bezierPoint(p0, p1, p2, p3, piece / 4);
          const end = bezierPoint(p0, p1, p2, p3, (piece + 1) / 4);
          const color = phaseColors[segment];
          const pulsePhase = (i * 0.6180339887 + piece * 0.07) % 1;
          lineData.push(start[0], start[1], start[2], color[0], color[1], color[2], pulsePhase, segment + 0.5);
          lineData.push(end[0], end[1], end[2], color[0], color[1], color[2], pulsePhase, segment + 0.5);
        }
      }
    }

    const stride = 8 * Float32Array.BYTES_PER_ELEMENT;
    const uploadGeometry = (buffer: WebGLBuffer, values: number[]) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
    };
    const bindAttributes = (program: WebGLProgram, buffer: WebGLBuffer) => {
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      const position = gl.getAttribLocation(program, 'aPosition');
      const color = gl.getAttribLocation(program, 'aColor');
      const phaseAttribute = gl.getAttribLocation(program, 'aPhase');
      const stageAttribute = gl.getAttribLocation(program, 'aStage');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(color);
      gl.vertexAttribPointer(color, 3, gl.FLOAT, false, stride, 3 * Float32Array.BYTES_PER_ELEMENT);
      gl.enableVertexAttribArray(phaseAttribute);
      gl.vertexAttribPointer(phaseAttribute, 1, gl.FLOAT, false, stride, 6 * Float32Array.BYTES_PER_ELEMENT);
      gl.enableVertexAttribArray(stageAttribute);
      gl.vertexAttribPointer(stageAttribute, 1, gl.FLOAT, false, stride, 7 * Float32Array.BYTES_PER_ELEMENT);
    };
    uploadGeometry(pointBuffer, pointData);
    uploadGeometry(lineBuffer, lineData);
    const uniforms = (program: WebGLProgram, now: number) => {
      gl.useProgram(program);
      gl.uniform1f(gl.getUniformLocation(program, 'uTime'), now);
      gl.uniform1f(gl.getUniformLocation(program, 'uPulse'), model.pulseHz);
      gl.uniform1f(gl.getUniformLocation(program, 'uRisk'), model.risk);
      gl.uniform1f(gl.getUniformLocation(program, 'uRotation'), rotationRef.current.yaw);
      gl.uniform1f(gl.getUniformLocation(program, 'uTilt'), rotationRef.current.pitch);
      gl.uniform1f(gl.getUniformLocation(program, 'uPhaseFilter'), phase === 'ALL' ? -1 : NEURAL4D_PHASES.indexOf(phase));
    };

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearDepth(1.0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.clearColor(0.015, 0.02, 0.04, 0.0);
    setRenderMode('webgl');

    let raf = 0;
    let elapsed = 0;
    let lastFrame = 0;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const animate = (now: number) => {
      raf = window.requestAnimationFrame(animate);
      if (document.hidden) return;
      if (lastFrame > 0 && now - lastFrame < (saveData ? 1000 : 1000 / 30)) return;
      const delta = lastFrame > 0 ? Math.min(0.1, (now - lastFrame) / 1000) : 0.016;
      lastFrame = now;
      if (!reducedMotion) elapsed += delta;

      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      bindAttributes(lineShaders.program, lineBuffer);
      uniforms(lineShaders.program, elapsed);
      gl.drawArrays(gl.LINES, 0, lineData.length / 8);
      bindAttributes(pointShaders.program, pointBuffer);
      uniforms(pointShaders.program, elapsed);
      gl.drawArrays(gl.POINTS, 0, count);
      if (reducedMotion) {
        window.cancelAnimationFrame(raf);
      }
    };
    raf = window.requestAnimationFrame(animate);
    return () => {
      window.cancelAnimationFrame(raf);
      gl.deleteBuffer(pointBuffer);
      gl.deleteBuffer(lineBuffer);
      gl.deleteProgram(pointShaders.program);
      gl.deleteProgram(lineShaders.program);
      gl.deleteShader(pointShaders.vertex);
      gl.deleteShader(pointShaders.fragment);
      gl.deleteShader(lineShaders.vertex);
      gl.deleteShader(lineShaders.fragment);
    };
  }, [model, phase]);

  const exportCanvas = () => downloadFile('foresight-4d-topology.canvas', JSON.stringify(createNeural4DCanvasExport(engineTelemetry, piHeartbeat), null, 2), 'application/json');
  const generateSolution = () => {
    if (onGenerateSolution) {
      onGenerateSolution(draft);
      return;
    }
    const saved = saveNeural4DDraft(window.localStorage, draft);
    if (saved) {
      window.location.assign('/portals/agent-contract-studio?source=neural4d');
      return;
    }
    downloadFile('foresight-4d-agent-soroban-draft.json', JSON.stringify(draft, null, 2), 'application/json');
  };
  const exportMarkdown = () => downloadFile('foresight-4d-topology.md', [
    '# Foresight Paths — 4D Neural Engine', '',
    '## Live telemetry snapshot',
    '- Source status: ' + model.dataStatus,
    '- Source timestamp: ' + (model.dataTimestamp || 'unavailable'),
    '- Rnext: ' + (model.risk * 100).toFixed(1) + '% (heuristic)',
    '- Φπ: ' + engineTelemetry.metrics.phiPi.toFixed(3),
    '- Documented / disputed / symbolic: ' + engineTelemetry.metrics.evidenceDocumented + ' / ' + engineTelemetry.metrics.evidenceDisputed + ' / ' + engineTelemetry.metrics.evidenceSymbolic,
    '- Pi SDK connected: ' + engineTelemetry.piNetwork.sdkConnected,
    '- Hermes paired: ' + model.hermesConnected,
    '- Hermes last heartbeat: ' + (hermesStatus.lastSeenAt || 'not available'),
    '- Pi Mainnet index status: ' + model.piHeartbeatStatus,
    '- Latest Pi ledger sequence: ' + (model.piLedgerSequence ?? 'unavailable'),
    '- Pi indexer sync: ' + (model.piIndexerSyncedAt || 'unavailable'),
    '- Pulse basis: ' + model.pulseMode,
    '',
    '## Review boundary',
    '- Visual threads are deterministic render cues, not individual records, causal proof, blockchain transaction pulses, or calibrated probabilities.',
    '- Agent and Soroban outputs are drafts only; no signing, deployment, payment, or automatic action is enabled.',
  ].join('\n'), 'text/markdown;charset=utf-8');

  return (
    <section className="mt-5 overflow-hidden rounded-2xl border border-cyan-300/15 bg-[#050811] p-4" aria-label="4D Neural Engine">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-200"><Layers className="h-4 w-4" /> 4D Neural Engine · Local WebGL</p><h2 className="mt-1 text-base font-bold text-white">Detection → Audit → Investigation → Solutions</h2></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportCanvas} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200"><Download className="mr-1 inline h-3 w-3" /> .canvas</button>
          <button type="button" onClick={exportMarkdown} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200"><Download className="mr-1 inline h-3 w-3" /> .md</button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">{['ALL', ...NEURAL4D_PHASES].map((item) => <button key={item} type="button" onClick={() => setPhase(item)} className={'rounded px-2 py-1 text-[10px] ' + (phase === item ? 'bg-cyan-300 text-slate-950' : 'bg-white/5 text-slate-400')}>{item}</button>)}</div>
      <div className="relative mt-3 h-[320px] w-full overflow-hidden rounded-lg bg-[radial-gradient(ellipse_at_center,#122033_0%,#04060b_75%)]">
        <canvas ref={fallbackCanvasRef} className={renderMode === 'canvas2d' ? 'absolute inset-0 h-full w-full' : 'hidden'} aria-hidden="true" />
        <canvas ref={canvasRef} onPointerMove={(event) => { const rect = event.currentTarget.getBoundingClientRect(); const nx = (event.clientX - rect.left) / Math.max(1, rect.width) * 2 - 1; const ny = (event.clientY - rect.top) / Math.max(1, rect.height) * 2 - 1; rotationRef.current.yaw = nx * 0.85; rotationRef.current.pitch = -ny * 0.48; }} onPointerLeave={() => { rotationRef.current = { yaw: 0, pitch: 0 }; }} className={renderMode === 'webgl' ? 'absolute inset-0 h-full w-full touch-pan-y' : 'hidden'} role="img" aria-label="Interactive WebGL 4D causal flow with depth and temporal pulses; visual threads are render cues" />
        {renderMode === 'unavailable' && <p className="absolute inset-0 grid place-items-center p-5 text-center text-xs text-slate-400">This device cannot initialize WebGL or Canvas 2D rendering. Telemetry and exports remain available.</p>}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs md:grid-cols-5">
        <div className="rounded bg-white/[0.04] p-2"><p className="text-slate-400">Verified-source records</p><p className="font-bold text-white">{model.sourceCount}</p></div>
        <div className="rounded bg-white/[0.04] p-2"><p className="text-slate-400">Rnext heuristic</p><p className="font-bold text-rose-200">{(model.risk * 100).toFixed(1)}%</p></div>
        <div className="rounded bg-white/[0.04] p-2"><p className="text-slate-400">{model.pulseMode === 'pi-mainnet-measured' ? 'Pi ledger pulse (measured)' : 'Φπ pulse proxy (not ledger Hz)'}</p><p className="font-bold text-cyan-200">{model.pulseHz.toFixed(2)} Hz</p></div>
        <div className="rounded bg-white/[0.04] p-2"><p className="text-slate-400">Pi Mainnet index heartbeat</p><p className="font-bold text-amber-200">{model.piHeartbeatStatus === 'live' ? 'Live' : model.piHeartbeatStatus === 'stale' ? 'Stale' : 'Unavailable'}</p></div>
        <div className="rounded bg-white/[0.04] p-2"><p className="text-slate-400">Hermes SoloHost</p><p className="font-bold text-emerald-200">{hermesStatus.status === 'live' ? 'Paired · Live' : hermesStatus.status === 'stale' ? 'Paired · Stale' : hermesStatus.status === 'unpaired' ? 'Not paired' : hermesStatus.status === 'signed_out' ? 'Pi sign-in required' : 'Not verified'}</p><p className="mt-1 text-[10px] text-slate-500">{model.densityMultiplier.toFixed(1)}× density · device paired</p></div>
      </div>
      <p className="mt-2 text-[10px] leading-5 text-slate-500">T uses elapsed browser time and, after two fresh indexed samples, the average Pi ledger-close interval from the same-origin read-only index. Latest ledger: {model.piLedgerSequence ?? '—'} · index sync: {model.piIndexerSyncedAt || '—'}. A Φπ proxy is clearly labelled until a measured ledger pulse is available. Hermes status requires the signed-in Pioneer session and a recent signed device heartbeat; the device&apos;s model provider may be local or remote and is not inferred from pairing. Visual strands do not represent individual transactions.</p>
      {model.solutionTrigger && <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-300/20 bg-amber-300/[0.04] p-3"><Sparkles className="h-4 w-4 text-amber-200" /><p className="flex-1 text-xs text-amber-100">Risk threshold or local Hermes pairing suggests draft-only agent and hash-only Soroban work.</p><button type="button" onClick={generateSolution} className="rounded bg-emerald-300 px-3 py-2 text-xs font-bold text-slate-950">Draft Agent & Contract</button></div>}
    </section>
  );
}
