import {
  Award,
  CheckCircle2,
  Flame,
  Lock,
  Play,
  ShoppingBag,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { StageDefinition } from '../packs/types';
import { getBottleBreakdown } from '../state/economy';
import type { SaveData } from '../state/types';
import type { CloudSyncStatus } from './ProfileModal';

export interface StageSelectScreenProps {
  stages: StageDefinition[];
  save: SaveData;
  isSignedIn: boolean;
  syncStatus: CloudSyncStatus;
  muted: boolean;
  onToggleMute: () => void;
  onSelectStage: (stageId: number) => void;
  onOpenShop: () => void;
  onOpenBadges: () => void;
  onOpenProfile: () => void;
}

const CHEST_STAGE_IDS = new Set([3, 6, 9, 10]);

/** Mobile-first Stage 1–10 map screen with Milk Bank, Streak pill, Shop, Badges, and Profile actions. */
export function StageSelectScreen({
  stages,
  save,
  isSignedIn,
  syncStatus,
  muted,
  onToggleMute,
  onSelectStage,
  onOpenShop,
  onOpenBadges,
  onOpenProfile,
}: StageSelectScreenProps) {
  const { fullBottles, remainderPints } = getBottleBreakdown(save.milkPints);
  const profileLabel = !isSignedIn
    ? 'Guest'
    : syncStatus === 'syncing'
      ? 'Syncing…'
      : syncStatus === 'error' || syncStatus === 'local-only'
        ? 'Offline'
        : 'Synced';

  return (
    <div className="stage-select-screen">
      <header className="top-bar">
        <div className="brand-row">
          <div className="brand-title-wrap">
            <img src="/sprites/cow-standard.png" alt="Flabby Cow" className="brand-icon" />
            <h1 className="brand-title">Flabby Cow</h1>
          </div>

          <div className="brand-actions">
            <button
              type="button"
              className="btn btn-ghost icon-btn"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={onOpenProfile}
              aria-label="Player Profile"
            >
              <User size={16} />
              <span>{profileLabel}</span>
            </button>
          </div>
        </div>

        <div className="meta-strip">
          <div className="milk-bank-pill" aria-label="Milk Bank">
            <img src="/sprites/milk-bottle.png" alt="" />
            <span>
              {fullBottles} {fullBottles === 1 ? 'Bottle' : 'Bottles'}
              {remainderPints > 0 ? ` + ${remainderPints}/5 pt` : ''}
            </span>
          </div>

          <div className="streak-pill" aria-label="Daily Streak">
            <Flame size={15} />
            <span>{save.streakCount}d Streak</span>
          </div>
        </div>
      </header>

      <div className="quick-nav-row">
        <button type="button" className="btn btn-primary" onClick={onOpenShop}>
          <ShoppingBag size={17} />
          <span>Barn Shop</span>
        </button>
        <button type="button" className="btn btn-wood" onClick={onOpenBadges}>
          <Award size={17} />
          <span>Badges ({save.badges.length}/6)</span>
        </button>
      </div>

      <main className="stages-scroll" aria-label="Stages">
        {stages.map((stage) => {
          const isUnlocked = stage.id <= save.unlockedStage;
          const isCleared = save.clearedStages.includes(stage.id);
          const totalCows = stage.spawns.reduce((sum, s) => sum + s.count, 0);
          const hasChest = CHEST_STAGE_IDS.has(stage.id);
          const chestClaimed = save.claimedChests.includes(stage.id);

          return (
            <button
              key={stage.id}
              type="button"
              disabled={!isUnlocked}
              onClick={() => onSelectStage(stage.id)}
              className={`stage-card ${isCleared ? 'cleared' : ''} ${!isUnlocked ? 'locked' : ''}`}
            >
              <div className="stage-card-left">
                <div className="stage-number-badge">{stage.id}</div>
                <div>
                  <div className="stage-title">{stage.name}</div>
                  <div className="stage-meta">
                    {totalCows} cows · {stage.baseSpeed} px/s
                  </div>
                </div>
              </div>

              <div className="stage-card-right">
                {hasChest && (
                  <span className={`chest-tag ${chestClaimed ? 'claimed' : ''}`}>
                    {chestClaimed ? 'Chest ✓' : '🎁 Chest'}
                  </span>
                )}

                {!isUnlocked ? (
                  <span className="status-tag locked">
                    <Lock size={13} />
                    Locked
                  </span>
                ) : isCleared ? (
                  <span className="status-tag done">
                    <CheckCircle2 size={14} />
                    Cleared
                  </span>
                ) : (
                  <span className="status-tag play">
                    <Play size={13} />
                    Play
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </main>
    </div>
  );
}
