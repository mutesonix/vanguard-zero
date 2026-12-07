import React from 'react';
import {
  AlertTriangle,
  Award,
  Crosshair,
  Heart,
  Home,
  Package,
  Play,
  RotateCcw,
  Skull,
  Wrench,
} from 'lucide-react';
import { GEAR_META, TIER_STYLES } from '../data/gameData';
import type { RunOverSummary, WaveClearSummary } from '../types/game';
import { GearTile } from './GearTile';

export interface WaveClearModalProps {
  summary: WaveClearSummary;
  onOpenArmory: () => void;
  onNextWave: () => void;
}

export const WaveClearModal: React.FC<WaveClearModalProps> = ({
  summary,
  onOpenArmory,
  onNextWave,
}) => {
  const waveCode = String(summary.wave).padStart(2, '0');
  const nextWaveCode = String(summary.wave + 1).padStart(2, '0');
  const hasLoot = summary.lootDrops.length > 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#070a09]/80 backdrop-blur-md p-3 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Sector Wave ${waveCode} Cleared`}
    >
      <div className="w-full max-w-[420px] cod-glass-dark rounded-[2px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.78)] relative">
        {/* Top chartreuse hairline */}
        <div className="h-[2px] w-full bg-gradient-to-r from-[#c9df42] via-[#c9df42]/45 to-transparent" />

        {/* Header */}
        <div className="px-4 pt-3.5 pb-3 border-b border-white/12 relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 cod-olive-wash opacity-90" />
          <div className="relative">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tac text-[9.5px] font-semibold tracking-[0.2em] text-white/60 uppercase">
                SECTOR DEBRIEF / WAVE {waveCode} /
              </span>
              <span className="font-mono-tac text-[9px] text-white/45 tracking-widest uppercase">
                SEC-04
              </span>
            </div>

            <div className="mt-1.5 flex items-center gap-2.5 flex-wrap">
              <h2 className="font-display-tac text-[28px] font-extrabold tracking-wider text-white leading-none uppercase">
                SECTOR SECURED
              </h2>
              <span className="cod-tag-equipped font-display-tac text-[11px] font-extrabold tracking-[0.12em] px-2 py-[2px] rounded-[2px] leading-none uppercase">
                CLEAR
              </span>
            </div>

            <p className="font-sans-tac italic text-[11px] text-white/55 mt-1 leading-snug">
              Hostile wave neutralized. Perimeter stabilized for resupply and redeployment.
            </p>
          </div>
        </div>

        {/* Telemetry Readout */}
        <div className="p-3.5 flex flex-col gap-3">
          {/* 2x2 Translucent Stat Grid */}
          <div className="grid grid-cols-2 gap-2">
            <div className="cod-tile rounded-[2px] px-3 py-2">
              <div className="flex items-center gap-1.5 text-white/55">
                <Crosshair className="w-3.5 h-3.5 text-[#c9df42]" />
                <span className="font-mono-tac text-[9px] tracking-[0.16em] uppercase">
                  KILLS
                </span>
              </div>
              <div className="font-display-tac text-[22px] font-extrabold tracking-wide text-white leading-tight mt-0.5">
                {summary.killsInWave}
              </div>
            </div>

            <div className="cod-tile rounded-[2px] px-3 py-2">
              <div className="flex items-center gap-1.5 text-white/55">
                <Award className="w-3.5 h-3.5 text-[#e3cc2e]" />
                <span className="font-mono-tac text-[9px] tracking-[0.16em] uppercase">
                  CREDITS
                </span>
              </div>
              <div className="font-display-tac text-[22px] font-extrabold tracking-wide text-[#e3cc2e] leading-tight mt-0.5">
                +{summary.creditsReward} CR
              </div>
            </div>

            <div className="cod-tile rounded-[2px] px-3 py-2">
              <div className="flex items-center gap-1.5 text-white/55">
                <span className="font-mono-tac text-[9px] font-bold text-[#95d3e6]">XP</span>
                <span className="font-mono-tac text-[9px] tracking-[0.16em] uppercase">
                  OPERATOR XP
                </span>
              </div>
              <div className="font-display-tac text-[20px] font-extrabold tracking-wide text-[#a7ddf0] leading-tight mt-0.5">
                +{summary.operatorXpReward} XP
              </div>
            </div>

            <div className="cod-tile rounded-[2px] px-3 py-2">
              <div className="flex items-center gap-1.5 text-white/55">
                <Heart className="w-3.5 h-3.5 text-[#88be5c]" />
                <span className="font-mono-tac text-[9px] tracking-[0.16em] uppercase">
                  HP RESTORED
                </span>
              </div>
              <div className="font-display-tac text-[20px] font-extrabold tracking-wide text-[#9cd470] leading-tight mt-0.5">
                +{summary.hpRestored} HP
              </div>
            </div>
          </div>

          {/* Loot Crate Strip */}
          <div className="cod-glass rounded-[2px] p-2.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#e3cc2e]" />
                <span className="font-mono-tac text-[9.5px] font-semibold tracking-[0.16em] text-white/80 uppercase">
                  SUPPLY CRATES ACQUIRED
                </span>
              </div>
              <span className="font-mono-tac text-[9px] text-white/45 tracking-wider">
                {summary.lootDrops.length} MODULE{summary.lootDrops.length === 1 ? '' : 'S'}
              </span>
            </div>

            {hasLoot ? (
              <div className="grid grid-cols-4 gap-2">
                {summary.lootDrops.map((drop) => (
                  <div key={drop.id} className="flex flex-col items-center gap-1 min-w-0">
                    <div className="w-full h-[62px]">
                      <GearTile item={drop} compact />
                    </div>
                    <span
                      className="font-mono-tac text-[8px] font-semibold truncate max-w-full"
                      style={{ color: TIER_STYLES[drop.tier].textColor }}
                    >
                      {GEAR_META[drop.kind].code}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-2 text-center font-sans-tac italic text-[11px] text-white/45">
                No field supply crates recovered in this sector.
              </div>
            )}
          </div>

          {/* Boss Wave Warning Strip */}
          {summary.nextWaveIsBoss && (
            <div className="p-2.5 bg-gradient-to-r from-[#3c1412]/85 to-[#2b1a10]/80 border border-[#d94c3d]/55 border-l-[3px] border-l-[#e3cc2e] rounded-[2px] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#f0816f] shrink-0 mt-0.5 animate-pulse" />
              <div className="min-w-0">
                <div className="font-display-tac text-[14px] font-extrabold tracking-wider text-[#ff9b8e] leading-none uppercase">
                  WARNING // BROOD MOTHER BOSS
                </div>
                <p className="font-sans-tac italic text-[11px] text-[#e5bfb7] mt-1 leading-snug">
                  Heavy bio-signature inbound on Wave {nextWaveCode}. Consolidate loadout in Armory before deploying.
                </p>
              </div>
            </div>
          )}

          {/* Bottom Action Row */}
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={onOpenArmory}
              className={[
                'h-11 px-2.5 flex items-center justify-center gap-1.5 rounded-[2px] font-display-tac text-[13.5px] font-bold tracking-wider uppercase cursor-pointer transition-colors',
                hasLoot
                  ? 'cod-glass border-[#e3cc2e]/60 hover:bg-[#e3cc2e]/15 text-white'
                  : 'cod-glass hover:bg-white/10 active:bg-white/15 text-white/90',
              ].join(' ')}
            >
              <Wrench className="w-3.5 h-3.5 text-[#c9df42] shrink-0" />
              <span className="truncate">TACTICAL ARMORY</span>
              {hasLoot && (
                <span className="cod-tag-yellow px-1 py-[1px] text-[8.5px] rounded-[1px] leading-none shrink-0">
                  NEW
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onNextWave}
              className="h-11 px-2.5 flex items-center justify-center gap-1.5 bg-[#c9df42] hover:bg-[#d7ed52] active:bg-[#b8ce35] text-[#0c100a] font-display-tac text-[14px] font-extrabold tracking-wider uppercase rounded-[2px] shadow-[0_0_22px_rgba(201,223,66,0.22)] cursor-pointer transition-colors"
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              <span className="truncate">DEPLOY WAVE {nextWaveCode}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface RunOverModalProps {
  summary: RunOverSummary;
  onReturnBase: () => void;
  onRedeploy: () => void;
}

export const RunOverModal: React.FC<RunOverModalProps> = ({
  summary,
  onReturnBase,
  onRedeploy,
}) => {
  const waveCode = String(summary.waveReached).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070a09]/84 backdrop-blur-md p-3 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Mission Terminated Debrief"
    >
      <div className="w-full max-w-[420px] cod-glass-dark rounded-[2px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.82)] relative">
        {/* Top crimson hairline */}
        <div className="h-[2px] w-full bg-gradient-to-r from-[#d94c3d] via-[#d94c3d]/55 to-transparent" />

        {/* Header */}
        <div className="px-4 pt-3.5 pb-3 border-b border-white/12 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 85% 65% at 15% 15%, rgba(217, 76, 61, 0.28) 0%, rgba(120, 34, 28, 0.1) 48%, rgba(10, 12, 11, 0) 80%)',
            }}
          />
          <div className="relative">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-white/60">
                <Skull className="w-3.5 h-3.5 text-[#eb6a5b] shrink-0" />
                <span className="font-mono-tac text-[9.5px] font-semibold tracking-[0.2em] uppercase">
                  AFTER-ACTION REPORT /
                </span>
              </div>
              <span className="font-mono-tac text-[9px] text-[#eb6a5b] tracking-widest uppercase">
                SIGNAL LOST
              </span>
            </div>

            <div className="mt-1.5 flex items-center gap-2 flex-wrap">
              <h2 className="font-display-tac text-[26px] font-extrabold tracking-wider text-white leading-none uppercase">
                OPERATION TERMINATED
              </h2>
              <span className="bg-[#d94c3d] text-white font-display-tac text-[11px] font-extrabold tracking-[0.12em] px-2 py-[2px] rounded-[2px] leading-none uppercase">
                KIA
              </span>
              {summary.isNewRecord && (
                <span className="cod-tag-yellow px-1.5 py-[2px] text-[10px] rounded-[2px] leading-none uppercase">
                  ★ NEW RECORD
                </span>
              )}
            </div>

            <p className="font-sans-tac italic text-[11px] text-white/55 mt-1 leading-snug">
              Operator flatlined in hostile zone. Recovered assets transmitted to Base Camp.
            </p>
          </div>
        </div>

        {/* Debrief Telemetry */}
        <div className="p-3.5 flex flex-col gap-3">
          {/* Deepest Sector Banner */}
          <div className="cod-tile rounded-[2px] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <span className="font-mono-tac text-[9px] tracking-[0.18em] text-white/50 uppercase">
                DEEPEST SECTOR REACHED
              </span>
              <div className="font-display-tac text-[28px] font-extrabold tracking-wider text-white leading-none mt-0.5 uppercase">
                WAVE {waveCode}
              </div>
            </div>

            {summary.isNewRecord ? (
              <div className="px-2.5 py-1.5 bg-[#e3cc2e]/12 border border-[#e3cc2e]/45 rounded-[2px] text-right">
                <div className="font-mono-tac text-[9px] font-bold tracking-widest text-[#e3cc2e] uppercase">
                  RECORD UPDATED
                </div>
                <div className="font-sans-tac italic text-[9.5px] text-white/60">
                  Synced to Ops Log
                </div>
              </div>
            ) : (
              <span className="cod-pill px-2.5 py-1 rounded-full font-mono-tac text-[9px] text-white/65 tracking-widest uppercase">
                DATA SECURED
              </span>
            )}
          </div>

          {/* 3-Column Telemetry Stats */}
          <div className="grid grid-cols-3 gap-2">
            <div className="cod-tile rounded-[2px] p-2.5 text-center">
              <div className="font-mono-tac text-[8.5px] tracking-[0.16em] text-white/50 uppercase">
                TOTAL KILLS
              </div>
              <div className="font-display-tac text-[22px] font-extrabold text-white leading-tight mt-0.5">
                {summary.totalKills}
              </div>
            </div>

            <div className="cod-tile rounded-[2px] p-2.5 text-center">
              <div className="font-mono-tac text-[8.5px] tracking-[0.16em] text-white/50 uppercase">
                CR BANKED
              </div>
              <div className="font-display-tac text-[22px] font-extrabold text-[#e3cc2e] leading-tight mt-0.5">
                +{summary.creditsEarned}
              </div>
            </div>

            <div className="cod-tile rounded-[2px] p-2.5 text-center">
              <div className="font-mono-tac text-[8.5px] tracking-[0.16em] text-white/50 uppercase">
                OP XP
              </div>
              <div className="font-display-tac text-[22px] font-extrabold text-[#a7ddf0] leading-tight mt-0.5">
                +{summary.operatorXpEarned}
              </div>
            </div>
          </div>

          <p className="font-sans-tac italic text-[11px] text-white/50 text-center leading-snug">
            All requisition credits, supply crates &amp; operator XP have been secured.
          </p>

          {/* Action Row */}
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={onReturnBase}
              className="h-11 px-3 cod-glass hover:bg-white/10 active:bg-white/15 text-white/90 font-display-tac text-[14px] font-bold tracking-widest uppercase rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Home className="w-4 h-4 text-white/75 shrink-0" />
              <span>BASE CAMP</span>
            </button>

            <button
              type="button"
              onClick={onRedeploy}
              className="h-11 px-3 bg-[#c9df42] hover:bg-[#d7ed52] active:bg-[#b8ce35] text-[#0c100a] font-display-tac text-[14.5px] font-extrabold tracking-widest uppercase rounded-[2px] shadow-[0_0_22px_rgba(201,223,66,0.22)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>REDEPLOY</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
