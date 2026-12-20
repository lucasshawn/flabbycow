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
                  <svg
                    viewBox="0 0 64 64"
                    className="chest-img chest-opened-pop"
                    role="img"
                    aria-label="Opened Barn Chest"
                  >
                    {/* Open wooden lid tilted back */}
                    <path
                      d="M10 24 L16 8 L50 8 L54 24 Z"
                      fill="#92400e"
                      stroke="#451a03"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                    />
                    <path d="M16 14 L50 14" stroke="#f59e0b" strokeWidth="2.5" />
                    {/* Dark chest interior */}
                    <rect x="10" y="24" width="44" height="10" fill="#451a03" />
                    {/* Glowing treasure & milk peeking out */}
                    <circle cx="24" cy="26" r="5" fill="#fbbf24" />
                    <circle cx="33" cy="24" r="6" fill="#fef08a" />
                    <circle cx="42" cy="26" r="5" fill="#fbbf24" />
                    <rect x="29" y="17" width="6" height="11" rx="2" fill="#fffdf7" stroke="#e2e8f0" strokeWidth="1.2" />
                    {/* Chest base */}
                    <rect
                      x="10"
                      y="30"
                      width="44"
                      height="24"
                      rx="3"
                      fill="#b45309"
                      stroke="#451a03"
                      strokeWidth="2.5"
                    />
                    {/* Gold trim & clasp */}
                    <rect x="10" y="30" width="44" height="4" fill="#f59e0b" />
                    <rect x="28" y="29" width="8" height="9" rx="2" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />
                  </svg>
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
