import { useEffect, useRef } from 'react';
import {
  Award,
  Check,
  Flame,
  Lock,
  ShoppingBag,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { StageDefinition } from '../packs/types';
import { BADGE_DEFINITIONS } from '../state/badges';
import { CHEST_STAGE_IDS } from '../state/chests';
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

interface MapWaypoint {
  xPct: number;
  yPx: number;
}

// Winding Mario-style trail from Stage 1 (bottom) up to Stage 10 (top)
const MAP_HEIGHT_PX = 1040;
const STAGE_WAYPOINTS: Record<number, MapWaypoint> = {
  1: { xPct: 50, yPx: 955 },
  2: { xPct: 26, yPx: 855 },
  3: { xPct: 72, yPx: 760 },
  4: { xPct: 30, yPx: 660 },
  5: { xPct: 74, yPx: 565 },
  6: { xPct: 28, yPx: 465 },
  7: { xPct: 70, yPx: 370 },
  8: { xPct: 26, yPx: 275 },
  9: { xPct: 68, yPx: 180 },
  10: { xPct: 50, yPx: 82 },
};

const MAP_SCENERY = [
  { emoji: '🏡', xPct: 16, yPx: 940 },
  { emoji: '🌻', xPct: 82, yPx: 905 },
  { emoji: '🌾', xPct: 78, yPx: 825 },
  { emoji: '🌲', xPct: 16, yPx: 735 },
  { emoji: '🦆', xPct: 84, yPx: 645 },
  { emoji: '🚜', xPct: 18, yPx: 545 },
  { emoji: '🌳', xPct: 82, yPx: 455 },
  { emoji: '⚡', xPct: 18, yPx: 345 },
  { emoji: '🐎', xPct: 82, yPx: 255 },
  { emoji: '🏰', xPct: 18, yPx: 110 },
];

function buildTrailPath(stages: StageDefinition[]): string {
  const ordered = [...stages].sort((a, b) => a.id - b.id);
  const points = ordered
    .map((s) => STAGE_WAYPOINTS[s.id])
    .filter((pt): pt is MapWaypoint => Boolean(pt));
  if (points.length === 0) {
    return '';
  }

  let d = `M ${points[0].xPct} ${points[0].yPx}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const midY = (prev.yPx + curr.yPx) / 2;
    d += ` C ${prev.xPct} ${midY}, ${curr.xPct} ${midY}, ${curr.xPct} ${curr.yPx}`;
  }
  return d;
}

/** Mobile-first Mario-style Pasture World Map for Stages 1–10. */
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
  const mapScrollRef = useRef<HTMLDivElement | null>(null);
  const bottlesDisplay = (save.milkPints / 5).toFixed(1).replace(/\.0$/, '');
  const profileLabel = !isSignedIn
    ? 'Guest'
    : syncStatus === 'syncing'
      ? 'Syncing…'
      : syncStatus === 'error' || syncStatus === 'local-only'
        ? 'Offline'
        : 'Synced';

  const trailPath = buildTrailPath(stages);
  const currentStageId = Math.min(10, Math.max(1, save.unlockedStage));

  useEffect(() => {
    const container = mapScrollRef.current;
    const target = STAGE_WAYPOINTS[currentStageId];
    if (!container || !target) {
      return;
    }
    const desiredTop = Math.max(0, target.yPx - container.clientHeight * 0.55);
    container.scrollTop = desiredTop;
  }, [currentStageId]);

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
            <span>{bottlesDisplay} ×</span>
            <img src="/sprites/milk-bottle.png" alt="milk bottles" />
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
          <span>Badges ({save.badges.length}/{BADGE_DEFINITIONS.length})</span>
        </button>
      </div>

      <main ref={mapScrollRef} className="world-map-scroll" aria-label="Pasture World Map">
        <div className="world-map-canvas" style={{ height: `${MAP_HEIGHT_PX}px` }}>
          <svg
            className="world-map-trail"
            viewBox={`0 0 100 ${MAP_HEIGHT_PX}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d={trailPath} className="trail-border" />
            <path d={trailPath} className="trail-dirt" />
            <path d={trailPath} className="trail-dashes" />
          </svg>

          {MAP_SCENERY.map((item, idx) => (
            <span
              key={idx}
              className="map-scenery"
              style={{ left: `${item.xPct}%`, top: `${item.yPx}px` }}
              aria-hidden="true"
            >
              {item.emoji}
            </span>
          ))}

          {stages.map((stage) => {
            const waypoint = STAGE_WAYPOINTS[stage.id] ?? { xPct: 50, yPx: 500 };
            const isUnlocked = stage.id <= save.unlockedStage;
            const isCleared = save.clearedStages.includes(stage.id);
            const isCurrent = stage.id === currentStageId && !isCleared;
            const totalCows = stage.spawns.reduce((sum, s) => sum + s.count, 0);
            const hasChest = CHEST_STAGE_IDS.includes(stage.id);
            const chestClaimed = save.claimedChests.includes(stage.id);

            return (
              <div
                key={stage.id}
                className="map-node-anchor"
                style={{ left: `${waypoint.xPct}%`, top: `${waypoint.yPx}px` }}
              >
                {isCurrent && (
                  <img
                    src="/sprites/cow-standard.png"
                    alt=""
                    className="map-player-cow"
                    aria-hidden="true"
                  />
                )}

                <button
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => onSelectStage(stage.id)}
                  className={`map-node ${isCleared ? 'cleared' : ''} ${isCurrent ? 'current' : ''} ${!isUnlocked ? 'locked' : ''}`}
                  aria-label={`Stage ${stage.id}: ${stage.name} (${totalCows} cows)`}
                >
                  <span className="map-node-num">{stage.id}</span>
                  {isCleared && (
                    <span className="map-node-check" aria-hidden="true">
                      <Check size={12} strokeWidth={3} />
                    </span>
                  )}
                  {!isUnlocked && (
                    <span className="map-node-lock" aria-hidden="true">
                      <Lock size={12} />
                    </span>
                  )}
                  {hasChest && (
                    <span
                      className={`map-node-chest ${chestClaimed ? 'claimed' : ''}`}
                      title={chestClaimed ? 'Chest claimed' : 'Bonus Chest!'}
                    >
                      {chestClaimed ? '✓' : '🎁'}
                    </span>
                  )}
                </button>

                <div className={`map-signpost ${!isUnlocked ? 'locked' : ''}`}>
                  <span className="map-sign-title">{stage.name}</span>
                  <span className="map-sign-cows">{totalCows} cows</span>
                </div>
              </div>
            );
          })}
        </div>

        <footer className="publisher-footer">
          Published by{' '}
          <a href="https://powerhousepnw.com/" target="_blank" rel="noopener noreferrer">
            powerhousepnw
          </a>
        </footer>
      </main>
    </div>
  );
}
