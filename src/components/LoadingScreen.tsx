import React from 'react';

export interface LoadingScreenProps {
  percent: number;
  stage: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ percent, stage }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div
      className="relative w-full h-full flex flex-col items-center justify-between px-6 safe-pt safe-pb-lg bg-[#080b0a] text-[#eceee9] overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(ellipse 80% 60% at 50% 35%, rgba(56, 72, 46, 0.28) 0%, rgba(12, 16, 15, 0.92) 55%, #070908 100%)',
      }}
    >
      {/* Top minimal status dot */}
      <div className="w-full flex items-center justify-between pt-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#c9df42] animate-pulse shadow-[0_0_10px_rgba(201,223,66,0.9)]" />
          <span className="font-mono-tac text-[10px] tracking-[0.2em] text-white/55 uppercase">
            SEC-04 // BOOT
          </span>
        </div>
        <span className="font-mono-tac text-[10px] text-[#c9df42] font-bold">
          {clamped}%
        </span>
      </div>

      {/* Center Emblem & Title */}
      <div className="flex flex-col items-center text-center">
        <div className="w-16 h-16 mb-4 rounded-[2px] cod-glass border border-[#c9df42]/45 flex items-center justify-center shadow-[0_0_32px_rgba(201,223,66,0.18)]">
          <svg
            viewBox="0 0 40 40"
            className="w-9 h-9 text-[#c9df42]"
            fill="none"
            aria-hidden="true"
          >
            <polygon
              points="20,4 35,12 35,28 20,36 5,28 5,12"
              stroke="currentColor"
              strokeWidth="1.8"
              fill="rgba(201,223,66,0.08)"
            />
            <polyline
              points="13,15 20,27 27,15"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
            <line x1="20" y1="8" x2="20" y2="12" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </div>

        <h1 className="font-display-tac text-4xl font-extrabold tracking-[0.16em] text-white uppercase leading-none">
          VANGUARD ZERO
        </h1>
        <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#c9df42]/12 border border-[#c9df42]/35 rounded-[2px]">
          <span className="font-mono-tac text-[10px] font-bold tracking-[0.18em] text-[#c9df42] uppercase">
            {stage}
          </span>
        </div>
      </div>

      {/* Bottom Progress Bar */}
      <div className="w-full max-w-[300px] pb-4">
        <div className="h-1.5 w-full bg-white/10 rounded-[1px] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#87a83c] via-[#c9df42] to-[#eef88c] transition-all duration-200 ease-out shadow-[0_0_12px_rgba(201,223,66,0.6)]"
            style={{ width: `${clamped}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between font-mono-tac text-[9px] text-white/40 tracking-wider uppercase">
          <span>PRELOADING ASSETS</span>
          <span>60FPS MOBILE MODE</span>
        </div>
      </div>
    </div>
  );
};
