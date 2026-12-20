import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { X } from 'lucide-react';
import { isCloudEnabled, supabase } from './cloud/supabaseClient';
import { pushCloudSave, syncOnSignIn } from './cloud/syncService';
import { PackRegistry } from './packs/registry';
import { corePack } from './packs/core';
import type { StageDefinition } from './packs/types';
import { evaluateBadges } from './state/badges';
import { claimChest, isChestEligible } from './state/chests';
import {
  computeStageOutcome,
  getUpgradeEffects,
  purchaseUpgrade,
} from './state/economy';
import { createInitialStats, loadLocalSave, saveLocalSave } from './state/storage';
import { applyDailyStreak, getLocalIsoDate } from './state/streaks';
import type { BadgeId, SaveData, StageOutcome, UpgradeId } from './state/types';
import { BadgesModal } from './ui/BadgesModal';
import { BarnShopModal } from './ui/BarnShopModal';
import { ChestModal } from './ui/ChestModal';
import { CorralCanvas, type HudSnapshot, type StageFinishPayload } from './ui/CorralCanvas';
import { HudBar } from './ui/HudBar';
import { ProfileModal, type CloudSyncStatus } from './ui/ProfileModal';
import { StageResultModal } from './ui/StageResultModal';
import { StageSelectScreen } from './ui/StageSelectScreen';
import {
  playClearChime,
  resumeBanjoIfNeeded,
  startBanjoMusic,
  stopBanjoMusic,
} from './ui/soundEffects';

const MUTE_STORAGE_KEY = 'flabby_cow_muted';

const registry = new PackRegistry();
registry.registerPack(corePack);
const ALL_STAGES = registry.getAllStages();
const MAX_STAGE_ID = ALL_STAGES.reduce((max, s) => Math.max(max, s.id), 1);

function loadInitialMuted(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

interface StageResultState {
  stage: StageDefinition;
  status: StageFinishPayload['status'];
  outcome: StageOutcome;
  goldenUddersLevel: number;
  newlyUnlockedBadges: BadgeId[];
  totalTaps: number;
  elapsedSec: number;
}

interface ChestState {
  stageId: number;
  awardedBottles: number | null;
  mysteryBonusLabel?: string | null;
}

type ActiveModal = 'none' | 'shop' | 'badges' | 'profile';

export function App() {
  const [save, setSave] = useState<SaveData>(() => loadLocalSave());
  const saveRef = useRef<SaveData>(save);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const [muted, setMuted] = useState<boolean>(() => loadInitialMuted());
  const [streakToast, setStreakToast] = useState<{ streak: number; bottles: number } | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [activeStageId, setActiveStageId] = useState<number | null>(null);
  const [runKey, setRunKey] = useState<number>(0);
  const [hud, setHud] = useState<HudSnapshot>({
    timeRemaining: 30,
    cowsClicked: 0,
    cowsRemaining: 0,
  });
  const [pendingChest, setPendingChest] = useState<ChestState | null>(null);
  const [stageResult, setStageResult] = useState<StageResultState | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const userRef = useRef<User | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>(() =>
    isCloudEnabled() ? 'idle' : 'local-only'
  );

  const persistSave = useCallback((nextSave: SaveData) => {
    saveRef.current = nextSave;
    setSave(nextSave);
    saveLocalSave(nextSave);

    const activeUser = userRef.current;
    if (activeUser && isCloudEnabled()) {
      setSyncStatus('syncing');
      const displayName = (activeUser.user_metadata?.full_name as string | undefined) ?? null;
      void pushCloudSave(activeUser.id, nextSave, displayName)
        .then((ok) => setSyncStatus(ok ? 'synced' : 'error'))
        .catch(() => setSyncStatus('error'));
    }
  }, []);

  // Apply daily streak on initial mount
  useEffect(() => {
    const today = getLocalIsoDate();
    const streakRes = applyDailyStreak(saveRef.current, today);
    if (streakRes.save !== saveRef.current) {
      const badgeRes = evaluateBadges(streakRes.save, {});
      saveRef.current = badgeRes.save;
      setSave(badgeRes.save);
      saveLocalSave(badgeRes.save);

      if (streakRes.awardedBottles > 0) {
        setStreakToast({
          streak: badgeRes.save.streakCount,
          bottles: streakRes.awardedBottles,
        });
      }
    }
  }, []);

  // Auto-dismiss streak toast
  useEffect(() => {
    if (!streakToast) {
      return;
    }
    const timer = window.setTimeout(() => setStreakToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [streakToast]);

  const runCloudSync = useCallback(async (signedInUser: User) => {
    setSyncStatus('syncing');
    const displayName = (signedInUser.user_metadata?.full_name as string | undefined) ?? null;
    try {
      const result = await syncOnSignIn(
        saveRef.current,
        signedInUser.id,
        displayName,
        () => saveRef.current
      );
      saveRef.current = result.save;
      setSave(result.save);
      saveLocalSave(result.save);
      setSyncStatus(result.synced ? 'synced' : 'error');
    } catch {
      setSyncStatus('error');
    }
  }, []);

  // Supabase auth session listener & automatic cloud save merge
  useEffect(() => {
    if (!supabase) {
      return;
    }

    let mounted = true;
    let lastSyncedUserId: string | null = null;

    const handleSessionUser = (sessionUser: User | null) => {
      if (!mounted) {
        return;
      }
      userRef.current = sessionUser;
      setUser(sessionUser);

      if (sessionUser) {
        if (lastSyncedUserId !== sessionUser.id) {
          lastSyncedUserId = sessionUser.id;
          void runCloudSync(sessionUser);
        }
      } else {
        lastSyncedUserId = null;
        setSyncStatus('idle');
      }
    };

    void supabase.auth.getSession().then(({ data }) => {
      handleSessionUser(data.session?.user ?? null);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      handleSessionUser(session?.user ?? null);
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [runCloudSync]);

  useEffect(() => {
    if (muted) {
      stopBanjoMusic();
      return;
    }
    if (activeStageId === null) {
      startBanjoMusic(false, 0.11);
      const unlockAudio = () => {
        resumeBanjoIfNeeded(false);
      };
      window.addEventListener('pointerdown', unlockAudio, { once: true });
      window.addEventListener('keydown', unlockAudio, { once: true });
      return () => {
        window.removeEventListener('pointerdown', unlockAudio);
        window.removeEventListener('keydown', unlockAudio);
      };
    }
  }, [activeStageId, muted]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const activeStage = useMemo(
    () => (activeStageId !== null ? registry.getStage(activeStageId) ?? null : null),
    [activeStageId]
  );

  const effects = useMemo(() => getUpgradeEffects(save.upgrades), [save.upgrades]);

  const totalRequiredCows = useMemo(() => {
    if (!activeStage) {
      return 0;
    }
    return activeStage.spawns.reduce((sum, spawn) => {
      const cowType = registry.getCowType(spawn.cowTypeId);
      return cowType?.isRequiredToClear ? sum + spawn.count : sum;
    }, 0);
  }, [activeStage]);

  const startStage = useCallback((stageId: number) => {
    const stage = registry.getStage(stageId);
    if (!stage) {
      return;
    }
    setActiveModal('none');
    setPendingChest(null);
    setStageResult(null);
    setActiveStageId(stageId);
    setRunKey((k) => k + 1);
  }, []);

  const handleStageEnd = useCallback(
    (payload: StageFinishPayload) => {
      if (!activeStage) {
        return;
      }

      const currentSave = saveRef.current;
      const cleared = payload.status === 'cleared';
      const goldenUddersLevel = currentSave.upgrades.goldenUdders;
      const perfectAccuracy = payload.totalTaps > 0 && payload.cowsClicked === payload.totalTaps;

      const outcome = computeStageOutcome({
        cleared,
        cowsClicked: payload.cowsClicked,
        cowsRemaining: payload.cowsRemaining,
        timeRemaining: payload.timeRemaining,
        goldenUddersLevel,
        perfectAccuracy,
      });

      const nextClearedStages = cleared
        ? Array.from(new Set([...currentSave.clearedStages, activeStage.id])).sort((a, b) => a - b)
        : currentSave.clearedStages;

      const nextUnlockedStage = cleared
        ? Math.min(MAX_STAGE_ID, Math.max(currentSave.unlockedStage, activeStage.id + 1))
        : currentSave.unlockedStage;

      const nextConsecutiveClears = cleared ? currentSave.consecutiveClears + 1 : 0;
      const prevStats = currentSave.stats ?? createInitialStats();
      const roundCpm = Math.round((payload.totalTaps / Math.max(0.5, payload.elapsedSec)) * 60);

      const updatedSave: SaveData = {
        ...currentSave,
        unlockedStage: nextUnlockedStage,
        clearedStages: nextClearedStages,
        milkPints: currentSave.milkPints + outcome.netPints,
        consecutiveClears: nextConsecutiveClears,
        stats: {
          gamesPlayed: prevStats.gamesPlayed + 1,
          gamesCleared: prevStats.gamesCleared + (cleared ? 1 : 0),
          totalHits: prevStats.totalHits + payload.cowsClicked,
          totalTaps: prevStats.totalTaps + payload.totalTaps,
          totalElapsedSec: prevStats.totalElapsedSec + payload.elapsedSec,
          bestClicksPerMin: Math.max(prevStats.bestClicksPerMin, roundCpm),
          perfectAccuracyRuns: prevStats.perfectAccuracyRuns + (perfectAccuracy ? 1 : 0),
        },
      };

      const badgeRes = evaluateBadges(updatedSave, {
        stageId: activeStage.id,
        cleared,
        timeRemaining: payload.timeRemaining,
        consecutiveClears: nextConsecutiveClears,
      });

      persistSave(badgeRes.save);

      setStageResult({
        stage: activeStage,
        status: payload.status,
        outcome,
        goldenUddersLevel,
        newlyUnlockedBadges: badgeRes.newlyUnlocked,
        totalTaps: payload.totalTaps,
        elapsedSec: payload.elapsedSec,
      });

      if (cleared && isChestEligible(badgeRes.save, activeStage.id)) {
        setPendingChest({
          stageId: activeStage.id,
          awardedBottles: null,
        });
      }
    },
    [activeStage, persistSave]
  );

  const handleOpenChest = useCallback(() => {
    if (!pendingChest || pendingChest.awardedBottles !== null) {
      return;
    }
    const res = claimChest(saveRef.current, pendingChest.stageId);
    if (res.claimed) {
      playClearChime(muted);
      persistSave(res.save);
      setPendingChest({
        stageId: pendingChest.stageId,
        awardedBottles: res.awardedBottles,
        mysteryBonusLabel: res.mysteryBonusLabel,
      });
    }
  }, [pendingChest, muted, persistSave]);

  const handlePurchaseUpgrade = useCallback(
    (upgradeId: UpgradeId) => {
      const res = purchaseUpgrade(saveRef.current, upgradeId);
      if (!res.purchased) {
        return;
      }
      const badgeRes = evaluateBadges(res.save, {});
      persistSave(badgeRes.save);
    },
    [persistSave]
  );

  const handleExitToMap = useCallback(() => {
    setPendingChest(null);
    setStageResult(null);
    setActiveStageId(null);
  }, []);

  const handleRetryStage = useCallback(() => {
    setPendingChest(null);
    setStageResult(null);
    setRunKey((k) => k + 1);
  }, []);

  const handleNextStage = useCallback(() => {
    if (!activeStage) {
      return;
    }
    const nextId = activeStage.id + 1;
    if (registry.getStage(nextId)) {
      startStage(nextId);
    } else {
      handleExitToMap();
    }
  }, [activeStage, startStage, handleExitToMap]);

  return (
    <div className="app-shell">
      {streakToast && (
        <div className="streak-toast" role="status">
          <div>
            <div className="streak-toast-text">
              🔥 Day {streakToast.streak} Daily Streak!
            </div>
            <div className="streak-toast-sub">
              +{streakToast.bottles} Milk {streakToast.bottles === 1 ? 'Bottle' : 'Bottles'} added to your Milk Bank!
            </div>
          </div>
          <button
            type="button"
            className="btn icon-btn"
            onClick={() => setStreakToast(null)}
            aria-label="Dismiss streak bonus"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {activeStage ? (
        <div className="play-screen">
          <HudBar
            stageId={activeStage.id}
            stageName={activeStage.name}
            timeRemaining={hud.timeRemaining}
            cowsClicked={hud.cowsClicked}
            cowsRemaining={hud.cowsRemaining}
            totalRequiredCows={totalRequiredCows}
            muted={muted}
            onToggleMute={toggleMute}
            onExitStage={handleExitToMap}
          />
          <CorralCanvas
            registry={registry}
            stage={activeStage}
            effects={effects}
            runKey={runKey}
            muted={muted}
            onHudUpdate={setHud}
            onStageEnd={handleStageEnd}
          />
        </div>
      ) : (
        <StageSelectScreen
          stages={ALL_STAGES}
          save={save}
          isSignedIn={Boolean(user)}
          syncStatus={syncStatus}
          muted={muted}
          onToggleMute={toggleMute}
          onSelectStage={startStage}
          onOpenShop={() => setActiveModal('shop')}
          onOpenBadges={() => setActiveModal('badges')}
          onOpenProfile={() => setActiveModal('profile')}
        />
      )}

      {activeModal === 'shop' && (
        <BarnShopModal
          save={save}
          onPurchase={handlePurchaseUpgrade}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'badges' && (
        <BadgesModal
          unlockedBadges={save.badges}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'profile' && (
        <ProfileModal
          user={user}
          syncStatus={syncStatus}
          stats={save.stats ?? createInitialStats()}
          onSyncNow={async () => {
            if (userRef.current) {
              await runCloudSync(userRef.current);
            }
          }}
          onClose={() => setActiveModal('none')}
        />
      )}

      {pendingChest && (
        <ChestModal
          stageId={pendingChest.stageId}
          awardedBottles={pendingChest.awardedBottles}
          mysteryBonusLabel={pendingChest.mysteryBonusLabel}
          muted={muted}
          onOpenChest={handleOpenChest}
          onClose={() => setPendingChest(null)}
        />
      )}

      {!pendingChest && stageResult && (
        <StageResultModal
          stageId={stageResult.stage.id}
          stageName={stageResult.stage.name}
          status={stageResult.status}
          outcome={stageResult.outcome}
          goldenUddersLevel={stageResult.goldenUddersLevel}
          newlyUnlockedBadges={stageResult.newlyUnlockedBadges}
          totalTaps={stageResult.totalTaps}
          elapsedSec={stageResult.elapsedSec}
          hasNextStage={Boolean(registry.getStage(stageResult.stage.id + 1))}
          onNextStage={handleNextStage}
          onRetry={handleRetryStage}
          onBackToMap={handleExitToMap}
        />
      )}
    </div>
  );
}

export default App;
