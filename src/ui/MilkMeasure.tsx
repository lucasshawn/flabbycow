import { getDairyVolumeBreakdown } from '../state/economy';

export interface MilkMeasureProps {
  pints: number;
  prefix?: string;
}

/** Chunky wide-body Gallon Jug with a side loop handle. */
export function GallonJugIcon({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="gallon-jug-icon"
      aria-label="gallon"
    >
      {/* Side loop handle */}
      <path
        d="M16 9 C20 9, 20.5 14.5, 16.5 14.5"
        fill="none"
        stroke="#e5d3b3"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Cap & narrow neck */}
      <rect x="8.5" y="2" width="6" height="2.4" rx="1" fill="#d97706" />
      <rect x="9.5" y="4.2" width="4" height="2.5" fill="#f5e6c8" />
      {/* Wide jug body */}
      <path
        d="M9.5 6.5 L13.5 6.5 L17 10.5 L17 20 C17 21.2 16 22 14.8 22 L8.2 22 C7 22 6 21.2 6 20 L6 10.5 Z"
        fill="#fffdf7"
        stroke="#c28e50"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Shine */}
      <line x1="8.2" y1="11.5" x2="8.2" y2="19.5" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** Slim, smaller narrow-mouth Quart Bottle (no handle). */
export function QuartBottleIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 24"
      className="quart-bottle-icon"
      aria-label="quart"
    >
      <rect x="6.5" y="2" width="5" height="2" rx="0.8" fill="#f5e6c8" />
      <path
        d="M7 4 L11 4 L11 7.5 C11 9.2 13.5 10.5 13.5 13 L13.5 20.5 C13.5 21.5 12.7 22 11.7 22 L6.3 22 C5.3 22 4.5 21.5 4.5 20.5 L4.5 13 C4.5 10.5 7 9.2 7 7.5 Z"
        fill="#fffdf7"
        stroke="#c28e50"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Displays milk volume in Gallons and Quarts (4 quarts = 1 gallon)
 * using only numbers and distinct Gallon Jug / Quart Bottle icons (no letters).
 */
export function MilkMeasure({ pints, prefix = '' }: MilkMeasureProps) {
  const { gallons, quarts } = getDairyVolumeBreakdown(pints);

  if (gallons === 0 && quarts === 0) {
    return (
      <span className="milk-measure">
        <span>{prefix}0</span>
        <QuartBottleIcon />
      </span>
    );
  }

  return (
    <span className="milk-measure">
      {prefix && <span>{prefix}</span>}
      {gallons > 0 && (
        <span className="milk-unit">
          <span>{gallons}</span>
          <GallonJugIcon />
        </span>
      )}
      {quarts > 0 && (
        <span className="milk-unit">
          <span>{quarts}</span>
          <QuartBottleIcon />
        </span>
      )}
    </span>
  );
}
