export type GearKind = 'rifle' | 'shotgun' | 'railgun' | 'exo_plate' | 'drone' | 'medkit';
export type GearCategory = 'weapon' | 'armor' | 'support';
export type GearTier = 1 | 2 | 3 | 4 | 5;

export interface GearItem {
  id: string;
  kind: GearKind;
  tier: GearTier;
}

export interface EquippedLoadout {
  weapon: GearItem | null;
  armor: GearItem | null;
  support: GearItem | null;
}

export interface PassiveUpgrades {
  hp: number;         // +Max HP per level
  fireRate: number;   // +% fire rate per level
  armorPen: number;   // +% armor penetration per level
  critChance: number; // +% crit chance per level
}

export interface PlayerSaveData {
  version: number;
  operatorLevel: number;
  operatorXp: number;
  credits: number;
  highestWave: number;
  totalKills: number;
  totalRuns: number;
  passives: PassiveUpgrades;
  equipped: EquippedLoadout;
  inventory: (GearItem | null)[]; // 12-slot (4x3) tactical supply grid
  soundEnabled: boolean;
  updatedAt: string;
}

export type PerkId =
  | 'ap_rounds'
  | 'cryo_grenade'
  | 'orbital_drone'
  | 'adrenaline_stim'
  | 'hp_ricochet'
  | 'extended_mag'
  | 'flak_vest'
  | 'incendiary_tracers'
  | 'laser_targeter';

export interface FieldPerkDefinition {
  id: PerkId;
  code: string;
  name: string;
  subtitle: string;
  description: string;
  maxStacks: number;
  category: 'BALLISTICS' | 'ORDNANCE' | 'SUPPORT' | 'SURVIVAL';
}

export interface ComputedOperatorStats {
  weaponKind: 'rifle' | 'shotgun' | 'railgun';
  weaponTier: GearTier;
  damage: number;
  fireRate: number;         // shots per second
  burstCount: number;
  burstInterval: number;    // seconds between shots in a burst
  magSize: number;
  reloadTime: number;       // seconds
  range: number;            // world px
  projectileSpeed: number;
  pellets: number;
  spreadRad: number;
  armorPen: number;         // 0..1
  critChance: number;       // 0..1
  critMultiplier: number;
  maxHp: number;
  flatArmor: number;        // damage reduction
  moveSpeed: number;
  droneTier: GearTier | 0;
  medkitTier: GearTier | 0;
}

export interface ActiveRunPerkState {
  stacks: Partial<Record<PerkId, number>>;
}

export interface RadioChatter {
  id: string;
  callsign: string;
  text: string;
  priority: 'info' | 'warning' | 'critical';
  timestamp: number;
}

export interface CombatHudSnapshot {
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number; // 0..1
  wave: number;
  enemiesRemaining: number;
  enemiesTotal: number;
  runLevel: number;
  runXp: number;
  runXpToNext: number;
  kills: number;
  creditsEarned: number;
  cratesCollected: number;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  chatter: RadioChatter | null;
  weaponLabel: string;
  weaponTier: GearTier;
}

export interface WaveClearSummary {
  wave: number;
  killsInWave: number;
  creditsReward: number;
  operatorXpReward: number;
  lootDrops: GearItem[];
  hpRestored: number;
  nextWaveIsBoss: boolean;
}

export interface RunOverSummary {
  waveReached: number;
  totalKills: number;
  creditsEarned: number;
  operatorXpEarned: number;
  isNewRecord: boolean;
}

export type AppScreen = 'auth' | 'base' | 'combat';
