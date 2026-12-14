export type WorldBoundaryLayer = {
  id: string;
  type: 'line';
  source: 'openmaptiles';
  'source-layer': 'boundary';
  filter: unknown[];
  minzoom?: number;
  paint: Record<string, unknown>;
};

export const WORLD_BOUNDARY_LAYERS: WorldBoundaryLayer[];
export function hasOpenMapTilesVectorSource(style: {
  sources?: Record<string, { type?: string }>;
} | null | undefined): boolean;
export function getWorldBoundaryLayerIds(): string[];
