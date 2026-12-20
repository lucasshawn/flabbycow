import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { playChestDrumroll } from './soundEffects';

export interface ChestModalProps {
  stageId: number;
  awardedBottles: number | null;
  mysteryBonusLabel?: string | null;
  muted: boolean;
  onOpenChest: () => void;
  onClose: () => void;
}

/** Interactive Barn Chest modal with shake animation, drumroll, and mystery contents reveal. */
export function ChestModal({
  stageId,
  awardedBottles,
  mysteryBonusLabel,
  muted,
  onOpenChest,
  onClose,
}: ChestModalProps) {
  const [opening, setOpening] = useState(false);
  const isOpened = awardedBottles !== null;
  const isGrand = stageId === 10;

  useEffect(() => {
    if (!opening || isOpened) {
      return;
    }
    const timer = window.setTimeout(() => {
      setOpening(false);
      onOpenChest();
    }, 650);
    return () => window.clearTimeout(timer);
  }, [opening, isOpened, onOpenChest]);

  const handleCrackOpen = () => {
    if (opening || isOpened) {
      return;
    }
    playChestDrumroll(muted);
    setOpening(true);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Barn Chest">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            <Sparkles size={18} />
            <span>{isGrand ? 'Grand Barn Chest!' : 'Mystery Barn Chest!'}</span>
          </h2>
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fde68a' }}>
            Stage {stageId}
          </span>
        </div>

        <div className="modal-body">
          <div className="chest-stage">
            {!isOpened ? (
              <>
                <p style={{ margin: 0, fontWeight: 700, textAlign: 'center' }}>
                  {opening
                    ? 'Cracking open your mystery chest…'
                    : 'First clear bonus! Tap the chest to see what’s inside!'}
                </p>
                <button
                  type="button"
                  className={`chest-button ${opening ? 'chest-shaking' : ''}`}
                  onClick={handleCrackOpen}
                  disabled={opening}
                  aria-label="Open Barn Chest"
                >
                  <img
                    src="/sprites/barn-chest.png"
                    alt="Barn Chest"
                    className="chest-img"
                  />
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCrackOpen}
                  disabled={opening}
                >
                  {opening ? 'Opening…' : 'Tap to Open!'}
                </button>
              </>
            ) : (
              <>
                <div className="chest-reveal-burst">
                  <img
                    src="/sprites/barn-chest.png"
                    alt="Opened Barn Chest"
                    className="chest-img chest-opened-pop"
                  />
                </div>
                <div className="chest-jackpot milk-amount-inline" style={{ justifyContent: 'center' }}>
                  <span>+{awardedBottles} ×</span>
                  <img
                    src="/sprites/milk-bottle.png"
                    alt="milk bottles"
                    className="inline-bottle-icon"
                    style={{ width: 22, height: 22 }}
                  />
                </div>
                {mysteryBonusLabel && (
                  <div className="chest-mystery-prize">{mysteryBonusLabel}</div>
                )}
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
