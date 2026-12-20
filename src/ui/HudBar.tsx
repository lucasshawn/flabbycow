import { ArrowLeft, Clock, Volume2, VolumeX } from 'lucide-react';
import { getBottleBreakdown, PINTS_PER_BOTTLE } from '../state/economy';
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
  const totalBottles = Math.max(1, Math.ceil(totalRequiredCows / PINTS_PER_BOTTLE));
  const fills = getBottleFillPercentages(cowsClicked, totalBottles);
  const { fullBottles, remainderPints } = getBottleBreakdown(cowsClicked);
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
          {fills.map((pct, index) => (
            <div
              key={index}
              className={`milk-bottle-gauge ${pct >= 100 ? 'full' : ''}`}
              title={`Bottle ${index + 1}: ${pct}%`}
            >
              <div className="milk-bottle-fill" style={{ height: `${pct}%` }} />
            </div>
          ))}
        </div>
        <span className="hud-milk-count">
          {fullBottles}B {remainderPints > 0 ? `+${remainderPints}/5` : ''}
        </span>
      </div>
    </header>
  );
}
