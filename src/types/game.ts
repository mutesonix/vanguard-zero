export type GearKind =
  // Weapons (8 — 6 Ranged + 2 Melee)
  | 'pistol'
  | 'rifle'
  | 'shotgun'
  | 'railgun'
  | 'smg'
  | 'sniper'
  | 'vibro_blade'
  | 'breach_axe'
  // Armor (3)
  | 'exo_plate'
  | 'stealth_vest'
  | 'juggernaut_rig'
  // Helmet (2)
  | 'tac_helmet'
  | 'nvg_visor'
  // Support (3)
  | 'drone'
  | 'medkit'
  | 'cryo_module'
  // Chip / Optics (2)
  | 'ap_chip'
  | 'overclock_chip'
  // Boots (2)
  | 'combat_boots'
  | 'magnetic_boots';

export type GearCategory = 'weapon' | 'armor' | 'helmet' | 'support' | 'chip' | 'boots';
export type GearTier = 1 | 2 | 3 | 4 | 5;
export type OperatorId = 'vanguard' | 'ghost' | 'ironclad' | 'valkyrie';
export type CameraMode = 'tactical' | 'archero';
export type GraphicsQuality = 'high' | 'low';
export type RenderStyle = 'pixel' | 'hd3d';
export type LanguageCode = 'en' | 'th' | 'zh' | 'ja';
export type DifficultyMode = 'normal' | 'hero';

export interface GearItem {
  id: string;
  kind: GearKind;
  tier: GearTier;
  level?: number; // 1 .. tier * 10
}

export interface EquippedLoadout {
  weapon: GearItem | null;
  armor: GearItem | null;
  helmet: GearItem | null;
  support: GearItem | null;
  chip: GearItem | null;
  boots: GearItem | null;
}

export interface PassiveUpgrades {
  hp: number;
  fireRate: number;
  armorPen: number;
  critChance: number;
}

export type TalentId =
  | 'strength'
  | 'vitality'
  | 'recover'
  | 'iron_bulwark'
  | 'agile'
  | 'precision'
  | 'armor_pierce'
  | 'gear_mastery'
  | 'combat_insight';

export type TalentLevels = Record<TalentId, number>;

export interface PlayerSaveData {
  version: number;
  operatorLevel: number;
  operatorXp: number;
  credits: number;
  gems: number;                // Premium Archero currency (earned from bosses/milestones or shop packs)
  parts: number;               // Tech Parts used to level up gear
  obsidianPity: number;        // Pull counter toward guaranteed MK-IV Epic on Obsidian Chest (10)
  selectedOperator: OperatorId;
  unlockedOperators: OperatorId[];
  selectedSector: number;      // 0 = Snow Perimeter, 1 = Frozen Airfield, 2 = Bunker Breach
  purchasedPacks: string[];    // Tracks once-only value bundles
  claimedMilestones: string[];
  highestWave: number;
  totalKills: number;
  totalRuns: number;
  passives: PassiveUpgrades;   // Kept for backward compatibility
  talents: TalentLevels;       // 9 Archero 3x3 Talents
  talentUpgradeCount: number;  // Total talent rolls purchased (scales next roll cost)
  equipped: EquippedLoadout;
  inventory: (GearItem | null)[]; // Unlimited stash (rows of 4/5)
  soundEnabled: boolean;
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
  renderStyle: RenderStyle;
  language: LanguageCode;
  difficultyMode: DifficultyMode;
  loginStreak: number;
  lastLoginDate: string;
  claimedStreakDate: string;
  lastFreeCrateAt: number;
  dailyDate: string;
  dailyKills: number;
  dailyWaves: number;
  dailyCrates: number;
  dailyClaimedIds: string[];
  dailyChallengeClearedDate: string;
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
  | 'laser_targeter'
  | 'front_arrow'
  | 'diagonal_arrows'
  | 'piercing_sabot'
  | 'multishot_burst'
  | 'vampiric_siphon'
  | 'emp_shockwave'
  | 'chain_tesla'
  | 'blade_orbit'
  | 'meteor_strike'
  | 'plasma_nova';

export type PerkRarity = 'common' | 'rare' | 'meta';

export interface FieldPerkDefinition {
  id: PerkId;
  code: string;
  name: string;
  subtitle: string;
  description: string;
  maxStacks: number;
  category: 'BALLISTICS' | 'ORDNANCE' | 'SUPPORT' | 'SURVIVAL';
  rarity?: PerkRarity;
  weight?: number;
}

export interface OperatorDefinition {
  id: OperatorId;
  callsign: string;
  role: string;
  portraitPath: string;
  cutoutPath: string;
  traitName: string;
  traitSummary: string;
  costCredits?: number;
  costGems?: number;
  accentColor: string;
  damageMult: number;
  hpMult: number;
  fireRateMult: number;
  moveSpeedMult: number;
  critBonus: number;
  armorPenBonus: number;
  flatArmorBonus: number;
  startsWithFreePerk?: boolean;
  ultimateName: string;
  ultimateSummary: string;
  ultimateCooldown: number;
}

export interface TalentDefinition {
  id: TalentId;
  name: string;
  shortStat: string;
  maxLevel: number;
  accent: string;
}

export interface ComputedOperatorStats {
  weaponKind:
    | 'pistol'
    | 'rifle'
    | 'shotgun'
    | 'railgun'
    | 'smg'
    | 'sniper'
    | 'vibro_blade'
    | 'breach_axe';
  isMelee: boolean;
  meleeArcRad: number;
  weaponTier: GearTier;
  weaponLevel: number;
  damage: number;
  fireRate: number;
  burstCount: number;
  burstInterval: number;
  magSize: number;
  reloadTime: number;
  range: number;
  projectileSpeed: number;
  pellets: number;
  spreadRad: number;
  armorPen: number;
  critChance: number;
  critMultiplier: number;
  maxHp: number;
  flatArmor: number;
  dodgeChance: number; // 0..0.45
  moveSpeed: number;
  droneTier: GearTier | 0;
  droneLevel: number;
  medkitTier: GearTier | 0;
  medkitLevel: number;
  cryoModuleTier: GearTier | 0;
  waveHealBonus: number;
  activeSetBonuses: string[];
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
  reloadProgress: number;
  wave: number;
  enemiesRemaining: number;
  enemiesTotal: number;
  runLevel: number;
  runXp: number;
  runXpToNext: number;
  kills: number;
  creditsEarned: number;
  partsEarned: number;
  cratesCollected: number;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  chatter: RadioChatter | null;
  weaponLabel: string;
  weaponTier: GearTier;
  ultimateName: string;
  ultimateCooldown: number;
  ultimateMaxCooldown: number;
  ultimateActiveTimer: number;
}

export type RouletteRewardKind =
  | 'credits_small'
  | 'credits_jackpot'
  | 'parts_cache'
  | 'gear_drop'
  | 'rare_gear_drop'
  | 'combat_heal'
  | 'free_perk';

export interface RouletteRewardOption {
  id: string;
  kind: RouletteRewardKind;
  label: string;
  sublabel: string;
  amount?: number;
  gear?: GearItem;
  perkId?: PerkId;
  rarity: 'common' | 'uncommon' | 'rare' | 'jackpot';
}

export interface RiskBargainOffer {
  id: string;
  title: string;
  costLabel: string;
  hpCostRatio: number;
  rewardPerkId: PerkId;
  rewardLabel: string;
}

export interface WaveClearSummary {
  wave: number;
  killsInWave: number;
  creditsReward: number;
  partsReward: number;
  gemsReward?: number;
  operatorXpReward: number;
  lootDrops: GearItem[];
  hpRestored: number;
  nextWaveIsBoss: boolean;
  wasBossWave: boolean;
  flawlessWave: boolean;
  rouletteOptions: RouletteRewardOption[];
  riskBargain: RiskBargainOffer | null;
}

export interface RunOverSummary {
  waveReached: number;
  totalKills: number;
  creditsEarned: number;
  partsEarned: number;
  gemsEarned?: number;
  operatorXpEarned: number;
  isNewRecord: boolean;
}

export interface OperationMilestoneDef {
  id: string;
  code: string;
  title: string;
  requirementType: 'wave' | 'kills' | 'runs';
  target: number;
  rewardCredits: number;
  rewardParts: number;
  rewardGems?: number;
  rewardGear?: { kind: GearKind; tier: GearTier };
}

export interface AlienCodexEntry {
  id: string;
  code: string;
  name: string;
  classification: 'HOSTILE' | 'APEX BOSS';
  threat: 'LOW' | 'MODERATE' | 'HIGH' | 'EXTREME';
  unlockWave: number;
  imagePath: string;
  accentColor: string;
  trait: string;
  tacticalTip: string;
}

export type AppScreen = 'auth' | 'base' | 'combat';
