import React, { useMemo, useState } from 'react';
import { BookOpen, Lock, ShieldAlert, Skull, X } from 'lucide-react';
import { ALIEN_CODEX } from '../data/gameData';
import { soundEngine } from '../engine/sound';
import { translate } from '../i18n/translations';
import type { LanguageCode } from '../types/game';

export interface AlienCodexModalProps {
  highestWave: number;
  language?: LanguageCode;
  onClose: () => void;
}

type CodexFilter = 'ALL' | 'HOSTILE' | 'APEX BOSS';

function renderSpecimenSilhouette(id: string, accent: string, locked: boolean) {
  const stroke = locked ? '#6b7280' : accent;
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full p-2.5" fill="none">
      {/* Tactical scan grid */}
      <path d="M8 16H56M8 32H56M8 48H56M16 8V56M32 8V56M48 8V56" stroke={stroke} strokeOpacity="0.14" strokeWidth="0.7" />
      <circle cx="32" cy="32" r="22" stroke={stroke} strokeOpacity="0.22" strokeWidth="0.9" strokeDasharray="3 3" />

      {id === 'swarmer' && (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="32" cy="33" rx="8" ry="11" fill={stroke} fillOpacity="0.18" />
          <path d="M24 27L13 18L10 26M40 27L51 18L54 26M24 34L12 36L10 44M40 34L52 36L54 44M27 42L21 53M37 42L43 53" />
          <circle cx="29" cy="27" r="1.6" fill={stroke} />
          <circle cx="35" cy="27" r="1.6" fill={stroke} />
        </g>
      )}
      {id === 'spitter' && (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round">
          <ellipse cx="32" cy="37" rx="12" ry="12" fill={stroke} fillOpacity="0.2" />
          <circle cx="28" cy="35" r="3" fill={stroke} fillOpacity="0.45" />
          <circle cx="36" cy="39" r="2.5" fill={stroke} fillOpacity="0.45" />
          <path d="M27 25L32 16L37 25" fill={stroke} fillOpacity="0.25" />
          <circle cx="32" cy="11" r="2.2" fill={stroke} />
          <path d="M20 40L12 48M44 40L52 48" />
        </g>
      )}
      {id === 'charger' && (
        <g stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 32C18 22 25 18 32 18C39 18 46 22 46 32L42 48H22L18 32Z" fill={stroke} fillOpacity="0.2" />
          <path d="M23 21L16 11L27 17M41 21L48 11L37 17" fill={stroke} fillOpacity="0.3" />
          <circle cx="27" cy="29" r="1.8" fill={stroke} />
          <circle cx="37" cy="29" r="1.8" fill={stroke} />
        </g>
      )}
      {id === 'stalker' && (
        <g stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 38L28 24L36 24L44 38L32 45L20 38Z" fill={stroke} fillOpacity="0.18" />
          <path d="M22 38L12 46L17 52M42 38L52 46L47 52M27 24L22 14M37 24L42 14" />
          <path d="M28 29L31 31M36 29L33 31" />
        </g>
      )}
      {id === 'flanker' && (
        <g stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 14L40 30L32 50L24 30L32 14Z" fill={stroke} fillOpacity="0.18" />
          <path d="M26 26L11 21L16 32M38 26L53 21L48 32M27 38L16 49M37 38L48 49" />
        </g>
      )}
      {id === 'bomber' && (
        <g stroke={stroke} strokeWidth="2.1" strokeLinecap="round">
          <circle cx="32" cy="32" r="13" fill={stroke} fillOpacity="0.24" />
          <circle cx="32" cy="32" r="6" fill={stroke} fillOpacity="0.6" />
          <path d="M32 12V19M32 45V52M12 32H19M45 32H52M18 18L23 23M41 41L46 46M46 18L41 23M23 41L18 46" />
        </g>
      )}
      {id === 'shielder' && (
        <g stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 17H48V33C48 43 40 49 32 52C24 49 16 43 16 33V17Z" fill={stroke} fillOpacity="0.22" />
          <path d="M32 19V49M21 28H43" strokeOpacity="0.7" />
        </g>
      )}
      {id === 'wraith' && (
        <g stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 12L43 27L32 52L21 27L32 12Z" fill={stroke} fillOpacity="0.2" />
          <path d="M14 23C18 17 24 16 26 24M50 23C46 17 40 16 38 24" />
          <circle cx="32" cy="28" r="3" fill={stroke} />
        </g>
      )}
      {id.startsWith('boss_') && (
        <g stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 24L22 12L32 20L42 12L49 24L45 46L32 53L19 46L15 24Z" fill={stroke} fillOpacity="0.24" />
          <circle cx="26" cy="31" r="2.2" fill={stroke} />
          <circle cx="38" cy="31" r="2.2" fill={stroke} />
          <path d="M25 40H39" />
        </g>
      )}
    </svg>
  );
}

export const AlienCodexModal: React.FC<AlienCodexModalProps> = ({
  highestWave,
  language,
  onClose,
}) => {
  const [filter, setFilter] = useState<CodexFilter>('ALL');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const entries = useMemo(() => {
    if (filter === 'ALL') return ALIEN_CODEX;
    return ALIEN_CODEX.filter((e) => e.classification === filter);
  }, [filter]);

  const encounteredCount = useMemo(
    () => ALIEN_CODEX.filter((e) => highestWave >= e.unlockWave || e.unlockWave <= 1).length,
    [highestWave]
  );

  return (
    <div
      className="vz-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#070a09]/85 backdrop-blur-md p-2.5"
      role="dialog"
      aria-modal="true"
      aria-label="Alien Recon Index"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.playUiClick();
          onClose();
        }
      }}
    >
      <div className="vz-modal-pop w-full max-w-[430px] max-h-[calc(100dvh-20px)] flex flex-col cod-glass-dark rounded-[3px] border border-white/15 overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.9)]">
        {/* Top chartreuse hairline */}
        <div className="h-[2px] w-full bg-gradient-to-r from-[#c9df42] via-[#c9df42]/45 to-transparent shrink-0" />

        {/* Header */}
        <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 bg-[#0d1113]/95 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-[#c9df42] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display-tac text-[18px] font-extrabold tracking-[0.14em] text-white uppercase leading-none truncate">
                {translate(language, 'codex_title')}
              </h2>
              <span className="font-mono-tac text-[9px] font-bold text-white/55 uppercase tracking-wider">
                RECON DOSSIERS · {encounteredCount}/{ALIEN_CODEX.length} LOGGED
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              onClose();
            }}
            aria-label="Close Alien Index"
            className="vz-press w-7 h-7 rounded-[2px] bg-white/8 hover:bg-white/15 border border-white/12 flex items-center justify-center text-white/80 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Pills */}
        <div className="px-3 py-2 border-b border-white/10 bg-black/35 flex items-center gap-1.5 shrink-0">
          {(
            [
              { id: 'ALL', label: `${translate(language, 'codex_all')} (${ALIEN_CODEX.length})` },
              { id: 'HOSTILE', label: `${translate(language, 'codex_hostiles')} (8)` },
              { id: 'APEX BOSS', label: `${translate(language, 'codex_bosses')} (3)` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setFilter(tab.id);
                }}
                className={[
                  'vz-press flex-1 min-w-0 truncate py-1.5 px-2 rounded-[2px] font-mono-tac text-[10px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors border',
                  active
                    ? 'bg-[#c9df42] border-[#e2f568] text-[#0c0f0a]'
                    : 'bg-black/45 border-white/10 text-white/60 hover:text-white/90',
                ].join(' ')}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Dossier List */}
        <div className="flex-1 min-h-0 overflow-y-auto tac-scroll p-3 grid grid-cols-1 gap-2.5">
          {entries.map((entry) => {
            const unlocked = highestWave >= entry.unlockWave || entry.unlockWave <= 1;
            const isBoss = entry.classification === 'APEX BOSS';
            const imgFailed = Boolean(failedImages[entry.id]);

            return (
              <div
                key={entry.id}
                className="cod-glass rounded-[3px] p-2.5 flex items-start gap-2.5 border transition-colors"
                style={{
                  borderColor: unlocked
                    ? isBoss
                      ? 'rgba(217, 76, 61, 0.5)'
                      : 'rgba(255, 255, 255, 0.14)'
                    : 'rgba(255, 255, 255, 0.08)',
                }}
              >
                {/* Specimen Portrait (generated art or crisp Vanguard IR tactical SVG) */}
                <div
                  className="relative w-[78px] h-[78px] rounded-[2px] overflow-hidden shrink-0 border bg-[#090c0e]"
                  style={{
                    borderColor: unlocked ? `${entry.accentColor}66` : 'rgba(255,255,255,0.12)',
                  }}
                >
                  {!imgFailed ? (
                    <img
                      src={entry.imagePath}
                      alt={entry.name}
                      className={[
                        'w-full h-full object-cover',
                        unlocked ? '' : 'grayscale brightness-[0.35] blur-[1px]',
                      ].join(' ')}
                      onError={() => setFailedImages((prev) => ({ ...prev, [entry.id]: true }))}
                    />
                  ) : (
                    renderSpecimenSilhouette(entry.id, entry.accentColor, !unlocked)
                  )}

                  {!unlocked && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45">
                      <Lock className="w-4 h-4 text-white/75" />
                      <span className="font-mono-tac text-[8px] font-bold text-white/75 mt-0.5">
                        W{entry.unlockWave}
                      </span>
                    </div>
                  )}
                  <span
                    className="absolute top-1 left-1 px-1 py-[1px] rounded-[1px] font-mono-tac text-[7.5px] font-extrabold leading-none"
                    style={{
                      backgroundColor: 'rgba(8,11,13,0.85)',
                      color: entry.accentColor,
                      border: `1px solid ${entry.accentColor}55`,
                    }}
                  >
                    {entry.code}
                  </span>
                </div>

                {/* Dossier Info */}
                <div className="min-w-0 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1 min-w-0">
                      {isBoss ? (
                        <ShieldAlert className="w-3.5 h-3.5 text-[#ff7364] shrink-0" />
                      ) : (
                        <Skull className="w-3 h-3 text-white/55 shrink-0" />
                      )}
                      <h3 className="font-display-tac text-[15px] font-extrabold text-white uppercase leading-none truncate">
                        {entry.name}
                      </h3>
                    </div>
                    <span
                      className="font-mono-tac text-[8px] font-extrabold px-1.5 py-[2px] rounded-[2px] shrink-0 uppercase"
                      style={{
                        backgroundColor: `${entry.accentColor}20`,
                        color: entry.accentColor,
                        border: `1px solid ${entry.accentColor}44`,
                      }}
                    >
                      {entry.threat}
                    </span>
                  </div>

                  <p className="mt-1 font-sans-tac text-[10.5px] text-white/78 leading-snug">
                    {entry.trait}
                  </p>

                  <div className="mt-1.5 px-2 py-1 rounded-[2px] bg-[#c9df42]/10 border border-[#c9df42]/28">
                    <span className="font-mono-tac text-[9px] font-bold text-[#d5ea60] leading-snug block">
                      {translate(language, 'codex_tip')}: {entry.tacticalTip}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
