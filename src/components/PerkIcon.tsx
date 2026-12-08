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
    color: '#e3cc2e',
    bg: 'rgba(227, 204, 46, 0.16)',
    border: 'rgba(227, 204, 46, 0.55)',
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
    color: '#7ee6cc',
    bg: 'rgba(126, 230, 204, 0.14)',
    border: 'rgba(126, 230, 204, 0.5)',
  },
  orbital_drone: {
    color: '#82cce8',
    bg: 'rgba(130, 204, 232, 0.14)',
    border: 'rgba(130, 204, 232, 0.5)',
  },
  vampiric_siphon: {
    color: '#7ed46c',
    bg: 'rgba(126, 212, 108, 0.15)',
    border: 'rgba(126, 212, 108, 0.5)',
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
    /* Double Shot: two parallel upward arrows/bullets with crisp speed trails */
    case 'front_arrow':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M8 3.5L11.2 8.2H9.3V15.5H6.7V8.2H4.8L8 3.5Z" fill="currentColor" />
          <path d="M16 3.5L19.2 8.2H17.3V15.5H14.7V8.2H12.8L16 3.5Z" fill="currentColor" />
          <path
            d="M8 17.5V21M16 17.5V21"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.6"
          />
          <path
            d="M5.5 18.5V20.5M18.5 18.5V20.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.38"
          />
        </svg>
      );

    /* Split Volley: three arrows fanning outward (↖ ↑ ↗) from a common base */
    case 'diagonal_arrows':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="19.5" r="2" fill="currentColor" />
          {/* Center arrow ↑ */}
          <path
            d="M12 18V4.5M12 4.5L9.4 7.6M12 4.5L14.6 7.6"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Left-diagonal arrow ↖ */}
          <path
            d="M11.2 18.4L4.4 7.4M4.4 7.4L4.1 11.1M4.4 7.4L7.8 8.7"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Right-diagonal arrow ↗ */}
          <path
            d="M12.8 18.4L19.6 7.4M19.6 7.4L19.9 11.1M19.6 7.4L16.2 8.7"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    /* Piercing: long sharp dart punching cleanly through two vertical armor plates */
    case 'piercing_sabot':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {/* Two vertical target plates */}
          <rect x="7.2" y="4" width="2.4" height="5.5" rx="0.6" fill="currentColor" opacity="0.45" />
          <rect x="7.2" y="14.5" width="2.4" height="5.5" rx="0.6" fill="currentColor" opacity="0.45" />
          <rect x="13.4" y="4" width="2.4" height="5.5" rx="0.6" fill="currentColor" opacity="0.72" />
          <rect x="13.4" y="14.5" width="2.4" height="5.5" rx="0.6" fill="currentColor" opacity="0.72" />
          {/* Long piercing sabot dart */}
          <path
            d="M2.2 12H19.8"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path d="M22.2 12L17.2 8.6V15.4L22.2 12Z" fill="currentColor" />
          <path d="M2.5 9.8L5 12L2.5 14.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
        </svg>
      );

    /* Hyper-Burst: three stacked rapid-fire bullets with muzzle speed lines */
    case 'multishot_burst':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {/* Three closely stacked upward bullets */}
          <path d="M12 2.4C13.6 3.9 14.2 5.4 14.2 7.2H9.8C9.8 5.4 10.4 3.9 12 2.4Z" fill="currentColor" />
          <path d="M12 9.2C13.6 10.7 14.2 12.2 14.2 14H9.8C9.8 12.2 10.4 10.7 12 9.2Z" fill="currentColor" opacity="0.88" />
          <path d="M12 16C13.6 17.5 14.2 19 14.2 20.8H9.8C9.8 19 10.4 17.5 12 16Z" fill="currentColor" opacity="0.7" />
          {/* Rapid-fire muzzle lines */}
          <path
            d="M6 6.5V11M18 6.5V11M4.5 13.5V18.5M19.5 13.5V18.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.58"
          />
        </svg>
      );

    /* EMP Aura: concentric 360° shockwave rings with sharp center lightning bolt */
    case 'emp_shockwave':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="9.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeDasharray="4.5 2.5"
            opacity="0.6"
          />
          <circle
            cx="12"
            cy="12"
            r="6.2"
            stroke="currentColor"
            strokeWidth="1.7"
            opacity="0.85"
          />
          <path
            d="M13 6.2L8.6 12.6H12L10.8 17.8L15.4 11.4H12L13 6.2Z"
            fill="currentColor"
          />
        </svg>
      );

    /* Bio-Siphon: bio droplet with crisp + medical cross and upward healing chevron */
    case 'vampiric_siphon':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M11 3.4C11 3.4 5 10.2 5 14.5C5 17.9 7.7 20.6 11 20.6C14.3 20.6 17 17.9 17 14.5C17 10.2 11 3.4 11 3.4Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Crisp medical cross inside droplet */}
          <path
            d="M11 11.5V17.5M8 14.5H14"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* Upward healing chevron */}
          <path
            d="M16.2 7.8L18.8 5.2L21.4 7.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    /* AP Sabot: armored shield cracked down the middle by a sharp tungsten bullet tip */
    case 'ap_rounds':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {/* Left cracked shield half */}
          <path
            d="M9.6 4.2L4.2 6.2V11.8C4.2 15.8 6.8 18.8 10 20.4L8.8 14.5L10.2 11.2L9.6 4.2Z"
            fill="currentColor"
            fillOpacity="0.26"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Right cracked shield half */}
          <path
            d="M14.4 4.2L19.8 6.2V11.8C19.8 15.8 17.2 18.8 14 20.4L15.2 14.5L13.8 11.2L14.4 4.2Z"
            fill="currentColor"
            fillOpacity="0.26"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Tungsten sabot piercing right down the middle */}
          <path d="M12 2.2L14.1 7.2V16.8L12 21.6L9.9 16.8V7.2L12 2.2Z" fill="currentColor" />
        </svg>
      );

    /* Cryo Grenade: crisp 6-pointed frost crystal / snowflake with blast ring */
    case 'cryo_grenade':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="9.4"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeDasharray="3 3"
            opacity="0.45"
          />
          {/* 3 intersecting axes */}
          <path
            d="M12 3.2V20.8M4.4 7.6L19.6 16.4M19.6 7.6L4.4 16.4"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Frost barbs */}
          <path
            d="M9.8 5.2L12 7.2L14.2 5.2M9.8 18.8L12 16.8L14.2 18.8M5.2 10.6L7.6 9.5L6.8 7M18.8 13.4L16.4 14.5L17.2 17M17.2 7L16.4 9.5L18.8 10.6M6.8 17L7.6 14.5L5.2 13.4"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </svg>
      );

    /* Orbital Drone: top-down quad-rotor drone silhouette with targeting pulse */
    case 'orbital_drone':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {/* 4 Rotors */}
          <circle cx="5.8" cy="5.8" r="2.9" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="18.2" cy="5.8" r="2.9" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="5.8" cy="18.2" r="2.9" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="18.2" cy="18.2" r="2.9" stroke="currentColor" strokeWidth="1.8" />
          {/* X-frame arms */}
          <path
            d="M8 8L16 16M16 8L8 16"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Center tactical chassis */}
          <rect
            x="9.2"
            y="9.2"
            width="5.6"
            height="5.6"
            rx="1.2"
            fill="currentColor"
          />
          {/* Targeting pulse dot */}
          <circle cx="12" cy="12" r="1.1" fill="#0b0e0d" />
        </svg>
      );

    /* Adrenaline Stim: angled medical syringe injector with lightning bolt accent */
    case 'adrenaline_stim':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {/* Syringe body (45° angled) */}
          <path
            d="M14.8 4.4L19.6 9.2M17.2 6.8L15 9M12.2 6.6L17.4 11.8L10.4 18.8L5.2 13.6L12.2 6.6Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Fluid fill inside syringe */}
          <path d="M9.4 12.6L12.6 15.8L10.4 18L7.2 14.8L9.4 12.6Z" fill="currentColor" opacity="0.55" />
          {/* Needle */}
          <path d="M7.6 16.4L3.4 20.6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          {/* Lightning accent */}
          <path d="M18.6 13.5L15.6 17.5H18L17 21.2L20.4 16.8H18L18.6 13.5Z" fill="currentColor" />
        </svg>
      );

    /* Ricochet: sharp zig-zagging bullet trajectory bouncing off nodes with impact spark */
    case 'hp_ricochet':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {/* Zig-zag bounce trajectory */}
          <path
            d="M3.2 19L9.8 6.5L15.2 15.8L20.5 5.4"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Arrowhead at terminal bounce */}
          <path
            d="M17.1 5.7L20.7 5.1L21 8.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Bounce node 1 & impact spark */}
          <circle cx="9.8" cy="6.5" r="2.1" fill="currentColor" />
          <path
            d="M9.8 2.4V3.6M6.4 4.4L7.4 5.2M13.2 4.4L12.2 5.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Bounce node 2 */}
          <circle cx="15.2" cy="15.8" r="2.1" fill="currentColor" />
        </svg>
      );

    /* Drum Magazine: heavy tactical magazine silhouette with stacked rounds and + badge */
    case 'extended_mag':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {/* Curved tactical magazine body */}
          <path
            d="M6.2 4.5H13.2L12.6 12.2L14.8 19.5H6.8L5.2 12.2L6.2 4.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Stacked rounds inside mag */}
          <path
            d="M7.6 8.2H11.4M7.4 11.6H11.2M8.1 15.2H12.2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Bold + capacity badge */}
          <path
            d="M18.2 5.2V11.2M15.2 8.2H21.2"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </svg>
      );

    /* Reactive Flak: heavy tactical armored plate vest with chevron armor plates */
    case 'flak_vest':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {/* Plate carrier / vest silhouette */}
          <path
            d="M7.2 3.5H9.8L12 6.2L14.2 3.5H16.8L19.6 7.5V19.6C19.6 20.1 19.2 20.5 18.7 20.5H5.3C4.8 20.5 4.4 20.1 4.4 19.6V7.5L7.2 3.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Layered chevron reactive armor plates */}
          <path
            d="M7.8 10.4L12 13L16.2 10.4"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M7.8 14.8L12 17.4L16.2 14.8"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    /* Thermite Tracers: crisp stylized flame engulfing a speeding bullet */
    case 'incendiary_tracers':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {/* Outer flame */}
          <path
            d="M12.2 2.4C14.8 5.6 18.4 8.6 18.4 13.6C18.4 17.5 15.6 20.8 12 20.8C8.4 20.8 5.6 17.5 5.6 13.6C5.6 11.2 6.8 9.2 8.2 7.6C8.2 9.4 9.1 10.5 9.8 10.8C9.8 7.6 10.8 4.8 12.2 2.4Z"
            fill="currentColor"
            fillOpacity="0.26"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Inner speeding bullet core */}
          <path
            d="M12 9.5C13.3 11 13.8 12.5 13.8 14.4V17.4H10.2V14.4C10.2 12.5 10.7 11 12 9.5Z"
            fill="currentColor"
          />
        </svg>
      );

    /* IR Laser Targeter: precision optic crosshair reticle with bright 4-point crit star */
    case 'laser_targeter':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="7.6" stroke="currentColor" strokeWidth="1.8" opacity="0.82" />
          {/* 4 Cardinal crosshair ticks */}
          <path
            d="M12 2.2V5.8M12 18.2V21.8M2.2 12H5.8M18.2 12H21.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Bright 4-point critical star in center */}
          <path
            d="M12 7.4L13.3 10.7L16.6 12L13.3 13.3L12 16.6L10.7 13.3L7.4 12L10.7 10.7L12 7.4Z"
            fill="currentColor"
          />
        </svg>
      );
  }
};
