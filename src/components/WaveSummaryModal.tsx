import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Coins,
  Cpu,
  Crosshair,
  Crown,
  Flame,
  Heart,
  Home,
  Package,
  Play,
  RotateCcw,
  Skull,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react';
import { GEAR_META, TIER_STYLES } from '../data/gameData';
import { soundEngine } from '../engine/sound';
import type {
  RiskBargainOffer,
  RouletteRewardOption,
  RunOverSummary,
  WaveClearSummary,
} from '../types/game';
import { GearTile } from './GearTile';
import { getPerkAccent, PerkIcon } from './PerkIcon';

export interface WaveClearModalProps {
  summary: WaveClearSummary;
  claimedRoulette?: RouletteRewardOption | null;
  bargainStatus?: 'pending' | 'accepted' | 'declined';
  onOpenArmory: () => void;
  onNextWave: () => void;
  onClaimRoulette: (option: RouletteRewardOption) => void;
  onAcceptBargain?: (offer: RiskBargainOffer) => void;
  onDeclineBargain?: () => void;
}

const RARITY_STYLES: Record<
  RouletteRewardOption['rarity'],
  {
    border: string;
    bg: string;
    tag: string;
    tagColor: string;
    labelColor: string;
    weight: number;
  }
> = {
  common: {
    border: 'border-white/15',
    bg: 'bg-black/40',
    tag: 'STD',
    tagColor: 'text-white/55 bg-white/10',
    labelColor: 'text-white/90',
    weight: 34,
  },
  uncommon: {
    border: 'border-[#6d8f44]/65',
    bg: 'bg-[#2a381d]/45',
    tag: 'TAC',
    tagColor: 'text-[#b5dd81] bg-[#5f7a4c]/30',
    labelColor: 'text-[#d3efaa]',
    weight: 28,
  },
  rare: {
    border: 'border-[#4a8fa8]/75',
    bg: 'bg-[#1a333e]/50',
    tag: 'SPEC',
    tagColor: 'text-[#89d4ee] bg-[#366a80]/35',
    labelColor: 'text-[#b8e9f8]',
    weight: 24,
  },
  jackpot: {
    border: 'border-[#e3cc2e]/85',
    bg: 'bg-gradient-to-b from-[#453c12]/65 to-[#1f2414]/70',
    tag: 'JACKPOT',
    tagColor: 'text-[#0c100a] bg-[#e3cc2e]',
    labelColor: 'text-[#f6e466]',
    weight: 14,
  },
};

function pickWeightedRouletteIndex(options: RouletteRewardOption[]): number {
  const weights = options.map((opt) => RARITY_STYLES[opt.rarity].weight);
  const total = weights.reduce((acc, w) => acc + w, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < options.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return i;
  }
  return options.length - 1;
}

function renderRouletteIcon(option: RouletteRewardOption) {
  switch (option.kind) {
    case 'credits_small':
      return <Coins className="w-3.5 h-3.5 text-[#e3cc2e] shrink-0" />;
    case 'credits_jackpot':
      return <Crown className="w-3.5 h-3.5 text-[#f6e466] shrink-0" />;
    case 'parts_cache':
      return <Cpu className="w-3.5 h-3.5 text-[#c9df42] shrink-0" />;
    case 'gear_drop':
      return <Package className="w-3.5 h-3.5 text-[#9bc47f] shrink-0" />;
    case 'rare_gear_drop':
      return <Sparkles className="w-3.5 h-3.5 text-[#89d4ee] shrink-0" />;
    case 'combat_heal':
      return <Heart className="w-3.5 h-3.5 text-[#88be5c] shrink-0" />;
    case 'free_perk':
      if (option.perkId) {
        const accent = getPerkAccent(option.perkId);
        return (
          <span style={{ color: accent.color }} className="flex items-center shrink-0">
            <PerkIcon perkId={option.perkId} className="w-4 h-4" />
          </span>
        );
      }
      return <Zap className="w-3.5 h-3.5 text-[#f2dc4e] shrink-0" />;
  }
}

export const WaveClearModal: React.FC<WaveClearModalProps> = ({
  summary,
  claimedRoulette = null,
  bargainStatus: controlledBargainStatus,
  onOpenArmory,
  onNextWave,
  onClaimRoulette,
  onAcceptBargain,
  onDeclineBargain,
}) => {
  const waveCode = String(summary.wave).padStart(2, '0');
  const nextWaveCode = String(summary.wave + 1).padStart(2, '0');
  const hasLoot = summary.lootDrops.length > 0;
  const rouletteOptions = summary.rouletteOptions;
  const hasRoulette = rouletteOptions.length > 0;

  const [isSpinning, setIsSpinning] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(() => {
    if (!claimedRoulette) return null;
    const idx = rouletteOptions.findIndex((o) => o.id === claimedRoulette.id);
    return idx >= 0 ? idx : null;
  });
  const [localWonOption, setLocalWonOption] = useState<RouletteRewardOption | null>(claimedRoulette);
  const [localBargainStatus, setLocalBargainStatus] = useState<'pending' | 'accepted' | 'declined'>(
    controlledBargainStatus ?? 'pending'
  );

  const wonOption = claimedRoulette ?? localWonOption;
  const bargainStatus = controlledBargainStatus ?? localBargainStatus;

  const spinTimerRef = useRef<number | null>(null);
  const claimedRef = useRef(Boolean(claimedRoulette));

  // Sync controlled state when returning from Armory or advancing waves
  useEffect(() => {
    if (spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current);
      spinTimerRef.current = null;
    }
    claimedRef.current = Boolean(claimedRoulette);
    setIsSpinning(false);
    setLocalWonOption(claimedRoulette ?? null);
    if (claimedRoulette) {
      const idx = rouletteOptions.findIndex((o) => o.id === claimedRoulette.id);
      setActiveIndex(idx >= 0 ? idx : null);
    } else {
      setActiveIndex(null);
    }
    setLocalBargainStatus(controlledBargainStatus ?? 'pending');
  }, [summary.wave, claimedRoulette, controlledBargainStatus, rouletteOptions]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
      }
    };
  }, []);

  const handleSpinRoulette = () => {
    if (!hasRoulette || isSpinning || wonOption || claimedRef.current) return;

    const count = rouletteOptions.length;
    const targetIdx = pickWeightedRouletteIndex(rouletteOptions);
    // 3 full laps + land cleanly on targetIdx (~21–26 steps over ~1.8s)
    const totalSteps = count * 3 + targetIdx;
    const delays: number[] = [];
    let rawSum = 0;
    for (let s = 0; s <= totalSteps; s++) {
      const t = s / Math.max(1, totalSteps);
      // Smooth cubic ease-out deceleration: fast sweep -> tense final clicks
      const weight = 0.34 + Math.pow(t, 2.5) * 2.15;
      delays.push(weight);
      rawSum += weight;
    }
    const targetDurationMs = 1800;
    const stepDelays = delays.map((w) => Math.max(38, Math.round((w / rawSum) * targetDurationMs)));

    setIsSpinning(true);
    let step = 0;

    const advance = () => {
      const idx = step % count;
      setActiveIndex(idx);
      soundEngine.playRouletteTick();

      if (step >= totalSteps) {
        const winning = rouletteOptions[targetIdx];
        claimedRef.current = true;
        setIsSpinning(false);
        setLocalWonOption(winning);
        soundEngine.playJackpotChime();
        onClaimRoulette(winning);
        spinTimerRef.current = null;
        return;
      }

      const waitMs = stepDelays[step];
      step += 1;
      spinTimerRef.current = window.setTimeout(advance, waitMs);
    };

    advance();
  };

  const handleAcceptRiskBargain = () => {
    if (!summary.riskBargain || bargainStatus !== 'pending') return;
    setLocalBargainStatus('accepted');
    soundEngine.playUiClick();
    onAcceptBargain?.(summary.riskBargain);
  };

  const handleDeclineRiskBargain = () => {
    if (bargainStatus !== 'pending') return;
    setLocalBargainStatus('declined');
    soundEngine.playUiClick();
    onDeclineBargain?.();
  };

  const canLeaveModal = !isSpinning;
  const unspunRoulette = hasRoulette && !wonOption;

  return (
    <div
      className="vz-backdrop-in fixed inset-0 z-40 flex items-center justify-center bg-[#070a09]/82 backdrop-blur-md p-2.5"
      role="dialog"
      aria-modal="true"
      aria-label={`Sector Wave ${waveCode} Cleared`}
    >
      <div className="vz-modal-pop w-full max-w-[420px] max-h-[calc(100dvh-20px)] flex flex-col cod-glass-dark rounded-[2px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.82)] relative">
        {/* Top chartreuse/gold hairline */}
        <div
          className={[
            'h-[2px] w-full shrink-0',
            summary.wasBossWave
              ? 'bg-gradient-to-r from-[#e3cc2e] via-[#c9df42]/75 to-transparent'
              : 'bg-gradient-to-r from-[#c9df42] via-[#c9df42]/45 to-transparent',
          ].join(' ')}
        />

        {/* Fixed Header */}
        <div className="px-3.5 pt-3 pb-2.5 border-b border-white/12 relative overflow-hidden shrink-0">
          <div className="pointer-events-none absolute inset-0 cod-olive-wash opacity-90" />
          <div className="relative">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tac text-[9px] font-semibold tracking-[0.2em] text-white/60 uppercase">
                SECTOR DEBRIEF / WAVE {waveCode} /
              </span>
              <div className="flex items-center gap-1.5">
                {summary.flawlessWave && (
                  <span className="font-mono-tac text-[8px] font-bold px-1.5 py-[1px] rounded-[1px] bg-[#c9df42]/18 border border-[#c9df42]/50 text-[#c9df42] tracking-wider uppercase">
                    FLAWLESS
                  </span>
                )}
                <span className="font-mono-tac text-[8.5px] text-white/45 tracking-widest uppercase">
                  SEC-04
                </span>
              </div>
            </div>

            <div className="mt-1 flex items-center gap-2 flex-wrap">
              <h2 className="font-display-tac text-[26px] font-extrabold tracking-wider text-white leading-none uppercase">
                SECTOR SECURED
              </h2>
              {summary.wasBossWave ? (
                <span className="cod-tag-yellow font-display-tac text-[11px] font-extrabold tracking-[0.12em] px-2 py-[2px] rounded-[2px] leading-none uppercase shadow-[0_0_12px_rgba(227,204,46,0.35)]">
                  BOSS DOWN
                </span>
              ) : (
                <span className="cod-tag-equipped font-display-tac text-[11px] font-extrabold tracking-[0.12em] px-2 py-[2px] rounded-[2px] leading-none uppercase">
                  CLEAR
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Telemetry + Roulette + Bargain + Loot Surface */}
        <div className="flex-1 min-h-0 overflow-y-auto tac-scroll p-3 flex flex-col gap-2.5">
          {/* Compact 4-Stat Telemetry Strip */}
          <div className="flex flex-col gap-1.5">
            <div className="grid grid-cols-4 gap-1.5">
              <div className="cod-tile rounded-[2px] px-2 py-1.5 text-center">
                <div className="flex items-center justify-center gap-1 text-white/50">
                  <Crosshair className="w-2.5 h-2.5 text-[#c9df42]" />
                  <span className="font-mono-tac text-[8px] tracking-wider uppercase">KILLS</span>
                </div>
                <div className="font-display-tac text-[19px] font-extrabold text-white leading-tight mt-0.5">
                  {summary.killsInWave}
                </div>
              </div>

              <div className="cod-tile rounded-[2px] px-2 py-1.5 text-center">
                <div className="flex items-center justify-center gap-1 text-white/50">
                  <Award className="w-2.5 h-2.5 text-[#e3cc2e]" />
                  <span className="font-mono-tac text-[8px] tracking-wider uppercase">+CR</span>
                </div>
                <div className="font-display-tac text-[19px] font-extrabold text-[#e3cc2e] leading-tight mt-0.5">
                  +{summary.creditsReward}
                </div>
              </div>

              <div className="cod-tile rounded-[2px] px-2 py-1.5 text-center">
                <div className="flex items-center justify-center gap-1 text-white/50">
                  <Cpu className="w-2.5 h-2.5 text-[#c9df42]" />
                  <span className="font-mono-tac text-[8px] tracking-wider uppercase">+PARTS</span>
                </div>
                <div className="font-display-tac text-[19px] font-extrabold text-[#c9df42] leading-tight mt-0.5">
                  +{summary.partsReward}
                </div>
              </div>

              <div className="cod-tile rounded-[2px] px-2 py-1.5 text-center">
                <div className="flex items-center justify-center gap-1 text-white/50">
                  <span className="font-mono-tac text-[8px] font-bold text-[#95d3e6]">+XP</span>
                </div>
                <div className="font-display-tac text-[19px] font-extrabold text-[#a7ddf0] leading-tight mt-0.5">
                  +{summary.operatorXpReward}
                </div>
              </div>
            </div>

            {summary.hpRestored > 0 && (
              <div className="px-2.5 py-1 rounded-[2px] bg-[#88be5c]/12 border border-[#88be5c]/30 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Heart className="w-3 h-3 text-[#88be5c]" />
                  <span className="font-mono-tac text-[8.5px] tracking-[0.14em] text-white/75 uppercase">
                    FIELD RECOVERY STIM
                  </span>
                </div>
                <span className="font-mono-tac text-[9.5px] font-bold text-[#9cd470]">
                  +{summary.hpRestored} HP RESTORED
                </span>
              </div>
            )}
          </div>

          {/* ARCHERO TACTICAL SUPPLY ROULETTE */}
          {hasRoulette && (
            <section className="cod-glass rounded-[2px] p-2.5 border-[#c9df42]/28 relative overflow-hidden">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#c9df42]" />
                  <span className="font-display-tac text-[13px] font-extrabold tracking-[0.14em] text-white uppercase leading-none">
                    TACTICAL SUPPLY ROULETTE
                  </span>
                </div>
                <span
                  className={[
                    'font-mono-tac text-[8px] font-bold px-1.5 py-[2px] rounded-[1px] tracking-wider uppercase leading-none',
                    wonOption
                      ? 'bg-[#c9df42]/20 border border-[#c9df42]/50 text-[#c9df42]'
                      : isSpinning
                        ? 'bg-[#e3cc2e]/20 border border-[#e3cc2e]/50 text-[#e3cc2e] animate-pulse'
                        : 'bg-[#e3cc2e] text-[#0c100a]',
                  ].join(' ')}
                >
                  {wonOption ? 'CLAIMED' : isSpinning ? 'ROLLING...' : '1 FREE SPIN'}
                </span>
              </div>

              {/* 3x2 Prize Grid */}
              <div className="grid grid-cols-3 gap-1.5">
                {rouletteOptions.slice(0, 6).map((opt, idx) => {
                  const rStyle = RARITY_STYLES[opt.rarity];
                  const isHighlighted = activeIndex === idx;
                  const isWinner = wonOption?.id === opt.id;
                  const isDimmed = Boolean(wonOption && !isWinner);

                  return (
                    <div
                      key={opt.id}
                      className={[
                        'relative rounded-[2px] border px-1.5 py-1.5 flex flex-col justify-between min-h-[60px] transition-all duration-100',
                        rStyle.bg,
                        isHighlighted || isWinner
                          ? 'border-[#c9df42] ring-2 ring-[#c9df42] bg-[#c9df42]/18 shadow-[0_0_16px_rgba(201,223,66,0.42)] scale-[1.02] z-10'
                          : rStyle.border,
                        isDimmed ? 'opacity-40' : '',
                      ].join(' ')}
                    >
                      <div className="flex items-center justify-between gap-1">
                        {renderRouletteIcon(opt)}
                        <span
                          className={`font-mono-tac text-[7px] font-extrabold px-1 py-[1px] rounded-[1px] tracking-wider leading-none uppercase ${rStyle.tagColor}`}
                        >
                          {rStyle.tag}
                        </span>
                      </div>

                      <div className="mt-1 min-w-0">
                        <div
                          className={`font-display-tac text-[12.5px] font-bold leading-tight uppercase truncate ${rStyle.labelColor}`}
                        >
                          {opt.label}
                        </div>
                        <div className="font-mono-tac text-[7.5px] text-white/55 truncate leading-tight mt-[1px]">
                          {opt.sublabel}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Spin CTA or Acquired Banner */}
              <div className="mt-2">
                {wonOption ? (
                  <div className="vz-drop-slam px-2.5 py-2 rounded-[2px] bg-[#c9df42]/16 border border-[#c9df42]/65 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {wonOption.kind === 'free_perk' && wonOption.perkId ? (
                        <div
                          className="w-7 h-7 rounded-[2px] flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: getPerkAccent(wonOption.perkId).bg,
                            border: `1px solid ${getPerkAccent(wonOption.perkId).border}`,
                            color: getPerkAccent(wonOption.perkId).color,
                          }}
                        >
                          <PerkIcon perkId={wonOption.perkId} className="w-4 h-4" />
                        </div>
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-[#c9df42] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="font-mono-tac text-[8px] font-bold tracking-[0.16em] text-[#c9df42] uppercase leading-none">
                          ACQUIRED
                        </div>
                        <div className="font-display-tac text-[14px] font-extrabold text-white tracking-wide uppercase truncate leading-tight mt-0.5">
                          {wonOption.label} · {wonOption.sublabel}
                        </div>
                      </div>
                    </div>
                    <span className="cod-tag-equipped font-mono-tac text-[8px] font-extrabold px-1.5 py-0.5 rounded-[1px] shrink-0">
                      BANKED
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={handleSpinRoulette}
                    className={[
                      'vz-press w-full h-10 px-3 rounded-[2px] font-display-tac text-[15px] font-extrabold tracking-[0.16em] uppercase flex items-center justify-center gap-2 transition-all',
                      isSpinning
                        ? 'bg-[#c9df42]/30 border border-[#c9df42]/50 text-[#e4f57a] cursor-wait'
                        : 'vz-btn-sheen bg-[#c9df42] hover:bg-[#d8ee52] active:bg-[#b8ce35] text-[#0c100a] shadow-[0_0_20px_rgba(201,223,66,0.34)] cursor-pointer',
                    ].join(' ')}
                  >
                    <Sparkles className={`w-4 h-4 shrink-0 ${isSpinning ? 'animate-spin' : ''}`} />
                    <span>{isSpinning ? 'LOCKING SUPPLY DROP...' : 'SPIN SUPPLY WHEEL'}</span>
                  </button>
                )}
              </div>
            </section>
          )}

          {/* ARCHERO RISK BARGAIN ("BLACK-MARKET OVERCLOCK") */}
          {summary.riskBargain && (
            <section className="rounded-[2px] p-2.5 border border-[#d94c3d]/55 border-l-[3px] border-l-[#e3cc2e] bg-gradient-to-r from-[#341411]/85 via-[#26180f]/82 to-[#141716]/90">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Flame className="w-3.5 h-3.5 text-[#f0816f] shrink-0" />
                  <span className="font-display-tac text-[13.5px] font-extrabold tracking-[0.12em] text-[#ffaa94] uppercase truncate leading-none">
                    BLACK-MARKET OVERCLOCK
                  </span>
                </div>
                <span className="font-mono-tac text-[7.5px] font-bold px-1.5 py-[1.5px] rounded-[1px] bg-[#d94c3d]/25 border border-[#d94c3d]/50 text-[#f59c8f] tracking-wider uppercase shrink-0">
                  RISK DEAL
                </span>
              </div>

              {bargainStatus === 'pending' ? (
                <>
                  {(() => {
                    const bAccent = getPerkAccent(summary.riskBargain.rewardPerkId);
                    return (
                      <div className="mt-1.5 px-2 py-1.5 rounded-[2px] bg-black/45 border border-white/10 flex items-center gap-2">
                        <div
                          className="w-8 h-8 rounded-[2px] flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: bAccent.bg,
                            border: `1px solid ${bAccent.border}`,
                            color: bAccent.color,
                          }}
                        >
                          <PerkIcon perkId={summary.riskBargain.rewardPerkId} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1 flex items-center justify-between gap-1.5">
                          <span className="font-mono-tac text-[9px] font-bold text-[#f28a7b] uppercase shrink-0">
                            TRADE {summary.riskBargain.costLabel}
                          </span>
                          <span className="font-mono-tac text-[9px] text-white/40 shrink-0">→</span>
                          <span
                            className="font-mono-tac text-[9.5px] font-bold uppercase truncate"
                            style={{ color: bAccent.color }}
                          >
                            GAIN {summary.riskBargain.rewardLabel}
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-2 gap-1.5 mt-2">
                    <button
                      type="button"
                      onClick={handleAcceptRiskBargain}
                      className="vz-press h-8 px-2 rounded-[2px] bg-gradient-to-r from-[#c84632] to-[#d48b28] hover:from-[#da523c] hover:to-[#e39b32] text-white font-display-tac text-[12.5px] font-extrabold tracking-[0.12em] uppercase cursor-pointer shadow-[0_0_12px_rgba(217,76,61,0.28)]"
                    >
                      ACCEPT DEAL
                    </button>
                    <button
                      type="button"
                      onClick={handleDeclineRiskBargain}
                      className="vz-press h-8 px-2 rounded-[2px] cod-glass hover:bg-white/10 text-white/75 font-display-tac text-[12.5px] font-bold tracking-[0.12em] uppercase cursor-pointer"
                    >
                      DECLINE
                    </button>
                  </div>
                </>
              ) : bargainStatus === 'accepted' ? (
                <div className="vz-drop-slam mt-1.5 px-2 py-1.5 rounded-[2px] bg-[#e3cc2e]/14 border border-[#e3cc2e]/45 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      style={{ color: getPerkAccent(summary.riskBargain.rewardPerkId).color }}
                      className="flex items-center shrink-0"
                    >
                      <PerkIcon perkId={summary.riskBargain.rewardPerkId} className="w-4 h-4" />
                    </span>
                    <span className="font-mono-tac text-[9px] font-bold text-[#f4df5d] uppercase truncate">
                      ✓ OVERCLOCK LOCKED: {summary.riskBargain.rewardLabel}
                    </span>
                  </div>
                  <span className="font-mono-tac text-[8px] text-[#f29589] shrink-0">
                    {summary.riskBargain.costLabel}
                  </span>
                </div>
              ) : (
                <p className="mt-1 font-mono-tac text-[8.5px] text-white/45 tracking-wider uppercase">
                  OFFER DECLINED // HULL INTEGRITY PRESERVED
                </p>
              )}
            </section>
          )}

          {/* LOOT CRATES ACQUIRED */}
          <div
            className={[
              'cod-glass rounded-[2px] p-2.5',
              summary.wasBossWave && hasLoot ? 'border-[#e3cc2e]/55 bg-[#2a2511]/45' : '',
            ].join(' ')}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Package className="w-3.5 h-3.5 text-[#e3cc2e] shrink-0" />
                <span
                  className={[
                    'font-mono-tac text-[9px] font-bold tracking-[0.14em] uppercase truncate',
                    summary.wasBossWave ? 'text-[#f2dc4e]' : 'text-white/80',
                  ].join(' ')}
                >
                  {summary.wasBossWave
                    ? `ORBITAL BOSS CACHE — ${summary.lootDrops.length} ITEMS`
                    : 'SUPPLY CRATES ACQUIRED'}
                </span>
              </div>
              <span className="font-mono-tac text-[8.5px] text-white/45 tracking-wider shrink-0">
                {summary.lootDrops.length} MODULE{summary.lootDrops.length === 1 ? '' : 'S'}
              </span>
            </div>

            {hasLoot ? (
              <div
                className={[
                  'grid gap-1.5',
                  summary.lootDrops.length === 3 ? 'grid-cols-3' : 'grid-cols-4',
                ].join(' ')}
              >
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
              <div className="py-1.5 text-center font-sans-tac italic text-[11px] text-white/45">
                No field supply crates recovered in this sector.
              </div>
            )}
          </div>

          {/* Boss Wave Warning Strip */}
          {summary.nextWaveIsBoss && (
            <div className="p-2.5 bg-gradient-to-r from-[#3c1412]/85 to-[#2b1a10]/80 border border-[#d94c3d]/55 border-l-[3px] border-l-[#e3cc2e] rounded-[2px] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#f0816f] shrink-0 mt-0.5 animate-pulse" />
              <div className="min-w-0">
                <div className="font-display-tac text-[13.5px] font-extrabold tracking-wider text-[#ff9b8e] leading-none uppercase">
                  WARNING // BROOD MOTHER BOSS
                </div>
                <p className="font-sans-tac italic text-[10.5px] text-[#e5bfb7] mt-1 leading-snug">
                  Heavy bio-signature inbound on Wave {nextWaveCode}. Consolidate loadout in Armory
                  before deploying.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Fixed Bottom Action Row */}
        <div className="p-3 pt-2 border-t border-white/10 bg-[#0b0e0d]/92 shrink-0 flex flex-col gap-1.5">
          {unspunRoulette && !isSpinning && (
            <p className="font-mono-tac text-[8px] text-center tracking-[0.14em] text-[#e3cc2e]/85 uppercase">
              ▸ FREE SUPPLY ROULETTE AVAILABLE ABOVE — OR DEPLOY IMMEDIATELY
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canLeaveModal}
              onClick={onOpenArmory}
              className={[
                'vz-press h-11 px-2.5 flex items-center justify-center gap-1.5 rounded-[2px] font-display-tac text-[13.5px] font-bold tracking-wider uppercase cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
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
              disabled={!canLeaveModal}
              onClick={onNextWave}
              className="vz-btn-sheen vz-press h-11 px-2.5 flex items-center justify-center gap-1.5 bg-[#c9df42] hover:bg-[#d7ed52] active:bg-[#b8ce35] disabled:opacity-45 disabled:cursor-not-allowed text-[#0c100a] font-display-tac text-[14px] font-extrabold tracking-wider uppercase rounded-[2px] shadow-[0_0_22px_rgba(201,223,66,0.22)] cursor-pointer"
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
      className="vz-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#070a09]/84 backdrop-blur-md p-3 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Mission Terminated Debrief"
    >
      <div className="vz-modal-pop w-full max-w-[420px] cod-glass-dark rounded-[2px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.82)] relative">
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

          {/* 4-Column Telemetry Stats (Kills, Credits, Tech Parts, Op XP) */}
          <div className="grid grid-cols-2 gap-2">
            <div className="cod-tile rounded-[2px] px-3 py-2 flex items-center justify-between">
              <span className="font-mono-tac text-[8.5px] tracking-[0.14em] text-white/55 uppercase">
                TOTAL KILLS
              </span>
              <span className="font-display-tac text-[22px] font-extrabold text-white leading-none">
                {summary.totalKills}
              </span>
            </div>

            <div className="cod-tile rounded-[2px] px-3 py-2 flex items-center justify-between">
              <span className="font-mono-tac text-[8.5px] tracking-[0.14em] text-white/55 uppercase">
                CR BANKED
              </span>
              <span className="font-display-tac text-[22px] font-extrabold text-[#e3cc2e] leading-none">
                +{summary.creditsEarned}
              </span>
            </div>

            <div className="cod-tile rounded-[2px] px-3 py-2 flex items-center justify-between">
              <span className="font-mono-tac text-[8.5px] tracking-[0.14em] text-white/55 uppercase">
                TECH PARTS
              </span>
              <span className="font-display-tac text-[22px] font-extrabold text-[#c9df42] leading-none">
                +{summary.partsEarned}
              </span>
            </div>

            <div className="cod-tile rounded-[2px] px-3 py-2 flex items-center justify-between">
              <span className="font-mono-tac text-[8.5px] tracking-[0.14em] text-white/55 uppercase">
                OP XP
              </span>
              <span className="font-display-tac text-[22px] font-extrabold text-[#a7ddf0] leading-none">
                +{summary.operatorXpEarned}
              </span>
            </div>
          </div>

          <p className="font-sans-tac italic text-[11px] text-white/50 text-center leading-snug">
            All requisition credits, tech parts, supply crates &amp; operator XP have been secured.
          </p>

          {/* Action Row */}
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={onReturnBase}
              className="vz-press h-11 px-3 cod-glass hover:bg-white/10 active:bg-white/15 text-white/90 font-display-tac text-[14px] font-bold tracking-widest uppercase rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Home className="w-4 h-4 text-white/75 shrink-0" />
              <span>BASE CAMP</span>
            </button>

            <button
              type="button"
              onClick={onRedeploy}
              className="vz-btn-sheen vz-press h-11 px-3 bg-[#c9df42] hover:bg-[#d7ed52] active:bg-[#b8ce35] text-[#0c100a] font-display-tac text-[14.5px] font-extrabold tracking-widest uppercase rounded-[2px] shadow-[0_0_22px_rgba(201,223,66,0.22)] flex items-center justify-center gap-1.5 cursor-pointer"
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
