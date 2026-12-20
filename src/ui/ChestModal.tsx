import { Sparkles } from 'lucide-react';
import { PINTS_PER_BOTTLE } from '../state/economy';

export interface ChestModalProps {
  stageId: number;
  awardedBottles: number | null;
  onOpenChest: () => void;
  onClose: () => void;
}

/** Interactive Barn Chest modal triggered on first clear of milestone stages 3, 6, 9, and 10. */
export function ChestModal({
  stageId,
  awardedBottles,
  onOpenChest,
  onClose,
}: ChestModalProps) {
  const isOpened = awardedBottles !== null;
  const isGrand = stageId === 10;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Barn Chest">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            <Sparkles size={18} />
            <span>{isGrand ? 'Grand Barn Chest!' : 'Barn Chest Unlocked!'}</span>
          </h2>
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fde68a' }}>
            Stage {stageId}
          </span>
        </div>

        <div className="modal-body">
          <div className="chest-stage">
            {!isOpened ? (
              <>
                <p style={{ margin: 0, fontWeight: 700 }}>
                  First clear bonus! Tap the chest to crack it open.
                </p>
                <button
                  type="button"
                  className="chest-button"
                  onClick={onOpenChest}
                  aria-label="Open Barn Chest"
                >
                  <img
                    src="/sprites/barn-chest.png"
                    alt="Barn Chest"
                    className="chest-img"
                  />
                </button>
                <button type="button" className="btn btn-primary" onClick={onOpenChest}>
                  Open Chest!
                </button>
              </>
            ) : (
              <>
                <img
                  src="/sprites/barn-chest.png"
                  alt="Opened Barn Chest"
                  className="chest-img"
                />
                <div className="chest-jackpot">
                  +{awardedBottles} Milk {awardedBottles === 1 ? 'Bottle' : 'Bottles'}!
                </div>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                  ({awardedBottles * PINTS_PER_BOTTLE} pints added to your Milk Bank)
                </p>
                <button type="button" className="btn btn-green" onClick={onClose}>
                  Collect & Continue
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
