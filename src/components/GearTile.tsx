import React from 'react';
import { GEAR_META, TIER_STYLES } from '../data/gameData';
import type { GearItem, GearKind } from '../types/game';

export interface GearTileProps {
  item: GearItem;
  compact?: boolean;
  selected?: boolean;
  mergeHighlight?: boolean;
  dragging?: boolean;
  className?: string;
}

function GearSilhouette({ kind, color, compact }: { kind: GearKind; color: string; compact?: boolean }) {
  const sizeClass = compact ? 'w-9 h-7' : 'w-12 h-9';

  switch (kind) {
    case 'rifle':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} fill="none" aria-hidden="true">
          {/* Stock */}
          <path
            d="M4 17H14V25L7 27L4 24V17Z"
            stroke={color}
            strokeWidth="1.7"
            fill={color}
            fillOpacity="0.14"
          />
          {/* Receiver & Handguard */}
          <path
            d="M14 15H44L47 17V22H34L32 24H14V15Z"
            stroke={color}
            strokeWidth="1.7"
            fill={color}
            fillOpacity="0.18"
          />
          {/* Optic Rail & Holo Sight */}
          <path d="M18 15V11H30V15" stroke={color} strokeWidth="1.5" />
          <line x1="21" y1="13" x2="27" y2="13" stroke={color} strokeWidth="1.2" />
          {/* Barrel & Muzzle Brake */}
          <line x1="47" y1="19" x2="59" y2="19" stroke={color} strokeWidth="2.1" />
          <rect x="57" y="17.2" width="3.5" height="3.6" fill={color} />
          {/* Curved Magazine */}
          <path
            d="M28 24L31 34L36 33L33.5 24"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.16"
          />
          {/* Pistol Grip */}
          <path d="M18 24L15.5 32.5L20 33L22.5 24" stroke={color} strokeWidth="1.6" />
          {/* Vent cuts */}
          <line x1="36" y1="18.5" x2="43" y2="18.5" stroke={color} strokeWidth="1.1" strokeDasharray="2 2" />
        </svg>
      );

    case 'shotgun':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} fill="none" aria-hidden="true">
          {/* Heavy Stock */}
          <path
            d="M3 20L15 17V24L6 29L3 26V20Z"
            stroke={color}
            strokeWidth="1.7"
            fill={color}
            fillOpacity="0.16"
          />
          {/* Receiver */}
          <rect
            x="15"
            y="16"
            width="17"
            height="7.5"
            stroke={color}
            strokeWidth="1.7"
            fill={color}
            fillOpacity="0.2"
          />
          {/* Upper Heavy Barrel */}
          <line x1="32" y1="17.5" x2="60" y2="17.5" stroke={color} strokeWidth="2.3" />
          {/* Underbarrel Magazine Tube */}
          <line x1="32" y1="21.8" x2="54" y2="21.8" stroke={color} strokeWidth="1.8" />
          {/* Ribbed Pump Forend */}
          <rect
            x="36"
            y="19.6"
            width="13"
            height="4.4"
            stroke={color}
            strokeWidth="1.5"
            fill={color}
            fillOpacity="0.28"
          />
          <line x1="39.5" y1="20" x2="39.5" y2="23.5" stroke={color} strokeWidth="1" />
          <line x1="42.5" y1="20" x2="42.5" y2="23.5" stroke={color} strokeWidth="1" />
          <line x1="45.5" y1="20" x2="45.5" y2="23.5" stroke={color} strokeWidth="1" />
          {/* Trigger guard & grip */}
          <path d="M18 23.5L16 30.5L20 31L22 23.5" stroke={color} strokeWidth="1.6" />
          {/* Breacher muzzle */}
          <path d="M58 15.5V19.5" stroke={color} strokeWidth="1.6" />
        </svg>
      );

    case 'railgun':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} fill="none" aria-hidden="true">
          {/* Heavy Rear Chassis */}
          <path
            d="M4 16H17V26H8L4 23V16Z"
            stroke={color}
            strokeWidth="1.7"
            fill={color}
            fillOpacity="0.16"
          />
          {/* Capacitor Core */}
          <rect
            x="17"
            y="14.5"
            width="16"
            height="11.5"
            stroke={color}
            strokeWidth="1.7"
            fill={color}
            fillOpacity="0.22"
          />
          {/* Core Coil Ribs */}
          <line x1="21" y1="16.5" x2="21" y2="24" stroke={color} strokeWidth="1.3" />
          <line x1="25" y1="16.5" x2="25" y2="24" stroke={color} strokeWidth="1.3" />
          <line x1="29" y1="16.5" x2="29" y2="24" stroke={color} strokeWidth="1.3" />
          {/* Twin Magnetic Accelerator Rails */}
          <path d="M33 16H60V18.5H33" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.14" />
          <path d="M33 21.5H60V24H33" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.14" />
          {/* Central Accelerator Gap Arc */}
          <line x1="35" y1="20" x2="58" y2="20" stroke={color} strokeWidth="1" strokeDasharray="3 2" />
          {/* Long-Range Optic */}
          <path d="M19 14.5V10.5H35V14.5" stroke={color} strokeWidth="1.4" />
          <line x1="16" y1="12" x2="38" y2="12" stroke={color} strokeWidth="1.4" />
          {/* Grip */}
          <path d="M19 26L17 33.5H21.5L23.5 26" stroke={color} strokeWidth="1.5" />
        </svg>
      );

    case 'exo_plate':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} fill="none" aria-hidden="true">
          {/* Plate Carrier Outer Shell */}
          <path
            d="M21 5H27L29 10H35L37 5H43L46 13L44 35H20L18 13L21 5Z"
            stroke={color}
            strokeWidth="1.7"
            fill={color}
            fillOpacity="0.16"
          />
          {/* Upper Ceramite Chest Plate */}
          <path
            d="M23 13H41L40 22H24L23 13Z"
            stroke={color}
            strokeWidth="1.4"
            fill={color}
            fillOpacity="0.2"
          />
          {/* MOLLE Webbing Strips */}
          <line x1="23" y1="25.5" x2="41" y2="25.5" stroke={color} strokeWidth="1.4" />
          <line x1="23" y1="29" x2="41" y2="29" stroke={color} strokeWidth="1.4" />
          <line x1="23" y1="32.2" x2="41" y2="32.2" stroke={color} strokeWidth="1.3" />
          {/* Center Rib & Shoulder Buckles */}
          <line x1="32" y1="13" x2="32" y2="22" stroke={color} strokeWidth="1.2" />
          <rect x="22" y="7" width="3" height="3" fill={color} />
          <rect x="39" y="7" width="3" height="3" fill={color} />
          {/* Side Cummerbund Straps */}
          <line x1="14" y1="24" x2="19.5" y2="24" stroke={color} strokeWidth="2" />
          <line x1="44.5" y1="24" x2="50" y2="24" stroke={color} strokeWidth="2" />
        </svg>
      );

    case 'drone':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} fill="none" aria-hidden="true">
          {/* X-Frame Struts */}
          <line x1="15" y1="11" x2="49" y2="29" stroke={color} strokeWidth="1.8" />
          <line x1="49" y1="11" x2="15" y2="29" stroke={color} strokeWidth="1.8" />
          {/* Rotor Rings */}
          <ellipse cx="14" cy="10.5" rx="7.5" ry="3" stroke={color} strokeWidth="1.4" fill={color} fillOpacity="0.1" />
          <ellipse cx="50" cy="10.5" rx="7.5" ry="3" stroke={color} strokeWidth="1.4" fill={color} fillOpacity="0.1" />
          <ellipse cx="14" cy="29.5" rx="7.5" ry="3" stroke={color} strokeWidth="1.4" fill={color} fillOpacity="0.1" />
          <ellipse cx="50" cy="29.5" rx="7.5" ry="3" stroke={color} strokeWidth="1.4" fill={color} fillOpacity="0.1" />
          {/* Central Tactical Pod */}
          <polygon
            points="32,12 40,20 32,28 24,20"
            stroke={color}
            strokeWidth="1.7"
            fill={color}
            fillOpacity="0.24"
          />
          {/* Gimbal Optic Sensor */}
          <circle cx="32" cy="20" r="2.7" stroke={color} strokeWidth="1.5" fill={color} fillOpacity="0.45" />
          {/* Antenna */}
          <line x1="32" y1="6" x2="32" y2="12" stroke={color} strokeWidth="1.3" />
        </svg>
      );

    case 'medkit':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} fill="none" aria-hidden="true">
          {/* Handle */}
          <path d="M25 10V7.5C25 6.7 25.7 6 26.5 6H37.5C38.3 6 39 6.7 39 7.5V10" stroke={color} strokeWidth="1.7" />
          {/* IFAK Case Body */}
          <rect
            x="15"
            y="10"
            width="34"
            height="24"
            rx="1.5"
            stroke={color}
            strokeWidth="1.7"
            fill={color}
            fillOpacity="0.16"
          />
          {/* Tactical Latch Straps */}
          <line x1="21" y1="10" x2="21" y2="34" stroke={color} strokeWidth="1.2" strokeOpacity="0.55" />
          <line x1="43" y1="10" x2="43" y2="34" stroke={color} strokeWidth="1.2" strokeOpacity="0.55" />
          {/* Trauma Cross */}
          <path
            d="M30 15.5H34V20H38.5V24H34V28.5H30V24H25.5V20H30V15.5Z"
            stroke={color}
            strokeWidth="1.5"
            fill={color}
            fillOpacity="0.32"
          />
        </svg>
      );
  }
}

export const GearTile: React.FC<GearTileProps> = ({
  item,
  compact = false,
  selected = false,
  mergeHighlight = false,
  dragging = false,
  className = '',
}) => {
  const meta = GEAR_META[item.kind];
  const style = TIER_STYLES[item.tier];

  const borderColor = mergeHighlight
    ? '#6ea86e'
    : selected
      ? '#cf9c3e'
      : style.borderColor;

  return (
    <div
      className={[
        'relative flex flex-col justify-between w-full h-full select-none rounded-[2px] border transition-colors overflow-hidden',
        compact ? 'p-1' : 'p-1.5',
        mergeHighlight ? 'ring-1 ring-[#cf9c3e]/80 animate-pulse' : '',
        selected && !mergeHighlight ? 'ring-1 ring-[#cf9c3e]' : '',
        dragging ? 'opacity-35 border-dashed' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        borderColor,
        backgroundColor: style.bgTint,
        backgroundImage:
          'linear-gradient(180deg, rgba(25,29,31,0.78) 0%, rgba(16,19,21,0.92) 100%)',
      }}
    >
      {/* Top Row: MK Badge + Tier Pips */}
      <div className="flex items-center justify-between gap-1 leading-none">
        <span
          className={[
            'font-mono-tac font-bold tracking-wider rounded-[1px] border',
            compact ? 'text-[8px] px-1 py-[1px]' : 'text-[9px] px-1 py-[1.5px]',
          ].join(' ')}
          style={{
            backgroundColor: style.badgeBg,
            color: style.textColor,
            borderColor: style.borderColor,
          }}
        >
          {style.mkLabel}
        </span>

        {/* Tier Pips (1..5) */}
        <div className="flex items-center gap-[2px]" aria-label={`Tier ${item.tier} of 5`}>
          {[1, 2, 3, 4, 5].map((pip) => (
            <span
              key={pip}
              className={compact ? 'w-[3px] h-[3px]' : 'w-[3.5px] h-[3.5px]'}
              style={{
                backgroundColor:
                  pip <= item.tier ? style.textColor : 'rgba(132, 140, 136, 0.25)',
              }}
            />
          ))}
        </div>
      </div>

      {/* Center Silhouette */}
      <div className="flex-1 flex items-center justify-center my-0.5">
        <GearSilhouette kind={item.kind} color={style.textColor} compact={compact} />
      </div>

      {/* Bottom Short Name */}
      <div className="flex items-center justify-center">
        <span
          className={[
            'font-mono-tac uppercase tracking-wider truncate font-semibold leading-none',
            compact ? 'text-[8px]' : 'text-[9.5px]',
          ].join(' ')}
          style={{ color: '#d6d3c9' }}
        >
          {meta.shortName}
        </span>
      </div>

      {/* Merge Ready Overlay Pill */}
      {mergeHighlight && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#273d27]/95 border-t border-[#6ea86e] py-[1px] text-center">
          <span className="font-mono-tac text-[8px] font-bold tracking-widest text-[#9ee09e]">
            MERGE ▲
          </span>
        </div>
      )}

      {/* Selected Corner Ticks */}
      {selected && !mergeHighlight && (
        <>
          <span className="pointer-events-none absolute top-0 left-0 w-1.5 h-1.5 border-t border-l border-[#cf9c3e]" />
          <span className="pointer-events-none absolute bottom-0 right-0 w-1.5 h-1.5 border-b border-r border-[#cf9c3e]" />
        </>
      )}
    </div>
  );
};
