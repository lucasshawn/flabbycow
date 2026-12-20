import { Award, Lock, Trophy, X } from 'lucide-react';
import { BADGE_DEFINITIONS } from '../state/badges';
import type { BadgeId } from '../state/types';

export interface BadgesModalProps {
  unlockedBadges: readonly BadgeId[];
  onClose: () => void;
}

/** Modal displaying all 6 starter achievement badges with unlocked/locked status. */
export function BadgesModal({ unlockedBadges, onClose }: BadgesModalProps) {
  const unlockedSet = new Set<BadgeId>(unlockedBadges);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Badges">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            <Award size={19} />
            <span>Badges ({unlockedBadges.length}/{BADGE_DEFINITIONS.length})</span>
          </h2>
          <button
            type="button"
            className="btn btn-ghost icon-btn"
            onClick={onClose}
            aria-label="Close Badges"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {BADGE_DEFINITIONS.map((badge) => {
            const isUnlocked = unlockedSet.has(badge.id);

            return (
              <div
                key={badge.id}
                className={`badge-item ${isUnlocked ? 'unlocked' : 'locked'}`}
              >
                <div className="badge-icon-box">
                  {isUnlocked ? <Trophy size={18} /> : <Lock size={16} />}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>{badge.name}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    {badge.description}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
