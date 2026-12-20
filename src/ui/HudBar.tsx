import { ArrowLeft, Clock, Volume2, VolumeX } from 'lucide-react';
import { getDairyVolumeBreakdown } from '../state/economy';
import { formatTimerSeconds } from './hudUtils';
import { GallonJugIcon, QuartBottleIcon } from './MilkMeasure';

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
  muted,
  onToggleMute,
  onExitStage,
}: HudBarProps) {
  const { gallons, quarts } = getDairyVolumeBreakdown(cowsClicked);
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

      <div className="hud-bottles-row" aria-label="Milk collected">
        <div className="hud-bottles-list">
          {Array.from({ length: gallons }, (_, i) => (
            <span key={`gal-${i}`} className="hud-jug-pop">
              <GallonJugIcon size={25} />
            </span>
          ))}
          {Array.from({ length: quarts }, (_, i) => (
            <span key={`qt-${i}`} className="hud-quart-pop">
              <QuartBottleIcon size={18} />
            </span>
          ))}
        </div>
      </div>
    </header>
  );
}
