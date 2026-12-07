import React, { useEffect, useRef, useState } from 'react';
import { GEAR_META, computeOperatorStats } from '../data/gameData';
import { CombatEngine } from '../engine/CombatEngine';
import { soundEngine } from '../engine/sound';
import type {
  ActiveRunPerkState,
  CombatHudSnapshot,
  FieldPerkDefinition,
  PerkId,
  PlayerSaveData,
  RunOverSummary,
  WaveClearSummary,
} from '../types/game';
import { CombatHUD } from './CombatHUD';

export interface CombatCanvasProps {
  saveData: PlayerSaveData;
  waveTrigger: number; // increment when user clicks "Deploy Next Wave" after between-wave armory
  paused: boolean;
  activePerks: ActiveRunPerkState;
  pendingPerkToApply: PerkId | null;
  onPerkApplied: () => void;
  onLevelUp: (choices: FieldPerkDefinition[]) => void;
  onWaveClear: (summary: WaveClearSummary) => void;
  onRunOver: (summary: RunOverSummary) => void;
  onRetreatToBase: () => void;
  onToggleSound: () => void;
}

const JOYSTICK_MAX_RADIUS = 44;
const JOYSTICK_DEADZONE = 4;

function createInitialSnapshot(
  saveData: PlayerSaveData,
  activePerks: ActiveRunPerkState
): CombatHudSnapshot {
  const stats = computeOperatorStats(saveData, activePerks);
  return {
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    ammo: stats.magSize,
    maxAmmo: stats.magSize,
    reloading: false,
    reloadProgress: 1,
    wave: 1,
    enemiesRemaining: 0,
    enemiesTotal: 1,
    runLevel: 1,
    runXp: 0,
    runXpToNext: 55,
    kills: 0,
    creditsEarned: 0,
    cratesCollected: 0,
    bossName: null,
    bossHp: 0,
    bossMaxHp: 0,
    chatter: null,
    weaponLabel: GEAR_META[stats.weaponKind].code,
    weaponTier: stats.weaponTier,
  };
}

export const CombatCanvas: React.FC<CombatCanvasProps> = ({
  saveData,
  waveTrigger,
  paused,
  activePerks,
  pendingPerkToApply,
  onPerkApplied,
  onLevelUp,
  onWaveClear,
  onRunOver,
  onRetreatToBase,
  onToggleSound,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);

  const [hudSnapshot, setHudSnapshot] = useState<CombatHudSnapshot>(() =>
    createInitialSnapshot(saveData, activePerks)
  );

  // Keep latest callbacks & saveData in refs so engine stays mounted across renders
  const saveDataRef = useRef(saveData);
  saveDataRef.current = saveData;

  const onLevelUpRef = useRef(onLevelUp);
  onLevelUpRef.current = onLevelUp;

  const onWaveClearRef = useRef(onWaveClear);
  onWaveClearRef.current = onWaveClear;

  const onRunOverRef = useRef(onRunOver);
  onRunOverRef.current = onRunOver;

  const onPerkAppliedRef = useRef(onPerkApplied);
  onPerkAppliedRef.current = onPerkApplied;

  const lastWaveTriggerRef = useRef(waveTrigger);

  // Pointer joystick state
  const pointerStateRef = useRef<{
    pointerId: number | null;
    originX: number;
    originY: number;
  }>({
    pointerId: null,
    originX: 0,
    originY: 0,
  });

  // Keyboard directional state
  const pressedKeysRef = useRef<Set<string>>(new Set());

  const syncKeyboardVector = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const keys = pressedKeysRef.current;
    let dx = 0;
    let dy = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
    engine.setKeyboardVector(dx, dy);
  };

  // Mount & start CombatEngine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new CombatEngine(canvas, {
      onHudUpdate: (snapshot) => {
        setHudSnapshot(snapshot);
      },
      onLevelUp: (choices) => {
        onLevelUpRef.current(choices);
      },
      onWaveClear: (summary) => {
        onWaveClearRef.current(summary);
      },
      onRunOver: (summary) => {
        onRunOverRef.current(summary);
      },
    });

    engineRef.current = engine;
    engine.setSoundEnabled(saveDataRef.current.soundEnabled);
    engine.startRun(saveDataRef.current);

    const observer = new ResizeObserver(() => {
      engine.resize();
    });
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    const handleWindowResize = () => engine.resize();
    window.addEventListener('resize', handleWindowResize);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Trigger next wave when parent increments waveTrigger
  useEffect(() => {
    if (waveTrigger !== lastWaveTriggerRef.current) {
      lastWaveTriggerRef.current = waveTrigger;
      engineRef.current?.startNextWave(saveDataRef.current);
    }
  }, [waveTrigger]);

  // Sync external pause state
  useEffect(() => {
    engineRef.current?.setPaused(paused);
    if (paused) {
      // Clear active movement input so operator does not slide when resuming
      pointerStateRef.current.pointerId = null;
      pressedKeysRef.current.clear();
      engineRef.current?.setJoystickInput(0, 0, false, 0, 0, 0, 0);
      engineRef.current?.setKeyboardVector(0, 0);
    }
  }, [paused]);

  // Sync sound toggle
  useEffect(() => {
    engineRef.current?.setSoundEnabled(saveData.soundEnabled);
  }, [saveData.soundEnabled]);

  // Apply selected field perk from parent modal
  useEffect(() => {
    if (!pendingPerkToApply) return;
    engineRef.current?.applyPerk(pendingPerkToApply);
    onPerkAppliedRef.current();
  }, [pendingPerkToApply]);

  // WASD / Arrow keyboard controls for desktop testing
  useEffect(() => {
    const moveCodes = new Set([
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ]);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!moveCodes.has(e.code)) return;
      soundEngine.unlock();
      if (e.code.startsWith('Arrow')) {
        e.preventDefault();
      }
      pressedKeysRef.current.add(e.code);
      syncKeyboardVector();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!moveCodes.has(e.code)) return;
      pressedKeysRef.current.delete(e.code);
      syncKeyboardVector();
    };

    const handleBlur = () => {
      pressedKeysRef.current.clear();
      syncKeyboardVector();
      pointerStateRef.current.pointerId = null;
      engineRef.current?.setJoystickInput(0, 0, false, 0, 0, 0, 0);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused) return;
    soundEngine.unlock();

    const engine = engineRef.current;
    const canvas = canvasRef.current;
    if (!engine || !canvas) return;

    // Single active thumb joystick
    if (pointerStateRef.current.pointerId !== null) return;

    const pt = engine.screenToLogical(e.clientX, e.clientY);
    pointerStateRef.current = {
      pointerId: e.pointerId,
      originX: pt.x,
      originY: pt.y,
    };

    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture error in synthetic events
    }

    engine.setJoystickInput(0, 0, true, pt.x, pt.y, pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pState = pointerStateRef.current;
    if (pState.pointerId !== e.pointerId) return;
    const engine = engineRef.current;
    if (!engine) return;

    const pt = engine.screenToLogical(e.clientX, e.clientY);
    let rawDx = pt.x - pState.originX;
    let rawDy = pt.y - pState.originY;
    const dist = Math.hypot(rawDx, rawDy);

    // Floating joystick gently follows thumb if dragged well beyond outer ring
    if (dist > JOYSTICK_MAX_RADIUS * 1.45) {
      const pull = dist - JOYSTICK_MAX_RADIUS * 1.45;
      pState.originX += (rawDx / dist) * pull;
      pState.originY += (rawDy / dist) * pull;
      rawDx = pt.x - pState.originX;
      rawDy = pt.y - pState.originY;
    }

    const clampedDist = Math.min(JOYSTICK_MAX_RADIUS, Math.hypot(rawDx, rawDy));
    const normDist = Math.hypot(rawDx, rawDy) || 1;
    const currX = pState.originX + (rawDx / normDist) * clampedDist;
    const currY = pState.originY + (rawDy / normDist) * clampedDist;

    if (clampedDist <= JOYSTICK_DEADZONE) {
      engine.setJoystickInput(0, 0, true, pState.originX, pState.originY, currX, currY);
      return;
    }

    const strength =
      (clampedDist - JOYSTICK_DEADZONE) / (JOYSTICK_MAX_RADIUS - JOYSTICK_DEADZONE);
    const dx = (rawDx / normDist) * strength;
    const dy = (rawDy / normDist) * strength;

    engine.setJoystickInput(dx, dy, true, pState.originX, pState.originY, currX, currY);
  };

  const releasePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pState = pointerStateRef.current;
    if (pState.pointerId !== e.pointerId) return;

    pState.pointerId = null;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if already released
    }
    engineRef.current?.setJoystickInput(0, 0, false, 0, 0, 0, 0);
  };

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[#121412] select-none"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={releasePointer}
        onPointerCancel={releasePointer}
        onLostPointerCapture={releasePointer}
        className="block h-full w-full touch-none select-none"
      />
      <CombatHUD
        snapshot={hudSnapshot}
        activePerks={activePerks}
        soundEnabled={saveData.soundEnabled}
        onToggleSound={onToggleSound}
        onRetreatToBase={onRetreatToBase}
      />
    </div>
  );
};
