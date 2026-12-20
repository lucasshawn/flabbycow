import { ArrowLeft, Clock, Volume2, VolumeX } from 'lucide-react';
import { PINTS_PER_BOTTLE } from '../state/economy';
import { formatTimerSeconds, getBottleFillPercentages } from './hudUtils';

export interface HudBarProps {
  stageId: number;
  stageName: string;
  timeRemaining: number;
  cowsClicked: number;
  cowsRemaining: number;
  totalRequiredCows: number;
  muted: boolean;
  onToggleMute: () => void;
  onExitStage: () => void;
}

/** Top gameplay HUD showing countdown timer, remaining cows, and 20%-increment Milk Bottles. */
export function HudBar({
  stageId,
  stageName,
  timeRemaining,
  cowsClicked,
  cowsRemaining,
  totalRequiredCows,
  muted,
  onToggleMute,
  onExitStage,
}: HudBarProps) {
  const maxBottles = Math.max(1, Math.ceil(totalRequiredCows / PINTS_PER_BOTTLE));
  const visibleBottles = Math.min(maxBottles, Math.floor(cowsClicked / PINTS_PER_BOTTLE) + 1);
  const fills = getBottleFillPercentages(cowsClicked, visibleBottles);
  const bottlesDisplay = (cowsClicked / PINTS_PER_BOTTLE).toFixed(1).replace(/\.0$/, '');
  const isLowTime = timeRemaining <= 5;

  return (
    <header className="hud-bar">
      <div className="hud-top-row">
        <button
          type="button"
          className="btn btn-ghost icon-btn"
          onClick={onExitStage}
          aria-label="Back to Stage Select"
        >
          <ArrowLeft size={18} />
        </button>

        <span className="hud-stage-label">
          Stage {stageId}: {stageName}
        </span>

        <button
          type="button"
          className="btn btn-ghost icon-btn"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </div>

      <div className="hud-stats-row">
        <div
          className={`hud-pill ${isLowTime ? 'timer-warning' : ''}`}
          aria-label="Time remaining"
        >
          <Clock size={16} />
          <span>{formatTimerSeconds(timeRemaining)}</span>
        </div>

        <div className="hud-pill" aria-label="Remaining cows">
          <span>🐄 {cowsRemaining} left</span>
        </div>
      </div>

      <div className="hud-bottles-row" aria-label="Milk bottles filled">
        <div className="hud-bottles-list">
          {fills.map((pct, index) => {
            const clipId = `bottle-clip-${stageId}-${index}`;
            const clampedPct = Math.max(0, Math.min(100, pct));
            const fillHeight = (clampedPct / 100) * 26;
            const fillY = 33 - fillHeight;
            const isFull = pct >= 100;

            return (
              <svg
                key={index}
                viewBox="0 0 24 36"
                className={`milk-bottle-svg ${isFull ? 'full' : ''}`}
                role="img"
                aria-label={`Bottle ${index + 1}: ${pct}%`}
              >
                <title>{`Bottle ${index + 1}: ${pct}%`}</title>
                <defs>
                  <clipPath id={clipId}>
                    <path d="M9 6 L15 6 L15 10 C15 12.5 19 14.5 19 18.5 L19 30.5 C19 32.5 17.5 33.5 15.5 33.5 L8.5 33.5 C6.5 33.5 5 32.5 5 30.5 L5 18.5 C5 14.5 9 12.5 9 10 Z" />
                  </clipPath>
                </defs>

                {/* Dark glass interior */}
                <path
                  d="M9 6 L15 6 L15 10 C15 12.5 19 14.5 19 18.5 L19 30.5 C19 32.5 17.5 33.5 15.5 33.5 L8.5 33.5 C6.5 33.5 5 32.5 5 30.5 L5 18.5 C5 14.5 9 12.5 9 10 Z"
                  fill="rgba(20, 12, 5, 0.55)"
                />

                {/* Milk fill rising from bottom */}
                <g clipPath={`url(#${clipId})`}>
                  <rect
                    x="4"
                    y={fillY}
                    width="16"
                    height={fillHeight + 2}
                    fill="#fffdf7"
                    style={{ transition: 'y 0.15s ease-out, height 0.15s ease-out' }}
                  />
                  {clampedPct > 0 && clampedPct < 100 && (
                    <ellipse cx="12" cy={fillY} rx="7" ry="1.2" fill="#e2e8f0" />
                  )}
                </g>

                {/* Narrow-mouth glass outline & flared lip */}
                <path
                  d="M7.5 3.5 L16.5 3.5 L15.5 6 L15 6 L15 10 C15 12.5 19 14.5 19 18.5 L19 30.5 C19 32.5 17.5 33.5 15.5 33.5 L8.5 33.5 C6.5 33.5 5 32.5 5 30.5 L5 18.5 C5 14.5 9 12.5 9 10 L9 6 L8.5 6 Z"
                  fill="none"
                  stroke={isFull ? '#fbbf24' : '#f5e6c8'}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                {/* Flared rim */}
                <rect
                  x="7"
                  y="2"
                  width="10"
                  height="2.2"
                  rx="1.1"
                  fill={isFull ? '#fbbf24' : '#f5e6c8'}
                />
                {/* Subtle glass shine */}
                <path
                  d="M7.8 18.5 L7.8 29.5"
                  stroke="rgba(255, 255, 255, 0.45)"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>
            );
          })}
        </div>
        <span className="hud-milk-count">
          {bottlesDisplay} ×
          <img src="/sprites/milk-bottle.png" alt="milk" className="inline-bottle-icon" />
        </span>
      </div>
    </header>
  );
}
