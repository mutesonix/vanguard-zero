import React from 'react';
import { ChevronRight } from 'lucide-react';
import { translate } from '../i18n/translations';
import type {
  ActiveRunPerkState,
  FieldPerkDefinition,
  LanguageCode,
  PerkId,
} from '../types/game';
import { getPerkAccent, PerkIcon } from './PerkIcon';

export interface PerkModalProps {
  choices: FieldPerkDefinition[];
  activePerks: ActiveRunPerkState;
  runLevel: number;
  language?: LanguageCode;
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
  chain_tesla: 'CHAIN ARC',
  blade_orbit: 'SAW ORBIT',
  meteor_strike: 'METEOR STRIKE',
  plasma_nova: 'KILL NOVA',
};

const PERK_SHORT_EFFECT: Record<PerkId, string> = {
  front_arrow: '+1 parallel round per shot',
  diagonal_arrows: '+2 side tracers (±22°)',
  piercing_sabot: 'Rounds pierce +2 enemies',
  multishot_burst: '+1 extra follow-up shot',
  emp_shockwave: '360° EMP stun pulse (2.4s)',
  vampiric_siphon: '28% on kill → +4 HP',
  ap_rounds: '+35% Armor Pen · +12% DMG',
  cryo_grenade: 'Freeze AoE blast (4.2s)',
  orbital_drone: 'Auto-firing orbiting drone',
  adrenaline_stim: '+22% ROF · +10% Speed · Heal 25%',
  hp_ricochet: 'Shots bounce to +1 nearby bug',
  extended_mag: '+40% Mag · +22% Reload',
  flak_vest: '+30% HP · +4 Armor · Heal 30%',
  incendiary_tracers: 'Ignites targets (3s burn)',
  laser_targeter: '+14% Crit · +35% Crit DMG',
  chain_tesla: 'Hits arc lightning to 2 nearby bugs',
  blade_orbit: 'Orbiting APS pods shred close bugs',
  meteor_strike: 'Laser-guided 105mm airstrikes on packs',
  plasma_nova: 'Kills detonate plasma shrapnel burst',
};

const STAGGER_CLASS = ['vz-stagger-1', 'vz-stagger-2', 'vz-stagger-3', 'vz-stagger-4'] as const;

export const PerkModal: React.FC<PerkModalProps> = ({
  choices,
  activePerks,
  runLevel,
  language,
  onSelect,
}) => {
  const levelCode = String(runLevel).padStart(2, '0');

  return (
    <div
      className="vz-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#070a09]/80 backdrop-blur-md p-3 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Choose Field Upgrade"
    >
      <div className="vz-modal-pop w-full max-w-[420px] cod-glass-dark rounded-[3px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.82)] relative">
        {/* Top chartreuse hairline */}
        <div className="h-[2.5px] w-full bg-gradient-to-r from-[#c9df42] via-[#c9df42]/45 to-transparent" />

        {/* Clean Header */}
        <div className="px-4 pt-3.5 pb-3 border-b border-white/10 relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 cod-olive-wash opacity-80" />
          <div className="relative flex items-center justify-between gap-2">
            <div>
              <span className="inline-block font-mono-tac text-[11px] font-extrabold tracking-[0.14em] text-[#c9df42] uppercase leading-none">
                {translate(language, 'perk_level')} {levelCode}
              </span>
              <h2 className="font-display-tac text-[26px] font-extrabold tracking-wider text-white leading-none uppercase mt-1">
                {translate(language, 'perk_choose')}
              </h2>
            </div>
          </div>
        </div>

        {/* 3 Clean Scannable Skill Cards */}
        <div className="p-3 flex flex-col gap-2.5">
          {choices.map((perk, idx) => {
            const currentStacks = activePerks.stacks[perk.id] ?? 0;
            const accent = getPerkAccent(perk.id);
            const visualTag = PERK_VISUAL_TAG[perk.id] ?? perk.subtitle;
            const shortEffect = PERK_SHORT_EFFECT[perk.id] ?? perk.description;
            const staggerClass = STAGGER_CLASS[Math.min(idx, STAGGER_CLASS.length - 1)];

            return (
              <button
                key={perk.id}
                type="button"
                onClick={() => onSelect(perk.id)}
                className={`${staggerClass} vz-press group relative w-full text-left cod-tile hover:border-[#c9df42]/80 hover:bg-[#5e7330]/22 active:bg-[#5e7330]/34 rounded-[3px] pl-3.5 pr-3 py-3 overflow-hidden cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#c9df42]`}
              >
                {/* Left skill-tinted accent strip */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-0 bottom-0 w-[3px] transition-opacity opacity-85 group-hover:opacity-100"
                  style={{ backgroundColor: accent.color }}
                />

                <div className="flex items-center gap-3">
                  {/* Big Clear Skill Icon Badge */}
                  <div
                    className="w-[52px] h-[52px] rounded-[3px] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105"
                    style={{
                      backgroundColor: accent.bg,
                      border: `1px solid ${accent.border}`,
                      color: accent.color,
                      boxShadow: `0 0 18px ${accent.bg}, inset 0 1px 0 rgba(255,255,255,0.14)`,
                    }}
                  >
                    <PerkIcon perkId={perk.id} className="w-9 h-9" />
                  </div>

                  {/* Main Body */}
                  <div className="min-w-0 flex-1">
                    {/* Top Row: 2-Word Action Pill + Rarity Pill + Stack Dots */}
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="font-mono-tac text-[10px] font-extrabold px-1.5 py-[2px] rounded-[2px] border tracking-[0.1em] uppercase leading-none shrink-0"
                          style={{
                            borderColor: accent.border,
                            backgroundColor: accent.bg,
                            color: accent.color,
                          }}
                        >
                          {visualTag}
                        </span>

                        {perk.rarity === 'meta' && (
                          <span
                            className="font-mono-tac text-[9px] font-extrabold px-1.5 py-[2px] rounded-[2px] border tracking-[0.08em] uppercase leading-none shrink-0"
                            style={{
                              color: '#ffd966',
                              borderColor: 'rgba(255, 217, 102, 0.72)',
                              backgroundColor: 'rgba(255, 217, 102, 0.16)',
                              boxShadow: '0 0 10px rgba(255, 217, 102, 0.32)',
                            }}
                          >
                            ★ META
                          </span>
                        )}

                        {perk.rarity === 'rare' && (
                          <span
                            className="font-mono-tac text-[9px] font-extrabold px-1.5 py-[2px] rounded-[2px] border tracking-[0.08em] uppercase leading-none shrink-0"
                            style={{
                              color: '#7ec8ff',
                              borderColor: 'rgba(126, 200, 255, 0.55)',
                              backgroundColor: 'rgba(126, 200, 255, 0.14)',
                            }}
                          >
                            RARE
                          </span>
                        )}
                      </div>

                      {/* Stack Dots (●●○) */}
                      <div className="flex items-center gap-1 shrink-0" aria-label={`Stack ${currentStacks} of ${perk.maxStacks}`}>
                        {Array.from({ length: perk.maxStacks }, (_, pipIdx) => {
                          const isOwned = pipIdx < currentStacks;
                          const isNext = pipIdx === currentStacks;
                          return (
                            <span
                              key={pipIdx}
                              className="w-2 h-2 rounded-full"
                              style={{
                                backgroundColor: isOwned
                                  ? accent.color
                                  : isNext
                                    ? '#e3cc2e'
                                    : 'rgba(255,255,255,0.18)',
                                boxShadow: isNext ? '0 0 6px rgba(227,204,46,0.7)' : undefined,
                              }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Bold Skill Name + Crisp 1-Line Effect */}
                    <h3 className="font-display-tac text-[19px] font-extrabold tracking-wide text-white group-hover:text-[#e6f779] leading-tight uppercase truncate transition-colors">
                      {perk.name}
                    </h3>
                    <p className="font-sans-tac text-[12px] font-medium text-white/78 leading-snug mt-0.5 truncate">
                      {shortEffect}
                    </p>
                  </div>

                  <ChevronRight className="w-5 h-5 shrink-0 text-white/40 group-hover:text-[#c9df42] transition-all duration-150 group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
