import React from 'react';
import { ChevronRight, Crosshair, Flame, HeartPulse, Radio } from 'lucide-react';
import type {
  ActiveRunPerkState,
  FieldPerkDefinition,
  PerkId,
} from '../types/game';

export interface PerkModalProps {
  choices: FieldPerkDefinition[];
  activePerks: ActiveRunPerkState;
  runLevel: number;
  onSelect: (perkId: PerkId) => void;
}

const CATEGORY_STYLE: Record<
  FieldPerkDefinition['category'],
  { border: string; bg: string; text: string; icon: React.ReactNode }
> = {
  BALLISTICS: {
    border: 'rgba(201, 223, 66, 0.4)',
    bg: 'rgba(201, 223, 66, 0.12)',
    text: '#d7ed52',
    icon: <Crosshair className="w-4 h-4" />,
  },
  ORDNANCE: {
    border: 'rgba(227, 204, 46, 0.42)',
    bg: 'rgba(227, 204, 46, 0.12)',
    text: '#f0db56',
    icon: <Flame className="w-4 h-4" />,
  },
  SUPPORT: {
    border: 'rgba(130, 204, 224, 0.4)',
    bg: 'rgba(130, 204, 224, 0.12)',
    text: '#9fd7e8',
    icon: <Radio className="w-4 h-4" />,
  },
  SURVIVAL: {
    border: 'rgba(136, 190, 92, 0.42)',
    bg: 'rgba(136, 190, 92, 0.14)',
    text: '#a4dc78',
    icon: <HeartPulse className="w-4 h-4" />,
  },
};

export const PerkModal: React.FC<PerkModalProps> = ({
  choices,
  activePerks,
  runLevel,
  onSelect,
}) => {
  const levelCode = String(runLevel).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070a09]/78 backdrop-blur-md p-3 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Field Promotion Tactical Upgrade"
    >
      <div className="w-full max-w-[430px] cod-glass-dark rounded-[2px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.78)] relative">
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
          {choices.map((perk) => {
            const currentStacks = activePerks.stacks[perk.id] ?? 0;
            const nextStack = Math.min(perk.maxStacks, currentStacks + 1);
            const cat = CATEGORY_STYLE[perk.category];

            return (
              <button
                key={perk.id}
                type="button"
                onClick={() => onSelect(perk.id)}
                className="group relative w-full text-left cod-tile hover:border-[#c9df42]/80 hover:bg-[#5e7330]/25 active:bg-[#5e7330]/35 rounded-[2px] pl-3.5 pr-3 py-3 overflow-hidden cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#c9df42]"
              >
                {/* Left olive-lime accent strip */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-0 bottom-0 w-[3px] bg-[#c9df42]/70 group-hover:bg-[#c9df42] transition-colors"
                />

                <div className="flex items-start gap-3">
                  {/* Crisp White Icon Badge */}
                  <div className="w-9 h-9 mt-0.5 rounded-[2px] bg-white/[0.08] border border-white/14 group-hover:border-[#c9df42]/60 group-hover:bg-[#c9df42]/15 text-white group-hover:text-[#e3f573] flex items-center justify-center shrink-0 transition-colors">
                    {cat.icon}
                  </div>

                  {/* Main Body */}
                  <div className="min-w-0 flex-1">
                    {/* Top Meta Row: MIL-SPEC code + Category Pill + Stack Pips */}
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span className="font-mono-tac text-[9.5px] font-bold px-1.5 py-[1px] bg-black/50 border border-white/14 text-[#c9df42] rounded-[1px] tracking-wider">
                          {perk.code}
                        </span>
                        <span
                          className="font-mono-tac text-[8.5px] font-bold px-1.5 py-[1px] rounded-[1px] border tracking-wider uppercase"
                          style={{
                            borderColor: cat.border,
                            backgroundColor: cat.bg,
                            color: cat.text,
                          }}
                        >
                          {perk.category}
                        </span>
                      </div>

                      {/* Stack Indicator */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono-tac text-[9px] font-semibold tracking-wider text-white/60">
                          LVL {currentStacks}/{perk.maxStacks}
                        </span>
                        <div className="flex items-center gap-[2px]">
                          {Array.from({ length: perk.maxStacks }, (_, idx) => {
                            const isOwned = idx < currentStacks;
                            const isNext = idx === currentStacks;
                            return (
                              <span
                                key={idx}
                                className="w-2.5 h-1.5 rounded-[1px]"
                                style={{
                                  backgroundColor: isOwned
                                    ? '#c9df42'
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

                    {/* Title + Subtitle + Description */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-1.5 flex-wrap">
                          <h3 className="font-display-tac text-[18px] font-extrabold tracking-wide text-white group-hover:text-[#e6f779] leading-tight uppercase transition-colors">
                            {perk.name}
                          </h3>
                          <span className="font-mono-tac text-[8.5px] uppercase tracking-wider text-white/40">
                            // {perk.subtitle}
                          </span>
                        </div>
                        <p className="font-sans-tac italic text-[11.5px] text-white/65 leading-snug mt-0.5">
                          {perk.description}
                        </p>
                      </div>

                      <div className="shrink-0 flex flex-col items-center justify-center pl-1 text-white/45 group-hover:text-[#c9df42] transition-colors">
                        <ChevronRight className="w-4 h-4" />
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
