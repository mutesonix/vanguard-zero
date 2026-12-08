import type {
  ActiveRunPerkState,
  ComputedOperatorStats,
  FieldPerkDefinition,
  GearCategory,
  GearItem,
  GearKind,
  GearTier,
  OperationMilestoneDef,
  PassiveUpgrades,
  PlayerSaveData,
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
  pistol: {
    kind: 'pistol',
    category: 'weapon',
    code: 'M9-S',
    name: 'M9-S Service Pistol',
    shortName: 'SIDEARM',
    role: 'SEMI-AUTO // ISSUE SIDEARM',
    description: 'Standard backup 9mm sidearm. Low mag capacity and modest stopping power — survive until better ordnance drops.',
  },
  rifle: {
    kind: 'rifle',
    category: 'weapon',
    code: 'M41-V',
    name: 'M41-V Pulse Carbine',
    shortName: 'CARBINE',
    role: '3-RND BURST // MID-RANGE',
    description: 'Standard-issue tactical carbine. Balanced burst precision, rapid reload, and steady suppression.',
  },
  shotgun: {
    kind: 'shotgun',
    category: 'weapon',
    code: 'M890-B',
    name: 'M890 Breacher',
    shortName: 'SHOTGUN',
    role: 'BUCKSHOT // CQB STOPPING',
    description: 'Heavy combat scattergun firing flechette spreads with high stagger against charging swarms.',
  },
  railgun: {
    kind: 'railgun',
    category: 'weapon',
    code: 'XM-7K',
    name: 'XM-7 Kinetic Railgun',
    shortName: 'RAILGUN',
    role: 'SABOT // ARMOR-PIERCING',
    description: 'Electromagnetic accelerator firing tungsten slugs that punch clean through heavy bug carapaces.',
  },
  exo_plate: {
    kind: 'exo_plate',
    category: 'armor',
    code: 'CR-4',
    name: 'Ceramite Exo-Plate',
    shortName: 'EXO-PLATE',
    role: 'BALLISTIC // +HP +ARMOR',
    description: 'Composite ceramic chest rigging with servo-bracing to absorb acid burns and claw impacts.',
  },
  drone: {
    kind: 'drone',
    category: 'support',
    code: 'MQ-9X',
    name: 'MQ-9X Recon Drone',
    shortName: 'DRONE',
    role: 'AUTONOMOUS FIRE SUPPORT',
    description: 'Hovering tactical quad-rotor that tracks nearest hostiles and fires suppressed micro-bursts.',
  },
  medkit: {
    kind: 'medkit',
    category: 'support',
    code: 'IFAK-7',
    name: 'Combat Trauma Kit',
    shortName: 'MED-KIT',
    role: 'REGEN + EMERGENCY STIM',
    description: 'Automated combat injector restoring hull vitality between waves and during critical injuries.',
  },
};

export interface TierStyle {
  tier: GearTier;
  mkLabel: string;
  wearTag: string;
  borderColor: string;
  bgTint: string;
  badgeBg: string;
  textColor: string;
  statMult: number;
}

export const TIER_STYLES: Record<GearTier, TierStyle> = {
  1: {
    tier: 1,
    mkLabel: 'MK-I',
    wearTag: 'FIELD ISSUE',
    borderColor: '#4e5659',
    bgTint: 'rgba(78, 86, 89, 0.16)',
    badgeBg: '#32383b',
    textColor: '#b9c0bc',
    statMult: 1.0,
  },
  2: {
    tier: 2,
    mkLabel: 'MK-II',
    wearTag: 'REINFORCED',
    borderColor: '#5f7a4c',
    bgTint: 'rgba(95, 122, 76, 0.18)',
    badgeBg: '#2e3e24',
    textColor: '#9bc47f',
    statMult: 1.28,
  },
  3: {
    tier: 3,
    mkLabel: 'MK-III',
    wearTag: 'SPEC-OPS',
    borderColor: '#4a7a8c',
    bgTint: 'rgba(74, 122, 140, 0.2)',
    badgeBg: '#1e3a46',
    textColor: '#89c4da',
    statMult: 1.62,
  },
  4: {
    tier: 4,
    mkLabel: 'MK-IV',
    wearTag: 'PROTOTYPE',
    borderColor: '#b58432',
    bgTint: 'rgba(181, 132, 50, 0.22)',
    badgeBg: '#463314',
    textColor: '#e2b55b',
    statMult: 2.05,
  },
  5: {
    tier: 5,
    mkLabel: 'MK-V',
    wearTag: 'VANGUARD',
    borderColor: '#b84b39',
    bgTint: 'rgba(184, 75, 57, 0.24)',
    badgeBg: '#4a1d16',
    textColor: '#eb7d6a',
    statMult: 2.6,
  },
};

export const FIELD_PERKS: FieldPerkDefinition[] = [
  {
    id: 'front_arrow',
    code: 'BAL-08',
    name: 'Twin-Linked Barrel',
    subtitle: 'DOUBLE SHOT',
    description: 'Fires +1 parallel supersonic round per shot (-10% per-round damage, huge DPS surge).',
    maxStacks: 2,
    category: 'BALLISTICS',
  },
  {
    id: 'diagonal_arrows',
    code: 'BAL-09',
    name: 'Flank-Spread Optics',
    subtitle: 'SPLIT VOLLEY',
    description: 'Adds +2 angled flanking tracers (±22°) on every shot to shred dense insectoid swarms.',
    maxStacks: 2,
    category: 'BALLISTICS',
  },
  {
    id: 'piercing_sabot',
    code: 'BAL-10',
    name: 'DU Over-Penetrator',
    subtitle: 'PIERCING ROUNDS',
    description: 'Rounds pierce cleanly through +2 additional insectoids in a line.',
    maxStacks: 3,
    category: 'BALLISTICS',
  },
  {
    id: 'multishot_burst',
    code: 'BAL-11',
    name: 'Hyper-Burst Seer',
    subtitle: 'EXTRA VOLLEY',
    description: 'Adds +1 extra follow-up shot to every firing cycle (+burst count).',
    maxStacks: 2,
    category: 'BALLISTICS',
  },
  {
    id: 'emp_shockwave',
    code: 'ORD-08',
    name: 'Tactical EMP Aura',
    subtitle: 'CLOSE-RANGE PULSE',
    description: 'Every 2.4s emits a 360° EMP shockwave around you, staggering & damaging nearby Swarmers.',
    maxStacks: 3,
    category: 'ORDNANCE',
  },
  {
    id: 'vampiric_siphon',
    code: 'MED-05',
    name: 'Bio-Siphon Nanites',
    subtitle: 'KILL RECOVERY',
    description: 'Eliminating insectoids has a 28% chance per stack to inject +4 HP emergency recovery.',
    maxStacks: 3,
    category: 'SURVIVAL',
  },
  {
    id: 'ap_rounds',
    code: 'ORD-01',
    name: 'AP Sabot Rounds',
    subtitle: 'ARMOR PIERCING',
    description: '+35% Armor Penetration & +18% base ballistic damage vs armored targets.',
    maxStacks: 3,
    category: 'BALLISTICS',
  },
  {
    id: 'cryo_grenade',
    code: 'ORD-04',
    name: 'Cryo Grenade Launcher',
    subtitle: 'UNDERBARREL AOE',
    description: 'Every 4.2s launches a cryo canister freezing and slowing insectoids in a blast zone.',
    maxStacks: 3,
    category: 'ORDNANCE',
  },
  {
    id: 'orbital_drone',
    code: 'SUP-02',
    name: 'Orbital Recon Drone',
    subtitle: 'CLOSE AIR SUPPORT',
    description: 'Deploys an autonomous orbiting tactical gun-drone that fires rapid tracer bursts.',
    maxStacks: 3,
    category: 'SUPPORT',
  },
  {
    id: 'adrenaline_stim',
    code: 'MED-03',
    name: 'Adrenaline Stim',
    subtitle: 'COMBAT INJECTOR',
    description: '+22% Fire Rate, +12% Move Speed, and restores 25% Max HP immediately.',
    maxStacks: 3,
    category: 'SURVIVAL',
  },
  {
    id: 'hp_ricochet',
    code: 'BAL-05',
    name: 'Hollow-Point Ricochet',
    subtitle: 'SHRAPNEL BOUNCE',
    description: 'Rounds ricochet to +1 nearby hostile upon impact for 65% ballistic damage.',
    maxStacks: 3,
    category: 'BALLISTICS',
  },
  {
    id: 'extended_mag',
    code: 'BAL-02',
    name: 'Drum Magazine',
    subtitle: 'SUSTAINED FIRE',
    description: '+40% Magazine Capacity and 22% faster tactical reload cycle.',
    maxStacks: 3,
    category: 'BALLISTICS',
  },
  {
    id: 'flak_vest',
    code: 'DEF-01',
    name: 'Reactive Flak Plating',
    subtitle: 'DAMAGE MITIGATION',
    description: '+30% Max HP, +4 Flat Armor, and heals 30% HP immediately.',
    maxStacks: 3,
    category: 'SURVIVAL',
  },
  {
    id: 'incendiary_tracers',
    code: 'ORD-07',
    name: 'Thermite Tracers',
    subtitle: 'BURN DAMAGE',
    description: 'Rounds ignite insectoid chitin, dealing lingering thermal damage over 3 seconds.',
    maxStacks: 3,
    category: 'ORDNANCE',
  },
  {
    id: 'laser_targeter',
    code: 'OPT-09',
    name: 'IR Laser Targeter',
    subtitle: 'PRECISION OPTICS',
    description: '+14% Critical Hit Chance and +35% Critical Damage multiplier.',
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
  {
    key: 'hp',
    code: 'COND-01',
    name: 'Ballistic Conditioning',
    shortLabel: 'MAX HP',
    maxLevel: 25,
    baseCost: 70,
    costStep: 55,
    effectPerLevel: '+16 HP / LVL',
  },
  {
    key: 'fireRate',
    code: 'TRIG-02',
    name: 'Trigger Discipline',
    shortLabel: 'FIRE RATE',
    maxLevel: 25,
    baseCost: 85,
    costStep: 65,
    effectPerLevel: '+3.5% ROF / LVL',
  },
  {
    key: 'armorPen',
    code: 'DU-03',
    name: 'DU Penetrator Core',
    shortLabel: 'ARMOR PEN',
    maxLevel: 25,
    baseCost: 95,
    costStep: 70,
    effectPerLevel: '+3.5% AP / LVL',
  },
  {
    key: 'critChance',
    code: 'OPT-04',
    name: 'Optics Calibration',
    shortLabel: 'CRIT RATE',
    maxLevel: 25,
    baseCost: 90,
    costStep: 65,
    effectPerLevel: '+2.2% CRIT / LVL',
  },
];

export const OPERATION_MILESTONES: OperationMilestoneDef[] = [
  {
    id: 'ms_wave_1',
    code: 'OP-01',
    title: 'First Perimeter Hold (Wave 1)',
    requirementType: 'wave',
    target: 1,
    rewardCredits: 90,
    rewardParts: 18,
    rewardGear: { kind: 'exo_plate', tier: 1 },
  },
  {
    id: 'ms_kills_60',
    code: 'OP-02',
    title: 'Swarm Cull (60 Eliminations)',
    requirementType: 'kills',
    target: 60,
    rewardCredits: 120,
    rewardParts: 25,
    rewardGear: { kind: 'rifle', tier: 1 },
  },
  {
    id: 'ms_wave_3',
    code: 'OP-03',
    title: 'Hold Sector Line (Wave 3)',
    requirementType: 'wave',
    target: 3,
    rewardCredits: 160,
    rewardParts: 35,
    rewardGear: { kind: 'medkit', tier: 1 },
  },
  {
    id: 'ms_wave_5',
    code: 'OP-04',
    title: 'Brood Mother Slayer (Wave 5)',
    requirementType: 'wave',
    target: 5,
    rewardCredits: 280,
    rewardParts: 60,
    rewardGear: { kind: 'shotgun', tier: 2 },
  },
  {
    id: 'ms_kills_250',
    code: 'OP-05',
    title: 'Exterminator (250 Eliminations)',
    requirementType: 'kills',
    target: 250,
    rewardCredits: 260,
    rewardParts: 55,
    rewardGear: { kind: 'drone', tier: 2 },
  },
  {
    id: 'ms_wave_8',
    code: 'OP-06',
    title: 'Deep Hive Incursion (Wave 8)',
    requirementType: 'wave',
    target: 8,
    rewardCredits: 420,
    rewardParts: 90,
    rewardGear: { kind: 'railgun', tier: 2 },
  },
  {
    id: 'ms_wave_10',
    code: 'OP-07',
    title: 'Apex Vanguard (Wave 10)',
    requirementType: 'wave',
    target: 10,
    rewardCredits: 650,
    rewardParts: 140,
    rewardGear: { kind: 'rifle', tier: 3 },
  },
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
  // Gritty fresh start: ONLY a scrappy M9-S Service Pistol MK-I, no free armor/carbine!
  const starterPistol = createGearItem('pistol', 1, 1);
  const inv: (GearItem | null)[] = Array(12).fill(null);

  return {
    version: 2,
    operatorLevel: 1,
    operatorXp: 0,
    credits: 45,
    parts: 6,
    obsidianPity: 0,
    claimedMilestones: [],
    highestWave: 0,
    totalKills: 0,
    totalRuns: 0,
    passives: {
      hp: 0,
      fireRate: 0,
      armorPen: 0,
      critChance: 0,
    },
    equipped: {
      weapon: starterPistol,
      armor: null,
      support: null,
    },
    inventory: inv,
    soundEnabled: true,
    updatedAt: new Date().toISOString(),
  };
}

export function getGearStatSummary(item: GearItem): string {
  const mult = TIER_STYLES[item.tier].statMult * getGearLevelMult(item);
  const lvl = getGearLevel(item);
  switch (item.kind) {
    case 'pistol':
      return `LV.${lvl} · DMG ${Math.round(15 * mult)} · SEMI`;
    case 'rifle':
      return `LV.${lvl} · DMG ${Math.round(17 * mult)} · 3-BURST`;
    case 'shotgun':
      return `LV.${lvl} · DMG ${Math.round(10.5 * mult)}×6 · CQB`;
    case 'railgun':
      return `LV.${lvl} · DMG ${Math.round(46 * mult)} · AP 65%`;
    case 'exo_plate':
      return `LV.${lvl} · +${Math.round(42 * mult)} HP · +${Math.round(2 + item.tier * 2 + Math.floor(lvl / 4))} ARM`;
    case 'drone':
      return `LV.${lvl} · AUTO TURRET · ${Math.round(11 * mult)} DMG`;
    case 'medkit':
      return `LV.${lvl} · +${Math.round(13 * mult)} WAVE HEAL`;
  }
}

export function computeOperatorStats(
  save: PlayerSaveData,
  perks?: ActiveRunPerkState
): ComputedOperatorStats {
  const weapon = save.equipped.weapon;
  const weaponKind: 'pistol' | 'rifle' | 'shotgun' | 'railgun' =
    weapon &&
    (weapon.kind === 'pistol' ||
      weapon.kind === 'rifle' ||
      weapon.kind === 'shotgun' ||
      weapon.kind === 'railgun')
      ? weapon.kind
      : 'pistol';
  const weaponTier: GearTier = weapon ? weapon.tier : 1;
  const weaponLevel = weapon ? getGearLevel(weapon) : 1;
  const wMult = TIER_STYLES[weaponTier].statMult * (weapon ? getGearLevelMult(weapon) : 1);

  const armor = save.equipped.armor;
  const armorTier = armor?.kind === 'exo_plate' ? armor.tier : 0;
  const armorLevel = armor ? getGearLevel(armor) : 1;
  const armorMult =
    armorTier > 0 && armor
      ? TIER_STYLES[armorTier as GearTier].statMult * getGearLevelMult(armor)
      : 0;

  const support = save.equipped.support;
  const droneTier: GearTier | 0 = support?.kind === 'drone' ? support.tier : 0;
  const droneLevel = support?.kind === 'drone' ? getGearLevel(support) : 1;
  const medkitTier: GearTier | 0 = support?.kind === 'medkit' ? support.tier : 0;
  const medkitLevel = support?.kind === 'medkit' ? getGearLevel(support) : 1;

  const p = perks?.stacks ?? {};
  const apStacks = p.ap_rounds ?? 0;
  const stimStacks = p.adrenaline_stim ?? 0;
  const magStacks = p.extended_mag ?? 0;
  const flakStacks = p.flak_vest ?? 0;
  const laserStacks = p.laser_targeter ?? 0;
  const frontStacks = p.front_arrow ?? 0;
  const multiStacks = p.multishot_burst ?? 0;

  // Base weapon templates (scrappy starter Pistol -> Carbine / Shotgun / Railgun)
  let baseDamage = 15;
  let fireRate = 2.35; // shots/sec (snappy semi-auto)
  let burstCount = 1;
  let burstInterval = 0.085;
  let magSize = 12;
  let reloadTime = 1.35;
  let range = 260;
  let projectileSpeed = 2400;
  let pellets = 1;
  let spreadRad = 0.05;
  let baseArmorPen = 0.08;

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
  }

  const levelDamageMult = 1 + (save.operatorLevel - 1) * 0.03;
  // Front-arrow penalty keeps twin-linked balanced yet rewarding without melting bosses
  const frontPenalty = frontStacks > 0 ? Math.pow(0.82, frontStacks) : 1;
  const damage = Math.max(
    4,
    Math.round(baseDamage * wMult * levelDamageMult * (1 + apStacks * 0.12) * frontPenalty)
  );

  const rofMult = 1 + save.passives.fireRate * 0.035 + stimStacks * 0.22;
  const finalFireRate = fireRate * rofMult;
  const finalBurstCount = burstCount + multiStacks;

  const finalMagSize = Math.round(magSize * (1 + magStacks * 0.4));
  const finalReloadTime = Math.max(0.55, reloadTime * Math.pow(0.78, magStacks));

  const armorPen = Math.min(
    0.98,
    baseArmorPen + save.passives.armorPen * 0.035 + apStacks * 0.35
  );

  const critChance = Math.min(
    0.85,
    0.06 + save.passives.critChance * 0.022 + laserStacks * 0.14
  );
  const critMultiplier = 1.75 + laserStacks * 0.35;

  const baseHp = 100 + (save.operatorLevel - 1) * 9 + save.passives.hp * 16;
  const armorHpBonus = armorTier > 0 ? Math.round(42 * armorMult) : 0;
  const maxHp = Math.round((baseHp + armorHpBonus) * (1 + flakStacks * 0.3));

  const flatArmor =
    (armorTier > 0 ? 2 + armorTier * 2 + Math.floor(armorLevel / 4) : 0) + flakStacks * 4;
  const moveSpeed = 118 * (1 + stimStacks * 0.1);

  return {
    weaponKind,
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
    moveSpeed,
    droneTier,
    droneLevel,
    medkitTier,
    medkitLevel,
  };
}
