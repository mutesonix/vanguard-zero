import React, { useState } from 'react';
import { GEAR_META, TIER_STYLES, getGearLevel } from '../data/gameData';
import type { GearItem, GearKind } from '../types/game';

const DICUT_PNG_KINDS = new Set<GearKind>([
  'pistol',
  'rifle',
  'shotgun',
  'railgun',
  'smg',
  'sniper',
  'vibro_blade',
  'breach_axe',
  'exo_plate',
  'stealth_vest',
  'juggernaut_rig',
  'tac_helmet',
  'nvg_visor',
  'drone',
  'medkit',
  'cryo_module',
  'ap_chip',
  'overclock_chip',
  'combat_boots',
  'magnetic_boots',
]);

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
  accent,
  compact,
}: {
  kind: GearKind;
  color: string;
  accent: string;
  compact?: boolean;
}) {
  const sizeClass = compact ? 'w-10 h-7' : 'w-12 h-9';
  const glowStyle = {
    filter: `drop-shadow(0 0 4px ${accent}66) drop-shadow(0 2px 4px rgba(0,0,0,0.75))`,
  };

  switch (kind) {
    case 'pistol':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          <rect x="17" y="9.2" width="3" height="2" fill={color} />
          <rect x="46.5" y="9.2" width="2.2" height="2" fill={color} />
          <path d="M15 11H49L50.5 13V17.5H16.5L15 15V11Z" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.24" />
          <rect x="50.5" y="12.5" width="3.2" height="3.2" fill={accent} />
          <line x1="20" y1="12.5" x2="20" y2="16" stroke={color} strokeWidth="1" strokeOpacity="0.7" />
          <line x1="22.5" y1="12.5" x2="22.5" y2="16" stroke={color} strokeWidth="1" strokeOpacity="0.7" />
          <path d="M17 17.5H46.5L45 20.2H34.5" stroke={color} strokeWidth="1.45" />
          <path d="M25.5 18.5V23.8C25.5 24.4 26 24.8 26.6 24.8H33.2L34.8 19.8" stroke={color} strokeWidth="1.45" />
          <path d="M16.5 17.5H25L22.2 31.8L13.5 31L16.5 17.5Z" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.2" />
          <line x1="12.8" y1="32.4" x2="22.8" y2="33.2" stroke={accent} strokeWidth="1.8" />
        </svg>
      );

    case 'rifle':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          <path d="M4 17H14V25L7 27L4 24V17Z" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.18" />
          <path d="M14 15H44L47 17V22H34L32 24H14V15Z" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.24" />
          <path d="M18 15V11H30V15" stroke={color} strokeWidth="1.45" />
          <line x1="21" y1="13" x2="27" y2="13" stroke={accent} strokeWidth="1.4" />
          <line x1="47" y1="19" x2="59" y2="19" stroke={color} strokeWidth="2.1" />
          <rect x="57" y="17.2" width="3.5" height="3.6" fill={accent} />
          <path d="M28 24L31 34L36 33L33.5 24" stroke={color} strokeWidth="1.55" fill={color} fillOpacity="0.2" />
          <path d="M18 24L15.5 32.5L20 33L22.5 24" stroke={color} strokeWidth="1.55" />
        </svg>
      );

    case 'shotgun':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          <path d="M3 20L15 17V24L6 29L3 26V20Z" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.2" />
          <rect x="15" y="16" width="17" height="7.5" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.25" />
          <line x1="32" y1="17.5" x2="60" y2="17.5" stroke={color} strokeWidth="2.2" />
          <line x1="32" y1="21.8" x2="54" y2="21.8" stroke={color} strokeWidth="1.75" />
          <rect x="36" y="19.6" width="13" height="4.4" stroke={accent} strokeWidth="1.45" fill={accent} fillOpacity="0.24" />
          <path d="M18 23.5L16 30.5L20 31L22 23.5" stroke={color} strokeWidth="1.55" />
          <path d="M58 15.5V19.5" stroke={accent} strokeWidth="1.6" />
        </svg>
      );

    case 'railgun':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          <path d="M4 16H17V26H8L4 23V16Z" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.2" />
          <rect x="17" y="14.5" width="16" height="11.5" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.26" />
          <line x1="21" y1="16.5" x2="21" y2="24" stroke={accent} strokeWidth="1.35" />
          <line x1="25" y1="16.5" x2="25" y2="24" stroke={accent} strokeWidth="1.35" />
          <line x1="29" y1="16.5" x2="29" y2="24" stroke={accent} strokeWidth="1.35" />
          <path d="M33 16H60V18.5H33" stroke={color} strokeWidth="1.55" fill={color} fillOpacity="0.18" />
          <path d="M33 21.5H60V24H33" stroke={color} strokeWidth="1.55" fill={color} fillOpacity="0.18" />
          <line x1="35" y1="20" x2="58" y2="20" stroke={accent} strokeWidth="1.3" strokeDasharray="3 2" />
          <path d="M19 26L17 33.5H21.5L23.5 26" stroke={color} strokeWidth="1.5" />
        </svg>
      );

    case 'smg':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* Folding Skeleton Stock */}
          <path d="M6 15H17V21H8L6 19V15Z" stroke={color} strokeWidth="1.5" fill={color} fillOpacity="0.14" />
          <line x1="9.5" y1="17.5" x2="14.5" y2="17.5" stroke={color} strokeWidth="1.1" />
          {/* Compact Vector Body */}
          <path d="M17 13H43L46 16V22H36L31 27H25L23 22H17V13Z" stroke={color} strokeWidth="1.65" fill={color} fillOpacity="0.25" />
          {/* Top Reflex Sight */}
          <rect x="23" y="9.5" width="9" height="3.5" stroke={accent} strokeWidth="1.3" fill={accent} fillOpacity="0.25" />
          {/* Suppressor / Shrouded Muzzle */}
          <rect x="46" y="15.5" width="12" height="4.5" rx="1" stroke={color} strokeWidth="1.5" fill={color} fillOpacity="0.22" />
          <line x1="49" y1="17.7" x2="55" y2="17.7" stroke={accent} strokeWidth="1.2" strokeDasharray="2 1.5" />
          {/* Extended Vertical Stick Mag */}
          <path d="M32 24L35.5 36H40L36.8 22" stroke={accent} strokeWidth="1.55" fill={accent} fillOpacity="0.22" />
          {/* Rear Grip */}
          <path d="M18.5 22L16.5 31.5H21L23 22" stroke={color} strokeWidth="1.5" fill={color} fillOpacity="0.18" />
        </svg>
      );

    case 'sniper':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* Precision Adjustable Stock */}
          <path d="M2 18H13V26H6L2 23V18Z" stroke={color} strokeWidth="1.5" fill={color} fillOpacity="0.18" />
          <rect x="5" y="16" width="6" height="2" fill={accent} />
          {/* Bolt Receiver */}
          <path d="M13 17H35V23.5H13V17Z" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.26" />
          {/* High-Power Scope */}
          <path d="M15 11.5H37L39 10V15L37 13.5H15L13.5 14.5V10.5L15 11.5Z" stroke={accent} strokeWidth="1.4" fill={accent} fillOpacity="0.22" />
          <line x1="20" y1="14" x2="20" y2="17" stroke={color} strokeWidth="1.3" />
          <line x1="30" y1="14" x2="30" y2="17" stroke={color} strokeWidth="1.3" />
          {/* Long Heavy Barrel + Tank Muzzle Brake */}
          <line x1="35" y1="19.5" x2="57" y2="19.5" stroke={color} strokeWidth="2.1" />
          <rect x="56.5" y="17" width="5.5" height="5" stroke={accent} strokeWidth="1.4" fill={accent} fillOpacity="0.3" />
          {/* Magazine & Bipod */}
          <rect x="23" y="23.5" width="6" height="6" stroke={color} strokeWidth="1.4" fill={color} fillOpacity="0.2" />
          <path d="M15.5 23.5L13.5 31H17.5L19 23.5" stroke={color} strokeWidth="1.45" />
          <line x1="45" y1="20.5" x2="49" y2="31" stroke={color} strokeWidth="1.4" />
          <line x1="45" y1="20.5" x2="41.5" y2="31" stroke={color} strokeWidth="1.4" />
        </svg>
      );

    case 'vibro_blade':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* Sleek Diagonal Katana Blade */}
          <path
            d="M22 26L55 6L58 8L25 29L22 26Z"
            stroke={color}
            strokeWidth="1.5"
            fill={color}
            fillOpacity="0.22"
          />
          {/* Glowing High-Frequency Edge */}
          <path d="M24.5 28.5L57.5 8" stroke={accent} strokeWidth="2.1" strokeLinecap="round" />
          <line x1="32" y1="20.5" x2="49" y2="10.2" stroke={accent} strokeWidth="1" strokeDasharray="3 2" />
          {/* Tactical Tsuba Guard */}
          <path d="M18 22.5L27 31.5" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          {/* Wrapped Grip + Pommel */}
          <path d="M9 35L21 26.5L23.5 29.5L11.5 37.5L9 35Z" stroke={color} strokeWidth="1.5" fill={color} fillOpacity="0.28" />
          <circle cx="9.8" cy="36.2" r="1.8" fill={accent} />
        </svg>
      );

    case 'breach_axe':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* Heavy Reinforced Haft */}
          <path d="M12 34L44 10L47 13L15 37L12 34Z" stroke={color} strokeWidth="1.6" fill={color} fillOpacity="0.24" />
          {/* Powered Axe Head */}
          <path
            d="M36 9L46 4C52 8 55 15 53 23L42 18L36 9Z"
            stroke={color}
            strokeWidth="1.65"
            fill={color}
            fillOpacity="0.28"
          />
          {/* Glowing Kinetic Edge */}
          <path d="M46 4.5C51.8 8.3 54.6 15 52.8 22.8" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          {/* Rear Breaching Pry Spike */}
          <path d="M36 10L29 6L33 14" stroke={accent} strokeWidth="1.55" fill={accent} fillOpacity="0.25" />
          {/* Core Energy Cell */}
          <circle cx="43.5" cy="13.5" r="2.3" fill={accent} />
        </svg>
      );

    case 'exo_plate':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          <path d="M21 5H27L29 10H35L37 5H43L46 13L44 35H20L18 13L21 5Z" stroke={color} strokeWidth="1.65" fill={color} fillOpacity="0.2" />
          <path d="M23 13H41L40 22H24L23 13Z" stroke={accent} strokeWidth="1.4" fill={accent} fillOpacity="0.22" />
          <line x1="23" y1="25.5" x2="41" y2="25.5" stroke={color} strokeWidth="1.35" />
          <line x1="23" y1="29" x2="41" y2="29" stroke={color} strokeWidth="1.35" />
          <line x1="23" y1="32.2" x2="41" y2="32.2" stroke={color} strokeWidth="1.25" />
        </svg>
      );

    case 'stealth_vest':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* Sleek V-Taper Stealth Harness */}
          <path
            d="M22 6H27L32 13L37 6H42L46 14L42 35H22L18 14L22 6Z"
            stroke={color}
            strokeWidth="1.6"
            fill={color}
            fillOpacity="0.2"
          />
          {/* Carbon Chevron Weave */}
          <path d="M23 17L32 22L41 17" stroke={accent} strokeWidth="1.5" />
          <path d="M24 23L32 28L40 23" stroke={accent} strokeWidth="1.5" />
          <path d="M25 29L32 33L39 29" stroke={color} strokeWidth="1.3" strokeOpacity="0.7" />
          {/* Shoulder Cloak Pins */}
          <circle cx="24.5" cy="9.5" r="1.5" fill={accent} />
          <circle cx="39.5" cy="9.5" r="1.5" fill={accent} />
        </svg>
      );

    case 'juggernaut_rig':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* Heavy Shoulder Pauldrons */}
          <path d="M11 11L19 7V21L12 19L11 11Z" stroke={color} strokeWidth="1.55" fill={color} fillOpacity="0.24" />
          <path d="M53 11L45 7V21L52 19L53 11Z" stroke={color} strokeWidth="1.55" fill={color} fillOpacity="0.24" />
          {/* Armored Blast Collar */}
          <path d="M23 6H41L39 11H25L23 6Z" stroke={accent} strokeWidth="1.5" fill={accent} fillOpacity="0.28" />
          {/* Main Heavy Torso Hull */}
          <path d="M19 10H45L47 23L43 35H21L17 23L19 10Z" stroke={color} strokeWidth="1.7" fill={color} fillOpacity="0.26" />
          {/* Reactive ERA Blocks */}
          <rect x="22" y="14" width="8.5" height="7" stroke={accent} strokeWidth="1.3" fill={accent} fillOpacity="0.18" />
          <rect x="33.5" y="14" width="8.5" height="7" stroke={accent} strokeWidth="1.3" fill={accent} fillOpacity="0.18" />
          <rect x="23" y="24" width="18" height="7.5" stroke={color} strokeWidth="1.4" fill={color} fillOpacity="0.18" />
        </svg>
      );

    case 'tac_helmet':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* FAST High-Cut Dome */}
          <path
            d="M17 24C17 13 23.5 7 32 7C41 7 47 13 47 22V26H41L38 23H24L20 27H17V24Z"
            stroke={color}
            strokeWidth="1.7"
            fill={color}
            fillOpacity="0.24"
          />
          {/* Front Shroud Mount */}
          <path d="M40 12H45V17H40V12Z" stroke={accent} strokeWidth="1.35" fill={accent} fillOpacity="0.3" />
          {/* Side ARC Rail */}
          <path d="M22 18H36L38 20H24L22 18Z" stroke={accent} strokeWidth="1.3" fill={accent} fillOpacity="0.22" />
          {/* Ballistic Visor & Chinstrap */}
          <path d="M24 23L27 33H35L38 23" stroke={color} strokeWidth="1.45" />
          <line x1="27.5" y1="29" x2="34.5" y2="29" stroke={accent} strokeWidth="1.4" />
        </svg>
      );

    case 'nvg_visor':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* Helmet Mount Arm */}
          <path d="M27 7H37L35 14H29L27 7Z" stroke={color} strokeWidth="1.5" fill={color} fillOpacity="0.22" />
          {/* Panoramic Bridge */}
          <path d="M12 18H52L49 14H15L12 18Z" stroke={color} strokeWidth="1.5" fill={color} fillOpacity="0.2" />
          {/* 4 Quad-Tube GPNVG Lenses */}
          <circle cx="15.5" cy="24" r="5" stroke={color} strokeWidth="1.6" fill={accent} fillOpacity="0.24" />
          <circle cx="15.5" cy="24" r="2.2" fill={accent} />
          <circle cx="26.5" cy="25" r="5.2" stroke={color} strokeWidth="1.6" fill={accent} fillOpacity="0.28" />
          <circle cx="26.5" cy="25" r="2.3" fill={accent} />
          <circle cx="37.5" cy="25" r="5.2" stroke={color} strokeWidth="1.6" fill={accent} fillOpacity="0.28" />
          <circle cx="37.5" cy="25" r="2.3" fill={accent} />
          <circle cx="48.5" cy="24" r="5" stroke={color} strokeWidth="1.6" fill={accent} fillOpacity="0.24" />
          <circle cx="48.5" cy="24" r="2.2" fill={accent} />
        </svg>
      );

    case 'drone':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          <line x1="15" y1="11" x2="49" y2="29" stroke={color} strokeWidth="1.75" />
          <line x1="49" y1="11" x2="15" y2="29" stroke={color} strokeWidth="1.75" />
          <ellipse cx="14" cy="10.5" rx="7.5" ry="3" stroke={color} strokeWidth="1.4" fill={color} fillOpacity="0.14" />
          <ellipse cx="50" cy="10.5" rx="7.5" ry="3" stroke={color} strokeWidth="1.4" fill={color} fillOpacity="0.14" />
          <ellipse cx="14" cy="29.5" rx="7.5" ry="3" stroke={color} strokeWidth="1.4" fill={color} fillOpacity="0.14" />
          <ellipse cx="50" cy="29.5" rx="7.5" ry="3" stroke={color} strokeWidth="1.4" fill={color} fillOpacity="0.14" />
          <polygon points="32,12 40,20 32,28 24,20" stroke={color} strokeWidth="1.65" fill={color} fillOpacity="0.28" />
          <circle cx="32" cy="20" r="2.7" fill={accent} />
        </svg>
      );

    case 'medkit':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          <path d="M25 10V7.5C25 6.7 25.7 6 26.5 6H37.5C38.3 6 39 6.7 39 7.5V10" stroke={color} strokeWidth="1.65" />
          <rect x="15" y="10" width="34" height="24" rx="1.5" stroke={color} strokeWidth="1.65" fill={color} fillOpacity="0.2" />
          <path d="M30 15.5H34V20H38.5V24H34V28.5H30V24H25.5V20H30V15.5Z" stroke={accent} strokeWidth="1.45" fill={accent} fillOpacity="0.35" />
        </svg>
      );

    case 'cryo_module':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* Pressurized Canister Caps */}
          <rect x="23" y="5" width="18" height="4.5" rx="1" stroke={color} strokeWidth="1.5" fill={color} fillOpacity="0.25" />
          <rect x="23" y="30.5" width="18" height="4.5" rx="1" stroke={color} strokeWidth="1.5" fill={color} fillOpacity="0.25" />
          {/* Glass Core Chamber */}
          <rect x="21" y="9.5" width="22" height="21" rx="2" stroke={color} strokeWidth="1.6" fill={accent} fillOpacity="0.16" />
          {/* Cryo Snowflake / Crystal Emitter */}
          <line x1="32" y1="13" x2="32" y2="27" stroke={accent} strokeWidth="1.7" />
          <line x1="25.5" y1="16.5" x2="38.5" y2="23.5" stroke={accent} strokeWidth="1.7" />
          <line x1="38.5" y1="16.5" x2="25.5" y2="23.5" stroke={accent} strokeWidth="1.7" />
          <circle cx="32" cy="20" r="2.2" fill={color} />
          {/* Side Cooling Vents */}
          <line x1="16" y1="15" x2="20" y2="15" stroke={color} strokeWidth="1.6" />
          <line x1="16" y1="20" x2="20" y2="20" stroke={accent} strokeWidth="1.6" />
          <line x1="16" y1="25" x2="20" y2="25" stroke={color} strokeWidth="1.6" />
          <line x1="44" y1="15" x2="48" y2="15" stroke={color} strokeWidth="1.6" />
          <line x1="44" y1="20" x2="48" y2="20" stroke={accent} strokeWidth="1.6" />
          <line x1="44" y1="25" x2="48" y2="25" stroke={color} strokeWidth="1.6" />
        </svg>
      );

    case 'ap_chip':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* Microchip Pins */}
          <line x1="24" y1="5" x2="24" y2="9" stroke={accent} strokeWidth="1.6" />
          <line x1="32" y1="5" x2="32" y2="9" stroke={accent} strokeWidth="1.6" />
          <line x1="40" y1="5" x2="40" y2="9" stroke={accent} strokeWidth="1.6" />
          <line x1="24" y1="31" x2="24" y2="35" stroke={accent} strokeWidth="1.6" />
          <line x1="32" y1="31" x2="32" y2="35" stroke={accent} strokeWidth="1.6" />
          <line x1="40" y1="31" x2="40" y2="35" stroke={accent} strokeWidth="1.6" />
          <line x1="16" y1="14" x2="20" y2="14" stroke={color} strokeWidth="1.6" />
          <line x1="16" y1="20" x2="20" y2="20" stroke={color} strokeWidth="1.6" />
          <line x1="16" y1="26" x2="20" y2="26" stroke={color} strokeWidth="1.6" />
          <line x1="44" y1="14" x2="48" y2="14" stroke={color} strokeWidth="1.6" />
          <line x1="44" y1="20" x2="48" y2="20" stroke={color} strokeWidth="1.6" />
          <line x1="44" y1="26" x2="48" y2="26" stroke={color} strokeWidth="1.6" />
          {/* Chip Substrate */}
          <rect x="20" y="9" width="24" height="22" rx="2" stroke={color} strokeWidth="1.65" fill={color} fillOpacity="0.22" />
          {/* AP Penetrator Crosshair Core */}
          <circle cx="32" cy="20" r="5.5" stroke={accent} strokeWidth="1.5" fill={accent} fillOpacity="0.2" />
          <line x1="32" y1="12.5" x2="32" y2="27.5" stroke={accent} strokeWidth="1.3" />
          <line x1="24.5" y1="20" x2="39.5" y2="20" stroke={accent} strokeWidth="1.3" />
        </svg>
      );

    case 'overclock_chip':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* Octagonal Overclock Core */}
          <polygon
            points="24,8 40,8 46,14 46,26 40,32 24,32 18,26 18,14"
            stroke={color}
            strokeWidth="1.65"
            fill={color}
            fillOpacity="0.22"
          />
          {/* Corner Bus Traces */}
          <line x1="13" y1="16" x2="18" y2="16" stroke={accent} strokeWidth="1.6" />
          <line x1="13" y1="24" x2="18" y2="24" stroke={accent} strokeWidth="1.6" />
          <line x1="46" y1="16" x2="51" y2="16" stroke={accent} strokeWidth="1.6" />
          <line x1="46" y1="24" x2="51" y2="24" stroke={accent} strokeWidth="1.6" />
          <line x1="28" y1="4" x2="28" y2="8" stroke={color} strokeWidth="1.5" />
          <line x1="36" y1="4" x2="36" y2="8" stroke={color} strokeWidth="1.5" />
          <line x1="28" y1="32" x2="28" y2="36" stroke={color} strokeWidth="1.5" />
          <line x1="36" y1="32" x2="36" y2="36" stroke={color} strokeWidth="1.5" />
          {/* High-Voltage Overclock Bolt */}
          <path
            d="M34 11.5L26.5 21H32L30 28.5L37.5 19H32L34 11.5Z"
            stroke={accent}
            strokeWidth="1.3"
            fill={accent}
            fillOpacity="0.75"
          />
        </svg>
      );

    case 'combat_boots':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* Tactical Boot Silhouette */}
          <path
            d="M21 7H35L36 20L47 24C49 25 50 27 50 29V32H18V24L21 7Z"
            stroke={color}
            strokeWidth="1.65"
            fill={color}
            fillOpacity="0.22"
          />
          {/* Speed Laces */}
          <line x1="31" y1="12" x2="35.5" y2="12" stroke={accent} strokeWidth="1.4" />
          <line x1="31.5" y1="15.5" x2="36" y2="15.5" stroke={accent} strokeWidth="1.4" />
          <line x1="32" y1="19" x2="36.5" y2="19" stroke={accent} strokeWidth="1.4" />
          {/* Ankle Servo Strut */}
          <path d="M22 14L27 25" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="27" cy="25" r="1.8" fill={accent} />
          {/* Lugged Tread Sole */}
          <path d="M17 32H51V35H45L43 33.5H37L35 35H28L26 33.5H21L19 35H17V32Z" fill={accent} fillOpacity="0.85" />
        </svg>
      );

    case 'magnetic_boots':
      return (
        <svg viewBox="0 0 64 40" className={sizeClass} style={glowStyle} fill="none" aria-hidden="true">
          {/* Heavy Armored Greave Shin */}
          <path
            d="M20 6H36L38 19L49 23C51 24 52 26 52 29V31H17V21L20 6Z"
            stroke={color}
            strokeWidth="1.7"
            fill={color}
            fillOpacity="0.26"
          />
          {/* Reactive Shin Plate */}
          <path d="M26 9H34L35 19H27L26 9Z" stroke={accent} strokeWidth="1.35" fill={accent} fillOpacity="0.2" />
          {/* Heavy Ankle Lock Clamp */}
          <rect x="20" y="21" width="16" height="4" stroke={color} strokeWidth="1.3" fill={color} fillOpacity="0.3" />
          {/* Glowing Mag-Lock Sole Coils */}
          <rect x="17" y="31" width="35" height="4" rx="1" stroke={accent} strokeWidth="1.5" fill={accent} fillOpacity="0.35" />
          <line x1="23" y1="33" x2="29" y2="33" stroke={color} strokeWidth="1.5" />
          <line x1="38" y1="33" x2="46" y2="33" stroke={color} strokeWidth="1.5" />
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
  const hasPng = DICUT_PNG_KINDS.has(item.kind);
  const [failedKind, setFailedKind] = useState<GearKind | null>(null);
  const useDicutImg = hasPng && failedKind !== item.kind && !failedGearPngs.has(item.kind);

  const borderColor = mergeHighlight
    ? '#c9df42'
    : selected
      ? '#c9df42'
      : style.borderColor;

  return (
    <div
      className={[
        'relative flex flex-col justify-between w-full h-full select-none rounded-[4px] overflow-hidden transition-all',
        compact ? 'p-1' : 'p-1.5',
        dragging ? 'opacity-35 border-dashed' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        borderWidth: mergeHighlight || selected ? '1.5px' : '1.5px',
        borderStyle: dragging ? 'dashed' : 'solid',
        borderColor,
        background: `linear-gradient(180deg, ${style.bgTint} 0%, rgba(13, 17, 19, 0.94) 100%)`,
        boxShadow: mergeHighlight
          ? '0 0 16px rgba(201, 223, 66, 0.42), inset 0 1px 0 rgba(255,255,255,0.16)'
          : selected
            ? '0 0 14px rgba(201, 223, 66, 0.34), inset 0 1px 0 rgba(255,255,255,0.14)'
            : `inset 0 1px 0 ${style.borderColor}40, 0 2px 8px rgba(0,0,0,0.45)`,
      }}
    >
      {/* Subtle inner radial tier sheen */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 25%, ${style.borderColor}30 0%, transparent 72%)`,
        }}
      />

      {/* Top Row: Compact MK-X (top-left) + Equipped Checkmark (top-right) */}
      <div className="relative z-10 flex items-start justify-between gap-0.5 leading-none">
        <span
          className={[
            'font-mono-tac font-extrabold tracking-tight rounded-[2px] border leading-none shrink-0',
            compact ? 'text-[7px] px-[3px] py-[1.5px]' : 'text-[8px] px-1 py-[2px]',
          ].join(' ')}
          style={{
            backgroundColor: style.badgeBg,
            borderColor: `${style.borderColor}99`,
            color: style.textColor,
          }}
        >
          {style.mkLabel}
        </span>

        {equipped && (
          <span
            aria-label="Equipped"
            className={[
              'inline-flex items-center justify-center bg-[#c9df42] text-[#0c0f0a] font-extrabold rounded-[2px] shadow-[0_0_6px_rgba(201,223,66,0.5)] shrink-0',
              compact ? 'w-[12px] h-[12px] text-[8px]' : 'w-[14px] h-[14px] text-[9px]',
            ].join(' ')}
          >
            ✓
          </span>
        )}
      </div>

      {/* Center Art: Dicut PNG (7 original items) or Tactical SVG Silhouette (13 new items) */}
      <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-0.5 my-0.5">
        {useDicutImg ? (
          <img
            src={`/assets/gear/${item.kind}.png`}
            alt={meta.name}
            draggable={false}
            onError={() => {
              failedGearPngs.add(item.kind);
              setFailedKind(item.kind);
            }}
            className={[
              'object-contain select-none pointer-events-none drop-shadow-[0_3px_6px_rgba(0,0,0,0.85)]',
              compact ? 'max-h-[30px] max-w-[92%]' : 'max-h-[42px] max-w-[94%]',
            ].join(' ')}
          />
        ) : (
          <GearSilhouette
            kind={item.kind}
            color="#eef2ec"
            accent={style.textColor}
            compact={compact}
          />
        )}
      </div>

      {/* Bottom Row: Short Name (non-compact) + LV.X (bottom-right) */}
      <div className="relative z-10 flex items-end justify-between gap-0.5 leading-none">
        {!compact ? (
          <span className="font-display-tac text-[9px] uppercase tracking-wider text-white/85 font-semibold truncate leading-none">
            {meta.shortName}
          </span>
        ) : (
          <span className="w-1" aria-hidden="true" />
        )}

        <span
          className={[
            'font-mono-tac font-bold tracking-tight rounded-[2px] bg-[#0d1113]/85 border border-white/12 text-[#c9df42] leading-none shrink-0',
            compact ? 'text-[7px] px-[3px] py-[1.5px]' : 'text-[8px] px-1 py-[1.5px]',
          ].join(' ')}
        >
          LV.{level}
        </span>
      </div>

      {/* Bottom 2px Tier Accent Strip */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
        style={{ backgroundColor: mergeHighlight ? '#c9df42' : style.borderColor }}
      />

      {/* Merge Highlight Banner */}
      {mergeHighlight && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-[#c9df42] py-[1.5px] text-center shadow-[0_-2px_8px_rgba(201,223,66,0.45)]">
          <span className="font-display-tac text-[8.5px] font-extrabold tracking-[0.12em] text-[#0c0f0a] leading-none uppercase">
            MATCH
          </span>
        </div>
      )}
    </div>
  );
};
