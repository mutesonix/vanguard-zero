import type {
  ActiveRunPerkState,
  ComputedOperatorStats,
  FieldPerkDefinition,
  GearCategory,
  GearItem,
  GearKind,
  GearTier,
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
    statMult: 1.38,
  },
  3: {
    tier: 3,
    mkLabel: 'MK-III',
    wearTag: 'SPEC-OPS',
    borderColor: '#4a7a8c',
    bgTint: 'rgba(74, 122, 140, 0.2)',
    badgeBg: '#1e3a46',
    textColor: '#89c4da',
    statMult: 1.88,
  },
  4: {
    tier: 4,
    mkLabel: 'MK-IV',
    wearTag: 'PROTOTYPE',
    borderColor: '#b58432',
    bgTint: 'rgba(181, 132, 50, 0.22)',
    badgeBg: '#463314',
    textColor: '#e2b55b',
    statMult: 2.55,
  },
  5: {
    tier: 5,
    mkLabel: 'MK-V',
    wearTag: 'VANGUARD',
    borderColor: '#b84b39',
    bgTint: 'rgba(184, 75, 57, 0.24)',
    badgeBg: '#4a1d16',
    textColor: '#eb7d6a',
    statMult: 3.45,
  },
};

export const FIELD_PERKS: FieldPerkDefinition[] = [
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
    subtitle: 'UNDERBARREL AOEs',
    description: 'Every 4.5s launches a cryo canister freezing and slowing insectoids in a blast zone.',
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
    maxLevel: 20,
    baseCost: 60,
    costStep: 45,
    effectPerLevel: '+18 HP / LVL',
  },
  {
    key: 'fireRate',
    code: 'TRIG-02',
    name: 'Trigger Discipline',
    shortLabel: 'FIRE RATE',
    maxLevel: 20,
    baseCost: 75,
    costStep: 55,
    effectPerLevel: '+4% ROF / LVL',
  },
  {
    key: 'armorPen',
    code: 'DU-03',
    name: 'DU Penetrator Core',
    shortLabel: 'ARMOR PEN',
    maxLevel: 20,
    baseCost: 85,
    costStep: 60,
    effectPerLevel: '+4% AP / LVL',
  },
  {
    key: 'critChance',
    code: 'OPT-04',
    name: 'Optics Calibration',
    shortLabel: 'CRIT RATE',
    maxLevel: 20,
    baseCost: 80,
    costStep: 55,
    effectPerLevel: '+2.5% CRIT / LVL',
  },
];

export function getPassiveCost(def: PassiveUpgradeDef, currentLevel: number): number {
  return Math.round(def.baseCost + currentLevel * def.costStep + Math.pow(currentLevel, 1.45) * 12);
}

export function getOperatorXpForLevel(level: number): number {
  return 100 + (level - 1) * 85;
}

export function createGearItem(kind: GearKind, tier: GearTier = 1): GearItem {
  const rand = Math.random().toString(36).slice(2, 8);
  return {
    id: `${kind}_${tier}_${Date.now().toString(36)}_${rand}`,
    kind,
    tier,
  };
}

export function createDefaultSaveData(): PlayerSaveData {
  const starterRifle = createGearItem('rifle', 1);
  const starterArmor = createGearItem('exo_plate', 1);
  const inv: (GearItem | null)[] = Array(12).fill(null);
  inv[0] = createGearItem('rifle', 1);
  inv[1] = createGearItem('shotgun', 1);
  inv[2] = createGearItem('medkit', 1);

  return {
    version: 1,
    operatorLevel: 1,
    operatorXp: 0,
    credits: 150,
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
      weapon: starterRifle,
      armor: starterArmor,
      support: null,
    },
    inventory: inv,
    soundEnabled: true,
    updatedAt: new Date().toISOString(),
  };
}

export function getGearStatSummary(item: GearItem): string {
  const mult = TIER_STYLES[item.tier].statMult;
  switch (item.kind) {
    case 'rifle':
      return `DMG ${Math.round(18 * mult)} · 3-BURST`;
    case 'shotgun':
      return `DMG ${Math.round(11 * mult)}×5 · CQB`;
    case 'railgun':
      return `DMG ${Math.round(48 * mult)} · AP 65%`;
    case 'exo_plate':
      return `+${Math.round(45 * mult)} HP · +${Math.round(2 + item.tier * 2)} ARM`;
    case 'drone':
      return `AUTO TURRET · ${Math.round(12 * mult)} DMG`;
    case 'medkit':
      return `+${Math.round(14 * mult)} WAVE HEAL`;
  }
}

export function computeOperatorStats(
  save: PlayerSaveData,
  perks?: ActiveRunPerkState
): ComputedOperatorStats {
  const weapon = save.equipped.weapon;
  const weaponKind: 'rifle' | 'shotgun' | 'railgun' =
    weapon && (weapon.kind === 'rifle' || weapon.kind === 'shotgun' || weapon.kind === 'railgun')
      ? weapon.kind
      : 'rifle';
  const weaponTier: GearTier = weapon ? weapon.tier : 1;
  const wMult = TIER_STYLES[weaponTier].statMult;

  const armor = save.equipped.armor;
  const armorTier = armor?.kind === 'exo_plate' ? armor.tier : 0;
  const armorMult = armorTier > 0 ? TIER_STYLES[armorTier as GearTier].statMult : 0;

  const support = save.equipped.support;
  const droneTier: GearTier | 0 = support?.kind === 'drone' ? support.tier : 0;
  const medkitTier: GearTier | 0 = support?.kind === 'medkit' ? support.tier : 0;

  const p = perks?.stacks ?? {};
  const apStacks = p.ap_rounds ?? 0;
  const stimStacks = p.adrenaline_stim ?? 0;
  const magStacks = p.extended_mag ?? 0;
  const flakStacks = p.flak_vest ?? 0;
  const laserStacks = p.laser_targeter ?? 0;

  // Base weapon templates
  let baseDamage = 18;
  let fireRate = 2.6; // bursts/sec or shots/sec
  let burstCount = 3;
  let burstInterval = 0.068;
  let magSize = 24;
  let reloadTime = 1.45;
  let range = 290;
  let projectileSpeed = 760;
  let pellets = 1;
  let spreadRad = 0.045;
  let baseArmorPen = 0.12;

  if (weaponKind === 'shotgun') {
    baseDamage = 11.5;
    fireRate = 1.25;
    burstCount = 1;
    burstInterval = 0.01;
    magSize = 8;
    reloadTime = 1.75;
    range = 215;
    projectileSpeed = 660;
    pellets = 5;
    spreadRad = 0.28;
    baseArmorPen = 0.1;
  } else if (weaponKind === 'railgun') {
    baseDamage = 50;
    fireRate = 0.92;
    burstCount = 1;
    burstInterval = 0.01;
    magSize = 6;
    reloadTime = 1.85;
    range = 370;
    projectileSpeed = 1120;
    pellets = 1;
    spreadRad = 0.01;
    baseArmorPen = 0.65;
  }

  const levelDamageMult = 1 + (save.operatorLevel - 1) * 0.04;
  const damage = Math.round(baseDamage * wMult * levelDamageMult * (1 + apStacks * 0.18));

  const rofMult = 1 + save.passives.fireRate * 0.04 + stimStacks * 0.22;
  const finalFireRate = fireRate * rofMult;

  const finalMagSize = Math.round(magSize * (1 + magStacks * 0.4));
  const finalReloadTime = Math.max(0.55, reloadTime * Math.pow(0.78, magStacks));

  const armorPen = Math.min(
    0.98,
    baseArmorPen + save.passives.armorPen * 0.04 + apStacks * 0.35
  );

  const critChance = Math.min(
    0.85,
    0.08 + save.passives.critChance * 0.025 + laserStacks * 0.14
  );
  const critMultiplier = 1.75 + laserStacks * 0.35;

  const baseHp = 120 + (save.operatorLevel - 1) * 10 + save.passives.hp * 18;
  const armorHpBonus = armorTier > 0 ? Math.round(45 * armorMult) : 0;
  const maxHp = Math.round((baseHp + armorHpBonus) * (1 + flakStacks * 0.3));

  const flatArmor = (armorTier > 0 ? 2 + armorTier * 2 : 0) + flakStacks * 4;
  const moveSpeed = 152 * (1 + stimStacks * 0.12);

  return {
    weaponKind,
    weaponTier,
    damage,
    fireRate: finalFireRate,
    burstCount,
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
    medkitTier,
  };
}
