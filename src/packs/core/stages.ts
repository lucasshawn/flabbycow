import type { StageDefinition } from '../types';

const DEFAULT_FIELD_ID = 'classic_pasture';

interface CoreStageConfig {
  id: number;
  name: string;
  count: number;
  baseSpeed: number;
  jukeRate: number;
  durationSec: number;
}

const CORE_STAGE_CONFIGS: CoreStageConfig[] = [
  { id: 1, name: 'Sunny Meadow', count: 12, baseSpeed: 95, jukeRate: 0.45, durationSec: 20 },
  { id: 2, name: 'Clover Patch', count: 16, baseSpeed: 115, jukeRate: 0.6, durationSec: 20 },
  { id: 3, name: 'Haystack Hollow', count: 20, baseSpeed: 135, jukeRate: 0.8, durationSec: 22 },
  { id: 4, name: 'Muddy Creek', count: 24, baseSpeed: 155, jukeRate: 1.0, durationSec: 22 },
  { id: 5, name: 'Windmill Ridge', count: 28, baseSpeed: 175, jukeRate: 1.2, durationSec: 22 },
  { id: 6, name: 'Stampede Alley', count: 32, baseSpeed: 195, jukeRate: 1.4, durationSec: 24 },
  { id: 7, name: 'Thunder Pasture', count: 36, baseSpeed: 215, jukeRate: 1.6, durationSec: 24 },
  { id: 8, name: 'Wild Mustang', count: 42, baseSpeed: 235, jukeRate: 1.85, durationSec: 24 },
  { id: 9, name: 'Chaos Corral', count: 48, baseSpeed: 255, jukeRate: 2.1, durationSec: 25 },
  { id: 10, name: 'The Great Roundup', count: 55, baseSpeed: 280, jukeRate: 2.5, durationSec: 25 },
];

/** The 10 base campaign stages included in the core Flabby Cow pack. */
export const coreStages: StageDefinition[] = CORE_STAGE_CONFIGS.map((cfg) => ({
  id: cfg.id,
  name: cfg.name,
  fieldId: DEFAULT_FIELD_ID,
  durationSec: cfg.durationSec,
  spawns: [{ cowTypeId: 'standard', count: cfg.count }],
  baseSpeed: cfg.baseSpeed,
  jukeRate: cfg.jukeRate,
}));
