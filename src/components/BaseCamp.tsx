import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CloudOff,
  Coins,
  Cpu,
  Crosshair,
  Gem,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Medal,
  Play,
  RefreshCw,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  GEAR_META,
  OPERATION_MILESTONES,
  SECTORS,
  TALENT_DEFS,
  TIER_STYLES,
  computeOperatorStats,
  getOperatorDef,
  getOperatorXpForLevel,
  getTalentBonusLabel,
  getTalentRollCost,
  isSectorUnlocked,
} from '../data/gameData';
import { soundEngine } from '../engine/sound';
import { translate } from '../i18n/translations';
import type { AuthUser, LeaderboardEntry } from '../types/api';
import type {
  CameraMode,
  GearItem,
  GraphicsQuality,
  OperationMilestoneDef,
  PlayerSaveData,
  TalentId,
} from '../types/game';
import {
  claimOperationMilestone,
  countAvailableMerges,
  countClaimableDailyOps,
  countClaimableMilestones,
  getMilestoneProgress,
  rollRandomTalentUpgrade,
} from '../utils/storage';
import { AlienCodexModal } from './AlienCodexModal';
import { ArmoryModal } from './ArmoryModal';
import { DailyOpsModal } from './DailyOpsModal';
import { GearTile } from './GearTile';
import { LobbyBackdrop3D } from './LobbyBackdrop3D';
import { SettingsModal } from './SettingsModal';
import { ShopPanel } from './ShopPanel';

export interface BaseCampProps {
  saveData: PlayerSaveData;
  user: AuthUser | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
  leaderboard: LeaderboardEntry[];
  onUpdateSave: (next: PlayerSaveData) => void;
  onDeploy: () => void;
  onOpenBindAccount: () => void;
  onLogout: () => void;
  onManualSync: () => void;
}

type BaseTab = 'shop' | 'gear' | 'play' | 'talents' | 'ops';

function TalentSvgIcon({ id, color }: { id: TalentId; color: string }) {
  const common = {
    viewBox: '0 0 24 24',
    className: 'w-6 h-6 shrink-0',
    fill: 'none',
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (id) {
    case 'strength':
      return (
        <svg {...common}>
          <path d="M14.5 4.5L19.5 9.5L9 20H4V15L14.5 4.5Z" fill={color} fillOpacity="0.16" />
          <path d="M12 7L17 12" />
        </svg>
      );
    case 'vitality':
      return (
        <svg {...common}>
          <path
            d="M12 20.5C12 20.5 4 15.2 4 9.5C4 6.5 6.3 4.5 8.8 4.5C10.5 4.5 11.5 5.4 12 6.4C12.5 5.4 13.5 4.5 15.2 4.5C17.7 4.5 20 6.5 20 9.5C20 15.2 12 20.5 12 20.5Z"
            fill={color}
            fillOpacity="0.18"
          />
          <path d="M12 9V14M9.5 11.5H14.5" />
        </svg>
      );
    case 'recover':
      return (
        <svg {...common}>
          <rect x="4" y="5" width="16" height="14" rx="2" fill={color} fillOpacity="0.14" />
          <path d="M12 8.5V15.5M8.5 12H15.5" />
        </svg>
      );
    case 'iron_bulwark':
      return (
        <svg {...common}>
          <path
            d="M12 3L19 6.5V12.5C19 16.8 15.8 19.9 12 21.5C8.2 19.9 5 16.8 5 12.5V6.5L12 3Z"
            fill={color}
            fillOpacity="0.16"
          />
          <path d="M12 7.5V16.5" />
        </svg>
      );
    case 'agile':
      return (
        <svg {...common}>
          <path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z" fill={color} fillOpacity="0.18" />
        </svg>
      );
    case 'precision':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7" fill={color} fillOpacity="0.12" />
          <circle cx="12" cy="12" r="2.2" fill={color} />
          <path d="M12 2.5V5.5M12 18.5V21.5M2.5 12H5.5M18.5 12H21.5" />
        </svg>
      );
    case 'armor_pierce':
      return (
        <svg {...common}>
          <path d="M4 18L19 5" />
          <path d="M13 5H19V11" />
          <path d="M7 9L15 17" strokeOpacity="0.55" />
        </svg>
      );
    case 'gear_mastery':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3.5" fill={color} fillOpacity="0.18" />
          <path d="M12 3V5.5M12 18.5V21M3 12H5.5M18.5 12H21M5.6 5.6L7.4 7.4M16.6 16.6L18.4 18.4M18.4 5.6L16.6 7.4M7.4 16.6L5.6 18.4" />
        </svg>
      );
    case 'combat_insight':
      return (
        <svg {...common}>
          <path d="M4 15C6.5 10 10 7.5 15 6.5L19.5 5.5L18.5 10C17.5 15 15 18 10 20" fill={color} fillOpacity="0.14" />
          <path d="M5 19L11 13" />
        </svg>
      );
  }
}

export const BaseCamp: React.FC<BaseCampProps> = ({
  saveData,
  user,
  syncStatus,
  leaderboard,
  onUpdateSave,
  onDeploy,
  onOpenBindAccount,
  onLogout,
  onManualSync,
}) => {
  const lang = saveData.language ?? 'en';
  const [activeTab, setActiveTab] = useState<BaseTab>('play');
  const [lastUpgradedTalent, setLastUpgradedTalent] = useState<TalentId | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [dailyOpsOpen, setDailyOpsOpen] = useState(false);
  const [cutoutFailed, setCutoutFailed] = useState<Record<string, boolean>>({});
  const [backdropFallback, setBackdropFallback] = useState<Record<number, boolean>>({});
  const [opsToast, setOpsToast] = useState<string | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const opsToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      if (opsToastTimerRef.current !== null) window.clearTimeout(opsToastTimerRef.current);
    };
  }, []);

  const stats = useMemo(() => computeOperatorStats(saveData), [saveData]);
  const operatorDef = useMemo(
    () => getOperatorDef(saveData.selectedOperator),
    [saveData.selectedOperator]
  );
  const sector = SECTORS[saveData.selectedSector] ?? SECTORS[0];
  const sectorUnlocked = isSectorUnlocked(sector.id, saveData.highestWave);
  const activeSectorBackdrop = backdropFallback[sector.id] ? sector.mapUrl : sector.backdropUrl;
  const cutoutUnavailable = Boolean(cutoutFailed[operatorDef.id]);
  const claimableDailyOps = useMemo(() => countClaimableDailyOps(saveData), [saveData]);
  const heroUnlocked = saveData.highestWave >= 5;
  const difficultyMode = saveData.difficultyMode ?? 'normal';

  const xpNeeded = getOperatorXpForLevel(saveData.operatorLevel);
  const xpPct = Math.min(100, Math.round((saveData.operatorXp / Math.max(1, xpNeeded)) * 100));

  const mergeCount = useMemo(() => countAvailableMerges(saveData), [saveData]);
  const claimableMilestones = useMemo(() => countClaimableMilestones(saveData), [saveData]);

  const talentRollCost = getTalentRollCost(saveData.talentUpgradeCount);
  const allTalentsMaxed = useMemo(
    () => TALENT_DEFS.every((t) => (saveData.talents[t.id] ?? 0) >= t.maxLevel),
    [saveData.talents]
  );
  const canAffordTalentRoll = !allTalentsMaxed && saveData.credits >= talentRollCost;
  const totalTalentLevels = useMemo(
    () => TALENT_DEFS.reduce((acc, t) => acc + (saveData.talents[t.id] ?? 0), 0),
    [saveData.talents]
  );

  const starterReady =
    !saveData.purchasedPacks.includes('starter_vanguard') && saveData.gems >= 60;

  const weaponMeta = GEAR_META[stats.weaponKind];
  const weaponTierStyle = TIER_STYLES[stats.weaponTier];

  const backdropWeaponKind: 'pistol' | 'rifle' | 'shotgun' | 'railgun' =
    stats.weaponKind === 'pistol' ||
    stats.weaponKind === 'rifle' ||
    stats.weaponKind === 'shotgun' ||
    stats.weaponKind === 'railgun'
      ? stats.weaponKind
      : 'rifle';

  const handleCycleSector = (delta: -1 | 1) => {
    soundEngine.playUiClick();
    const nextIdx = (saveData.selectedSector + delta + SECTORS.length) % SECTORS.length;
    onUpdateSave({
      ...saveData,
      selectedSector: nextIdx,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRollTalent = () => {
    if (!canAffordTalentRoll) {
      soundEngine.playUiClick();
      return;
    }
    const res = rollRandomTalentUpgrade(saveData);
    if (!res) return;
    onUpdateSave({
      ...res.save,
      updatedAt: new Date().toISOString(),
    });
    soundEngine.playJackpotChime();
    setLastUpgradedTalent(res.upgradedTalent);
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      setLastUpgradedTalent(null);
    }, 1700);
  };

  const handleClaimMilestone = (def: OperationMilestoneDef) => {
    const progress = getMilestoneProgress(saveData, def);
    if (!progress.completed || progress.claimed) return;
    const next = claimOperationMilestone(saveData, def.id);
    onUpdateSave(next);
    soundEngine.playCratePickup();
    const gemsPart = def.rewardGems ? ` · +${def.rewardGems} GEMS` : '';
    const gearPart = def.rewardGear
      ? ` · +${GEAR_META[def.rewardGear.kind].code}`
      : '';
    setOpsToast(`+${def.rewardCredits} CR · +${def.rewardParts} PT${gemsPart}${gearPart}`);
    if (opsToastTimerRef.current !== null) window.clearTimeout(opsToastTimerRef.current);
    opsToastTimerRef.current = window.setTimeout(() => setOpsToast(null), 2600);
  };

  const handleToggleSound = () => {
    soundEngine.playUiClick();
    onUpdateSave({
      ...saveData,
      soundEnabled: !saveData.soundEnabled,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSetCameraMode = (cameraMode: CameraMode) => {
    if (saveData.cameraMode === cameraMode) return;
    soundEngine.playUiClick();
    onUpdateSave({
      ...saveData,
      cameraMode,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSetGraphicsQuality = (graphicsQuality: GraphicsQuality) => {
    if (saveData.graphicsQuality === graphicsQuality) return;
    soundEngine.playUiClick();
    onUpdateSave({
      ...saveData,
      graphicsQuality,
      updatedAt: new Date().toISOString(),
    });
  };

  const switchTab = (tab: BaseTab) => {
    if (activeTab !== tab) {
      soundEngine.playUiClick();
      setActiveTab(tab);
    }
  };

  const renderSyncIcon = () => {
    if (!user) {
      return <Link2 className="w-3.5 h-3.5 text-[#ffd966] shrink-0" />;
    }
    if (syncStatus === 'syncing') {
      return <Loader2 className="w-3.5 h-3.5 text-[#ffd966] animate-spin shrink-0" />;
    }
    if (syncStatus === 'error') {
      return <RefreshCw className="w-3.5 h-3.5 text-[#eb7d6a] shrink-0" />;
    }
    if (syncStatus === 'offline') {
      return <CloudOff className="w-3.5 h-3.5 text-white/45 shrink-0" />;
    }
    return (
      <span className="w-2 h-2 rounded-full bg-[#c9df42] shadow-[0_0_8px_rgba(201,223,66,0.9)] shrink-0" />
    );
  };

  return (
    <div
      className="relative w-full md:max-w-[480px] h-full mx-auto flex flex-col text-[#eceee9] md:border-x md:border-white/10 overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(ellipse 92% 62% at 68% 20%, #242d22 0%, #111618 54%, #090b0c 100%)',
      }}
    >
      {/* Full-Bleed Live Snow-Ash Sector Backdrop + Operator Dicut Cutout */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <LobbyBackdrop3D
          weaponKind={backdropWeaponKind}
          hasDrone={saveData.equipped.support?.kind === 'drone'}
          mode="lobby"
          portraitSrc={activeTab === 'play' ? activeSectorBackdrop : operatorDef.portraitPath}
          graphicsQuality={saveData.graphicsQuality}
          className="absolute inset-0 w-full h-full"
        />
        {/* Pre-probe sector backdrop URL for smooth fallback */}
        {activeTab === 'play' && !backdropFallback[sector.id] && (
          <img
            src={sector.backdropUrl}
            alt=""
            className="hidden"
            onError={() => setBackdropFallback((prev) => ({ ...prev, [sector.id]: true }))}
          />
        )}

        {/* Standing Operator Cutout layered IN FRONT of the selected Sector Map */}
        {activeTab === 'play' && (
          <div className="absolute inset-x-0 top-[82px] bottom-[84px] flex items-end justify-center overflow-hidden">
            {!cutoutUnavailable ? (
              <img
                src={operatorDef.cutoutPath}
                alt={operatorDef.callsign}
                className="h-[88%] max-h-[510px] w-auto object-contain drop-shadow-[0_14px_32px_rgba(0,0,0,0.88)] select-none"
                onError={() => setCutoutFailed((prev) => ({ ...prev, [operatorDef.id]: true }))}
              />
            ) : (
              <img
                src={operatorDef.portraitPath}
                alt={operatorDef.callsign}
                className="h-full w-full object-cover object-top opacity-70 mix-blend-lighten"
              />
            )}
          </div>
        )}

        {/* Atmospheric Scrim */}
        <div
          className="absolute inset-0"
          style={{
            background:
              activeTab === 'play'
                ? 'linear-gradient(180deg, rgba(9,13,15,0.68) 0%, rgba(10,13,15,0.12) 22%, rgba(10,13,15,0.18) 56%, rgba(8,11,12,0.86) 80%, rgba(7,9,10,0.96) 100%)'
                : 'linear-gradient(180deg, rgba(9,13,15,0.82) 0%, rgba(10,13,15,0.72) 45%, rgba(8,11,12,0.94) 100%)',
          }}
        />
        <div className="absolute inset-0 cod-olive-wash" />

        {activeTab !== 'play' && (
          <div className="absolute inset-0 bg-[#0d1113]/68 backdrop-blur-[3px] transition-opacity" />
        )}
      </div>

      {/* ==================== TOP GLOBAL RESOURCE BAR ==================== */}
      <header className="relative z-20 shrink-0 safe-pt px-2.5 pb-2 bg-[#0d1113]/72 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2">
        {/* Left: [LV.X] Badge + Slim XP Progress Bar */}
        <div
          className="flex items-center gap-1.5 min-w-0 shrink-0"
          title={`Level ${saveData.operatorLevel} — ${saveData.operatorXp}/${xpNeeded} XP`}
        >
          <div className="px-2 py-1 rounded-[2px] bg-[#c9df42]/16 border border-[#c9df42]/55 flex flex-col items-center justify-center min-w-[48px]">
            <span className="font-mono-tac text-[10.5px] font-extrabold text-[#dff266] leading-none tracking-wider">
              LV.{saveData.operatorLevel}
            </span>
            <div className="w-full h-[3px] mt-1 bg-black/65 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#c9df42] transition-all duration-300 ease-out"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: 3 Compact Resource Pills (CR, GEMS, PT) */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => switchTab('shop')}
            title="Credits"
            className="cod-pill hover:border-[#e3b330]/55 rounded-full px-2 py-1 inline-flex items-center gap-1 font-mono-tac text-[11px] font-extrabold text-[#ffd966] cursor-pointer transition-colors"
          >
            <Coins className="w-3 h-3 text-[#e3b330] shrink-0" />
            <span>{saveData.credits}</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('shop')}
            title="Gems"
            className="cod-pill hover:border-[#5eead4]/55 rounded-full px-2 py-1 inline-flex items-center gap-1 font-mono-tac text-[11px] font-extrabold text-[#5eead4] cursor-pointer transition-colors"
          >
            <Gem className="w-3 h-3 text-[#34d399] shrink-0" />
            <span>{saveData.gems}</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('gear')}
            title="Tech Parts"
            className="cod-pill hover:border-[#7ec8ff]/55 rounded-full px-2 py-1 inline-flex items-center gap-1 font-mono-tac text-[11px] font-extrabold text-[#b8d4e8] cursor-pointer transition-colors"
          >
            <Wrench className="w-3 h-3 text-[#7ec8ff] shrink-0" />
            <span>{saveData.parts}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              setSettingsOpen(true);
            }}
            aria-label="Open Settings"
            title="Settings (Audio / Pixel / Graphics / Camera)"
            className="cod-pill vz-press hover:border-[#c9df42]/60 rounded-full w-7 h-7 inline-flex items-center justify-center text-white/80 hover:text-[#c9df42] cursor-pointer transition-colors shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ==================== MAIN CONTENT AREA ==================== */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden">
        <div key={activeTab} className="vz-enter flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* ---------- PLAY TAB (DEFAULT, ARCHERO SCREEN 1) ---------- */}
          {activeTab === 'play' && (
            <div className="flex-1 min-h-0 flex flex-col justify-between px-3 pt-3 pb-3">
              {/* Top Sector Selector Bar */}
              <div className="flex flex-col items-center gap-1">
                <div className="w-full max-w-[340px] cod-glass rounded-[3px] px-1.5 py-1.5 flex items-center justify-between gap-2 border-white/15">
                  <button
                    type="button"
                    onClick={() => handleCycleSector(-1)}
                    aria-label="Previous sector"
                    className="vz-press w-8 h-8 rounded-[2px] bg-black/45 hover:bg-white/10 border border-white/12 flex items-center justify-center text-white/80 hover:text-[#c9df42] cursor-pointer transition-colors shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="min-w-0 flex-1 text-center">
                    <div className="font-display-tac text-[17px] font-extrabold uppercase tracking-[0.12em] text-white leading-none truncate flex items-center justify-center gap-1.5">
                      {!sectorUnlocked && <Lock className="w-3.5 h-3.5 text-[#ff8d7a] shrink-0" />}
                      <span>
                        {sector.code} · {sector.name}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCycleSector(1)}
                    aria-label="Next sector"
                    className="vz-press w-8 h-8 rounded-[2px] bg-black/45 hover:bg-white/10 border border-white/12 flex items-center justify-center text-white/80 hover:text-[#c9df42] cursor-pointer transition-colors shrink-0"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-black/50 border border-white/10 font-mono-tac text-[10px] font-bold text-[#c9df42] tracking-wider uppercase">
                    <span>{translate(lang, 'play_best_wave')}: {saveData.highestWave}</span>
                    <span className="text-white/25">·</span>
                    <span className="text-white/70">{saveData.totalKills} {translate(lang, 'play_kills')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiClick();
                      setCodexOpen(true);
                    }}
                    className="vz-press inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/60 hover:bg-white/12 border border-white/15 font-mono-tac text-[9.5px] font-extrabold text-white/85 hover:text-[#c9df42] uppercase cursor-pointer transition-colors"
                  >
                    <BookOpen className="w-3 h-3 text-[#c9df42] shrink-0" />
                    <span>{translate(lang, 'play_index')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiClick();
                      setDailyOpsOpen(true);
                    }}
                    className="vz-press relative inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/60 hover:bg-white/12 border border-[#ffd966]/35 font-mono-tac text-[9.5px] font-extrabold text-[#ffd966] hover:text-[#ffe899] uppercase cursor-pointer transition-colors"
                  >
                    <CalendarCheck className="w-3 h-3 shrink-0" />
                    <span>DAILY</span>
                    {claimableDailyOps > 0 && (
                      <span className="ml-0.5 min-w-[14px] h-[14px] px-1 rounded-full bg-[#ffd966] text-[#0c100a] font-mono-tac text-[8.5px] font-extrabold flex items-center justify-center leading-none shadow-[0_0_8px_rgba(255,217,102,0.9)]">
                        {claimableDailyOps}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Center Open Hero Area */}
              <div className="flex-1 min-h-0 flex flex-col items-center justify-end pb-3 pointer-events-none gap-2">
                {!sectorUnlocked && (
                  <div className="cod-glass-dark px-3 py-1.5 rounded-[3px] border border-[#d94c3d]/60 bg-[#24100f]/85 flex items-center gap-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.75)]">
                    <Lock className="w-3.5 h-3.5 text-[#ff8d7a] shrink-0" />
                    <span className="font-mono-tac text-[10px] font-extrabold text-[#ffb4ac] uppercase tracking-wider">
                      {translate(lang, 'play_clear_wave', { w: sector.unlockWave })}
                    </span>
                  </div>
                )}
                <div className="pointer-events-auto cod-pill rounded-[3px] px-3 py-1.5 flex items-center gap-2.5 border-white/15 shadow-[0_8px_24px_rgba(0,0,0,0.55)]">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: operatorDef.accentColor,
                      boxShadow: `0 0 8px ${operatorDef.accentColor}`,
                    }}
                  />
                  <span className="font-display-tac text-[15px] font-extrabold uppercase tracking-[0.12em] text-white leading-none">
                    {operatorDef.callsign}
                  </span>
                  <span className="text-white/25 text-xs">|</span>
                  <button
                    type="button"
                    onClick={() => switchTab('gear')}
                    className="inline-flex items-center gap-1.5 cursor-pointer group"
                  >
                    <span
                      className="font-mono-tac text-[9.5px] font-extrabold px-1.5 py-[2px] rounded-[1px] leading-none uppercase border"
                      style={{
                        backgroundColor: weaponTierStyle.badgeBg,
                        borderColor: weaponTierStyle.borderColor,
                        color: weaponTierStyle.textColor,
                      }}
                    >
                      {weaponTierStyle.mkLabel}
                    </span>
                    <span className="font-mono-tac text-[10.5px] font-bold text-white/85 group-hover:text-[#c9df42] uppercase transition-colors">
                      {weaponMeta.shortName}
                    </span>
                  </button>
                </div>
              </div>

              {/* Bottom Difficulty Toggle + Bold Chartreuse PLAY CTA */}
              <div className="shrink-0 w-full max-w-[340px] mx-auto flex flex-col gap-1.5">
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[3px] bg-black/65 border border-white/12">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playUiClick();
                      onUpdateSave({ ...saveData, difficultyMode: 'normal' });
                    }}
                    className={[
                      'vz-press py-1 px-2 rounded-[2px] font-mono-tac text-[10px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors',
                      difficultyMode === 'normal'
                        ? 'bg-[#c9df42] text-[#0c100a]'
                        : 'text-white/60 hover:text-white',
                    ].join(' ')}
                  >
                    NORMAL
                  </button>
                  <button
                    type="button"
                    disabled={!heroUnlocked}
                    onClick={() => {
                      if (!heroUnlocked) return;
                      soundEngine.playUiClick();
                      onUpdateSave({ ...saveData, difficultyMode: 'hero' });
                    }}
                    className={[
                      'vz-press py-1 px-2 rounded-[2px] font-mono-tac text-[10px] font-extrabold uppercase tracking-wider transition-colors flex items-center justify-center gap-1',
                      !heroUnlocked
                        ? 'text-white/35 cursor-not-allowed'
                        : difficultyMode === 'hero'
                          ? 'bg-[#e37364] text-[#0c100a] shadow-[0_0_12px_rgba(227,115,100,0.4)] cursor-pointer'
                          : 'text-[#ff9c8f]/80 hover:text-[#ff9c8f] cursor-pointer',
                    ].join(' ')}
                  >
                    {!heroUnlocked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                    <span>HERO (2× LOOT){!heroUnlocked ? ' · W5' : ''}</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!sectorUnlocked}
                  onClick={onDeploy}
                  className={[
                    'vz-press w-full py-3.5 px-5 font-display-tac text-[21px] font-extrabold tracking-[0.18em] uppercase rounded-[3px] flex items-center justify-center gap-2.5 transition-all',
                    sectorUnlocked
                      ? 'vz-btn-sheen bg-[#c9df42] hover:bg-[#d8ee52] active:bg-[#b8ce34] text-[#0c100a] shadow-[0_0_28px_rgba(201,223,66,0.38)] cursor-pointer'
                      : 'bg-white/10 border border-white/15 text-white/45 cursor-not-allowed',
                  ].join(' ')}
                >
                  {sectorUnlocked ? (
                    <>
                      <Play className="w-5 h-5 fill-current shrink-0" />
                      <span className="leading-none">{translate(lang, 'play_cta')}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 shrink-0" />
                      <span className="leading-none">{translate(lang, 'play_locked')} · W{sector.unlockWave}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* ---------- GEAR TAB (ARCHERO SCREEN 3) ---------- */}
          {activeTab === 'gear' && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <ArmoryModal
                save={saveData}
                onUpdateSave={onUpdateSave}
                embedded
              />
            </div>
          )}

          {/* ---------- SHOP TAB (ARCHERO SCREEN 5) ---------- */}
          {activeTab === 'shop' && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <ShopPanel
                save={saveData}
                onUpdateSave={onUpdateSave}
                onOpenArmory={() => setActiveTab('gear')}
              />
            </div>
          )}

          {/* ---------- TALENTS TAB (ARCHERO SCREEN 7 — 3×3 GRID) ---------- */}
          {activeTab === 'talents' && (
            <div className="flex-1 min-h-0 flex flex-col px-2.5 pt-2.5 pb-2.5 gap-2.5 overflow-hidden">
              <div className="flex items-center justify-between shrink-0 px-0.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#c9df42]" />
                  <h2 className="font-display-tac text-[18px] font-extrabold uppercase tracking-[0.12em] text-white leading-none truncate">
                    {translate(lang, 'talents_title')}
                  </h2>
                </div>
                <span className="cod-pill px-2 py-0.5 rounded-full font-mono-tac text-[10px] font-bold text-[#c9df42] shrink-0">
                  {translate(lang, 'talents_total_lv')} {totalTalentLevels}
                </span>
              </div>

              {/* Upgrade Confirmation Banner */}
              {lastUpgradedTalent && (() => {
                const upgradedDef = TALENT_DEFS.find((t) => t.id === lastUpgradedTalent);
                if (!upgradedDef) return null;
                const newLvl = saveData.talents[upgradedDef.id] ?? 0;
                return (
                  <div
                    className="vz-chatter-in shrink-0 px-2.5 py-1.5 rounded-[3px] border bg-[#c9df42]/14 border-[#c9df42]/60 font-mono-tac text-[10.5px] font-extrabold text-[#e4f56c] tracking-wide truncate"
                  >
                    ▲ {upgradedDef.name} → LV.{newLvl} ({getTalentBonusLabel(upgradedDef.id, newLvl)})
                  </div>
                );
              })()}

              {/* 3×3 Grid of all 9 TALENT_DEFS */}
              <div className="flex-1 min-h-0 overflow-y-auto tac-scroll">
                <div className="grid grid-cols-3 gap-2">
                  {TALENT_DEFS.map((def) => {
                    const lvl = saveData.talents[def.id] ?? 0;
                    const maxed = lvl >= def.maxLevel;
                    const isFlashing = lastUpgradedTalent === def.id;
                    const pct = Math.min(100, Math.round((lvl / Math.max(1, def.maxLevel)) * 100));

                    return (
                      <div
                        key={def.id}
                        className={[
                          'relative cod-glass rounded-[3px] p-2 flex flex-col items-center justify-between text-center gap-1 min-h-[118px] transition-all duration-300',
                          isFlashing
                            ? 'scale-[1.03] z-10'
                            : lvl > 0
                              ? 'border-white/20'
                              : 'border-white/10 opacity-85',
                        ].join(' ')}
                        style={
                          isFlashing
                            ? {
                                borderColor: '#c9df42',
                                boxShadow:
                                  '0 0 24px rgba(201,223,66,0.55), inset 0 0 18px rgba(201,223,66,0.22)',
                              }
                            : lvl > 0
                              ? { borderColor: `${def.accent}55` }
                              : undefined
                        }
                      >
                        {isFlashing && (
                          <span className="absolute -top-1.5 right-1 px-1.5 py-[1px] rounded-[2px] bg-[#c9df42] text-[#0c100a] font-mono-tac text-[9px] font-extrabold leading-none animate-bounce">
                            +1
                          </span>
                        )}

                        <div
                          className="w-9 h-9 rounded-[3px] flex items-center justify-center border"
                          style={{
                            backgroundColor: `${def.accent}18`,
                            borderColor: `${def.accent}45`,
                          }}
                        >
                          <TalentSvgIcon id={def.id} color={def.accent} />
                        </div>

                        <div className="w-full min-w-0">
                          <div className="font-display-tac text-[12.5px] font-extrabold uppercase tracking-wide text-white leading-tight truncate">
                            {def.name}
                          </div>
                          <div
                            className={[
                              'font-mono-tac text-[9.5px] font-bold leading-tight truncate mt-0.5',
                              lvl === 0 ? 'text-white/45' : '',
                            ].join(' ')}
                            style={lvl > 0 ? { color: def.accent } : undefined}
                          >
                            {lvl > 0 ? getTalentBonusLabel(def.id, lvl) : def.shortStat}
                          </div>
                        </div>

                        {/* Crisp Level Progress Bar */}
                        <div className="w-full h-1.5 bg-black/60 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300 ease-out"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: def.accent,
                            }}
                          />
                        </div>

                        <span
                          className={[
                            'w-full py-0.5 rounded-[2px] font-mono-tac text-[9px] font-extrabold leading-none',
                            maxed
                              ? 'bg-[#e3b330]/25 text-[#ffd966]'
                              : lvl > 0
                                ? 'bg-black/55 text-white/90'
                                : 'bg-black/40 text-white/45',
                          ].join(' ')}
                        >
                          {maxed ? `MAX · LV.${lvl}` : `LV.${lvl}/${def.maxLevel}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Single Random Talent Upgrade CTA */}
              <div className="shrink-0 pt-1">
                <button
                  type="button"
                  onClick={handleRollTalent}
                  disabled={!canAffordTalentRoll}
                  className={[
                    'vz-press w-full py-3 px-4 rounded-[3px] border font-display-tac text-[17px] font-extrabold tracking-[0.14em] uppercase flex items-center justify-center gap-2 transition-all',
                    canAffordTalentRoll
                      ? 'vz-btn-sheen bg-[#c9df42] hover:bg-[#d8ee52] border-[#e5f870] text-[#0c100a] shadow-[0_0_22px_rgba(201,223,66,0.34)] cursor-pointer'
                      : 'bg-white/[0.05] border-white/12 text-white/35 cursor-not-allowed',
                  ].join(' ')}
                >
                  {allTalentsMaxed ? (
                    <span>{translate(lang, 'talents_maxed')}</span>
                  ) : !canAffordTalentRoll ? (
                    <>
                      <Zap className="w-4 h-4 shrink-0" />
                      <span>{translate(lang, 'talents_need_cr', { n: talentRollCost })}</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 shrink-0" />
                      <span>{translate(lang, 'talents_upgrade')} ·</span>
                      <Coins className="w-4 h-4 shrink-0" />
                      <span>{talentRollCost} CR</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* ---------- OPS TAB (MILESTONES + LEADERBOARD + SYSTEM/CLOUD) ---------- */}
          {activeTab === 'ops' && (
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden tac-scroll px-2.5 pt-2.5 pb-4 flex flex-col gap-3">
              {opsToast && (
                <div className="vz-chatter-in px-2.5 py-1.5 rounded-[2px] bg-[#c9df42]/16 border border-[#c9df42]/50 font-mono-tac text-[10.5px] font-bold text-[#dff266] truncate shrink-0">
                  ▸ CLAIMED: {opsToast}
                </div>
              )}

              {/* System & Cloud Account Card */}
              <section className="cod-glass rounded-[3px] p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {renderSyncIcon()}
                    <div className="min-w-0">
                      <div className="font-display-tac text-[15px] font-extrabold uppercase text-white leading-none truncate">
                        {user?.username ?? translate(lang, 'ops_guest')}
                      </div>
                      <div className="font-mono-tac text-[9.5px] text-white/50 uppercase mt-0.5 truncate">
                        {!user
                          ? translate(lang, 'ops_guest')
                          : syncStatus === 'synced'
                            ? translate(lang, 'ops_cloud_active')
                            : syncStatus === 'syncing'
                              ? 'SYNCING...'
                              : syncStatus === 'error'
                                ? 'SYNC ERROR'
                                : 'OFFLINE'}
                      </div>
                    </div>
                  </div>

                  {/* Audio Toggle */}
                  <button
                    type="button"
                    onClick={handleToggleSound}
                    className={[
                      'vz-press px-2.5 py-1.5 rounded-[2px] border font-mono-tac text-[10px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer shrink-0',
                      saveData.soundEnabled
                        ? 'bg-[#c9df42]/15 border-[#c9df42]/50 text-[#c9df42]'
                        : 'bg-white/[0.04] border-white/12 text-white/50',
                    ].join(' ')}
                  >
                    {saveData.soundEnabled ? (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>SFX ON</span>
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-3.5 h-3.5" />
                        <span>MUTED</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
                  {user ? (
                    <>
                      <button
                        type="button"
                        onClick={onManualSync}
                        disabled={syncStatus === 'syncing'}
                        className="vz-press py-1.5 px-2 rounded-[2px] bg-white/[0.06] hover:bg-white/12 border border-white/15 font-mono-tac text-[10px] font-bold uppercase text-white/85 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3 h-3 shrink-0 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                        />
                        <span className="truncate">{translate(lang, 'ops_sync_cloud')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onLogout}
                        className="vz-press py-1.5 px-2 rounded-[2px] bg-[#3d1c18]/65 hover:bg-[#52241f]/80 border border-[#d94c3d]/45 font-mono-tac text-[10px] font-bold uppercase text-[#f29589] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <LogOut className="w-3 h-3 shrink-0" />
                        <span className="truncate">{translate(lang, 'ops_sign_out')}</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenBindAccount}
                      className="col-span-2 vz-press py-1.5 px-2 rounded-[2px] bg-[#e3b330]/18 hover:bg-[#e3b330]/30 border border-[#e3b330]/55 font-mono-tac text-[10.5px] font-bold uppercase text-[#ffd966] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{translate(lang, 'ops_link_account')}</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Display & Camera Settings Card */}
              <section className="cod-glass rounded-[3px] p-2.5 flex flex-col gap-2">
                <div className="flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-[#c9df42] shrink-0" />
                  <span className="font-display-tac text-[14px] font-extrabold uppercase tracking-[0.12em] text-white leading-none truncate">
                    {translate(lang, 'ops_display_camera')}
                  </span>
                </div>

                {/* CAMERA 2-Way Toggle */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                  <span className="font-mono-tac text-[10px] font-bold uppercase tracking-wider text-white/70 shrink-0">
                    {translate(lang, 'settings_camera')}
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[3px] bg-black/50 border border-white/12 w-[214px] shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSetCameraMode('tactical')}
                      className={[
                        'vz-press py-1 px-1.5 rounded-[2px] font-mono-tac text-[9.5px] font-extrabold uppercase tracking-tight transition-colors cursor-pointer whitespace-nowrap truncate',
                        saveData.cameraMode === 'tactical'
                          ? 'bg-[#c9df42] text-[#0c0f0a] shadow-[0_0_10px_rgba(201,223,66,0.35)]'
                          : 'text-white/55 hover:text-white/85',
                      ].join(' ')}
                    >
                      {translate(lang, 'settings_tactical')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetCameraMode('archero')}
                      className={[
                        'vz-press py-1 px-1.5 rounded-[2px] font-mono-tac text-[9.5px] font-extrabold uppercase tracking-tight transition-colors cursor-pointer whitespace-nowrap truncate',
                        saveData.cameraMode === 'archero'
                          ? 'bg-[#c9df42] text-[#0c0f0a] shadow-[0_0_10px_rgba(201,223,66,0.35)]'
                          : 'text-white/55 hover:text-white/85',
                      ].join(' ')}
                    >
                      {translate(lang, 'settings_archero')}
                    </button>
                  </div>
                </div>

                {/* GRAPHICS 2-Way Toggle */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tac text-[10px] font-bold uppercase tracking-wider text-white/70 inline-flex items-center gap-1 shrink-0">
                    <Cpu className="w-3 h-3 text-white/50 shrink-0" />
                    {translate(lang, 'settings_graphics')}
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[3px] bg-black/50 border border-white/12 w-[214px] shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSetGraphicsQuality('high')}
                      className={[
                        'vz-press py-1 px-1.5 rounded-[2px] font-mono-tac text-[9.5px] font-extrabold uppercase tracking-tight transition-colors cursor-pointer whitespace-nowrap truncate',
                        saveData.graphicsQuality === 'high'
                          ? 'bg-[#c9df42] text-[#0c0f0a] shadow-[0_0_10px_rgba(201,223,66,0.35)]'
                          : 'text-white/55 hover:text-white/85',
                      ].join(' ')}
                    >
                      {translate(lang, 'settings_high')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetGraphicsQuality('low')}
                      className={[
                        'vz-press py-1 px-1.5 rounded-[2px] font-mono-tac text-[9.5px] font-extrabold uppercase tracking-tight transition-colors cursor-pointer whitespace-nowrap truncate',
                        saveData.graphicsQuality === 'low'
                          ? 'bg-[#c9df42] text-[#0c0f0a] shadow-[0_0_10px_rgba(201,223,66,0.35)]'
                          : 'text-white/55 hover:text-white/85',
                      ].join(' ')}
                    >
                      {translate(lang, 'settings_low')}
                    </button>
                  </div>
                </div>
              </section>

              {/* Daily Ops Button */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setDailyOpsOpen(true);
                }}
                className="vz-press cod-glass rounded-[3px] p-2.5 flex items-center justify-between gap-2 border-[#ffd966]/30 hover:border-[#ffd966]/65 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-[#ffd966] shrink-0" />
                  <div className="text-left">
                    <div className="font-display-tac text-[14px] font-extrabold uppercase tracking-[0.12em] text-white leading-none truncate">
                      DAILY OPS
                    </div>
                    <div className="font-mono-tac text-[9px] text-white/55 mt-0.5 uppercase truncate">
                      7-DAY STREAK · DAILY MISSIONS
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {claimableDailyOps > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#ffd966] text-[#0c100a] font-mono-tac text-[9.5px] font-extrabold flex items-center justify-center leading-none shadow-[0_0_10px_rgba(255,217,102,0.9)]">
                      {claimableDailyOps}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-white/55 shrink-0" />
                </div>
              </button>

              {/* Alien Recon Codex Button */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setCodexOpen(true);
                }}
                className="vz-press cod-glass rounded-[3px] p-2.5 flex items-center justify-between gap-2 border-white/15 hover:border-[#c9df42]/45 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#c9df42] shrink-0" />
                  <div className="text-left">
                    <div className="font-display-tac text-[14px] font-extrabold uppercase tracking-[0.12em] text-white leading-none truncate">
                      {translate(lang, 'ops_xeno_index')}
                    </div>
                    <div className="font-mono-tac text-[9px] text-white/55 mt-0.5 uppercase truncate">
                      {translate(lang, 'ops_xeno_sub')}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-white/55 shrink-0" />
              </button>

              {/* Compact Leaderboard Toggle / List */}
              <section className="cod-glass rounded-[3px] overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setLeaderboardOpen((o) => !o);
                  }}
                  className="w-full px-2.5 py-2 flex items-center justify-between gap-2 hover:bg-white/[0.04] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-[#ffd966]" />
                    <span className="font-display-tac text-[14px] font-extrabold uppercase tracking-[0.12em] text-white truncate">
                      {translate(lang, 'ops_leaderboard')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-white/55">
                    <span className="font-mono-tac text-[9.5px] font-bold">
                      TOP {Math.min(10, leaderboard.length)}
                    </span>
                    {leaderboardOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </div>
                </button>

                {leaderboardOpen && (
                  <div className="px-2.5 pb-2.5 border-t border-white/10 pt-1.5">
                    {leaderboard.length > 0 ? (
                      <div className="flex flex-col divide-y divide-white/[0.07]">
                        {leaderboard.slice(0, 10).map((entry, idx) => {
                          const isSelf =
                            user !== null &&
                            entry.username.toLowerCase() === user.username.toLowerCase();
                          return (
                            <div
                              key={`${entry.username}-${idx}`}
                              className={[
                                'flex items-center justify-between px-1.5 py-1 rounded-[1px]',
                                isSelf ? 'bg-[#c9df42]/14' : '',
                              ].join(' ')}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={[
                                    'font-mono-tac text-[10.5px] font-bold w-6 shrink-0',
                                    idx === 0
                                      ? 'text-[#ffd966]'
                                      : idx === 1
                                        ? 'text-white/85'
                                        : idx === 2
                                          ? 'text-[#cf9a6e]'
                                          : 'text-white/45',
                                  ].join(' ')}
                                >
                                  #{idx + 1}
                                </span>
                                <span
                                  className={[
                                    'font-mono-tac text-[11px] truncate',
                                    isSelf ? 'text-[#c9df42] font-bold' : 'text-white/85',
                                  ].join(' ')}
                                >
                                  {entry.username}
                                </span>
                              </div>
                              <span className="font-mono-tac text-[10.5px] font-bold text-[#ffd966] shrink-0">
                                W-{String(entry.highestWave).padStart(2, '0')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-2 text-center font-mono-tac text-[10.5px] text-white/45">
                        No records yet
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Operation Milestones */}
              <section className="flex flex-col gap-2">
                <div className="flex items-center justify-between px-0.5">
                  <div className="flex items-center gap-1.5">
                    <Medal className="w-3.5 h-3.5 text-[#c9df42]" />
                    <h2 className="font-display-tac text-[14px] font-extrabold uppercase tracking-[0.12em] text-white truncate">
                      {translate(lang, 'ops_milestones')}
                    </h2>
                  </div>
                  {claimableMilestones > 0 && (
                    <span className="cod-tag-yellow px-1.5 py-[1px] rounded-[1px] text-[9.5px] uppercase">
                      {claimableMilestones} READY
                    </span>
                  )}
                </div>

                {OPERATION_MILESTONES.map((def) => {
                  const progress = getMilestoneProgress(saveData, def);
                  const pct = Math.min(
                    100,
                    Math.round((progress.current / Math.max(1, progress.target)) * 100)
                  );
                  const claimable = progress.completed && !progress.claimed;
                  const previewGear: GearItem | null = def.rewardGear
                    ? {
                        id: `ops_${def.id}`,
                        kind: def.rewardGear.kind,
                        tier: def.rewardGear.tier,
                        level: 1,
                      }
                    : null;

                  return (
                    <div
                      key={def.id}
                      className={[
                        'cod-glass rounded-[3px] p-2.5 flex flex-col gap-2',
                        claimable
                          ? 'border-[#e3b330]/70 bg-gradient-to-r from-[#2c3318]/75 to-[#0d1113]/90'
                          : progress.claimed
                            ? 'opacity-55'
                            : '',
                      ].join(' ')}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display-tac text-[15px] font-bold uppercase text-white leading-tight truncate">
                              {def.title}
                            </h3>
                            <span
                              className={[
                                'font-mono-tac text-[10.5px] font-bold shrink-0',
                                progress.completed ? 'text-[#c9df42]' : 'text-white/55',
                              ].join(' ')}
                            >
                              {Math.min(progress.current, progress.target)}/{progress.target}
                            </span>
                          </div>

                          <div className="mt-1.5 w-full h-1.5 bg-black/60 border border-white/10 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#6c8a32] via-[#a7c93c] to-[#c9df42] transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {previewGear && (
                          <div className="w-[48px] h-[48px] shrink-0">
                            <GearTile item={previewGear} compact />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                        <div className="flex flex-wrap items-center gap-2 font-mono-tac text-[10px] font-bold">
                          <span className="inline-flex items-center gap-0.5 text-[#ffd966]">
                            <Coins className="w-3 h-3 shrink-0" />+{def.rewardCredits}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[#b8d4e8]">
                            <Wrench className="w-3 h-3 shrink-0" />+{def.rewardParts}
                          </span>
                          {def.rewardGems && def.rewardGems > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[#5eead4]">
                              <Gem className="w-3 h-3 shrink-0" />+{def.rewardGems}
                            </span>
                          )}
                        </div>

                        {progress.claimed ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] bg-white/10 text-white/55 font-mono-tac text-[9.5px] font-bold uppercase shrink-0">
                            <CheckCircle2 className="w-3 h-3 text-[#c9df42]" />
                            {translate(lang, 'ops_done')}
                          </span>
                        ) : claimable ? (
                          <button
                            type="button"
                            onClick={() => handleClaimMilestone(def)}
                            className="vz-btn-sheen vz-press px-3 py-1 rounded-[2px] bg-[#c9df42] hover:bg-[#d8ee52] text-[#0c100a] font-display-tac text-[13px] font-extrabold tracking-[0.12em] uppercase shadow-[0_0_14px_rgba(201,223,66,0.35)] cursor-pointer shrink-0"
                          >
                            {translate(lang, 'ops_claim')}
                          </button>
                        ) : (
                          <span className="px-2 py-1 rounded-[2px] bg-white/[0.04] border border-white/10 font-mono-tac text-[9.5px] text-white/40 uppercase shrink-0">
                            {translate(lang, 'ops_locked')}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </section>
            </div>
          )}
        </div>
      </main>

      {/* ==================== FIXED BOTTOM 5-TAB BAR (ARCHERO SHELL) ==================== */}
      <nav
        aria-label="Primary 5-Tab Navigation"
        className="relative z-30 shrink-0 safe-pb-lg pt-1.5 px-1.5 bg-[#0d1113]/95 backdrop-blur-md border-t border-white/12 grid grid-cols-5 items-end gap-1"
      >
        {/* 1. SHOP */}
        <button
          type="button"
          onClick={() => switchTab('shop')}
          aria-current={activeTab === 'shop' ? 'page' : undefined}
          className={[
            'relative flex flex-col items-center justify-center py-1.5 rounded-[3px] transition-all cursor-pointer',
            activeTab === 'shop'
              ? 'text-[#c9df42] bg-[#c9df42]/12'
              : 'text-white/55 hover:text-white/85',
          ].join(' ')}
        >
          <span className="relative">
            <ShoppingBag className="w-[18px] h-[18px]" />
            {starterReady && (
              <span className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-[#ffd966] shadow-[0_0_8px_rgba(255,217,102,0.9)]" />
            )}
          </span>
          <span className="font-display-tac text-[10.5px] font-extrabold uppercase tracking-[0.1em] mt-0.5 leading-none truncate max-w-full px-0.5">
            {translate(lang, 'tab_shop')}
          </span>
        </button>

        {/* 2. GEAR */}
        <button
          type="button"
          onClick={() => switchTab('gear')}
          aria-current={activeTab === 'gear' ? 'page' : undefined}
          className={[
            'relative flex flex-col items-center justify-center py-1.5 rounded-[3px] transition-all cursor-pointer',
            activeTab === 'gear'
              ? 'text-[#c9df42] bg-[#c9df42]/12'
              : 'text-white/55 hover:text-white/85',
          ].join(' ')}
        >
          <span className="relative">
            <Shield className="w-[18px] h-[18px]" />
            {mergeCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#c9df42] text-[#0c100a] font-mono-tac text-[9px] font-extrabold flex items-center justify-center leading-none shadow-[0_0_8px_rgba(201,223,66,0.9)]">
                {mergeCount}
              </span>
            )}
          </span>
          <span className="font-display-tac text-[10.5px] font-extrabold uppercase tracking-[0.1em] mt-0.5 leading-none truncate max-w-full px-0.5">
            {translate(lang, 'tab_gear')}
          </span>
        </button>

        {/* 3. PLAY (ELEVATED CENTER BUTTON) */}
        <button
          type="button"
          onClick={() => switchTab('play')}
          aria-current={activeTab === 'play' ? 'page' : undefined}
          className={[
            'vz-press relative -mt-3.5 flex flex-col items-center justify-center py-2 rounded-[4px] border transition-all cursor-pointer',
            activeTab === 'play'
              ? 'bg-[#c9df42] border-[#e8fa78] text-[#0c100a] shadow-[0_0_22px_rgba(201,223,66,0.45)]'
              : 'bg-[#1a221b] border-[#c9df42]/45 text-[#c9df42] hover:bg-[#232f22]',
          ].join(' ')}
        >
          <Crosshair className="w-5 h-5" />
          <span className="font-display-tac text-[11px] font-extrabold uppercase tracking-[0.14em] mt-0.5 leading-none truncate max-w-full px-0.5">
            {translate(lang, 'tab_play')}
          </span>
        </button>

        {/* 4. TALENTS */}
        <button
          type="button"
          onClick={() => switchTab('talents')}
          aria-current={activeTab === 'talents' ? 'page' : undefined}
          className={[
            'relative flex flex-col items-center justify-center py-1.5 rounded-[3px] transition-all cursor-pointer',
            activeTab === 'talents'
              ? 'text-[#c9df42] bg-[#c9df42]/12'
              : 'text-white/55 hover:text-white/85',
          ].join(' ')}
        >
          <span className="relative">
            <Zap className="w-[18px] h-[18px]" />
            {canAffordTalentRoll && (
              <span className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-[#c9df42] shadow-[0_0_8px_rgba(201,223,66,0.9)]" />
            )}
          </span>
          <span className="font-display-tac text-[10.5px] font-extrabold uppercase tracking-[0.1em] mt-0.5 leading-none truncate max-w-full px-0.5">
            {translate(lang, 'tab_talents')}
          </span>
        </button>

        {/* 5. OPS */}
        <button
          type="button"
          onClick={() => switchTab('ops')}
          aria-current={activeTab === 'ops' ? 'page' : undefined}
          className={[
            'relative flex flex-col items-center justify-center py-1.5 rounded-[3px] transition-all cursor-pointer',
            activeTab === 'ops'
              ? 'text-[#c9df42] bg-[#c9df42]/12'
              : 'text-white/55 hover:text-white/85',
          ].join(' ')}
        >
          <span className="relative">
            <Trophy className="w-[18px] h-[18px]" />
            {claimableMilestones > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#ffd966] text-[#0c100a] font-mono-tac text-[9px] font-extrabold flex items-center justify-center leading-none shadow-[0_0_8px_rgba(255,217,102,0.9)]">
                {claimableMilestones}
              </span>
            )}
          </span>
          <span className="font-display-tac text-[10.5px] font-extrabold uppercase tracking-[0.1em] mt-0.5 leading-none truncate max-w-full px-0.5">
            {translate(lang, 'tab_ops')}
          </span>
        </button>
      </nav>

      {codexOpen && (
        <AlienCodexModal
          highestWave={saveData.highestWave}
          language={lang}
          onClose={() => setCodexOpen(false)}
        />
      )}

      {dailyOpsOpen && (
        <DailyOpsModal
          saveData={saveData}
          onUpdateSave={onUpdateSave}
          onClose={() => setDailyOpsOpen(false)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          saveData={saveData}
          onUpdateSave={onUpdateSave}
          onClose={() => setSettingsOpen(false)}
          isAdmin={user?.username?.toLowerCase() === 'mutesonix'}
        />
      )}
    </div>
  );
};
