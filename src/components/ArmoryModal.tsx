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
  { slot: 'weapon', label: 'PRIMARY WEAPON', shortLabel: 'WEAPON' },
  { slot: 'armor', label: 'EXO-ARMOR', shortLabel: 'ARMOR' },
  { slot: 'support', label: 'TACTICAL SUPPORT', shortLabel: 'SUPPORT' },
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
        // If merging equipped + inventory via tap/drag, prefer keeping upgraded item in equipped if target is equipped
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
        // Keep upgraded gear in equipped slot if the selected item was equipped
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
      // Allow salvaging equipped weapon only if another weapon exists in inventory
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
    showToast(
      `SALVAGED ${GEAR_META[selectedItem.kind].code} // +${value} CR`,
      'info'
    );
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
        return <Crosshair className="w-4 h-4 text-[#586366]" />;
      case 'armor':
        return <Shield className="w-4 h-4 text-[#586366]" />;
      case 'support':
        return <Wrench className="w-4 h-4 text-[#586366]" />;
    }
  };

  const content = (
    <div
      className={[
        'flex flex-col w-full h-full bg-[#131718] text-[#d6d3c9] overflow-hidden',
        mode === 'modal'
          ? 'max-w-[460px] max-h-[820px] border border-[#3a4447] shadow-2xl tac-corner'
          : '',
      ].join(' ')}
    >
      {/* Header Strip */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#181d1f] border-b border-[#2e3639] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-1.5 h-4 bg-[#cf9c3e] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-mono-tac text-[11px] font-bold tracking-widest text-[#d6d3c9] uppercase truncate">
              TACTICAL ARMORY // LOADOUT
            </h2>
            <p className="font-mono-tac text-[9px] text-[#848c88] tracking-wider truncate">
              DRAG OR TAP IDENTICAL TIERS TO UPGRADE
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="px-2 py-0.5 bg-[#121617] border border-[#3c4548] rounded-[2px]">
            <span className="font-mono-tac text-[11px] font-bold text-[#cf9c3e]">
              {saveData.credits} CR
            </span>
          </div>
          {mode === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Armory"
              className="p-1 bg-[#22282a] hover:bg-[#2c3437] border border-[#3d4649] text-[#d6d3c9] rounded-[2px] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live Toast / Tactical Status Banner */}
      <div className="h-7 px-3 flex items-center justify-between bg-[#101415] border-b border-[#242b2d] shrink-0">
        {toast ? (
          <div
            key={toast.id}
            className={[
              'font-mono-tac text-[10px] font-semibold tracking-wider truncate',
              toast.tone === 'merge'
                ? 'text-[#7fd17f]'
                : toast.tone === 'warn'
                  ? 'text-[#e07060]'
                  : 'text-[#cf9c3e]',
            ].join(' ')}
          >
            ▸ {toast.text}
          </div>
        ) : (
          <div className="font-mono-tac text-[9.5px] tracking-wider text-[#7e8783] truncate">
            {availableMerges > 0
              ? `▸ ${availableMerges} MERGE ${availableMerges === 1 ? 'PAIR' : 'PAIRS'} DETECTED — COMBINE TO ENHANCE TIER`
              : '▸ EQUIP ACTIVE MODULES ABOVE · 4×3 FIELD STORAGE BELOW'}
          </div>
        )}
      </div>

      {/* Main Scrollable Armory Surface */}
      <div className="flex-1 overflow-y-auto tac-scroll px-3 py-2.5 flex flex-col gap-2.5">
        {/* Equipped Active Loadout (3 Slots across top) */}
        <section>
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-mono-tac text-[9.5px] font-semibold uppercase tracking-widest text-[#9aa39e]">
              ACTIVE DEPLOYMENT LOADOUT
            </span>
            <span className="font-mono-tac text-[9px] text-[#6d7774]">
              3 SLOTS
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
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
                <div key={slot} className="flex flex-col gap-1">
                  <span className="font-mono-tac text-[8.5px] tracking-wider text-[#848c88] text-center truncate">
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
                      'relative h-[82px] rounded-[2px] border touch-none select-none transition-all',
                      item ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
                      isFlashing
                        ? 'ring-2 ring-[#7fd17f] bg-[#2a422a]/40'
                        : isHovered
                          ? isMergeReady
                            ? 'ring-2 ring-[#6ea86e]'
                            : isCompatibleTarget
                              ? 'ring-2 ring-[#cf9c3e]'
                              : 'ring-2 ring-[#c44536]'
                          : '',
                      !item
                        ? isCompatibleTarget
                          ? 'border-[#cf9c3e]/80 bg-[#25231b]/70 border-dashed'
                          : 'border-[#30383b] bg-[#161a1c] border-dashed'
                        : 'border-transparent',
                    ].join(' ')}
                  >
                    {item ? (
                      <GearTile
                        item={item}
                        selected={isSelected}
                        mergeHighlight={isMergeReady}
                        dragging={isDraggingThis}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-1 opacity-75">
                        {renderSlotIcon(slot)}
                        <span className="font-mono-tac text-[8.5px] tracking-widest text-[#5d686b]">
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

        {/* 4x3 (12-Slot) Tactical Supply Grid */}
        <section>
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-mono-tac text-[9.5px] font-semibold uppercase tracking-widest text-[#9aa39e]">
              SUPPLY MATRIX (4×3)
            </span>
            <span className="font-mono-tac text-[9px] text-[#6d7774]">
              {saveData.inventory.filter(Boolean).length}/{INVENTORY_SIZE} OCCUPIED
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5 bg-[#0e1112] p-1.5 border border-[#293134] rounded-[2px]">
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
                      ? 'ring-2 ring-[#7fd17f] bg-[#2a422a]/40'
                      : isHovered
                        ? isMergeReady
                          ? 'ring-2 ring-[#6ea86e]'
                          : 'ring-2 ring-[#cf9c3e]'
                        : '',
                    !item
                      ? 'border-[#252c2f] bg-[#15191b]/80 hover:border-[#374246]'
                      : 'border-transparent',
                  ].join(' ')}
                >
                  {item ? (
                    <GearTile
                      item={item}
                      selected={isSelected}
                      mergeHighlight={isMergeReady}
                      dragging={isDraggingThis}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="font-mono-tac text-[8px] text-[#323b3e]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Selected Module Telemetry & Actions */}
        <section className="tac-panel rounded-[2px] p-2.5 min-h-[92px] flex flex-col justify-between">
          {selectedItem && selectedSlot ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-sans-tac text-[12.5px] font-bold text-[#e5e2d8] leading-tight">
                      {GEAR_META[selectedItem.kind].name}
                    </span>
                    <span
                      className="font-mono-tac text-[9px] font-bold px-1.5 py-[1px] rounded-[1px] border"
                      style={{
                        backgroundColor: TIER_STYLES[selectedItem.tier].badgeBg,
                        color: TIER_STYLES[selectedItem.tier].textColor,
                        borderColor: TIER_STYLES[selectedItem.tier].borderColor,
                      }}
                    >
                      {TIER_STYLES[selectedItem.tier].mkLabel} ·{' '}
                      {TIER_STYLES[selectedItem.tier].wearTag}
                    </span>
                  </div>
                  <p className="font-mono-tac text-[10px] text-[#cf9c3e] mt-0.5 tracking-wide">
                    {getGearStatSummary(selectedItem)}
                  </p>
                  <p className="text-[10.5px] text-[#8d9692] leading-snug mt-0.5 line-clamp-1">
                    {GEAR_META[selectedItem.kind].role}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-2">
                {selectedSlot.type === 'inventory' ? (
                  <button
                    type="button"
                    onClick={handleEquipSelected}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 bg-[#4a5734] hover:bg-[#5b6a41] border border-[#788a55] text-[#ebe8de] font-mono-tac text-[10.5px] font-bold tracking-wider rounded-[2px] cursor-pointer"
                  >
                    <ArrowUpCircle className="w-3.5 h-3.5" />
                    EQUIP {GEAR_META[selectedItem.kind].category.toUpperCase()}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleUnequipSelected}
                    disabled={emptySlotIndex === -1}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 bg-[#23292c] hover:bg-[#2c3438] disabled:opacity-45 border border-[#424d51] text-[#d6d3c9] font-mono-tac text-[10.5px] font-bold tracking-wider rounded-[2px] cursor-pointer disabled:cursor-not-allowed"
                  >
                    UNEQUIP TO GRID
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
                  className="flex items-center justify-center gap-1 py-1.5 px-2.5 bg-[#2d1c1a] hover:bg-[#3d2320] disabled:opacity-40 border border-[#7a372d] text-[#eb8e7f] font-mono-tac text-[10px] font-bold tracking-wider rounded-[2px] cursor-pointer disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  SALVAGE +{getSalvageValue(selectedItem)} CR
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-2 px-2">
              <span className="font-mono-tac text-[10px] font-semibold tracking-widest text-[#9aa39e]">
                SELECT OR DRAG ANY GEAR MODULE
              </span>
              <span className="font-mono-tac text-[9px] text-[#6d7774] mt-1">
                MERGE TWO IDENTICAL MODULES (MK-I → MK-V) TO MULTIPLY BALLISTIC OUTPUT
              </span>
            </div>
          )}
        </section>
      </div>

      {/* Bottom Tactical Requisition & Auto-Merge Controls */}
      <div className="px-3 py-2.5 bg-[#161b1d] border-t border-[#2d3538] flex flex-col gap-2 shrink-0">
        <div className="grid grid-cols-5 gap-2">
          <button
            type="button"
            onClick={handleRequisition}
            disabled={saveData.credits < REQUISITION_COST || emptySlotIndex === -1}
            className="col-span-3 flex items-center justify-center gap-1.5 py-2 px-2.5 bg-[#362c18] hover:bg-[#493b1f] disabled:opacity-45 border border-[#cf9c3e] text-[#f0cb7e] font-mono-tac text-[10.5px] font-bold tracking-wider rounded-[2px] cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <PackagePlus className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {emptySlotIndex === -1
                ? 'GRID FULL'
                : `REQUISITION (${REQUISITION_COST} CR)`}
            </span>
          </button>

          <button
            type="button"
            onClick={handleAutoMerge}
            disabled={availableMerges === 0}
            className={[
              'col-span-2 flex items-center justify-center gap-1 py-2 px-2 border font-mono-tac text-[10px] font-bold tracking-wider rounded-[2px] transition-colors',
              availableMerges > 0
                ? 'bg-[#253624] hover:bg-[#314730] border-[#6ea86e] text-[#a3dba3] cursor-pointer'
                : 'bg-[#1c2123] border-[#31393c] text-[#616b68] cursor-not-allowed',
            ].join(' ')}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {availableMerges > 0 ? `MERGE (${availableMerges})` : 'NO MERGE'}
            </span>
          </button>
        </div>

        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 bg-[#56633d] hover:bg-[#667549] border border-[#8ca065] text-[#f0eee6] font-mono-tac text-[12px] font-bold tracking-widest rounded-[2px] cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            RETURN TO COMBAT
          </button>
        )}
      </div>

      {/* Floating Fixed-Position Drag Ghost */}
      {dragState?.isDragging && (
        <div
          className="fixed pointer-events-none z-50 w-[82px] h-[78px] shadow-[0_10px_28px_rgba(0,0,0,0.75)] ring-1 ring-[#cf9c3e]"
          style={{
            left: dragState.x - 41,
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
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080a0b]/88 backdrop-blur-[2px] p-2">
        {content}
      </div>
    );
  }

  return content;
};
