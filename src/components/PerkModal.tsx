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
    border: '#788a55',
    bg: 'rgba(86, 99, 61, 0.24)',
    text: '#b6cc8b',
    icon: <Crosshair className="w-3.5 h-3.5" />,
  },
  ORDNANCE: {
    border: '#b57b32',
    bg: 'rgba(181, 123, 50, 0.22)',
    text: '#e6b86a',
    icon: <Flame className="w-3.5 h-3.5" />,
  },
  SUPPORT: {
    border: '#4a7a8c',
    bg: 'rgba(74, 122, 140, 0.22)',
    text: '#8cc9df',
    icon: <Radio className="w-3.5 h-3.5" />,
  },
  SURVIVAL: {
    border: '#5e965e',
    bg: 'rgba(94, 150, 94, 0.22)',
    text: '#9ad69a',
    icon: <HeartPulse className="w-3.5 h-3.5" />,
  },
};

export const PerkModal: React.FC<PerkModalProps> = ({
  choices,
  activePerks,
  runLevel,
  onSelect,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080a0b]/88 backdrop-blur-[2px] p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Field Promotion Tactical Upgrade"
    >
      <div className="w-full max-w-[430px] tac-panel tac-corner rounded-[2px] overflow-hidden shadow-2xl border border-[#444e51]">
        {/* ATAK Header */}
        <div className="px-4 py-3 bg-[#15191b] border-b border-[#2f373a] tac-grid-bg">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tac text-[10px] font-bold tracking-[0.18em] text-[#cf9c3e] uppercase">
              TAC-NET UPLINK // COMBAT PAUSED
            </span>
            <span className="font-mono-tac text-[10px] font-bold px-1.5 py-0.5 bg-[#262e1e] border border-[#56633d] text-[#a9c47f] rounded-[1px]">
              FIELD LVL {String(runLevel).padStart(2, '0')}
            </span>
          </div>
          <h2 className="font-mono-tac text-[14px] font-bold tracking-wider text-[#ece9df] mt-1 uppercase">
            FIELD PROMOTION // SELECT TACTICAL UPGRADE
          </h2>
          <p className="font-mono-tac text-[9.5px] text-[#848c88] mt-0.5 tracking-wide">
            CHOOSE ONE COMBAT MODIFICATION FOR CURRENT DEPLOYMENT
          </p>
        </div>

        {/* 3 Selectable Perk Cards */}
        <div className="p-3 flex flex-col gap-2.5 bg-[#121617]">
          {choices.map((perk) => {
            const currentStacks = activePerks.stacks[perk.id] ?? 0;
            const nextStack = Math.min(perk.maxStacks, currentStacks + 1);
            const cat = CATEGORY_STYLE[perk.category];

            return (
              <button
                key={perk.id}
                type="button"
                onClick={() => onSelect(perk.id)}
                className="group w-full text-left p-3 bg-[#1a1f21] hover:bg-[#22282b] active:bg-[#262d30] border border-[#343d40] hover:border-[#cf9c3e] rounded-[2px] transition-all cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#cf9c3e]"
              >
                {/* Top Meta Row */}
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono-tac text-[10px] font-bold px-1.5 py-[1px] bg-[#101415] border border-[#3b4447] text-[#cf9c3e] rounded-[1px]">
                      {perk.code}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 font-mono-tac text-[9px] font-bold px-1.5 py-[1px] rounded-[1px] border tracking-wider"
                      style={{
                        borderColor: cat.border,
                        backgroundColor: cat.bg,
                        color: cat.text,
                      }}
                    >
                      {cat.icon}
                      {perk.category}
                    </span>
                  </div>

                  {/* Stack Indicator */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono-tac text-[9.5px] font-bold tracking-wider text-[#9ea7a3]">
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
                                ? '#6ea86e'
                                : isNext
                                  ? '#cf9c3e'
                                  : '#2b3336',
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Title & Description */}
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h3 className="font-sans-tac text-[14px] font-bold text-[#ece9df] group-hover:text-[#f5d58b] transition-colors">
                        {perk.name}
                      </h3>
                      <span className="font-mono-tac text-[9px] uppercase tracking-wider text-[#7e8884]">
                        // {perk.subtitle}
                      </span>
                    </div>
                    <p className="font-sans-tac text-[11.5px] text-[#b4b8b0] leading-snug mt-1">
                      {perk.description}
                    </p>
                  </div>

                  <div className="shrink-0 flex flex-col items-center justify-center pl-1 text-[#77817e] group-hover:text-[#cf9c3e] transition-colors">
                    <ChevronRight className="w-5 h-5" />
                    <span className="font-mono-tac text-[8px] font-bold tracking-wider">
                      MK+{nextStack}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer Telemetry */}
        <div className="px-4 py-2 bg-[#15191b] border-t border-[#293134] flex items-center justify-between">
          <span className="font-mono-tac text-[9px] tracking-widest text-[#6e7774]">
            SELECT UPGRADE TO RESUME ENGAGEMENT
          </span>
          <span className="font-mono-tac text-[9px] tracking-widest text-[#6ea86e]">
            LINK NOMINAL
          </span>
        </div>
      </div>
    </div>
  );
};
