import React from 'react';
import { ChevronRight } from 'lucide-react';
import type {
  ActiveRunPerkState,
  FieldPerkDefinition,
  PerkId,
} from '../types/game';
import { getPerkAccent, PerkIcon } from './PerkIcon';

export interface PerkModalProps {
  choices: FieldPerkDefinition[];
  activePerks: ActiveRunPerkState;
  runLevel: number;
  onSelect: (perkId: PerkId) => void;
}

const PERK_VISUAL_TAG: Record<PerkId, string> = {
  front_arrow: 'DOUBLE SHOT',
  diagonal_arrows: '3-WAY SPLIT',
  piercing_sabot: 'PIERCING',
  multishot_burst: 'HYPER-BURST',
  emp_shockwave: 'EMP AURA',
  vampiric_siphon: 'BIO-SIPHON',
  ap_rounds: 'ARMOR PEN',
  cryo_grenade: 'CRYO AOE',
  orbital_drone: 'AUTO DRONE',
  adrenaline_stim: 'STIM BOOST',
  hp_ricochet: 'RICOCHET',
  extended_mag: 'DRUM MAG',
  flak_vest: 'FLAK ARMOR',
  incendiary_tracers: 'THERMITE',
  laser_targeter: 'CRIT OPTICS',
};

const STAGGER_CLASS = ['vz-stagger-1', 'vz-stagger-2', 'vz-stagger-3', 'vz-stagger-4'] as const;

export const PerkModal: React.FC<PerkModalProps> = ({
  choices,
  activePerks,
  runLevel,
  onSelect,
}) => {
  const levelCode = String(runLevel).padStart(2, '0');

  return (
    <div
      className="vz-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#070a09]/78 backdrop-blur-md p-3 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Field Promotion Tactical Upgrade"
    >
      <div className="vz-modal-pop w-full max-w-[430px] cod-glass-dark rounded-[2px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.78)] relative">
        {/* Top chartreuse hairline */}
        <div className="h-[2px] w-full bg-gradient-to-r from-[#c9df42] via-[#c9df42]/45 to-transparent" />

        {/* COD Editorial Header */}
        <div className="px-4 pt-3.5 pb-3 border-b border-white/12 relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 cod-olive-wash opacity-85" />
          <div className="relative">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tac text-[9.5px] font-semibold tracking-[0.2em] text-white/60 uppercase">
                COMBAT LEVEL {levelCode} // FIELD PROMOTION /
              </span>
              <span className="font-mono-tac text-[9px] text-[#c9df42] tracking-widest uppercase">
                PAUSED
              </span>
            </div>

            <div className="mt-1.5 flex items-center gap-2.5 flex-wrap">
              <h2 className="font-display-tac text-[26px] font-extrabold tracking-wider text-white leading-none uppercase">
                SELECT FIELD UPGRADE
              </h2>
              <span className="cod-tag-yellow px-1.5 py-[2px] text-[10px] rounded-[2px] leading-none uppercase">
                LIVE
              </span>
            </div>

            <p className="font-sans-tac italic text-[11px] text-white/55 mt-1 leading-snug">
              Choose one tactical combat modification for immediate field deployment.
            </p>
          </div>
        </div>

        {/* 3 Selectable Smoked-Glass Perk Cards */}
        <div className="p-3 flex flex-col gap-2.5">
          {choices.map((perk, idx) => {
            const currentStacks = activePerks.stacks[perk.id] ?? 0;
            const nextStack = Math.min(perk.maxStacks, currentStacks + 1);
            const accent = getPerkAccent(perk.id);
            const visualTag = PERK_VISUAL_TAG[perk.id] ?? perk.subtitle;
            const staggerClass = STAGGER_CLASS[Math.min(idx, STAGGER_CLASS.length - 1)];

            return (
              <button
                key={perk.id}
                type="button"
                onClick={() => onSelect(perk.id)}
                className={`${staggerClass} vz-press group relative w-full text-left cod-tile hover:border-[#c9df42]/80 hover:bg-[#5e7330]/22 active:bg-[#5e7330]/34 rounded-[2px] pl-3.5 pr-3 py-3 overflow-hidden cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#c9df42]`}
              >
                {/* Left skill-tinted accent strip */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-0 bottom-0 w-[3px] transition-opacity opacity-85 group-hover:opacity-100"
                  style={{ backgroundColor: accent.color }}
                />

                <div className="flex items-start gap-3">
                  {/* Glowing Smoked-Glass Tactical Skill Icon Badge */}
                  <div
                    className="w-12 h-12 mt-0.5 rounded-[3px] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105"
                    style={{
                      backgroundColor: accent.bg,
                      border: `1px solid ${accent.border}`,
                      color: accent.color,
                      boxShadow: `0 0 18px ${accent.bg}, inset 0 1px 0 rgba(255,255,255,0.14)`,
                    }}
                  >
                    <PerkIcon perkId={perk.id} className="w-8 h-8" />
                  </div>

                  {/* Main Body */}
                  <div className="min-w-0 flex-1">
                    {/* Top Meta Row: Instant Visual Tag Badge + Category + Stack Pips */}
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span
                          className="font-mono-tac text-[9px] font-extrabold px-1.5 py-[1.5px] rounded-[1px] border tracking-[0.12em] uppercase leading-none"
                          style={{
                            borderColor: accent.border,
                            backgroundColor: accent.bg,
                            color: accent.color,
                          }}
                        >
                          {visualTag}
                        </span>
                        <span className="font-mono-tac text-[8.5px] font-semibold px-1.5 py-[1px] bg-black/45 border border-white/12 text-white/55 rounded-[1px] tracking-wider uppercase leading-none">
                          {perk.category}
                        </span>
                      </div>

                      {/* Stack Indicator */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono-tac text-[9px] font-semibold tracking-wider text-white/60">
                          LVL {currentStacks}/{perk.maxStacks}
                        </span>
                        <div className="flex items-center gap-[2px]">
                          {Array.from({ length: perk.maxStacks }, (_, pipIdx) => {
                            const isOwned = pipIdx < currentStacks;
                            const isNext = pipIdx === currentStacks;
                            return (
                              <span
                                key={pipIdx}
                                className="w-2.5 h-1.5 rounded-[1px]"
                                style={{
                                  backgroundColor: isOwned
                                    ? accent.color
                                    : isNext
                                      ? '#e3cc2e'
                                      : 'rgba(255,255,255,0.14)',
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Title + Description */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-display-tac text-[18px] font-extrabold tracking-wide text-white group-hover:text-[#e6f779] leading-tight uppercase transition-colors">
                          {perk.name}
                        </h3>
                        <p className="font-sans-tac italic text-[11.5px] text-white/65 leading-snug mt-0.5">
                          {perk.description}
                        </p>
                      </div>

                      <div className="shrink-0 flex flex-col items-center justify-center pl-1 text-white/45 group-hover:text-[#c9df42] transition-colors">
                        <ChevronRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                        <span className="font-mono-tac text-[8px] font-bold tracking-wider">
                          MK+{nextStack}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer Telemetry */}
        <div className="px-4 py-2 bg-black/30 border-t border-white/10 flex items-center justify-between gap-2">
          <span className="font-mono-tac text-[8.5px] tracking-[0.16em] text-white/45 uppercase">
            SELECT UPGRADE TO RESUME
          </span>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#c9df42]" />
            <span className="font-mono-tac text-[8.5px] tracking-[0.16em] text-[#c9df42] uppercase">
              TAC-NET NOMINAL
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
