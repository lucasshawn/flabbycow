import { ShoppingBag, X } from 'lucide-react';
import {
  getBottleBreakdown,
  getUpgradeCostBottles,
  UPGRADE_CONFIGS,
  UPGRADE_MAX_LEVEL,
} from '../state/economy';
import type { SaveData, UpgradeId } from '../state/types';

export interface BarnShopModalProps {
  save: SaveData;
  onPurchase: (upgradeId: UpgradeId) => void;
  onClose: () => void;
}

const UPGRADE_ORDER: readonly UpgradeId[] = [
  'wideLasso',
  'sleepyHay',
  'barnClock',
  'goldenUdders',
];

/** Barn Shop modal displaying the 4 upgrades, level pips (0–5), bottle costs, and purchase action. */
export function BarnShopModal({ save, onPurchase, onClose }: BarnShopModalProps) {
  const { fullBottles, remainderPints } = getBottleBreakdown(save.milkPints);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Barn Shop">
      <div className="modal-card">
        <div className="modal-header">
          <h2 className="modal-title">
            <ShoppingBag size={19} />
            <span>Barn Shop</span>
          </h2>
          <button
            type="button"
            className="btn btn-ghost icon-btn"
            onClick={onClose}
            aria-label="Close Barn Shop"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="shop-balance-bar">
            <span>Milk Bank</span>
            <span>
              {fullBottles} {fullBottles === 1 ? 'Bottle' : 'Bottles'}
              {remainderPints > 0 ? ` (+${remainderPints}/5 pt)` : ''}
            </span>
          </div>

          {UPGRADE_ORDER.map((upgradeId) => {
            const config = UPGRADE_CONFIGS[upgradeId];
            const level = save.upgrades[upgradeId];
            const nextCost = getUpgradeCostBottles(upgradeId, level);
            const isMaxed = nextCost === null;
            const canAfford = !isMaxed && fullBottles >= nextCost;

            return (
              <div key={upgradeId} className="upgrade-card">
                <div className="upgrade-header">
                  <div>
                    <div className="upgrade-name">{config.name}</div>
                    <div className="upgrade-desc">{config.description}</div>
                  </div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800 }}>
                    Lv {level}/{UPGRADE_MAX_LEVEL}
                  </span>
                </div>

                <div className="upgrade-footer">
                  <div className="pip-row" aria-label={`${config.name} level ${level} of ${UPGRADE_MAX_LEVEL}`}>
                    {Array.from({ length: UPGRADE_MAX_LEVEL }, (_, idx) => (
                      <span key={idx} className={`pip ${idx < level ? 'filled' : ''}`} />
                    ))}
                  </div>

                  <button
                    type="button"
                    className={`btn ${canAfford ? 'btn-primary' : ''}`}
                    disabled={!canAfford}
                    onClick={() => onPurchase(upgradeId)}
                  >
                    {isMaxed ? 'MAXED' : `Buy (${nextCost} 🍼)`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
