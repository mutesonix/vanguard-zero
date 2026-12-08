import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  ArrowUpCircle,
  Coins,
  Cpu,
  Crosshair,
  Crown,
  PackagePlus,
  Shield,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  GEAR_META,
  TIER_STYLES,
  getGearLevel,
  getGearMaxLevel,
  getGearStatSummary,
  getGearUpgradeCost,
} from '../data/gameData';
import type { GearCategory, GearItem, PlayerSaveData } from '../types/game';
import {
  INVENTORY_SIZE,
  OBSIDIAN_CRATE_COST,
  OBSIDIAN_PITY_LIMIT,
  REQUISITION_COST,
  autoMergeAllGear,
  canEquipInSlot,
  canMergeItems,
  countAvailableMerges,
  getSalvageYield,
  mergeTwoItems,
  rollObsidianCrate,
  rollRequisitionCrate,
  upgradeGearItemLevel,
} from '../utils/storage';
import { GearTile } from './GearTile';

export interface ArmoryModalProps {
  saveData: PlayerSaveData;
  onUpdateSave: (next: PlayerSaveData) => void;
  mode?: 'embedded' | 'modal';
  onClose?: () => void;
  onActionSound?: () => void;
}

type SlotRef =
  | { type: 'equipped'; slot: GearCategory }
  | { type: 'inventory'; index: number };

interface DragState {
  source: SlotRef;
  item: GearItem;
  startX: number;
  startY: number;
  x: number;
  y: number;
  isDragging: boolean;
  hoverTarget: SlotRef | null;
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'merge' | 'info' | 'warn';
}

const EQUIP_SLOTS: { slot: GearCategory; label: string }[] = [
  { slot: 'weapon', label: 'WEAPON' },
  { slot: 'armor', label: 'ARMOR' },
  { slot: 'support', label: 'SUPPORT' },
];

function slotKey(ref: SlotRef | null): string | null {
  if (!ref) return null;
  return ref.type === 'equipped' ? `eq:${ref.slot}` : `inv:${ref.index}`;
}

function sameSlot(a: SlotRef | null, b: SlotRef | null): boolean {
  if (!a || !b) return false;
  return slotKey(a) === slotKey(b);
}

function getItemAt(save: PlayerSaveData, ref: SlotRef): GearItem | null {
  if (ref.type === 'equipped') {
    return save.equipped[ref.slot];
  }
  return save.inventory[ref.index] ?? null;
}

function setItemAt(
  save: PlayerSaveData,
  ref: SlotRef,
  item: GearItem | null
): PlayerSaveData {
  if (ref.type === 'equipped') {
    return {
      ...save,
      equipped: {
        ...save.equipped,
        [ref.slot]: item,
      },
      updatedAt: new Date().toISOString(),
    };
  }
  const minLen = Math.max(
    INVENTORY_SIZE,
    save.inventory.length,
    Math.ceil((ref.index + 1) / 4) * 4
  );
  const nextInv = save.inventory.slice();
  while (nextInv.length < minLen) nextInv.push(null);
  nextInv[ref.index] = item;
  return {
    ...save,
    inventory: nextInv,
    updatedAt: new Date().toISOString(),
  };
}

function parseSlotFromPoint(clientX: number, clientY: number): SlotRef | null {
  const el = document.elementFromPoint(clientX, clientY);
  if (!el) return null;
  const target = el.closest<HTMLElement>('[data-slot-type]');
  if (!target) return null;
  const type = target.dataset.slotType;
  const idx = target.dataset.slotIndex;
  if (type === 'equipped' && (idx === 'weapon' || idx === 'armor' || idx === 'support')) {
    return { type: 'equipped', slot: idx };
  }
  if (type === 'inventory' && idx !== undefined) {
    const parsed = Number.parseInt(idx, 10);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      return { type: 'inventory', index: parsed };
    }
  }
  return null;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  saveData,
  onUpdateSave,
  mode = 'embedded',
  onClose,
  onActionSound,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<SlotRef | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [flashSlotKey, setFlashSlotKey] = useState<string | null>(null);
  const [popSlotKey, setPopSlotKey] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const saveRef = useRef(saveData);
  saveRef.current = saveData;

  const dragRef = useRef<DragState | null>(null);
  dragRef.current = dragState;

  const selectedRef = useRef<SlotRef | null>(null);
  selectedRef.current = selectedSlot;

  const toastTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const popTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  const triggerFlash = useCallback((ref: SlotRef) => {
    const key = slotKey(ref);
    setFlashSlotKey(key);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setFlashSlotKey(null);
    }, 550);
  }, []);

  const triggerPop = useCallback((ref: SlotRef) => {
    const key = ref.type === 'equipped' ? `equipped:${ref.slot}` : `inventory:${ref.index}`;
    setPopSlotKey(null);
    window.requestAnimationFrame(() => {
      setPopSlotKey(key);
    });
    if (popTimerRef.current !== null) {
      window.clearTimeout(popTimerRef.current);
    }
    popTimerRef.current = window.setTimeout(() => {
      setPopSlotKey(null);
    }, 450);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
    };
  }, []);

  const selectedItem = useMemo(() => {
    if (!selectedSlot) return null;
    return getItemAt(saveData, selectedSlot);
  }, [saveData, selectedSlot]);

  useEffect(() => {
    if (selectedSlot && !selectedItem) {
      setSelectedSlot(null);
    }
  }, [selectedSlot, selectedItem]);

  const performTransfer = useCallback(
    (source: SlotRef, target: SlotRef) => {
      if (sameSlot(source, target)) return;

      const currentSave = saveRef.current;
      const sourceItem = getItemAt(currentSave, source);
      if (!sourceItem) return;

      const targetItem = getItemAt(currentSave, target);

      // 1. Merge check
      if (targetItem && canMergeItems(sourceItem, targetItem)) {
        const merged = mergeTwoItems(sourceItem, targetItem);
        const dest = target;
        let next = setItemAt(currentSave, source, null);
        next = setItemAt(next, dest, merged);
        onUpdateSave(next);
        onActionSound?.();
        setSelectedSlot(dest);
        triggerFlash(dest);
        triggerPop(dest);
        const meta = GEAR_META[merged.kind];
        const tierStyle = TIER_STYLES[merged.tier];
        showToast(`MERGED → ${meta.code} ${tierStyle.mkLabel}`, 'merge');
        return;
      }

      // 2. Move to empty slot
      if (!targetItem) {
        if (target.type === 'equipped' && !canEquipInSlot(sourceItem, target.slot)) {
          showToast(`REQUIRES ${target.slot.toUpperCase()}`, 'warn');
          return;
        }
        let next = setItemAt(currentSave, source, null);
        next = setItemAt(next, target, sourceItem);
        onUpdateSave(next);
        onActionSound?.();
        setSelectedSlot(target);
        return;
      }

      // 3. Swap two different items
      if (target.type === 'equipped' && !canEquipInSlot(sourceItem, target.slot)) {
        showToast(`REQUIRES ${target.slot.toUpperCase()}`, 'warn');
        return;
      }
      if (source.type === 'equipped' && !canEquipInSlot(targetItem, source.slot)) {
        showToast(`REQUIRES ${source.slot.toUpperCase()}`, 'warn');
        return;
      }

      let next = setItemAt(currentSave, source, targetItem);
      next = setItemAt(next, target, sourceItem);
      onUpdateSave(next);
      onActionSound?.();
      setSelectedSlot(target);
    },
    [onActionSound, onUpdateSave, showToast, triggerFlash, triggerPop]
  );

  const handleSlotTap = useCallback(
    (tapped: SlotRef) => {
      const currentSave = saveRef.current;
      const tappedItem = getItemAt(currentSave, tapped);
      const currentSelected = selectedRef.current;
      const currentSelectedItem = currentSelected
        ? getItemAt(currentSave, currentSelected)
        : null;

      if (!currentSelected || !currentSelectedItem) {
        if (tappedItem) {
          setSelectedSlot(tapped);
          onActionSound?.();
        }
        return;
      }

      if (sameSlot(currentSelected, tapped)) {
        setSelectedSlot(null);
        return;
      }

      if (tappedItem && canMergeItems(currentSelectedItem, tappedItem)) {
        if (currentSelected.type === 'equipped' && tapped.type === 'inventory') {
          performTransfer(tapped, currentSelected);
        } else {
          performTransfer(currentSelected, tapped);
        }
        return;
      }

      if (!tappedItem) {
        performTransfer(currentSelected, tapped);
        setSelectedSlot(null);
        return;
      }

      setSelectedSlot(tapped);
      onActionSound?.();
    },
    [onActionSound, performTransfer]
  );

  // Global pointer tracking during drag
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const curr = dragRef.current;
      if (!curr) return;
      const dist = Math.hypot(e.clientX - curr.startX, e.clientY - curr.startY);
      const draggingNow = curr.isDragging || dist > 6;
      const hoverTarget = draggingNow ? parseSlotFromPoint(e.clientX, e.clientY) : null;

      setDragState({
        ...curr,
        x: e.clientX,
        y: e.clientY,
        isDragging: draggingNow,
        hoverTarget,
      });
    };

    const handlePointerUp = (e: PointerEvent) => {
      const curr = dragRef.current;
      setDragState(null);
      if (!curr) return;

      if (curr.isDragging) {
        const dropTarget = parseSlotFromPoint(e.clientX, e.clientY);
        if (dropTarget && !sameSlot(curr.source, dropTarget)) {
          performTransfer(curr.source, dropTarget);
        }
      } else {
        handleSlotTap(curr.source);
      }
    };

    const handlePointerCancel = () => {
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [Boolean(dragState), handleSlotTap, performTransfer]);

  const startPointerOnSlot = (ref: SlotRef, e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const item = getItemAt(saveData, ref);
    if (!item) return;

    e.preventDefault();
    setDragState({
      source: ref,
      item,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      isDragging: false,
      hoverTarget: null,
    });
  };

  const activeFocusItem = dragState?.isDragging ? dragState.item : selectedItem;
  const activeFocusSlot = dragState?.isDragging ? dragState.source : selectedSlot;

  // Dynamic unlimited stash size (rows of 4, minimum 12)
  const totalStashSlots = useMemo(() => {
    const baseLen = Math.max(INVENTORY_SIZE, saveData.inventory.length);
    return Math.ceil(baseLen / 4) * 4;
  }, [saveData.inventory.length]);

  const usedStashCount = useMemo(
    () => saveData.inventory.filter(Boolean).length,
    [saveData.inventory]
  );

  // Next open slot index (expands past current length automatically if full)
  const nextOpenSlotIndex = useMemo(() => {
    const idx = saveData.inventory.findIndex((s) => s === null);
    return idx !== -1 ? idx : Math.max(INVENTORY_SIZE, saveData.inventory.length);
  }, [saveData.inventory]);

  const availableMerges = useMemo(() => countAvailableMerges(saveData), [saveData]);

  // Actions for Selected Item Inspector
  const handleEquipSelected = () => {
    if (!selectedSlot || !selectedItem || selectedSlot.type !== 'inventory') return;
    const targetCategory = GEAR_META[selectedItem.kind].category;
    performTransfer(selectedSlot, { type: 'equipped', slot: targetCategory });
  };

  const handleUnequipSelected = () => {
    if (!selectedSlot || !selectedItem || selectedSlot.type !== 'equipped') return;
    performTransfer(selectedSlot, { type: 'inventory', index: nextOpenSlotIndex });
  };

  const canSalvageSelected = useMemo(() => {
    if (!selectedSlot || !selectedItem) return false;
    if (selectedSlot.type === 'equipped' && selectedSlot.slot === 'weapon') {
      return saveData.inventory.some(
        (inv) => inv !== null && GEAR_META[inv.kind].category === 'weapon'
      );
    }
    return true;
  }, [saveData.inventory, selectedItem, selectedSlot]);

  const handleSalvageSelected = () => {
    if (!selectedSlot || !selectedItem || !canSalvageSelected) return;
    const yieldRes = getSalvageYield(selectedItem);
    const cleared = setItemAt(saveData, selectedSlot, null);
    onUpdateSave({
      ...cleared,
      credits: cleared.credits + yieldRes.credits,
      parts: cleared.parts + yieldRes.parts,
      updatedAt: new Date().toISOString(),
    });
    onActionSound?.();
    showToast(`+${yieldRes.credits} CR · +${yieldRes.parts} PT`, 'info');
    setSelectedSlot(null);
  };

  const handleUpgradeSelectedLevel = () => {
    if (!selectedSlot || !selectedItem) return;
    const currentLvl = getGearLevel(selectedItem);
    const maxLvl = getGearMaxLevel(selectedItem.tier);
    if (currentLvl >= maxLvl) {
      showToast(
        selectedItem.tier < 5 ? 'MAX LV — MERGE TO RAISE CAP' : 'MAX MK-V LEVEL',
        'warn'
      );
      return;
    }

    const cost = getGearUpgradeCost(selectedItem);
    if (saveData.credits < cost.credits || saveData.parts < cost.parts) {
      showToast(`NEED ${cost.credits} CR · ${cost.parts} PT`, 'warn');
      return;
    }

    const upgraded = upgradeGearItemLevel(selectedItem, saveData.credits, saveData.parts);
    if (!upgraded) return;

    const updatedSave = setItemAt(saveData, selectedSlot, upgraded.item);
    onUpdateSave({
      ...updatedSave,
      credits: upgraded.credits,
      parts: upgraded.parts,
      updatedAt: new Date().toISOString(),
    });
    onActionSound?.();
    triggerFlash(selectedSlot);
    triggerPop(selectedSlot);
    showToast(`${GEAR_META[selectedItem.kind].code} → LV.${getGearLevel(upgraded.item)}`, 'merge');
  };

  const handleRequisition = () => {
    if (saveData.credits < REQUISITION_COST) {
      showToast(`NEED ${REQUISITION_COST} CR`, 'warn');
      return;
    }
    const rolled = rollRequisitionCrate();
    const target: SlotRef = { type: 'inventory', index: nextOpenSlotIndex };
    const next = setItemAt(saveData, target, rolled);
    onUpdateSave({
      ...next,
      credits: saveData.credits - REQUISITION_COST,
      updatedAt: new Date().toISOString(),
    });
    onActionSound?.();
    triggerFlash(target);
    triggerPop(target);
    setSelectedSlot(target);
    showToast(`+${GEAR_META[rolled.kind].code} ${TIER_STYLES[rolled.tier].mkLabel}`, 'info');
  };

  const handleObsidianCrate = () => {
    if (saveData.credits < OBSIDIAN_CRATE_COST) {
      showToast(`NEED ${OBSIDIAN_CRATE_COST} CR`, 'warn');
      return;
    }
    const result = rollObsidianCrate(saveData.obsidianPity);
    const target: SlotRef = { type: 'inventory', index: nextOpenSlotIndex };
    const next = setItemAt(saveData, target, result.item);
    onUpdateSave({
      ...next,
      credits: saveData.credits - OBSIDIAN_CRATE_COST,
      obsidianPity: result.nextPity,
      updatedAt: new Date().toISOString(),
    });
    onActionSound?.();
    triggerFlash(target);
    triggerPop(target);
    setSelectedSlot(target);
    showToast(
      result.hitPity
        ? `PITY: ${GEAR_META[result.item.kind].code} ${TIER_STYLES[result.item.tier].mkLabel}!`
        : `+${GEAR_META[result.item.kind].code} ${TIER_STYLES[result.item.tier].mkLabel}`,
      result.item.tier >= 3 ? 'merge' : 'info'
    );
  };

  const handleAutoMerge = () => {
    const result = autoMergeAllGear(saveData);
    if (result.mergedItems.length === 0) {
      showToast('NO PAIRS READY', 'warn');
      return;
    }
    onUpdateSave(result.save);
    onActionSound?.();
    setSelectedSlot(null);
    const highest = result.mergedItems[result.mergedItems.length - 1];
    const eqSlots: GearCategory[] = ['weapon', 'armor', 'support'];
    const eqHit = eqSlots.find((s) => result.save.equipped[s]?.id === highest.id);
    if (eqHit) {
      triggerFlash({ type: 'equipped', slot: eqHit });
      triggerPop({ type: 'equipped', slot: eqHit });
    } else {
      const invHit = result.save.inventory.findIndex((it) => it?.id === highest.id);
      if (invHit !== -1) {
        triggerFlash({ type: 'inventory', index: invHit });
        triggerPop({ type: 'inventory', index: invHit });
      }
    }
    const meta = GEAR_META[highest.kind];
    const style = TIER_STYLES[highest.tier];
    showToast(
      result.mergedItems.length === 1
        ? `MERGED → ${meta.code} ${style.mkLabel}`
        : `MERGED ${result.mergedItems.length}× · TOP ${meta.code} ${style.mkLabel}`,
      'merge'
    );
  };

  const renderSlotIcon = (slot: GearCategory) => {
    switch (slot) {
      case 'weapon':
        return <Crosshair className="w-5 h-5 text-white/30" />;
      case 'armor':
        return <Shield className="w-5 h-5 text-white/30" />;
      case 'support':
        return <Wrench className="w-5 h-5 text-white/30" />;
    }
  };

  const content = (
    <div
      className={[
        'relative flex flex-col w-full h-full text-[#eceee9] overflow-hidden',
        mode === 'modal'
          ? 'vz-modal-pop max-w-[460px] max-h-[820px] rounded-[3px] border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.85)]'
          : 'vz-enter bg-transparent',
      ].join(' ')}
      style={
        mode === 'modal'
          ? {
              background:
                'radial-gradient(ellipse 90% 60% at 70% 18%, #273021 0%, #121614 55%, #090b0a 100%)',
            }
          : undefined
      }
    >
      {/* Modal-only smoked glass backdrop */}
      {mode === 'modal' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-[#0b0e0d]/78 via-[#0b0e0d]/88 to-[#080a09]/96 backdrop-blur-md" />
          <div className="absolute inset-0 cod-olive-wash opacity-80" />
        </div>
      )}

      {/* Modal-only Clean Header */}
      {mode === 'modal' && (
        <header className="relative z-10 px-3 pt-3 pb-2 border-b border-white/10 shrink-0 flex items-center justify-between gap-2">
          <h2 className="font-display-tac text-[24px] font-extrabold leading-none text-white uppercase tracking-wider truncate">
            ARMORY
          </h2>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="cod-pill rounded-full px-2.5 py-1 flex items-center gap-2 font-mono-tac text-[11px] font-bold">
              <span className="inline-flex items-center gap-0.5 text-[#e3cc2e]">
                <Coins className="w-3 h-3" />
                {saveData.credits}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[#c9df42]">
                <Cpu className="w-3 h-3" />
                {saveData.parts}
              </span>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Armory"
                className="vz-press w-8 h-8 flex items-center justify-center cod-pill hover:border-white/30 text-white/80 hover:text-white rounded-full cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>
      )}

      {/* Live Toast Notification Bar (only rendered when toast active) */}
      {toast && (
        <div className="relative z-10 px-3 py-1.5 bg-black/55 backdrop-blur-md border-y border-white/10 shrink-0">
          <div
            key={toast.id}
            className={[
              'font-mono-tac text-[11px] font-bold tracking-wide truncate',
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

      {/* Main Scrollable Armory Surface */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto tac-scroll px-2.5 py-2 flex flex-col gap-2.5">
        {/* Equipped Active Loadout Row */}
        <section className="rounded-[3px] p-2 bg-gradient-to-r from-[#88a838]/16 via-[#6f8a32]/10 to-black/25 border border-[#c9df42]/20 backdrop-blur-[6px]">
          <div className="flex items-center gap-1.5 mb-1.5">
            <span className="w-1.5 h-1.5 bg-[#c9df42] rounded-[0.5px]" />
            <span className="font-display-tac text-[13px] font-bold uppercase tracking-[0.12em] text-white/90 leading-none">
              LOADOUT
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {EQUIP_SLOTS.map(({ slot, label }) => {
              const ref: SlotRef = { type: 'equipped', slot };
              const key = slotKey(ref)!;
              const item = saveData.equipped[slot];
              const isSelected = sameSlot(selectedSlot, ref);
              const isDraggingThis = Boolean(
                dragState?.isDragging && sameSlot(dragState.source, ref)
              );
              const isHovered = Boolean(
                dragState?.isDragging && sameSlot(dragState.hoverTarget, ref)
              );
              const isMergeReady = Boolean(
                activeFocusItem &&
                  item &&
                  !sameSlot(activeFocusSlot, ref) &&
                  canMergeItems(activeFocusItem, item)
              );
              const isCompatibleTarget = Boolean(
                activeFocusItem &&
                  !sameSlot(activeFocusSlot, ref) &&
                  canEquipInSlot(activeFocusItem, slot)
              );
              const isFlashing = flashSlotKey === key;
              const isPopping = popSlotKey === `equipped:${slot}`;

              return (
                <div
                  key={slot}
                  data-slot-type="equipped"
                  data-slot-index={slot}
                  onPointerDown={(e) => startPointerOnSlot(ref, e)}
                  onClick={() => {
                    if (!item) handleSlotTap(ref);
                  }}
                  className={[
                    'relative h-[80px] rounded-[2px] border touch-none select-none transition-all',
                    item ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
                    isPopping ? 'vz-merge-pop' : '',
                    isFlashing
                      ? 'ring-2 ring-[#c9df42] bg-[#c9df42]/20'
                      : isHovered
                        ? isMergeReady
                          ? 'ring-2 ring-[#c9df42]'
                          : isCompatibleTarget
                            ? 'ring-2 ring-[#e3cc2e]'
                            : 'ring-2 ring-[#d94c3d]'
                        : '',
                    !item
                      ? isCompatibleTarget
                        ? 'border-[#c9df42]/75 bg-[#c9df42]/12 border-dashed'
                        : 'border-white/15 bg-black/35 border-dashed hover:border-white/25'
                      : 'border-transparent',
                  ].join(' ')}
                >
                  {item ? (
                    <GearTile
                      item={item}
                      equipped
                      selected={isSelected}
                      mergeHighlight={isMergeReady}
                      dragging={isDraggingThis}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1">
                      {renderSlotIcon(slot)}
                      <span className="font-mono-tac text-[10px] font-bold tracking-wider text-white/40">
                        {label}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Clean Selected Item Inspector */}
        <section className="cod-glass rounded-[3px] p-2.5">
          {selectedItem && selectedSlot ? (
            (() => {
              const lvl = getGearLevel(selectedItem);
              const maxLvl = getGearMaxLevel(selectedItem.tier);
              const isMaxLevel = lvl >= maxLvl;
              const upgCost = getGearUpgradeCost(selectedItem);
              const canAffordUpgrade =
                !isMaxLevel &&
                saveData.credits >= upgCost.credits &&
                saveData.parts >= upgCost.parts;
              const salvage = getSalvageYield(selectedItem);

              return (
                <div className="flex flex-col gap-2">
                  {/* Top Row: Dicut Preview + Title + MK/LV + 1-line Stat */}
                  <div className="flex items-center gap-2.5">
                    <div className="w-[58px] h-[58px] shrink-0">
                      <GearTile item={selectedItem} compact />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="font-mono-tac text-[10px] font-extrabold px-1.5 py-[2px] rounded-[1px] bg-black/50 border border-white/12 leading-none"
                          style={{ color: TIER_STYLES[selectedItem.tier].textColor }}
                        >
                          {TIER_STYLES[selectedItem.tier].mkLabel}
                        </span>
                        <span className="font-mono-tac text-[10px] font-bold px-1.5 py-[2px] rounded-[1px] bg-[#c9df42]/14 border border-[#c9df42]/45 text-[#c9df42] leading-none">
                          LV.{lvl}/{maxLvl}
                        </span>
                      </div>

                      <h3 className="font-display-tac text-[19px] font-extrabold uppercase leading-tight text-white tracking-wide mt-1 truncate">
                        {GEAR_META[selectedItem.kind].name}
                      </h3>

                      <p className="font-mono-tac text-[11px] font-bold text-[#c9df42] truncate">
                        {getGearStatSummary(selectedItem)}
                      </p>
                    </div>
                  </div>

                  {/* 3 Tactile Action Buttons: LV+1 | EQUIP/UNEQUIP | SALVAGE */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {/* LV+1 Button */}
                    <button
                      type="button"
                      onClick={handleUpgradeSelectedLevel}
                      disabled={isMaxLevel || !canAffordUpgrade}
                      className={[
                        'vz-press flex flex-col items-center justify-center py-1.5 px-1.5 rounded-[2px] border transition-all',
                        isMaxLevel
                          ? 'bg-[#e3cc2e]/12 border-[#e3cc2e]/40 text-[#e3cc2e] cursor-default'
                          : canAffordUpgrade
                            ? 'bg-gradient-to-b from-[#5d7728] to-[#7c9b2e] hover:from-[#6d8b30] hover:to-[#8eb334] border-[#c9df42]/80 text-white cursor-pointer shadow-[0_0_12px_rgba(201,223,66,0.22)]'
                            : 'bg-white/[0.04] border-white/12 text-white/35 cursor-not-allowed',
                      ].join(' ')}
                    >
                      <span className="inline-flex items-center gap-0.5 font-display-tac text-[13px] font-extrabold tracking-wider uppercase leading-none">
                        {!isMaxLevel && <ArrowUp className="w-3.5 h-3.5 text-[#c9df42]" />}
                        {isMaxLevel ? 'MAX' : 'LV+1'}
                      </span>
                      {!isMaxLevel && (
                        <span className="font-mono-tac text-[9.5px] font-bold opacity-90 leading-none mt-1">
                          {upgCost.credits}CR · {upgCost.parts}PT
                        </span>
                      )}
                    </button>

                    {/* EQUIP / UNEQUIP Button */}
                    {selectedSlot.type === 'inventory' ? (
                      <button
                        type="button"
                        onClick={handleEquipSelected}
                        className="vz-press flex flex-col items-center justify-center py-1.5 px-1.5 bg-[#c9df42] hover:bg-[#d8ee52] text-[#0c100a] font-display-tac text-[13px] font-extrabold tracking-wider uppercase rounded-[2px] cursor-pointer transition-colors"
                      >
                        <ArrowUpCircle className="w-4 h-4 mb-0.5" />
                        <span className="leading-none">EQUIP</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleUnequipSelected}
                        className="vz-press flex flex-col items-center justify-center py-1.5 px-1.5 bg-white/10 hover:bg-white/16 border border-white/18 text-white font-display-tac text-[13px] font-bold tracking-wider uppercase rounded-[2px] cursor-pointer transition-colors"
                      >
                        <span className="leading-none">UNEQUIP</span>
                      </button>
                    )}

                    {/* SALVAGE Button */}
                    <button
                      type="button"
                      onClick={handleSalvageSelected}
                      disabled={!canSalvageSelected}
                      title={
                        canSalvageSelected
                          ? 'Salvage gear'
                          : 'Keep at least one weapon'
                      }
                      className="vz-press flex flex-col items-center justify-center py-1.5 px-1.5 bg-[#3a1916]/80 hover:bg-[#4e211d] disabled:opacity-35 border border-[#d94c3d]/45 text-[#f29589] rounded-[2px] cursor-pointer disabled:cursor-not-allowed transition-colors"
                    >
                      <span className="inline-flex items-center gap-1 font-display-tac text-[13px] font-extrabold tracking-wider uppercase leading-none">
                        <Trash2 className="w-3.5 h-3.5" />
                        SALVAGE
                      </span>
                      <span className="font-mono-tac text-[9.5px] font-bold opacity-90 leading-none mt-1">
                        +{salvage.credits}CR · +{salvage.parts}PT
                      </span>
                    </button>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="py-1.5 text-center font-mono-tac text-[11px] text-white/55">
              Tap or drag gear to merge
            </div>
          )}
        </section>

        {/* Unlimited Scrollable Stash Grid (4 columns, dynamically growing) */}
        <section>
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-display-tac text-[13px] font-bold uppercase tracking-[0.12em] text-white/85">
              STASH
            </span>
            <span className="font-mono-tac text-[10.5px] font-bold text-white/55">
              {usedStashCount} ITEMS
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5 p-1.5 rounded-[3px] bg-black/30 backdrop-blur-[6px] border border-white/10">
            {Array.from({ length: totalStashSlots }, (_, idx) => {
              const ref: SlotRef = { type: 'inventory', index: idx };
              const key = slotKey(ref)!;
              const item = saveData.inventory[idx] ?? null;
              const isSelected = sameSlot(selectedSlot, ref);
              const isDraggingThis = Boolean(
                dragState?.isDragging && sameSlot(dragState.source, ref)
              );
              const isHovered = Boolean(
                dragState?.isDragging && sameSlot(dragState.hoverTarget, ref)
              );
              const isMergeReady = Boolean(
                activeFocusItem &&
                  item &&
                  !sameSlot(activeFocusSlot, ref) &&
                  canMergeItems(activeFocusItem, item)
              );
              const isFlashing = flashSlotKey === key;
              const isPopping = popSlotKey === `inventory:${idx}`;

              return (
                <div
                  key={idx}
                  data-slot-type="inventory"
                  data-slot-index={idx}
                  onPointerDown={(e) => startPointerOnSlot(ref, e)}
                  onClick={() => {
                    if (!item) handleSlotTap(ref);
                  }}
                  className={[
                    'relative h-[74px] rounded-[2px] border touch-none select-none transition-all',
                    item ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
                    isPopping ? 'vz-merge-pop' : '',
                    isFlashing
                      ? 'ring-2 ring-[#c9df42] bg-[#c9df42]/20'
                      : isHovered
                        ? isMergeReady
                          ? 'ring-2 ring-[#c9df42]'
                          : 'ring-2 ring-[#e3cc2e]'
                        : '',
                    !item
                      ? 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/20'
                      : 'border-transparent',
                  ].join(' ')}
                >
                  {item ? (
                    <GearTile
                      item={item}
                      compact
                      selected={isSelected}
                      mergeHighlight={isMergeReady}
                      dragging={isDraggingThis}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="font-mono-tac text-[10px] text-white/20">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Clean Footer: Crates + Auto-Merge */}
      <div className="relative z-10 px-2.5 pt-2 safe-pb-lg cod-glass-dark border-t border-white/12 flex flex-col gap-1.5 shrink-0">
        <div className="grid grid-cols-2 gap-1.5">
          {/* Field Crate */}
          <button
            type="button"
            onClick={handleRequisition}
            disabled={saveData.credits < REQUISITION_COST}
            className="vz-press flex flex-col items-center justify-center py-2 px-2 bg-[#e3cc2e]/14 hover:bg-[#e3cc2e]/24 disabled:opacity-40 border border-[#e3cc2e]/55 text-[#f4e063] rounded-[2px] cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <div className="flex items-center gap-1.5 font-display-tac text-[14px] font-extrabold tracking-[0.1em] uppercase leading-none">
              <PackagePlus className="w-4 h-4 shrink-0" />
              <span>FIELD · {REQUISITION_COST} CR</span>
            </div>
          </button>

          {/* Spec-Ops Crate */}
          <button
            type="button"
            onClick={handleObsidianCrate}
            disabled={saveData.credits < OBSIDIAN_CRATE_COST}
            className="vz-press flex flex-col items-center justify-center py-1.5 px-2 bg-gradient-to-b from-[#234452]/75 to-[#14252e]/85 hover:from-[#2c5566]/85 hover:to-[#1a313d]/90 disabled:opacity-40 border border-[#6cb8d4]/65 text-[#b5e8fa] rounded-[2px] cursor-pointer disabled:cursor-not-allowed transition-all shadow-[0_0_14px_rgba(74,122,140,0.22)]"
          >
            <div className="flex items-center gap-1 font-display-tac text-[13.5px] font-extrabold tracking-[0.08em] uppercase leading-none">
              <Crown className="w-3.5 h-3.5 text-[#e3cc2e] shrink-0" />
              <span>SPEC-OPS · {OBSIDIAN_CRATE_COST} CR</span>
            </div>
            <span className="font-mono-tac text-[9.5px] font-bold tracking-wider mt-0.5 text-[#e3cc2e] leading-none">
              PITY {saveData.obsidianPity}/{OBSIDIAN_PITY_LIMIT}
            </span>
          </button>
        </div>

        {/* Auto-Merge CTA when pairs ready */}
        {availableMerges > 0 && (
          <button
            type="button"
            onClick={handleAutoMerge}
            className="vz-btn-sheen vz-press w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-[#c9df42] hover:bg-[#d8ee52] border border-[#e2f56e] text-[#0c100a] font-display-tac text-[15px] font-extrabold tracking-[0.14em] uppercase rounded-[2px] shadow-[0_0_16px_rgba(201,223,66,0.3)] cursor-pointer transition-all"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>AUTO-MERGE ({availableMerges})</span>
          </button>
        )}

        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="vz-press w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-[#c9df42] hover:bg-[#d8ee52] text-[#0c100a] font-display-tac text-[16px] font-extrabold tracking-[0.16em] uppercase rounded-[2px] shadow-[0_0_20px_rgba(201,223,66,0.28)] cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            RETURN
          </button>
        )}
      </div>

      {/* Floating Fixed-Position Drag Ghost */}
      {dragState?.isDragging && (
        <div
          className="fixed pointer-events-none z-50 w-[80px] h-[78px] shadow-[0_14px_34px_rgba(0,0,0,0.8)] ring-1 ring-[#c9df42] rounded-[2px]"
          style={{
            left: dragState.x - 40,
            top: dragState.y - 39,
            transform: 'scale(1.06)',
          }}
        >
          <GearTile item={dragState.item} selected />
        </div>
      )}
    </div>
  );

  if (mode === 'modal') {
    return (
      <div className="vz-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#060807]/86 backdrop-blur-md p-2">
        {content}
      </div>
    );
  }

  return content;
};
