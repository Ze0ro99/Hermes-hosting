export type ObservatoryActivityBucket = {
  index: number;
  startUtc: string;
  endUtc: string;
  workspaceEvents: number;
  externalSignals: number;
};

export type ObservatorySourceMixEntry = { key: string; label: string; count: number };
export type ObservatoryCategoryMixEntry = { key: string; label: string; count: number };

export type ObservatoryDataQualitySummary = {
  signalCount: number;
  timestampedSignalCount: number;
  timestampCoveragePct: number | null;
  coordinateValidSignalCount: number;
  coordinateCompletenessPct: number | null;
  recognizedSourceCount: number;
  signalsWithin24h: number;
};

export function buildObservatoryActivityBuckets(options?: {
  events?: Array<{ timestamp?: string | null }>;
  signals?: Array<{ observedAtIso?: string | null; publishedAtIso?: string | null }>;
  now?: number | string;
  windowHours?: number;
  bucketCount?: number;
}): ObservatoryActivityBucket[];

export function buildObservatorySourceMix(signals?: Array<{ source?: string }>): ObservatorySourceMixEntry[];
export function buildObservatoryCategoryMix(signals?: Array<{ category?: string }>): ObservatoryCategoryMixEntry[];
export function buildObservatoryDataQualitySummary(options?: {
  signals?: Array<{
    source?: string;
    lat?: number;
    lng?: number;
    observedAtIso?: string | null;
    publishedAtIso?: string | null;
  }>;
  now?: number | string;
}): ObservatoryDataQualitySummary;
