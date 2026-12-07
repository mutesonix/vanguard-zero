import React from 'react';
import {
  Crosshair,
  LogOut,
  Radio,
  ShieldAlert,
  Skull,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FIELD_PERKS, TIER_STYLES } from '../data/gameData';
import type { ActiveRunPerkState, CombatHudSnapshot, PerkId } from '../types/game';

export interface CombatHUDProps {
  snapshot: CombatHudSnapshot;
  activePerks: ActiveRunPerkState;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onRetreatToBase: () => void;
}

const PERK_BY_ID = new Map(FIELD_PERKS.map((p) => [p.id, p]));

export const CombatHUD: React.FC<CombatHUDProps> = ({
  snapshot,
  activePerks,
  soundEnabled,
  onToggleSound,
  onRetreatToBase,
}) => {
  const hpPct = Math.max(0, Math.min(100, (snapshot.hp / Math.max(1, snapshot.maxHp)) * 100));
  const xpPct = Math.max(
    0,
    Math.min(100, (snapshot.runXp / Math.max(1, snapshot.runXpToNext)) * 100)
  );
  const bossPct =
    snapshot.bossName && snapshot.bossMaxHp > 0
      ? Math.max(0, Math.min(100, (snapshot.bossHp / snapshot.bossMaxHp) * 100))
      : 0;

  const tierStyle = TIER_STYLES[snapshot.weaponTier];
  const waveFormatted = String(snapshot.wave).padStart(2, '0');

  const hpBarColor =
    hpPct <= 30 ? 'bg-[#c44536]' : hpPct <= 55 ? 'bg-[#cf9c3e]' : 'bg-[#6ea86e]';

  // Magazine block readout (cap visible blocks to 12 for crisp alignment)
  const blockCount = Math.min(12, Math.max(4, snapshot.maxAmmo));
  const filledBlocks = snapshot.reloading
    ? Math.floor(snapshot.reloadProgress * blockCount)
    : Math.ceil((snapshot.ammo / Math.max(1, snapshot.maxAmmo)) * blockCount);

  const perkEntries = (Object.entries(activePerks.stacks) as [PerkId, number][]).filter(
    ([, count]) => count > 0
  );

  const chatterAccent =
    snapshot.chatter?.priority === 'critical'
      ? 'border-l-[#c44536] text-[#eb8d80]'
      : snapshot.chatter?.priority === 'warning'
        ? 'border-l-[#cf9c3e] text-[#e5bf6e]'
        : 'border-l-[#6ea86e] text-[#b4ccb0]';

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2 select-none">
      {/* TOP TACTICAL STACK */}
      <div className="flex flex-col gap-1.5">
        {/* ATAK / Squad-style Top Bar */}
        <div className="flex items-center justify-between gap-1.5 border border-[#343d40] bg-[#131718]/90 px-2 py-1.5 backdrop-blur-[2px]">
          {/* Sector + Wave */}
          <div className="flex flex-col leading-none">
            <div className="font-mono-tac flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#d6d3c9]">
              <span className="inline-block h-1.5 w-1.5 bg-[#6ea86e]" />
              <span>SEC-04 // WAVE {waveFormatted}</span>
            </div>
            <div className="font-mono-tac mt-1 flex items-center gap-2.5 text-[9.5px] text-[#8f9894]">
              <span className="flex items-center gap-1">
                <Crosshair className="h-2.5 w-2.5 text-[#cf9c3e]" />
                <span className="text-[#d6d3c9]">{snapshot.enemiesRemaining}</span>
                <span>/{snapshot.enemiesTotal}</span>
              </span>
              <span className="flex items-center gap-1">
                <Skull className="h-2.5 w-2.5 text-[#9ca39f]" />
                <span className="text-[#d6d3c9]">{snapshot.kills}</span>
              </span>
              <span className="text-[#cf9c3e]">CR {snapshot.creditsEarned}</span>
            </div>
          </div>

          {/* Interactive Controls */}
          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute audio' : 'Unmute audio'}
              className="flex h-7 w-7 items-center justify-center border border-[#384245] bg-[#1c2123] text-[#c7c5bc] transition-colors hover:border-[#6e7d79] hover:text-white active:bg-[#262d30]"
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-[#848c88]" />}
            </button>
            <button
              type="button"
              onClick={onRetreatToBase}
              title="Retreat to Base (RTB)"
              className="font-mono-tac flex h-7 items-center gap-1 border border-[#523431] bg-[#241817] px-2 text-[10px] font-semibold tracking-wider text-[#d98478] transition-colors hover:border-[#c44536] hover:text-[#f0a59b] active:bg-[#331e1c]"
            >
              <LogOut className="h-3 w-3" />
              <span>RTB</span>
            </button>
          </div>
        </div>

        {/* Boss Health Banner */}
        {snapshot.bossName && (
          <div className="border border-[#783129] bg-[#1a1212]/92 px-2.5 py-1.5">
            <div className="font-mono-tac mb-1 flex items-center justify-between text-[10px] font-bold tracking-wider">
              <span className="flex items-center gap-1.5 text-[#eb7c6c]">
                <ShieldAlert className="h-3.5 w-3.5 text-[#c44536]" />
                PRIORITY TARGET // {snapshot.bossName}
              </span>
              <span className="text-[#d6d3c9]">
                {snapshot.bossHp}/{snapshot.bossMaxHp}
              </span>
            </div>
            <div className="h-2 w-full bg-[#2a1b1a] p-[1px]">
              <div
                className="h-full bg-gradient-to-r from-[#a8382b] to-[#d9614a] transition-[width] duration-75"
                style={{ width: `${bossPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Tactical Radio Chatter Subtitle Bar */}
        {snapshot.chatter && (
          <div
            className={`flex items-center gap-2 border border-[#2c3436] border-l-2 bg-[#121617]/86 px-2 py-1 ${chatterAccent}`}
          >
            <Radio className="h-3 w-3 shrink-0 opacity-80" />
            <div className="font-mono-tac truncate text-[10px] leading-tight">
              <span className="mr-1.5 font-bold opacity-95">[{snapshot.chatter.callsign}]</span>
              <span className="text-[#d6d3c9]">{snapshot.chatter.text}</span>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM TACTICAL STATUS STRIP */}
      <div className="flex flex-col gap-1">
        {/* Compact Active Field Perk Badges */}
        {perkEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            {perkEntries.map(([id, count]) => {
              const def = PERK_BY_ID.get(id);
              return (
                <div
                  key={id}
                  className="font-mono-tac flex items-center gap-1 border border-[#3a4538] bg-[#141916]/88 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-[#a8bf9b]"
                >
                  <span>{def?.code ?? id.toUpperCase()}</span>
                  <span className="text-[#cf9c3e]">×{count}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Operator Vitals, Magazine & Weapon Strip */}
        <div className="border border-[#333c3f] bg-[#121617]/90 px-2 py-1.5 backdrop-blur-[2px]">
          <div className="flex items-center justify-between gap-2">
            {/* HP Column */}
            <div className="min-w-0 flex-1">
              <div className="font-mono-tac mb-0.5 flex items-center justify-between text-[9.5px] leading-none">
                <span className="tracking-wider text-[#8d9692]">ARMOR/HP</span>
                <span className="font-bold text-[#d6d3c9]">
                  {snapshot.hp}
                  <span className="text-[#78807c]">/{snapshot.maxHp}</span>
                </span>
              </div>
              <div className="h-2 w-full bg-[#22282a] p-[1px]">
                <div
                  className={`h-full transition-[width] duration-75 ${hpBarColor}`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {/* Divider */}
            <div className="h-6 w-[1px] bg-[#2c3437]" />

            {/* Ammo & Weapon Column */}
            <div className="w-[144px] shrink-0">
              <div className="font-mono-tac mb-0.5 flex items-center justify-between text-[9.5px] leading-none">
                <span
                  className="px-1 py-[1px] text-[8.5px] font-bold tracking-wider"
                  style={{
                    backgroundColor: tierStyle.badgeBg,
                    color: tierStyle.textColor,
                    border: `1px solid ${tierStyle.borderColor}`,
                  }}
                >
                  {snapshot.weaponLabel} {tierStyle.mkLabel}
                </span>
                {snapshot.reloading ? (
                  <span className="font-bold text-[#cf9c3e]">
                    RLD {Math.round(snapshot.reloadProgress * 100)}%
                  </span>
                ) : (
                  <span className="font-bold text-[#d6d3c9]">
                    {snapshot.ammo}
                    <span className="text-[#78807c]">/{snapshot.maxAmmo}</span>
                  </span>
                )}
              </div>

              {/* Magazine visual ticks */}
              <div className="flex h-2 items-center gap-[2px]">
                {Array.from({ length: blockCount }).map((_, idx) => {
                  const active = idx < filledBlocks;
                  const blockColor = snapshot.reloading
                    ? active
                      ? 'bg-[#cf9c3e]'
                      : 'bg-[#262b2c]'
                    : active
                      ? snapshot.ammo <= Math.max(2, Math.floor(snapshot.maxAmmo * 0.25))
                        ? 'bg-[#cf9c3e]'
                        : 'bg-[#b7b4a8]'
                      : 'bg-[#252a2c]';
                  return <div key={idx} className={`h-full flex-1 ${blockColor}`} />;
                })}
              </div>
            </div>
          </div>

          {/* Thin Run Level & XP Bar */}
          <div className="mt-1.5 flex items-center gap-2">
            <span className="font-mono-tac shrink-0 text-[9px] font-bold tracking-wider text-[#8fa883]">
              OP LVL {String(snapshot.runLevel).padStart(2, '0')}
            </span>
            <div className="h-1 flex-1 bg-[#202627]">
              <div
                className="h-full bg-[#6ea86e] transition-[width] duration-100"
                style={{ width: `${xpPct}%` }}
              />
            </div>
            <span className="font-mono-tac shrink-0 text-[8.5px] text-[#7c8580]">
              {snapshot.runXp}/{snapshot.runXpToNext} XP
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
