import React, { useMemo, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Crosshair,
  Link2,
  Loader2,
  LogOut,
  Play,
  RefreshCw,
  Sliders,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  PASSIVE_UPGRADE_DEFS,
  computeOperatorStats,
  getOperatorXpForLevel,
  getPassiveCost,
} from '../data/gameData';
import type { AuthUser, LeaderboardEntry } from '../types/api';
import type { PassiveUpgrades, PlayerSaveData } from '../types/game';
import { countAvailableMerges } from '../utils/storage';
import { ArmoryModal } from './ArmoryModal';
import { GearTile } from './GearTile';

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

type BaseTab = 'command' | 'armory' | 'training';

function formatPassiveBonus(key: keyof PassiveUpgrades, level: number): string {
  switch (key) {
    case 'hp':
      return `+${level * 18} HP`;
    case 'fireRate':
      return `+${level * 4}% ROF`;
    case 'armorPen':
      return `+${level * 4}% AP`;
    case 'critChance':
      return `+${(level * 2.5).toFixed(1)}% CRIT`;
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
  const [activeTab, setActiveTab] = useState<BaseTab>('command');

  const stats = useMemo(() => computeOperatorStats(saveData), [saveData]);
  const xpNeeded = getOperatorXpForLevel(saveData.operatorLevel);
  const xpPct = Math.min(100, Math.round((saveData.operatorXp / Math.max(1, xpNeeded)) * 100));

  const mergeCount = useMemo(() => countAvailableMerges(saveData), [saveData]);

  const canAffordAnyPassive = useMemo(() => {
    return PASSIVE_UPGRADE_DEFS.some((def) => {
      const lvl = saveData.passives[def.key];
      return lvl < def.maxLevel && saveData.credits >= getPassiveCost(def, lvl);
    });
  }, [saveData.credits, saveData.passives]);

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

  const renderSyncControl = () => {
    if (!user) {
      return (
        <button
          type="button"
          onClick={onOpenBindAccount}
          className="inline-flex items-center gap-1 px-2 py-1 bg-[#2b2416] hover:bg-[#3a301d] border border-[#cf9c3e]/80 text-[#f0cb7e] font-mono-tac text-[9px] font-bold tracking-wider rounded-[2px] cursor-pointer transition-colors"
        >
          <Link2 className="w-3 h-3" />
          LOCAL GUEST · BIND
        </button>
      );
    }

    const statusConfig = {
      synced: {
        label: 'CLOUD SYNCED',
        color: 'text-[#87c787] border-[#436443] bg-[#1a261a]',
        icon: <Cloud className="w-3 h-3" />,
      },
      idle: {
        label: 'CLOUD READY',
        color: 'text-[#9aa39e] border-[#394245] bg-[#1b2022]',
        icon: <Cloud className="w-3 h-3" />,
      },
      syncing: {
        label: 'SYNCING...',
        color: 'text-[#e6be6c] border-[#8c6b2a] bg-[#2a2214]',
        icon: <Loader2 className="w-3 h-3 animate-spin" />,
      },
      offline: {
        label: 'OFFLINE',
        color: 'text-[#9aa39e] border-[#454d50] bg-[#1d2224]',
        icon: <CloudOff className="w-3 h-3" />,
      },
      error: {
        label: 'SYNC ERR',
        color: 'text-[#eb8475] border-[#8c3a2e] bg-[#2b1815]',
        icon: <RefreshCw className="w-3 h-3" />,
      },
    }[syncStatus];

    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onManualSync}
          disabled={syncStatus === 'syncing'}
          title="Manual Cloud Sync"
          className={`inline-flex items-center gap-1 px-1.5 py-1 border font-mono-tac text-[8.5px] font-bold tracking-wider rounded-[2px] cursor-pointer disabled:cursor-wait ${statusConfig.color}`}
        >
          {statusConfig.icon}
          {statusConfig.label}
        </button>
        <button
          type="button"
          onClick={onLogout}
          title="Sign Out"
          aria-label="Sign out"
          className="p-1 bg-[#1e2326] hover:bg-[#2a3135] border border-[#3a4346] text-[#9aa39e] hover:text-[#e5e2d8] rounded-[2px] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  return (
    <div className="w-full max-w-[480px] h-full mx-auto flex flex-col bg-[#111415] text-[#d6d3c9] border-x border-[#252c2f] overflow-hidden">
      {/* Top Operator Header Bar */}
      <header className="px-3 py-2.5 bg-[#171b1d] border-b border-[#2f383b] shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 bg-[#222a1d] border border-[#617344] rounded-[2px] flex flex-col items-center justify-center shrink-0">
              <span className="font-mono-tac text-[7.5px] text-[#8fa370] leading-none">
                LVL
              </span>
              <span className="font-mono-tac text-[12px] font-bold text-[#ece9df] leading-none mt-0.5">
                {String(saveData.operatorLevel).padStart(2, '0')}
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono-tac text-[12px] font-bold tracking-wider text-[#ece9df] truncate uppercase">
                  {user?.username ?? 'GUEST-OP'}
                </span>
              </div>
              {/* Operator XP Bar */}
              <div className="flex items-center gap-1.5 mt-1">
                <div className="w-24 h-1.5 bg-[#0e1112] border border-[#2d3538] overflow-hidden rounded-[1px]">
                  <div
                    className="h-full bg-[#6ea86e] transition-all duration-300"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <span className="font-mono-tac text-[8.5px] text-[#7e8783]">
                  {saveData.operatorXp}/{xpNeeded} XP
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              title={saveData.soundEnabled ? 'Mute Tactical Audio' : 'Enable Tactical Audio'}
              aria-label={saveData.soundEnabled ? 'Mute audio' : 'Unmute audio'}
              className="p-1 bg-[#1e2326] hover:bg-[#2a3135] border border-[#3a4346] text-[#9aa39e] rounded-[2px] cursor-pointer"
            >
              {saveData.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#8cc98c]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-[#757d7a]" />
              )}
            </button>
            {renderSyncControl()}
          </div>
        </div>

        {/* Second Telemetry Row: Credits + Highest Wave + Total Kills */}
        <div className="grid grid-cols-3 gap-1.5 mt-2 pt-2 border-t border-[#252c2f]">
          <div className="px-2 py-1 bg-[#111516] border border-[#2a3235] rounded-[2px] flex items-center justify-between">
            <span className="font-mono-tac text-[8.5px] text-[#7c8581]">CREDITS</span>
            <span className="font-mono-tac text-[11px] font-bold text-[#cf9c3e]">
              {saveData.credits} CR
            </span>
          </div>
          <div className="px-2 py-1 bg-[#111516] border border-[#2a3235] rounded-[2px] flex items-center justify-between">
            <span className="font-mono-tac text-[8.5px] text-[#7c8581]">RECORD</span>
            <span className="font-mono-tac text-[11px] font-bold text-[#a9c47f]">
              MAX W-{String(saveData.highestWave).padStart(2, '0')}
            </span>
          </div>
          <div className="px-2 py-1 bg-[#111516] border border-[#2a3235] rounded-[2px] flex items-center justify-between">
            <span className="font-mono-tac text-[8.5px] text-[#7c8581]">KIA LOG</span>
            <span className="font-mono-tac text-[11px] font-bold text-[#d6d3c9]">
              {saveData.totalKills}
            </span>
          </div>
        </div>
      </header>

      {/* Main Dynamic Tab Body */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {activeTab === 'command' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto tac-scroll p-3 flex flex-col gap-2.5 tac-grid-bg">
              {/* Tactical Mission Briefing Card */}
              <section className="tac-panel tac-corner rounded-[2px] p-3 border border-[#3e484c]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tac text-[9px] font-bold tracking-[0.18em] text-[#cf9c3e] uppercase">
                    ACTIVE THEATER // SECTOR 09
                  </span>
                  <span className="font-mono-tac text-[8.5px] px-1.5 py-[1px] bg-[#2a1917] border border-[#7a352c] text-[#eb8a7b] rounded-[1px] tracking-wider">
                    THREAT: HIGH
                  </span>
                </div>
                <h1 className="font-mono-tac text-[16px] font-bold tracking-wider text-[#f0ede3] mt-1 uppercase">
                  OPERATION: ASHEN HIVE
                </h1>
                <p className="font-sans-tac text-[11.5px] text-[#9ea6a1] leading-snug mt-1">
                  Hold perimeter against escalating insectoid waves. Collect supply crates,
                  merge weapon modules between waves, and eliminate Brood Mothers every 5th wave.
                </p>
              </section>

              {/* Combat Readiness Stats Summary */}
              <section className="tac-panel rounded-[2px] p-2.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono-tac text-[9.5px] font-bold tracking-widest text-[#9aa39e] uppercase">
                    COMBAT READINESS TELEMETRY
                  </span>
                  <span className="font-mono-tac text-[9px] text-[#6ea86e]">
                    SYSTEMS NOMINAL
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: 'DMG', value: damageDisplay, accent: '#e5e2d8' },
                    { label: 'ROF', value: `${stats.fireRate.toFixed(1)}/s`, accent: '#e5e2d8' },
                    { label: 'AP%', value: `${Math.round(stats.armorPen * 100)}%`, accent: '#cf9c3e' },
                    { label: 'CRIT%', value: `${Math.round(stats.critChance * 100)}%`, accent: '#cf9c3e' },
                    { label: 'MAX HP', value: `${stats.maxHp}`, accent: '#7fd17f' },
                    { label: 'ARMOR', value: `${stats.flatArmor}`, accent: '#8cc9df' },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="px-2 py-1.5 bg-[#121617] border border-[#293134] rounded-[2px] flex items-center justify-between"
                    >
                      <span className="font-mono-tac text-[8.5px] tracking-wider text-[#7c8581]">
                        {stat.label}
                      </span>
                      <span
                        className="font-mono-tac text-[11.5px] font-bold"
                        style={{ color: stat.accent }}
                      >
                        {stat.value}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Equipped Loadout Strip Preview */}
              <section className="tac-panel rounded-[2px] p-2.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono-tac text-[9.5px] font-bold tracking-widest text-[#9aa39e] uppercase">
                    EQUIPPED LOADOUT
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('armory')}
                    className="font-mono-tac text-[9px] font-bold tracking-wider text-[#cf9c3e] hover:underline cursor-pointer"
                  >
                    MODIFY IN ARMORY ▸
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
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
                        className="h-[68px] text-left rounded-[2px] cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#cf9c3e]"
                      >
                        {item ? (
                          <GearTile item={item} compact />
                        ) : (
                          <div className="w-full h-full border border-dashed border-[#30383b] bg-[#14181a] rounded-[2px] flex flex-col items-center justify-center gap-0.5">
                            <span className="font-mono-tac text-[8.5px] tracking-widest text-[#5d686b]">
                              {label}
                            </span>
                            <span className="font-mono-tac text-[7.5px] text-[#454f52]">
                              EMPTY
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Compact Top-5 Global Ops Leaderboard */}
              <section className="tac-panel rounded-[2px] p-2.5">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-[#cf9c3e]" />
                    <span className="font-mono-tac text-[9.5px] font-bold tracking-widest text-[#9aa39e] uppercase">
                      GLOBAL OPS LEADERBOARD
                    </span>
                  </div>
                  <span className="font-mono-tac text-[8.5px] text-[#6d7774]">TOP 5</span>
                </div>

                {leaderboard.length > 0 ? (
                  <div className="flex flex-col divide-y divide-[#242b2e] border border-[#262e31] bg-[#121617] rounded-[2px]">
                    {leaderboard.slice(0, 5).map((entry, idx) => {
                      const isSelf =
                        user !== null &&
                        entry.username.toLowerCase() === user.username.toLowerCase();
                      return (
                        <div
                          key={`${entry.username}-${idx}`}
                          className={[
                            'flex items-center justify-between px-2.5 py-1.5',
                            isSelf ? 'bg-[#22291e]' : '',
                          ].join(' ')}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={[
                                'font-mono-tac text-[10px] font-bold w-6 shrink-0',
                                idx === 0
                                  ? 'text-[#e8ba58]'
                                  : idx === 1
                                    ? 'text-[#c3cbc7]'
                                    : idx === 2
                                      ? 'text-[#c48d62]'
                                      : 'text-[#6e7875]',
                              ].join(' ')}
                            >
                              #{String(idx + 1).padStart(2, '0')}
                            </span>
                            <span
                              className={[
                                'font-mono-tac text-[10.5px] truncate',
                                isSelf ? 'text-[#a9d48b] font-bold' : 'text-[#d6d3c9]',
                              ].join(' ')}
                            >
                              {entry.username}
                              {isSelf ? ' (YOU)' : ''}
                            </span>
                          </div>
                          <span className="font-mono-tac text-[10px] font-bold text-[#cf9c3e] shrink-0">
                            W-{String(entry.highestWave).padStart(2, '0')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-3 text-center border border-[#262e31] bg-[#121617] rounded-[2px] font-mono-tac text-[9.5px] text-[#6d7774] tracking-wider">
                    UPLINK STANDBY // NO LEADERBOARD RECORDS YET
                  </div>
                )}
              </section>
            </div>

            {/* Pinned Primary Deploy CTA on Command Tab */}
            <div className="px-3 py-2.5 bg-[#15191b] border-t border-[#2b3336] shrink-0">
              <button
                type="button"
                onClick={onDeploy}
                className="w-full flex items-center justify-center gap-2.5 py-3 px-4 bg-[#56633d] hover:bg-[#667549] active:bg-[#495533] border border-[#9bb170] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] text-[#f5f2e9] font-mono-tac text-[13.5px] font-bold tracking-[0.16em] uppercase rounded-[2px] cursor-pointer transition-colors"
              >
                <Play className="w-4 h-4 fill-[#cf9c3e] text-[#cf9c3e]" />
                DEPLOY TO COMBAT
              </button>
            </div>
          </div>
        )}

        {activeTab === 'armory' && (
          <div className="flex-1 min-h-0">
            <ArmoryModal
              saveData={saveData}
              onUpdateSave={onUpdateSave}
              mode="embedded"
            />
          </div>
        )}

        {activeTab === 'training' && (
          <div className="flex-1 overflow-y-auto tac-scroll p-3 flex flex-col gap-2.5 tac-grid-bg">
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 className="font-mono-tac text-[11px] font-bold tracking-widest text-[#e5e2d8] uppercase">
                  OPERATOR CONDITIONING
                </h2>
                <p className="font-mono-tac text-[9px] text-[#7e8783] tracking-wider">
                  PERMANENT COMBAT PASSIVES PERSIST ACROSS ALL RUNS
                </p>
              </div>
              <div className="px-2 py-0.5 bg-[#161a1c] border border-[#3a4346] rounded-[2px]">
                <span className="font-mono-tac text-[11px] font-bold text-[#cf9c3e]">
                  {saveData.credits} CR
                </span>
              </div>
            </div>

            {PASSIVE_UPGRADE_DEFS.map((def) => {
              const level = saveData.passives[def.key];
              const isMaxed = level >= def.maxLevel;
              const cost = getPassiveCost(def, level);
              const affordable = !isMaxed && saveData.credits >= cost;
              const progressPct = Math.round((level / def.maxLevel) * 100);

              return (
                <div
                  key={def.key}
                  className="tac-panel rounded-[2px] p-3 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-tac text-[9px] font-bold px-1.5 py-[1px] bg-[#101415] border border-[#3a4346] text-[#cf9c3e] rounded-[1px]">
                          {def.code}
                        </span>
                        <h3 className="font-sans-tac text-[13px] font-bold text-[#ece9df] truncate">
                          {def.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mono-tac text-[9.5px] text-[#848c88]">
                          {def.effectPerLevel}
                        </span>
                        <span className="font-mono-tac text-[10px] font-bold text-[#7fd17f]">
                          TOTAL: {formatPassiveBonus(def.key, level)}
                        </span>
                      </div>
                    </div>

                    <span className="font-mono-tac text-[10px] font-bold text-[#c9c7bd] shrink-0">
                      LVL {level}/{def.maxLevel}
                    </span>
                  </div>

                  {/* Level Progress Bar */}
                  <div className="w-full h-2 bg-[#0e1112] border border-[#2c3437] rounded-[1px] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#56633d] to-[#87a85d] transition-all duration-200"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>

                  {/* Upgrade Action */}
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => handleUpgradePassive(def.key)}
                      className={[
                        'px-3 py-1.5 rounded-[2px] border font-mono-tac text-[10.5px] font-bold tracking-wider transition-colors',
                        isMaxed
                          ? 'bg-[#1a241a] border-[#426142] text-[#78b378] cursor-default'
                          : affordable
                            ? 'bg-[#362c18] hover:bg-[#493b1f] border-[#cf9c3e] text-[#f2cd80] cursor-pointer'
                            : 'bg-[#1a1f21] border-[#30383b] text-[#616b68] cursor-not-allowed',
                      ].join(' ')}
                    >
                      {isMaxed ? 'MAXED OUT' : `UPGRADE (${cost} CR)`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Bottom Thumb-Friendly 3-Tab Navigation Bar */}
      <nav
        aria-label="Base Camp Navigation"
        className="grid grid-cols-3 bg-[#161a1c] border-t border-[#30383b] shrink-0"
      >
        {(
          [
            {
              id: 'command',
              label: 'COMMAND',
              icon: <Crosshair className="w-4 h-4" />,
              badge: false,
              badgeColor: '',
            },
            {
              id: 'armory',
              label: 'ARMORY',
              icon: <Wrench className="w-4 h-4" />,
              badge: mergeCount > 0,
              badgeColor: 'bg-[#cf9c3e]',
            },
            {
              id: 'training',
              label: 'TRAINING',
              icon: <Sliders className="w-4 h-4" />,
              badge: canAffordAnyPassive,
              badgeColor: 'bg-[#6ea86e]',
            },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={[
                'relative flex flex-col items-center justify-center gap-1 py-2.5 font-mono-tac text-[10px] font-bold tracking-[0.14em] uppercase transition-colors cursor-pointer border-t-2',
                isActive
                  ? 'bg-[#1e2426] text-[#f2cd80] border-[#cf9c3e]'
                  : 'text-[#7e8783] hover:text-[#c7c5bc] border-transparent',
              ].join(' ')}
            >
              <div className="relative">
                {tab.icon}
                {tab.badge && (
                  <span
                    className={`absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full ${tab.badgeColor}`}
                  />
                )}
              </div>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
