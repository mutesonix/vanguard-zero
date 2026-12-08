import React, { useState } from 'react';
import { GEAR_META, TIER_STYLES, getGearLevel } from '../data/gameData';
import type { GearItem, GearKind } from '../types/game';

const failedGearPngs = new Set<GearKind>();

export interface GearTileProps {
  item: GearItem;
  compact?: boolean;
  selected?: boolean;
  equipped?: boolean;
  mergeHighlight?: boolean;
  dragging?: boolean;
  className?: string;
}

function GearSilhouette({
  kind,
  color,
  compact,
}: {
  kind: GearKind;
  color: string;
  compact?: boolean;
}) {
  const sizeClass = compact ? 'w-9 h-6' : 'w-12 h-8';

  switch (kind) {
    case 'pistol':
      return (
        <svg
          viewBox="0 0 64 40"
          className={`${sizeClass} drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]`}
          fill="none"
          aria-hidden="true"
        >
          {/* Rear & Front Iron Sights */}
          <rect x="17" y="9.2" width="3" height="2" fill={color} />
          <rect x="46.5" y="9.2" width="2.2" height="2" fill={color} />
          {/* Top Slide */}
          <path
            d="M15 11H49L50.5 13V17.5H16.5L15 15V11Z"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.24"
          />
          {/* Exposed Barrel Tip */}
          <rect x="50.5" y="12.5" width="3.2" height="3.2" fill={color} />
          {/* Slide Serrations & Ejection Port */}
          <line x1="20" y1="12.5" x2="20" y2="16" stroke={color} strokeWidth="1" strokeOpacity="0.7" />
          <line x1="22.5" y1="12.5" x2="22.5" y2="16" stroke={color} strokeWidth="1" strokeOpacity="0.7" />
          <rect
            x="29"
            y="12.4"
            width="7.5"
            height="2.4"
            stroke={color}
            strokeWidth="1"
            fill={color}
            fillOpacity="0.16"
          />
          {/* Lower Frame & Tactical Rail */}
          <path
            d="M17 17.5H46.5L45 20.2H34.5"
            stroke={color}
            strokeWidth="1.45"
          />
          {/* Trigger Guard & Trigger */}
          <path
            d="M25.5 18.5V23.8C25.5 24.4 26 24.8 26.6 24.8H33.2L34.8 19.8"
            stroke={color}
            strokeWidth="1.45"
          />
          <path d="M29.8 18.5C29.6 20.6 28.8 22.1 27.9 23.1" stroke={color} strokeWidth="1.3" />
          {/* Angled Grip & Magazine Baseplate */}
          <path
            d="M16.5 17.5H25L22.2 31.8L13.5 31L16.5 17.5Z"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.2"
          />
          <line x1="12.8" y1="32.4" x2="22.8" y2="33.2" stroke={color} strokeWidth="1.8" />
        </svg>
      );

    case 'rifle':
      return (
        <svg
          viewBox="0 0 64 40"
          className={`${sizeClass} drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]`}
          fill="none"
          aria-hidden="true"
        >
          {/* Stock */}
          <path
            d="M4 17H14V25L7 27L4 24V17Z"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.18"
          />
          {/* Receiver & Handguard */}
          <path
            d="M14 15H44L47 17V22H34L32 24H14V15Z"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.24"
          />
          {/* Optic Rail & Holo Sight */}
          <path d="M18 15V11H30V15" stroke={color} strokeWidth="1.45" />
          <line x1="21" y1="13" x2="27" y2="13" stroke={color} strokeWidth="1.2" />
          {/* Barrel & Muzzle Brake */}
          <line x1="47" y1="19" x2="59" y2="19" stroke={color} strokeWidth="2.1" />
          <rect x="57" y="17.2" width="3.5" height="3.6" fill={color} />
          {/* Curved Magazine */}
          <path
            d="M28 24L31 34L36 33L33.5 24"
            stroke={color}
            strokeWidth="1.55"
            fill={color}
            fillOpacity="0.2"
          />
          {/* Pistol Grip */}
          <path d="M18 24L15.5 32.5L20 33L22.5 24" stroke={color} strokeWidth="1.55" />
          {/* Vent cuts */}
          <line
            x1="36"
            y1="18.5"
            x2="43"
            y2="18.5"
            stroke={color}
            strokeWidth="1.1"
            strokeDasharray="2 2"
          />
        </svg>
      );

    case 'shotgun':
      return (
        <svg
          viewBox="0 0 64 40"
          className={`${sizeClass} drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]`}
          fill="none"
          aria-hidden="true"
        >
          {/* Heavy Stock */}
          <path
            d="M3 20L15 17V24L6 29L3 26V20Z"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.2"
          />
          {/* Receiver */}
          <rect
            x="15"
            y="16"
            width="17"
            height="7.5"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.25"
          />
          {/* Upper Heavy Barrel */}
          <line x1="32" y1="17.5" x2="60" y2="17.5" stroke={color} strokeWidth="2.2" />
          {/* Underbarrel Magazine Tube */}
          <line x1="32" y1="21.8" x2="54" y2="21.8" stroke={color} strokeWidth="1.75" />
          {/* Ribbed Pump Forend */}
          <rect
            x="36"
            y="19.6"
            width="13"
            height="4.4"
            stroke={color}
            strokeWidth="1.45"
            fill={color}
            fillOpacity="0.32"
          />
          <line x1="39.5" y1="20" x2="39.5" y2="23.5" stroke={color} strokeWidth="1" />
          <line x1="42.5" y1="20" x2="42.5" y2="23.5" stroke={color} strokeWidth="1" />
          <line x1="45.5" y1="20" x2="45.5" y2="23.5" stroke={color} strokeWidth="1" />
          {/* Trigger guard & grip */}
          <path d="M18 23.5L16 30.5L20 31L22 23.5" stroke={color} strokeWidth="1.55" />
          {/* Breacher muzzle */}
          <path d="M58 15.5V19.5" stroke={color} strokeWidth="1.6" />
        </svg>
      );

    case 'railgun':
      return (
        <svg
          viewBox="0 0 64 40"
          className={`${sizeClass} drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]`}
          fill="none"
          aria-hidden="true"
        >
          {/* Heavy Rear Chassis */}
          <path
            d="M4 16H17V26H8L4 23V16Z"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.2"
          />
          {/* Capacitor Core */}
          <rect
            x="17"
            y="14.5"
            width="16"
            height="11.5"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.26"
          />
          {/* Core Coil Ribs */}
          <line x1="21" y1="16.5" x2="21" y2="24" stroke={color} strokeWidth="1.25" />
          <line x1="25" y1="16.5" x2="25" y2="24" stroke={color} strokeWidth="1.25" />
          <line x1="29" y1="16.5" x2="29" y2="24" stroke={color} strokeWidth="1.25" />
          {/* Twin Magnetic Accelerator Rails */}
          <path
            d="M33 16H60V18.5H33"
            stroke={color}
            strokeWidth="1.55"
            fill={color}
            fillOpacity="0.18"
          />
          <path
            d="M33 21.5H60V24H33"
            stroke={color}
            strokeWidth="1.55"
            fill={color}
            fillOpacity="0.18"
          />
          {/* Central Accelerator Gap Arc */}
          <line
            x1="35"
            y1="20"
            x2="58"
            y2="20"
            stroke={color}
            strokeWidth="1"
            strokeDasharray="3 2"
          />
          {/* Long-Range Optic */}
          <path d="M19 14.5V10.5H35V14.5" stroke={color} strokeWidth="1.35" />
          <line x1="16" y1="12" x2="38" y2="12" stroke={color} strokeWidth="1.35" />
          {/* Grip */}
          <path d="M19 26L17 33.5H21.5L23.5 26" stroke={color} strokeWidth="1.5" />
        </svg>
      );

    case 'exo_plate':
      return (
        <svg
          viewBox="0 0 64 40"
          className={`${sizeClass} drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]`}
          fill="none"
          aria-hidden="true"
        >
          {/* Plate Carrier Outer Shell */}
          <path
            d="M21 5H27L29 10H35L37 5H43L46 13L44 35H20L18 13L21 5Z"
            stroke={color}
            strokeWidth="1.65"
            fill={color}
            fillOpacity="0.2"
          />
          {/* Upper Ceramite Chest Plate */}
          <path
            d="M23 13H41L40 22H24L23 13Z"
            stroke={color}
            strokeWidth="1.4"
            fill={color}
            fillOpacity="0.24"
          />
          {/* MOLLE Webbing Strips */}
          <line x1="23" y1="25.5" x2="41" y2="25.5" stroke={color} strokeWidth="1.35" />
          <line x1="23" y1="29" x2="41" y2="29" stroke={color} strokeWidth="1.35" />
          <line x1="23" y1="32.2" x2="41" y2="32.2" stroke={color} strokeWidth="1.25" />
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
        <svg
          viewBox="0 0 64 40"
          className={`${sizeClass} drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]`}
          fill="none"
          aria-hidden="true"
        >
          {/* X-Frame Struts */}
          <line x1="15" y1="11" x2="49" y2="29" stroke={color} strokeWidth="1.75" />
          <line x1="49" y1="11" x2="15" y2="29" stroke={color} strokeWidth="1.75" />
          {/* Rotor Rings */}
          <ellipse
            cx="14"
            cy="10.5"
            rx="7.5"
            ry="3"
            stroke={color}
            strokeWidth="1.4"
            fill={color}
            fillOpacity="0.14"
          />
          <ellipse
            cx="50"
            cy="10.5"
            rx="7.5"
            ry="3"
            stroke={color}
            strokeWidth="1.4"
            fill={color}
            fillOpacity="0.14"
          />
          <ellipse
            cx="14"
            cy="29.5"
            rx="7.5"
            ry="3"
            stroke={color}
            strokeWidth="1.4"
            fill={color}
            fillOpacity="0.14"
          />
          <ellipse
            cx="50"
            cy="29.5"
            rx="7.5"
            ry="3"
            stroke={color}
            strokeWidth="1.4"
            fill={color}
            fillOpacity="0.14"
          />
          {/* Central Tactical Pod */}
          <polygon
            points="32,12 40,20 32,28 24,20"
            stroke={color}
            strokeWidth="1.65"
            fill={color}
            fillOpacity="0.28"
          />
          {/* Gimbal Optic Sensor */}
          <circle
            cx="32"
            cy="20"
            r="2.7"
            stroke={color}
            strokeWidth="1.45"
            fill={color}
            fillOpacity="0.5"
          />
          {/* Antenna */}
          <line x1="32" y1="6" x2="32" y2="12" stroke={color} strokeWidth="1.3" />
        </svg>
      );

    case 'medkit':
      return (
        <svg
          viewBox="0 0 64 40"
          className={`${sizeClass} drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]`}
          fill="none"
          aria-hidden="true"
        >
          {/* Handle */}
          <path
            d="M25 10V7.5C25 6.7 25.7 6 26.5 6H37.5C38.3 6 39 6.7 39 7.5V10"
            stroke={color}
            strokeWidth="1.65"
          />
          {/* IFAK Case Body */}
          <rect
            x="15"
            y="10"
            width="34"
            height="24"
            rx="1.5"
            stroke={color}
            strokeWidth="1.65"
            fill={color}
            fillOpacity="0.2"
          />
          {/* Tactical Latch Straps */}
          <line
            x1="21"
            y1="10"
            x2="21"
            y2="34"
            stroke={color}
            strokeWidth="1.2"
            strokeOpacity="0.55"
          />
          <line
            x1="43"
            y1="10"
            x2="43"
            y2="34"
            stroke={color}
            strokeWidth="1.2"
            strokeOpacity="0.55"
          />
          {/* Trauma Cross */}
          <path
            d="M30 15.5H34V20H38.5V24H34V28.5H30V24H25.5V20H30V15.5Z"
            stroke={color}
            strokeWidth="1.45"
            fill={color}
            fillOpacity="0.38"
          />
        </svg>
      );
  }
}

export const GearTile: React.FC<GearTileProps> = ({
  item,
  compact = false,
  selected = false,
  equipped = false,
  mergeHighlight = false,
  dragging = false,
  className = '',
}) => {
  const meta = GEAR_META[item.kind];
  const style = TIER_STYLES[item.tier];
  const level = getGearLevel(item);
  const showLevelTag = (!compact || level > 1) && !mergeHighlight;
  const [imgFailed, setImgFailed] = useState<boolean>(() => failedGearPngs.has(item.kind));
  const useDicutImg = !imgFailed && !failedGearPngs.has(item.kind);

  return (
    <div
      className={[
        'relative flex flex-col justify-between w-full h-full select-none rounded-[2px] overflow-hidden',
        mergeHighlight
          ? 'cod-tile-active border-[#c9df42] shadow-[0_0_18px_rgba(201,223,66,0.36)]'
          : selected
            ? 'cod-tile-active'
            : 'cod-tile hover:border-white/25',
        compact ? 'px-1.5 pt-1 pb-1.5' : 'px-1.5 pt-1.5 pb-2',
        dragging ? 'opacity-35 border-dashed' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Subtle tier ambient wash in upper corner */}
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          background: `radial-gradient(circle at 88% 12%, ${style.borderColor}44 0%, transparent 58%)`,
        }}
      />

      {/* Top Row: Equipped Lime Checkmark (left) + Sleek MK Micro-Tag (right) */}
      <div className="relative z-10 flex items-center justify-between gap-1 leading-none">
        {equipped ? (
          <span
            aria-label="Equipped"
            className={[
              'inline-flex items-center justify-center bg-[#c9df42] text-[#0c0f0a] font-bold rounded-[1px] shadow-[0_0_8px_rgba(201,223,66,0.45)] shrink-0',
              compact ? 'w-[13px] h-[13px] text-[9px]' : 'w-[15px] h-[15px] text-[10px]',
            ].join(' ')}
          >
            ✓
          </span>
        ) : (
          <span className="w-2 h-2 shrink-0" aria-hidden="true" />
        )}

        <span
          className={[
            'font-mono-tac font-bold tracking-wider rounded-[1px] bg-black/40 border border-white/10 leading-none',
            compact ? 'text-[7.5px] px-1 py-[1.5px]' : 'text-[8.5px] px-1 py-[2px]',
          ].join(' ')}
          style={{ color: style.textColor }}
        >
          {style.mkLabel}
        </span>
      </div>

      {/* Center Dicut Tactical Render (falls back cleanly to SVG silhouette) */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center my-0.5 px-0.5">
        {useDicutImg ? (
          <img
            src={`/assets/gear/${item.kind}.png`}
            alt={meta.name}
            draggable={false}
            onError={() => {
              failedGearPngs.add(item.kind);
              setImgFailed(true);
            }}
            className={[
              'object-contain select-none pointer-events-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.82)]',
              compact ? 'max-h-[30px] max-w-[92%]' : 'max-h-[42px] max-w-[94%]',
            ].join(' ')}
          />
        ) : (
          <GearSilhouette kind={item.kind} color="#eef2ec" compact={compact} />
        )}
      </div>

      {/* Subtle Bottom-Right LV.X Micro-Tag */}
      {showLevelTag && (
        <span
          className={[
            'pointer-events-none absolute right-1 z-10 font-mono-tac font-bold tracking-tight leading-none rounded-[1px] bg-black/55 border border-white/10 text-[#c9df42]',
            compact
              ? 'bottom-[17px] text-[6.5px] px-[3px] py-[1px]'
              : 'bottom-[20px] text-[7.5px] px-1 py-[1.5px]',
          ].join(' ')}
        >
          LV.{level}
        </span>
      )}

      {/* Bottom Short Name + 5 Micro Tier Pips */}
      <div className="relative z-10 flex flex-col items-center gap-[3px]">
        <span
          className={[
            'font-display-tac uppercase tracking-wider text-white/88 font-semibold leading-none truncate max-w-full',
            compact ? 'text-[10px]' : 'text-[11px]',
          ].join(' ')}
        >
          {meta.shortName}
        </span>

        <div
          className="flex items-center gap-[2px]"
          aria-label={`Tier ${item.tier} of 5`}
        >
          {[1, 2, 3, 4, 5].map((pip) => (
            <span
              key={pip}
              className={compact ? 'w-[5px] h-[2px] rounded-[0.5px]' : 'w-[6px] h-[2px] rounded-[0.5px]'}
              style={{
                backgroundColor:
                  pip <= item.tier ? style.textColor : 'rgba(255, 255, 255, 0.16)',
              }}
            />
          ))}
        </div>
      </div>

      {/* Bottom 2px Tier Color Accent Bar */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
        style={{ backgroundColor: mergeHighlight ? '#c9df42' : style.textColor }}
      />

      {/* Merge Ready Overlay Pill */}
      {mergeHighlight && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-[#c9df42] py-[1.5px] text-center animate-pulse shadow-[0_-2px_10px_rgba(201,223,66,0.45)]">
          <span className="font-display-tac text-[10px] font-extrabold tracking-[0.14em] text-[#0c0f0a] leading-none uppercase">
            MERGE ▲
          </span>
        </div>
      )}
    </div>
  );
};
