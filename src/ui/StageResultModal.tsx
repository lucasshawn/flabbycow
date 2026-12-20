import { ArrowRight, Award, Hourglass, Map as MapIcon, RotateCcw } from 'lucide-react';
import type { EngineStatus } from '../engine/CorralEngine';
import { BADGE_DEFINITIONS } from '../state/badges';
import { PINTS_PER_BOTTLE } from '../state/economy';
import type { BadgeId, StageOutcome } from '../state/types';

export interface StageResultModalProps {
  stageId: number;
  stageName: string;
  status: Extract<EngineStatus, 'cleared' | 'timeout' | 'suddenDeath'>;
  outcome: StageOutcome;
  goldenUddersLevel: number;
  newlyUnlockedBadges: BadgeId[];
  totalTaps: number;
  elapsedSec: number;
  hasNextStage: boolean;
  onNextStage: () => void;
  onRetry: () => void;
  onBackToMap: () => void;
}

function formatBottles(pints: number): string {
  return (pints / PINTS_PER_BOTTLE).toFixed(1).replace(/\.0$/, '');
}

function BottleAmount({ prefix = '', pints }: { prefix?: string; pints: number }) {
  return (
    <span className="milk-amount-inline">
      <span>
        {prefix}
        {formatBottles(pints)} ×
      </span>
      <img src="/sprites/milk-bottle.png" alt="bottle" className="inline-bottle-icon" />
    </span>
  );
}

/** End-of-stage summary modal showing milk earnings, penalty, nerd stats, new badges, and navigation. */
export function StageResultModal({
  stageId,
  stageName,
  status,
  outcome,
  goldenUddersLevel,
  newlyUnlockedBadges,
  totalTaps,
  elapsedSec,
  hasNextStage,
  onNextStage,
  onRetry,
  onBackToMap,
}: StageResultModalProps) {
  const goldenBonusPints = outcome.cleared ? Math.max(0, outcome.netPints - outcome.rawPints) : 0;

  const hits = outcome.clickedPints;
  const misses = Math.max(0, totalTaps - hits);
  const accuracyPct = totalTaps > 0 ? Math.round((hits / totalTaps) * 100) : 0;
  const clicksPerMin = Math.round((totalTaps / Math.max(0.5, elapsedSec)) * 60);
  const cowsPerSec = (hits / Math.max(0.5, elapsedSec)).toFixed(1);

  const title =
    status === 'cleared'
      ? 'Stage Cleared!'
      : status === 'suddenDeath'
        ? 'Sudden Death!'
        : "Time's Up!";

  const badgeDefs = newlyUnlockedBadges
    .map((id) => BADGE_DEFINITIONS.find((def) => def.id === id))
    .filter((def): def is NonNullable<typeof def> => Boolean(def));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {status === 'cleared' ? '🎉' : <Hourglass size={20} />}
            <span>{title}</span>
          </h2>
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fde68a' }}>
            Stage {stageId}
          </span>
        </div>

        <div className="modal-body">
          <div style={{ fontWeight: 800, fontSize: '0.95rem', textAlign: 'center' }}>
            {stageName}
          </div>

          <div className="outcome-summary">
            <div className="outcome-row">
              <span>Milk Earned</span>
              <BottleAmount prefix="+" pints={outcome.clickedPints} />
            </div>

            {outcome.cleared && (
              <div className="outcome-row bonus">
                <span>Time Bonus</span>
                <BottleAmount prefix="+" pints={outcome.timeBonusPints} />
              </div>
            )}

            {!outcome.cleared && (
              <div className="outcome-row poured">
                <span>Milk Penalty</span>
                <BottleAmount prefix="-" pints={outcome.pouredOutPints} />
              </div>
            )}

            {outcome.accuracyBonusPints > 0 && (
              <div className="outcome-row bonus">
                <span>100% Accuracy Bonus</span>
                <BottleAmount prefix="+" pints={outcome.accuracyBonusPints} />
              </div>
            )}

            {outcome.cleared && goldenUddersLevel > 0 && (
              <div className="outcome-row bonus">
                <span>Golden Udders (+{goldenUddersLevel * 15}%)</span>
                <BottleAmount prefix="+" pints={goldenBonusPints} />
              </div>
            )}

            <div className="outcome-row total">
              <span>Net Milk Banked</span>
              <BottleAmount prefix="+" pints={outcome.netPints} />
            </div>
          </div>

          <div className="nerd-stats-card">
            <div className="nerd-stats-title">Dairy Telemetry</div>
            <div className="nerd-stats-grid">
              <div className="nerd-stat">
                <span className="nerd-stat-label">Clicks / Min</span>
                <span className="nerd-stat-val">{clicksPerMin}</span>
              </div>
              <div className="nerd-stat">
                <span className="nerd-stat-label">Accuracy</span>
                <span className="nerd-stat-val">{accuracyPct}%</span>
              </div>
              <div className="nerd-stat">
                <span className="nerd-stat-label">Hits / Misses</span>
                <span className="nerd-stat-val">
                  {hits} / {misses}
                </span>
              </div>
              <div className="nerd-stat">
                <span className="nerd-stat-label">Cows / Sec</span>
                <span className="nerd-stat-val">{cowsPerSec}</span>
              </div>
            </div>
          </div>

          {badgeDefs.length > 0 && (
            <div className="outcome-summary" style={{ borderColor: '#16a34a', background: '#f0fdf4' }}>
              <div style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Award size={16} />
                <span>Badges Unlocked!</span>
              </div>
              {badgeDefs.map((badge) => (
                <div key={badge.id} style={{ fontSize: '0.84rem' }}>
                  <strong>{badge.name}</strong> — {badge.description}
                </div>
              ))}
            </div>
          )}

          <div className="modal-actions">
            {status === 'cleared' && hasNextStage && (
              <button type="button" className="btn btn-green" onClick={onNextStage}>
                <span>Next Stage</span>
                <ArrowRight size={17} />
              </button>
            )}

            <div className="modal-actions-row">
              <button type="button" className="btn btn-primary" onClick={onRetry}>
                <RotateCcw size={16} />
                <span>Retry</span>
              </button>

              <button type="button" className="btn btn-wood" onClick={onBackToMap}>
                <MapIcon size={16} />
                <span>Map</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
