import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  CloudOff,
  Cpu,
  Crosshair,
  Link2,
  Loader2,
  LogOut,
  Medal,
  RefreshCw,
  ShoppingBag,
  Sliders,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  GEAR_META,
  OPERATION_MILESTONES,
  PASSIVE_UPGRADE_DEFS,
  TIER_STYLES,
  computeOperatorStats,
  getOperatorXpForLevel,
  getPassiveCost,
} from '../data/gameData';
import { soundEngine } from '../engine/sound';
import type { AuthUser, LeaderboardEntry } from '../types/api';
import type { GearItem, OperationMilestoneDef, PassiveUpgrades, PlayerSaveData } from '../types/game';
import {
  REQUISITION_COST,
  claimOperationMilestone,
  countAvailableMerges,
  countClaimableMilestones,
  getMilestoneProgress,
} from '../utils/storage';
import { ArmoryModal } from './ArmoryModal';
import { GearTile } from './GearTile';
import { LobbyBackdrop3D } from './LobbyBackdrop3D';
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

type BaseTab = 'command' | 'armory' | 'shop' | 'training';

const TAB_HEADER_META: Record<
  BaseTab,
  { breadcrumb: string; title: string; tag: string }
> = {
  command: {
    breadcrumb: 'COMMAND CENTER',
    title: 'COMMAND OPS',
    tag: 'LIVE OPS',
  },
  armory: {
    breadcrumb: 'LOADOUTS',
    title: 'EDIT LOADOUT',
    tag: 'SEC-04',
  },
  shop: {
    breadcrumb: 'QUARTERMASTER',
    title: 'BLACK MARKET',
    tag: 'SUPPLY OPS',
  },
  training: {
    breadcrumb: 'CONDITIONING',
    title: 'FIELD TRAINING',
    tag: 'PASSIVES',
  },
};

function formatPassiveBonus(key: keyof PassiveUpgrades, level: number): string {
  switch (key) {
    case 'hp':
      return `+${level * 16} HP`;
    case 'fireRate':
      return `+${(level * 3.5).toFixed(1)}% ROF`;
    case 'armorPen':
      return `+${(level * 3.5).toFixed(1)}% AP`;
    case 'critChance':
      return `+${(level * 2.2).toFixed(1)}% CRIT`;
  }
}

function getRequirementLabel(def: OperationMilestoneDef): string {
  if (def.requirementType === 'wave') return `WAVE ${def.target}`;
  if (def.requirementType === 'kills') return `${def.target} KILLS`;
  return `${def.target} RUNS`;
}

function RankCrestIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4 text-[#c9df42] drop-shadow-[0_0_6px_rgba(201,223,66,0.45)]"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 3L19 7V12.5C19 16.8 15.9 20.1 12 21.5C8.1 20.1 5 16.8 5 12.5V7L12 3Z"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="currentColor"
        fillOpacity="0.16"
      />
      <path
        d="M8.5 11.5L12 8.5L15.5 11.5M8.5 15L12 12L15.5 15"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="square"
      />
    </svg>
  );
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
  const [activeTab, setActiveTab] = useState<BaseTab>('command');
  const [missionsDrawerOpen, setMissionsDrawerOpen] = useState(false);
  const [trainingSection, setTrainingSection] = useState<'passives' | 'missions'>('passives');
  const [claimedToast, setClaimedToast] = useState<string | null>(null);

  const stats = useMemo(() => computeOperatorStats(saveData), [saveData]);
  const xpNeeded = getOperatorXpForLevel(saveData.operatorLevel);
  const xpPct = Math.min(100, Math.round((saveData.operatorXp / Math.max(1, xpNeeded)) * 100));

  const mergeCount = useMemo(() => countAvailableMerges(saveData), [saveData]);
  const claimableMilestones = useMemo(() => countClaimableMilestones(saveData), [saveData]);

  const canAffordAnyPassive = useMemo(() => {
    return PASSIVE_UPGRADE_DEFS.some((def) => {
      const lvl = saveData.passives[def.key];
      return lvl < def.maxLevel && saveData.credits >= getPassiveCost(def, lvl);
    });
  }, [saveData.credits, saveData.passives]);

  const handleClaimMilestone = (def: OperationMilestoneDef) => {
    const progress = getMilestoneProgress(saveData, def);
    if (!progress.completed || progress.claimed) return;
    const next = claimOperationMilestone(saveData, def.id);
    onUpdateSave(next);
    soundEngine.playCratePickup();
    const gearText = def.rewardGear
      ? ` + ${GEAR_META[def.rewardGear.kind].code} ${TIER_STYLES[def.rewardGear.tier].mkLabel}`
      : '';
    setClaimedToast(`${def.code} CLAIMED: +${def.rewardCredits} CR · +${def.rewardParts} PT${gearText}`);
  };

  const handleUpgradePassive = (key: keyof PassiveUpgrades) => {
    const def = PASSIVE_UPGRADE_DEFS.find((d) => d.key === key);
    if (!def) return;
    const currentLevel = saveData.passives[key];
    if (currentLevel >= def.maxLevel) return;
    const cost = getPassiveCost(def, currentLevel);
    if (saveData.credits < cost) return;

    onUpdateSave({
      ...saveData,
      credits: saveData.credits - cost,
      passives: {
        ...saveData.passives,
        [key]: currentLevel + 1,
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleSound = () => {
    onUpdateSave({
      ...saveData,
      soundEnabled: !saveData.soundEnabled,
      updatedAt: new Date().toISOString(),
    });
  };

  const damageDisplay =
    stats.pellets > 1
      ? `${stats.damage}×${stats.pellets}`
      : stats.burstCount > 1
        ? `${stats.damage}×${stats.burstCount}`
        : `${stats.damage}`;

  const weaponMeta = GEAR_META[stats.weaponKind];
  const weaponTierStyle = TIER_STYLES[stats.weaponTier];
  const headerMeta = TAB_HEADER_META[activeTab];

  const renderSyncIndicator = () => {
    if (!user) {
      return (
        <span className="relative flex items-center justify-center w-4 h-4 rounded-full bg-[#e3cc2e]/20 border border-[#e3cc2e]/60 text-[#e3cc2e] shrink-0">
          <Link2 className="w-2.5 h-2.5" />
        </span>
      );
    }

    if (syncStatus === 'syncing') {
      return <Loader2 className="w-3.5 h-3.5 text-[#e3cc2e] animate-spin shrink-0" />;
    }

    if (syncStatus === 'error') {
      return <RefreshCw className="w-3.5 h-3.5 text-[#eb7d6a] shrink-0" />;
    }

    if (syncStatus === 'offline') {
      return <CloudOff className="w-3.5 h-3.5 text-white/45 shrink-0" />;
    }

    return (
      <span
        className={[
          'w-2 h-2 rounded-full shrink-0',
          syncStatus === 'synced'
            ? 'bg-[#c9df42] shadow-[0_0_8px_rgba(201,223,66,0.85)]'
            : 'bg-white/55',
        ].join(' ')}
      />
    );
  };

  const statusTooltip = !user
    ? 'Local Guest — Tap to Bind Account & Enable Cloud Sync'
    : syncStatus === 'syncing'
      ? 'Cloud Syncing...'
      : syncStatus === 'synced'
        ? 'Cloud Synced — Tap to Sync Now'
        : syncStatus === 'error'
          ? 'Sync Error — Tap to Retry'
          : syncStatus === 'offline'
            ? 'Offline — Tap to Retry Cloud Sync'
            : 'Cloud Ready — Tap to Sync';

  return (
    <div
      className="relative w-full md:max-w-[480px] h-full mx-auto flex text-[#eceee9] md:border-x md:border-white/10 overflow-hidden"
      style={{
        background:
          'radial-gradient(ellipse 92% 62% at 68% 20%, #2b3424 0%, #141916 52%, #090b0a 100%)',
      }}
    >
      {/* Full-Bleed Live 3D WebGL Operator Showcase Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <LobbyBackdrop3D
          weaponKind={stats.weaponKind}
          hasDrone={saveData.equipped.support?.kind === 'drone'}
          mode="lobby"
          className="absolute inset-0 w-full h-full"
        />

        {/* Atmospheric Scrim: keeps Operator prominent upper-right/center while anchoring left & lower text */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,11,10,0.62) 0%, rgba(10,13,12,0.12) 24%, rgba(10,13,12,0.42) 48%, rgba(8,10,9,0.88) 72%, rgba(7,9,8,0.97) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(8,10,9,0.68) 0%, rgba(8,10,9,0.22) 42%, rgba(8,10,9,0.06) 100%)',
          }}
        />

        {/* Signature COD Olive-Chartreuse Upper-Left Ambient Wash */}
        <div className="absolute inset-0 cod-olive-wash" />

        {/* Subtle Darkening Veil on Armory / Training tabs for razor-sharp tile readability */}
        {activeTab !== 'command' && (
          <div className="absolute inset-0 bg-[#080b0a]/52 backdrop-blur-[2px] transition-opacity" />
        )}
      </div>

      {/* Signature COD Slim Left Vertical Rail */}
      <aside
        aria-label="Primary Navigation Rail"
        className="relative z-20 w-[46px] shrink-0 cod-sidebar-glow border-r border-white/10 flex flex-col items-center justify-between safe-pt safe-pb-lg select-none"
      >
        {/* Top: Rank Crest + LVL + Mini XP Bar */}
        <div
          className="flex flex-col items-center w-full px-1"
          title={`Operator Level ${saveData.operatorLevel} — ${saveData.operatorXp}/${xpNeeded} XP`}
        >
          <RankCrestIcon />
          <span className="font-mono-tac text-[7px] font-bold tracking-[0.16em] text-white/60 uppercase mt-1 leading-none">
            LVL
          </span>
          <span className="font-display-tac text-[21px] font-bold leading-none text-white mt-0.5">
            {String(saveData.operatorLevel).padStart(2, '0')}
          </span>
          <div className="w-6 h-[3px] bg-black/55 rounded-full overflow-hidden mt-1 border border-white/10">
            <div
              className="h-full bg-[#c9df42] transition-all duration-300 ease-out"
              style={{ width: `${xpPct}%` }}
            />
          </div>
        </div>

        {/* Middle: Sleek Icon Nav Buttons */}
        <nav
          aria-label="Base Camp Navigation"
          className="flex flex-col items-center gap-2 w-full"
        >
          {(
            [
              {
                id: 'command',
                label: 'COMMAND',
                short: 'OPS',
                icon: <Crosshair className="w-[17px] h-[17px]" />,
                dot: false,
                dotClass: '',
              },
              {
                id: 'armory',
                label: 'ARMORY',
                short: 'ARM',
                icon: <Wrench className="w-[17px] h-[17px]" />,
                dot: mergeCount > 0,
                dotClass: 'bg-[#c9df42] shadow-[0_0_6px_rgba(201,223,66,0.9)]',
              },
              {
                id: 'shop',
                label: 'QUARTERMASTER SHOP',
                short: 'SHP',
                icon: <ShoppingBag className="w-[17px] h-[17px]" />,
                dot: saveData.credits >= REQUISITION_COST,
                dotClass: 'bg-[#e3cc2e] shadow-[0_0_6px_rgba(227,204,46,0.85)]',
              },
              {
                id: 'training',
                label: 'TRAINING',
                short: 'TRN',
                icon: <Sliders className="w-[17px] h-[17px]" />,
                dot: canAffordAnyPassive || claimableMilestones > 0,
                dotClass: 'bg-[#e3cc2e] shadow-[0_0_6px_rgba(227,204,46,0.85)]',
              },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (activeTab !== tab.id) {
                    soundEngine.playUiClick();
                    setActiveTab(tab.id);
                  }
                }}
                title={tab.label}
                aria-label={tab.label}
                aria-current={isActive ? 'page' : undefined}
                className={[
                  'relative w-full h-11 flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer',
                  isActive
                    ? 'text-[#dff266] bg-[#c9df42]/16'
                    : 'text-white/55 hover:text-white/90 hover:bg-white/[0.06]',
                ].join(' ')}
              >
                {/* Crisp Left Olive Highlight Bar + Chevron when active */}
                {isActive && (
                  <>
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] bg-[#c9df42] shadow-[0_0_8px_rgba(201,223,66,0.8)]" />
                    <ChevronRight className="w-2.5 h-2.5 text-[#c9df42] absolute left-[3px] top-1/2 -translate-y-1/2 opacity-90" />
                  </>
                )}

                <span className="relative">
                  {tab.icon}
                  {tab.dot && (
                    <span
                      className={`absolute -top-0.5 -right-1 w-[6px] h-[6px] rounded-full ${tab.dotClass}`}
                    />
                  )}
                </span>
                <span className="font-mono-tac text-[7px] font-bold tracking-wider leading-none">
                  {tab.short}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Bottom: Sound Toggle + Auth / Sign Out */}
        <div className="flex flex-col items-center gap-1.5 w-full px-1">
          <button
            type="button"
            onClick={handleToggleSound}
            title={saveData.soundEnabled ? 'Mute Tactical Audio' : 'Enable Tactical Audio'}
            aria-label={saveData.soundEnabled ? 'Mute audio' : 'Unmute audio'}
            className="w-8 h-8 flex items-center justify-center rounded-[2px] bg-black/30 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            {saveData.soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#c9df42]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-white/45" />
            )}
          </button>

          {user ? (
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              aria-label="Sign out"
              className="w-8 h-8 flex items-center justify-center rounded-[2px] bg-black/30 hover:bg-[#3d1c18]/75 border border-white/10 hover:border-[#d94c3d]/45 text-white/60 hover:text-[#f29589] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenBindAccount}
              title="Bind Cloud Account"
              aria-label="Bind account"
              className="w-8 h-8 flex items-center justify-center rounded-[2px] bg-[#e3cc2e]/15 hover:bg-[#e3cc2e]/25 border border-[#e3cc2e]/45 text-[#e3cc2e] transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area (Right of Left Rail) */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10 overflow-hidden">
        {/* Top Bar: COD Breadcrumb + Tall White Title + Yellow Tag + Floating Status Pill */}
        <header className="px-3 safe-pt pb-2 shrink-0 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono-tac text-[9px] uppercase tracking-[0.18em] text-white/55 truncate leading-none">
              VANGUARD ZERO / {headerMeta.breadcrumb} /
            </p>
            <div className="flex items-center gap-1.5 mt-1">
              <h1 className="font-display-tac text-[26px] font-bold leading-none text-white uppercase tracking-wide truncate">
                {headerMeta.title}
              </h1>
              <span className="cod-tag-yellow px-1.5 py-0.5 text-[10px] leading-none rounded-[1px] shrink-0 uppercase">
                {headerMeta.tag}
              </span>
            </div>
          </div>

          {/* Floating Top-Right Frosted Status Pill */}
          <button
            type="button"
            onClick={user ? onManualSync : onOpenBindAccount}
            disabled={Boolean(user && syncStatus === 'syncing')}
            title={statusTooltip}
            className="cod-pill hover:border-white/25 rounded-full px-2.5 py-1 flex items-center gap-1.5 shrink-0 cursor-pointer disabled:cursor-wait transition-colors text-left"
          >
            {renderSyncIndicator()}
            <div className="flex flex-col leading-none min-w-0">
              <span className="font-mono-tac text-[8.5px] font-bold uppercase tracking-wider text-white/90 max-w-[82px] truncate">
                {user?.username ?? 'GUEST'}
              </span>
              <div className="flex items-center gap-1 mt-[2px]">
                <span className="font-mono-tac text-[9px] font-bold text-[#e3cc2e]">
                  {saveData.credits} CR
                </span>
                <span className="text-white/25 text-[8px]">·</span>
                <span className="font-mono-tac text-[9px] font-bold text-[#c9df42]">
                  {saveData.parts} PT
                </span>
              </div>
            </div>
          </button>
        </header>

        {/* Dynamic Tab Body */}
        <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div key={activeTab} className="vz-enter flex-1 min-h-0 flex flex-col overflow-hidden">
          {activeTab === 'command' && (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="flex-1 min-h-0 overflow-y-auto tac-scroll px-3 pb-2.5 flex flex-col">
                {/* Upper ~38% Open Atmospheric Showcase for the Photorealistic Operator */}
                <div className="min-h-[34%] shrink-0 flex flex-col justify-between py-1 gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 px-2 py-0.5 rounded-[2px] bg-black/35 backdrop-blur-sm border border-white/10">
                      <span className="font-mono-tac text-[8.5px] tracking-wider text-white/60">
                        MAX WAVE{' '}
                        <strong className="text-[#c9df42]">
                          {String(saveData.highestWave).padStart(2, '0')}
                        </strong>
                      </span>
                      <span className="text-white/20">·</span>
                      <span className="font-mono-tac text-[8.5px] tracking-wider text-white/60">
                        KIA <strong className="text-white/90">{saveData.totalKills}</strong>
                      </span>
                    </div>

                    {/* Archero Operation Milestones Quick Drawer Button */}
                    <button
                      type="button"
                      onClick={() => {
                        setClaimedToast(null);
                        setMissionsDrawerOpen(true);
                      }}
                      className={[
                        'relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] border font-display-tac text-[12px] font-bold tracking-[0.12em] uppercase cursor-pointer transition-all',
                        claimableMilestones > 0
                          ? 'bg-[#e3cc2e]/20 hover:bg-[#e3cc2e]/30 border-[#e3cc2e]/75 text-[#f6e466] shadow-[0_0_16px_rgba(227,204,46,0.3)]'
                          : 'cod-pill hover:border-white/30 text-white/85',
                      ].join(' ')}
                    >
                      <Medal className="w-3.5 h-3.5 text-[#e3cc2e] shrink-0" />
                      <span>MISSIONS</span>
                      {claimableMilestones > 0 && (
                        <span className="cod-tag-yellow px-1.5 py-[1px] text-[9.5px] leading-none rounded-[1px] shadow-[0_0_10px_rgba(227,204,46,0.75)] animate-pulse">
                          {claimableMilestones}
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {/* COD-Style Editorial Weapon / Loadout Showcase Block */}
                <section className="mt-auto">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="cod-tag-equipped inline-flex items-center gap-1 px-1.5 py-[2px] rounded-[1px] font-mono-tac text-[9px] font-extrabold tracking-wider uppercase leading-none">
                      ✓ EQUIPPED
                    </span>
                    <span
                      className="font-mono-tac text-[9px] font-bold px-1.5 py-[2px] rounded-[1px] bg-black/45 border border-white/12 leading-none"
                      style={{ color: weaponTierStyle.textColor }}
                    >
                      {weaponTierStyle.mkLabel} · LV.{stats.weaponLevel} · {weaponTierStyle.wearTag}
                    </span>
                  </div>

                  <h2 className="font-display-tac text-[32px] font-bold uppercase leading-[0.94] text-white tracking-wide mt-1.5 drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
                    {weaponMeta.name}
                  </h2>

                  {/* Translucent Stat Chip */}
                  <div className="cod-glass inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-2.5 py-1 rounded-[2px] mt-1.5 font-mono-tac text-[9.5px] tracking-wide">
                    <span className="text-white/60">
                      DMG <strong className="text-white">{damageDisplay}</strong>
                    </span>
                    <span className="text-white/25">·</span>
                    <span className="text-white/60">
                      AP{' '}
                      <strong className="text-[#e3cc2e]">
                        {Math.round(stats.armorPen * 100)}%
                      </strong>
                    </span>
                    <span className="text-white/25">·</span>
                    <span className="text-white/60">
                      HP <strong className="text-[#c9df42]">{stats.maxHp}</strong>
                    </span>
                    <span className="text-white/25">·</span>
                    <span className="text-white/60">
                      ROF <strong className="text-white/90">{stats.fireRate.toFixed(1)}/s</strong>
                    </span>
                  </div>

                  <p className="text-[11px] italic text-white/65 leading-snug mt-1.5 line-clamp-2 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                    {weaponMeta.description}
                  </p>
                </section>

                {/* Compact Translucent Active Loadout Strip */}
                <section className="mt-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-display-tac text-[12px] font-bold uppercase tracking-[0.14em] text-white/80">
                      ACTIVE LOADOUT
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('armory')}
                      className="font-mono-tac text-[8.5px] font-bold tracking-wider text-[#c9df42] hover:text-[#e2f56e] uppercase cursor-pointer"
                    >
                      EDIT IN ARMORY ▸
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { slot: 'weapon', label: 'WEAPON' },
                        { slot: 'armor', label: 'ARMOR' },
                        { slot: 'support', label: 'SUPPORT' },
                      ] as const
                    ).map(({ slot, label }) => {
                      const item = saveData.equipped[slot];
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setActiveTab('armory')}
                          className="h-[68px] text-left rounded-[2px] cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#c9df42]"
                        >
                          {item ? (
                            <GearTile item={item} compact equipped />
                          ) : (
                            <div className="w-full h-full cod-tile border-dashed border-white/15 rounded-[2px] flex flex-col items-center justify-center gap-0.5">
                              <span className="font-display-tac text-[11px] font-semibold tracking-wider text-white/50">
                                {label}
                              </span>
                              <span className="font-mono-tac text-[7.5px] text-white/30">
                                EMPTY
                              </span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Compact Global Ops Leaderboard Translucent Glass Card */}
                <section className="cod-glass rounded-[3px] p-2.5 mt-2.5">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-[#e3cc2e]" />
                      <span className="font-display-tac text-[12px] font-bold uppercase tracking-[0.14em] text-white/88">
                        GLOBAL OPS LEADERBOARD
                      </span>
                    </div>
                    <span className="font-mono-tac text-[8px] text-white/45 tracking-wider">
                      TOP 5
                    </span>
                  </div>

                  {leaderboard.length > 0 ? (
                    <div className="flex flex-col divide-y divide-white/[0.07]">
                      {leaderboard.slice(0, 5).map((entry, idx) => {
                        const isSelf =
                          user !== null &&
                          entry.username.toLowerCase() === user.username.toLowerCase();
                        return (
                          <div
                            key={`${entry.username}-${idx}`}
                            className={[
                              'flex items-center justify-between px-1.5 py-1 rounded-[1px]',
                              isSelf ? 'bg-[#c9df42]/12' : '',
                            ].join(' ')}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={[
                                  'font-mono-tac text-[9.5px] font-bold w-6 shrink-0',
                                  idx === 0
                                    ? 'text-[#e3cc2e]'
                                    : idx === 1
                                      ? 'text-white/85'
                                      : idx === 2
                                        ? 'text-[#cf9a6e]'
                                        : 'text-white/45',
                                ].join(' ')}
                              >
                                #{String(idx + 1).padStart(2, '0')}
                              </span>
                              <span
                                className={[
                                  'font-mono-tac text-[10px] truncate',
                                  isSelf ? 'text-[#c9df42] font-bold' : 'text-white/85',
                                ].join(' ')}
                              >
                                {entry.username}
                                {isSelf ? ' (YOU)' : ''}
                              </span>
                            </div>
                            <span className="font-mono-tac text-[9.5px] font-bold text-[#e3cc2e] shrink-0">
                              W-{String(entry.highestWave).padStart(2, '0')}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-2.5 text-center font-mono-tac text-[9px] text-white/45 tracking-wider">
                      UPLINK STANDBY // NO LEADERBOARD RECORDS YET
                    </div>
                  )}
                </section>
              </div>

              {/* Bottom Footer Action: High-Impact COD Olive-Chartreuse Deploy CTA */}
              <div className="px-3 pt-2.5 safe-pb-lg shrink-0 bg-gradient-to-t from-[#070908] via-[#070908]/90 to-transparent">
                <button
                  type="button"
                  onClick={onDeploy}
                  className="vz-btn-sheen vz-press w-full flex items-center justify-between px-3.5 py-2.5 bg-[#c9df42] hover:bg-[#d8ee52] active:bg-[#b8ce34] text-[#0c100a] font-display-tac text-lg font-extrabold tracking-widest uppercase rounded-[2px] shadow-[0_0_24px_rgba(201,223,66,0.3)] cursor-pointer transition-all"
                >
                  <span className="w-6 h-6 rounded-[2px] bg-[#0c100a] text-[#c9df42] flex items-center justify-center text-[11px] font-bold shrink-0">
                    ▶
                  </span>
                  <span className="tracking-[0.16em] leading-none">DEPLOY TO COMBAT</span>
                  <span className="font-mono-tac text-[9px] font-bold opacity-70 shrink-0">
                    OP-09
                  </span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'armory' && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <ArmoryModal
                saveData={saveData}
                onUpdateSave={onUpdateSave}
                mode="embedded"
              />
            </div>
          )}

          {activeTab === 'shop' && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <ShopPanel saveData={saveData} onUpdateSave={onUpdateSave} />
            </div>
          )}

          {activeTab === 'training' && (
            <div className="flex-1 min-h-0 overflow-y-auto tac-scroll px-3 pb-3 flex flex-col gap-2">
              {/* Sub-Navigation Toggle: Passives vs Operation Milestones */}
              <div className="grid grid-cols-2 gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setTrainingSection('passives')}
                  className={[
                    'py-1.5 px-2.5 rounded-[2px] border font-display-tac text-[13px] font-bold tracking-[0.14em] uppercase cursor-pointer transition-all',
                    trainingSection === 'passives'
                      ? 'bg-[#c9df42]/18 border-[#c9df42]/70 text-[#dff266]'
                      : 'cod-glass text-white/60 hover:text-white/90',
                  ].join(' ')}
                >
                  PASSIVES
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setClaimedToast(null);
                    setTrainingSection('missions');
                  }}
                  className={[
                    'py-1.5 px-2.5 rounded-[2px] border font-display-tac text-[13px] font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-all',
                    trainingSection === 'missions'
                      ? 'bg-[#c9df42]/18 border-[#c9df42]/70 text-[#dff266]'
                      : 'cod-glass text-white/60 hover:text-white/90',
                  ].join(' ')}
                >
                  <Medal className="w-3.5 h-3.5 text-[#e3cc2e]" />
                  <span>MISSIONS</span>
                  {claimableMilestones > 0 && (
                    <span className="cod-tag-yellow px-1.5 py-[1px] text-[9px] leading-none rounded-[1px]">
                      {claimableMilestones}
                    </span>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between px-2 py-1.5 rounded-[2px] bg-black/35 backdrop-blur-md border border-white/10">
                <p className="font-mono-tac text-[8px] text-white/60 tracking-wider uppercase truncate">
                  {trainingSection === 'passives'
                    ? 'PERMANENT PASSIVES // PERSIST ACROSS ALL RUNS'
                    : 'OPERATION MILESTONES // GUARANTEED SUPPLY DROPS'}
                </p>
                <div className="flex items-center gap-1.5 shrink-0 ml-2 font-mono-tac text-[9px] font-bold">
                  <span className="text-[#e3cc2e]">{saveData.credits} CR</span>
                  <span className="text-white/25">·</span>
                  <span className="text-[#c9df42]">{saveData.parts} PT</span>
                </div>
              </div>

              {claimedToast && trainingSection === 'missions' && (
                <div className="px-2.5 py-1.5 rounded-[2px] bg-[#c9df42]/16 border border-[#c9df42]/55 font-mono-tac text-[9px] font-bold text-[#c9df42] tracking-wider">
                  ▸ {claimedToast}
                </div>
              )}

              {trainingSection === 'passives' ? (
                PASSIVE_UPGRADE_DEFS.map((def) => {
                  const level = saveData.passives[def.key];
                  const isMaxed = level >= def.maxLevel;
                  const cost = getPassiveCost(def, level);
                  const affordable = !isMaxed && saveData.credits >= cost;
                  const progressPct = Math.round((level / def.maxLevel) * 100);

                  return (
                    <div
                      key={def.key}
                      className="cod-glass rounded-[3px] p-3 flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-tac text-[8.5px] font-bold px-1.5 py-[1.5px] bg-black/45 border border-white/12 text-[#e3cc2e] rounded-[1px] shrink-0">
                              {def.code}
                            </span>
                            <h3 className="font-display-tac text-[18px] font-bold uppercase text-white leading-none tracking-wide truncate">
                              {def.name}
                            </h3>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="font-mono-tac text-[9px] text-white/55">
                              {def.effectPerLevel}
                            </span>
                            <span className="font-mono-tac text-[9.5px] font-bold text-[#c9df42]">
                              TOTAL: {formatPassiveBonus(def.key, level)}
                            </span>
                          </div>
                        </div>

                        <span className="font-mono-tac text-[9.5px] font-bold px-1.5 py-0.5 rounded-[1px] bg-black/40 border border-white/10 text-white/80 shrink-0">
                          LVL {level}/{def.maxLevel}
                        </span>
                      </div>

                      {/* Glowing Olive-Lime Progress Bar */}
                      <div className="w-full h-1.5 bg-black/55 border border-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#6c8a32] via-[#a7c93c] to-[#c9df42] shadow-[0_0_10px_rgba(201,223,66,0.5)] transition-all duration-300 ease-out"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>

                      {/* Upgrade Action Row */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tac text-[8.5px] uppercase tracking-wider text-white/45">
                          {def.shortLabel}
                        </span>
                        <button
                          type="button"
                          disabled={!affordable}
                          onClick={() => handleUpgradePassive(def.key)}
                          className={[
                            'vz-press px-3 py-1.5 rounded-[2px] border font-display-tac text-[13px] tracking-[0.12em] uppercase transition-all',
                            isMaxed
                              ? 'bg-[#c9df42]/15 border-[#c9df42]/45 text-[#c9df42] font-bold cursor-default'
                              : affordable
                                ? 'vz-btn-sheen bg-[#c9df42] hover:bg-[#d8ee52] border-[#e2f56e] text-[#0c100a] font-extrabold shadow-[0_0_14px_rgba(201,223,66,0.28)] cursor-pointer'
                                : 'bg-white/[0.04] border-white/10 text-white/35 font-bold cursor-not-allowed',
                          ].join(' ')}
                        >
                          {isMaxed ? '✓ MAXED' : `UPGRADE (${cost} CR)`}
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="flex flex-col gap-2">
                  {OPERATION_MILESTONES.map((def) => {
                    const progress = getMilestoneProgress(saveData, def);
                    const pct = Math.min(
                      100,
                      Math.round((progress.current / Math.max(1, progress.target)) * 100)
                    );
                    const claimable = progress.completed && !progress.claimed;
                    const previewGear: GearItem | null = def.rewardGear
                      ? {
                          id: `preview_${def.id}`,
                          kind: def.rewardGear.kind,
                          tier: def.rewardGear.tier,
                          level: 1,
                        }
                      : null;

                    return (
                      <div
                        key={def.id}
                        className={[
                          'cod-glass rounded-[3px] p-2.5 flex flex-col gap-2 transition-colors',
                          claimable
                            ? 'border-[#e3cc2e]/65 bg-gradient-to-r from-[#2c3318]/75 to-[#131715]/85'
                            : progress.claimed
                              ? 'opacity-65'
                              : '',
                        ].join(' ')}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono-tac text-[8px] font-bold px-1.5 py-[1.5px] bg-black/45 border border-white/12 text-[#e3cc2e] rounded-[1px] shrink-0">
                                {def.code}
                              </span>
                              <h3 className="font-display-tac text-[16px] font-bold uppercase text-white leading-none tracking-wide truncate">
                                {def.title}
                              </h3>
                            </div>
                            <div className="mt-1.5 w-full h-1.5 bg-black/55 border border-white/10 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-[#6c8a32] via-[#a7c93c] to-[#c9df42] transition-all duration-300 ease-out"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between mt-1 font-mono-tac text-[8px] text-white/55">
                              <span>{getRequirementLabel(def)}</span>
                              <span className={progress.completed ? 'text-[#c9df42] font-bold' : ''}>
                                {progress.current} / {progress.target}
                              </span>
                            </div>
                          </div>

                          {previewGear && (
                            <div className="w-[62px] h-[58px] shrink-0">
                              <GearTile item={previewGear} compact />
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                          <div className="flex items-center gap-2 font-mono-tac text-[9px] font-bold flex-wrap">
                            <span className="text-[#e3cc2e]">+{def.rewardCredits} CR</span>
                            <span className="text-[#c9df42] inline-flex items-center gap-0.5">
                              <Cpu className="w-2.5 h-2.5" />+{def.rewardParts} PT
                            </span>
                            {def.rewardGear && (
                              <span
                                className="text-[8.5px]"
                                style={{ color: TIER_STYLES[def.rewardGear.tier].textColor }}
                              >
                                {GEAR_META[def.rewardGear.kind].code}{' '}
                                {TIER_STYLES[def.rewardGear.tier].mkLabel}
                              </span>
                            )}
                          </div>

                          {progress.claimed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] bg-white/10 text-white/55 font-mono-tac text-[8.5px] font-bold uppercase shrink-0">
                              <CheckCircle2 className="w-3 h-3 text-[#c9df42]" />
                              CLAIMED
                            </span>
                          ) : claimable ? (
                            <button
                              type="button"
                              onClick={() => handleClaimMilestone(def)}
                              className="vz-btn-sheen vz-press px-3 py-1 rounded-[2px] bg-[#c9df42] hover:bg-[#d8ee52] text-[#0c100a] font-display-tac text-[12.5px] font-extrabold tracking-[0.12em] uppercase shadow-[0_0_16px_rgba(201,223,66,0.35)] cursor-pointer transition-colors shrink-0"
                            >
                              CLAIM REWARD
                            </button>
                          ) : (
                            <span className="px-2 py-1 rounded-[2px] bg-white/[0.04] border border-white/10 font-mono-tac text-[8px] text-white/40 uppercase shrink-0">
                              LOCKED
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          </div>
        </main>
      </div>

      {/* Operation Milestones Quick Drawer / Modal (from COMMAND tab) */}
      {missionsDrawerOpen && (
        <div
          className="vz-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#060908]/84 backdrop-blur-md p-2.5"
          role="dialog"
          aria-modal="true"
          aria-label="Operation Milestones and Rewards"
        >
          <div className="vz-modal-pop w-full max-w-[430px] max-h-[calc(100dvh-24px)] flex flex-col cod-glass-dark rounded-[2px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.85)]">
            <div className="h-[2px] w-full bg-gradient-to-r from-[#e3cc2e] via-[#c9df42]/65 to-transparent shrink-0" />

            <header className="px-3.5 py-2.5 border-b border-white/12 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <p className="font-mono-tac text-[8.5px] tracking-[0.18em] text-white/55 uppercase">
                  VANGUARD ZERO / REWARDS /
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <h2 className="font-display-tac text-[22px] font-extrabold leading-none text-white uppercase tracking-wide">
                    OPERATION MILESTONES
                  </h2>
                  {claimableMilestones > 0 && (
                    <span className="cod-tag-yellow px-1.5 py-[2px] text-[9.5px] leading-none rounded-[1px]">
                      {claimableMilestones} READY
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMissionsDrawerOpen(false)}
                aria-label="Close Operation Milestones"
                className="w-8 h-8 flex items-center justify-center cod-pill hover:border-white/30 text-white/80 hover:text-white rounded-full cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            {claimedToast && (
              <div className="px-3.5 py-1.5 bg-[#c9df42]/16 border-b border-[#c9df42]/40 font-mono-tac text-[9px] font-bold text-[#c9df42] tracking-wider shrink-0">
                ▸ {claimedToast}
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto tac-scroll p-3 flex flex-col gap-2">
              {OPERATION_MILESTONES.map((def) => {
                const progress = getMilestoneProgress(saveData, def);
                const pct = Math.min(
                  100,
                  Math.round((progress.current / Math.max(1, progress.target)) * 100)
                );
                const claimable = progress.completed && !progress.claimed;
                const previewGear: GearItem | null = def.rewardGear
                  ? {
                      id: `drawer_preview_${def.id}`,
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
                        ? 'border-[#e3cc2e]/65 bg-gradient-to-r from-[#2c3318]/75 to-[#131715]/85'
                        : progress.claimed
                          ? 'opacity-60'
                          : '',
                    ].join(' ')}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-tac text-[8px] font-bold px-1.5 py-[1.5px] bg-black/45 border border-white/12 text-[#e3cc2e] rounded-[1px] shrink-0">
                            {def.code}
                          </span>
                          <h3 className="font-display-tac text-[16px] font-bold uppercase text-white leading-none tracking-wide truncate">
                            {def.title}
                          </h3>
                        </div>
                        <div className="mt-1.5 w-full h-1.5 bg-black/55 border border-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#6c8a32] via-[#a7c93c] to-[#c9df42] transition-all duration-300 ease-out"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between mt-1 font-mono-tac text-[8px] text-white/55">
                          <span>{getRequirementLabel(def)}</span>
                          <span className={progress.completed ? 'text-[#c9df42] font-bold' : ''}>
                            {progress.current} / {progress.target}
                          </span>
                        </div>
                      </div>

                      {previewGear && (
                        <div className="w-[62px] h-[58px] shrink-0">
                          <GearTile item={previewGear} compact />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                      <div className="flex items-center gap-2 font-mono-tac text-[9px] font-bold flex-wrap">
                        <span className="text-[#e3cc2e]">+{def.rewardCredits} CR</span>
                        <span className="text-[#c9df42] inline-flex items-center gap-0.5">
                          <Cpu className="w-2.5 h-2.5" />+{def.rewardParts} PT
                        </span>
                        {def.rewardGear && (
                          <span
                            className="text-[8.5px]"
                            style={{ color: TIER_STYLES[def.rewardGear.tier].textColor }}
                          >
                            {GEAR_META[def.rewardGear.kind].code}{' '}
                            {TIER_STYLES[def.rewardGear.tier].mkLabel}
                          </span>
                        )}
                      </div>

                      {progress.claimed ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] bg-white/10 text-white/55 font-mono-tac text-[8.5px] font-bold uppercase shrink-0">
                          <CheckCircle2 className="w-3 h-3 text-[#c9df42]" />
                          CLAIMED
                        </span>
                      ) : claimable ? (
                        <button
                          type="button"
                          onClick={() => handleClaimMilestone(def)}
                          className="vz-btn-sheen vz-press px-3 py-1 rounded-[2px] bg-[#c9df42] hover:bg-[#d8ee52] text-[#0c100a] font-display-tac text-[12.5px] font-extrabold tracking-[0.12em] uppercase shadow-[0_0_16px_rgba(201,223,66,0.35)] cursor-pointer transition-colors shrink-0"
                        >
                          CLAIM REWARD
                        </button>
                      ) : (
                        <span className="px-2 py-1 rounded-[2px] bg-white/[0.04] border border-white/10 font-mono-tac text-[8px] text-white/40 uppercase shrink-0">
                          IN PROGRESS
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
