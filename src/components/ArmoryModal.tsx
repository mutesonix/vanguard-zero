import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Check,
  Coins,
  Cpu,
  Crosshair,
  Footprints,
  Gem,
  HardHat,
  Layers,
  Lock,
  Shield,
  Sparkles,
  Trash2,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  GEAR_META,
  OPERATORS,
  TIER_STYLES,
  computeActiveSetBonuses,
  computeOperatorStats,
  getGearLevel,
  getGearMaxLevel,
  getGearStatSummary,
  getGearUpgradeCost,
  getOperatorDef,
} from '../data/gameData';
import { translate, type TranslationKey } from '../i18n/translations';
import type {
  GearCategory,
  GearItem,
  GearTier,
  OperatorDefinition,
  OperatorId,
  PlayerSaveData,
} from '../types/game';
import {
  autoMergeAllGear,
  canFuseThree,
  countAvailableMerges,
  ensureSpareStashRow,
  fuseThreeItems,
  getInvestedUpgradeRefund,
  getSalvageYield,
  upgradeGearItemLevel,
} from '../utils/storage';
import { GearTile } from './GearTile';

export interface ArmoryModalProps {
  save: PlayerSaveData;
  onUpdateSave: (next: PlayerSaveData) => void;
  onClose?: () => void;
  embedded?: boolean; // true when rendered directly inside BaseCamp's GEAR tab
}

type SlotRef =
  | { type: 'equipped'; slot: GearCategory }
  | { type: 'inventory'; index: number };

type StashFilter = 'all' | 'weapon' | 'armor' | 'tech';

const STASH_FILTERS: { id: StashFilter; labelKey: TranslationKey }[] = [
  { id: 'all', labelKey: 'gear_all' },
  { id: 'weapon', labelKey: 'gear_wpn' },
  { id: 'armor', labelKey: 'gear_armor' },
  { id: 'tech', labelKey: 'gear_tech' },
];

interface OwnedGearEntry {
  ref: SlotRef;
  key: string;
  item: GearItem;
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'merge' | 'info' | 'warn';
}

const LEFT_SLOTS: { slot: GearCategory; tag: string }[] = [
  { slot: 'weapon', tag: 'WPN' },
  { slot: 'armor', tag: 'ARM' },
  { slot: 'helmet', tag: 'HLM' },
];

const RIGHT_SLOTS: { slot: GearCategory; tag: string }[] = [
  { slot: 'support', tag: 'SUP' },
  { slot: 'chip', tag: 'CHP' },
  { slot: 'boots', tag: 'BTS' },
];

const ALL_EQUIP_SLOTS: GearCategory[] = [
  'weapon',
  'armor',
  'helmet',
  'support',
  'chip',
  'boots',
];

function slotKey(ref: SlotRef): string {
  return ref.type === 'equipped' ? `eq:${ref.slot}` : `inv:${ref.index}`;
}

function getItemAt(save: PlayerSaveData, ref: SlotRef): GearItem | null {
  if (ref.type === 'equipped') {
    return save.equipped[ref.slot];
  }
  return save.inventory[ref.index] ?? null;
}

function renderEmptySlotIcon(slot: GearCategory) {
  const cls = 'w-4 h-4 text-white/30';
  switch (slot) {
    case 'weapon':
      return <Crosshair className={cls} />;
    case 'armor':
      return <Shield className={cls} />;
    case 'helmet':
      return <HardHat className={cls} />;
    case 'support':
      return <Wrench className={cls} />;
    case 'chip':
      return <Cpu className={cls} />;
    case 'boots':
      return <Footprints className={cls} />;
  }
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  save,
  onUpdateSave,
  onClose,
  embedded = false,
}) => {
  const lang = save.language ?? 'en';
  const [view, setView] = useState<'gear' | 'fuse'>('gear');
  const [stashFilter, setStashFilter] = useState<StashFilter>('all');
  const [showOperators, setShowOperators] = useState(false);
  const [previewOpId, setPreviewOpId] = useState<OperatorId>(save.selectedOperator);
  const [inspectedSlot, setInspectedSlot] = useState<SlotRef | null>(null);
  const [fuseSlots, setFuseSlots] = useState<[SlotRef | null, SlotRef | null, SlotRef | null]>([
    null,
    null,
    null,
  ]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const activeOperator = useMemo(
    () => getOperatorDef(save.selectedOperator),
    [save.selectedOperator]
  );

  const previewOp = useMemo(
    () => getOperatorDef(previewOpId),
    [previewOpId]
  );

  const stats = useMemo(() => computeOperatorStats(save), [save]);
  const setBonuses = useMemo(() => computeActiveSetBonuses(save), [save]);
  const availableMerges = useMemo(() => countAvailableMerges(save), [save]);

  const inspectedItem = useMemo(
    () => (inspectedSlot ? getItemAt(save, inspectedSlot) : null),
    [save, inspectedSlot]
  );

  // Close inspector if item disappears
  useEffect(() => {
    if (inspectedSlot && !inspectedItem) {
      setInspectedSlot(null);
    }
  }, [inspectedSlot, inspectedItem]);

  // Normalized stash padded to 5-column rows with spare empty row
  const paddedInventory = useMemo(
    () => ensureSpareStashRow(save.inventory),
    [save.inventory]
  );

  const sortedStashEntries = useMemo(() => {
    const filled: { index: number; item: GearItem }[] = [];
    for (let i = 0; i < save.inventory.length; i++) {
      const it = save.inventory[i];
      if (it) filled.push({ index: i, item: it });
    }
    filled.sort((a, b) => {
      if (b.item.tier !== a.item.tier) return b.item.tier - a.item.tier;
      const lvlDiff = getGearLevel(b.item) - getGearLevel(a.item);
      if (lvlDiff !== 0) return lvlDiff;
      return a.item.kind.localeCompare(b.item.kind);
    });
    return filled;
  }, [save.inventory]);

  const emptyStashCellCount = Math.max(
    0,
    paddedInventory.length - sortedStashEntries.length
  );

  const filteredStashEntries = useMemo(() => {
    if (stashFilter === 'all') return sortedStashEntries;
    return sortedStashEntries.filter(({ item }) => {
      const cat = GEAR_META[item.kind].category;
      if (stashFilter === 'weapon') return cat === 'weapon';
      if (stashFilter === 'armor') return cat === 'armor' || cat === 'helmet';
      return cat === 'support' || cat === 'chip' || cat === 'boots';
    });
  }, [sortedStashEntries, stashFilter]);

  // ==================== INSPECTOR ACTIONS ====================

  const handleUpgradeInspected = () => {
    if (!inspectedSlot || !inspectedItem) return;
    const lvl = getGearLevel(inspectedItem);
    const maxLvl = getGearMaxLevel(inspectedItem.tier);
    if (lvl >= maxLvl) {
      showToast(
        inspectedItem.tier < 5 ? 'MAX LV — FUSE TO RAISE CAP' : 'MAX MK-V LEVEL',
        'warn'
      );
      return;
    }

    const cost = getGearUpgradeCost(inspectedItem);
    if (save.credits < cost.credits || save.parts < cost.parts) {
      showToast(`NEED ${cost.credits} CR · ${cost.parts} PT`, 'warn');
      return;
    }

    const res = upgradeGearItemLevel(inspectedItem, save.credits, save.parts);
    if (!res) return;

    if (inspectedSlot.type === 'equipped') {
      onUpdateSave({
        ...save,
        credits: res.credits,
        parts: res.parts,
        equipped: {
          ...save.equipped,
          [inspectedSlot.slot]: res.item,
        },
        updatedAt: new Date().toISOString(),
      });
    } else {
      const nextInv = [...save.inventory];
      nextInv[inspectedSlot.index] = res.item;
      onUpdateSave({
        ...save,
        credits: res.credits,
        parts: res.parts,
        inventory: ensureSpareStashRow(nextInv),
        updatedAt: new Date().toISOString(),
      });
    }

    showToast(
      `${GEAR_META[res.item.kind].code} → LV.${getGearLevel(res.item)}`,
      'merge'
    );
  };

  const handleEquipOrUnequipInspected = () => {
    if (!inspectedSlot || !inspectedItem) return;

    if (inspectedSlot.type === 'inventory') {
      const category = GEAR_META[inspectedItem.kind].category;
      const prevEquipped = save.equipped[category];
      const nextInv = [...save.inventory];
      nextInv[inspectedSlot.index] = prevEquipped;

      onUpdateSave({
        ...save,
        equipped: {
          ...save.equipped,
          [category]: inspectedItem,
        },
        inventory: ensureSpareStashRow(nextInv),
        updatedAt: new Date().toISOString(),
      });
      setInspectedSlot({ type: 'equipped', slot: category });
      showToast(`EQUIPPED ${GEAR_META[inspectedItem.kind].shortName}`, 'info');
      return;
    }

    // Unequipping from equipped slot
    if (inspectedSlot.slot === 'weapon') {
      showToast('SELECT ANOTHER WEAPON TO SWAP', 'warn');
      return;
    }

    const nextInv = ensureSpareStashRow(save.inventory);
    const emptyIdx = nextInv.findIndex((s) => s === null);
    if (emptyIdx !== -1) {
      nextInv[emptyIdx] = inspectedItem;
    } else {
      nextInv.push(inspectedItem);
    }

    onUpdateSave({
      ...save,
      equipped: {
        ...save.equipped,
        [inspectedSlot.slot]: null,
      },
      inventory: ensureSpareStashRow(nextInv),
      updatedAt: new Date().toISOString(),
    });
    setInspectedSlot(null);
    showToast(`UNEQUIPPED ${GEAR_META[inspectedItem.kind].shortName}`, 'info');
  };

  const handleSalvageInspected = () => {
    if (!inspectedSlot || !inspectedItem || inspectedSlot.type !== 'inventory') return;
    const yieldRes = getSalvageYield(inspectedItem);
    const nextInv = [...save.inventory];
    nextInv[inspectedSlot.index] = null;

    onUpdateSave({
      ...save,
      credits: save.credits + yieldRes.credits,
      parts: save.parts + yieldRes.parts,
      inventory: ensureSpareStashRow(nextInv),
      updatedAt: new Date().toISOString(),
    });
    setInspectedSlot(null);
    showToast(`SALVAGED: +${yieldRes.credits} CR · +${yieldRes.parts} PT`, 'info');
  };

  // ==================== OPERATOR ROSTER ACTIONS ====================

  const handleSelectOperator = (op: OperatorDefinition) => {
    if (!save.unlockedOperators.includes(op.id)) return;
    if (save.selectedOperator === op.id) return;
    onUpdateSave({
      ...save,
      selectedOperator: op.id,
      updatedAt: new Date().toISOString(),
    });
    showToast(`ACTIVE: ${op.callsign}`, 'merge');
  };

  const handleUnlockOperator = (op: OperatorDefinition, currency: 'credits' | 'gems') => {
    if (save.unlockedOperators.includes(op.id)) return;
    if (currency === 'credits') {
      if (!op.costCredits || save.credits < op.costCredits) {
        showToast(`NEED ${op.costCredits ?? 0} CR`, 'warn');
        return;
      }
      onUpdateSave({
        ...save,
        credits: save.credits - op.costCredits,
        unlockedOperators: [...save.unlockedOperators, op.id],
        selectedOperator: op.id,
        updatedAt: new Date().toISOString(),
      });
      showToast(`UNLOCKED ${op.callsign}`, 'merge');
      return;
    }

    if (!op.costGems || save.gems < op.costGems) {
      showToast(`NEED ${op.costGems ?? 0} GEMS`, 'warn');
      return;
    }
    onUpdateSave({
      ...save,
      gems: save.gems - op.costGems,
      unlockedOperators: [...save.unlockedOperators, op.id],
      selectedOperator: op.id,
      updatedAt: new Date().toISOString(),
    });
    showToast(`UNLOCKED ${op.callsign}`, 'merge');
  };

  // ==================== FUSE FORGE (3 -> 1) ====================

  const fuseItems = useMemo<[GearItem | null, GearItem | null, GearItem | null]>(() => {
    return [
      fuseSlots[0] ? getItemAt(save, fuseSlots[0]) : null,
      fuseSlots[1] ? getItemAt(save, fuseSlots[1]) : null,
      fuseSlots[2] ? getItemAt(save, fuseSlots[2]) : null,
    ];
  }, [save, fuseSlots]);

  const fuseBaseItem = fuseItems[0];
  const canExecuteFuse = useMemo(() => canFuseThree(fuseItems), [fuseItems]);

  const fusePreviewItem = useMemo<GearItem | null>(() => {
    if (!fuseBaseItem || fuseBaseItem.tier >= 5) return null;
    const nextTier = Math.min(5, fuseBaseItem.tier + 1) as GearTier;
    const maxLvl = Math.max(
      getGearLevel(fuseBaseItem),
      fuseItems[1] ? getGearLevel(fuseItems[1]) : 1,
      fuseItems[2] ? getGearLevel(fuseItems[2]) : 1
    );
    return {
      id: `preview_${fuseBaseItem.id}`,
      kind: fuseBaseItem.kind,
      tier: nextTier,
      level: maxLvl,
    };
  }, [fuseBaseItem, fuseItems]);

  const fuseRefundPreview = useMemo(() => {
    const r1 = fuseItems[1] ? getInvestedUpgradeRefund(fuseItems[1]) : { credits: 0, parts: 0 };
    const r2 = fuseItems[2] ? getInvestedUpgradeRefund(fuseItems[2]) : { credits: 0, parts: 0 };
    return { credits: r1.credits + r2.credits, parts: r1.parts + r2.parts };
  }, [fuseItems]);

  const fuseableOwnedEntries = useMemo<OwnedGearEntry[]>(() => {
    const entries: OwnedGearEntry[] = [];
    for (const slot of ALL_EQUIP_SLOTS) {
      const it = save.equipped[slot];
      if (it && it.tier < 5) {
        const ref: SlotRef = { type: 'equipped', slot };
        entries.push({ ref, key: slotKey(ref), item: it });
      }
    }
    for (let i = 0; i < save.inventory.length; i++) {
      const it = save.inventory[i];
      if (it && it.tier < 5) {
        const ref: SlotRef = { type: 'inventory', index: i };
        entries.push({ ref, key: slotKey(ref), item: it });
      }
    }

    const groupCounts = new Map<string, number>();
    for (const e of entries) {
      const gk = `${e.item.kind}:${e.item.tier}`;
      groupCounts.set(gk, (groupCounts.get(gk) ?? 0) + 1);
    }

    entries.sort((a, b) => {
      const aReady = (groupCounts.get(`${a.item.kind}:${a.item.tier}`) ?? 0) >= 3 ? 1 : 0;
      const bReady = (groupCounts.get(`${b.item.kind}:${b.item.tier}`) ?? 0) >= 3 ? 1 : 0;
      if (bReady !== aReady) return bReady - aReady;
      if (b.item.tier !== a.item.tier) return b.item.tier - a.item.tier;
      if (a.item.kind !== b.item.kind) return a.item.kind.localeCompare(b.item.kind);
      if (a.ref.type !== b.ref.type) return a.ref.type === 'equipped' ? -1 : 1;
      return getGearLevel(b.item) - getGearLevel(a.item);
    });

    return entries;
  }, [save.equipped, save.inventory]);

  const handleToggleFuseEntry = (entry: OwnedGearEntry) => {
    const existingIdx = fuseSlots.findIndex((s) => s && slotKey(s) === entry.key);
    if (existingIdx !== -1) {
      if (existingIdx === 0) {
        // Clearing BASE clears all 3 to avoid mismatched materials
        setFuseSlots([null, null, null]);
      } else {
        const next: [SlotRef | null, SlotRef | null, SlotRef | null] = [...fuseSlots];
        next[existingIdx] = null;
        setFuseSlots(next);
      }
      return;
    }

    // Picking BASE
    if (!fuseSlots[0] || !fuseBaseItem) {
      setFuseSlots([entry.ref, null, null]);
      return;
    }

    // Must match BASE kind & tier
    if (entry.item.kind !== fuseBaseItem.kind || entry.item.tier !== fuseBaseItem.tier) {
      return;
    }

    if (!fuseSlots[1]) {
      setFuseSlots([fuseSlots[0], entry.ref, fuseSlots[2]]);
      return;
    }
    if (!fuseSlots[2]) {
      setFuseSlots([fuseSlots[0], fuseSlots[1], entry.ref]);
      return;
    }
  };

  const handleClearFuseSlot = (idx: 0 | 1 | 2) => {
    if (idx === 0) {
      setFuseSlots([null, null, null]);
      return;
    }
    const next: [SlotRef | null, SlotRef | null, SlotRef | null] = [...fuseSlots];
    next[idx] = null;
    setFuseSlots(next);
  };

  const handleExecuteFuse = () => {
    const [ref0, ref1, ref2] = fuseSlots;
    const [item0, item1, item2] = fuseItems;
    if (!ref0 || !ref1 || !ref2 || !item0 || !item1 || !item2) return;
    if (!canFuseThree([item0, item1, item2])) return;

    const { result, refundCredits, refundParts } = fuseThreeItems(item0, item1, item2);

    const nextEquipped = { ...save.equipped };
    const nextInv = [...save.inventory];

    // Clear all 3 source slots first
    for (const r of [ref0, ref1, ref2]) {
      if (r.type === 'equipped') {
        nextEquipped[r.slot] = null;
      } else {
        nextInv[r.index] = null;
      }
    }

    // Place result in primary location (if any fused item was equipped, preserve equipped slot)
    const equippedRef = [ref0, ref1, ref2].find((r) => r.type === 'equipped');
    const destRef = equippedRef ?? ref0;
    if (destRef.type === 'equipped') {
      nextEquipped[destRef.slot] = result;
    } else {
      nextInv[destRef.index] = result;
    }

    onUpdateSave({
      ...save,
      credits: save.credits + refundCredits,
      parts: save.parts + refundParts,
      equipped: nextEquipped,
      inventory: ensureSpareStashRow(nextInv),
      updatedAt: new Date().toISOString(),
    });

    setFuseSlots([null, null, null]);
    const refundText =
      refundCredits > 0 || refundParts > 0
        ? ` · REFUND +${refundCredits} CR +${refundParts} PT`
        : '';
    showToast(
      `FUSED → ${GEAR_META[result.kind].shortName} ${TIER_STYLES[result.tier].mkLabel}${refundText}`,
      'merge'
    );
  };

  const handleFuseAll = () => {
    const res = autoMergeAllGear(save);
    if (res.mergeCount === 0) {
      showToast('NO 3× SETS READY TO FUSE', 'warn');
      return;
    }
    onUpdateSave({
      ...res.save,
      updatedAt: new Date().toISOString(),
    });
    setFuseSlots([null, null, null]);
    const refundText =
      res.refundCredits > 0 || res.refundParts > 0
        ? ` · +${res.refundCredits} CR +${res.refundParts} PT`
        : '';
    showToast(`FUSED ${res.mergeCount}× UPGRADE${res.mergeCount > 1 ? 'S' : ''}${refundText}`, 'merge');
  };

  // ==================== RENDER HELPERS ====================

  const renderEquipSlot = (slot: GearCategory, tag: string) => {
    const item = save.equipped[slot];
    const ref: SlotRef = { type: 'equipped', slot };
    const isSelected = Boolean(inspectedSlot && slotKey(inspectedSlot) === slotKey(ref));

    return (
      <button
        key={slot}
        type="button"
        onClick={() => {
          if (item) setInspectedSlot(ref);
        }}
        className={[
          'relative w-full aspect-square rounded-[4px] transition-all text-left',
          item
            ? 'cursor-pointer active:scale-[0.96]'
            : 'cursor-default border border-dashed border-white/15 bg-[#0d1113]/70 flex flex-col items-center justify-center gap-0.5',
        ].join(' ')}
      >
        {item ? (
          <GearTile item={item} compact equipped selected={isSelected} />
        ) : (
          <>
            {renderEmptySlotIcon(slot)}
            <span className="font-mono-tac text-[8px] font-bold tracking-wider text-white/35">
              {tag}
            </span>
          </>
        )}
      </button>
    );
  };

  const atkDisplay = Math.round(stats.damage * Math.max(1, stats.pellets));

  const mainBody = (
    <div
      className={[
        'relative flex flex-col w-full h-full text-[#eceee9] overflow-hidden',
        embedded
          ? 'bg-transparent'
          : 'max-w-[430px] max-h-[840px] rounded-[6px] border border-white/15 bg-[#0d1113] shadow-[0_24px_64px_rgba(0,0,0,0.88)]',
      ].join(' ')}
    >
      {/* Modal-only Header */}
      {!embedded && (
        <header className="relative z-10 px-3 py-2.5 border-b border-white/10 bg-[#0d1113]/95 shrink-0 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-4 bg-[#c9df42] rounded-[1px]" />
            <h2 className="font-display-tac text-[20px] font-extrabold leading-none text-white uppercase tracking-wider">
              ARMORY
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="cod-pill rounded-full px-2 py-1 flex items-center gap-2 font-mono-tac text-[10px] font-bold">
              <span className="inline-flex items-center gap-0.5 text-[#e3cc2e]">
                <Coins className="w-3 h-3" />
                {save.credits}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[#c9df42]">
                <Cpu className="w-3 h-3" />
                {save.parts}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[#7ec8ff]">
                <Gem className="w-3 h-3" />
                {save.gems}
              </span>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Armory"
                className="w-7 h-7 flex items-center justify-center rounded-full bg-white/5 border border-white/15 text-white/75 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="relative z-20 px-3 py-1.5 bg-[#0d1113]/95 border-b border-white/12 shrink-0">
          <div
            key={toast.id}
            className={[
              'font-mono-tac text-[10.5px] font-bold tracking-wide truncate',
              toast.tone === 'merge'
                ? 'text-[#c9df42]'
                : toast.tone === 'warn'
                  ? 'text-[#eb7d6a]'
                  : 'text-[#e3cc2e]',
            ].join(' ')}
          >
            ▸ {toast.text}
          </div>
        </div>
      )}

      {/* ==================== VIEW 1: MAIN GEAR (ARCHERO SCREEN 3) ==================== */}
      {view === 'gear' ? (
        <div className="relative z-10 flex-1 min-h-0 overflow-y-auto tac-scroll flex flex-col">
          {/* Top Hero Showcase + Action Bar (Compact) */}
          <div className="px-2.5 pt-1.5 pb-2 shrink-0 flex flex-col gap-1.5">
            {/* Hero Showcase: 3 Left Slots | Center Operator Card | 3 Right Slots */}
            <div className="grid grid-cols-[54px_1fr_54px] gap-1.5 items-stretch">
              {/* 3 Left Equipment Slots */}
              <div className="flex flex-col justify-between gap-1">
                {LEFT_SLOTS.map(({ slot, tag }) => renderEquipSlot(slot, tag))}
              </div>

              {/* Center Operator Card */}
              <div
                className="relative flex flex-col rounded-[6px] overflow-hidden bg-[#0d1113]/90 border"
                style={{
                  borderColor: `${activeOperator.accentColor}88`,
                  boxShadow: `0 0 22px ${activeOperator.accentColor}1c, inset 0 1px 0 rgba(255,255,255,0.08)`,
                }}
              >
                {/* Operator Portrait */}
                <div className="relative flex-1 min-h-[96px] overflow-hidden bg-[#090c0e]">
                  <img
                    src={activeOperator.portraitPath}
                    alt={activeOperator.callsign}
                    draggable={false}
                    onError={(e) => {
                      if (!e.currentTarget.src.endsWith('/assets/lobby-operator-snow.jpg')) {
                        e.currentTarget.src = '/assets/lobby-operator-snow.jpg';
                      }
                    }}
                    className="w-full h-full object-cover object-top select-none"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d1113] via-[#0d1113]/25 to-transparent" />

                  {/* Role Badge Top-Left */}
                  <span
                    className="absolute top-1 left-1 font-mono-tac text-[7.5px] font-extrabold uppercase tracking-wider px-1 py-[1.5px] rounded-[2px] bg-[#0d1113]/85 border"
                    style={{
                      color: activeOperator.accentColor,
                      borderColor: `${activeOperator.accentColor}66`,
                    }}
                  >
                    {activeOperator.role}
                  </span>

                  {/* Callsign Bottom Overlay */}
                  <div className="absolute inset-x-0 bottom-0.5 px-1.5 text-center">
                    <div className="font-display-tac text-[15px] font-extrabold uppercase tracking-wider text-white leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                      {activeOperator.callsign}
                    </div>
                  </div>
                </div>

                {/* 4 Compact Stat Pills (ATK, HP, ARM, CRIT) */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#0d1113]/95 border-t border-white/10">
                  <div className="flex items-center justify-between px-1.5 py-0.5 rounded-[3px] bg-white/[0.04] border border-white/8">
                    <span className="font-mono-tac text-[8px] font-bold text-white/45">ATK</span>
                    <span className="font-mono-tac text-[10px] font-extrabold text-[#e37364]">
                      {atkDisplay}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-1.5 py-0.5 rounded-[3px] bg-white/[0.04] border border-white/8">
                    <span className="font-mono-tac text-[8px] font-bold text-white/45">HP</span>
                    <span className="font-mono-tac text-[10px] font-extrabold text-[#8ee07b]">
                      {Math.round(stats.maxHp)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-1.5 py-0.5 rounded-[3px] bg-white/[0.04] border border-white/8">
                    <span className="font-mono-tac text-[8px] font-bold text-white/45">ARM</span>
                    <span className="font-mono-tac text-[10px] font-extrabold text-[#7ec8ff]">
                      {Math.round(stats.flatArmor)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-1.5 py-0.5 rounded-[3px] bg-white/[0.04] border border-white/8">
                    <span className="font-mono-tac text-[8px] font-bold text-white/45">CRIT</span>
                    <span className="font-mono-tac text-[10px] font-extrabold text-[#ffd966]">
                      {Math.round(stats.critChance * 100)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* 3 Right Equipment Slots */}
              <div className="flex flex-col justify-between gap-1">
                {RIGHT_SLOTS.map(({ slot, tag }) => renderEquipSlot(slot, tag))}
              </div>
            </div>

            {/* Action Bar: OPERATORS + FUSE */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPreviewOpId(save.selectedOperator);
                  setShowOperators(true);
                }}
                className="vz-press flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-[4px] bg-[#0d1113]/90 hover:bg-[#151c20] border border-white/18 text-white cursor-pointer transition-colors"
              >
                <Users className="w-3.5 h-3.5 text-[#c9df42] shrink-0" />
                <span className="font-display-tac text-[13.5px] font-extrabold uppercase tracking-wider leading-none truncate">
                  {translate(lang, 'gear_operators')}
                </span>
                <span className="font-mono-tac text-[9px] font-bold text-white/50">
                  {save.unlockedOperators.length}/{OPERATORS.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setInspectedSlot(null);
                  setFuseSlots([null, null, null]);
                  setView('fuse');
                }}
                className={[
                  'vz-press relative flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-[4px] border cursor-pointer transition-all',
                  availableMerges > 0
                    ? 'bg-[#c9df42]/16 hover:bg-[#c9df42]/24 border-[#c9df42]/80 text-[#c9df42] shadow-[0_0_16px_rgba(201,223,66,0.2)]'
                    : 'bg-[#0d1113]/90 hover:bg-[#151c20] border-white/18 text-white',
                ].join(' ')}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span className="font-display-tac text-[13.5px] font-extrabold uppercase tracking-wider leading-none truncate">
                  {translate(lang, 'gear_fuse')}
                </span>
                {availableMerges > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[16px] px-1 rounded-full bg-[#c9df42] text-[#0c0f0a] font-mono-tac text-[9.5px] font-extrabold leading-none">
                    {availableMerges}
                  </span>
                )}
              </button>
            </div>

            {setBonuses.labels.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {setBonuses.labels.map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#c9df42]/14 border border-[#c9df42]/45 font-mono-tac text-[8.5px] font-extrabold text-[#dff266] uppercase tracking-wider"
                  >
                    <Sparkles className="w-2.5 h-2.5 shrink-0 text-[#c9df42]" />
                    <span>{label}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Unlimited Stash Grid (5 columns) — Unified Scroll with Sticky Category Filter */}
          <div className="flex-1 flex flex-col bg-[#0d1113]/60">
            <div className="sticky top-0 z-10 bg-[#0d1113]/95 backdrop-blur-md border-y border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 shrink">
                <span className="w-1.5 h-1.5 bg-[#c9df42] rounded-[0.5px] shrink-0" />
                <span className="font-display-tac text-[12px] font-bold uppercase tracking-[0.12em] text-white/85 leading-none truncate">
                  {translate(lang, 'gear_stash')}
                </span>
                <span className="font-mono-tac text-[9.5px] text-white/45 shrink-0">
                  ({filteredStashEntries.length})
                </span>
              </div>

              {/* Category Filter Bar */}
              <div className="flex items-center gap-1 shrink-0" role="tablist" aria-label="Filter Stash Category">
                {STASH_FILTERS.map((f) => {
                  const active = stashFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStashFilter(f.id)}
                      className={[
                        'px-1.5 py-0.5 rounded-[2px] font-mono-tac text-[9px] font-extrabold tracking-wider uppercase transition-colors cursor-pointer leading-none border whitespace-nowrap',
                        active
                          ? 'bg-[#c9df42] border-[#c9df42] text-[#0c100a]'
                          : 'bg-white/[0.04] border-white/12 text-white/60 hover:text-white/90 hover:border-white/25',
                      ].join(' ')}
                    >
                      {translate(lang, f.labelKey)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="px-2.5 pt-2 pb-4">
              {filteredStashEntries.length === 0 && stashFilter !== 'all' ? (
                <div className="py-8 text-center font-mono-tac text-[10.5px] text-white/40 uppercase tracking-wider">
                  NO MATCHING GEAR IN STASH
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-1.5">
                  {filteredStashEntries.map(({ index, item }) => {
                    const ref: SlotRef = { type: 'inventory', index };
                    const isSelected = Boolean(
                      inspectedSlot && slotKey(inspectedSlot) === slotKey(ref)
                    );
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setInspectedSlot(ref)}
                        className="aspect-square cursor-pointer active:scale-[0.95] transition-transform text-left"
                      >
                        <GearTile item={item} compact selected={isSelected} />
                      </button>
                    );
                  })}

                  {stashFilter === 'all' &&
                    Array.from({ length: emptyStashCellCount }).map((_, idx) => (
                      <div
                        key={`empty_${idx}`}
                        aria-hidden="true"
                        className="aspect-square rounded-[4px] border border-white/[0.06] bg-white/[0.02]"
                      />
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ==================== VIEW 2: 3-INTO-1 FUSE FORGE (ARCHERO SCREEN 4) ==================== */
        <div className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Fuse Forge Header */}
          <div className="px-2.5 py-2 border-b border-white/10 bg-[#0d1113]/85 shrink-0 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setFuseSlots([null, null, null]);
                setView('gear');
              }}
              className="vz-press inline-flex items-center gap-1 px-2 py-1 rounded-[3px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 font-mono-tac text-[10px] font-bold text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {translate(lang, 'gear_back')}
            </button>

            <h3 className="font-display-tac text-[16px] font-extrabold uppercase tracking-[0.12em] text-[#c9df42] leading-none truncate">
              {translate(lang, 'gear_fuse_title')}
            </h3>

            <span className="font-mono-tac text-[10px] font-bold text-white/55">
              {availableMerges} READY
            </span>
          </div>

          {/* Top Fuse Altar */}
          <div className="px-2.5 pt-2.5 pb-2 shrink-0 flex flex-col gap-2 bg-[#0d1113]/75 border-b border-white/10">
            <div className="rounded-[6px] p-2 bg-black/40 border border-white/12">
              <div className="flex items-center justify-between gap-1.5">
                {/* RESULT PREVIEW (MK+1) */}
                <div className="flex flex-col items-center gap-1 w-[68px] shrink-0">
                  <span className="font-mono-tac text-[8px] font-extrabold tracking-wider text-[#c9df42]">
                    {fusePreviewItem
                      ? TIER_STYLES[fusePreviewItem.tier].mkLabel
                      : 'RESULT'}
                  </span>
                  <div
                    className={[
                      'w-[64px] h-[64px] rounded-[4px] flex items-center justify-center',
                      fusePreviewItem
                        ? 'ring-1 ring-[#c9df42]/70 shadow-[0_0_16px_rgba(201,223,66,0.28)]'
                        : 'border border-dashed border-[#c9df42]/40 bg-[#c9df42]/[0.04]',
                    ].join(' ')}
                  >
                    {fusePreviewItem ? (
                      <GearTile item={fusePreviewItem} compact />
                    ) : (
                      <Sparkles className="w-5 h-5 text-[#c9df42]/40" />
                    )}
                  </div>
                </div>

                {/* Arrow */}
                <span className="font-mono-tac text-[16px] font-extrabold text-[#c9df42] shrink-0">
                  ←
                </span>

                {/* 3 Input Slots: BASE + MAT 1 + MAT 2 */}
                <div className="flex-1 grid grid-cols-3 gap-1.5">
                  {([0, 1, 2] as const).map((idx) => {
                    const slotItem = fuseItems[idx];
                    const label = idx === 0 ? 'BASE' : idx === 1 ? 'MAT 1' : 'MAT 2';
                    return (
                      <div key={idx} className="flex flex-col items-center gap-1">
                        <span className="font-mono-tac text-[8px] font-bold tracking-wider text-white/55">
                          {label}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleClearFuseSlot(idx)}
                          disabled={!slotItem}
                          className={[
                            'w-full aspect-square max-w-[64px] rounded-[4px] flex items-center justify-center transition-all',
                            slotItem
                              ? 'cursor-pointer active:scale-[0.95]'
                              : 'cursor-default border border-dashed border-white/20 bg-white/[0.03]',
                          ].join(' ')}
                        >
                          {slotItem ? (
                            <GearTile item={slotItem} compact selected={idx === 0} />
                          ) : (
                            <span className="font-mono-tac text-[14px] text-white/20">+</span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Optional Upgrade Refund Notice */}
              {(fuseRefundPreview.credits > 0 || fuseRefundPreview.parts > 0) && (
                <div className="mt-2 pt-1.5 border-t border-white/10 text-center font-mono-tac text-[9.5px] font-bold text-[#c9df42]">
                  FODDER LV REFUND: +{fuseRefundPreview.credits} CR · +{fuseRefundPreview.parts} PT
                </div>
              )}
            </div>

            {/* FUSE + FUSE ALL Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExecuteFuse}
                disabled={!canExecuteFuse}
                className={[
                  'vz-press py-2 px-3 rounded-[4px] border font-display-tac text-[15px] font-extrabold uppercase tracking-wider transition-all',
                  canExecuteFuse
                    ? 'bg-[#c9df42] hover:bg-[#d6eb54] border-[#c9df42] text-[#0c0f0a] cursor-pointer shadow-[0_0_18px_rgba(201,223,66,0.35)]'
                    : 'bg-white/[0.04] border-white/12 text-white/30 cursor-not-allowed',
                ].join(' ')}
              >
                {translate(lang, 'gear_fuse_btn')}
              </button>

              <button
                type="button"
                onClick={handleFuseAll}
                disabled={availableMerges === 0}
                className={[
                  'vz-press py-2 px-3 rounded-[4px] border font-display-tac text-[15px] font-extrabold uppercase tracking-wider transition-all truncate',
                  availableMerges > 0
                    ? 'bg-[#c9df42]/16 hover:bg-[#c9df42]/26 border-[#c9df42]/75 text-[#c9df42] cursor-pointer'
                    : 'bg-white/[0.04] border-white/12 text-white/30 cursor-not-allowed',
                ].join(' ')}
              >
                {translate(lang, 'gear_fuse_all')} {availableMerges > 0 ? `(${availableMerges})` : ''}
              </button>
            </div>
          </div>

          {/* Selectable Owned Gear Grid (Equipped + Stash, tier < 5) */}
          <div className="flex-1 min-h-0 flex flex-col bg-[#0d1113]/50">
            <div className="px-2.5 py-1.5 flex items-center justify-between shrink-0">
              <span className="font-mono-tac text-[9.5px] font-bold uppercase tracking-wider text-white/60">
                {fuseBaseItem
                  ? `PICK 2 MATCHING ${GEAR_META[fuseBaseItem.kind].shortName} (${TIER_STYLES[fuseBaseItem.tier].mkLabel})`
                  : 'PICK BASE GEAR TO FUSE (3 IDENTICAL → MK+1)'}
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto tac-scroll px-2.5 pb-3">
              {fuseableOwnedEntries.length === 0 ? (
                <div className="py-10 text-center font-mono-tac text-[11px] text-white/40">
                  NO FUSEABLE GEAR (ALL ITEMS MK-V OR EMPTY)
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-1.5">
                  {fuseableOwnedEntries.map((entry) => {
                    const pickedIdx = fuseSlots.findIndex(
                      (s) => s && slotKey(s) === entry.key
                    );
                    const isPicked = pickedIdx !== -1;
                    const isCompatible =
                      !fuseBaseItem ||
                      (entry.item.kind === fuseBaseItem.kind &&
                        entry.item.tier === fuseBaseItem.tier);
                    const highlightMatch = Boolean(fuseBaseItem && isCompatible && !isPicked);

                    return (
                      <button
                        key={entry.key}
                        type="button"
                        disabled={!isCompatible && !isPicked}
                        onClick={() => handleToggleFuseEntry(entry)}
                        className={[
                          'relative aspect-square transition-all text-left',
                          isCompatible || isPicked
                            ? 'cursor-pointer active:scale-[0.95]'
                            : 'opacity-25 cursor-not-allowed',
                        ].join(' ')}
                      >
                        <GearTile
                          item={entry.item}
                          compact
                          equipped={entry.ref.type === 'equipped'}
                          selected={isPicked}
                          mergeHighlight={highlightMatch}
                        />
                        {isPicked && (
                          <span className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#0d1113]/55 rounded-[4px] border border-[#c9df42]">
                            <span className="px-1.5 py-0.5 rounded-[2px] bg-[#c9df42] text-[#0c0f0a] font-mono-tac text-[8.5px] font-extrabold leading-none">
                              {pickedIdx === 0 ? 'BASE' : `M${pickedIdx}`}
                            </span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== ITEM INSPECTOR SHEET ==================== */}
      {inspectedSlot && inspectedItem && (
        <div
          className="absolute inset-0 z-30 flex items-end justify-center bg-black/65 backdrop-blur-[3px]"
          onClick={() => setInspectedSlot(null)}
        >
          <div
            className="w-full bg-[#0d1113] border-t border-white/18 rounded-t-[10px] p-3 flex flex-col gap-2.5 shadow-[0_-16px_40px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const meta = GEAR_META[inspectedItem.kind];
              const style = TIER_STYLES[inspectedItem.tier];
              const lvl = getGearLevel(inspectedItem);
              const maxLvl = getGearMaxLevel(inspectedItem.tier);
              const isMaxLevel = lvl >= maxLvl;
              const upgCost = getGearUpgradeCost(inspectedItem);
              const canAffordUpgrade =
                !isMaxLevel &&
                save.credits >= upgCost.credits &&
                save.parts >= upgCost.parts;
              const isStash = inspectedSlot.type === 'inventory';
              const isWeaponEquipped =
                inspectedSlot.type === 'equipped' && inspectedSlot.slot === 'weapon';
              const salvage = getSalvageYield(inspectedItem);

              return (
                <>
                  {/* Top Info Row */}
                  <div className="flex items-start gap-2.5">
                    <div className="w-[68px] h-[68px] shrink-0">
                      <GearTile
                        item={inspectedItem}
                        compact
                        equipped={inspectedSlot.type === 'equipped'}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="font-mono-tac text-[9.5px] font-extrabold px-1.5 py-[2px] rounded-[2px] border leading-none"
                            style={{
                              backgroundColor: style.badgeBg,
                              borderColor: `${style.borderColor}99`,
                              color: style.textColor,
                            }}
                          >
                            {style.mkLabel} · {style.rarityName}
                          </span>
                          <span className="font-mono-tac text-[9.5px] font-bold px-1.5 py-[2px] rounded-[2px] bg-[#c9df42]/14 border border-[#c9df42]/45 text-[#c9df42] leading-none">
                            LV.{lvl}/{maxLvl}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectedSlot(null)}
                          aria-label="Close Inspector"
                          className="w-6 h-6 flex items-center justify-center rounded-full bg-white/8 text-white/65 hover:text-white cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <h3 className="font-display-tac text-[19px] font-extrabold uppercase leading-tight text-white tracking-wide mt-1 truncate">
                        {meta.name}
                      </h3>

                      <p className="font-mono-tac text-[11px] font-bold text-[#c9df42] leading-snug">
                        {getGearStatSummary(inspectedItem)}
                      </p>
                      <p className="text-[11px] text-white/55 leading-snug mt-0.5 line-clamp-2">
                        {meta.description}
                      </p>
                    </div>
                  </div>

                  {/* UPGRADE LV+1 Button */}
                  <button
                    type="button"
                    onClick={handleUpgradeInspected}
                    disabled={isMaxLevel || !canAffordUpgrade}
                    className={[
                      'vz-press w-full py-2 px-3 rounded-[4px] border flex items-center justify-between transition-all',
                      isMaxLevel
                        ? 'bg-[#e3cc2e]/10 border-[#e3cc2e]/35 text-[#e3cc2e] cursor-default'
                        : canAffordUpgrade
                          ? 'bg-[#c9df42] hover:bg-[#d6eb54] border-[#c9df42] text-[#0c0f0a] cursor-pointer shadow-[0_0_14px_rgba(201,223,66,0.28)]'
                          : 'bg-white/[0.04] border-white/12 text-white/35 cursor-not-allowed',
                    ].join(' ')}
                  >
                    <span className="inline-flex items-center gap-1.5 font-display-tac text-[14px] font-extrabold uppercase tracking-wider">
                      <ArrowUpCircle className="w-4 h-4 shrink-0" />
                      {isMaxLevel
                        ? translate(lang, 'gear_max_lv')
                        : translate(lang, 'gear_upgrade')}
                    </span>

                    {!isMaxLevel && (
                      <span className="inline-flex items-center gap-2 font-mono-tac text-[10.5px] font-extrabold">
                        <span className="inline-flex items-center gap-0.5">
                          <Coins className="w-3 h-3" />
                          {upgCost.credits} CR
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <Cpu className="w-3 h-3" />
                          {upgCost.parts} PT
                        </span>
                      </span>
                    )}
                  </button>

                  {/* EQUIP/UNEQUIP + SALVAGE Row */}
                  <div className={isStash ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1'}>
                    <button
                      type="button"
                      onClick={handleEquipOrUnequipInspected}
                      disabled={isWeaponEquipped}
                      className={[
                        'vz-press py-2 px-3 rounded-[4px] border font-display-tac text-[14px] font-extrabold uppercase tracking-wider transition-colors',
                        isWeaponEquipped
                          ? 'bg-white/[0.04] border-white/10 text-white/35 cursor-not-allowed'
                          : isStash
                            ? 'bg-white/[0.1] hover:bg-white/[0.16] border-white/25 text-white cursor-pointer'
                            : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/18 text-white/85 cursor-pointer',
                      ].join(' ')}
                    >
                      {isStash
                        ? translate(lang, 'gear_equip')
                        : isWeaponEquipped
                          ? translate(lang, 'gear_equip')
                          : translate(lang, 'gear_unequip')}
                    </button>

                    {isStash && (
                      <button
                        type="button"
                        onClick={handleSalvageInspected}
                        className="vz-press py-2 px-3 rounded-[4px] bg-[#d94c3d]/14 hover:bg-[#d94c3d]/24 border border-[#d94c3d]/55 text-[#f0877a] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-display-tac text-[13px] font-extrabold uppercase tracking-wider truncate">
                          {translate(lang, 'gear_salvage')}
                        </span>
                        <span className="font-mono-tac text-[9px] font-bold opacity-90">
                          +{salvage.credits}CR +{salvage.parts}PT
                        </span>
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* ==================== OPERATOR ROSTER MODAL ==================== */}
      {showOperators && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center p-2.5 bg-black/75 backdrop-blur-sm"
          onClick={() => setShowOperators(false)}
        >
          <div
            className="w-full max-w-[380px] max-h-[90%] flex flex-col rounded-[6px] bg-[#0d1113] border border-white/18 shadow-[0_24px_60px_rgba(0,0,0,0.9)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-3 py-2.5 border-b border-white/10 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-display-tac text-[18px] font-extrabold uppercase tracking-wider text-white leading-none">
                  {translate(lang, 'gear_operators')}
                </h3>
                <div className="flex items-center gap-2.5 mt-1 font-mono-tac text-[10px] font-bold">
                  <span className="inline-flex items-center gap-0.5 text-[#e3cc2e]">
                    <Coins className="w-3 h-3" />
                    {save.credits} CR
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[#7ec8ff]">
                    <Gem className="w-3 h-3" />
                    {save.gems} GEMS
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowOperators(false)}
                aria-label="Close Operator Roster"
                className="w-7 h-7 flex items-center justify-center rounded-full bg-white/8 text-white/70 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Showcase + 4-Operator Selector Strip */}
            <div className="flex-1 min-h-0 overflow-y-auto tac-scroll p-2.5 flex flex-col gap-2.5">
              {(() => {
                const isUnlocked = save.unlockedOperators.includes(previewOp.id);
                const isSelected = save.selectedOperator === previewOp.id;
                const creditsNeeded =
                  previewOp.costCredits !== undefined
                    ? Math.max(0, previewOp.costCredits - save.credits)
                    : 0;
                const gemsNeeded =
                  previewOp.costGems !== undefined
                    ? Math.max(0, previewOp.costGems - save.gems)
                    : 0;

                return (
                  <div
                    className="relative rounded-[6px] overflow-hidden border bg-[#090c0e]"
                    style={{
                      borderColor: `${previewOp.accentColor}66`,
                      boxShadow: `0 0 24px ${previewOp.accentColor}1f`,
                    }}
                  >
                    {/* Full-bleed atmospheric portrait backdrop */}
                    <img
                      src={previewOp.portraitPath}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      onError={(e) => {
                        if (!e.currentTarget.src.endsWith('/assets/lobby-operator-snow.jpg')) {
                          e.currentTarget.src = '/assets/lobby-operator-snow.jpg';
                        }
                      }}
                      className={[
                        'absolute inset-0 w-full h-full object-cover object-top scale-110 blur-[6px] opacity-35 pointer-events-none select-none',
                        !isUnlocked ? 'grayscale opacity-25' : '',
                      ].join(' ')}
                    />
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background: `linear-gradient(180deg, rgba(9,12,14,0.55) 0%, rgba(13,17,19,0.88) 55%, rgba(9,12,14,0.97) 100%)`,
                      }}
                    />
                    <div
                      className="absolute top-0 inset-x-0 h-[2px] pointer-events-none"
                      style={{ backgroundColor: previewOp.accentColor }}
                    />

                    {/* Hero Showcase Content */}
                    <div className="relative z-10 p-2.5 flex flex-col gap-2.5">
                      {/* Top Identity Row: 96x120 Portrait + Role / Callsign / Status */}
                      <div className="flex items-stretch gap-2.5">
                        <div
                          className="relative w-[96px] h-[120px] rounded-[5px] overflow-hidden border-2 shrink-0 bg-[#07090b] shadow-[0_8px_20px_rgba(0,0,0,0.65)]"
                          style={{
                            borderColor: previewOp.accentColor,
                            boxShadow: `0 0 16px ${previewOp.accentColor}33`,
                          }}
                        >
                          <img
                            src={previewOp.portraitPath}
                            alt={previewOp.callsign}
                            draggable={false}
                            onError={(e) => {
                              if (!e.currentTarget.src.endsWith('/assets/lobby-operator-snow.jpg')) {
                                e.currentTarget.src = '/assets/lobby-operator-snow.jpg';
                              }
                            }}
                            className={[
                              'w-full h-full object-cover object-top',
                              !isUnlocked ? 'grayscale contrast-110 opacity-70' : '',
                            ].join(' ')}
                          />
                          <div className="absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-black/80 to-transparent pointer-events-none" />
                          {!isUnlocked && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                              <div className="w-7 h-7 rounded-full bg-black/70 border border-white/25 flex items-center justify-center">
                                <Lock className="w-3.5 h-3.5 text-white/85" />
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
                          <div>
                            <div className="flex items-center justify-between gap-1.5 flex-wrap">
                              <span
                                className="font-mono-tac text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-[2px] rounded-[2px] bg-black/65 border leading-none"
                                style={{
                                  color: previewOp.accentColor,
                                  borderColor: `${previewOp.accentColor}66`,
                                }}
                              >
                                {previewOp.role}
                              </span>

                              {isSelected ? (
                                <span className="inline-flex items-center gap-0.5 font-mono-tac text-[8.5px] font-extrabold uppercase px-1.5 py-[2px] rounded-[2px] bg-[#c9df42]/20 border border-[#c9df42] text-[#c9df42] leading-none">
                                  <Check className="w-2.5 h-2.5" />
                                  ACTIVE
                                </span>
                              ) : isUnlocked ? (
                                <span className="font-mono-tac text-[8.5px] font-extrabold uppercase px-1.5 py-[2px] rounded-[2px] bg-white/10 border border-white/25 text-white/90 leading-none">
                                  OWNED
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 font-mono-tac text-[8.5px] font-extrabold uppercase px-1.5 py-[2px] rounded-[2px] bg-black/65 border border-white/20 text-white/70 leading-none">
                                  <Lock className="w-2.5 h-2.5" />
                                  LOCKED
                                </span>
                              )}
                            </div>

                            <h4 className="font-display-tac text-[22px] font-extrabold uppercase tracking-wider text-white leading-tight mt-1.5 truncate">
                              {previewOp.callsign}
                            </h4>
                          </div>

                          {/* Compact Combat Multipliers Strip */}
                          <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-white/10">
                            <div className="rounded-[3px] bg-black/45 px-1.5 py-1 border border-white/8">
                              <div className="font-mono-tac text-[7.5px] text-white/45 uppercase leading-none">
                                DMG
                              </div>
                              <div className="font-mono-tac text-[10px] font-extrabold text-white mt-0.5 leading-none">
                                {Math.round(previewOp.damageMult * 100)}%
                              </div>
                            </div>
                            <div className="rounded-[3px] bg-black/45 px-1.5 py-1 border border-white/8">
                              <div className="font-mono-tac text-[7.5px] text-white/45 uppercase leading-none">
                                HP
                              </div>
                              <div className="font-mono-tac text-[10px] font-extrabold text-white mt-0.5 leading-none">
                                {Math.round(previewOp.hpMult * 100)}%
                              </div>
                            </div>
                            <div className="rounded-[3px] bg-black/45 px-1.5 py-1 border border-white/8">
                              <div className="font-mono-tac text-[7.5px] text-white/45 uppercase leading-none">
                                ROF
                              </div>
                              <div className="font-mono-tac text-[10px] font-extrabold text-white mt-0.5 leading-none">
                                {Math.round(previewOp.fireRateMult * 100)}%
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Two Side-by-Side Tactical Spec Cards */}
                      <div className="grid grid-cols-2 gap-1.5">
                        {/* PASSIVE TRAIT */}
                        <div className="rounded-[4px] p-2 bg-black/55 border border-white/12 flex flex-col justify-between">
                          <div className="flex items-center gap-1 font-mono-tac text-[8px] font-extrabold uppercase tracking-wider text-white/55 leading-none">
                            <Shield className="w-2.5 h-2.5 text-white/70 shrink-0" />
                            {translate(lang, 'op_passive')}
                          </div>
                          <div className="font-display-tac text-[13px] font-extrabold uppercase tracking-wide text-white mt-1 leading-tight">
                            {previewOp.traitName}
                          </div>
                          <div className="font-mono-tac text-[9px] text-white/75 mt-1 leading-snug">
                            {previewOp.traitSummary}
                          </div>
                        </div>

                        {/* ULTIMATE */}
                        <div
                          className="rounded-[4px] p-2 bg-black/65 border flex flex-col justify-between"
                          style={{
                            borderColor: `${previewOp.accentColor}66`,
                            boxShadow: `inset 0 0 12px ${previewOp.accentColor}14`,
                          }}
                        >
                          <div className="flex items-center justify-between gap-1 leading-none">
                            <span
                              className="inline-flex items-center gap-1 font-mono-tac text-[8px] font-extrabold uppercase tracking-wider"
                              style={{ color: previewOp.accentColor }}
                            >
                              <Zap className="w-2.5 h-2.5 shrink-0" />
                              {translate(lang, 'op_ultimate')}
                            </span>
                            <span
                              className="font-mono-tac text-[8px] font-extrabold px-1 py-[1px] rounded-[2px] bg-black/60 border"
                              style={{
                                color: previewOp.accentColor,
                                borderColor: `${previewOp.accentColor}44`,
                              }}
                            >
                              CD {previewOp.ultimateCooldown}s
                            </span>
                          </div>
                          <div
                            className="font-display-tac text-[13px] font-extrabold uppercase tracking-wide mt-1 leading-tight"
                            style={{ color: previewOp.accentColor }}
                          >
                            {previewOp.ultimateName}
                          </div>
                          <div className="font-mono-tac text-[9px] text-white/85 mt-1 leading-snug">
                            {previewOp.ultimateSummary}
                          </div>
                        </div>
                      </div>

                      {/* Prominent Action Row */}
                      {isUnlocked ? (
                        isSelected ? (
                          <div className="w-full py-2 px-3 rounded-[4px] bg-[#c9df42]/18 border border-[#c9df42] text-[#c9df42] font-display-tac text-[14px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[0_0_16px_rgba(201,223,66,0.22)]">
                            <Check className="w-4 h-4 shrink-0" />
                            <span className="truncate">{translate(lang, 'op_active')}</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSelectOperator(previewOp)}
                            className="vz-press w-full py-2 px-3 rounded-[4px] bg-[#c9df42] hover:bg-[#d6eb4f] border border-[#e3f567] text-[#090c0e] font-display-tac text-[15px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-[0_0_18px_rgba(201,223,66,0.3)] cursor-pointer transition-colors"
                          >
                            {translate(lang, 'op_deploy')} {previewOp.callsign}
                          </button>
                        )
                      ) : (
                        <div className="flex gap-1.5">
                          {previewOp.costCredits !== undefined && (
                            <button
                              type="button"
                              onClick={() => handleUnlockOperator(previewOp, 'credits')}
                              disabled={creditsNeeded > 0}
                              className={[
                                'vz-press flex-1 py-1.5 px-2 rounded-[4px] border flex flex-col items-center justify-center transition-colors',
                                creditsNeeded === 0
                                  ? 'bg-[#e3cc2e]/20 hover:bg-[#e3cc2e]/30 border-[#e3cc2e] text-[#e3cc2e] shadow-[0_0_14px_rgba(227,204,46,0.2)] cursor-pointer'
                                  : 'bg-white/[0.04] border-white/12 text-white/40 cursor-not-allowed',
                              ].join(' ')}
                            >
                              <span className="font-mono-tac text-[10.5px] font-extrabold inline-flex items-center gap-1 leading-none">
                                <Coins className="w-3 h-3" />
                                {translate(lang, 'op_unlock')} · {previewOp.costCredits} CR
                              </span>
                              {creditsNeeded > 0 && (
                                <span className="font-mono-tac text-[8.5px] font-bold text-[#e37364] mt-0.5 leading-none">
                                  NEED {creditsNeeded} MORE
                                </span>
                              )}
                            </button>
                          )}
                          {previewOp.costGems !== undefined && (
                            <button
                              type="button"
                              onClick={() => handleUnlockOperator(previewOp, 'gems')}
                              disabled={gemsNeeded > 0}
                              className={[
                                'vz-press flex-1 py-1.5 px-2 rounded-[4px] border flex flex-col items-center justify-center transition-colors',
                                gemsNeeded === 0
                                  ? 'bg-[#7ec8ff]/20 hover:bg-[#7ec8ff]/30 border-[#7ec8ff] text-[#7ec8ff] shadow-[0_0_14px_rgba(126,200,255,0.2)] cursor-pointer'
                                  : 'bg-white/[0.04] border-white/12 text-white/40 cursor-not-allowed',
                              ].join(' ')}
                            >
                              <span className="font-mono-tac text-[10.5px] font-extrabold inline-flex items-center gap-1 leading-none">
                                <Gem className="w-3 h-3" />
                                {translate(lang, 'op_unlock')} · {previewOp.costGems} GEMS
                              </span>
                              {gemsNeeded > 0 && (
                                <span className="font-mono-tac text-[8.5px] font-bold text-[#e37364] mt-0.5 leading-none">
                                  NEED {gemsNeeded} MORE
                                </span>
                              )}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Bottom 4-Operator Card Selector Strip */}
              <div className="grid grid-cols-4 gap-1.5">
                {OPERATORS.map((op) => {
                  const isUnlocked = save.unlockedOperators.includes(op.id);
                  const isSelected = save.selectedOperator === op.id;
                  const isPreviewed = previewOp.id === op.id;

                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => setPreviewOpId(op.id)}
                      className="vz-press relative rounded-[4px] overflow-hidden border bg-[#090c0e] flex flex-col text-left cursor-pointer transition-all"
                      style={{
                        borderColor: isPreviewed ? op.accentColor : 'rgba(255,255,255,0.12)',
                        boxShadow: isPreviewed ? `0 0 14px ${op.accentColor}38` : undefined,
                      }}
                    >
                      <div className="relative w-full h-[64px] bg-[#07090b] overflow-hidden">
                        <img
                          src={op.portraitPath}
                          alt={op.callsign}
                          draggable={false}
                          onError={(e) => {
                            if (!e.currentTarget.src.endsWith('/assets/lobby-operator-snow.jpg')) {
                              e.currentTarget.src = '/assets/lobby-operator-snow.jpg';
                            }
                          }}
                          className={[
                            'w-full h-full object-cover object-top transition-transform',
                            !isUnlocked ? 'grayscale opacity-50' : '',
                            isPreviewed ? 'scale-105' : '',
                          ].join(' ')}
                        />
                        <div className="absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-[#090c0e] to-transparent pointer-events-none" />

                        {/* Top-Right Corner Tag: ACTIVE or 🔒 */}
                        {isSelected ? (
                          <span className="absolute top-1 right-1 px-1 py-[1px] rounded-[2px] bg-[#c9df42] text-[#090c0e] font-mono-tac text-[7.5px] font-extrabold uppercase leading-none shadow-sm">
                            ACTIVE
                          </span>
                        ) : !isUnlocked ? (
                          <span className="absolute top-1 right-1 w-4 h-4 rounded-[2px] bg-black/75 border border-white/20 flex items-center justify-center">
                            <Lock className="w-2.5 h-2.5 text-white/85" />
                          </span>
                        ) : null}
                      </div>

                      <div className="px-1 py-1.5 bg-[#0d1113] border-t border-white/8">
                        <div
                          className="font-display-tac text-[10.5px] font-extrabold uppercase tracking-wide truncate text-center leading-none"
                          style={{ color: isPreviewed ? op.accentColor : '#ffffff' }}
                        >
                          {op.callsign}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return mainBody;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="w-full h-full flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
        {mainBody}
      </div>
    </div>
  );
};
