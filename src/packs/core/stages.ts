import type { StageDefinition } from '../types';

const STAGE_DURATION_SEC = 30;
const DEFAULT_FIELD_ID = 'classic_pasture';

interface CoreStageConfig {
  id: number;
  name: string;
  count: number;
  baseSpeed: number;
  jukeRate: number;
}

const CORE_STAGE_CONFIGS: CoreStageConfig[] = [
  { id: 1, name: 'Sunny Meadow', count: 10, baseSpeed: 55, jukeRate: 0.25 },
  { id: 2, name: 'Clover Patch', count: 15, baseSpeed: 65, jukeRate: 0.3 },
  { id: 3, name: 'Haystack Hollow', count: 20, baseSpeed: 75, jukeRate: 0.35 },
  { id: 4, name: 'Muddy Creek', count: 22, baseSpeed: 85, jukeRate: 0.5 },
  { id: 5, name: 'Windmill Ridge', count: 26, baseSpeed: 95, jukeRate: 0.55 },
  { id: 6, name: 'Stampede Alley', count: 30, baseSpeed: 105, jukeRate: 0.6 },
  { id: 7, name: 'Thunder Pasture', count: 32, baseSpeed: 115, jukeRate: 0.8 },
  { id: 8, name: 'Wild Mustang', count: 36, baseSpeed: 125, jukeRate: 0.85 },
  { id: 9, name: 'Chaos Corral', count: 40, baseSpeed: 135, jukeRate: 0.9 },
  { id: 10, name: 'The Great Roundup', count: 45, baseSpeed: 145, jukeRate: 1.1 },
];

/** The 10 base campaign stages included in the core Flabby Cow pack. */
export const coreStages: StageDefinition[] = CORE_STAGE_CONFIGS.map((cfg) => ({
  id: cfg.id,
  name: cfg.name,
  fieldId: DEFAULT_FIELD_ID,
  durationSec: STAGE_DURATION_SEC,
  spawns: [{ cowTypeId: 'standard', count: cfg.count }],
  baseSpeed: cfg.baseSpeed,
  jukeRate: cfg.jukeRate,
}));
