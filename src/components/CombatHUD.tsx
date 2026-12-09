import React from 'react';
import {
  Camera,
  Crosshair,
  LogOut,
  Radio,
  Settings,
  ShieldAlert,
  Skull,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { FIELD_PERKS, TIER_STYLES } from '../data/gameData';
import { translate } from '../i18n/translations';
import type {
  ActiveRunPerkState,
  CameraMode,
  CombatHudSnapshot,
  LanguageCode,
  PerkId,
} from '../types/game';
import { getPerkAccent, PerkIcon } from './PerkIcon';

export interface CombatHUDProps {
  snapshot: CombatHudSnapshot;
  activePerks: ActiveRunPerkState;
  soundEnabled: boolean;
  cameraMode?: CameraMode;
  selectedSector?: number;
  language?: LanguageCode;
  onToggleSound: () => void;
  onToggleCameraMode?: () => void;
  onOpenSettings?: () => void;
  onRetreatToBase: () => void;
  onTriggerUltimate?: () => void;
}

const PERK_BY_ID = new Map(FIELD_PERKS.map((p) => [p.id, p]));

export const CombatHUD: React.FC<CombatHUDProps> = ({
  snapshot,
  activePerks,
  soundEnabled,
  cameraMode = 'tactical',
  selectedSector = 0,
  language,
  onToggleSound,
  onToggleCameraMode,
  onOpenSettings,
  onRetreatToBase,
  onTriggerUltimate,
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
  const sectorNum = selectedSector + Math.floor((Math.max(1, snapshot.wave) - 1) / 10) + 1;
  const sectorCode = `SEC-${String(sectorNum).padStart(2, '0')}`;

  const hpBarColor =
    hpPct <= 30
      ? 'bg-[#d94c3d] shadow-[0_0_8px_rgba(217,76,61,0.55)]'
      : hpPct <= 55
        ? 'bg-[#e3cc2e] shadow-[0_0_8px_rgba(227,204,46,0.45)]'
        : 'bg-gradient-to-r from-[#88be5c] to-[#c9df42] shadow-[0_0_8px_rgba(201,223,66,0.45)]';

  const isMeleeWeapon = snapshot.maxAmmo >= 500;
  // Magazine block readout (cap visible blocks to 12 for crisp mobile alignment)
  const blockCount = isMeleeWeapon ? 8 : Math.min(12, Math.max(4, snapshot.maxAmmo));
  const filledBlocks = isMeleeWeapon
    ? blockCount
    : snapshot.reloading
      ? Math.floor(snapshot.reloadProgress * blockCount)
      : Math.ceil((snapshot.ammo / Math.max(1, snapshot.maxAmmo)) * blockCount);

  const isLowAmmo = !isMeleeWeapon && snapshot.ammo <= Math.max(2, Math.floor(snapshot.maxAmmo * 0.25));

  const perkEntries = (Object.entries(activePerks.stacks) as [PerkId, number][]).filter(
    ([, count]) => count > 0
  );

  const chatterAccent =
    snapshot.chatter?.priority === 'critical'
      ? 'border-l-[#d94c3d] text-[#ff9c92]'
      : snapshot.chatter?.priority === 'warning'
        ? 'border-l-[#e3cc2e] text-[#f2de63]'
        : 'border-l-[#c9df42] text-[#d5ea67]';

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between px-2 safe-pt safe-pb-lg select-none">
      {/* TOP TACTICAL STACK */}
      <div className="flex flex-col gap-1.5">
        {/* Frosted Slim Top Bar */}
        <div className="cod-glass rounded-[2px] px-2.5 py-1.5 flex items-center justify-between gap-2">
          {/* Left: Wave + Micro Tag + Telemetry */}
          <div className="min-w-0 flex flex-col leading-none">
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#c9df42] shadow-[0_0_6px_rgba(201,223,66,0.9)] shrink-0" />
              <span className="font-display-tac text-[15px] font-extrabold tracking-wider text-white leading-none uppercase whitespace-nowrap">
                {translate(language, 'hud_wave')} {waveFormatted}
              </span>
              <span className="cod-tag-yellow px-1.5 py-[1px] text-[9px] rounded-[1px] leading-none uppercase">
                {sectorCode}
              </span>
            </div>

            <div className="font-mono-tac mt-1 flex items-center gap-2 text-[9.5px] text-white/55 leading-none whitespace-nowrap">
              <span className="flex items-center gap-0.5" title="Hostiles remaining">
                <Crosshair className="h-2.5 w-2.5 text-[#c9df42] shrink-0" />
                <span className="text-white font-semibold">{snapshot.enemiesRemaining}</span>
                <span>/{snapshot.enemiesTotal}</span>
              </span>
              <span className="flex items-center gap-0.5" title="Confirmed kills">
                <Skull className="h-2.5 w-2.5 text-white/55 shrink-0" />
                <span className="text-white/90 font-semibold">{snapshot.kills}</span>
              </span>
              <span className="flex items-center gap-1" title="Credits & Tech Parts earned">
                <span className="text-[#e3cc2e] font-semibold">CR {snapshot.creditsEarned}</span>
                <span className="text-white/30">·</span>
                <span className="text-[#89c4da] font-semibold">PT {snapshot.partsEarned}</span>
              </span>
            </div>
          </div>

          {/* Right: Sleek Frosted Pill Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            {onToggleCameraMode && (
              <button
                type="button"
                onClick={onToggleCameraMode}
                aria-label={
                  cameraMode === 'archero'
                    ? 'Switch to Tactical 3D Camera'
                    : 'Switch to Archero Top Camera'
                }
                title={
                  cameraMode === 'archero'
                    ? 'Archero Top Camera (tap for Tactical 3D)'
                    : 'Tactical 3D Camera (tap for Archero Top)'
                }
                className="cod-pill vz-press font-mono-tac flex h-8 items-center gap-1 rounded-full px-2 text-[10px] font-extrabold tracking-wider text-white/90 uppercase hover:bg-white/12 hover:text-white active:bg-white/20 cursor-pointer"
              >
                <Camera className="h-3 w-3 text-[#c9df42] shrink-0" />
                <span>{cameraMode === 'archero' ? 'TOP' : '3D'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute audio' : 'Unmute audio'}
              className="cod-pill vz-press flex h-8 w-8 items-center justify-center rounded-full text-white/85 hover:bg-white/12 hover:text-white active:bg-white/20 cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#c9df42]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-white/45" />
              )}
            </button>

            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Open In-Game Settings"
                title="Settings (Audio / Pixel / Graphics / Camera)"
                className="cod-pill vz-press flex h-8 w-8 items-center justify-center rounded-full text-white/85 hover:bg-white/12 hover:text-[#c9df42] active:bg-white/20 cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onRetreatToBase}
              title="Retreat to Base (RTB)"
              className="cod-pill vz-press font-display-tac flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] font-bold tracking-wider text-white/90 uppercase whitespace-nowrap hover:border-[#d94c3d]/65 hover:bg-[#d94c3d]/25 hover:text-[#ffb4ac] active:bg-[#d94c3d]/35 cursor-pointer"
            >
              <LogOut className="h-3 w-3 text-[#eb6a5b] shrink-0" />
              <span>{translate(language, 'hud_rtb')}</span>
            </button>
          </div>
        </div>

        {/* Slim Crimson-Glass Boss Bar */}
        {snapshot.bossName && (
          <div className="rounded-[2px] border border-[#d94c3d]/55 bg-gradient-to-r from-[#2c100f]/82 via-[#1a0c0c]/86 to-[#2c100f]/82 backdrop-blur-md px-2.5 py-1.5 shadow-[0_6px_20px_rgba(217,76,61,0.2)]">
            <div className="mb-1 flex items-center justify-between gap-2 leading-none">
              <span className="font-display-tac flex items-center gap-1.5 text-[13px] font-extrabold tracking-wider text-[#ff978b] uppercase min-w-0 truncate">
                <ShieldAlert className="h-3.5 w-3.5 text-[#eb5d4e] shrink-0" />
                <span className="truncate">
                  {translate(language, 'hud_priority')} // {snapshot.bossName}
                </span>
              </span>
              <span className="font-mono-tac text-[9.5px] font-semibold text-white/85 shrink-0">
                {snapshot.bossHp}/{snapshot.bossMaxHp}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-[1px] bg-black/55 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#b83628] via-[#e35646] to-[#ff8e7a] transition-all duration-200 ease-out"
                style={{ width: `${bossPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Floating Radio Chatter Ticker (Wrap-Safe on 390px) */}
        {snapshot.chatter && (
          <div
            key={snapshot.chatter.id}
            className={`vz-chatter-in cod-glass rounded-[2px] border-l-[2.5px] px-2.5 py-1.5 flex items-start gap-2 ${chatterAccent}`}
          >
            <Radio className="h-3 w-3 shrink-0 mt-0.5 opacity-90" />
            <div className="min-w-0 flex-1 text-[10.5px] leading-snug break-words">
              <span className="font-mono-tac mr-1.5 font-bold tracking-wider uppercase">
                [{snapshot.chatter.callsign}]
              </span>
              <span className="font-sans-tac italic text-white/85">
                {snapshot.chatter.text}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM TACTICAL STATUS STRIP */}
      <div className="flex flex-col gap-1.5">
        {/* Perks + Tactical Ultimate Button Row */}
        <div className="flex items-end justify-between gap-2">
          {/* Compact Active Field Perk Micro-Chips with Crisp Skill Icons */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1 min-w-0 flex-1">
            {perkEntries.map(([id, count]) => {
              const def = PERK_BY_ID.get(id);
              const accent = getPerkAccent(id);
              return (
                <div
                  key={id}
                  title={def ? `${def.name} (${def.subtitle}) ×${count}` : `${id} ×${count}`}
                  className="cod-pill rounded-[2px] px-1.5 py-[2.5px] font-mono-tac flex items-center gap-1 text-[9px] font-bold tracking-wider"
                  style={{
                    borderColor: accent.border,
                    backgroundColor: 'rgba(14, 18, 16, 0.78)',
                  }}
                >
                  <span style={{ color: accent.color }} className="flex items-center">
                    <PerkIcon perkId={id} className="w-3.5 h-3.5" />
                  </span>
                  <span style={{ color: accent.color }}>×{count}</span>
                </div>
              );
            })}
          </div>

          {/* Tactical Ultimate Button (Bottom-Right above HP/Ammo strip) */}
          {(() => {
            const isUltActive = snapshot.ultimateActiveTimer > 0;
            const isUltReady = !isUltActive && snapshot.ultimateCooldown <= 0;
            const ultChargePct =
              snapshot.ultimateMaxCooldown > 0
                ? Math.max(
                    0,
                    Math.min(100, (1 - snapshot.ultimateCooldown / snapshot.ultimateMaxCooldown) * 100)
                  )
                : 100;

            return (
              <button
                type="button"
                onClick={onTriggerUltimate}
                disabled={!isUltReady}
                title={`${snapshot.ultimateName} [E / Space]`}
                className={[
                  'pointer-events-auto relative overflow-hidden shrink-0 rounded-[2px] border px-2.5 py-1.5 flex items-center gap-1.5 transition-all select-none',
                  isUltActive
                    ? 'border-[#ffd966] bg-[#2a240e]/90 text-[#ffd966] shadow-[0_0_16px_rgba(255,217,102,0.55)] animate-pulse cursor-default'
                    : isUltReady
                      ? 'vz-press border-[#c9df42] bg-gradient-to-r from-[#242c11]/95 to-[#1b220d]/95 text-[#e6f573] shadow-[0_0_16px_rgba(201,223,66,0.45)] hover:border-[#ffd966] hover:text-[#ffd966] cursor-pointer'
                      : 'border-white/15 bg-[#0d1113]/85 text-white/60 cursor-not-allowed',
                ].join(' ')}
              >
                {/* Cooldown charge fill bar */}
                {!isUltActive && !isUltReady && (
                  <div
                    className="absolute inset-y-0 left-0 bg-[#c9df42]/18 transition-all duration-150"
                    style={{ width: `${ultChargePct}%` }}
                  />
                )}
                <Zap
                  className={[
                    'relative z-10 h-3.5 w-3.5 shrink-0',
                    isUltActive
                      ? 'text-[#ffd966]'
                      : isUltReady
                        ? 'text-[#c9df42]'
                        : 'text-white/40',
                  ].join(' ')}
                />
                <div className="relative z-10 flex flex-col items-start leading-none">
                  <span className="font-display-tac text-[11px] font-extrabold tracking-wider uppercase">
                    {snapshot.ultimateName}
                  </span>
                  <span
                    className={[
                      'font-mono-tac mt-0.5 text-[8.5px] font-bold tracking-wider uppercase',
                      isUltActive
                        ? 'text-[#ffd966]'
                        : isUltReady
                          ? 'text-[#c9df42]'
                          : 'text-white/50',
                    ].join(' ')}
                  >
                    {isUltActive
                      ? `${translate(language, 'hud_active')} · ${snapshot.ultimateActiveTimer.toFixed(1)}s`
                      : isUltReady
                        ? translate(language, 'hud_ready')
                        : `${Math.ceil(snapshot.ultimateCooldown)}s`}
                  </span>
                </div>
              </button>
            );
          })()}
        </div>

        {/* Ultra-Clean Smoked-Glass Telemetry Strip */}
        <div className="cod-glass rounded-[2px] px-2.5 py-2">
          <div className="flex items-center justify-between gap-2.5">
            {/* HP Column */}
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-baseline justify-between gap-1 leading-none">
                <span className="font-mono-tac text-[8.5px] font-semibold tracking-[0.16em] text-white/55 uppercase">
                  HP // ARMOR
                </span>
                <span className="font-display-tac text-[14px] font-extrabold tracking-wide text-white leading-none">
                  {snapshot.hp}
                  <span className="text-white/45 font-bold">/{snapshot.maxHp}</span>
                </span>
              </div>
              <div className="h-1.5 w-full rounded-[1px] bg-black/55 overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ease-out ${hpBarColor}`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {/* Subtle Hairline Divider */}
            <div className="h-7 w-px bg-white/12 shrink-0" />

            {/* Weapon & Magazine Column */}
            <div className="w-[156px] shrink-0">
              <div className="mb-1 flex items-baseline justify-between gap-1 leading-none">
                <span
                  className="font-display-tac text-[13px] font-extrabold tracking-wider uppercase truncate"
                  style={{ color: tierStyle.textColor }}
                >
                  {snapshot.weaponLabel} {tierStyle.mkLabel}
                </span>

                {isMeleeWeapon ? (
                  <span className="font-mono-tac text-[10px] font-bold text-[#c9df42] shrink-0">
                    MELEE ∞
                  </span>
                ) : snapshot.reloading ? (
                  <span className="font-mono-tac text-[9px] font-bold text-[#e3cc2e] shrink-0 animate-pulse">
                    RLD {Math.round(snapshot.reloadProgress * 100)}%
                  </span>
                ) : (
                  <span
                    className={[
                      'font-display-tac text-[14px] font-extrabold tracking-wide leading-none shrink-0',
                      isLowAmmo ? 'text-[#e3cc2e]' : 'text-white',
                    ].join(' ')}
                  >
                    {snapshot.ammo}
                    <span className="text-white/45 font-bold">/{snapshot.maxAmmo}</span>
                  </span>
                )}
              </div>

              {/* Crisp Magazine Block Indicators */}
              <div className="flex h-1.5 items-center gap-[2px]">
                {Array.from({ length: blockCount }).map((_, idx) => {
                  const active = idx < filledBlocks;
                  const blockColor = snapshot.reloading
                    ? active
                      ? 'bg-[#e3cc2e]'
                      : 'bg-white/10'
                    : active
                      ? isLowAmmo
                        ? 'bg-[#e3cc2e]'
                        : 'bg-[#e9ede6]'
                      : 'bg-white/12';
                  return (
                    <div
                      key={idx}
                      className={`h-full flex-1 rounded-[0.5px] transition-colors ${blockColor}`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Thin XP Progress Line */}
          <div className="mt-1.5 pt-1.5 border-t border-white/[0.08] flex items-center gap-2">
            <span className="font-mono-tac shrink-0 text-[8.5px] font-bold tracking-[0.14em] text-[#c9df42] uppercase">
              LVL {String(snapshot.runLevel).padStart(2, '0')}
            </span>
            <div className="h-[3px] flex-1 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#c9df42] shadow-[0_0_8px_rgba(201,223,66,0.55)] transition-all duration-200 ease-out"
                style={{ width: `${xpPct}%` }}
              />
            </div>
            <span className="font-mono-tac shrink-0 text-[8px] text-white/50">
              {snapshot.runXp}/{snapshot.runXpToNext} XP
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
