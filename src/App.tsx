import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BaseCamp } from './components/BaseCamp';
import { CombatCanvas } from './components/CombatCanvas';
import { LoadingScreen } from './components/LoadingScreen';
import { PerkModal } from './components/PerkModal';
import { SettingsModal } from './components/SettingsModal';
import { TacticalTerminalAuth } from './components/TacticalTerminalAuth';
import { RunOverModal, WaveClearModal } from './components/WaveSummaryModal';
import { preloadAllGameAssets } from './utils/preloader';
import { soundEngine } from './engine/sound';
import {
  apiGetLeaderboard,
  apiGetMe,
  apiLogin,
  apiLogout,
  apiRegister,
  apiSaveCloud,
  getStoredToken,
} from './services/api';
import type { AuthUser, LeaderboardEntry } from './types/api';
import type {
  ActiveRunPerkState,
  AppScreen,
  FieldPerkDefinition,
  PerkId,
  PlayerSaveData,
  RiskBargainOffer,
  RouletteRewardOption,
  RunOverSummary,
  WaveClearSummary,
} from './types/game';
import { createDefaultSaveData } from './data/gameData';
import {
  addLootToInventory,
  applyOperatorXp,
  clearLocalSave,
  loadLocalSave,
  mergeRemoteAndLocalSave,
  saveLocalSave,
  syncDailyState,
} from './utils/storage';

type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export default function App() {
  const [bootReady, setBootReady] = useState(false);
  const [bootPercent, setBootPercent] = useState(0);
  const [bootStage, setBootStage] = useState('INITIALIZING');
  const [screen, setScreen] = useState<AppScreen>('auth');
  const [saveData, setSaveData] = useState<PlayerSaveData>(() => loadLocalSave());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [bindModalOpen, setBindModalOpen] = useState(false);
  const [combatSettingsOpen, setCombatSettingsOpen] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  // Active combat run state
  const [runKey, setRunKey] = useState(1);
  const [waveTrigger, setWaveTrigger] = useState(0);
  const [runLevel, setRunLevel] = useState(1);
  const [activePerks, setActivePerks] = useState<ActiveRunPerkState>({ stacks: {} });
  const [pendingPerkToApply, setPendingPerkToApply] = useState<PerkId | null>(null);
  const [perkChoices, setPerkChoices] = useState<FieldPerkDefinition[] | null>(null);
  const [waveSummary, setWaveSummary] = useState<WaveClearSummary | null>(null);
  const [waveRouletteClaimed, setWaveRouletteClaimed] = useState<RouletteRewardOption | null>(null);
  const [waveBargainStatus, setWaveBargainStatus] = useState<'pending' | 'accepted' | 'declined'>('pending');
  const [runOverSummary, setRunOverSummary] = useState<RunOverSummary | null>(null);
  const [bonusAction, setBonusAction] = useState<{
    seq: number;
    type: 'heal' | 'bargain';
    ratio: number;
    perkId?: PerkId;
  } | null>(null);

  const saveRef = useRef(saveData);
  saveRef.current = saveData;

  const userRef = useRef(user);
  userRef.current = user;

  const syncTimerRef = useRef<number | null>(null);
  const bankedInRunRef = useRef({ kills: 0, credits: 0, parts: 0, gems: 0, xp: 0 });
  const bonusSeqRef = useRef(0);
  const runHighestBeforeRef = useRef(saveData.highestWave);

  // Sync audio & dynamic tactical soundtrack mode
  useEffect(() => {
    soundEngine.setEnabled(saveData.soundEnabled);
    if (!bootReady || !saveData.soundEnabled) {
      soundEngine.setMusicMode('off');
    } else if (screen === 'combat') {
      soundEngine.setMusicMode(waveSummary?.nextWaveIsBoss ? 'boss' : 'combat');
    } else {
      soundEngine.setMusicMode('lobby');
    }
  }, [bootReady, saveData.soundEnabled, screen, waveSummary?.nextWaveIsBoss]);

  // Preload & decode all maps, lobby art, gear PNGs, and fonts before entering game
  useEffect(() => {
    let cancelled = false;
    void preloadAllGameAssets((pct, stage) => {
      if (cancelled) return;
      setBootPercent(pct);
      setBootStage(stage);
    }).then(() => {
      if (cancelled) return;
      window.setTimeout(() => {
        if (!cancelled) setBootReady(true);
      }, 140);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    const res = await apiGetLeaderboard();
    if (res.ok) {
      setLeaderboard(res.entries);
    }
  }, []);

  const pushCloudSave = useCallback(async (data: PlayerSaveData) => {
    if (!userRef.current) return;
    setSyncStatus('syncing');
    const res = await apiSaveCloud(data);
    if (res.ok) {
      setSyncStatus('synced');
    } else {
      setSyncStatus('error');
    }
  }, []);

  const scheduleCloudSync = useCallback(
    (data: PlayerSaveData, immediate = false) => {
      if (!userRef.current) {
        setSyncStatus('offline');
        return;
      }
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      if (immediate) {
        void pushCloudSave(data);
      } else {
        setSyncStatus('syncing');
        syncTimerRef.current = window.setTimeout(() => {
          syncTimerRef.current = null;
          void pushCloudSave(saveRef.current);
        }, 700);
      }
    },
    [pushCloudSave]
  );

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  // Bootstrap existing session on mount
  useEffect(() => {
    let cancelled = false;
    const bootstrap = async () => {
      const hasToken = Boolean(getStoredToken());
      if (hasToken) setAuthLoading(true);
      const res = await apiGetMe();
      if (cancelled) return;
      setAuthLoading(false);

      if (res.ok && res.user) {
        setUser(res.user);
        const merged = syncDailyState(mergeRemoteAndLocalSave(saveRef.current, res.save ?? null));
        saveLocalSave(merged);
        setSaveData(merged);
        setSyncStatus('synced');
        setScreen('base');
        void refreshLeaderboard();
      } else {
        const synced = syncDailyState(saveRef.current);
        if (synced !== saveRef.current) {
          saveLocalSave(synced);
          setSaveData(synced);
        }
        setSyncStatus('offline');
        setScreen('base');
        void refreshLeaderboard();
      }
    };
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [refreshLeaderboard]);

  const commitSave = useCallback(
    (updater: (prev: PlayerSaveData) => PlayerSaveData, immediateSync = false) => {
      setSaveData((prev) => {
        const next: PlayerSaveData = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        saveLocalSave(next);
        scheduleCloudSync(next, immediateSync);
        return next;
      });
    },
    [scheduleCloudSync]
  );

  const handleUpdateSave = useCallback(
    (next: PlayerSaveData) => {
      const stamped: PlayerSaveData = {
        ...next,
        updatedAt: new Date().toISOString(),
      };
      saveLocalSave(stamped);
      setSaveData(stamped);
      scheduleCloudSync(stamped, false);
    },
    [scheduleCloudSync]
  );

  const handleLogin = useCallback(
    async (username: string, password: string) => {
      setAuthLoading(true);
      setAuthError(null);
      const res = await apiLogin(username, password);
      setAuthLoading(false);
      if (!res.ok || !res.user) {
        setAuthError(res.error || 'Authentication failed.');
        return;
      }
      setUser(res.user);
      const merged = syncDailyState(mergeRemoteAndLocalSave(saveRef.current, res.save ?? null));
      saveLocalSave(merged);
      setSaveData(merged);
      setSyncStatus('synced');
      setBindModalOpen(false);
      setScreen('base');
      void apiSaveCloud(merged);
      void refreshLeaderboard();
    },
    [refreshLeaderboard]
  );

  const handleRegister = useCallback(
    async (username: string, password: string) => {
      setAuthLoading(true);
      setAuthError(null);
      const currentLocal = saveRef.current;
      const res = await apiRegister(username, password, currentLocal);
      setAuthLoading(false);
      if (!res.ok || !res.user) {
        setAuthError(res.error || 'Registration failed.');
        return;
      }
      setUser(res.user);
      const merged = syncDailyState(mergeRemoteAndLocalSave(currentLocal, res.save ?? null));
      saveLocalSave(merged);
      setSaveData(merged);
      setSyncStatus('synced');
      setBindModalOpen(false);
      setScreen('base');
      void refreshLeaderboard();
    },
    [refreshLeaderboard]
  );

  const handleGuestContinue = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    setAuthError(null);
    setSyncStatus('offline');
    setScreen('base');
    void refreshLeaderboard();
  }, [refreshLeaderboard]);

  const handleLogout = useCallback(async () => {
    soundEngine.playUiClick();
    await apiLogout();
    clearLocalSave();
    const fresh = createDefaultSaveData();
    saveLocalSave(fresh);
    setSaveData(fresh);
    setUser(null);
    setSyncStatus('offline');
    setScreen('auth');
  }, []);

  const handleManualSync = useCallback(() => {
    if (!userRef.current) return;
    void pushCloudSave(saveRef.current);
    void refreshLeaderboard();
  }, [pushCloudSave, refreshLeaderboard]);

  const startFreshCombatRun = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    bankedInRunRef.current = { kills: 0, credits: 0, parts: 0, gems: 0, xp: 0 };
    runHighestBeforeRef.current = saveRef.current.highestWave;
    setRunLevel(1);
    setActivePerks({ stacks: {} });
    setPendingPerkToApply(null);
    setBonusAction(null);
    setPerkChoices(null);
    setWaveSummary(null);
    setWaveRouletteClaimed(null);
    setWaveBargainStatus('pending');
    setRunOverSummary(null);
    setWaveTrigger(0);
    setRunKey((k) => k + 1);
    setScreen('combat');
  }, []);

  const handleLevelUp = useCallback((choices: FieldPerkDefinition[]) => {
    setRunLevel((lvl) => lvl + 1);
    setPerkChoices(choices);
  }, []);

  const handleSelectPerk = useCallback((perkId: PerkId) => {
    soundEngine.playUiClick();
    setActivePerks((prev) => ({
      stacks: {
        ...prev.stacks,
        [perkId]: (prev.stacks[perkId] ?? 0) + 1,
      },
    }));
    setPendingPerkToApply(perkId);
    setPerkChoices(null);
  }, []);

  const handlePerkApplied = useCallback(() => {
    setPendingPerkToApply(null);
  }, []);

  const handleWaveClear = useCallback(
    (summary: WaveClearSummary) => {
      const gemsReward = summary.gemsReward ?? 0;
      bankedInRunRef.current.kills += summary.killsInWave;
      bankedInRunRef.current.credits += summary.creditsReward;
      bankedInRunRef.current.parts += summary.partsReward;
      bankedInRunRef.current.gems += gemsReward;
      bankedInRunRef.current.xp += summary.operatorXpReward;

      commitSave((prev) => {
        const withLoot = addLootToInventory(prev, summary.lootDrops);
        const synced = syncDailyState(withLoot.save);
        const withStats: PlayerSaveData = {
          ...synced,
          credits: synced.credits + summary.creditsReward + withLoot.overflowCredits,
          parts: synced.parts + summary.partsReward + withLoot.overflowParts,
          gems: (synced.gems ?? 0) + gemsReward,
          totalKills: synced.totalKills + summary.killsInWave,
          dailyKills: (synced.dailyKills ?? 0) + summary.killsInWave,
          dailyWaves: (synced.dailyWaves ?? 0) + 1,
          highestWave: Math.max(synced.highestWave, summary.wave),
        };
        return applyOperatorXp(withStats, summary.operatorXpReward);
      }, true);

      setWaveRouletteClaimed(null);
      setWaveBargainStatus('pending');
      setWaveSummary(summary);
      void refreshLeaderboard();
    },
    [commitSave, refreshLeaderboard]
  );

  const handleClaimRoulette = useCallback(
    (option: RouletteRewardOption) => {
      if (waveRouletteClaimed) return;
      setWaveRouletteClaimed(option);
      if (option.kind === 'credits_small' || option.kind === 'credits_jackpot') {
        const amt = option.amount ?? 0;
        if (amt > 0) {
          commitSave((prev) => ({ ...prev, credits: prev.credits + amt }), true);
        }
      } else if (option.kind === 'parts_cache') {
        const amt = option.amount ?? 0;
        if (amt > 0) {
          commitSave((prev) => ({ ...prev, parts: prev.parts + amt }), true);
        }
      } else if (option.kind === 'gear_drop' || option.kind === 'rare_gear_drop') {
        if (option.gear) {
          const drop = option.gear;
          commitSave((prev) => {
            const withLoot = addLootToInventory(prev, [drop]);
            return {
              ...withLoot.save,
              credits: withLoot.save.credits + withLoot.overflowCredits,
              parts: withLoot.save.parts + withLoot.overflowParts,
            };
          }, true);
        }
      } else if (option.kind === 'combat_heal') {
        bonusSeqRef.current += 1;
        setBonusAction({ seq: bonusSeqRef.current, type: 'heal', ratio: 0.35 });
      } else if (option.kind === 'free_perk' && option.perkId) {
        const perkId = option.perkId;
        setActivePerks((prev) => ({
          stacks: {
            ...prev.stacks,
            [perkId]: (prev.stacks[perkId] ?? 0) + 1,
          },
        }));
        setPendingPerkToApply(perkId);
      }
    },
    [commitSave, waveRouletteClaimed]
  );

  const handleAcceptBargain = useCallback(
    (offer: RiskBargainOffer) => {
      if (waveBargainStatus !== 'pending') return;
      setWaveBargainStatus('accepted');
      soundEngine.playJackpotChime();
      const perkId = offer.rewardPerkId;
      setActivePerks((prev) => ({
        stacks: {
          ...prev.stacks,
          [perkId]: (prev.stacks[perkId] ?? 0) + 1,
        },
      }));
      bonusSeqRef.current += 1;
      setBonusAction({
        seq: bonusSeqRef.current,
        type: 'bargain',
        ratio: offer.hpCostRatio,
        perkId,
      });
    },
    [waveBargainStatus]
  );

  const handleDeclineBargain = useCallback(() => {
    setWaveBargainStatus('declined');
  }, []);

  const handleDeployNextWave = useCallback(() => {
    soundEngine.playUiClick();
    setWaveSummary(null);
    setWaveTrigger((n) => n + 1);
  }, []);

  const handleRunOver = useCallback(
    (summary: RunOverSummary) => {
      const deltaKills = Math.max(0, summary.totalKills - bankedInRunRef.current.kills);
      const deltaCredits = Math.max(0, summary.creditsEarned - bankedInRunRef.current.credits);
      const deltaParts = Math.max(0, summary.partsEarned - bankedInRunRef.current.parts);
      const deltaGems = Math.max(0, (summary.gemsEarned ?? 0) - bankedInRunRef.current.gems);
      const deltaXp = Math.max(0, summary.operatorXpEarned - bankedInRunRef.current.xp);

      bankedInRunRef.current.kills += deltaKills;
      bankedInRunRef.current.credits += deltaCredits;
      bankedInRunRef.current.parts += deltaParts;
      bankedInRunRef.current.gems += deltaGems;
      bankedInRunRef.current.xp += deltaXp;

      const isNewRecord = summary.waveReached > runHighestBeforeRef.current;

      commitSave((prev) => {
        const synced = syncDailyState(prev);
        const updated: PlayerSaveData = {
          ...synced,
          credits: synced.credits + deltaCredits,
          parts: synced.parts + deltaParts,
          gems: (synced.gems ?? 0) + deltaGems,
          totalKills: synced.totalKills + deltaKills,
          dailyKills: (synced.dailyKills ?? 0) + deltaKills,
          totalRuns: synced.totalRuns + 1,
          highestWave: Math.max(synced.highestWave, summary.waveReached),
        };
        return applyOperatorXp(updated, deltaXp);
      }, true);

      setWaveSummary(null);
      setPerkChoices(null);
      setRunOverSummary({ ...summary, isNewRecord });
      void refreshLeaderboard();
    },
    [commitSave, refreshLeaderboard]
  );

  const handleRetreatToBase = useCallback(() => {
    soundEngine.playUiClick();
    setPerkChoices(null);
    setWaveSummary(null);
    setWaveRouletteClaimed(null);
    setWaveBargainStatus('pending');
    setRunOverSummary(null);
    setScreen('base');
    void refreshLeaderboard();
  }, [refreshLeaderboard]);

  const handleToggleSound = useCallback(() => {
    commitSave((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }), false);
  }, [commitSave]);

  const handleToggleCameraMode = useCallback(() => {
    soundEngine.playUiClick();
    commitSave(
      (prev) => ({
        ...prev,
        cameraMode: prev.cameraMode === 'archero' ? 'tactical' : 'archero',
      }),
      false
    );
  }, [commitSave]);

  const combatPaused = Boolean(perkChoices || waveSummary || runOverSummary || combatSettingsOpen);

  return (
    <div className="w-full h-[100dvh] bg-[#07090a] flex items-center justify-center overflow-hidden select-none">
      {/* Full-bleed edge-to-edge on mobile/iPhone; centered 9:16 bezel on desktop/tablet */}
      <div className="relative w-full md:max-w-[480px] h-full md:h-[min(100dvh,880px)] md:border-x md:border-y md:border-[#2a3134] bg-[#111415] md:shadow-[0_0_60px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col">
        {!bootReady && <LoadingScreen percent={bootPercent} stage={bootStage} />}

        {bootReady && screen === 'auth' && (
          <TacticalTerminalAuth
            mode="fullscreen"
            loading={authLoading}
            error={authError}
            language={saveData.language}
            onChangeLanguage={(language) => commitSave((prev) => ({ ...prev, language }), false)}
            onLogin={handleLogin}
            onRegister={handleRegister}
            onGuestContinue={handleGuestContinue}
          />
        )}

        {bootReady && screen === 'base' && (
          <BaseCamp
            saveData={saveData}
            user={user}
            syncStatus={syncStatus}
            leaderboard={leaderboard}
            onUpdateSave={handleUpdateSave}
            onDeploy={startFreshCombatRun}
            onOpenBindAccount={() => {
              setAuthError(null);
              setBindModalOpen(true);
            }}
            onLogout={handleLogout}
            onManualSync={handleManualSync}
          />
        )}

        {screen === 'combat' && (
          <div className="relative w-full h-full flex-1 overflow-hidden">
            <CombatCanvas
              key={runKey}
              saveData={saveData}
              waveTrigger={waveTrigger}
              paused={combatPaused}
              activePerks={activePerks}
              pendingPerkToApply={pendingPerkToApply}
              bonusAction={bonusAction}
              onPerkApplied={handlePerkApplied}
              onLevelUp={handleLevelUp}
              onWaveClear={handleWaveClear}
              onRunOver={handleRunOver}
              onRetreatToBase={handleRetreatToBase}
              onToggleSound={handleToggleSound}
              cameraMode={saveData.cameraMode}
              onToggleCameraMode={handleToggleCameraMode}
              onOpenSettings={() => {
                soundEngine.playUiClick();
                setCombatSettingsOpen(true);
              }}
            />

            {perkChoices && (
              <PerkModal
                choices={perkChoices}
                activePerks={activePerks}
                runLevel={runLevel}
                language={saveData.language}
                onSelect={handleSelectPerk}
              />
            )}

            {waveSummary && (
              <WaveClearModal
                summary={waveSummary}
                claimedRoulette={waveRouletteClaimed}
                bargainStatus={waveBargainStatus}
                language={saveData.language}
                onNextWave={handleDeployNextWave}
                onClaimRoulette={handleClaimRoulette}
                onAcceptBargain={handleAcceptBargain}
                onDeclineBargain={handleDeclineBargain}
              />
            )}

            {runOverSummary && (
              <RunOverModal
                summary={runOverSummary}
                language={saveData.language}
                onReturnBase={handleRetreatToBase}
                onRedeploy={startFreshCombatRun}
              />
            )}

            {combatSettingsOpen && (
              <SettingsModal
                saveData={saveData}
                onUpdateSave={handleUpdateSave}
                onClose={() => setCombatSettingsOpen(false)}
                inCombat
                isAdmin={user?.username?.toLowerCase() === 'mutesonix'}
                onRetreatToBase={handleRetreatToBase}
              />
            )}
          </div>
        )}

        {bindModalOpen && (
          <TacticalTerminalAuth
            mode="bindModal"
            loading={authLoading}
            error={authError}
            language={saveData.language}
            onChangeLanguage={(language) => commitSave((prev) => ({ ...prev, language }), false)}
            onLogin={handleLogin}
            onRegister={handleRegister}
            onClose={() => setBindModalOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
