import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Cpu,
  Crosshair,
  Crown,
  Flame,
  Gem,
  Heart,
  Home,
  Package,
  Play,
  RotateCcw,
  Skull,
  Sparkles,
  Zap,
} from 'lucide-react';
import { GEAR_META, TIER_STYLES } from '../data/gameData';
import { soundEngine } from '../engine/sound';
import { translate } from '../i18n/translations';
import type {
  LanguageCode,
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
  language?: LanguageCode;
  onOpenArmory?: () => void;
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
    tagColor: 'text-white/65 bg-white/10',
    labelColor: 'text-white/95',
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
    tag: 'TOP',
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
      return <Coins className="w-4 h-4 text-[#e3cc2e] shrink-0" />;
    case 'credits_jackpot':
      return <Crown className="w-4 h-4 text-[#f6e466] shrink-0" />;
    case 'parts_cache':
      return <Cpu className="w-4 h-4 text-[#c9df42] shrink-0" />;
    case 'gear_drop':
      return <Package className="w-4 h-4 text-[#9bc47f] shrink-0" />;
    case 'rare_gear_drop':
      return <Sparkles className="w-4 h-4 text-[#89d4ee] shrink-0" />;
    case 'combat_heal':
      return <Heart className="w-4 h-4 text-[#88be5c] shrink-0" />;
    case 'free_perk':
      if (option.perkId) {
        const accent = getPerkAccent(option.perkId);
        return (
          <span style={{ color: accent.color }} className="flex items-center shrink-0">
            <PerkIcon perkId={option.perkId} className="w-4 h-4" />
          </span>
        );
      }
      return <Zap className="w-4 h-4 text-[#f2dc4e] shrink-0" />;
  }
}

export const WaveClearModal: React.FC<WaveClearModalProps> = ({
  summary,
  claimedRoulette = null,
  bargainStatus: controlledBargainStatus,
  language,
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
    const totalSteps = count * 3 + targetIdx;
    const delays: number[] = [];
    let rawSum = 0;
    for (let s = 0; s <= totalSteps; s++) {
      const t = s / Math.max(1, totalSteps);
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
  const anyLootStashed =
    hasLoot || wonOption?.kind === 'gear_drop' || wonOption?.kind === 'rare_gear_drop';

  return (
    <div
      className="vz-backdrop-in fixed inset-0 z-40 flex items-center justify-center bg-[#070a09]/82 backdrop-blur-md p-2.5"
      role="dialog"
      aria-modal="true"
      aria-label={`Wave ${waveCode} Clear`}
    >
      <div className="vz-modal-pop w-full max-w-[420px] max-h-[calc(100dvh-20px)] flex flex-col cod-glass-dark rounded-[2px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.82)] relative">
        {/* Top accent hairline */}
        <div
          className={[
            'h-[2px] w-full shrink-0',
            summary.wasBossWave
              ? 'bg-gradient-to-r from-[#e3cc2e] via-[#c9df42]/75 to-transparent'
              : 'bg-gradient-to-r from-[#c9df42] via-[#c9df42]/45 to-transparent',
          ].join(' ')}
        />

        {/* Clean Header */}
        <div className="px-4 py-3 border-b border-white/12 relative overflow-hidden shrink-0">
          <div className="pointer-events-none absolute inset-0 cod-olive-wash opacity-90" />
          <div className="relative flex items-center justify-between gap-2">
            <h2 className="font-display-tac text-[26px] font-extrabold tracking-wider text-white leading-none uppercase truncate">
              {translate(language, 'hud_wave')} {waveCode} {translate(language, 'wave_clear')}
            </h2>
            <div className="flex items-center gap-1.5 shrink-0">
              {summary.flawlessWave && (
                <span className="font-mono-tac text-[11px] font-bold px-2 py-0.5 rounded-[2px] bg-[#c9df42]/18 border border-[#c9df42]/50 text-[#c9df42] tracking-wider uppercase leading-none whitespace-nowrap">
                  {translate(language, 'wave_flawless')}
                </span>
              )}
              {summary.wasBossWave && (
                <span className="cod-tag-yellow font-display-tac text-[12px] font-extrabold tracking-[0.12em] px-2 py-0.5 rounded-[2px] leading-none uppercase whitespace-nowrap shadow-[0_0_12px_rgba(227,204,46,0.35)]">
                  {translate(language, 'wave_boss_down')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto tac-scroll p-3 flex flex-col gap-2.5">
          {/* Compact Icon + Number Reward Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="cod-tile rounded-[2px] px-2.5 py-1.5 flex items-center gap-1.5 flex-1 min-w-[74px] justify-center">
              <Skull className="w-3.5 h-3.5 text-white/75 shrink-0" />
              <span className="font-display-tac text-[15px] font-extrabold text-white leading-none">
                {summary.killsInWave}
              </span>
            </div>

            <div className="cod-tile rounded-[2px] px-2.5 py-1.5 flex items-center gap-1.5 flex-1 min-w-[78px] justify-center">
              <Coins className="w-3.5 h-3.5 text-[#e3cc2e] shrink-0" />
              <span className="font-display-tac text-[15px] font-extrabold text-[#e3cc2e] leading-none">
                +{summary.creditsReward}
              </span>
            </div>

            <div className="cod-tile rounded-[2px] px-2.5 py-1.5 flex items-center gap-1.5 flex-1 min-w-[74px] justify-center">
              <Cpu className="w-3.5 h-3.5 text-[#c9df42] shrink-0" />
              <span className="font-display-tac text-[15px] font-extrabold text-[#c9df42] leading-none">
                +{summary.partsReward}
              </span>
            </div>

            {(summary.gemsReward ?? 0) > 0 && (
              <div className="cod-tile rounded-[2px] px-2.5 py-1.5 flex items-center gap-1.5 border-[#4ee3a1]/45 bg-[#123828]/45 flex-1 min-w-[74px] justify-center">
                <Gem className="w-3.5 h-3.5 text-[#4ee3a1] shrink-0" />
                <span className="font-display-tac text-[15px] font-extrabold text-[#6ff5ba] leading-none">
                  +{summary.gemsReward}
                </span>
              </div>
            )}

            <div className="cod-tile rounded-[2px] px-2.5 py-1.5 flex items-center gap-1 flex-1 min-w-[80px] justify-center">
              <span className="font-mono-tac text-[12px] font-bold text-[#a7ddf0] leading-none">
                +{summary.operatorXpReward} XP
              </span>
            </div>

            {summary.hpRestored > 0 && (
              <div className="cod-tile rounded-[2px] px-2.5 py-1.5 flex items-center gap-1.5 border-[#88be5c]/35 bg-[#88be5c]/10 justify-center">
                <Heart className="w-3.5 h-3.5 text-[#88be5c] shrink-0" />
                <span className="font-display-tac text-[15px] font-extrabold text-[#9cd470] leading-none">
                  +{summary.hpRestored}
                </span>
              </div>
            )}
          </div>

          {/* TACTICAL SUPPLY ROULETTE */}
          {hasRoulette && (
            <section className="cod-glass rounded-[2px] p-2.5 border-[#c9df42]/28 relative overflow-hidden">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#c9df42]" />
                  <span className="font-display-tac text-[14px] font-extrabold tracking-[0.12em] text-white uppercase leading-none truncate">
                    {translate(language, 'wave_wheel')}
                  </span>
                </div>
                <span
                  className={[
                    'font-mono-tac text-[11px] font-bold px-2 py-0.5 rounded-[2px] tracking-wider uppercase leading-none shrink-0 whitespace-nowrap',
                    wonOption
                      ? 'bg-[#c9df42]/20 border border-[#c9df42]/50 text-[#c9df42]'
                      : isSpinning
                        ? 'bg-[#e3cc2e]/20 border border-[#e3cc2e]/50 text-[#e3cc2e] animate-pulse'
                        : 'bg-[#e3cc2e] text-[#0c100a]',
                  ].join(' ')}
                >
                  {wonOption
                    ? translate(language, 'wave_claimed')
                    : isSpinning
                      ? translate(language, 'wave_spinning')
                      : translate(language, 'wave_free_spin')}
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
                        'relative rounded-[2px] border px-2 py-2 flex flex-col justify-between min-h-[66px] transition-all duration-100',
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
                          className={`font-mono-tac text-[10px] font-extrabold px-1 py-[1px] rounded-[1px] tracking-wider leading-none uppercase ${rStyle.tagColor}`}
                        >
                          {rStyle.tag}
                        </span>
                      </div>

                      <div className="mt-1.5 min-w-0">
                        <div
                          className={`font-display-tac text-[13px] font-bold leading-tight uppercase truncate ${rStyle.labelColor}`}
                        >
                          {opt.label}
                        </div>
                        <div className="font-mono-tac text-[11px] text-white/60 truncate leading-tight">
                          {opt.sublabel}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Spin CTA or Won Banner */}
              <div className="mt-2">
                {wonOption ? (
                  <div className="vz-drop-slam px-3 py-2 rounded-[2px] bg-[#c9df42]/16 border border-[#c9df42]/65 flex items-center justify-between gap-2">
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
                      <span className="font-display-tac text-[15px] font-extrabold text-white tracking-wide uppercase truncate leading-none">
                        {wonOption.label}
                      </span>
                    </div>
                    <span className="cod-tag-equipped font-mono-tac text-[11px] font-extrabold px-2 py-0.5 rounded-[2px] shrink-0 leading-none">
                      {translate(language, 'wave_claimed')}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={handleSpinRoulette}
                    className={[
                      'vz-press w-full h-10 px-3 rounded-[2px] font-display-tac text-[15px] font-extrabold tracking-[0.14em] uppercase flex items-center justify-center gap-2 transition-all',
                      isSpinning
                        ? 'bg-[#c9df42]/30 border border-[#c9df42]/50 text-[#e4f57a] cursor-wait'
                        : 'vz-btn-sheen bg-[#c9df42] hover:bg-[#d8ee52] active:bg-[#b8ce35] text-[#0c100a] shadow-[0_0_20px_rgba(201,223,66,0.34)] cursor-pointer',
                    ].join(' ')}
                  >
                    <Sparkles className={`w-4 h-4 shrink-0 ${isSpinning ? 'animate-spin' : ''}`} />
                    <span>
                      {isSpinning
                        ? `${translate(language, 'wave_spinning')}...`
                        : translate(language, 'wave_spin_btn')}
                    </span>
                  </button>
                )}
              </div>
            </section>
          )}

          {/* RISK BARGAIN CARD */}
          {summary.riskBargain && (
            <section className="rounded-[2px] p-2.5 border border-[#d94c3d]/55 border-l-[3px] border-l-[#e3cc2e] bg-gradient-to-r from-[#341411]/85 via-[#26180f]/82 to-[#141716]/90">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Flame className="w-4 h-4 text-[#f0816f] shrink-0" />
                  <span className="font-display-tac text-[14px] font-extrabold tracking-[0.12em] text-[#ffaa94] uppercase leading-none truncate">
                    {translate(language, 'wave_bargain')}
                  </span>
                </div>
                {bargainStatus === 'accepted' && (
                  <span className="font-mono-tac text-[11px] font-bold text-[#f4df5d] uppercase leading-none">
                    ACCEPTED
                  </span>
                )}
                {bargainStatus === 'declined' && (
                  <span className="font-mono-tac text-[11px] font-bold text-white/50 uppercase leading-none">
                    SKIPPED
                  </span>
                )}
              </div>

              {bargainStatus === 'pending' && (() => {
                const bAccent = getPerkAccent(summary.riskBargain.rewardPerkId);
                return (
                  <>
                    <div className="mt-2 px-2.5 py-2 rounded-[2px] bg-black/45 border border-white/10 flex items-center justify-between gap-2">
                      <span className="font-mono-tac text-[12px] font-bold text-[#f28a7b] uppercase shrink-0">
                        {summary.riskBargain.costLabel}
                      </span>
                      <span className="font-mono-tac text-[13px] text-white/45 shrink-0">→</span>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div
                          className="w-7 h-7 rounded-[2px] flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: bAccent.bg,
                            border: `1px solid ${bAccent.border}`,
                            color: bAccent.color,
                          }}
                        >
                          <PerkIcon perkId={summary.riskBargain.rewardPerkId} className="w-4 h-4" />
                        </div>
                        <span
                          className="font-display-tac text-[14px] font-bold uppercase truncate leading-none"
                          style={{ color: bAccent.color }}
                        >
                          {summary.riskBargain.rewardLabel}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 mt-2">
                      <button
                        type="button"
                        onClick={handleAcceptRiskBargain}
                        className="vz-press h-9 px-2 rounded-[2px] bg-gradient-to-r from-[#c84632] to-[#d48b28] hover:from-[#da523c] hover:to-[#e39b32] text-white font-display-tac text-[13px] font-extrabold tracking-[0.12em] uppercase cursor-pointer shadow-[0_0_12px_rgba(217,76,61,0.28)] truncate"
                      >
                        {translate(language, 'wave_accept')}
                      </button>
                      <button
                        type="button"
                        onClick={handleDeclineRiskBargain}
                        className="vz-press h-9 px-2 rounded-[2px] cod-glass hover:bg-white/10 text-white/80 font-display-tac text-[13px] font-bold tracking-[0.12em] uppercase cursor-pointer truncate"
                      >
                        {translate(language, 'wave_decline')}
                      </button>
                    </div>
                  </>
                );
              })()}

              {bargainStatus === 'accepted' && (
                <div className="vz-drop-slam mt-2 px-2.5 py-1.5 rounded-[2px] bg-[#e3cc2e]/14 border border-[#e3cc2e]/45 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      style={{ color: getPerkAccent(summary.riskBargain.rewardPerkId).color }}
                      className="flex items-center shrink-0"
                    >
                      <PerkIcon perkId={summary.riskBargain.rewardPerkId} className="w-4 h-4" />
                    </span>
                    <span className="font-display-tac text-[13px] font-bold text-[#f4df5d] uppercase truncate">
                      {summary.riskBargain.rewardLabel}
                    </span>
                  </div>
                  <span className="font-mono-tac text-[11px] font-bold text-[#f29589] shrink-0">
                    {summary.riskBargain.costLabel}
                  </span>
                </div>
              )}
            </section>
          )}

          {/* LOOT DROPS */}
          {hasLoot && (
            <div
              className={[
                'cod-glass rounded-[2px] p-2.5',
                summary.wasBossWave ? 'border-[#e3cc2e]/55 bg-[#2a2511]/45' : '',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Package className="w-4 h-4 text-[#e3cc2e] shrink-0" />
                  <span
                    className={[
                      'font-display-tac text-[14px] font-extrabold tracking-[0.12em] uppercase truncate leading-none',
                      summary.wasBossWave ? 'text-[#f2dc4e]' : 'text-white',
                    ].join(' ')}
                  >
                    {summary.wasBossWave ? 'BOSS LOOT' : 'GEAR DROPS'}
                  </span>
                </div>
                <span className="font-mono-tac text-[11px] font-bold text-white/60 shrink-0 leading-none">
                  ×{summary.lootDrops.length}
                </span>
              </div>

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
                      className="font-mono-tac text-[11px] font-semibold truncate max-w-full leading-none"
                      style={{ color: TIER_STYLES[drop.tier].textColor }}
                    >
                      {GEAR_META[drop.kind].code}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Boss Wave Warning */}
          {summary.nextWaveIsBoss && (
            <div className="px-3 py-2 bg-gradient-to-r from-[#3c1412]/85 to-[#2b1a10]/80 border border-[#d94c3d]/55 border-l-[3px] border-l-[#e3cc2e] rounded-[2px] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#f0816f] shrink-0 animate-pulse" />
              <span className="font-display-tac text-[14px] font-extrabold tracking-wider text-[#ff9b8e] leading-none uppercase truncate">
                {translate(language, 'wave_boss_inbound')} · {translate(language, 'hud_wave')} {nextWaveCode}
              </span>
            </div>
          )}
        </div>

        {/* Fixed Bottom Action Area */}
        <div className="p-3 pt-2.5 border-t border-white/10 bg-[#0b0e0d]/92 shrink-0 flex flex-col gap-2">
          {anyLootStashed && (
            <div className="px-3 py-1.5 rounded-[2px] bg-[#c9df42]/10 border border-[#c9df42]/35 flex items-center justify-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-[#c9df42] shrink-0" />
              <span className="font-mono-tac text-[11px] font-bold tracking-[0.12em] text-[#d5ea60] uppercase leading-none">
                LOOT STORED IN BASE STASH
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={!canLeaveModal}
            onClick={onNextWave}
            className="vz-btn-sheen vz-press w-full h-11 px-3 flex items-center justify-center gap-2 bg-[#c9df42] hover:bg-[#d7ed52] active:bg-[#b8ce35] disabled:opacity-45 disabled:cursor-not-allowed text-[#0c100a] font-display-tac text-[16px] font-extrabold tracking-[0.14em] uppercase rounded-[2px] shadow-[0_0_22px_rgba(201,223,66,0.24)] cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>{translate(language, 'wave_deploy_next')} {nextWaveCode}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export interface RunOverModalProps {
  summary: RunOverSummary;
  language?: LanguageCode;
  onReturnBase: () => void;
  onRedeploy: () => void;
}

export const RunOverModal: React.FC<RunOverModalProps> = ({
  summary,
  language,
  onReturnBase,
  onRedeploy,
}) => {
  const waveCode = String(summary.waveReached).padStart(2, '0');

  return (
    <div
      className="vz-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#070a09]/84 backdrop-blur-md p-3 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Mission Ended"
    >
      <div className="vz-modal-pop w-full max-w-[400px] cod-glass-dark rounded-[2px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.82)] relative">
        {/* Top crimson hairline */}
        <div className="h-[2px] w-full bg-gradient-to-r from-[#d94c3d] via-[#d94c3d]/55 to-transparent" />

        {/* Clean Header */}
        <div className="px-4 py-3.5 border-b border-white/12 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 85% 65% at 15% 15%, rgba(217, 76, 61, 0.28) 0%, rgba(120, 34, 28, 0.1) 48%, rgba(10, 12, 11, 0) 80%)',
            }}
          />
          <div className="relative flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Skull className="w-5 h-5 text-[#eb6a5b] shrink-0" />
              <h2 className="font-display-tac text-[26px] font-extrabold tracking-wider text-white leading-none uppercase">
                {translate(language, 'run_ended')}
              </h2>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {summary.isNewRecord && (
                <span className="cod-tag-yellow font-mono-tac text-[11px] font-bold px-2 py-0.5 rounded-[2px] leading-none uppercase">
                  ★ RECORD
                </span>
              )}
              {summary.operatorXpEarned > 0 && (
                <span className="font-mono-tac text-[11px] font-bold px-2 py-0.5 rounded-[2px] bg-[#4a7a8c]/25 border border-[#4a7a8c]/50 text-[#a7ddf0] leading-none uppercase">
                  +{summary.operatorXpEarned} XP
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Crisp 4-Stat Icon Grid + Action Row */}
        <div className="p-3.5 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="cod-tile rounded-[2px] px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-white/70">
                <Crosshair className="w-4 h-4 text-[#eb6a5b] shrink-0" />
                <span className="font-mono-tac text-[11px] font-semibold tracking-wider uppercase truncate">
                  {translate(language, 'hud_wave')}
                </span>
              </div>
              <span className="font-display-tac text-[22px] font-extrabold text-white leading-none">
                {waveCode}
              </span>
            </div>

            <div className="cod-tile rounded-[2px] px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-white/70">
                <Skull className="w-4 h-4 text-white/75 shrink-0" />
                <span className="font-mono-tac text-[11px] font-semibold tracking-wider uppercase truncate">
                  {translate(language, 'play_kills')}
                </span>
              </div>
              <span className="font-display-tac text-[22px] font-extrabold text-white leading-none">
                {summary.totalKills}
              </span>
            </div>

            <div className="cod-tile rounded-[2px] px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-white/70">
                <Coins className="w-4 h-4 text-[#e3cc2e] shrink-0" />
                <span className="font-mono-tac text-[11px] font-semibold tracking-wider uppercase">
                  CREDITS
                </span>
              </div>
              <span className="font-display-tac text-[22px] font-extrabold text-[#e3cc2e] leading-none">
                +{summary.creditsEarned}
              </span>
            </div>

            <div className="cod-tile rounded-[2px] px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-white/70">
                <Cpu className="w-4 h-4 text-[#c9df42] shrink-0" />
                <span className="font-mono-tac text-[11px] font-semibold tracking-wider uppercase">
                  PARTS
                </span>
              </div>
              <span className="font-display-tac text-[22px] font-extrabold text-[#c9df42] leading-none">
                +{summary.partsEarned}
              </span>
            </div>
          </div>

          {(summary.gemsEarned ?? 0) > 0 && (
            <div className="cod-tile rounded-[2px] px-3 py-2 border-[#4ee3a1]/45 bg-[#123828]/45 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#7ef2bf]">
                <Gem className="w-4 h-4 text-[#4ee3a1] shrink-0" />
                <span className="font-mono-tac text-[11px] font-semibold tracking-wider uppercase">
                  GEMS EARNED
                </span>
              </div>
              <span className="font-display-tac text-[20px] font-extrabold text-[#6ff5ba] leading-none">
                +{summary.gemsEarned}
              </span>
            </div>
          )}

          {/* Action Row */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onReturnBase}
              className="vz-press h-11 px-3 cod-glass hover:bg-white/10 active:bg-white/15 text-white/95 font-display-tac text-[14.5px] font-bold tracking-widest uppercase rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Home className="w-4 h-4 text-white/80 shrink-0" />
              <span className="truncate">{translate(language, 'run_return_base')}</span>
            </button>

            <button
              type="button"
              onClick={onRedeploy}
              className="vz-btn-sheen vz-press h-11 px-3 bg-[#c9df42] hover:bg-[#d7ed52] active:bg-[#b8ce35] text-[#0c100a] font-display-tac text-[14.5px] font-extrabold tracking-widest uppercase rounded-[2px] shadow-[0_0_22px_rgba(201,223,66,0.22)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span className="truncate">{translate(language, 'run_redeploy')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
