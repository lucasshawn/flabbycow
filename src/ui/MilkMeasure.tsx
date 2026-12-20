import { getDairyVolumeBreakdown } from '../state/economy';

export interface MilkMeasureProps {
  pints: number;
  prefix?: string;
}

/**
 * Displays milk volume in real US dairy measurements (gallons, quarts, pints)
 * with zero decimals, using a large jar icon for gallons and a small bottle icon for quarts/pints.
 */
export function MilkMeasure({ pints, prefix = '' }: MilkMeasureProps) {
  const { gallons, quarts, pints: remPints } = getDairyVolumeBreakdown(pints);

  if (gallons === 0 && quarts === 0 && remPints === 0) {
    return (
      <span className="milk-measure">
        <span>{prefix}0</span>
        <img src="/sprites/milk-bottle.png" alt="pint" className="bottle-icon-sm" />
      </span>
    );
  }

  return (
    <span className="milk-measure">
      {prefix && <span>{prefix}</span>}
      {gallons > 0 && (
        <span className="milk-unit">
          <span>{gallons} gal</span>
          <img src="/sprites/milk-bottle.png" alt="gallon" className="bottle-icon-lg" />
        </span>
      )}
      {quarts > 0 && (
        <span className="milk-unit">
          <span>{quarts} qt</span>
        </span>
      )}
      {remPints > 0 && (
        <span className="milk-unit">
          <span>{remPints} pt</span>
          <img src="/sprites/milk-bottle.png" alt="pint" className="bottle-icon-sm" />
        </span>
      )}
    </span>
  );
}
