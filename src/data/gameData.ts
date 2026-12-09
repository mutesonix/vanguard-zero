import type {
  ActiveRunPerkState,
  AlienCodexEntry,
  ComputedOperatorStats,
  FieldPerkDefinition,
  GearCategory,
  GearItem,
  GearKind,
  GearTier,
  OperationMilestoneDef,
  OperatorDefinition,
  OperatorId,
  PassiveUpgrades,
  PlayerSaveData,
  TalentDefinition,
  TalentId,
  TalentLevels,
} from '../types/game';

export interface GearMetadata {
  kind: GearKind;
  category: GearCategory;
  code: string;
  name: string;
  shortName: string;
  role: string;
  description: string;
}

export const GEAR_META: Record<GearKind, GearMetadata> = {
  // ---- WEAPONS (8 — 6 Ranged + 2 Melee) ----
  pistol: {
    kind: 'pistol',
    category: 'weapon',
    code: 'M9-S',
    name: 'M9-S Service Pistol',
    shortName: 'SIDEARM',
    role: 'SEMI-AUTO',
    description: 'Standard issue 9mm sidearm.',
  },
  rifle: {
    kind: 'rifle',
    category: 'weapon',
    code: 'M41-V',
    name: 'M41-V Pulse Carbine',
    shortName: 'CARBINE',
    role: '3-RND BURST',
    description: 'Balanced 3-round burst tactical carbine.',
  },
  shotgun: {
    kind: 'shotgun',
    category: 'weapon',
    code: 'M890-B',
    name: 'M890 Breacher',
    shortName: 'SHOTGUN',
    role: '6-PELLET CQB',
    description: 'Heavy scattergun with CQB knockback.',
  },
  railgun: {
    kind: 'railgun',
    category: 'weapon',
    code: 'XM-7K',
    name: 'XM-7 Railgun',
    shortName: 'RAILGUN',
    role: 'PIERCE · 65% AP',
    description: 'Electromagnetic slug punch-through.',
  },
  smg: {
    kind: 'smg',
    category: 'weapon',
    code: 'MP-9X',
    name: 'MP-9X Vector SMG',
    shortName: 'VECTOR SMG',
    role: 'RAPID FIRE',
    description: 'Blistering high-ROF submachine gun.',
  },
  sniper: {
    kind: 'sniper',
    category: 'weapon',
    code: 'M200-K',
    name: 'M200-K Anti-Materiel',
    shortName: 'SNIPER',
    role: 'HIGH CRIT · PIERCE',
    description: 'Long-range precision armor breaker.',
  },
  vibro_blade: {
    kind: 'vibro_blade',
    category: 'weapon',
    code: 'VB-4',
    name: 'VB-4 Vibro-Katana',
    shortName: 'VIBRO-BLADE',
    role: 'MELEE · FAST CLEAVE',
    description: 'High-frequency tactical blade. Sweeps all close hostiles with zero reload.',
  },
  breach_axe: {
    kind: 'breach_axe',
    category: 'weapon',
    code: 'AX-9',
    name: 'AX-9 Kinetic Axe',
    shortName: 'BREACH AXE',
    role: 'MELEE · HEAVY SLAM',
    description: 'Powered breaching axe with massive 165° cleave and armor-shredding knockback.',
  },

  // ---- ARMOR (3) ----
  exo_plate: {
    kind: 'exo_plate',
    category: 'armor',
    code: 'CR-4',
    name: 'Ceramite Exo-Plate',
    shortName: 'EXO-PLATE',
    role: '+HP · +ARMOR',
    description: 'Composite ceramic chest plate carrier.',
  },
  stealth_vest: {
    kind: 'stealth_vest',
    category: 'armor',
    code: 'GH-2',
    name: 'Ghost Stealth Vest',
    shortName: 'STEALTH VEST',
    role: '+HP · +DODGE',
    description: 'Lightweight weave boosting evasion & speed.',
  },
  juggernaut_rig: {
    kind: 'juggernaut_rig',
    category: 'armor',
    code: 'TN-9',
    name: 'Titan Reactive Rig',
    shortName: 'TITAN RIG',
    role: 'HEAVY HP · ARMOR',
    description: 'Heavy reactive plating for maximum survivability.',
  },

  // ---- HELMET (2) ----
  tac_helmet: {
    kind: 'tac_helmet',
    category: 'helmet',
    code: 'FH-1',
    name: 'FAST Ballistic Helmet',
    shortName: 'HELMET',
    role: '+HP · +CRIT DMG',
    description: 'Reinforced helmet with ballistic visor.',
  },
  nvg_visor: {
    kind: 'nvg_visor',
    category: 'helmet',
    code: 'GPNVG',
    name: 'Quad-NVG Optics',
    shortName: 'QUAD-NVG',
    role: '+CRIT · +RANGE',
    description: 'Panoramic thermal optics for lock-on precision.',
  },

  // ---- SUPPORT (3) ----
  drone: {
    kind: 'drone',
    category: 'support',
    code: 'MQ-9X',
    name: 'MQ-9X Recon Drone',
    shortName: 'DRONE',
    role: 'AUTO TURRET',
    description: 'Hovering fire-support quad-rotor.',
  },
  medkit: {
    kind: 'medkit',
    category: 'support',
    code: 'IFAK-7',
    name: 'Combat Trauma Kit',
    shortName: 'MED-KIT',
    role: 'HEAL · AUTO-STIM',
    description: 'Restores HP between waves and at low HP.',
  },
  cryo_module: {
    kind: 'cryo_module',
    category: 'support',
    code: 'CRYO-3',
    name: 'Cryo Core Module',
    shortName: 'CRYO CORE',
    role: 'SLOW · +HEAL',
    description: 'Emits chilling field slowing close hostiles.',
  },

  // ---- CHIP / OPTICS (2) ----
  ap_chip: {
    kind: 'ap_chip',
    category: 'chip',
    code: 'DU-C1',
    name: 'DU Ballistics Chip',
    shortName: 'AP CHIP',
    role: '+AP · +DMG',
    description: 'Fire-control chip boosting armor penetration.',
  },
  overclock_chip: {
    kind: 'overclock_chip',
    category: 'chip',
    code: 'OC-X4',
    name: 'Overclock CPU',
    shortName: 'OVERCLOCK',
    role: '+ROF · +RELOAD',
    description: 'Accelerates fire rate and reload cycling.',
  },

  // ---- BOOTS (2) ----
  combat_boots: {
    kind: 'combat_boots',
    category: 'boots',
    code: 'EX-B1',
    name: 'Exo-Stride Boots',
    shortName: 'EXO BOOTS',
    role: '+SPEED · +DODGE',
    description: 'Servo-assisted treads for agile kiting.',
  },
  magnetic_boots: {
    kind: 'magnetic_boots',
    category: 'boots',
    code: 'MG-B5',
    name: 'Mag-Lock Greaves',
    shortName: 'MAG GREAVES',
    role: '+ARMOR · +HP',
    description: 'Armored greaves anchoring heavy fire.',
  },
};

export interface TierStyle {
  tier: GearTier;
  mkLabel: string;
  rarityName: string;
  wearTag: string;
  borderColor: string;
  bgTint: string;
  badgeBg: string;
  textColor: string;
  statMult: number;
}

// Archero-inspired rarity palette (Gray -> Green -> Blue -> Purple -> Gold)
export const TIER_STYLES: Record<GearTier, TierStyle> = {
  1: {
    tier: 1,
    mkLabel: 'MK-I',
    rarityName: 'COMMON',
    wearTag: 'COMMON',
    borderColor: '#667075',
    bgTint: 'rgba(102, 112, 117, 0.18)',
    badgeBg: '#32383b',
    textColor: '#c8d0cc',
    statMult: 1.0,
  },
  2: {
    tier: 2,
    mkLabel: 'MK-II',
    rarityName: 'GREAT',
    wearTag: 'GREAT',
    borderColor: '#5ea84f',
    bgTint: 'rgba(94, 168, 79, 0.2)',
    badgeBg: '#24401f',
    textColor: '#8ee07b',
    statMult: 1.32,
  },
  3: {
    tier: 3,
    mkLabel: 'MK-III',
    rarityName: 'RARE',
    wearTag: 'RARE',
    borderColor: '#3d90cf',
    bgTint: 'rgba(61, 144, 207, 0.22)',
    badgeBg: '#173852',
    textColor: '#7ec8ff',
    statMult: 1.72,
  },
  4: {
    tier: 4,
    mkLabel: 'MK-IV',
    rarityName: 'EPIC',
    wearTag: 'EPIC',
    borderColor: '#9c5ce6',
    bgTint: 'rgba(156, 92, 230, 0.24)',
    badgeBg: '#381e59',
    textColor: '#cfa3ff',
    statMult: 2.25,
  },
  5: {
    tier: 5,
    mkLabel: 'MK-V',
    rarityName: 'LEGEND',
    wearTag: 'LEGEND',
    borderColor: '#e3b330',
    bgTint: 'rgba(227, 179, 48, 0.26)',
    badgeBg: '#4d3a0d',
    textColor: '#ffd966',
    statMult: 2.95,
  },
};

export const OPERATORS: OperatorDefinition[] = [
  {
    id: 'vanguard',
    callsign: 'VANGUARD-1',
    role: 'ASSAULT',
    portraitPath: '/assets/lobby-operator-snow.jpg',
    cutoutPath: '/assets/operators/vanguard_cutout.png',
    traitName: 'LINEBREAKER',
    traitSummary: '+6% DMG · Balanced Spec-Ops',
    accentColor: '#c9df42',
    damageMult: 1.06,
    hpMult: 1.0,
    fireRateMult: 1.0,
    moveSpeedMult: 1.0,
    critBonus: 0,
    armorPenBonus: 0,
    flatArmorBonus: 0,
    ultimateName: 'OVERDRIVE',
    ultimateSummary: '+50% ROF · +35% SPD · Instant Reload (5s)',
    ultimateCooldown: 75,
  },
  {
    id: 'ghost',
    callsign: 'GHOST-6',
    role: 'RECON',
    portraitPath: '/assets/operators/ghost.jpg',
    cutoutPath: '/assets/operators/ghost_cutout.png',
    traitName: 'SHADOW OPTICS',
    traitSummary: '+12% CRIT · +10% SPEED',
    costCredits: 1200,
    costGems: 350,
    accentColor: '#7ec8ff',
    damageMult: 1.04,
    hpMult: 0.94,
    fireRateMult: 1.05,
    moveSpeedMult: 1.1,
    critBonus: 0.12,
    armorPenBonus: 0.05,
    flatArmorBonus: 0,
    ultimateName: 'PHANTOM',
    ultimateSummary: '+45% CRIT · +40% DODGE · Cryo Flash (5s)',
    ultimateCooldown: 80,
  },
  {
    id: 'ironclad',
    callsign: 'IRONCLAD',
    role: 'BREACHER',
    portraitPath: '/assets/operators/ironclad.jpg',
    cutoutPath: '/assets/operators/ironclad_cutout.png',
    traitName: 'EXO-BASTION',
    traitSummary: '+30% HP · +5 ARMOR',
    costCredits: 2400,
    costGems: 680,
    accentColor: '#cfa3ff',
    damageMult: 1.05,
    hpMult: 1.3,
    fireRateMult: 0.98,
    moveSpeedMult: 0.96,
    critBonus: 0,
    armorPenBonus: 0.08,
    flatArmorBonus: 5,
    ultimateName: 'AEGIS SLAM',
    ultimateSummary: '+20% HP Heal · Shield · 175px Shockwave',
    ultimateCooldown: 85,
  },
  {
    id: 'valkyrie',
    callsign: 'VALKYRIE-X',
    role: 'COMMANDER',
    portraitPath: '/assets/operators/valkyrie.jpg',
    cutoutPath: '/assets/operators/valkyrie_cutout.png',
    traitName: 'APEX OVERDRIVE',
    traitSummary: '+18% ROF · +15% AP · START +1 PERK',
    costGems: 1100,
    accentColor: '#ffd966',
    damageMult: 1.12,
    hpMult: 1.1,
    fireRateMult: 1.18,
    moveSpeedMult: 1.06,
    critBonus: 0.08,
    armorPenBonus: 0.15,
    flatArmorBonus: 2,
    startsWithFreePerk: true,
    ultimateName: 'APEX SALVO',
    ultimateSummary: '3× Laser-Guided JDAM Airstrikes + +30% DMG',
    ultimateCooldown: 90,
  },
];

export function getOperatorDef(id: OperatorId): OperatorDefinition {
  return OPERATORS.find((op) => op.id === id) ?? OPERATORS[0];
}

export const TALENT_DEFS: TalentDefinition[] = [
  { id: 'strength', name: 'STRENGTH', shortStat: '+5 DMG', maxLevel: 15, accent: '#e37364' },
  { id: 'vitality', name: 'VITALITY', shortStat: '+22 HP', maxLevel: 15, accent: '#8ee07b' },
  { id: 'recover', name: 'RECOVER', shortStat: '+6 WAVE HEAL', maxLevel: 12, accent: '#62d497' },
  { id: 'iron_bulwark', name: 'BULWARK', shortStat: '+1.5 ARMOR', maxLevel: 12, accent: '#7ec8ff' },
  { id: 'agile', name: 'AGILE', shortStat: '+2.5% ROF', maxLevel: 15, accent: '#c9df42' },
  { id: 'precision', name: 'PRECISION', shortStat: '+2% CRIT', maxLevel: 15, accent: '#ffd966' },
  { id: 'armor_pierce', name: 'PENETRATOR', shortStat: '+3% AP', maxLevel: 12, accent: '#cfa3ff' },
  { id: 'gear_mastery', name: 'ENHANCE', shortStat: '+4% GEAR', maxLevel: 12, accent: '#f5a742' },
  { id: 'combat_insight', name: 'EVASION', shortStat: '+1.5% DODGE', maxLevel: 10, accent: '#6ee7ff' },
];

export function createDefaultTalents(): TalentLevels {
  return {
    strength: 0,
    vitality: 0,
    recover: 0,
    iron_bulwark: 0,
    agile: 0,
    precision: 0,
    armor_pierce: 0,
    gear_mastery: 0,
    combat_insight: 0,
  };
}

export function getTalentRollCost(totalUpgrades: number): number {
  return Math.round(60 + totalUpgrades * 45 + Math.pow(totalUpgrades, 1.42) * 10);
}

export function getTalentBonusLabel(id: TalentId, level: number): string {
  if (level <= 0) return 'LOCKED';
  switch (id) {
    case 'strength':
      return `+${level * 5} DMG`;
    case 'vitality':
      return `+${level * 22} HP`;
    case 'recover':
      return `+${level * 6} HEAL`;
    case 'iron_bulwark':
      return `+${(level * 1.5).toFixed(level % 2 === 1 ? 1 : 0)} ARM`;
    case 'agile':
      return `+${(level * 2.5).toFixed(1)}% ROF`;
    case 'precision':
      return `+${level * 2}% CRIT`;
    case 'armor_pierce':
      return `+${level * 3}% AP`;
    case 'gear_mastery':
      return `+${level * 4}% GEAR`;
    case 'combat_insight':
      return `+${(level * 1.5).toFixed(1)}% DODGE`;
  }
}

export const SECTORS = [
  {
    id: 0,
    code: 'SEC-01',
    name: 'SNOW PERIMETER',
    mapUrl: '/assets/maps/sector_01_snow_perimeter.jpg',
    backdropUrl: '/assets/maps/sector_bg_01.jpg',
    unlockWave: 0,
  },
  {
    id: 1,
    code: 'SEC-02',
    name: 'FROZEN AIRFIELD',
    mapUrl: '/assets/maps/sector_02_snow_airfield.jpg',
    backdropUrl: '/assets/maps/sector_bg_02.jpg',
    unlockWave: 10,
  },
  {
    id: 2,
    code: 'SEC-03',
    name: 'BUNKER BREACH',
    mapUrl: '/assets/maps/sector_03_snow_bunker.jpg',
    backdropUrl: '/assets/maps/sector_bg_03.jpg',
    unlockWave: 20,
  },
] as const;

export function isSectorUnlocked(sectorId: number, highestWave: number): boolean {
  const sec = SECTORS[sectorId] ?? SECTORS[0];
  return highestWave >= sec.unlockWave;
}

export const ALIEN_CODEX: AlienCodexEntry[] = [
  {
    id: 'swarmer',
    code: 'XENO-01',
    name: 'Swarmer',
    classification: 'HOSTILE',
    threat: 'LOW',
    unlockWave: 1,
    imagePath: '/assets/codex/swarmer.jpg',
    accentColor: '#9bc47f',
    trait: 'Fast pack-rusher closing distance in numbers.',
    tacticalTip: 'Spread Volley or Melee cleave clears packs fast.',
  },
  {
    id: 'spitter',
    code: 'XENO-02',
    name: 'Acid Spitter',
    classification: 'HOSTILE',
    threat: 'MODERATE',
    unlockWave: 1,
    imagePath: '/assets/codex/spitter.jpg',
    accentColor: '#76e83f',
    trait: 'Lobs parabolic acid mortars leaving boiling corrosive pools.',
    tacticalTip: 'Keep moving when mortar reticles lock on your feet.',
  },
  {
    id: 'flanker',
    code: 'XENO-05',
    name: 'Agile Strider',
    classification: 'HOSTILE',
    threat: 'MODERATE',
    unlockWave: 1,
    imagePath: '/assets/codex/flanker.jpg',
    accentColor: '#c9df42',
    trait: 'Sprints diagonally to flank from blind angles.',
    tacticalTip: 'Watch the top-left radar for side-lane blips.',
  },
  {
    id: 'bomber',
    code: 'XENO-06',
    name: 'Bile Volatile',
    classification: 'HOSTILE',
    threat: 'HIGH',
    unlockWave: 2,
    imagePath: '/assets/codex/bomber.jpg',
    accentColor: '#ff7a24',
    trait: 'Explodes in a 72px AoE blast on contact or death.',
    tacticalTip: 'Snipe inside enemy packs to trigger chain explosions.',
  },
  {
    id: 'charger',
    code: 'XENO-03',
    name: 'Heavy Charger',
    classification: 'HOSTILE',
    threat: 'HIGH',
    unlockWave: 2,
    imagePath: '/assets/codex/charger.jpg',
    accentColor: '#e85a4a',
    trait: 'Telegraphs a red charge lane before bull-rushing.',
    tacticalTip: 'Sidestep perpendicular to its red lock-on beam.',
  },
  {
    id: 'shielder',
    code: 'XENO-07',
    name: 'Carapace Bulwark',
    classification: 'HOSTILE',
    threat: 'HIGH',
    unlockWave: 3,
    imagePath: '/assets/codex/shielder.jpg',
    accentColor: '#66d8ff',
    trait: 'Heavy frontal bio-shield blocks 50% damage from front ±65°.',
    tacticalTip: 'Use Railgun, Sniper, Breach Axe or AP Rounds (45%+ AP).',
  },
  {
    id: 'stalker',
    code: 'XENO-04',
    name: 'Pounce Stalker',
    classification: 'HOSTILE',
    threat: 'HIGH',
    unlockWave: 3,
    imagePath: '/assets/codex/stalker.jpg',
    accentColor: '#f5a742',
    trait: 'Crouches briefly before lunging across cover.',
    tacticalTip: 'Cryo Core or Cryo Grenades interrupt its lunge speed.',
  },
  {
    id: 'wraith',
    code: 'XENO-08',
    name: 'Phase Ravager',
    classification: 'HOSTILE',
    threat: 'EXTREME',
    unlockWave: 4,
    imagePath: '/assets/codex/wraith.jpg',
    accentColor: '#b266ff',
    trait: 'Blinks sideways/diagonally every ~3.2s leaving phase sparks.',
    tacticalTip: 'Tesla Arc Coil & APS Interceptor Pods lock onto blinks.',
  },
  {
    id: 'boss_matriarch',
    code: 'APEX-01',
    name: 'Hive Matriarch',
    classification: 'APEX BOSS',
    threat: 'EXTREME',
    unlockWave: 5,
    imagePath: '/assets/codex/boss_matriarch.jpg',
    accentColor: '#8cff1a',
    trait: 'Bio-artillery queen firing heavy acid barrages & summoning swarms.',
    tacticalTip: 'Stay in Archero Top view to weave between acid craters.',
  },
  {
    id: 'boss_juggernaut',
    code: 'APEX-02',
    name: 'Apex Juggernaut',
    classification: 'APEX BOSS',
    threat: 'EXTREME',
    unlockWave: 10,
    imagePath: '/assets/codex/boss_juggernaut.jpg',
    accentColor: '#ff4f42',
    trait: 'Crimson behemoth executing chained double charges + ground slams.',
    tacticalTip: 'Bait its first charge near cover, then punish after slam.',
  },
  {
    id: 'boss_overlord',
    code: 'APEX-03',
    name: 'Phase Overlord',
    classification: 'APEX BOSS',
    threat: 'EXTREME',
    unlockWave: 15,
    imagePath: '/assets/codex/boss_overlord.jpg',
    accentColor: '#b266ff',
    trait: 'Psionic monarch teleporting across sectors with 3-way mortar fans.',
    tacticalTip: 'Watch phase-blink arrivals and clear Wraith escorts fast.',
  },
];

export const FIELD_PERKS: FieldPerkDefinition[] = [
  {
    id: 'front_arrow',
    code: 'BAL-08',
    name: 'Twin-Linked Barrel',
    subtitle: 'DOUBLE SHOT',
    description: 'Fires +1 parallel supersonic round per shot.',
    maxStacks: 2,
    category: 'BALLISTICS',
    rarity: 'meta',
    weight: 0.38,
  },
  {
    id: 'diagonal_arrows',
    code: 'BAL-09',
    name: 'Flank-Spread Optics',
    subtitle: 'SPLIT VOLLEY',
    description: 'Adds +2 angled flanking tracers (±22°).',
    maxStacks: 2,
    category: 'BALLISTICS',
    rarity: 'meta',
    weight: 0.4,
  },
  {
    id: 'piercing_sabot',
    code: 'BAL-10',
    name: 'DU Over-Penetrator',
    subtitle: 'PIERCING ROUNDS',
    description: 'Rounds pierce +2 additional insectoids.',
    maxStacks: 3,
    category: 'BALLISTICS',
    rarity: 'rare',
    weight: 0.65,
  },
  {
    id: 'multishot_burst',
    code: 'BAL-11',
    name: 'Hyper-Burst Seer',
    subtitle: 'EXTRA VOLLEY',
    description: '+1 extra follow-up shot per volley.',
    maxStacks: 2,
    category: 'BALLISTICS',
    rarity: 'meta',
    weight: 0.36,
  },
  {
    id: 'chain_tesla',
    code: 'ORD-09',
    name: 'Tesla Arc Coil',
    subtitle: 'CHAIN LIGHTNING',
    description: 'Hits arc jagged high-voltage lightning to 2 nearby bugs.',
    maxStacks: 3,
    category: 'ORDNANCE',
    rarity: 'meta',
    weight: 0.42,
  },
  {
    id: 'blade_orbit',
    code: 'SUP-04',
    name: 'APS Interceptor Pods',
    subtitle: 'ORBITING GUARD PODS',
    description: 'Deploys armored perimeter pods zapping close hostiles.',
    maxStacks: 3,
    category: 'SUPPORT',
    rarity: 'meta',
    weight: 0.42,
  },
  {
    id: 'meteor_strike',
    code: 'ORD-10',
    name: 'JDAM Airstrike',
    subtitle: 'PRECISION ORDNANCE',
    description: 'Laser-guides 105mm airstrike missiles onto dense packs.',
    maxStacks: 3,
    category: 'ORDNANCE',
    rarity: 'meta',
    weight: 0.4,
  },
  {
    id: 'plasma_nova',
    code: 'ORD-11',
    name: 'Shrapnel Nova',
    subtitle: 'KILL DETONATION',
    description: 'Hostile kills trigger an explosive plasma shrapnel burst.',
    maxStacks: 3,
    category: 'ORDNANCE',
    rarity: 'rare',
    weight: 0.62,
  },
  {
    id: 'emp_shockwave',
    code: 'ORD-08',
    name: 'Tactical EMP Aura',
    subtitle: 'CLOSE-RANGE PULSE',
    description: '360° EMP shockwave staggers nearby bugs.',
    maxStacks: 3,
    category: 'ORDNANCE',
  },
  {
    id: 'vampiric_siphon',
    code: 'MED-05',
    name: 'Bio-Siphon Nanites',
    subtitle: 'KILL RECOVERY',
    description: 'Kills have a chance to restore +3 HP.',
    maxStacks: 3,
    category: 'SURVIVAL',
  },
  {
    id: 'ap_rounds',
    code: 'ORD-01',
    name: 'AP Sabot Rounds',
    subtitle: 'ARMOR PIERCING',
    description: '+35% Armor Pen & +12% ballistic DMG.',
    maxStacks: 3,
    category: 'BALLISTICS',
  },
  {
    id: 'cryo_grenade',
    code: 'ORD-04',
    name: 'Cryo Grenade Launcher',
    subtitle: 'UNDERBARREL AOE',
    description: 'Launches cryo canister slowing bugs in AOE.',
    maxStacks: 3,
    category: 'ORDNANCE',
  },
  {
    id: 'orbital_drone',
    code: 'SUP-02',
    name: 'Orbital Recon Drone',
    subtitle: 'CLOSE AIR SUPPORT',
    description: 'Deploys orbiting autonomous gun-drone.',
    maxStacks: 3,
    category: 'SUPPORT',
  },
  {
    id: 'adrenaline_stim',
    code: 'MED-03',
    name: 'Adrenaline Stim',
    subtitle: 'COMBAT INJECTOR',
    description: '+22% ROF, +10% Speed & heals 25% HP.',
    maxStacks: 3,
    category: 'SURVIVAL',
  },
  {
    id: 'hp_ricochet',
    code: 'BAL-05',
    name: 'Hollow-Point Ricochet',
    subtitle: 'SHRAPNEL BOUNCE',
    description: 'Rounds bounce to +1 nearby target (65% DMG).',
    maxStacks: 3,
    category: 'BALLISTICS',
    rarity: 'meta',
    weight: 0.42,
  },
  {
    id: 'extended_mag',
    code: 'BAL-02',
    name: 'Drum Magazine',
    subtitle: 'SUSTAINED FIRE',
    description: '+40% Mag Size & 22% faster reload.',
    maxStacks: 3,
    category: 'BALLISTICS',
  },
  {
    id: 'flak_vest',
    code: 'DEF-01',
    name: 'Reactive Flak Plating',
    subtitle: 'DAMAGE MITIGATION',
    description: '+30% Max HP, +4 Armor & heals 30% HP.',
    maxStacks: 3,
    category: 'SURVIVAL',
  },
  {
    id: 'incendiary_tracers',
    code: 'ORD-07',
    name: 'Thermite Tracers',
    subtitle: 'BURN DAMAGE',
    description: 'Rounds ignite insectoids over 3 seconds.',
    maxStacks: 3,
    category: 'ORDNANCE',
  },
  {
    id: 'laser_targeter',
    code: 'OPT-09',
    name: 'IR Laser Targeter',
    subtitle: 'PRECISION OPTICS',
    description: '+14% Crit Chance & +35% Crit DMG.',
    maxStacks: 3,
    category: 'BALLISTICS',
  },
];

export interface PassiveUpgradeDef {
  key: keyof PassiveUpgrades;
  code: string;
  name: string;
  shortLabel: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  effectPerLevel: string;
}

export const PASSIVE_UPGRADE_DEFS: PassiveUpgradeDef[] = [
  { key: 'hp', code: 'COND-01', name: 'Ballistic Conditioning', shortLabel: 'MAX HP', maxLevel: 25, baseCost: 70, costStep: 55, effectPerLevel: '+16 HP / LVL' },
  { key: 'fireRate', code: 'TRIG-02', name: 'Trigger Discipline', shortLabel: 'FIRE RATE', maxLevel: 25, baseCost: 85, costStep: 65, effectPerLevel: '+3.5% ROF / LVL' },
  { key: 'armorPen', code: 'DU-03', name: 'DU Penetrator Core', shortLabel: 'ARMOR PEN', maxLevel: 25, baseCost: 95, costStep: 70, effectPerLevel: '+3.5% AP / LVL' },
  { key: 'critChance', code: 'OPT-04', name: 'Optics Calibration', shortLabel: 'CRIT RATE', maxLevel: 25, baseCost: 90, costStep: 65, effectPerLevel: '+2.2% CRIT / LVL' },
];

export const OPERATION_MILESTONES: OperationMilestoneDef[] = [
  { id: 'ms_wave_1', code: 'OP-01', title: 'Clear Wave 1', requirementType: 'wave', target: 1, rewardCredits: 100, rewardParts: 18, rewardGems: 40, rewardGear: { kind: 'exo_plate', tier: 1 } },
  { id: 'ms_kills_60', code: 'OP-02', title: '60 Eliminations', requirementType: 'kills', target: 60, rewardCredits: 140, rewardParts: 25, rewardGems: 50, rewardGear: { kind: 'rifle', tier: 1 } },
  { id: 'ms_wave_3', code: 'OP-03', title: 'Clear Wave 3', requirementType: 'wave', target: 3, rewardCredits: 180, rewardParts: 35, rewardGems: 80, rewardGear: { kind: 'tac_helmet', tier: 1 } },
  { id: 'ms_wave_5', code: 'OP-04', title: 'Defeat Brood Mother (W-5)', requirementType: 'wave', target: 5, rewardCredits: 320, rewardParts: 60, rewardGems: 150, rewardGear: { kind: 'smg', tier: 2 } },
  { id: 'ms_kills_250', code: 'OP-05', title: '250 Eliminations', requirementType: 'kills', target: 250, rewardCredits: 280, rewardParts: 55, rewardGems: 120, rewardGear: { kind: 'drone', tier: 2 } },
  { id: 'ms_wave_8', code: 'OP-06', title: 'Clear Wave 8', requirementType: 'wave', target: 8, rewardCredits: 450, rewardParts: 90, rewardGems: 200, rewardGear: { kind: 'sniper', tier: 2 } },
  { id: 'ms_wave_10', code: 'OP-07', title: 'Clear Wave 10', requirementType: 'wave', target: 10, rewardCredits: 700, rewardParts: 140, rewardGems: 350, rewardGear: { kind: 'railgun', tier: 3 } },
];

export function getGearMaxLevel(tier: GearTier): number {
  return tier * 10;
}

export function getGearLevel(item: GearItem): number {
  return Math.max(1, Math.min(getGearMaxLevel(item.tier), Math.floor(item.level ?? 1)));
}

export function getGearLevelMult(item: GearItem): number {
  const lvl = getGearLevel(item);
  return 1 + (lvl - 1) * 0.045;
}

export function getGearUpgradeCost(item: GearItem): { credits: number; parts: number } {
  const lvl = getGearLevel(item);
  const credits = Math.round(30 + lvl * 22 + Math.pow(lvl, 1.38) * 6 + (item.tier - 1) * 20);
  const parts = Math.round(4 + lvl * 2.4 + (item.tier - 1) * 3);
  return { credits, parts };
}

export function getPassiveCost(def: PassiveUpgradeDef, currentLevel: number): number {
  return Math.round(def.baseCost + currentLevel * def.costStep + Math.pow(currentLevel, 1.48) * 14);
}

export function getOperatorXpForLevel(level: number): number {
  return 110 + (level - 1) * 95;
}

export function createGearItem(kind: GearKind, tier: GearTier = 1, level = 1): GearItem {
  const rand = Math.random().toString(36).slice(2, 8);
  return {
    id: `${kind}_${tier}_${Date.now().toString(36)}_${rand}`,
    kind,
    tier,
    level: Math.max(1, Math.min(getGearMaxLevel(tier), Math.floor(level))),
  };
}

export function createDefaultSaveData(): PlayerSaveData {
  const starterPistol = createGearItem('pistol', 1, 1);
  const inv: (GearItem | null)[] = Array(15).fill(null);

  return {
    version: 3,
    operatorLevel: 1,
    operatorXp: 0,
    credits: 60,
    gems: 80,
    parts: 8,
    obsidianPity: 0,
    selectedOperator: 'vanguard',
    unlockedOperators: ['vanguard'],
    selectedSector: 0,
    purchasedPacks: [],
    claimedMilestones: [],
    highestWave: 0,
    totalKills: 0,
    totalRuns: 0,
    passives: { hp: 0, fireRate: 0, armorPen: 0, critChance: 0 },
    talents: createDefaultTalents(),
    talentUpgradeCount: 0,
    equipped: {
      weapon: starterPistol,
      armor: null,
      helmet: null,
      support: null,
      chip: null,
      boots: null,
    },
    inventory: inv,
    soundEnabled: true,
    cameraMode: 'tactical',
    graphicsQuality: 'high',
    renderStyle: 'pixel',
    language: 'en',
    difficultyMode: 'normal',
    loginStreak: 1,
    lastLoginDate: '',
    claimedStreakDate: '',
    lastFreeCrateAt: 0,
    dailyDate: '',
    dailyKills: 0,
    dailyWaves: 0,
    dailyCrates: 0,
    dailyClaimedIds: [],
    dailyChallengeClearedDate: '',
    updatedAt: new Date().toISOString(),
  };
}

export function getGearStatSummary(item: GearItem): string {
  const mult = TIER_STYLES[item.tier].statMult * getGearLevelMult(item);
  const lvl = getGearLevel(item);
  switch (item.kind) {
    case 'pistol':
      return `DMG ${Math.round(15 * mult)} · SEMI`;
    case 'rifle':
      return `DMG ${Math.round(17 * mult)}×3 · BURST`;
    case 'shotgun':
      return `DMG ${Math.round(10.5 * mult)}×6 · CQB`;
    case 'railgun':
      return `DMG ${Math.round(46 * mult)} · AP 65%`;
    case 'smg':
      return `DMG ${Math.round(11 * mult)} · ULTRA ROF`;
    case 'sniper':
      return `DMG ${Math.round(58 * mult)} · +22% CRIT`;
    case 'vibro_blade':
      return `MELEE ${Math.round(32 * mult)} · 135° CLEAVE`;
    case 'breach_axe':
      return `MELEE ${Math.round(56 * mult)} · 165° SLAM`;
    case 'exo_plate':
      return `+${Math.round(42 * mult)} HP · +${Math.round(2 + item.tier * 2 + Math.floor(lvl / 4))} ARM`;
    case 'stealth_vest':
      return `+${Math.round(30 * mult)} HP · +${Math.round(4 + item.tier * 2)}% DODGE`;
    case 'juggernaut_rig':
      return `+${Math.round(62 * mult)} HP · +${Math.round(4 + item.tier * 2.5)} ARM`;
    case 'tac_helmet':
      return `+${Math.round(24 * mult)} HP · +${Math.round(12 + item.tier * 6)}% CRIT DMG`;
    case 'nvg_visor':
      return `+${Math.round(4 + item.tier * 2.5)}% CRIT · +${Math.round(18 + item.tier * 8)} RNG`;
    case 'drone':
      return `TURRET · ${Math.round(11 * mult)} DMG`;
    case 'medkit':
      return `+${Math.round(13 * mult)} WAVE HEAL`;
    case 'cryo_module':
      return `CRYO SLOW · +${Math.round(8 * mult)} HEAL`;
    case 'ap_chip':
      return `+${Math.round(7 + item.tier * 4)}% AP · +${Math.round(5 * mult)} DMG`;
    case 'overclock_chip':
      return `+${Math.round(6 + item.tier * 3.5)}% ROF · -${Math.round(6 + item.tier * 3)}% RLD`;
    case 'combat_boots':
      return `+${Math.round(6 + item.tier * 3)}% SPD · +${Math.round(3 + item.tier * 2)}% DODGE`;
    case 'magnetic_boots':
      return `+${Math.round(20 * mult)} HP · +${Math.round(2 + item.tier * 1.5)} ARM`;
  }
}

export interface DailyQuestDef {
  id: 'daily_kills' | 'daily_waves' | 'daily_crates';
  title: string;
  target: number;
  rewardCredits: number;
  rewardGems: number;
  rewardParts: number;
}

export const DAILY_QUEST_DEFS: DailyQuestDef[] = [
  { id: 'daily_kills', title: 'ELIMINATE 40 XENOS', target: 40, rewardCredits: 120, rewardGems: 25, rewardParts: 10 },
  { id: 'daily_waves', title: 'CLEAR 5 WAVES', target: 5, rewardCredits: 140, rewardGems: 35, rewardParts: 14 },
  { id: 'daily_crates', title: 'OPEN 2 SUPPLY CRATES', target: 2, rewardCredits: 100, rewardGems: 30, rewardParts: 12 },
];

export interface LoginStreakRewardDef {
  day: number;
  credits: number;
  gems: number;
  parts: number;
  bonusGear?: { kind: GearKind; tier: GearTier };
}

export const LOGIN_STREAK_REWARDS: LoginStreakRewardDef[] = [
  { day: 1, credits: 80, gems: 30, parts: 8 },
  { day: 2, credits: 120, gems: 45, parts: 12 },
  { day: 3, credits: 160, gems: 60, parts: 16, bonusGear: { kind: 'smg', tier: 2 } },
  { day: 4, credits: 220, gems: 80, parts: 20 },
  { day: 5, credits: 280, gems: 110, parts: 26, bonusGear: { kind: 'stealth_vest', tier: 2 } },
  { day: 6, credits: 360, gems: 150, parts: 34 },
  { day: 7, credits: 500, gems: 250, parts: 50, bonusGear: { kind: 'vibro_blade', tier: 3 } },
];

export interface SetBonusResult {
  labels: string[];
  dmgBonusMult: number;
  hpBonusMult: number;
  rofBonusMult: number;
  critBonus: number;
  dodgeBonus: number;
  armorBonus: number;
}

export function computeActiveSetBonuses(save: PlayerSaveData): SetBonusResult {
  const eq = save.equipped;
  const labels: string[] = [];
  let dmgBonusMult = 1.0;
  let hpBonusMult = 1.0;
  let rofBonusMult = 1.0;
  let critBonus = 0;
  let dodgeBonus = 0;
  let armorBonus = 0;

  // Named Gear Sets (2+ matching pieces)
  if (
    eq.armor?.kind === 'stealth_vest' &&
    (eq.helmet?.kind === 'nvg_visor' || eq.boots?.kind === 'combat_boots')
  ) {
    labels.push('SHADOW SET (+8% CRIT/DODGE)');
    critBonus += 0.08;
    dodgeBonus += 0.08;
  }

  if (
    eq.armor?.kind === 'juggernaut_rig' &&
    (eq.helmet?.kind === 'tac_helmet' || eq.boots?.kind === 'magnetic_boots')
  ) {
    labels.push('TITAN SET (+15% HP · +6 ARM)');
    hpBonusMult += 0.15;
    armorBonus += 6;
  }

  if (
    eq.armor?.kind === 'exo_plate' &&
    (eq.chip?.kind === 'ap_chip' || eq.chip?.kind === 'overclock_chip')
  ) {
    labels.push('VANGUARD SET (+12% DMG · +10% ROF)');
    dmgBonusMult += 0.12;
    rofBonusMult += 0.1;
  }

  // Tier Resonance across all 6 slots
  const slots = [eq.weapon, eq.armor, eq.helmet, eq.support, eq.chip, eq.boots];
  if (slots.every(Boolean)) {
    const minTier = Math.min(...slots.map((s) => s!.tier));
    if (minTier >= 4) {
      labels.push('EPIC RESONANCE (+25% ALL)');
      dmgBonusMult += 0.25;
      hpBonusMult += 0.25;
    } else if (minTier >= 3) {
      labels.push('RARE RESONANCE (+15% ALL)');
      dmgBonusMult += 0.15;
      hpBonusMult += 0.15;
    } else if (minTier >= 2) {
      labels.push('GREAT RESONANCE (+8% ALL)');
      dmgBonusMult += 0.08;
      hpBonusMult += 0.08;
    }
  }

  return { labels, dmgBonusMult, hpBonusMult, rofBonusMult, critBonus, dodgeBonus, armorBonus };
}

export function computeOperatorStats(
  save: PlayerSaveData,
  perks?: ActiveRunPerkState
): ComputedOperatorStats {
  const op = getOperatorDef(save.selectedOperator ?? 'vanguard');
  const talents = save.talents ?? createDefaultTalents();
  const gearMasteryMult = 1 + (talents.gear_mastery ?? 0) * 0.04;

  const weapon = save.equipped.weapon;
  const weaponKind: ComputedOperatorStats['weaponKind'] =
    weapon &&
    (weapon.kind === 'pistol' ||
      weapon.kind === 'rifle' ||
      weapon.kind === 'shotgun' ||
      weapon.kind === 'railgun' ||
      weapon.kind === 'smg' ||
      weapon.kind === 'sniper' ||
      weapon.kind === 'vibro_blade' ||
      weapon.kind === 'breach_axe')
      ? weapon.kind
      : 'pistol';
  const isMelee = weaponKind === 'vibro_blade' || weaponKind === 'breach_axe';
  let meleeArcRad = 0;
  const weaponTier: GearTier = weapon ? weapon.tier : 1;
  const weaponLevel = weapon ? getGearLevel(weapon) : 1;
  const wMult =
    TIER_STYLES[weaponTier].statMult * (weapon ? getGearLevelMult(weapon) : 1) * gearMasteryMult;

  const armor = save.equipped.armor;
  const armorMult = armor
    ? TIER_STYLES[armor.tier].statMult * getGearLevelMult(armor) * gearMasteryMult
    : 0;

  const helmet = save.equipped.helmet;
  const helmetMult = helmet
    ? TIER_STYLES[helmet.tier].statMult * getGearLevelMult(helmet) * gearMasteryMult
    : 0;

  const support = save.equipped.support;
  const droneTier: GearTier | 0 = support?.kind === 'drone' ? support.tier : 0;
  const droneLevel = support?.kind === 'drone' ? getGearLevel(support) : 1;
  const medkitTier: GearTier | 0 = support?.kind === 'medkit' ? support.tier : 0;
  const medkitLevel = support?.kind === 'medkit' ? getGearLevel(support) : 1;
  const cryoModuleTier: GearTier | 0 = support?.kind === 'cryo_module' ? support.tier : 0;

  const chip = save.equipped.chip;
  const chipMult = chip
    ? TIER_STYLES[chip.tier].statMult * getGearLevelMult(chip) * gearMasteryMult
    : 0;

  const boots = save.equipped.boots;
  const bootsMult = boots
    ? TIER_STYLES[boots.tier].statMult * getGearLevelMult(boots) * gearMasteryMult
    : 0;

  const p = perks?.stacks ?? {};
  const apStacks = p.ap_rounds ?? 0;
  const stimStacks = p.adrenaline_stim ?? 0;
  const magStacks = p.extended_mag ?? 0;
  const flakStacks = p.flak_vest ?? 0;
  const laserStacks = p.laser_targeter ?? 0;
  const frontStacks = p.front_arrow ?? 0;
  const multiStacks = p.multishot_burst ?? 0;

  // Base weapon templates (6 distinct weapons)
  let baseDamage = 15;
  let fireRate = 2.35;
  let burstCount = 1;
  let burstInterval = 0.085;
  let magSize = 12;
  let reloadTime = 1.35;
  let range = 260;
  let projectileSpeed = 2400;
  let pellets = 1;
  let spreadRad = 0.05;
  let baseArmorPen = 0.08;
  let weaponCritBonus = 0;

  if (weaponKind === 'rifle') {
    baseDamage = 17;
    fireRate = 2.45;
    burstCount = 3;
    burstInterval = 0.068;
    magSize = 24;
    reloadTime = 1.5;
    range = 295;
    projectileSpeed = 2800;
    pellets = 1;
    spreadRad = 0.045;
    baseArmorPen = 0.12;
  } else if (weaponKind === 'shotgun') {
    baseDamage = 10.5;
    fireRate = 1.18;
    burstCount = 1;
    burstInterval = 0.06;
    magSize = 8;
    reloadTime = 1.8;
    range = 220;
    projectileSpeed = 2400;
    pellets = 6;
    spreadRad = 0.28;
    baseArmorPen = 0.1;
  } else if (weaponKind === 'railgun') {
    baseDamage = 46;
    fireRate = 0.88;
    burstCount = 1;
    burstInterval = 0.08;
    magSize = 6;
    reloadTime = 1.9;
    range = 375;
    projectileSpeed = 4600;
    pellets = 1;
    spreadRad = 0.01;
    baseArmorPen = 0.65;
  } else if (weaponKind === 'smg') {
    baseDamage = 11;
    fireRate = 4.6;
    burstCount = 2;
    burstInterval = 0.052;
    magSize = 36;
    reloadTime = 1.3;
    range = 245;
    projectileSpeed = 2650;
    pellets = 1;
    spreadRad = 0.085;
    baseArmorPen = 0.08;
  } else if (weaponKind === 'sniper') {
    baseDamage = 58;
    fireRate = 0.78;
    burstCount = 1;
    burstInterval = 0.09;
    magSize = 5;
    reloadTime = 1.95;
    range = 400;
    projectileSpeed = 4800;
    pellets = 1;
    spreadRad = 0.005;
    baseArmorPen = 0.5;
    weaponCritBonus = 0.22;
  } else if (weaponKind === 'vibro_blade') {
    baseDamage = 32;
    fireRate = 2.4;
    burstCount = 1;
    burstInterval = 0.08;
    magSize = 999;
    reloadTime = 0.2;
    range = 128;
    projectileSpeed = 1400;
    pellets = 1;
    spreadRad = 0.04;
    baseArmorPen = 0.3;
    weaponCritBonus = 0.14;
    meleeArcRad = (135 * Math.PI) / 180;
  } else if (weaponKind === 'breach_axe') {
    baseDamage = 56;
    fireRate = 1.45;
    burstCount = 1;
    burstInterval = 0.1;
    magSize = 999;
    reloadTime = 0.2;
    range = 142;
    projectileSpeed = 1250;
    pellets = 1;
    spreadRad = 0.06;
    baseArmorPen = 0.55;
    weaponCritBonus = 0.1;
    meleeArcRad = (165 * Math.PI) / 180;
  }

  // Helmet / Chip / Boots bonuses
  if (helmet?.kind === 'nvg_visor') {
    range += 18 + helmet.tier * 8;
  }

  const chipDmgBonus = chip?.kind === 'ap_chip' ? Math.round(5 * chipMult) : 0;
  const talentDmgBonus = (talents.strength ?? 0) * 5;
  const levelDamageMult = 1 + (save.operatorLevel - 1) * 0.03;
  const frontPenalty = frontStacks > 0 ? Math.pow(0.82, frontStacks) : 1;

  const setBonus = computeActiveSetBonuses(save);

  const damage = Math.max(
    4,
    Math.round(
      (baseDamage * wMult + chipDmgBonus + talentDmgBonus) *
        levelDamageMult *
        op.damageMult *
        setBonus.dmgBonusMult *
        (1 + apStacks * 0.12) *
        frontPenalty
    )
  );

  const chipRofBonus = chip?.kind === 'overclock_chip' ? 0.06 + chip.tier * 0.035 : 0;
  const rofMult =
    (1 +
      save.passives.fireRate * 0.035 +
      (talents.agile ?? 0) * 0.025 +
      chipRofBonus +
      stimStacks * 0.22) *
    op.fireRateMult *
    setBonus.rofBonusMult;
  const finalFireRate = fireRate * rofMult;
  const finalBurstCount = burstCount + multiStacks;

  const finalMagSize = Math.round(magSize * (1 + magStacks * 0.4));
  const chipReloadMult = chip?.kind === 'overclock_chip' ? Math.max(0.65, 1 - (0.06 + chip.tier * 0.03)) : 1;
  const finalReloadTime = Math.max(0.5, reloadTime * chipReloadMult * Math.pow(0.78, magStacks));

  const chipApBonus = chip?.kind === 'ap_chip' ? 0.07 + chip.tier * 0.04 : 0;
  const armorPen = Math.min(
    0.98,
    baseArmorPen +
      save.passives.armorPen * 0.035 +
      (talents.armor_pierce ?? 0) * 0.03 +
      chipApBonus +
      op.armorPenBonus +
      apStacks * 0.35
  );

  const helmetCritBonus = helmet?.kind === 'nvg_visor' ? 0.04 + helmet.tier * 0.025 : 0;
  const critChance = Math.min(
    0.85,
    0.06 +
      weaponCritBonus +
      save.passives.critChance * 0.022 +
      (talents.precision ?? 0) * 0.02 +
      helmetCritBonus +
      op.critBonus +
      setBonus.critBonus +
      laserStacks * 0.14
  );
  const helmetCritDmgBonus = helmet?.kind === 'tac_helmet' ? 0.12 + helmet.tier * 0.06 : 0;
  const critMultiplier = 1.75 + helmetCritDmgBonus + laserStacks * 0.35;

  const baseHp =
    100 + (save.operatorLevel - 1) * 9 + save.passives.hp * 16 + (talents.vitality ?? 0) * 22;
  const armorHpBonus =
    armor?.kind === 'juggernaut_rig'
      ? Math.round(62 * armorMult)
      : armor?.kind === 'stealth_vest'
        ? Math.round(30 * armorMult)
        : armor?.kind === 'exo_plate'
          ? Math.round(42 * armorMult)
          : 0;
  const helmetHpBonus = helmet?.kind === 'tac_helmet' ? Math.round(24 * helmetMult) : 0;
  const bootsHpBonus = boots?.kind === 'magnetic_boots' ? Math.round(20 * bootsMult) : 0;

  const maxHp = Math.round(
    (baseHp + armorHpBonus + helmetHpBonus + bootsHpBonus) *
      op.hpMult *
      setBonus.hpBonusMult *
      (1 + flakStacks * 0.3)
  );

  const armorFlat =
    armor?.kind === 'juggernaut_rig'
      ? Math.round(4 + armor.tier * 2.5)
      : armor?.kind === 'exo_plate'
        ? Math.round(2 + armor.tier * 2 + Math.floor(getGearLevel(armor) / 4))
        : armor?.kind === 'stealth_vest'
          ? armor.tier
          : 0;
  const bootsFlat = boots?.kind === 'magnetic_boots' ? Math.round(2 + boots.tier * 1.5) : 0;
  const flatArmor = Math.round(
    armorFlat +
      bootsFlat +
      (talents.iron_bulwark ?? 0) * 1.5 +
      op.flatArmorBonus +
      setBonus.armorBonus +
      flakStacks * 4
  );

  const vestDodge = armor?.kind === 'stealth_vest' ? 0.04 + armor.tier * 0.02 : 0;
  const bootsDodge = boots?.kind === 'combat_boots' ? 0.03 + boots.tier * 0.02 : 0;
  const dodgeChance = Math.min(
    0.45,
    vestDodge + bootsDodge + (talents.combat_insight ?? 0) * 0.015 + setBonus.dodgeBonus
  );

  const bootsSpeedBonus = boots?.kind === 'combat_boots' ? 0.06 + boots.tier * 0.03 : 0;
  const vestSpeedBonus = armor?.kind === 'stealth_vest' ? 0.04 : 0;
  const moveSpeed =
    118 * (1 + bootsSpeedBonus + vestSpeedBonus + stimStacks * 0.1) * op.moveSpeedMult;

  const waveHealBonus =
    (talents.recover ?? 0) * 6 + (cryoModuleTier > 0 ? Math.round(8 * TIER_STYLES[cryoModuleTier as GearTier].statMult) : 0);

  return {
    weaponKind,
    isMelee,
    meleeArcRad,
    weaponTier,
    weaponLevel,
    damage,
    fireRate: finalFireRate,
    burstCount: finalBurstCount,
    burstInterval,
    magSize: finalMagSize,
    reloadTime: finalReloadTime,
    range,
    projectileSpeed,
    pellets,
    spreadRad,
    armorPen,
    critChance,
    critMultiplier,
    maxHp,
    flatArmor,
    dodgeChance,
    moveSpeed,
    droneTier,
    droneLevel,
    medkitTier,
    medkitLevel,
    cryoModuleTier,
    waveHealBonus,
    activeSetBonuses: setBonus.labels,
  };
}
