import React from 'react';
import type { PerkId } from '../types/game';

export interface PerkAccent {
  color: string;
  bg: string;
  border: string;
}

const PERK_ACCENTS: Record<PerkId, PerkAccent> = {
  front_arrow: {
    color: '#c9df42',
    bg: 'rgba(201, 223, 66, 0.14)',
    border: 'rgba(201, 223, 66, 0.5)',
  },
  diagonal_arrows: {
    color: '#c9df42',
    bg: 'rgba(201, 223, 66, 0.14)',
    border: 'rgba(201, 223, 66, 0.5)',
  },
  multishot_burst: {
    color: '#d4e84f',
    bg: 'rgba(212, 232, 79, 0.14)',
    border: 'rgba(212, 232, 79, 0.5)',
  },
  extended_mag: {
    color: '#c9df42',
    bg: 'rgba(201, 223, 66, 0.14)',
    border: 'rgba(201, 223, 66, 0.46)',
  },
  piercing_sabot: {
    color: '#e0cf52',
    bg: 'rgba(224, 207, 82, 0.14)',
    border: 'rgba(224, 207, 82, 0.5)',
  },
  ap_rounds: {
    color: '#e0c652',
    bg: 'rgba(224, 198, 82, 0.14)',
    border: 'rgba(224, 198, 82, 0.5)',
  },
  hp_ricochet: {
    color: '#d6e65c',
    bg: 'rgba(214, 230, 92, 0.14)',
    border: 'rgba(214, 230, 92, 0.48)',
  },
  laser_targeter: {
    color: '#f25749',
    bg: 'rgba(242, 87, 73, 0.15)',
    border: 'rgba(242, 87, 73, 0.52)',
  },
  cryo_grenade: {
    color: '#6fd8f2',
    bg: 'rgba(111, 216, 242, 0.14)',
    border: 'rgba(111, 216, 242, 0.5)',
  },
  incendiary_tracers: {
    color: '#f59247',
    bg: 'rgba(245, 146, 71, 0.16)',
    border: 'rgba(245, 146, 71, 0.52)',
  },
  emp_shockwave: {
    color: '#6ee7ff',
    bg: 'rgba(110, 231, 255, 0.14)',
    border: 'rgba(110, 231, 255, 0.5)',
  },
  orbital_drone: {
    color: '#82cce8',
    bg: 'rgba(130, 204, 232, 0.14)',
    border: 'rgba(130, 204, 232, 0.5)',
  },
  vampiric_siphon: {
    color: '#6ee07a',
    bg: 'rgba(110, 224, 122, 0.15)',
    border: 'rgba(110, 224, 122, 0.5)',
  },
  adrenaline_stim: {
    color: '#98db64',
    bg: 'rgba(152, 219, 100, 0.15)',
    border: 'rgba(152, 219, 100, 0.5)',
  },
  flak_vest: {
    color: '#88be5c',
    bg: 'rgba(136, 190, 92, 0.15)',
    border: 'rgba(136, 190, 92, 0.5)',
  },
  chain_tesla: {
    color: '#5ceeff',
    bg: 'rgba(92, 238, 255, 0.15)',
    border: 'rgba(92, 238, 255, 0.52)',
  },
  blade_orbit: {
    color: '#c9df42',
    bg: 'rgba(201, 223, 66, 0.15)',
    border: 'rgba(201, 223, 66, 0.52)',
  },
  meteor_strike: {
    color: '#ff7b2e',
    bg: 'rgba(255, 123, 46, 0.16)',
    border: 'rgba(255, 123, 46, 0.54)',
  },
  plasma_nova: {
    color: '#ff9f43',
    bg: 'rgba(255, 159, 67, 0.16)',
    border: 'rgba(255, 159, 67, 0.54)',
  },
};

export function getPerkAccent(perkId: PerkId): PerkAccent {
  return PERK_ACCENTS[perkId];
}

export interface PerkIconProps {
  perkId: PerkId;
  className?: string;
}

export const PerkIcon: React.FC<PerkIconProps> = ({ perkId, className = 'w-5 h-5' }) => {
  switch (perkId) {
    /* Double Shot: two bold parallel bullets firing upward with crisp speed trails */
    case 'front_arrow':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Left bullet (ogive tip + casing + base rim) */}
          <path
            d="M10.5 4C12.4 6.2 13.4 8.6 13.4 11.4V18.5H7.6V11.4C7.6 8.6 8.6 6.2 10.5 4Z"
            fill="currentColor"
          />
          <rect x="7.2" y="19.8" width="6.6" height="2.2" rx="0.6" fill="currentColor" opacity="0.85" />
          {/* Right bullet */}
          <path
            d="M21.5 4C23.4 6.2 24.4 8.6 24.4 11.4V18.5H18.6V11.4C18.6 8.6 19.6 6.2 21.5 4Z"
            fill="currentColor"
          />
          <rect x="18.2" y="19.8" width="6.6" height="2.2" rx="0.6" fill="currentColor" opacity="0.85" />
          {/* Speed motion trails */}
          <path
            d="M10.5 23.6V28.5M21.5 23.6V28.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M7.5 24.4V27.2M13.5 24.4V27.2M18.5 24.4V27.2M24.5 24.4V27.2"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.35"
          />
        </svg>
      );

    /* 3-Way Split: three bullets fanning outward (↖ ↑ ↗) from a muzzle burst */
    case 'diagonal_arrows':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Muzzle burst origin */}
          <circle cx="16" cy="26.5" r="2.6" fill="currentColor" opacity="0.9" />
          {/* Diverging tracer lines */}
          <path
            d="M16 25V12.5M14.8 25.2L8.4 14.2M17.2 25.2L23.6 14.2"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.55"
          />
          {/* Center bullet ↑ */}
          <path
            d="M16 3.5C17.6 5.4 18.4 7.4 18.4 9.6V13.5H13.6V9.6C13.6 7.4 14.4 5.4 16 3.5Z"
            fill="currentColor"
          />
          {/* Left angled bullet ↖ */}
          <g transform="rotate(-32 7.5 11.5)">
            <path
              d="M7.5 5.5C9 7.2 9.7 9 9.7 11V14.6H5.3V11C5.3 9 6 7.2 7.5 5.5Z"
              fill="currentColor"
            />
          </g>
          {/* Right angled bullet ↗ */}
          <g transform="rotate(32 24.5 11.5)">
            <path
              d="M24.5 5.5C26 7.2 26.7 9 26.7 11V14.6H22.3V11C22.3 9 23 7.2 24.5 5.5Z"
              fill="currentColor"
            />
          </g>
        </svg>
      );

    /* Ricochet: bullet flying in, sparking off a target/wall, and bouncing sharply to a 2nd target */
    case 'hp_ricochet':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Angled impact barrier / deflector plate at top-left bounce point */}
          <path
            d="M10.5 5.2L18.8 7.6"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            opacity="0.48"
          />
          {/* Incoming trajectory trail (bottom-left -> bounce point) */}
          <path
            d="M4.5 24.5L13.6 9.8"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeDasharray="3.2 2.4"
            opacity="0.6"
          />
          {/* Bounce impact spark burst at (14.2, 8.8) */}
          <circle cx="14.2" cy="9.2" r="2.2" fill="currentColor" />
          <path
            d="M14.2 3.2V5.4M10.2 5.2L11.6 6.8M18.6 4.8L17 6.6"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            opacity="0.85"
          />
          {/* Ricocheted path (bounce -> 2nd bounce -> flying bullet) */}
          <path
            d="M14.6 9.8L19.2 20.6L25.4 13.8"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Secondary bounce spark at (19.2, 20.6) */}
          <circle cx="19.2" cy="20.6" r="2" fill="currentColor" opacity="0.85" />
          <path
            d="M19.2 24.2V26.2M15.8 22.8L17.2 22M22.6 22.8L21.2 22"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.6"
          />
          {/* Bold ricocheting bullet head shooting toward top-right ↗ */}
          <g transform="rotate(42 26.2 12.8)">
            <path
              d="M26.2 6.8C27.9 8.7 28.6 10.6 28.6 12.8V16.6H23.8V12.8C23.8 10.6 24.5 8.7 26.2 6.8Z"
              fill="currentColor"
            />
          </g>
        </svg>
      );

    /* Piercing Sabot: sleek bullet punching cleanly through two target silhouettes with exit sparks */
    case 'piercing_sabot':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Target 1 (pierced plate with center gap) */}
          <rect x="8.5" y="5.5" width="3.4" height="7.4" rx="1" fill="currentColor" opacity="0.42" />
          <rect x="8.5" y="19.1" width="3.4" height="7.4" rx="1" fill="currentColor" opacity="0.42" />
          {/* Target 2 (pierced plate with center gap) */}
          <rect x="16.5" y="5.5" width="3.4" height="7.4" rx="1" fill="currentColor" opacity="0.68" />
          <rect x="16.5" y="19.1" width="3.4" height="7.4" rx="1" fill="currentColor" opacity="0.68" />
          {/* High-velocity piercing trail */}
          <path
            d="M2.8 16H22.5"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Sharp sabot bullet tip exiting right */}
          <path d="M29.5 16L21.8 11.4V20.6L29.5 16Z" fill="currentColor" />
          {/* Exit sparks */}
          <path
            d="M21.2 9.5L23.2 7.5M21.2 22.5L23.2 24.5M13.2 11.2L14.6 9.8M13.2 20.8L14.6 22.2"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>
      );

    /* Hyper-Burst: 3 rapid-fire bullets streaming diagonally in tight succession */
    case 'multishot_burst':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Speed streak lines */}
          <path
            d="M4 21.5L11.5 14M10.5 28L18 20.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.45"
          />
          {/* Trailing bullet 3 */}
          <g transform="rotate(45 9.2 22.8)" opacity="0.58">
            <path d="M9.2 17.5C10.8 19.2 11.5 21 11.5 23V26.2H6.9V23C6.9 21 7.6 19.2 9.2 17.5Z" fill="currentColor" />
          </g>
          {/* Middle bullet 2 */}
          <g transform="rotate(45 16.2 15.8)" opacity="0.82">
            <path d="M16.2 10.2C17.9 12 18.7 13.8 18.7 16V19.4H13.7V16C13.7 13.8 14.5 12 16.2 10.2Z" fill="currentColor" />
          </g>
          {/* Lead bullet 1 */}
          <g transform="rotate(45 23.2 8.8)">
            <path d="M23.2 2.8C25.1 4.8 25.9 6.8 25.9 9.1V12.8H20.5V9.1C20.5 6.8 21.3 4.8 23.2 2.8Z" fill="currentColor" />
          </g>
        </svg>
      );

    /* EMP Shockwave: concentric 360° electric pulse rings with sharp center lightning bolt */
    case 'emp_shockwave':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle
            cx="16"
            cy="16"
            r="12.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeDasharray="5.5 3"
            opacity="0.55"
          />
          <circle
            cx="16"
            cy="16"
            r="8.4"
            stroke="currentColor"
            strokeWidth="2.1"
            opacity="0.85"
          />
          {/* Bold electric bolt */}
          <path
            d="M17.5 6.8L10.8 16.8H15.8L14.2 25.2L21.2 15.2H16.2L17.5 6.8Z"
            fill="currentColor"
          />
        </svg>
      );

    /* Bio-Siphon: healing blood/bio droplet with crisp medical + cross & upward drain arrows */
    case 'vampiric_siphon':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M14.2 4.5C14.2 4.5 6.5 13.2 6.5 19C6.5 23.4 10 27 14.2 27C18.5 27 22 23.4 22 19C22 13.2 14.2 4.5 14.2 4.5Z"
            fill="currentColor"
            fillOpacity="0.25"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Bold medical + cross */}
          <path
            d="M14.2 14.5V22.5M10.2 18.5H18.2"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Double upward siphon chevrons */}
          <path
            d="M21.5 10.8L24.8 7.5L28.1 10.8M22.2 15.4L24.8 12.8L27.4 15.4"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    /* AP Rounds: heavy shield cracked in half by a sharp armor-piercing bullet */
    case 'ap_rounds':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Left broken shield half */}
          <path
            d="M13 5.5L5.5 8.2V15.4C5.5 20.8 8.8 24.8 13.4 27L11.8 19.2L13.8 14.8L13 5.5Z"
            fill="currentColor"
            fillOpacity="0.26"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Right broken shield half */}
          <path
            d="M19 5.5L26.5 8.2V15.4C26.5 20.8 23.2 24.8 18.6 27L20.2 19.2L18.2 14.8L19 5.5Z"
            fill="currentColor"
            fillOpacity="0.26"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Heavy tungsten AP bullet splitting the shield */}
          <path
            d="M16 3C17.8 5.4 18.8 7.8 18.8 10.8V21.5L16 28.5L13.2 21.5V10.8C13.2 7.8 14.2 5.4 16 3Z"
            fill="currentColor"
          />
        </svg>
      );

    /* Cryo Grenade: tactical grenade silhouette with crisp snowflake core & freeze ring */
    case 'cryo_grenade':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Outer frost blast ring */}
          <circle
            cx="16"
            cy="17.5"
            r="11.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="3.5 3"
            opacity="0.45"
          />
          {/* Grenade fuse & spoon lever on top */}
          <rect x="13.2" y="4.2" width="5.6" height="3.2" rx="0.8" fill="currentColor" />
          <path
            d="M18.8 5.2H22.2C23.2 5.2 23.8 6 23.8 7V10.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* 6-point frost crystal */}
          <path
            d="M16 9.5V25.5M9.1 13.5L22.9 21.5M22.9 13.5L9.1 21.5"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          {/* Crisp ice crystal barbs */}
          <path
            d="M13.6 11.4L16 13.5L18.4 11.4M13.6 23.6L16 21.5L18.4 23.6M10 16.4L12.4 15.4L11.6 12.8M22 18.6L19.6 19.6L20.4 22.2M20.4 12.8L19.6 15.4L22 16.4M11.6 22.2L12.4 19.6L10 18.6"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="17.5" r="2.6" fill="currentColor" />
        </svg>
      );

    /* Orbital Drone: clear top-down quad-rotor tactical drone with glowing sensor & orbit ring */
    case 'orbital_drone':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* 4 spinning rotor shrouds */}
          <circle cx="7.5" cy="7.5" r="4" stroke="currentColor" strokeWidth="2.1" fill="currentColor" fillOpacity="0.16" />
          <circle cx="24.5" cy="7.5" r="4" stroke="currentColor" strokeWidth="2.1" fill="currentColor" fillOpacity="0.16" />
          <circle cx="7.5" cy="24.5" r="4" stroke="currentColor" strokeWidth="2.1" fill="currentColor" fillOpacity="0.16" />
          <circle cx="24.5" cy="24.5" r="4" stroke="currentColor" strokeWidth="2.1" fill="currentColor" fillOpacity="0.16" />
          {/* X-frame arms */}
          <path
            d="M10.4 10.4L21.6 21.6M21.6 10.4L10.4 21.6"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          {/* Armored center chassis */}
          <rect x="11.5" y="11.5" width="9" height="9" rx="2" fill="currentColor" />
          {/* Forward optical sensor core */}
          <circle cx="16" cy="16" r="2.1" fill="#0b0e0d" />
          <circle cx="16" cy="16" r="0.9" fill="currentColor" />
        </svg>
      );

    /* Adrenaline Stim: clear angled stim-shot syringe + speed lightning bolt */
    case 'adrenaline_stim':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Plunger handle */}
          <path
            d="M19.5 4.8L27.2 12.5M23.4 8.6L20.5 11.5"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          {/* Syringe barrel */}
          <path
            d="M16.2 8.2L23.8 15.8L14 25.6L6.4 18L16.2 8.2Z"
            fill="currentColor"
            fillOpacity="0.2"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Glowing serum inside lower half */}
          <path d="M12.2 14.8L17.2 19.8L14 23L9 18L12.2 14.8Z" fill="currentColor" opacity="0.72" />
          {/* Sharp needle */}
          <path d="M10.2 21.8L4.2 27.8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          {/* Speed lightning bolt badge */}
          <path d="M24.8 17.5L20.5 23.2H24L22.6 28.6L27.4 22.2H24L24.8 17.5Z" fill="currentColor" />
        </svg>
      );

    /* Extended Mag: unmistakable rifle magazine with visible stacked bullets + bold '+' badge */
    case 'extended_mag':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Curved rifle magazine silhouette */}
          <path
            d="M7.5 5.5H17.5L16.6 16.5L19.6 26.5H8.6L6 16.5L7.5 5.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Visible brass rounds stacked inside magazine */}
          <rect x="8.8" y="9" width="6.2" height="2.4" rx="1" fill="currentColor" />
          <rect x="8.6" y="13.8" width="6.2" height="2.4" rx="1" fill="currentColor" />
          <rect x="9.4" y="18.6" width="6.4" height="2.4" rx="1" fill="currentColor" />
          <rect x="10.4" y="22.8" width="6.2" height="1.8" rx="0.8" fill="currentColor" opacity="0.75" />
          {/* Bold '+' capacity boost badge */}
          <path
            d="M24.5 6.8V14.8M20.5 10.8H28.5"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      );

    /* Flak Vest: bold tactical plate carrier vest with layered armor plates */
    case 'flak_vest':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Tactical vest silhouette */}
          <path
            d="M9.5 4.5H13.2L16 8.2L18.8 4.5H22.5L26.5 10V26.2C26.5 27 25.9 27.6 25.1 27.6H6.9C6.1 27.6 5.5 27 5.5 26.2V10L9.5 4.5Z"
            fill="currentColor"
            fillOpacity="0.24"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Chest armored plate */}
          <rect x="10.2" y="11.2" width="11.6" height="5.4" rx="1" fill="currentColor" opacity="0.85" />
          {/* Lower ballistic chevron plate */}
          <path
            d="M9.8 19.8L16 23.4L22.2 19.8"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    /* Incendiary Tracers: blazing flaming bullet flying diagonally with ember sparks */
    case 'incendiary_tracers':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Outer fire aura */}
          <path
            d="M16.4 3.5C20 7.8 24.8 11.8 24.8 18.2C24.8 23.4 21 27.8 16 27.8C11 27.8 7.2 23.4 7.2 18.2C7.2 15 8.8 12.2 10.8 10.2C10.8 12.6 12 14 13 14.5C13 10.4 14.4 6.6 16.4 3.5Z"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Solid speeding bullet core inside flame */}
          <path
            d="M16 12.2C17.8 14.2 18.6 16.2 18.6 18.8V23.4H13.4V18.8C13.4 16.2 14.2 14.2 16 12.2Z"
            fill="currentColor"
          />
          {/* Floating sparks */}
          <circle cx="7" cy="8.5" r="1.3" fill="currentColor" opacity="0.7" />
          <circle cx="25.2" cy="7.5" r="1.4" fill="currentColor" opacity="0.75" />
        </svg>
      );

    /* Laser Targeter: precision sniper crosshair with glowing crit starburst dead-center */
    case 'laser_targeter':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="10.2" stroke="currentColor" strokeWidth="2.1" opacity="0.82" />
          {/* 4 Cardinal crosshair ticks */}
          <path
            d="M16 2.8V7.8M16 24.2V29.2M2.8 16H7.8M24.2 16H29.2"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Bright 4-point critical hit starburst in center */}
          <path
            d="M16 9.2L17.9 14.1L22.8 16L17.9 17.9L16 22.8L14.1 17.9L9.2 16L14.1 14.1L16 9.2Z"
            fill="currentColor"
          />
        </svg>
      );

    /* Tesla Arc Coil: jagged electric cyan chain lightning arcing between targets */
    case 'chain_tesla':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Primary jagged lightning arc across 3 nodes */}
          <path
            d="M4.5 19.5L11.2 11.5L14.8 15.2L21.5 6.8L20.4 13.4L27.5 12.2"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Secondary branching arc */}
          <path
            d="M14.8 15.2L17.4 22.4L25.5 24.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.78"
          />
          {/* Target node sparks */}
          <circle cx="5.2" cy="19.5" r="2.1" fill="currentColor" opacity="0.85" />
          <circle cx="26.8" cy="12.2" r="2.3" fill="currentColor" />
          <circle cx="25.5" cy="24.8" r="1.9" fill="currentColor" opacity="0.85" />
        </svg>
      );

    /* Orbital Saw-Blades: spinning plasma saw-blade with sharp angled teeth & orbit trail */
    case 'blade_orbit':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Outer orbit motion arcs */}
          <path
            d="M5.5 10.5A12 12 0 0 1 21.5 5.5M26.5 21.5A12 12 0 0 1 10.5 26.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            opacity="0.45"
          />
          {/* Saw-blade disc with 6 sharp teeth */}
          <path
            d="M16 4.5L18.8 9.2L24.2 7.8L22.8 13.2L27.5 16L22.8 18.8L24.2 24.2L18.8 22.8L16 27.5L13.2 22.8L7.8 24.2L9.2 18.8L4.5 16L9.2 13.2L7.8 7.8L13.2 9.2L16 4.5Z"
            fill="currentColor"
            fillOpacity="0.25"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Glowing hub */}
          <circle cx="16" cy="16" r="3.4" fill="currentColor" />
          <circle cx="16" cy="16" r="1.3" fill="#0b0e0d" />
        </svg>
      );

    /* Orbital Thermite Meteor: blazing meteor streaking down into an impact shockwave */
    case 'meteor_strike':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Fiery entry trails */}
          <path
            d="M27.5 4.5L17.5 14.5M22.5 4L15.8 10.7M28 9.5L21.3 16.2"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Blazing meteor core */}
          <circle
            cx="14.5"
            cy="17.5"
            r="5.2"
            fill="currentColor"
            fillOpacity="0.32"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <circle cx="14" cy="18" r="2.6" fill="currentColor" />
          {/* Impact shockwave ring */}
          <ellipse
            cx="13.5"
            cy="25.2"
            rx="9.5"
            ry="2.6"
            stroke="currentColor"
            strokeWidth="1.8"
            opacity="0.75"
          />
        </svg>
      );

    /* Shrapnel Nova: explosive 8-point plasma nova star with blast shards */
    case 'plasma_nova':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* 8-point explosive nova burst */}
          <path
            d="M16 3.5L18.4 11.4L25.8 6.2L20.6 13.6L28.5 16L20.6 18.4L25.8 25.8L18.4 20.6L16 28.5L13.6 20.6L6.2 25.8L11.4 18.4L3.5 16L11.4 13.6L6.2 6.2L13.6 11.4L16 3.5Z"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Hot plasma core */}
          <circle cx="16" cy="16" r="3.6" fill="currentColor" />
          {/* Flying shrapnel flecks */}
          <circle cx="6" cy="10" r="1.2" fill="currentColor" opacity="0.75" />
          <circle cx="26.5" cy="21.5" r="1.2" fill="currentColor" opacity="0.75" />
        </svg>
      );
  }
};
