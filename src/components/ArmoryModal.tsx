import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Crosshair,
  PackagePlus,
  Shield,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { GEAR_META, TIER_STYLES, getGearStatSummary } from '../data/gameData';
import type { GearCategory, GearItem, PlayerSaveData } from '../types/game';
import {
  INVENTORY_SIZE,
  REQUISITION_COST,
  autoMergeAllGear,
  canEquipInSlot,
  canMergeItems,
  countAvailableMerges,
  getSalvageValue,
  mergeTwoItems,
  rollRequisitionCrate,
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

const EQUIP_SLOTS: { slot: GearCategory; label: string; shortLabel: string }[] = [
  { slot: 'weapon', label: 'PRIMARY', shortLabel: 'WEAPON' },
  { slot: 'armor', label: 'EXO-ARMOR', shortLabel: 'ARMOR' },
  { slot: 'support', label: 'SUPPORT', shortLabel: 'SUPPORT' },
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
  const nextInv = save.inventory.slice(0, INVENTORY_SIZE);
  while (nextInv.length < INVENTORY_SIZE) nextInv.push(null);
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
    if (!Number.isNaN(parsed) && parsed >= 0 && parsed < INVENTORY_SIZE) {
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
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const saveRef = useRef(saveData);
  saveRef.current = saveData;

  const dragRef = useRef<DragState | null>(null);
  dragRef.current = dragState;

  const selectedRef = useRef<SlotRef | null>(null);
  selectedRef.current = selectedSlot;

  const toastTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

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

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  // Ensure selectedSlot stays valid if saveData changes externally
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
        const meta = GEAR_META[merged.kind];
        const tierStyle = TIER_STYLES[merged.tier];
        showToast(
          `MERGED: ${meta.code} ${tierStyle.mkLabel} [${tierStyle.wearTag}]`,
          'merge'
        );
        return;
      }

      // 2. Move to empty slot
      if (!targetItem) {
        if (target.type === 'equipped' && !canEquipInSlot(sourceItem, target.slot)) {
          showToast(
            `SLOT MISMATCH // REQUIRES ${target.slot.toUpperCase()} MODULE`,
            'warn'
          );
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
        showToast(
          `CANNOT EQUIP ${GEAR_META[sourceItem.kind].shortName} IN ${target.slot.toUpperCase()}`,
          'warn'
        );
        return;
      }
      if (source.type === 'equipped' && !canEquipInSlot(targetItem, source.slot)) {
        showToast(
          `CANNOT SWAP ${GEAR_META[targetItem.kind].shortName} INTO ${source.slot.toUpperCase()}`,
          'warn'
        );
        return;
      }

      let next = setItemAt(currentSave, source, targetItem);
      next = setItemAt(next, target, sourceItem);
      onUpdateSave(next);
      onActionSound?.();
      setSelectedSlot(target);
    },
    [onActionSound, onUpdateSave, showToast, triggerFlash]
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

      // Tapping already selected slot deselects
      if (sameSlot(currentSelected, tapped)) {
        setSelectedSlot(null);
        return;
      }

      // Tapping a mergeable duplicate -> one-tap merge!
      if (tappedItem && canMergeItems(currentSelectedItem, tappedItem)) {
        if (currentSelected.type === 'equipped' && tapped.type === 'inventory') {
          performTransfer(tapped, currentSelected);
        } else {
          performTransfer(currentSelected, tapped);
        }
        return;
      }

      // Tapping an empty slot -> move selected item there if compatible
      if (!tappedItem) {
        performTransfer(currentSelected, tapped);
        setSelectedSlot(null);
        return;
      }

      // Tapping a different non-mergeable item -> switch selection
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

  // Active item used for merge highlights (either dragged item or selected item)
  const activeFocusItem = dragState?.isDragging ? dragState.item : selectedItem;
  const activeFocusSlot = dragState?.isDragging ? dragState.source : selectedSlot;

  const emptySlotIndex = useMemo(
    () => saveData.inventory.findIndex((s) => s === null),
    [saveData.inventory]
  );

  const availableMerges = useMemo(() => countAvailableMerges(saveData), [saveData]);

  // Actions for Selected Item Inspector
  const handleEquipSelected = () => {
    if (!selectedSlot || !selectedItem || selectedSlot.type !== 'inventory') return;
    const targetCategory = GEAR_META[selectedItem.kind].category;
    performTransfer(selectedSlot, { type: 'equipped', slot: targetCategory });
  };

  const handleUnequipSelected = () => {
    if (!selectedSlot || !selectedItem || selectedSlot.type !== 'equipped') return;
    if (emptySlotIndex === -1) {
      showToast('SUPPLY GRID FULL // SALVAGE OR MERGE FIRST', 'warn');
      return;
    }
    performTransfer(selectedSlot, { type: 'inventory', index: emptySlotIndex });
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
    const value = getSalvageValue(selectedItem);
    const cleared = setItemAt(saveData, selectedSlot, null);
    onUpdateSave({
      ...cleared,
      credits: cleared.credits + value,
      updatedAt: new Date().toISOString(),
    });
    onActionSound?.();
    showToast(`SALVAGED ${GEAR_META[selectedItem.kind].code} // +${value} CR`, 'info');
    setSelectedSlot(null);
  };

  const handleRequisition = () => {
    if (saveData.credits < REQUISITION_COST) {
      showToast(`INSUFFICIENT CREDITS // NEED ${REQUISITION_COST} CR`, 'warn');
      return;
    }
    if (emptySlotIndex === -1) {
      showToast('SUPPLY GRID FULL // MERGE OR SALVAGE MODULES', 'warn');
      return;
    }
    const rolled = rollRequisitionCrate();
    const target: SlotRef = { type: 'inventory', index: emptySlotIndex };
    const next = setItemAt(saveData, target, rolled);
    onUpdateSave({
      ...next,
      credits: saveData.credits - REQUISITION_COST,
      updatedAt: new Date().toISOString(),
    });
    onActionSound?.();
    triggerFlash(target);
    setSelectedSlot(target);
    showToast(
      `REQUISITIONED: ${GEAR_META[rolled.kind].code} ${TIER_STYLES[rolled.tier].mkLabel}`,
      'info'
    );
  };

  const handleAutoMerge = () => {
    const result = autoMergeAllGear(saveData);
    if (result.mergedItems.length === 0) {
      showToast('NO IDENTICAL MODULES READY TO MERGE', 'warn');
      return;
    }
    onUpdateSave(result.save);
    onActionSound?.();
    setSelectedSlot(null);
    const highest = result.mergedItems[result.mergedItems.length - 1];
    const meta = GEAR_META[highest.kind];
    const style = TIER_STYLES[highest.tier];
    showToast(
      result.mergedItems.length === 1
        ? `MERGED: ${meta.code} ${style.mkLabel} [${style.wearTag}]`
        : `AUTO-MERGED ${result.mergedItems.length} MODULES // TOP: ${meta.code} ${style.mkLabel}`,
      'merge'
    );
  };

  const renderSlotIcon = (slot: GearCategory) => {
    switch (slot) {
      case 'weapon':
        return <Crosshair className="w-4 h-4 text-white/35" />;
      case 'armor':
        return <Shield className="w-4 h-4 text-white/35" />;
      case 'support':
        return <Wrench className="w-4 h-4 text-white/35" />;
    }
  };

  const content = (
    <div
      className={[
        'relative flex flex-col w-full h-full text-[#eceee9] overflow-hidden',
        mode === 'modal'
          ? 'max-w-[460px] max-h-[820px] rounded-[3px] border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.85)]'
          : 'bg-transparent',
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

      {/* Modal-only COD Breadcrumb Header */}
      {mode === 'modal' && (
        <header className="relative z-10 px-3 pt-3 pb-2 border-b border-white/10 shrink-0 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono-tac text-[8.5px] uppercase tracking-[0.18em] text-white/55 truncate">
              FIELD RESUPPLY / MERGE &amp; EQUIP /
            </p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <h2 className="font-display-tac text-[24px] font-bold leading-none text-white uppercase tracking-wide truncate">
                TACTICAL ARMORY
              </h2>
              <span className="cod-tag-yellow px-1.5 py-[2px] text-[9.5px] leading-none rounded-[1px] shrink-0 uppercase">
                FIELD OPS
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="cod-pill rounded-full px-2.5 py-1">
              <span className="font-mono-tac text-[10.5px] font-bold text-[#e3cc2e]">
                {saveData.credits} CR
              </span>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Armory"
                className="w-8 h-8 flex items-center justify-center cod-pill hover:border-white/30 text-white/80 hover:text-white rounded-full cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>
      )}

      {/* Sleek Live Toast / Status Ticker */}
      <div className="relative z-10 h-6 px-3 flex items-center justify-between bg-black/35 backdrop-blur-md border-y border-white/10 shrink-0">
        {toast ? (
          <div
            key={toast.id}
            className={[
              'font-mono-tac text-[9.5px] font-semibold tracking-wider truncate',
              toast.tone === 'merge'
                ? 'text-[#c9df42]'
                : toast.tone === 'warn'
                  ? 'text-[#eb7d6a]'
                  : 'text-[#e3cc2e]',
            ].join(' ')}
          >
            ▸ {toast.text}
          </div>
        ) : (
          <div className="font-mono-tac text-[9px] tracking-wider truncate text-white/60">
            {availableMerges > 0 ? (
              <span className="text-[#c9df42]">
                ▸ {availableMerges} MERGE {availableMerges === 1 ? 'PAIR' : 'PAIRS'} READY — DRAG OR
                TAP TO UPGRADE
              </span>
            ) : (
              '▸ DRAG OR TAP IDENTICAL TIERS TO MERGE (MK-I → MK-V)'
            )}
          </div>
        )}
      </div>

      {/* Main Scrollable Armory Surface */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto tac-scroll px-2.5 py-2 flex flex-col gap-2">
        {/* Equipped Active Loadout Row (3 Slots with Olive Ambient Aura) */}
        <section className="rounded-[3px] p-2 bg-gradient-to-r from-[#88a838]/18 via-[#6f8a32]/10 to-black/25 border border-[#c9df42]/20 backdrop-blur-[6px]">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 bg-[#c9df42] rounded-[0.5px]" />
              <span className="font-display-tac text-[12px] font-bold uppercase tracking-[0.14em] text-white/90 leading-none">
                ACTIVE LOADOUT
              </span>
            </div>
            <span className="font-mono-tac text-[8.5px] tracking-wider text-[#c9df42]/85">
              3 EQUIPPED SLOTS
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {EQUIP_SLOTS.map(({ slot, label, shortLabel }) => {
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

              return (
                <div key={slot} className="flex flex-col gap-1 min-w-0">
                  <span className="font-mono-tac text-[8px] tracking-[0.14em] text-white/55 text-center truncate uppercase">
                    {label}
                  </span>
                  <div
                    data-slot-type="equipped"
                    data-slot-index={slot}
                    onPointerDown={(e) => startPointerOnSlot(ref, e)}
                    onClick={() => {
                      if (!item) handleSlotTap(ref);
                    }}
                    className={[
                      'relative h-[78px] rounded-[2px] border touch-none select-none transition-all',
                      item ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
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
                        <span className="font-mono-tac text-[8px] tracking-widest text-white/40">
                          {shortLabel}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* COD-Style Selected Item Editorial Inspector */}
        <section className="cod-glass rounded-[3px] px-2.5 py-2 min-h-[90px] flex flex-col justify-between">
          {selectedItem && selectedSlot ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {selectedSlot.type === 'equipped' ? (
                      <span className="cod-tag-equipped inline-flex items-center gap-1 px-1.5 py-[2px] rounded-[1px] font-mono-tac text-[8.5px] font-extrabold tracking-wider uppercase leading-none">
                        ✓ EQUIPPED
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-1.5 py-[2px] rounded-[1px] bg-white/10 border border-white/15 text-white/75 font-mono-tac text-[8.5px] font-bold tracking-wider uppercase leading-none">
                        IN RESERVE
                      </span>
                    )}

                    <span
                      className="font-mono-tac text-[8.5px] font-bold px-1.5 py-[2px] rounded-[1px] bg-black/45 border border-white/12 leading-none"
                      style={{ color: TIER_STYLES[selectedItem.tier].textColor }}
                    >
                      {TIER_STYLES[selectedItem.tier].mkLabel} ·{' '}
                      {TIER_STYLES[selectedItem.tier].wearTag}
                    </span>
                  </div>

                  <h3 className="font-display-tac text-[19px] font-bold uppercase leading-none text-white tracking-wide mt-1.5 truncate">
                    {GEAR_META[selectedItem.kind].name}
                  </h3>
                </div>
              </div>

              {/* Translucent Dark Stat Strip */}
              <div className="mt-1.5 px-2 py-1 rounded-[2px] bg-black/45 border border-white/10 flex items-center justify-between gap-2">
                <span className="font-mono-tac text-[9.5px] font-bold text-[#c9df42] tracking-wide truncate">
                  {getGearStatSummary(selectedItem)}
                </span>
                <span className="font-mono-tac text-[8px] text-white/50 truncate shrink-0">
                  {GEAR_META[selectedItem.kind].role}
                </span>
              </div>

              {/* Action Pills */}
              <div className="flex items-center gap-1.5 mt-2">
                {selectedSlot.type === 'inventory' ? (
                  <button
                    type="button"
                    onClick={handleEquipSelected}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-[#c9df42] hover:bg-[#d8ee52] text-[#0c100a] font-display-tac text-[13px] font-extrabold tracking-[0.12em] uppercase rounded-[2px] cursor-pointer transition-colors"
                  >
                    <ArrowUpCircle className="w-3.5 h-3.5" />
                    EQUIP {GEAR_META[selectedItem.kind].category.toUpperCase()}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleUnequipSelected}
                    disabled={emptySlotIndex === -1}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 bg-white/10 hover:bg-white/16 disabled:opacity-40 border border-white/18 text-white font-display-tac text-[13px] font-bold tracking-[0.12em] uppercase rounded-[2px] cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    UNEQUIP TO RESERVE
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleSalvageSelected}
                  disabled={!canSalvageSelected}
                  title={
                    canSalvageSelected
                      ? 'Salvage gear for requisition credits'
                      : 'Keep at least one primary weapon'
                  }
                  className="flex items-center justify-center gap-1 py-1.5 px-2.5 bg-[#3a1916]/80 hover:bg-[#4e211d] disabled:opacity-35 border border-[#d94c3d]/45 text-[#f29589] font-mono-tac text-[9.5px] font-bold tracking-wider rounded-[2px] cursor-pointer disabled:cursor-not-allowed transition-colors shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                  +{getSalvageValue(selectedItem)} CR
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-2 px-2">
              <span className="font-display-tac text-[14px] font-bold tracking-[0.14em] uppercase text-white/80">
                SELECT OR DRAG ANY MODULE
              </span>
              <span className="font-mono-tac text-[8.5px] text-white/45 mt-0.5 tracking-wide">
                COMBINE IDENTICAL TIERS TO UPGRADE BALLISTIC OUTPUT
              </span>
            </div>
          )}
        </section>

        {/* 4x3 (12-Slot) Translucent Supply Grid */}
        <section>
          <div className="flex items-center justify-between mb-1">
            <span className="font-display-tac text-[12px] font-bold uppercase tracking-[0.14em] text-white/80">
              SUPPLY RESERVE (4×3)
            </span>
            <span className="font-mono-tac text-[8.5px] text-white/50">
              {saveData.inventory.filter(Boolean).length}/{INVENTORY_SIZE} SLOTS
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5 p-1.5 rounded-[3px] bg-black/30 backdrop-blur-[6px] border border-white/10">
            {Array.from({ length: INVENTORY_SIZE }, (_, idx) => {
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
                      <span className="font-mono-tac text-[8.5px] text-white/22">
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

      {/* Compact Frosted Footer Bar: Requisition + Auto-Merge */}
      <div className="relative z-10 px-2.5 py-2 cod-glass-dark border-t border-white/12 flex flex-col gap-1.5 shrink-0">
        <div className="grid grid-cols-5 gap-1.5">
          <button
            type="button"
            onClick={handleRequisition}
            disabled={saveData.credits < REQUISITION_COST || emptySlotIndex === -1}
            className="col-span-3 flex items-center justify-center gap-1.5 py-2 px-2.5 bg-[#e3cc2e]/14 hover:bg-[#e3cc2e]/24 disabled:opacity-40 border border-[#e3cc2e]/55 text-[#f4e063] font-display-tac text-[13px] font-bold tracking-[0.12em] uppercase rounded-[2px] cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <PackagePlus className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {emptySlotIndex === -1
                ? 'RESERVE FULL'
                : `REQUISITION (${REQUISITION_COST} CR)`}
            </span>
          </button>

          <button
            type="button"
            onClick={handleAutoMerge}
            disabled={availableMerges === 0}
            className={[
              'col-span-2 flex items-center justify-center gap-1 py-2 px-2 border font-display-tac text-[13px] tracking-[0.12em] uppercase rounded-[2px] transition-all',
              availableMerges > 0
                ? 'bg-[#c9df42] hover:bg-[#d8ee52] border-[#e2f56e] text-[#0c100a] font-extrabold shadow-[0_0_16px_rgba(201,223,66,0.3)] cursor-pointer'
                : 'bg-white/[0.04] border-white/10 text-white/35 font-bold cursor-not-allowed',
            ].join(' ')}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {availableMerges > 0 ? `AUTO-MERGE (${availableMerges})` : 'NO MERGE'}
            </span>
          </button>
        </div>

        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-[#c9df42] hover:bg-[#d8ee52] text-[#0c100a] font-display-tac text-[16px] font-extrabold tracking-[0.16em] uppercase rounded-[2px] shadow-[0_0_20px_rgba(201,223,66,0.28)] cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            RETURN TO COMBAT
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
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060807]/86 backdrop-blur-md p-2">
        {content}
      </div>
    );
  }

  return content;
};
