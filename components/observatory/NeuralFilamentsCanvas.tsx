'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { ObservatoryTelemetry, ObservatorySourceKey } from '@/lib/obsidian/canvas-mapper';
import { MAX_NEURAL_FILAMENTS, normalizedRisk, scenarioFilamentCount, sourceFilamentCount } from '@/lib/obsidian/filament-model.mjs';

type PointerRef = { current: { x: number; y: number } | null };

type Filament = {
  id: string;
  color: string;
  alpha: number;
  width: number;
  speed: number;
  phase: number;
  progress: number;
  startX: number;
  startY: number;
  control1X: number;
  control1Y: number;
  control2X: number;
  control2Y: number;
  endX: number;
  endY: number;
};

type Props = {
  telemetry: ObservatoryTelemetry;
  activeFilterNode: string | null;
  pointerRef: PointerRef;
};

const SOURCE_ORDER: ObservatorySourceKey[] = [
  'usgs', 'nasaEonet', 'nasaFirms', 'gdacs',
  'gdelt', 'cisaKev', 'who', 'cneos',
];

const SOURCE_COLORS: Record<ObservatorySourceKey, string> = {
  usgs: '#38BDF8',
  nasaEonet: '#00E5FF',
  nasaFirms: '#F97316',
  gdacs: '#F59E0B',
  gdelt: '#A78BFA',
  cisaKev: '#FB7185',
  who: '#34D399',
  cneos: '#60A5FA',
};

const ROWS = [0.13, 0.37, 0.63, 0.87];

function seeded(index: number): number {
  const value = Math.sin((index + 1) * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function makeFilament(
  id: string,
  index: number,
  color: string,
  start: [number, number],
  end: [number, number],
  risk: number,
  phaseRate: number,
): Filament {
  const randomA = seeded(index * 4 + 1);
  const randomB = seeded(index * 4 + 2);
  const randomC = seeded(index * 4 + 3);
  const centerX = (start[0] + end[0]) / 2;
  const spread = (randomA - 0.5) * 0.24;

  return {
    id,
    color,
    alpha: 0.09 + randomB * 0.11,
    width: 0.45 + randomC * 0.9,
    speed: (0.00055 + randomA * 0.0009) * (0.8 + risk * 0.8),
    phase: randomB * Math.PI * 2,
    progress: randomC,
    startX: start[0],
    startY: start[1],
    control1X: start[0] + (centerX - start[0]) * 0.72,
    control1Y: start[1] + spread * phaseRate,
    control2X: end[0] - (end[0] - centerX) * 0.72,
    control2Y: end[1] - spread * phaseRate,
    endX: end[0],
    endY: end[1],
  };
}

function buildFilaments(telemetry: ObservatoryTelemetry): Filament[] {
  const filaments: Filament[] = [];
  const risk = normalizedRisk(telemetry.metrics.rNext);
  const phaseRate = 0.7 + Math.max(0, Math.min(Math.PI, telemetry.metrics.phiPi)) / Math.PI;
  let index = 0;

  SOURCE_ORDER.forEach((key, sourceIndex) => {
    const status = telemetry.sourceStatus[key];
    const count = telemetry.sources[key] || 0;

    // Density is logarithmically scaled for visual clarity, not one thread per record.
    const threadCount = sourceFilamentCount(count, status);
    if (threadCount === 0) return;
    const side = sourceIndex < 4 ? 'left' : 'right';
    const row = ROWS[sourceIndex % 4];
    for (let item = 0; item < threadCount; item += 1) {
      const jitter = (seeded(index + 11) - 0.5) * 0.17;
      const targetJitter = (seeded(index + 29) - 0.5) * 0.22;
      const from: [number, number] = [
        side === 'left' ? -0.015 : 1.015,
        Math.max(0.04, Math.min(0.96, row + jitter)),
      ];
      const to: [number, number] = [
        0.5,
        Math.max(0.24, Math.min(0.76, 0.5 + targetJitter)),
      ];
      filaments.push(makeFilament('source-' + key, index, SOURCE_COLORS[key], from, to, risk, phaseRate));
      index += 1;
    }
  });

  if (telemetry.piNetwork.sdkConnected) {
    for (let item = 0; item < 3; item += 1) {
      const jitter = (seeded(index + 43) - 0.5) * 0.18;
      filaments.push(makeFilament(
        'pi-network',
        index,
        '#F59E0B',
        [-0.015, Math.max(0.34, Math.min(0.66, 0.5 + jitter))],
        [0.5, Math.max(0.38, Math.min(0.62, 0.5 - jitter))],
        risk,
        phaseRate,
      ));
      index += 1;
    }
  }

  const scenarios = [
    { id: 'scenario-chronic', value: telemetry.scenarios.chronicFragility, color: risk >= 0.4 ? '#FB7185' : '#00E5FF', y: 0.2 },
    { id: 'scenario-digital', value: telemetry.scenarios.digitalFragmentation, color: '#38BDF8', y: 0.5 },
    { id: 'scenario-structural', value: telemetry.scenarios.structuralAdaptation, color: '#34D399', y: 0.8 },
  ];

  scenarios.forEach((scenario) => {
    if (typeof scenario.value !== 'number' || !Number.isFinite(scenario.value) || scenario.value <= 0) return;
    const threadCount = scenarioFilamentCount(scenario.value);
    if (threadCount === 0) return;
    for (let item = 0; item < threadCount; item += 1) {
      const jitter = (seeded(index + 71) - 0.5) * 0.2;
      filaments.push(makeFilament(
        scenario.id,
        index,
        scenario.color,
        [0.5, Math.max(0.3, Math.min(0.7, 0.5 + jitter))],
        [1.015, Math.max(0.06, Math.min(0.94, scenario.y + jitter * 0.4))],
        risk,
        phaseRate,
      ));
      index += 1;
    }
  });

  // Hard cap protects low-memory Pi Browser sessions from excessive canvas work.
  return filaments.slice(0, MAX_NEURAL_FILAMENTS);
}

function cubicBezierPoint(f: Filament, t: number, wave: number): [number, number] {
  const inverse = 1 - t;
  const p1y = f.control1Y + wave;
  const p2y = f.control2Y - wave;
  const x = inverse ** 3 * f.startX
    + 3 * inverse ** 2 * t * f.control1X
    + 3 * inverse * t ** 2 * f.control2X
    + t ** 3 * f.endX;
  const y = inverse ** 3 * f.startY
    + 3 * inverse ** 2 * t * p1y
    + 3 * inverse * t ** 2 * p2y
    + t ** 3 * f.endY;
  return [x, y];
}

export default function NeuralFilamentsCanvas({ telemetry, activeFilterNode, pointerRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const filaments = useMemo(() => buildFilaments(telemetry), [telemetry]);
  const activeFilter = activeFilterNode?.startsWith('source-')
    ? activeFilterNode
    : activeFilterNode === 'analysis-core' || activeFilterNode === 'pi-network'
      ? activeFilterNode
      : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d', { alpha: true, desynchronized: true });
    if (!context) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const animate = !reducedMotion && !saveData;
    const targetFrameMs = 1000 / 30;
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let frameId = 0;
    let lastFrame = 0;
    let intersecting = true;
    let disposed = false;

    const draw = (elapsed: number) => {
      if (disposed || width <= 0 || height <= 0) return;
      context.clearRect(0, 0, width, height);
      const pointer = pointerRef.current;
      const risk = normalizedRisk(telemetry.metrics.rNext);
      const pulseRate = 0.65 + Math.max(0, Math.min(Math.PI, telemetry.metrics.phiPi)) / Math.PI;

      filaments.forEach((filament) => {
        const selected = activeFilter === null
          || activeFilter === 'analysis-core'
          || filament.id === activeFilter
          || (activeFilter === 'pi-network' && filament.id === 'pi-network');
        const dim = selected ? 1 : 0.16;
        const wave = Math.sin(elapsed * 0.001 * pulseRate + filament.phase) * (height * 0.012);
        let control1Y = filament.control1Y;
        let control2Y = filament.control2Y;

        if (pointer) {
          const pointerDistance = Math.hypot(pointer.x - width * 0.5, pointer.y - height * 0.5);
          const attraction = Math.max(0, 1 - pointerDistance / Math.max(width, height)) * 0.1;
          control1Y += ((pointer.y / height) - control1Y) * attraction;
          control2Y += ((pointer.y / height) - control2Y) * attraction;
        }

        context.beginPath();
        context.moveTo(filament.startX * width, filament.startY * height);
        context.bezierCurveTo(
          filament.control1X * width,
          (control1Y + wave / height) * height,
          filament.control2X * width,
          (control2Y - wave / height) * height,
          filament.endX * width,
          filament.endY * height,
        );
        context.strokeStyle = filament.color;
        context.globalAlpha = filament.alpha * dim;
        context.lineWidth = filament.width;
        context.stroke();

        if (!animate) return;
        const progress = (filament.progress + elapsed * filament.speed) % 1;
        const [px, py] = cubicBezierPoint(filament, progress, wave / height);
        context.beginPath();
        context.arc(px * width, py * height, 1.1 + filament.width * 0.85, 0, Math.PI * 2);
        context.fillStyle = '#FFFFFF';
        context.globalAlpha = 0.78 * dim;
        context.shadowBlur = 7;
        context.shadowColor = filament.color;
        context.fill();
        context.shadowBlur = 0;
      });

      context.globalAlpha = 1;
    };

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      width = Math.max(0, bounds.width);
      height = Math.max(0, bounds.height);
      const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
      const requestedRatio = window.devicePixelRatio || 1;
      pixelRatio = Math.min(requestedRatio, deviceMemory && deviceMemory <= 4 ? 1.25 : 1.5);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      draw(0);
    };

    const stop = () => {
      if (frameId) window.cancelAnimationFrame(frameId);
      frameId = 0;
    };

    const loop = (timestamp: number) => {
      if (disposed || document.hidden || !intersecting || !animate) {
        frameId = 0;
        return;
      }
      if (timestamp - lastFrame >= targetFrameMs) {
        lastFrame = timestamp;
        draw(timestamp);
      }
      frameId = window.requestAnimationFrame(loop);
    };

    const updateLoop = () => {
      if (disposed || document.hidden || !intersecting || !animate) {
        stop();
        return;
      }
      if (!frameId) frameId = window.requestAnimationFrame(loop);
    };

    resize();
    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(resize)
      : null;
    resizeObserver?.observe(canvas);
    window.addEventListener('resize', resize);
    const visibilityListener = () => updateLoop();
    document.addEventListener('visibilitychange', visibilityListener);
    const intersectionObserver = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => {
          intersecting = entries.some((entry) => entry.isIntersecting);
          updateLoop();
          if (!intersecting) return;
          draw(performance.now());
        }, { rootMargin: '120px' })
      : null;
    intersectionObserver?.observe(canvas);
    updateLoop();

    return () => {
      disposed = true;
      stop();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', visibilityListener);
    };
  }, [activeFilter, filaments, pointerRef, telemetry.metrics.phiPi, telemetry.metrics.rNext]);

  return (
    <canvas
      ref={canvasRef}
      data-neural-filaments
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
