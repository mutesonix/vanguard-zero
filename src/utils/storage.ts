import {
  GEAR_META,
  OPERATION_MILESTONES,
  createDefaultSaveData,
  createGearItem,
  getGearLevel,
  getGearMaxLevel,
  getGearUpgradeCost,
  getOperatorXpForLevel,
} from '../data/gameData';
import type {
  EquippedLoadout,
  GearCategory,
  GearItem,
  GearKind,
  GearTier,
  OperationMilestoneDef,
  PassiveUpgrades,
  PlayerSaveData,
} from '../types/game';

export const LOCAL_SAVE_KEY = 'vanguard_zero_save_v1';
export const REQUISITION_COST = 75;
export const OBSIDIAN_CRATE_COST = 220;
export const OBSIDIAN_PITY_LIMIT = 5;
export const MIN_INVENTORY_SLOTS = 12;
export const INVENTORY_SIZE = MIN_INVENTORY_SLOTS;

const VALID_GEAR_KINDS: GearKind[] = [
  'pistol',
  'rifle',
  'shotgun',
  'railgun',
  'exo_plate',
  'drone',
  'medkit',
];

const FIELD_CRATE_POOL: { kind: GearKind; weight: number }[] = [
  { kind: 'pistol', weight: 16 },
  { kind: 'rifle', weight: 18 },
  { kind: 'shotgun', weight: 16 },
  { kind: 'railgun', weight: 10 },
  { kind: 'exo_plate', weight: 16 },
  { kind: 'drone', weight: 12 },
  { kind: 'medkit', weight: 12 },
];

const OBSIDIAN_CRATE_POOL: { kind: GearKind; weight: number }[] = [
  { kind: 'rifle', weight: 20 },
  { kind: 'shotgun', weight: 18 },
  { kind: 'railgun', weight: 16 },
  { kind: 'exo_plate', weight: 18 },
  { kind: 'drone', weight: 14 },
  { kind: 'medkit', weight: 14 },
];

function rollWeightedKind(pool: { kind: GearKind; weight: number }[]): GearKind {
  const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
  let r = Math.random() * total;
  for (const entry of pool) {
    r -= entry.weight;
    if (r <= 0) return entry.kind;
  }
  return pool[pool.length - 1].kind;
}

function buildSmartWeightedPool(
  pool: { kind: GearKind; weight: number }[],
  tier: GearTier,
  save?: PlayerSaveData
): { kind: GearKind; weight: number }[] {
  if (!save) return pool;

  const counts = new Map<string, number>();
  const hasHighTier = new Set<GearKind>();

  const recordItem = (item: GearItem | null) => {
    if (!item) return;
    const key = `${item.kind}:${item.tier}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (item.tier >= 2) {
      hasHighTier.add(item.kind);
    }
  };

  recordItem(save.equipped.weapon);
  recordItem(save.equipped.armor);
  recordItem(save.equipped.support);
  for (const item of save.inventory) {
    recordItem(item);
  }

  return pool.map((entry) => {
    const sameTierCount = counts.get(`${entry.kind}:${tier}`) ?? 0;
    const isNearHighTierMerge =
      (tier >= 2 && sameTierCount >= 1) ||
      (tier === 1 && sameTierCount >= 1 && hasHighTier.has(entry.kind));

    return {
      kind: entry.kind,
      weight: isNearHighTierMerge ? entry.weight * 0.42 : entry.weight,
    };
  });
}

export function ensureSpareStashRow(inventory: (GearItem | null)[]): (GearItem | null)[] {
  let lastOccupiedIdx = -1;
  for (let i = inventory.length - 1; i >= 0; i--) {
    if (inventory[i] !== null) {
      lastOccupiedIdx = i;
      break;
    }
  }

  const occupiedRowsLen = Math.ceil((lastOccupiedIdx + 1) / 4) * 4;
  let targetLen = Math.max(MIN_INVENTORY_SLOTS, occupiedRowsLen);

  const next: (GearItem | null)[] = Array(targetLen).fill(null);
  for (let i = 0; i <= lastOccupiedIdx; i++) {
    next[i] = inventory[i] ?? null;
  }

  if (!next.includes(null)) {
    next.push(null, null, null, null);
  }

  return next;
}

function isValidGearKind(value: unknown): value is GearKind {
  return typeof value === 'string' && VALID_GEAR_KINDS.includes(value as GearKind);
}

function isValidGearTier(value: unknown): value is GearTier {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
}

function sanitizeGearItem(raw: unknown): GearItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<GearItem>;
  if (!isValidGearKind(candidate.kind) || !isValidGearTier(candidate.tier)) {
    return null;
  }
  const maxLvl = getGearMaxLevel(candidate.tier);
  const rawLevel =
    typeof candidate.level === 'number' && Number.isFinite(candidate.level)
      ? Math.floor(candidate.level)
      : 1;
  const level = Math.max(1, Math.min(maxLvl, rawLevel));
  const id =
    typeof candidate.id === 'string' && candidate.id.trim().length > 0
      ? candidate.id
      : createGearItem(candidate.kind, candidate.tier, level).id;
  return {
    id,
    kind: candidate.kind,
    tier: candidate.tier,
    level,
  };
}

function clampNonNegInt(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.floor(value));
}

export function normalizeSaveData(raw: unknown): PlayerSaveData {
  const fallback = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const data = raw as Partial<PlayerSaveData>;
  const rawPassives = (data.passives ?? {}) as Partial<PassiveUpgrades>;
  const passives: PassiveUpgrades = {
    hp: Math.min(25, clampNonNegInt(rawPassives.hp, 0)),
    fireRate: Math.min(25, clampNonNegInt(rawPassives.fireRate, 0)),
    armorPen: Math.min(25, clampNonNegInt(rawPassives.armorPen, 0)),
    critChance: Math.min(25, clampNonNegInt(rawPassives.critChance, 0)),
  };

  const rawEquipped = (data.equipped ?? {}) as Partial<EquippedLoadout>;
  const eqWeapon = sanitizeGearItem(rawEquipped.weapon);
  const eqArmor = sanitizeGearItem(rawEquipped.armor);
  const eqSupport = sanitizeGearItem(rawEquipped.support);

  const equipped: EquippedLoadout = {
    weapon: eqWeapon && canEquipInSlot(eqWeapon, 'weapon') ? eqWeapon : null,
    armor: eqArmor && canEquipInSlot(eqArmor, 'armor') ? eqArmor : null,
    support: eqSupport && canEquipInSlot(eqSupport, 'support') ? eqSupport : null,
  };

  const rawInventory: (GearItem | null)[] = Array.isArray(data.inventory)
    ? data.inventory.map((slot) => sanitizeGearItem(slot))
    : fallback.inventory.slice();
  const inventory = ensureSpareStashRow(rawInventory);

  const claimedMilestones = Array.isArray(data.claimedMilestones)
    ? Array.from(
        new Set(
          data.claimedMilestones.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          )
        )
      )
    : [];

  const operatorLevel = Math.max(1, clampNonNegInt(data.operatorLevel, 1));
  const updatedAt =
    typeof data.updatedAt === 'string' && !Number.isNaN(Date.parse(data.updatedAt))
      ? data.updatedAt
      : new Date().toISOString();

  return {
    version: typeof data.version === 'number' ? data.version : 2,
    operatorLevel,
    operatorXp: clampNonNegInt(data.operatorXp, 0),
    credits: clampNonNegInt(data.credits, fallback.credits),
    parts: clampNonNegInt(data.parts, 0),
    obsidianPity: Math.min(OBSIDIAN_PITY_LIMIT, clampNonNegInt(data.obsidianPity, 0)),
    claimedMilestones,
    highestWave: clampNonNegInt(data.highestWave, 0),
    totalKills: clampNonNegInt(data.totalKills, 0),
    totalRuns: clampNonNegInt(data.totalRuns, 0),
    passives,
    equipped,
    inventory,
    soundEnabled: typeof data.soundEnabled === 'boolean' ? data.soundEnabled : true,
    updatedAt,
  };
}

export function loadLocalSave(): PlayerSaveData {
  try {
    const raw = window.localStorage.getItem(LOCAL_SAVE_KEY);
    if (!raw) {
      const fresh = createDefaultSaveData();
      saveLocalSave(fresh);
      return fresh;
    }
    const parsed: unknown = JSON.parse(raw);
    return normalizeSaveData(parsed);
  } catch {
    return createDefaultSaveData();
  }
}

export function saveLocalSave(data: PlayerSaveData): void {
  try {
    const normalized = normalizeSaveData(data);
    window.localStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

export function clearLocalSave(): void {
  try {
    window.localStorage.removeItem(LOCAL_SAVE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function isFreshStarterSave(save: PlayerSaveData): boolean {
  const passiveSum =
    save.passives.hp +
    save.passives.fireRate +
    save.passives.armorPen +
    save.passives.critChance;
  return (
    save.highestWave === 0 &&
    save.operatorLevel === 1 &&
    save.operatorXp === 0 &&
    save.totalKills === 0 &&
    save.totalRuns === 0 &&
    passiveSum === 0 &&
    save.claimedMilestones.length === 0
  );
}

export function mergeRemoteAndLocalSave(
  local: PlayerSaveData,
  remote: PlayerSaveData | null
): PlayerSaveData {
  const normLocal = normalizeSaveData(local);
  if (!remote) return normLocal;

  const normRemote = normalizeSaveData(remote);
  const localFresh = isFreshStarterSave(normLocal);
  const remoteFresh = isFreshStarterSave(normRemote);

  if (localFresh && !remoteFresh) return normRemote;
  if (remoteFresh && !localFresh) return normLocal;

  if (normRemote.highestWave !== normLocal.highestWave) {
    return normRemote.highestWave > normLocal.highestWave ? normRemote : normLocal;
  }

  if (normRemote.operatorLevel !== normLocal.operatorLevel) {
    return normRemote.operatorLevel > normLocal.operatorLevel ? normRemote : normLocal;
  }

  const localTs = Date.parse(normLocal.updatedAt) || 0;
  const remoteTs = Date.parse(normRemote.updatedAt) || 0;

  if (remoteTs !== localTs) {
    return remoteTs > localTs ? normRemote : normLocal;
  }

  return normRemote.totalKills >= normLocal.totalKills ? normRemote : normLocal;
}

export function canMergeItems(a: GearItem | null, b: GearItem | null): boolean {
  if (!a || !b) return false;
  return a.id !== b.id && a.kind === b.kind && a.tier === b.tier && a.tier < 5;
}

export function mergeTwoItems(a: GearItem, b: GearItem): GearItem {
  if (!canMergeItems(a, b)) {
    throw new Error(`Cannot merge gear items ${a.kind} T${a.tier} and ${b.kind} T${b.tier}`);
  }
  const nextTier = Math.min(5, a.tier + 1) as GearTier;
  const preservedLevel = Math.max(getGearLevel(a), getGearLevel(b));
  return createGearItem(a.kind, nextTier, preservedLevel);
}

export function getSalvageYield(item: GearItem): { credits: number; parts: number } {
  const lvl = getGearLevel(item);
  const credits = Math.round(20 * item.tier * item.tier + (lvl - 1) * (12 + item.tier * 4));
  const parts = Math.round(4 * item.tier * item.tier + (lvl - 1) * (2 + item.tier));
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
  const currentLevel = getGearLevel(item);
  const maxLevel = getGearMaxLevel(item.tier);
  if (currentLevel >= maxLevel) return null;

  const cost = getGearUpgradeCost(item);
  if (credits < cost.credits || parts < cost.parts) return null;

  return {
    item: {
      ...item,
      level: currentLevel + 1,
    },
    credits: credits - cost.credits,
    parts: parts - cost.parts,
  };
}

export function canEquipInSlot(item: GearItem, slot: GearCategory): boolean {
  return GEAR_META[item.kind].category === slot;
}

export function rollRequisitionCrate(save?: PlayerSaveData): GearItem {
  const tier: GearTier = Math.random() < 0.14 ? 2 : 1;
  const kind = rollWeightedKind(buildSmartWeightedPool(FIELD_CRATE_POOL, tier, save));
  return createGearItem(kind, tier, 1);
}

export function rollObsidianCrate(
  currentPity: number,
  save?: PlayerSaveData
): {
  item: GearItem;
  nextPity: number;
  hitPity: boolean;
} {
  const safePity = Math.max(0, Math.floor(currentPity));

  if (safePity + 1 >= OBSIDIAN_PITY_LIMIT) {
    const kind = rollWeightedKind(buildSmartWeightedPool(OBSIDIAN_CRATE_POOL, 3, save));
    return {
      item: createGearItem(kind, 3, 1),
      nextPity: 0,
      hitPity: true,
    };
  }

  const isTier3 = Math.random() < 0.18;
  const tier: GearTier = isTier3 ? 3 : 2;
  const kind = rollWeightedKind(buildSmartWeightedPool(OBSIDIAN_CRATE_POOL, tier, save));
  return {
    item: createGearItem(kind, tier, 1),
    nextPity: isTier3 ? 0 : safePity + 1,
    hitPity: false,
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
      nextInv.push(null, null, null, null);
    }
    nextInv[emptyIdx] = item;
  }

  return {
    save: {
      ...save,
      inventory: ensureSpareStashRow(nextInv),
      updatedAt: new Date().toISOString(),
    },
    overflowCredits: 0,
    overflowParts: 0,
  };
}

export function applyOperatorXp(save: PlayerSaveData, xpGain: number): PlayerSaveData {
  const gain = Math.max(0, Math.floor(xpGain));
  if (gain === 0) return save;

  let level = save.operatorLevel;
  let xp = save.operatorXp + gain;

  while (xp >= getOperatorXpForLevel(level)) {
    xp -= getOperatorXpForLevel(level);
    level += 1;
  }

  return {
    ...save,
    operatorLevel: level,
    operatorXp: xp,
    updatedAt: new Date().toISOString(),
  };
}

export function countAvailableMerges(save: PlayerSaveData): number {
  const counts = new Map<string, number>();
  const addItem = (item: GearItem | null) => {
    if (!item || item.tier >= 5) return;
    const key = `${item.kind}:${item.tier}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  };

  addItem(save.equipped.weapon);
  addItem(save.equipped.armor);
  addItem(save.equipped.support);
  for (const item of save.inventory) {
    addItem(item);
  }

  let pairs = 0;
  for (const count of counts.values()) {
    pairs += Math.floor(count / 2);
  }
  return pairs;
}

export function autoMergeAllGear(save: PlayerSaveData): {
  save: PlayerSaveData;
  mergedItems: GearItem[];
} {
  const equipped: EquippedLoadout = { ...save.equipped };
  const inventory: (GearItem | null)[] = ensureSpareStashRow(save.inventory);

  const mergedItems: GearItem[] = [];
  let changed = true;

  while (changed) {
    changed = false;

    // 1. Prioritize upgrading equipped slots with matching inventory items
    const slots: GearCategory[] = ['weapon', 'armor', 'support'];
    for (const slot of slots) {
      const eqItem = equipped[slot];
      if (!eqItem || eqItem.tier >= 5) continue;
      const matchIdx = inventory.findIndex((invItem) => canMergeItems(eqItem, invItem));
      if (matchIdx !== -1 && inventory[matchIdx]) {
        const upgraded = mergeTwoItems(eqItem, inventory[matchIdx]!);
        equipped[slot] = upgraded;
        inventory[matchIdx] = null;
        mergedItems.push(upgraded);
        changed = true;
      }
    }

    // 2. Merge matching inventory pairs
    for (let i = 0; i < inventory.length; i++) {
      const itemA = inventory[i];
      if (!itemA || itemA.tier >= 5) continue;
      for (let j = i + 1; j < inventory.length; j++) {
        const itemB = inventory[j];
        if (canMergeItems(itemA, itemB) && itemB) {
          const upgraded = mergeTwoItems(itemA, itemB);
          inventory[i] = upgraded;
          inventory[j] = null;
          mergedItems.push(upgraded);
          changed = true;
          break;
        }
      }
    }
  }

  if (mergedItems.length === 0) {
    return { save, mergedItems: [] };
  }

  return {
    save: {
      ...save,
      equipped,
      inventory: ensureSpareStashRow(inventory),
      updatedAt: new Date().toISOString(),
    },
    mergedItems,
  };
}

export function getMilestoneProgress(
  save: PlayerSaveData,
  def: OperationMilestoneDef
): { current: number; target: number; completed: boolean; claimed: boolean } {
  let rawCurrent = 0;
  if (def.requirementType === 'wave') {
    rawCurrent = save.highestWave;
  } else if (def.requirementType === 'kills') {
    rawCurrent = save.totalKills;
  } else if (def.requirementType === 'runs') {
    rawCurrent = save.totalRuns;
  }

  const current = Math.min(def.target, Math.max(0, rawCurrent));
  const completed = rawCurrent >= def.target;
  const claimed = save.claimedMilestones.includes(def.id);

  return {
    current,
    target: def.target,
    completed,
    claimed,
  };
}

export function countClaimableMilestones(save: PlayerSaveData): number {
  return OPERATION_MILESTONES.reduce((count, def) => {
    const progress = getMilestoneProgress(save, def);
    return count + (progress.completed && !progress.claimed ? 1 : 0);
  }, 0);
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
    claimedMilestones: [...save.claimedMilestones, def.id],
    updatedAt: new Date().toISOString(),
  };

  if (def.rewardGear) {
    const rewardItem = createGearItem(def.rewardGear.kind, def.rewardGear.tier, 1);
    nextSave = addLootToInventory(nextSave, [rewardItem]).save;
  }

  return nextSave;
}
