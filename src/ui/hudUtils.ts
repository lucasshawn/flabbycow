import type { CorralBounds, Vec2 } from '../engine/types';
import { PINTS_PER_BOTTLE } from '../state/economy';

/** Logical corral width in pixels so a radius-22 cow renders at ~44 CSS px on a 390px phone. */
export const LOGICAL_CORRAL_WIDTH = 390;

const CORRAL_PADDING = 20;
const MIN_LOGICAL_HEIGHT = 160;

export interface CorralLayout {
  scale: number;
  logicalWidth: number;
  logicalHeight: number;
  bounds: CorralBounds;
}

/** Computes responsive logical corral dimensions and fence bounds normalized to 390px width. */
export function computeCorralLayout(cssWidth: number, cssHeight: number): CorralLayout {
  const safeWidth = Math.max(1, cssWidth);
  const safeHeight = Math.max(1, cssHeight);
  const scale = safeWidth / LOGICAL_CORRAL_WIDTH;
  const logicalHeight = Math.max(MIN_LOGICAL_HEIGHT, safeHeight / scale);

  return {
    scale,
    logicalWidth: LOGICAL_CORRAL_WIDTH,
    logicalHeight,
    bounds: {
      xMin: CORRAL_PADDING,
      xMax: LOGICAL_CORRAL_WIDTH - CORRAL_PADDING,
      yMin: CORRAL_PADDING,
      yMax: logicalHeight - CORRAL_PADDING,
    },
  };
}

/** Maps a pointer event client position inside the canvas rect into logical corral coordinates. */
export function clientPointToLogical(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  logicalWidth: number,
  logicalHeight: number
): Vec2 {
  const safeWidth = Math.max(1, rect.width);
  const safeHeight = Math.max(1, rect.height);
  return {
    x: ((clientX - rect.left) / safeWidth) * logicalWidth,
    y: ((clientY - rect.top) / safeHeight) * logicalHeight,
  };
}

/**
 * Returns fill percentages (0, 20, 40, 60, 80, 100) for a row of HUD Milk Bottles
 * based on total cows clicked in the current stage.
 */
export function getBottleFillPercentages(cowsClicked: number, totalBottles: number): number[] {
  const count = Math.max(0, Math.floor(totalBottles));
  const clicked = Math.max(0, Math.floor(cowsClicked));
  const fills: number[] = [];

  for (let i = 0; i < count; i++) {
    const pintsInBottle = Math.max(0, Math.min(PINTS_PER_BOTTLE, clicked - i * PINTS_PER_BOTTLE));
    fills.push((pintsInBottle / PINTS_PER_BOTTLE) * 100);
  }

  return fills;
}

/** Formats remaining seconds as `XXs` (ceiling rounded, two-digit zero-padded). */
export function formatTimerSeconds(timeRemaining: number): string {
  const secs = Math.max(0, Math.ceil(timeRemaining));
  return `${String(secs).padStart(2, '0')}s`;
}
