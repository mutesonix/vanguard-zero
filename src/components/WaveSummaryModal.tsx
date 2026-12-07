import React from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#080a0b]/86 backdrop-blur-[2px] p-3"
      role="dialog"
      aria-modal="true"
      aria-label={`Sector Wave ${waveCode} Cleared`}
    >
      <div className="w-full max-w-[420px] tac-panel tac-corner rounded-[2px] overflow-hidden shadow-2xl border border-[#424d50]">
        {/* Header */}
        <div className="px-4 py-3 bg-[#171d1a] border-b border-[#313f35] tac-grid-bg">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[#6ea86e]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="font-mono-tac text-[10px] font-bold tracking-[0.18em] uppercase">
                PERIMETER SECURED
              </span>
            </div>
            <span className="font-mono-tac text-[10px] font-bold px-1.5 py-0.5 bg-[#1f2c21] border border-[#4d754d] text-[#8fd18f] rounded-[1px]">
              W-{waveCode} COMPLETE
            </span>
          </div>
          <h2 className="font-mono-tac text-[16px] font-bold tracking-wider text-[#ece9df] mt-1 uppercase">
            SECTOR WAVE {waveCode} CLEARED
          </h2>
        </div>

        {/* Telemetry Readout */}
        <div className="p-3.5 bg-[#121617] flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 bg-[#181d1f] border border-[#2d3538] rounded-[2px]">
              <div className="flex items-center gap-1.5 text-[#848c88]">
                <Crosshair className="w-3.5 h-3.5 text-[#9aa878]" />
                <span className="font-mono-tac text-[9px] tracking-widest uppercase">
                  HOSTILES KIA
                </span>
              </div>
              <div className="font-mono-tac text-[17px] font-bold text-[#e5e2d8] mt-0.5">
                {summary.killsInWave}
              </div>
            </div>

            <div className="p-2.5 bg-[#181d1f] border border-[#2d3538] rounded-[2px]">
              <div className="flex items-center gap-1.5 text-[#848c88]">
                <Award className="w-3.5 h-3.5 text-[#cf9c3e]" />
                <span className="font-mono-tac text-[9px] tracking-widest uppercase">
                  REQUISITION
                </span>
              </div>
              <div className="font-mono-tac text-[17px] font-bold text-[#cf9c3e] mt-0.5">
                +{summary.creditsReward} CR
              </div>
            </div>

            <div className="p-2.5 bg-[#181d1f] border border-[#2d3538] rounded-[2px]">
              <div className="flex items-center gap-1.5 text-[#848c88]">
                <span className="font-mono-tac text-[9px] font-bold text-[#8cc9df]">XP</span>
                <span className="font-mono-tac text-[9px] tracking-widest uppercase">
                  OPERATOR XP
                </span>
              </div>
              <div className="font-mono-tac text-[15px] font-bold text-[#9bd1e6] mt-0.5">
                +{summary.operatorXpReward} XP
              </div>
            </div>

            <div className="p-2.5 bg-[#181d1f] border border-[#2d3538] rounded-[2px]">
              <div className="flex items-center gap-1.5 text-[#848c88]">
                <Heart className="w-3.5 h-3.5 text-[#6ea86e]" />
                <span className="font-mono-tac text-[9px] tracking-widest uppercase">
                  HP RESTORED
                </span>
              </div>
              <div className="font-mono-tac text-[15px] font-bold text-[#7fd17f] mt-0.5">
                +{summary.hpRestored} HP
              </div>
            </div>
          </div>

          {/* Loot Crates Acquired */}
          <div className="p-2.5 bg-[#161b1d] border border-[#2d3538] rounded-[2px]">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#cf9c3e]" />
                <span className="font-mono-tac text-[10px] font-bold tracking-widest text-[#c6c3b9] uppercase">
                  SUPPLY CRATES ACQUIRED
                </span>
              </div>
              <span className="font-mono-tac text-[9.5px] text-[#848c88]">
                {summary.lootDrops.length} MODULE{summary.lootDrops.length === 1 ? '' : 'S'}
              </span>
            </div>

            {hasLoot ? (
              <div className="grid grid-cols-4 gap-2">
                {summary.lootDrops.map((drop) => (
                  <div key={drop.id} className="flex flex-col items-center gap-1">
                    <div className="w-full h-[64px]">
                      <GearTile item={drop} compact />
                    </div>
                    <span
                      className="font-mono-tac text-[8px] truncate max-w-full"
                      style={{ color: TIER_STYLES[drop.tier].textColor }}
                    >
                      {GEAR_META[drop.kind].code}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-2 text-center font-mono-tac text-[9.5px] tracking-wider text-[#6d7774]">
                NO FIELD CRATES RECOVERED THIS WAVE
              </div>
            )}
          </div>

          {/* Boss Wave Warning */}
          {summary.nextWaveIsBoss && (
            <div className="p-2.5 bg-[#2d1614] border border-[#c44536] rounded-[2px] flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#eb7362] shrink-0 animate-pulse" />
              <div className="min-w-0">
                <div className="font-mono-tac text-[10px] font-bold tracking-widest text-[#f28a7b] uppercase">
                  WARNING // BROOD MOTHER BOSS WAVE
                </div>
                <p className="font-mono-tac text-[9px] text-[#d4a59d] mt-0.5">
                  HEAVY BIO-SIGNATURE APPROACHING ON WAVE {nextWaveCode}. MERGE GEAR BEFORE DEPLOYMENT.
                </p>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col gap-2 pt-0.5">
            <button
              type="button"
              onClick={onOpenArmory}
              className={[
                'w-full flex items-center justify-center gap-2 py-2.5 px-3 border rounded-[2px] font-mono-tac text-[11.5px] font-bold tracking-widest cursor-pointer transition-colors',
                hasLoot
                  ? 'bg-[#362c18] hover:bg-[#493b1f] border-[#cf9c3e] text-[#f2cd80]'
                  : 'bg-[#1e2427] hover:bg-[#272f33] border-[#424d51] text-[#d6d3c9]',
              ].join(' ')}
            >
              <Wrench className="w-4 h-4" />
              OPEN TACTICAL ARMORY
              {hasLoot && (
                <span className="px-1.5 py-[1px] bg-[#cf9c3e] text-[#141718] text-[9px] rounded-[1px]">
                  NEW GEAR
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onNextWave}
              className={[
                'w-full flex items-center justify-center gap-2 py-3 px-3 border rounded-[2px] font-mono-tac text-[12.5px] font-bold tracking-widest cursor-pointer transition-colors',
                summary.nextWaveIsBoss
                  ? 'bg-[#8c3227] hover:bg-[#a63c2f] border-[#e07060] text-[#fff2ef]'
                  : 'bg-[#56633d] hover:bg-[#667549] border-[#8ca065] text-[#f3f0e6]',
              ].join(' ')}
            >
              <Play className="w-4 h-4 fill-current" />
              DEPLOY WAVE {nextWaveCode}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090a]/90 backdrop-blur-[2px] p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Mission Terminated Debrief"
    >
      <div className="w-full max-w-[420px] tac-panel tac-corner rounded-[2px] overflow-hidden shadow-2xl border border-[#5b332d]">
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#201413] border-b border-[#5b332d] tac-grid-bg">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[#e37364]">
              <Skull className="w-4 h-4 shrink-0" />
              <span className="font-mono-tac text-[10px] font-bold tracking-[0.18em] uppercase">
                OPERATOR DOWN // SIGNAL LOST
              </span>
            </div>
            {summary.isNewRecord && (
              <span className="font-mono-tac text-[9.5px] font-bold px-2 py-0.5 bg-[#463314] border border-[#cf9c3e] text-[#f2cd80] rounded-[1px] tracking-wider">
                ★ NEW RECORD
              </span>
            )}
          </div>
          <h2 className="font-mono-tac text-[16px] font-bold tracking-wider text-[#f2ece4] mt-1 uppercase">
            MISSION TERMINATED // DEBRIEF
          </h2>
        </div>

        {/* Debrief Telemetry */}
        <div className="p-3.5 bg-[#121617] flex flex-col gap-3">
          {/* Primary Wave Reached Banner */}
          <div className="p-3 bg-[#181d1f] border border-[#323b3e] rounded-[2px] flex items-center justify-between">
            <div>
              <span className="font-mono-tac text-[9.5px] tracking-widest text-[#848c88] uppercase">
                DEEPEST SECTOR REACHED
              </span>
              <div className="font-mono-tac text-[24px] font-bold text-[#ece9df] leading-tight mt-0.5">
                WAVE {waveCode}
              </div>
            </div>
            {summary.isNewRecord ? (
              <div className="px-2.5 py-1 bg-[#382a13] border border-[#cf9c3e] rounded-[2px] text-right">
                <div className="font-mono-tac text-[9px] font-bold tracking-widest text-[#cf9c3e]">
                  RECORD UPDATED
                </div>
                <div className="font-mono-tac text-[8.5px] text-[#b9a57e]">
                  SYNCED TO OPS LOG
                </div>
              </div>
            ) : (
              <div className="font-mono-tac text-[10px] text-[#75807d] tracking-widest uppercase">
                EXTRACTED DATA
              </div>
            )}
          </div>

          {/* Secondary Stats */}
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 bg-[#181d1f] border border-[#2c3437] rounded-[2px] text-center">
              <div className="font-mono-tac text-[8.5px] tracking-widest text-[#848c88] uppercase">
                TOTAL KILLS
              </div>
              <div className="font-mono-tac text-[16px] font-bold text-[#e5e2d8] mt-1">
                {summary.totalKills}
              </div>
            </div>

            <div className="p-2.5 bg-[#181d1f] border border-[#2c3437] rounded-[2px] text-center">
              <div className="font-mono-tac text-[8.5px] tracking-widest text-[#848c88] uppercase">
                CR BANKED
              </div>
              <div className="font-mono-tac text-[16px] font-bold text-[#cf9c3e] mt-1">
                +{summary.creditsEarned}
              </div>
            </div>

            <div className="p-2.5 bg-[#181d1f] border border-[#2c3437] rounded-[2px] text-center">
              <div className="font-mono-tac text-[8.5px] tracking-widest text-[#848c88] uppercase">
                OP XP GAINED
              </div>
              <div className="font-mono-tac text-[16px] font-bold text-[#8cc9df] mt-1">
                +{summary.operatorXpEarned}
              </div>
            </div>
          </div>

          <p className="font-mono-tac text-[9.5px] text-[#7e8783] text-center tracking-wide">
            ALL REQUISITION CREDITS, LOOT CRATES & OPERATOR XP HAVE BEEN SECURED.
          </p>

          {/* Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onReturnBase}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#1f2528] hover:bg-[#2a3236] border border-[#445054] text-[#e0ddd3] font-mono-tac text-[11px] font-bold tracking-wider rounded-[2px] cursor-pointer transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              RETURN TO BASE CAMP
            </button>

            <button
              type="button"
              onClick={onRedeploy}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#56633d] hover:bg-[#667549] border border-[#8ca065] text-[#f3f0e6] font-mono-tac text-[11.5px] font-bold tracking-widest rounded-[2px] cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              REDEPLOY
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
