export interface Vec2 {
  x: number;
  y: number;
}

export interface CorralBounds {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface CowEntity {
  id: string;
  cowTypeId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  baseSpeed: number;
  facing: 1 | -1;
  jukeCooldown: number;
  scaredTimer?: number;
}

export interface CowSpawnSpec {
  cowTypeId: string;
  count: number;
  speed: number;
  radius: number;
}
