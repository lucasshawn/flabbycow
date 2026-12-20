import { describe, it, expect } from 'vitest';
import {
  LOGICAL_CORRAL_WIDTH,
  clientPointToLogical,
  computeCorralLayout,
  formatTimerSeconds,
  getBottleFillPercentages,
} from './hudUtils';

describe('hudUtils', () => {
  it('computes logical corral layout normalized to 390px width', () => {
    const layout = computeCorralLayout(390, 600);
    expect(layout.logicalWidth).toBe(LOGICAL_CORRAL_WIDTH);
    expect(layout.scale).toBe(1);
    expect(layout.logicalHeight).toBe(600);
    expect(layout.bounds).toEqual({
      xMin: 20,
      xMax: 370,
      yMin: 20,
      yMax: 580,
    });

    const tablet = computeCorralLayout(780, 1000);
    expect(tablet.scale).toBe(2);
    expect(tablet.logicalWidth).toBe(390);
    expect(tablet.logicalHeight).toBe(500);
    expect(tablet.bounds.yMax).toBe(480);
  });

  it('maps client pointer coordinates to logical corral coordinates', () => {
    const pt = clientPointToLogical(
      210,
      320,
      { left: 10, top: 20, width: 780, height: 1000 },
      390,
      500
    );
    expect(pt.x).toBeCloseTo(100, 6);
    expect(pt.y).toBeCloseTo(150, 6);
  });

  it('computes 12.5% incremental fill percentages for 8-pint HUD gallon jars', () => {
    expect(getBottleFillPercentages(0, 3)).toEqual([0, 0, 0]);
    expect(getBottleFillPercentages(1, 3)).toEqual([12.5, 0, 0]);
    expect(getBottleFillPercentages(8, 3)).toEqual([100, 0, 0]);
    expect(getBottleFillPercentages(10, 3)).toEqual([100, 25, 0]);
    expect(getBottleFillPercentages(24, 3)).toEqual([100, 100, 100]);
  });

  it('formats countdown timer as XXs using ceil', () => {
    expect(formatTimerSeconds(30)).toBe('30s');
    expect(formatTimerSeconds(9.2)).toBe('10s');
    expect(formatTimerSeconds(8.1)).toBe('09s');
    expect(formatTimerSeconds(0)).toBe('00s');
    expect(formatTimerSeconds(-1)).toBe('00s');
  });
});
