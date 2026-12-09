import {
  DAILY_QUEST_DEFS,
  GEAR_META,
  LOGIN_STREAK_REWARDS,
  OPERATION_MILESTONES,
  OPERATORS,
  TALENT_DEFS,
  createDefaultSaveData,
  createDefaultTalents,
  createGearItem,
  getGearLevel,
  getGearMaxLevel,
  getGearUpgradeCost,
  getOperatorXpForLevel,
  getTalentRollCost,
  isSectorUnlocked,
} from '../data/gameData';
import type {
  GearCategory,
  GearItem,
  GearKind,
  GearTier,
  OperationMilestoneDef,
  OperatorId,
  PlayerSaveData,
  TalentId,
} from '../types/game';

const STORAGE_KEY = 'vanguard_zero_save_v1';

export const MIN_INVENTORY_SLOTS = 15;
export const INVENTORY_SIZE = MIN_INVENTORY_SLOTS;
export const REQUISITION_COST = 75;
export const GOLDEN_CHEST_GEMS = 60;
export const OBSIDIAN_CRATE_COST = 220;
export const OBSIDIAN_CHEST_GEMS = 260;
export const OBSIDIAN_PITY_LIMIT = 10;

const VALID_GEAR_KINDS = new Set<GearKind>(Object.keys(GEAR_META) as GearKind[]);
const VALID_OPERATOR_IDS = new Set<OperatorId>(OPERATORS.map((o) => o.id));

function isValidTier(value: unknown): value is GearTier {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

function sanitizeGearItem(raw: unknown): GearItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.kind !== 'string' || !VALID_GEAR_KINDS.has(obj.kind as GearKind)) {
    return null;
  }
  const tier: GearTier = isValidTier(obj.tier) ? obj.tier : 1;
  const maxLvl = getGearMaxLevel(tier);
  const rawLvl =
    typeof obj.level === 'number' && Number.isFinite(obj.level)
      ? Math.floor(obj.level)
      : 1;
  const level = Math.max(1, Math.min(maxLvl, rawLvl));
  const id =
    typeof obj.id === 'string' && obj.id.trim().length > 0
      ? obj.id
      : createGearItem(obj.kind as GearKind, tier, level).id;
  return { id, kind: obj.kind as GearKind, tier, level };
}

function toNonNegInt(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.floor(value));
}

export function ensureSpareStashRow(inventory: (GearItem | null)[]): (GearItem | null)[] {
  const next = [...inventory];
  while (next.length < MIN_INVENTORY_SLOTS) {
    next.push(null);
  }
  const rem = next.length % 5;
  if (rem !== 0) {
    for (let i = 0; i < 5 - rem; i++) next.push(null);
  }
  if (!next.some((s) => s === null)) {
    for (let i = 0; i < 5; i++) next.push(null);
  }
  return next;
}

export function normalizeSaveData(raw: unknown): PlayerSaveData {
  const fallback = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const rawEquipped =
    obj.equipped && typeof obj.equipped === 'object'
      ? (obj.equipped as Record<string, unknown>)
      : {};

  const eqWeapon = sanitizeGearItem(rawEquipped.weapon);
  const eqArmor = sanitizeGearItem(rawEquipped.armor);
  const eqHelmet = sanitizeGearItem(rawEquipped.helmet);
  const eqSupport = sanitizeGearItem(rawEquipped.support);
  const eqChip = sanitizeGearItem(rawEquipped.chip);
  const eqBoots = sanitizeGearItem(rawEquipped.boots);

  const rawInv = Array.isArray(obj.inventory) ? obj.inventory : [];
  const parsedInv: (GearItem | null)[] = rawInv.map((item) => sanitizeGearItem(item));
  const inventory = ensureSpareStashRow(parsedInv);

  const rawPassives =
    obj.passives && typeof obj.passives === 'object'
      ? (obj.passives as Record<string, unknown>)
      : {};

  const defaultTalents = createDefaultTalents();
  const rawTalents =
    obj.talents && typeof obj.talents === 'object'
      ? (obj.talents as Record<string, unknown>)
      : {};
  const talents = { ...defaultTalents };
  for (const def of TALENT_DEFS) {
    talents[def.id] = Math.min(def.maxLevel, toNonNegInt(rawTalents[def.id], 0));
  }

  const rawClaimed = Array.isArray(obj.claimedMilestones) ? obj.claimedMilestones : [];
  const claimedMilestones = Array.from(
    new Set(rawClaimed.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0))
  );

  const rawPacks = Array.isArray(obj.purchasedPacks) ? obj.purchasedPacks : [];
  const purchasedPacks = Array.from(
    new Set(rawPacks.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0))
  );

  const rawUnlockedOps = Array.isArray(obj.unlockedOperators) ? obj.unlockedOperators : ['vanguard'];
  const unlockedOperators = Array.from(
    new Set<OperatorId>([
      'vanguard',
      ...rawUnlockedOps.filter((id): id is OperatorId => typeof id === 'string' && VALID_OPERATOR_IDS.has(id as OperatorId)),
    ])
  );
  const rawSelOp = typeof obj.selectedOperator === 'string' && VALID_OPERATOR_IDS.has(obj.selectedOperator as OperatorId)
    ? (obj.selectedOperator as OperatorId)
    : 'vanguard';
  const selectedOperator = unlockedOperators.includes(rawSelOp) ? rawSelOp : 'vanguard';

  const updatedAt =
    typeof obj.updatedAt === 'string' && !Number.isNaN(Date.parse(obj.updatedAt))
      ? obj.updatedAt
      : fallback.updatedAt;

  return {
    version: 3,
    operatorLevel: Math.max(1, toNonNegInt(obj.operatorLevel, 1)),
    operatorXp: toNonNegInt(obj.operatorXp, 0),
    credits: toNonNegInt(obj.credits, fallback.credits),
    gems: toNonNegInt(obj.gems, fallback.gems),
    parts: toNonNegInt(obj.parts, 0),
    obsidianPity: Math.min(OBSIDIAN_PITY_LIMIT, toNonNegInt(obj.obsidianPity, 0)),
    selectedOperator,
    unlockedOperators,
    selectedSector: (() => {
      const rawSec = Math.max(0, Math.min(2, toNonNegInt(obj.selectedSector, 0)));
      const hw = toNonNegInt(obj.highestWave, 0);
      return isSectorUnlocked(rawSec, hw) ? rawSec : 0;
    })(),
    purchasedPacks,
    claimedMilestones,
    highestWave: toNonNegInt(obj.highestWave, 0),
    totalKills: toNonNegInt(obj.totalKills, 0),
    totalRuns: toNonNegInt(obj.totalRuns, 0),
    passives: {
      hp: Math.min(25, toNonNegInt(rawPassives.hp, 0)),
      fireRate: Math.min(25, toNonNegInt(rawPassives.fireRate, 0)),
      armorPen: Math.min(25, toNonNegInt(rawPassives.armorPen, 0)),
      critChance: Math.min(25, toNonNegInt(rawPassives.critChance, 0)),
    },
    talents,
    talentUpgradeCount: toNonNegInt(
      obj.talentUpgradeCount,
      Object.values(talents).reduce((a, b) => a + b, 0)
    ),
    equipped: {
      weapon:
        eqWeapon && GEAR_META[eqWeapon.kind].category === 'weapon'
          ? eqWeapon
          : fallback.equipped.weapon,
      armor: eqArmor && GEAR_META[eqArmor.kind].category === 'armor' ? eqArmor : null,
      helmet: eqHelmet && GEAR_META[eqHelmet.kind].category === 'helmet' ? eqHelmet : null,
      support: eqSupport && GEAR_META[eqSupport.kind].category === 'support' ? eqSupport : null,
      chip: eqChip && GEAR_META[eqChip.kind].category === 'chip' ? eqChip : null,
      boots: eqBoots && GEAR_META[eqBoots.kind].category === 'boots' ? eqBoots : null,
    },
    inventory,
    soundEnabled: typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : true,
    cameraMode: obj.cameraMode === 'archero' ? 'archero' : 'tactical',
    graphicsQuality: obj.graphicsQuality === 'low' ? 'low' : 'high',
    renderStyle: obj.renderStyle === 'hd3d' ? 'hd3d' : 'pixel',
    language:
      obj.language === 'th' || obj.language === 'zh' || obj.language === 'ja'
        ? obj.language
        : 'en',
    difficultyMode: obj.difficultyMode === 'hero' ? 'hero' : 'normal',
    loginStreak: Math.max(1, Math.min(7, toNonNegInt(obj.loginStreak, 1))),
    lastLoginDate: typeof obj.lastLoginDate === 'string' ? obj.lastLoginDate : '',
    claimedStreakDate: typeof obj.claimedStreakDate === 'string' ? obj.claimedStreakDate : '',
    lastFreeCrateAt: toNonNegInt(obj.lastFreeCrateAt, 0),
    dailyDate: typeof obj.dailyDate === 'string' ? obj.dailyDate : '',
    dailyKills: toNonNegInt(obj.dailyKills, 0),
    dailyWaves: toNonNegInt(obj.dailyWaves, 0),
    dailyCrates: toNonNegInt(obj.dailyCrates, 0),
    dailyClaimedIds: Array.isArray(obj.dailyClaimedIds)
      ? obj.dailyClaimedIds.filter((x): x is string => typeof x === 'string')
      : [],
    dailyChallengeClearedDate:
      typeof obj.dailyChallengeClearedDate === 'string' ? obj.dailyChallengeClearedDate : '',
    updatedAt,
  };
}

export function loadLocalSave(): PlayerSaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSaveData();
    return normalizeSaveData(JSON.parse(raw));
  } catch {
    return createDefaultSaveData();
  }
}

export function saveLocalSave(data: PlayerSaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota/private-browsing errors
  }
}

export function clearLocalSave(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function getSaveProgressScore(save: PlayerSaveData): number {
  const talentSum = Object.values(save.talents ?? {}).reduce((a, b) => a + b, 0);
  return (
    save.highestWave * 1000 +
    save.operatorLevel * 120 +
    save.totalKills * 2 +
    save.totalRuns * 20 +
    talentSum * 50 +
    save.unlockedOperators.length * 400
  );
}

export function mergeRemoteAndLocalSave(
  local: PlayerSaveData,
  remote: PlayerSaveData | null
): PlayerSaveData {
  const normLocal = normalizeSaveData(local);
  if (!remote) return normLocal;
  const normRemote = normalizeSaveData(remote);

  const localScore = getSaveProgressScore(normLocal);
  const remoteScore = getSaveProgressScore(normRemote);

  if (remoteScore > localScore) return normRemote;
  if (localScore > remoteScore) return normLocal;

  const localTs = Date.parse(normLocal.updatedAt) || 0;
  const remoteTs = Date.parse(normRemote.updatedAt) || 0;
  return remoteTs >= localTs ? normRemote : normLocal;
}

// ==================== 3-INTO-1 ARCHERO FUSE SYSTEM ====================

export function canEquipInSlot(item: GearItem, slot: GearCategory): boolean {
  return GEAR_META[item.kind].category === slot;
}

export function canMergeItems(a: GearItem | null, b: GearItem | null): boolean {
  if (!a || !b) return false;
  if (a.id === b.id) return false;
  return a.kind === b.kind && a.tier === b.tier && a.tier < 5;
}

export function canFuseThree(items: (GearItem | null)[]): boolean {
  if (items.length !== 3) return false;
  const [a, b, c] = items;
  if (!a || !b || !c) return false;
  if (a.id === b.id || a.id === c.id || b.id === c.id) return false;
  return a.kind === b.kind && a.kind === c.kind && a.tier === b.tier && a.tier === c.tier && a.tier < 5;
}

export function getInvestedUpgradeRefund(item: GearItem): { credits: number; parts: number } {
  const lvl = getGearLevel(item);
  if (lvl <= 1) return { credits: 0, parts: 0 };
  let credits = 0;
  let parts = 0;
  for (let l = 1; l < lvl; l++) {
    const cost = getGearUpgradeCost({ ...item, level: l });
    credits += cost.credits;
    parts += cost.parts;
  }
  return { credits, parts };
}

export function fuseThreeItems(
  primary: GearItem,
  mat1: GearItem,
  mat2: GearItem
): { result: GearItem; refundCredits: number; refundParts: number } {
  const nextTier = Math.min(5, primary.tier + 1) as GearTier;
  const maxLvl = Math.max(getGearLevel(primary), getGearLevel(mat1), getGearLevel(mat2));
  const r1 = getInvestedUpgradeRefund(mat1);
  const r2 = getInvestedUpgradeRefund(mat2);
  return {
    result: createGearItem(primary.kind, nextTier, maxLvl),
    refundCredits: r1.credits + r2.credits,
    refundParts: r1.parts + r2.parts,
  };
}

// Backward-compatible alias (still used by legacy callers if any)
export function mergeTwoItems(a: GearItem, b: GearItem): GearItem {
  const nextTier = Math.min(5, a.tier + 1) as GearTier;
  const keepLevel = Math.max(getGearLevel(a), getGearLevel(b));
  return createGearItem(a.kind, nextTier, keepLevel);
}

export function countAvailableMerges(save: PlayerSaveData): number {
  const counts = new Map<string, number>();
  const all: (GearItem | null)[] = [
    save.equipped.weapon,
    save.equipped.armor,
    save.equipped.helmet,
    save.equipped.support,
    save.equipped.chip,
    save.equipped.boots,
    ...save.inventory,
  ];
  for (const item of all) {
    if (!item || item.tier >= 5) continue;
    const key = `${item.kind}:${item.tier}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let triplets = 0;
  for (const count of counts.values()) {
    triplets += Math.floor(count / 3);
  }
  return triplets;
}

export function autoMergeAllGear(save: PlayerSaveData): {
  save: PlayerSaveData;
  mergeCount: number;
  refundCredits: number;
  refundParts: number;
} {
  let equipped = { ...save.equipped };
  let inventory = [...save.inventory];
  let mergeCount = 0;
  let refundCredits = 0;
  let refundParts = 0;

  const eqSlots: GearCategory[] = ['weapon', 'armor', 'helmet', 'support', 'chip', 'boots'];

  let progress = true;
  while (progress) {
    progress = false;
    type Loc =
      | { loc: 'equipped'; slot: GearCategory; item: GearItem }
      | { loc: 'inventory'; index: number; item: GearItem };

    const groups = new Map<string, Loc[]>();
    for (const slot of eqSlots) {
      const it = equipped[slot];
      if (it && it.tier < 5) {
        const key = `${it.kind}:${it.tier}`;
        const list = groups.get(key) ?? [];
        list.push({ loc: 'equipped', slot, item: it });
        groups.set(key, list);
      }
    }
    for (let i = 0; i < inventory.length; i++) {
      const it = inventory[i];
      if (it && it.tier < 5) {
        const key = `${it.kind}:${it.tier}`;
        const list = groups.get(key) ?? [];
        list.push({ loc: 'inventory', index: i, item: it });
        groups.set(key, list);
      }
    }

    for (const list of groups.values()) {
      if (list.length >= 3) {
        const [first, second, third] = list;
        const fused = fuseThreeItems(first.item, second.item, third.item);
        if (first.loc === 'equipped') {
          equipped[first.slot] = fused.result;
        } else {
          inventory[first.index] = fused.result;
        }
        for (const mat of [second, third]) {
          if (mat.loc === 'equipped') {
            equipped[mat.slot] = null;
          } else {
            inventory[mat.index] = null;
          }
        }
        mergeCount += 1;
        refundCredits += fused.refundCredits;
        refundParts += fused.refundParts;
        progress = true;
        break;
      }
    }
  }

  return {
    save: {
      ...save,
      credits: save.credits + refundCredits,
      parts: save.parts + refundParts,
      equipped,
      inventory: ensureSpareStashRow(inventory),
    },
    mergeCount,
    refundCredits,
    refundParts,
  };
}

// ==================== SALVAGE & GEAR LEVELING ====================

export function getSalvageYield(item: GearItem): { credits: number; parts: number } {
  const lvl = getGearLevel(item);
  const credits = Math.round(22 * item.tier * item.tier + (lvl - 1) * 14);
  const parts = Math.round(4 * item.tier + (lvl - 1) * 2);
  return { credits, parts };
}

export function getSalvageValue(item: GearItem): number {
  return getSalvageYield(item).credits;
}

export function upgradeGearItemLevel(
  item: GearItem,
  credits: number,
  parts: number
): { item: GearItem; credits: number; parts: number } | null {
  const currentLvl = getGearLevel(item);
  const maxLvl = getGearMaxLevel(item.tier);
  if (currentLvl >= maxLvl) return null;
  const cost = getGearUpgradeCost(item);
  if (credits < cost.credits || parts < cost.parts) return null;
  return {
    item: { ...item, level: currentLvl + 1 },
    credits: credits - cost.credits,
    parts: parts - cost.parts,
  };
}

// ==================== SMART 18-GEAR DROP ROLLS ====================

const STANDARD_POOL: { kind: GearKind; weight: number }[] = [
  { kind: 'pistol', weight: 6 },
  { kind: 'rifle', weight: 8 },
  { kind: 'shotgun', weight: 7 },
  { kind: 'smg', weight: 8 },
  { kind: 'sniper', weight: 5 },
  { kind: 'railgun', weight: 4 },
  { kind: 'vibro_blade', weight: 7 },
  { kind: 'breach_axe', weight: 5 },
  { kind: 'exo_plate', weight: 7 },
  { kind: 'stealth_vest', weight: 6 },
  { kind: 'juggernaut_rig', weight: 5 },
  { kind: 'tac_helmet', weight: 7 },
  { kind: 'nvg_visor', weight: 6 },
  { kind: 'drone', weight: 6 },
  { kind: 'medkit', weight: 6 },
  { kind: 'cryo_module', weight: 5 },
  { kind: 'ap_chip', weight: 6 },
  { kind: 'overclock_chip', weight: 6 },
  { kind: 'combat_boots', weight: 6 },
  { kind: 'magnetic_boots', weight: 6 },
];

const PREMIUM_POOL = STANDARD_POOL.filter((e) => e.kind !== 'pistol');

function countOwnedByKindAndTier(save?: PlayerSaveData): Map<string, number> {
  const counts = new Map<string, number>();
  if (!save) return counts;
  const all: (GearItem | null)[] = [
    save.equipped.weapon,
    save.equipped.armor,
    save.equipped.helmet,
    save.equipped.support,
    save.equipped.chip,
    save.equipped.boots,
    ...save.inventory,
  ];
  for (const item of all) {
    if (!item) continue;
    const key = `${item.kind}:${item.tier}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

function pickSmartKind(
  pool: { kind: GearKind; weight: number }[],
  tier: GearTier,
  save?: PlayerSaveData
): GearKind {
  const counts = countOwnedByKindAndTier(save);
  const adjusted = pool.map((entry) => {
    let w = entry.weight;
    const exactCount = counts.get(`${entry.kind}:${tier}`) ?? 0;
    // Smart Archero "almost-there" pacing: when holding 2 copies of the same item (1 away from 3->1 fuse!),
    // slightly reduce that exact final piece's weight so completing high merges feels thrilling & earned.
    if (exactCount >= 2 && tier >= 2) {
      w *= 0.42;
    } else if (exactCount >= 2 && tier === 1) {
      w *= 0.65;
    }
    return { kind: entry.kind, weight: w };
  });

  const total = adjusted.reduce((acc, e) => acc + e.weight, 0);
  let roll = Math.random() * total;
  for (const entry of adjusted) {
    roll -= entry.weight;
    if (roll <= 0) return entry.kind;
  }
  return adjusted[adjusted.length - 1].kind;
}

export function rollRequisitionCrate(save?: PlayerSaveData): GearItem {
  const tier: GearTier = Math.random() < 0.84 ? 1 : 2;
  const kind = pickSmartKind(STANDARD_POOL, tier, save);
  return createGearItem(kind, tier, 1);
}

export function rollObsidianCrate(
  currentPity: number,
  save?: PlayerSaveData
): { item: GearItem; nextPity: number; hitPity: boolean } {
  const nextCount = Math.max(0, Math.floor(currentPity)) + 1;
  const hitPity = nextCount >= OBSIDIAN_PITY_LIMIT;
  let tier: GearTier;
  if (hitPity) {
    tier = 4; // Guaranteed MK-IV Epic on 10/10 pity!
  } else {
    const r = Math.random();
    if (r < 0.08) tier = 4; // 8% Epic MK-IV
    else if (r < 0.34) tier = 3; // 26% Rare MK-III
    else tier = 2; // 66% Great MK-II
  }
  const kind = pickSmartKind(PREMIUM_POOL, tier, save);
  const item = createGearItem(kind, tier, 1);
  return {
    item,
    nextPity: tier >= 4 ? 0 : nextCount,
    hitPity,
  };
}

export function addLootToInventory(
  save: PlayerSaveData,
  items: GearItem[]
): { save: PlayerSaveData; overflowCredits: number; overflowParts: number } {
  const nextInv = ensureSpareStashRow(save.inventory);
  for (const item of items) {
    let emptyIdx = nextInv.findIndex((slot) => slot === null);
    if (emptyIdx === -1) {
      emptyIdx = nextInv.length;
      for (let i = 0; i < 5; i++) nextInv.push(null);
    }
    nextInv[emptyIdx] = item;
  }
  return {
    save: {
      ...save,
      inventory: ensureSpareStashRow(nextInv),
    },
    overflowCredits: 0,
    overflowParts: 0,
  };
}

export function applyOperatorXp(save: PlayerSaveData, xpGain: number): PlayerSaveData {
  if (xpGain <= 0) return save;
  let level = save.operatorLevel;
  let xp = save.operatorXp + Math.round(xpGain);
  let needed = getOperatorXpForLevel(level);
  while (xp >= needed) {
    xp -= needed;
    level += 1;
    needed = getOperatorXpForLevel(level);
  }
  return { ...save, operatorLevel: level, operatorXp: xp };
}

// ==================== ARCHERO RANDOM TALENT ROLL ====================

export function rollRandomTalentUpgrade(
  save: PlayerSaveData
): { save: PlayerSaveData; upgradedTalent: TalentId } | null {
  const cost = getTalentRollCost(save.talentUpgradeCount);
  if (save.credits < cost) return null;

  const eligible = TALENT_DEFS.filter((t) => (save.talents[t.id] ?? 0) < t.maxLevel);
  if (eligible.length === 0) return null;

  // Weight slightly toward lower-level talents so progression stays balanced
  const minLvl = Math.min(...eligible.map((t) => save.talents[t.id] ?? 0));
  const weighted = eligible.map((t) => ({
    id: t.id,
    weight: (save.talents[t.id] ?? 0) <= minLvl + 1 ? 2.2 : 1.0,
  }));
  const total = weighted.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * total;
  let picked = weighted[0].id;
  for (const w of weighted) {
    r -= w.weight;
    if (r <= 0) {
      picked = w.id;
      break;
    }
  }

  return {
    upgradedTalent: picked,
    save: {
      ...save,
      credits: save.credits - cost,
      talentUpgradeCount: save.talentUpgradeCount + 1,
      talents: {
        ...save.talents,
        [picked]: (save.talents[picked] ?? 0) + 1,
      },
    },
  };
}

// ==================== OPERATION MILESTONES ====================

export function getMilestoneProgress(
  save: PlayerSaveData,
  def: OperationMilestoneDef
): { current: number; target: number; completed: boolean; claimed: boolean } {
  const current =
    def.requirementType === 'wave'
      ? save.highestWave
      : def.requirementType === 'kills'
        ? save.totalKills
        : save.totalRuns;
  const claimed = save.claimedMilestones.includes(def.id);
  return { current, target: def.target, completed: current >= def.target, claimed };
}

export function countClaimableMilestones(save: PlayerSaveData): number {
  let count = 0;
  for (const def of OPERATION_MILESTONES) {
    const p = getMilestoneProgress(save, def);
    if (p.completed && !p.claimed) count += 1;
  }
  return count;
}

export function claimOperationMilestone(
  save: PlayerSaveData,
  milestoneId: string
): PlayerSaveData {
  const def = OPERATION_MILESTONES.find((m) => m.id === milestoneId);
  if (!def) return save;
  const progress = getMilestoneProgress(save, def);
  if (!progress.completed || progress.claimed) return save;

  let nextSave: PlayerSaveData = {
    ...save,
    credits: save.credits + def.rewardCredits,
    parts: save.parts + def.rewardParts,
    gems: save.gems + (def.rewardGems ?? 0),
    claimedMilestones: [...save.claimedMilestones, def.id],
  };

  if (def.rewardGear) {
    const drop = createGearItem(def.rewardGear.kind, def.rewardGear.tier, 1);
    nextSave = addLootToInventory(nextSave, [drop]).save;
  }

  return nextSave;
}

// ==================== DAILY OPS, LOGIN STREAK & FREE CRATE ====================

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function syncDailyState(save: PlayerSaveData): PlayerSaveData {
  const today = getTodayDateKey();
  let changed = false;
  let next = save;

  if (save.dailyDate !== today) {
    next = {
      ...next,
      dailyDate: today,
      dailyKills: 0,
      dailyWaves: 0,
      dailyCrates: 0,
      dailyClaimedIds: [],
    };
    changed = true;
  }

  if (next.lastLoginDate !== today) {
    let nextStreak = 1;
    if (next.lastLoginDate) {
      const prevMs = Date.parse(next.lastLoginDate + 'T00:00:00');
      const todayMs = Date.parse(today + 'T00:00:00');
      const diffDays = Math.round((todayMs - prevMs) / 86400000);
      if (diffDays === 1) {
        nextStreak = next.loginStreak >= 7 ? 1 : next.loginStreak + 1;
      } else if (diffDays === 0) {
        nextStreak = next.loginStreak;
      }
    }
    next = {
      ...next,
      lastLoginDate: today,
      loginStreak: nextStreak,
    };
    changed = true;
  }

  return changed ? next : save;
}

export function canClaimDailyLogin(save: PlayerSaveData): boolean {
  return save.claimedStreakDate !== getTodayDateKey();
}

export function claimDailyLoginReward(save: PlayerSaveData): PlayerSaveData {
  const synced = syncDailyState(save);
  const today = getTodayDateKey();
  if (synced.claimedStreakDate === today) return synced;

  const dayIdx = Math.max(0, Math.min(6, (synced.loginStreak || 1) - 1));
  const reward = LOGIN_STREAK_REWARDS[dayIdx] ?? LOGIN_STREAK_REWARDS[0];
  let nextSave: PlayerSaveData = {
    ...synced,
    credits: synced.credits + reward.credits,
    gems: synced.gems + reward.gems,
    parts: synced.parts + reward.parts,
    claimedStreakDate: today,
  };
  if (reward.bonusGear) {
    const drop = createGearItem(reward.bonusGear.kind, reward.bonusGear.tier, 1);
    nextSave = addLootToInventory(nextSave, [drop]).save;
  }
  return nextSave;
}

export function getDailyQuestProgress(save: PlayerSaveData, id: string): {
  current: number;
  target: number;
  completed: boolean;
  claimed: boolean;
} {
  const synced = syncDailyState(save);
  const def = DAILY_QUEST_DEFS.find((d) => d.id === id) ?? DAILY_QUEST_DEFS[0];
  const current =
    id === 'daily_kills'
      ? synced.dailyKills
      : id === 'daily_waves'
        ? synced.dailyWaves
        : synced.dailyCrates;
  const claimed = synced.dailyClaimedIds.includes(id);
  return {
    current,
    target: def.target,
    completed: current >= def.target,
    claimed,
  };
}

export function claimDailyQuest(save: PlayerSaveData, questId: string): PlayerSaveData {
  const synced = syncDailyState(save);
  const def = DAILY_QUEST_DEFS.find((d) => d.id === questId);
  if (!def) return synced;
  const p = getDailyQuestProgress(synced, questId);
  if (!p.completed || p.claimed) return synced;
  return {
    ...synced,
    credits: synced.credits + def.rewardCredits,
    gems: synced.gems + def.rewardGems,
    parts: synced.parts + def.rewardParts,
    dailyClaimedIds: [...synced.dailyClaimedIds, questId],
  };
}

export function canClaimFreeDailyCrate(save: PlayerSaveData, now = Date.now()): boolean {
  const COOLDOWN_MS = 24 * 60 * 60 * 1000;
  return now - (save.lastFreeCrateAt ?? 0) >= COOLDOWN_MS;
}

export function countClaimableDailyOps(save: PlayerSaveData): number {
  const synced = syncDailyState(save);
  let count = canClaimDailyLogin(synced) ? 1 : 0;
  if (canClaimFreeDailyCrate(synced)) count += 1;
  for (const def of DAILY_QUEST_DEFS) {
    const p = getDailyQuestProgress(synced, def.id);
    if (p.completed && !p.claimed) count += 1;
  }
  return count;
}
