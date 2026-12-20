import type { CorralBounds, CowEntity, CowSpawnSpec, Vec2 } from './types';

const MAX_REJECTION_ATTEMPTS = 200;
const SEPARATION_PASSES = 3;

function clamp(value: number, min: number, max: number): number {
  if (min > max) {
    return (min + max) / 2;
  }
  return Math.max(min, Math.min(max, value));
}

function hasOverlap(x: number, y: number, radius: number, existing: CowEntity[]): boolean {
  for (const other of existing) {
    const minDist = radius + other.radius;
    const dx = x - other.x;
    const dy = y - other.y;
    if (dx * dx + dy * dy < minDist * minDist) {
      return true;
    }
  }
  return false;
}

function findGridFallbackPosition(
  radius: number,
  bounds: CorralBounds,
  existing: CowEntity[],
  rng: () => number
): Vec2 {
  const width = bounds.xMax - bounds.xMin;
  const height = bounds.yMax - bounds.yMin;
  const cellDiameter = Math.max(radius * 2, 1);
  const cols = Math.max(1, Math.floor(width / cellDiameter));
  const rows = Math.max(1, Math.floor(height / cellDiameter));
  const stepX = width / cols;
  const stepY = height / rows;
  const minX = bounds.xMin + radius;
  const maxX = bounds.xMax - radius;
  const minY = bounds.yMin + radius;
  const maxY = bounds.yMax - radius;
  const jitterX = Math.max(0, stepX / 2 - radius);
  const jitterY = Math.max(0, stepY / 2 - radius);

  const indices: number[] = [];
  for (let i = 0; i < cols * rows; i++) {
    indices.push(i);
  }
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  for (const idx of indices) {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = clamp(bounds.xMin + (col + 0.5) * stepX, minX, maxX);
    const cy = clamp(bounds.yMin + (row + 0.5) * stepY, minY, maxY);

    const jx = clamp(cx + (rng() * 2 - 1) * jitterX, minX, maxX);
    const jy = clamp(cy + (rng() * 2 - 1) * jitterY, minY, maxY);
    if (!hasOverlap(jx, jy, radius, existing)) {
      return { x: jx, y: jy };
    }
    if (!hasOverlap(cx, cy, radius, existing)) {
      return { x: cx, y: cy };
    }
  }

  // Fine-grid scan in case random earlier placements straddled coarse cell centers
  const fineStep = Math.max(4, radius / 2);
  for (let y = minY; y <= maxY; y += fineStep) {
    for (let x = minX; x <= maxX; x += fineStep) {
      if (!hasOverlap(x, y, radius, existing)) {
        return { x, y };
      }
    }
  }

  return { x: clamp((minX + maxX) / 2, minX, maxX), y: clamp((minY + maxY) / 2, minY, maxY) };
}

/** Clamps a cow inside `bounds` (respecting `cow.radius`) and reflects outward velocity. */
export function clampCowToBounds(cow: CowEntity, bounds: CorralBounds): void {
  const minX = bounds.xMin + cow.radius;
  const maxX = bounds.xMax - cow.radius;
  const minY = bounds.yMin + cow.radius;
  const maxY = bounds.yMax - cow.radius;

  if (cow.x < minX) {
    cow.x = minX;
    if (cow.vx < 0) cow.vx = -cow.vx;
  } else if (cow.x > maxX) {
    cow.x = maxX;
    if (cow.vx > 0) cow.vx = -cow.vx;
  }

  if (cow.y < minY) {
    cow.y = minY;
    if (cow.vy < 0) cow.vy = -cow.vy;
  } else if (cow.y > maxY) {
    cow.y = maxY;
    if (cow.vy > 0) cow.vy = -cow.vy;
  }
}

function updateFacing(cow: CowEntity): void {
  if (cow.vx < -0.5) {
    cow.facing = -1;
  } else if (cow.vx > 0.5) {
    cow.facing = 1;
  }
}

function separatePair(a: CowEntity, b: CowEntity, bounds: CorralBounds): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = a.radius + b.radius;
  const distSq = dx * dx + dy * dy;

  if (distSq >= minDist * minDist) {
    return;
  }

  let nx: number;
  let ny: number;
  let dist: number;
  if (distSq < 1e-8) {
    nx = 1;
    ny = 0;
    dist = 0;
  } else {
    dist = Math.sqrt(distSq);
    nx = dx / dist;
    ny = dy / dist;
  }

  const overlap = minDist - dist;
  const half = overlap * 0.5;

  const prevAx = a.x;
  const prevAy = a.y;
  a.x = clamp(a.x - nx * half, bounds.xMin + a.radius, bounds.xMax - a.radius);
  a.y = clamp(a.y - ny * half, bounds.yMin + a.radius, bounds.yMax - a.radius);
  const movedAx = a.x - prevAx;
  const movedAy = a.y - prevAy;

  const prevBx = b.x;
  const prevBy = b.y;
  b.x = clamp(b.x + nx * overlap + movedAx, bounds.xMin + b.radius, bounds.xMax - b.radius);
  b.y = clamp(b.y + ny * overlap + movedAy, bounds.yMin + b.radius, bounds.yMax - b.radius);
  const movedBx = b.x - prevBx;
  const movedBy = b.y - prevBy;

  // If b hit a fence boundary, push any leftover separation back onto a
  const actualSepDeltaX = movedBx - movedAx;
  const actualSepDeltaY = movedBy - movedAy;
  const remainingX = nx * overlap - actualSepDeltaX;
  const remainingY = ny * overlap - actualSepDeltaY;
  if (Math.abs(remainingX) > 1e-4 || Math.abs(remainingY) > 1e-4) {
    a.x = clamp(a.x - remainingX, bounds.xMin + a.radius, bounds.xMax - a.radius);
    a.y = clamp(a.y - remainingY, bounds.yMin + a.radius, bounds.yMax - a.radius);
  }

  // Elastic velocity reflection along collision normal (equal mass)
  const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rvn < 0) {
    a.vx += rvn * nx;
    a.vy += rvn * ny;
    b.vx -= rvn * nx;
    b.vy -= rvn * ny;
    updateFacing(a);
    updateFacing(b);
  }
}

/**
 * Spawns cows inside corral bounds with guaranteed non-overlapping positions
 * using rejection sampling followed by a jittered grid fallback.
 */
export function spawnNonOverlappingCows(
  specs: CowSpawnSpec[],
  bounds: CorralBounds,
  rng: () => number = Math.random
): CowEntity[] {
  const cows: CowEntity[] = [];
  let nextId = 0;

  for (const spec of specs) {
    const minX = bounds.xMin + spec.radius;
    const maxX = bounds.xMax - spec.radius;
    const minY = bounds.yMin + spec.radius;
    const maxY = bounds.yMax - spec.radius;

    for (let i = 0; i < spec.count; i++) {
      let pos: Vec2 | null = null;

      for (let attempt = 0; attempt < MAX_REJECTION_ATTEMPTS; attempt++) {
        const x = minX <= maxX ? minX + rng() * (maxX - minX) : (minX + maxX) / 2;
        const y = minY <= maxY ? minY + rng() * (maxY - minY) : (minY + maxY) / 2;
        if (!hasOverlap(x, y, spec.radius, cows)) {
          pos = { x, y };
          break;
        }
      }

      if (!pos) {
        pos = findGridFallbackPosition(spec.radius, bounds, cows, rng);
      }

      const angle = rng() * Math.PI * 2;
      const vx = Math.cos(angle) * spec.speed;
      const vy = Math.sin(angle) * spec.speed;

      cows.push({
        id: `cow-${nextId++}`,
        cowTypeId: spec.cowTypeId,
        x: pos.x,
        y: pos.y,
        vx,
        vy,
        radius: spec.radius,
        baseSpeed: spec.speed,
        facing: vx < 0 ? -1 : 1,
        jukeCooldown: 0.5 + rng(),
      });
    }
  }

  return cows;
}

/**
 * Advances all cows by dt, applies jukes, bounces off fence bounds,
 * and resolves pairwise circle-circle collisions without overlaps.
 */
export function stepCows(
  cows: CowEntity[],
  bounds: CorralBounds,
  dt: number,
  jukeRate: number,
  speedMultiplier: number,
  rng: () => number = Math.random
): void {
  if (dt <= 0 || cows.length === 0) {
    return;
  }

  for (const cow of cows) {
    if ((cow.scaredTimer ?? 0) > 0) {
      cow.scaredTimer = Math.max(0, (cow.scaredTimer ?? 0) - dt);
    }
    const scaredBoost = (cow.scaredTimer ?? 0) > 0 ? 1.75 : 1;

    cow.jukeCooldown -= dt;
    if (jukeRate > 0 && cow.jukeCooldown <= 0 && (cow.scaredTimer ?? 0) <= 0) {
      const currentAngle = Math.atan2(cow.vy, cow.vx);
      const turn = (rng() * 2 - 1) * Math.PI * 0.75;
      const newAngle = currentAngle + turn;
      cow.vx = Math.cos(newAngle) * cow.baseSpeed;
      cow.vy = Math.sin(newAngle) * cow.baseSpeed;
      cow.jukeCooldown = (0.5 + rng()) / Math.max(jukeRate, 0.1);
    }

    cow.x += cow.vx * dt * speedMultiplier * scaredBoost;
    cow.y += cow.vy * dt * speedMultiplier * scaredBoost;
    clampCowToBounds(cow, bounds);
    updateFacing(cow);
  }

  for (let pass = 0; pass < SEPARATION_PASSES; pass++) {
    for (let i = 0; i < cows.length; i++) {
      for (let j = i + 1; j < cows.length; j++) {
        separatePair(cows[i], cows[j], bounds);
      }
    }
    for (const cow of cows) {
      clampCowToBounds(cow, bounds);
    }
  }
}

/**
 * Finds the top-most cow (iterating backwards) within `cow.radius * tapRadiusBonus`
 * of `tapPoint`, or returns null if none match.
 */
export function findTappedCow(
  cows: CowEntity[],
  tapPoint: Vec2,
  tapRadiusBonus: number
): CowEntity | null {
  for (let i = cows.length - 1; i >= 0; i--) {
    const cow = cows[i];
    const dx = tapPoint.x - cow.x;
    const dy = tapPoint.y - cow.y;
    if (Math.hypot(dx, dy) <= cow.radius * tapRadiusBonus) {
      return cow;
    }
  }
  return null;
}

/**
 * Finds all cows touched by the lasso at `tapPoint` (within `cow.radius * tapRadiusBonus`).
 */
export function findLassoedCows(
  cows: CowEntity[],
  tapPoint: Vec2,
  tapRadiusBonus: number
): CowEntity[] {
  const hit: CowEntity[] = [];
  for (const cow of cows) {
    const dx = tapPoint.x - cow.x;
    const dy = tapPoint.y - cow.y;
    if (Math.hypot(dx, dy) <= cow.radius * tapRadiusBonus) {
      hit.push(cow);
    }
  }
  return hit;
}

/**
 * Scares cows near a missed tap (`<= scareRadius`), turning them away from `tapPoint`
 * and giving them a temporary `scaredTimer` speed boost.
 */
export function scareNearbyCows(
  cows: CowEntity[],
  tapPoint: Vec2,
  scareRadius = 85
): CowEntity[] {
  const scared: CowEntity[] = [];
  for (const cow of cows) {
    const dx = cow.x - tapPoint.x;
    const dy = cow.y - tapPoint.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= scareRadius) {
      const nx = dist > 0.001 ? dx / dist : 1;
      const ny = dist > 0.001 ? dy / dist : 0;
      cow.vx = nx * cow.baseSpeed;
      cow.vy = ny * cow.baseSpeed;
      cow.scaredTimer = 1.1;
      updateFacing(cow);
      scared.push(cow);
    }
  }
  return scared;
}
