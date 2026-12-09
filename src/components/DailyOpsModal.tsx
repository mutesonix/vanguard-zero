import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  Check,
  Coins,
  Gem,
  Gift,
  Sparkles,
  Target,
  Wrench,
  X,
} from 'lucide-react';
import {
  DAILY_QUEST_DEFS,
  GEAR_META,
  LOGIN_STREAK_REWARDS,
  TIER_STYLES,
} from '../data/gameData';
import { soundEngine } from '../engine/sound';
import type { PlayerSaveData } from '../types/game';
import {
  canClaimDailyLogin,
  claimDailyLoginReward,
  claimDailyQuest,
  getDailyQuestProgress,
  syncDailyState,
} from '../utils/storage';

export interface DailyOpsModalProps {
  saveData: PlayerSaveData;
  onUpdateSave: (next: PlayerSaveData) => void;
  onClose: () => void;
}

export const DailyOpsModal: React.FC<DailyOpsModalProps> = ({
  saveData,
  onUpdateSave,
  onClose,
}) => {
  const [toast, setToast] = useState<string | null>(null);

  const synced = useMemo(() => syncDailyState(saveData), [saveData]);
  const currentDay = Math.max(1, Math.min(7, synced.loginStreak || 1));
  const claimableLogin = canClaimDailyLogin(synced);

  const handleClaimLogin = () => {
    if (!claimableLogin) return;
    const reward = LOGIN_STREAK_REWARDS[currentDay - 1] ?? LOGIN_STREAK_REWARDS[0];
    const next = claimDailyLoginReward(synced);
    onUpdateSave(next);
    soundEngine.playJackpotChime();
    const gearMsg = reward.bonusGear
      ? ` · +${GEAR_META[reward.bonusGear.kind].shortName} ${TIER_STYLES[reward.bonusGear.tier].mkLabel}`
      : '';
    setToast(`DAY ${currentDay}: +${reward.gems} GEMS · +${reward.credits} CR${gearMsg}`);
  };

  const handleClaimQuest = (questId: string) => {
    const def = DAILY_QUEST_DEFS.find((d) => d.id === questId);
    if (!def) return;
    const prog = getDailyQuestProgress(synced, questId);
    if (!prog.completed || prog.claimed) return;
    const next = claimDailyQuest(synced, questId);
    onUpdateSave(next);
    soundEngine.playJackpotChime();
    setToast(`+${def.rewardCredits} CR · +${def.rewardGems} GEMS · +${def.rewardParts} PT`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[400px] max-h-[88dvh] flex flex-col rounded-[4px] bg-[#0d1113]/96 border border-white/18 shadow-[0_24px_64px_rgba(0,0,0,0.88)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-3 py-2.5 border-b border-white/12 bg-black/45 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-[3px] bg-[#ffd966]/15 border border-[#ffd966]/45 flex items-center justify-center text-[#ffd966] shrink-0">
              <CalendarCheck className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display-tac text-[17px] font-extrabold uppercase tracking-[0.12em] text-white leading-none truncate">
                DAILY OPS
              </h2>
              <p className="font-mono-tac text-[9px] font-bold text-white/50 uppercase tracking-wider mt-0.5 truncate">
                7-DAY STREAK · DAILY MISSIONS
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
            aria-label="Close Daily Ops"
            className="vz-press w-8 h-8 rounded-[3px] bg-white/[0.06] hover:bg-white/15 border border-white/12 flex items-center justify-center text-white/75 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto tac-scroll p-3 flex flex-col gap-3">
          {toast && (
            <div className="vz-chatter-in px-2.5 py-1.5 rounded-[3px] bg-[#c9df42]/16 border border-[#c9df42]/50 font-mono-tac text-[10px] font-bold text-[#dff266] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#c9df42]" />
              <span className="truncate">CLAIMED: {toast}</span>
            </div>
          )}

          {/* 7-Day Login Streak */}
          <section className="cod-glass rounded-[3px] p-2.5 border-white/14 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-[#ffd966] shrink-0" />
                <span className="font-display-tac text-[14px] font-extrabold uppercase tracking-[0.12em] text-white leading-none">
                  7-DAY LOGIN STREAK
                </span>
              </div>
              <span className="font-mono-tac text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-[2px] bg-[#ffd966]/15 border border-[#ffd966]/40 text-[#ffd966]">
                DAY {currentDay}/7
              </span>
            </div>

            {/* Compact 7-day grid: 4 cols top row, 3 cols bottom row (Day 7 spans 2 cols on 4-col grid) */}
            <div className="grid grid-cols-4 gap-1.5">
              {LOGIN_STREAK_REWARDS.map((rew) => {
                const isCurrent = rew.day === currentDay;
                const isClaimed = rew.day < currentDay || (isCurrent && !claimableLogin);
                const isDay7 = rew.day === 7;
                const gearMeta = rew.bonusGear ? GEAR_META[rew.bonusGear.kind] : null;
                const gearTier = rew.bonusGear ? TIER_STYLES[rew.bonusGear.tier] : null;

                return (
                  <div
                    key={rew.day}
                    className={[
                      'relative rounded-[3px] p-1.5 border flex flex-col items-center justify-between gap-1 text-center transition-all',
                      isDay7 ? 'col-span-2' : '',
                      isCurrent && claimableLogin
                        ? 'bg-[#c9df42]/16 border-[#c9df42] shadow-[0_0_14px_rgba(201,223,66,0.28)]'
                        : isClaimed
                          ? 'bg-black/45 border-[#5cd65c]/35 opacity-75'
                          : isCurrent
                            ? 'bg-[#ffd966]/10 border-[#ffd966]/55'
                            : 'bg-black/40 border-white/10',
                    ].join(' ')}
                  >
                    <div className="w-full flex items-center justify-between gap-1">
                      <span
                        className={[
                          'font-mono-tac text-[8.5px] font-extrabold uppercase',
                          isCurrent && claimableLogin
                            ? 'text-[#dff266]'
                            : isClaimed
                              ? 'text-[#8ee07b]'
                              : 'text-white/60',
                        ].join(' ')}
                      >
                        DAY {rew.day}
                      </span>
                      {isClaimed && <Check className="w-3 h-3 text-[#8ee07b] shrink-0" />}
                    </div>

                    <div className="flex flex-col items-center gap-0.5 leading-none">
                      <span className="inline-flex items-center gap-0.5 font-mono-tac text-[9.5px] font-extrabold text-[#5eead4]">
                        <Gem className="w-2.5 h-2.5 shrink-0" />
                        {rew.gems}
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-mono-tac text-[8.5px] font-bold text-[#ffd966]">
                        <Coins className="w-2.5 h-2.5 shrink-0" />
                        {rew.credits}
                      </span>
                    </div>

                    {gearMeta && gearTier && (
                      <span
                        className="w-full truncate font-mono-tac text-[7.5px] font-extrabold px-1 py-[2px] rounded-[2px] border uppercase leading-none"
                        style={{
                          backgroundColor: gearTier.badgeBg,
                          borderColor: gearTier.borderColor,
                          color: gearTier.textColor,
                        }}
                      >
                        +{gearTier.mkLabel} {gearMeta.shortName}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!claimableLogin}
              onClick={handleClaimLogin}
              className={[
                'vz-press w-full py-2 px-3 rounded-[3px] border font-display-tac text-[14px] font-extrabold uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 transition-all',
                claimableLogin
                  ? 'vz-btn-sheen bg-[#c9df42] hover:bg-[#d8ee52] border-[#e2f568] text-[#0c100a] shadow-[0_0_18px_rgba(201,223,66,0.35)] cursor-pointer'
                  : 'bg-white/[0.05] border-white/12 text-[#8ee07b] cursor-default',
              ].join(' ')}
            >
              {claimableLogin ? (
                <>
                  <Gift className="w-4 h-4 shrink-0" />
                  <span>CLAIM DAY {currentDay}</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 shrink-0" />
                  <span>✓ CLAIMED TODAY</span>
                </>
              )}
            </button>
          </section>

          {/* 3 Daily Missions */}
          <section className="cod-glass rounded-[3px] p-2.5 border-white/14 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#c9df42] shrink-0" />
                <span className="font-display-tac text-[14px] font-extrabold uppercase tracking-[0.12em] text-white leading-none">
                  DAILY MISSIONS
                </span>
              </div>
              <span className="font-mono-tac text-[9px] font-bold text-white/45 uppercase">
                RESETS 00:00
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {DAILY_QUEST_DEFS.map((def) => {
                const prog = getDailyQuestProgress(synced, def.id);
                const pct = Math.min(100, Math.round((prog.current / Math.max(1, prog.target)) * 100));

                return (
                  <div
                    key={def.id}
                    className={[
                      'rounded-[3px] p-2 border flex flex-col gap-1.5',
                      prog.claimed
                        ? 'bg-black/35 border-white/8 opacity-65'
                        : prog.completed
                          ? 'bg-[#c9df42]/10 border-[#c9df42]/55'
                          : 'bg-black/45 border-white/12',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display-tac text-[13.5px] font-extrabold uppercase tracking-wide text-white leading-none truncate">
                        {def.title}
                      </span>
                      <span className="font-mono-tac text-[10px] font-extrabold text-white/80 shrink-0">
                        {Math.min(prog.current, prog.target)}/{prog.target}
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div className="w-full h-1.5 rounded-full bg-black/70 border border-white/10 overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: prog.completed ? '#c9df42' : '#5eead4',
                        }}
                      />
                    </div>

                    {/* Rewards + Claim button */}
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-2 font-mono-tac text-[9.5px] font-bold">
                        <span className="inline-flex items-center gap-0.5 text-[#ffd966]">
                          <Coins className="w-3 h-3 shrink-0" />
                          {def.rewardCredits}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[#5eead4]">
                          <Gem className="w-3 h-3 shrink-0" />
                          {def.rewardGems}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[#7ec8ff]">
                          <Wrench className="w-3 h-3 shrink-0" />
                          {def.rewardParts}
                        </span>
                      </div>

                      {prog.claimed ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] bg-white/[0.05] border border-white/10 font-mono-tac text-[9.5px] font-extrabold text-[#8ee07b] uppercase">
                          <Check className="w-3 h-3" />
                          CLAIMED
                        </span>
                      ) : prog.completed ? (
                        <button
                          type="button"
                          onClick={() => handleClaimQuest(def.id)}
                          className="vz-btn-sheen vz-press px-3 py-1 rounded-[2px] bg-[#c9df42] hover:bg-[#d8ee52] text-[#0c100a] font-display-tac text-[12px] font-extrabold tracking-[0.12em] uppercase shadow-[0_0_12px_rgba(201,223,66,0.35)] cursor-pointer shrink-0"
                        >
                          CLAIM
                        </button>
                      ) : (
                        <span className="px-2 py-1 rounded-[2px] bg-white/[0.04] border border-white/10 font-mono-tac text-[9.5px] font-bold text-white/40 uppercase">
                          {pct}%
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
