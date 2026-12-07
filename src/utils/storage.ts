import {
  GEAR_META,
  createDefaultSaveData,
  createGearItem,
  getOperatorXpForLevel,
} from '../data/gameData';
import type {
  EquippedLoadout,
  GearCategory,
  GearItem,
  GearKind,
  GearTier,
  PassiveUpgrades,
  PlayerSaveData,
} from '../types/game';

export const LOCAL_SAVE_KEY = 'vanguard_zero_save_v1';
export const REQUISITION_COST = 55;
export const INVENTORY_SIZE = 12;

const ALL_GEAR_KINDS: GearKind[] = [
  'rifle',
  'shotgun',
  'railgun',
  'exo_plate',
  'drone',
  'medkit',
];

function isValidGearKind(value: unknown): value is GearKind {
  return typeof value === 'string' && ALL_GEAR_KINDS.includes(value as GearKind);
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
  const id =
    typeof candidate.id === 'string' && candidate.id.trim().length > 0
      ? candidate.id
      : createGearItem(candidate.kind, candidate.tier).id;
  return {
    id,
    kind: candidate.kind,
    tier: candidate.tier,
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
    hp: Math.min(20, clampNonNegInt(rawPassives.hp, 0)),
    fireRate: Math.min(20, clampNonNegInt(rawPassives.fireRate, 0)),
    armorPen: Math.min(20, clampNonNegInt(rawPassives.armorPen, 0)),
    critChance: Math.min(20, clampNonNegInt(rawPassives.critChance, 0)),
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

  const inventory: (GearItem | null)[] = Array(INVENTORY_SIZE).fill(null);
  if (Array.isArray(data.inventory)) {
    for (let i = 0; i < INVENTORY_SIZE; i++) {
      inventory[i] = sanitizeGearItem(data.inventory[i]);
    }
  } else {
    for (let i = 0; i < INVENTORY_SIZE; i++) {
      inventory[i] = fallback.inventory[i];
    }
  }

  const operatorLevel = Math.max(1, clampNonNegInt(data.operatorLevel, 1));
  const updatedAt =
    typeof data.updatedAt === 'string' && !Number.isNaN(Date.parse(data.updatedAt))
      ? data.updatedAt
      : new Date().toISOString();

  return {
    version: typeof data.version === 'number' ? data.version : 1,
    operatorLevel,
    operatorXp: clampNonNegInt(data.operatorXp, 0),
    credits: clampNonNegInt(data.credits, fallback.credits),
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
    passiveSum === 0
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
  return createGearItem(a.kind, nextTier);
}

export function getSalvageValue(item: GearItem): number {
  return 20 * item.tier * item.tier;
}

export function canEquipInSlot(item: GearItem, slot: GearCategory): boolean {
  return GEAR_META[item.kind].category === slot;
}

export function rollRequisitionCrate(): GearItem {
  const kind = ALL_GEAR_KINDS[Math.floor(Math.random() * ALL_GEAR_KINDS.length)];
  const tier: GearTier = Math.random() < 0.18 ? 2 : 1;
  return createGearItem(kind, tier);
}

export function addLootToInventory(
  save: PlayerSaveData,
  items: GearItem[]
): { save: PlayerSaveData; overflowCredits: number } {
  const nextInv = save.inventory.slice(0, INVENTORY_SIZE);
  while (nextInv.length < INVENTORY_SIZE) {
    nextInv.push(null);
  }

  let overflowCredits = 0;

  for (const item of items) {
    const emptyIdx = nextInv.findIndex((slot) => slot === null);
    if (emptyIdx !== -1) {
      nextInv[emptyIdx] = item;
    } else {
      overflowCredits += getSalvageValue(item);
    }
  }

  return {
    save: {
      ...save,
      credits: save.credits + overflowCredits,
      inventory: nextInv,
      updatedAt: new Date().toISOString(),
    },
    overflowCredits,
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
  const inventory: (GearItem | null)[] = save.inventory.slice(0, INVENTORY_SIZE);
  while (inventory.length < INVENTORY_SIZE) inventory.push(null);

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
      inventory,
      updatedAt: new Date().toISOString(),
    },
    mergedItems,
  };
}
