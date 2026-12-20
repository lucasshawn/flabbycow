import { Award, Map as MapIcon, ArrowRight, RotateCcw } from 'lucide-react';
import type { EngineStatus } from '../engine/CorralEngine';
import { BADGE_DEFINITIONS } from '../state/badges';
import { getBottleBreakdown } from '../state/economy';
import type { BadgeId, StageOutcome } from '../state/types';

export interface StageResultModalProps {
  stageId: number;
  stageName: string;
  status: Extract<EngineStatus, 'cleared' | 'timeout' | 'suddenDeath'>;
  outcome: StageOutcome;
  goldenUddersLevel: number;
  newlyUnlockedBadges: BadgeId[];
  hasNextStage: boolean;
  onNextStage: () => void;
  onRetry: () => void;
  onBackToMap: () => void;
}

/** End-of-stage summary modal showing milk earnings, pour-out penalty, new badges, and navigation. */
export function StageResultModal({
  stageId,
  stageName,
  status,
  outcome,
  goldenUddersLevel,
  newlyUnlockedBadges,
  hasNextStage,
  onNextStage,
  onRetry,
  onBackToMap,
}: StageResultModalProps) {
  const { fullBottles, remainderPints } = getBottleBreakdown(outcome.netPints);
  const goldenBonusPints = outcome.cleared ? Math.max(0, outcome.netPints - outcome.rawPints) : 0;

  const title =
    status === 'cleared'
      ? 'Stage Cleared!'
      : status === 'suddenDeath'
        ? 'Sudden Death!'
        : 'Time Up!';

  const badgeDefs = newlyUnlockedBadges
    .map((id) => BADGE_DEFINITIONS.find((def) => def.id === id))
    .filter((def): def is NonNullable<typeof def> => Boolean(def));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            {status === 'cleared' ? '🎉' : '🥛'} {title}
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
              <span>Cows Clicked</span>
              <span>+{outcome.clickedPints} pt</span>
            </div>

            {outcome.cleared && (
              <div className="outcome-row bonus">
                <span>Time Bonus</span>
                <span>+{outcome.timeBonusPints} pt</span>
              </div>
            )}

            {!outcome.cleared && (
              <div className="outcome-row poured">
                <span>Milk Poured Out</span>
                <span>-{outcome.pouredOutPints} pt</span>
              </div>
            )}

            {outcome.cleared && goldenUddersLevel > 0 && (
              <div className="outcome-row bonus">
                <span>Golden Udders (+{goldenUddersLevel * 15}%)</span>
                <span>+{goldenBonusPints} pt</span>
              </div>
            )}

            <div className="outcome-row total">
              <span>Net Milk Banked</span>
              <span>
                +{outcome.netPints} pt ({fullBottles}B{remainderPints > 0 ? ` +${remainderPints}/5` : ''})
              </span>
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
