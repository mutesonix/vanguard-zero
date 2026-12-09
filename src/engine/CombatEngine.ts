import {
  FIELD_PERKS,
  GEAR_META,
  TIER_STYLES,
  computeOperatorStats,
  createGearItem,
  getOperatorDef,
} from '../data/gameData';
import type {
  ActiveRunPerkState,
  CombatHudSnapshot,
  ComputedOperatorStats,
  FieldPerkDefinition,
  GearItem,
  GearKind,
  GearTier,
  PerkId,
  PlayerSaveData,
  RadioChatter,
  RiskBargainOffer,
  RouletteRewardOption,
  RunOverSummary,
  WaveClearSummary,
} from '../types/game';
import { soundEngine } from './sound';
import type {
  CombatRenderState,
  RenderDecalState,
  RenderDroneState,
  RenderDynamicLight,
  RenderEmpPulse,
  RenderEnemyState,
  RenderFloatingText,
  RenderHazardState,
  RenderLightningBolt,
  RenderMeleeSlash,
  RenderMeteorStrike,
  RenderMortarState,
  RenderObstacleState,
  RenderOrbitalBlade,
  RenderPickupState,
  RenderShellState,
  RenderSmokeTrail,
  RenderSparkState,
  RenderTracerStreak,
} from './three/types';

export const ARENA_W = 390;
export const ARENA_H = 690;

export interface CombatEngineOptions {
  externalRenderer?: boolean;
}

export interface CombatEngineCallbacks {
  onHudUpdate: (snapshot: CombatHudSnapshot) => void;
  onLevelUp: (choices: FieldPerkDefinition[], currentPerks: ActiveRunPerkState) => void;
  onWaveClear: (summary: WaveClearSummary) => void;
  onRunOver: (summary: RunOverSummary) => void;
  onRenderFrame?: (state: CombatRenderState, dt: number) => void;
}

type ObstacleKind = 'sandbag' | 'barrier' | 'crater' | 'hedgehog';

interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number; // center x
  y: number; // center y
  w: number;
  h: number;
  radius: number; // used for craters
  hp: number;
  maxHp: number;
  destroyed: boolean;
  hitFlash: number;
}

type EnemyKind =
  | 'swarmer'
  | 'spitter'
  | 'charger'
  | 'boss'
  | 'stalker'
  | 'flanker'
  | 'bomber'
  | 'shielder'
  | 'wraith';

interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  hp: number;
  maxHp: number;
  armor: number;
  speed: number;
  damage: number;
  xpValue: number;
  creditValue: number;
  legPhase: number;
  hitFlash: number;
  attackCooldown: number;
  blinkCooldown: number;
  state: 'advance' | 'windup' | 'lunge' | 'spit_windup' | 'charge_telegraph' | 'charging' | 'stunned' | 'boss_barrage' | 'boss_spawn';
  stateTimer: number;
  chargeDirX: number;
  chargeDirY: number;
  slowTimer: number;
  slowFactor: number; // 0.3..1.0 speed multiplier
  burnTimer: number;
  burnTickTimer: number;
  burnDps: number;
  bossVariant?: 0 | 1 | 2;
  bossPatternIdx: number;
  bossShotsLeft: number;
  bossChargesLeft: number;
}

interface Projectile {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  damage: number;
  armorPen: number;
  critChance: number;
  critMult: number;
  radius: number;
  life: number;
  maxLife: number;
  weaponKind: 'pistol' | 'rifle' | 'shotgun' | 'railgun' | 'smg' | 'sniper' | 'melee' | 'drone';
  pierceLeft: number;
  bouncesLeft: number;
  hitIds: Set<number>;
  incendiaryStacks: number;
  ignoreSandbagId: number | null;
  tracer: TracerStreak | null;
  smokeTrail: SmokeTrail | null;
}

interface TracerStreak extends RenderTracerStreak {
  active: boolean;
}

interface SmokeTrail extends RenderSmokeTrail {
  active: boolean;
}

interface DynamicLight {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  maxIntensity: number;
  distance: number;
  life: number;
  maxLife: number;
}

interface MortarLob {
  id: number;
  kind: 'acid' | 'cryo';
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  elapsed: number;
  duration: number;
  blastRadius: number;
  damage: number;
  slowFactor: number;
}

interface AcidPool {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  damagePerTick: number;
}

interface CryoZone {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface Pickup {
  id: number;
  kind: 'xp' | 'crate';
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  age: number;
  magnetized: boolean;
}

interface GroundDecal {
  id: number;
  kind: 'ichor' | 'scorch' | 'rubble' | 'crater_mark';
  x: number;
  y: number;
  radius: number;
  angle: number;
  alpha: number;
  maxLife: number;
  life: number;
  seed: number;
}

interface ShellCasing {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  angle: number;
  vAngle: number;
  life: number;
  maxLife: number;
  settled: boolean;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  bounce: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  drag: number;
  kind: 'spark' | 'ichor' | 'smoke' | 'debris' | 'cryo';
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

interface EmpPulse {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

interface MeleeSlashEffect {
  x: number;
  y: number;
  angle: number;
  arcRad: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  heavy: boolean;
}

interface LightningBoltEffect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  life: number;
  maxLife: number;
}

interface MeteorStrikeEffect {
  x: number;
  y: number;
  elapsed: number;
  fallDuration: number;
  detonateDuration: number;
  radius: number;
  damage: number;
  detonated: boolean;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  isCrit?: boolean;
}

interface SpawnCue {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface SpawnOrder {
  kind: EnemyKind;
  delay: number;
  lane?: 'top' | 'left' | 'right';
}

interface JoystickState {
  active: boolean;
  dx: number;
  dy: number;
  originX: number;
  originY: number;
  currX: number;
  currY: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(curr: number, target: number, t: number): number {
  const diff = normalizeAngle(target - curr);
  return curr + diff * clamp(t, 0, 1);
}

// Segment vs Axis-Aligned Bounding Box intersection (returns t in 0..1 or null)
function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): number | null {
  const minX = rx - rw * 0.5;
  const maxX = rx + rw * 0.5;
  const minY = ry - rh * 0.5;
  const maxY = ry + rh * 0.5;

  const dx = x2 - x1;
  const dy = y2 - y1;
  let tmin = 0;
  let tmax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (x1 < minX || x1 > maxX) return null;
  } else {
    let t1 = (minX - x1) / dx;
    let t2 = (maxX - x1) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-6) {
    if (y1 < minY || y1 > maxY) return null;
  } else {
    let t1 = (minY - y1) / dy;
    let t2 = (maxY - y1) / dy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin;
}

// Segment vs Circle swept intersection (returns earliest t in 0..1 or null)
function segmentIntersectsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  r: number
): number | null {
  const fx = x1 - cx;
  const fy = y1 - cy;
  const r2 = r * r;
  const c = fx * fx + fy * fy - r2;
  if (c <= 0) {
    return 0;
  }

  const dx = x2 - x1;
  const dy = y2 - y1;
  const a = dx * dx + dy * dy;
  if (a < 1e-8) {
    return null;
  }

  const b = 2 * (fx * dx + fy * dy);
  const disc = b * b - 4 * a * c;
  if (disc < 0) {
    return null;
  }

  const sqrtDisc = Math.sqrt(disc);
  const t1 = (-b - sqrtDisc) / (2 * a);
  if (t1 >= 0 && t1 <= 1) {
    return t1;
  }

  const t2 = (-b + sqrtDisc) / (2 * a);
  if (t1 < 0 && t2 >= 0) {
    return 0;
  }

  return null;
}

// Resolve circle against AABB, returning pushed coordinates and whether collision occurred
function resolveCircleRect(
  cx: number,
  cy: number,
  cr: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): { x: number; y: number; hit: boolean } {
  const halfW = rw * 0.5;
  const halfH = rh * 0.5;
  const closestX = clamp(cx, rx - halfW, rx + halfW);
  const closestY = clamp(cy, ry - halfH, ry + halfH);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const d2 = dx * dx + dy * dy;

  if (d2 >= cr * cr) {
    return { x: cx, y: cy, hit: false };
  }

  if (d2 > 1e-5) {
    const d = Math.sqrt(d2);
    const push = cr - d;
    return {
      x: cx + (dx / d) * push,
      y: cy + (dy / d) * push,
      hit: true,
    };
  }

  // Center inside rect — push out nearest axis
  const overlapX = halfW + cr - Math.abs(cx - rx);
  const overlapY = halfH + cr - Math.abs(cy - ry);
  if (overlapX < overlapY) {
    return {
      x: cx + (cx < rx ? -overlapX : overlapX),
      y: cy,
      hit: true,
    };
  }
  return {
    x: cx,
    y: cy + (cy < ry ? -overlapY : overlapY),
    hit: true,
  };
}

export class CombatEngine {
  private canvas: HTMLCanvasElement | HTMLElement;
  private ctx: CanvasRenderingContext2D | null = null;
  private callbacks: CombatEngineCallbacks;
  private externalRenderer = false;

  private terrainCanvas: HTMLCanvasElement | null = null;
  private terrainCtx: CanvasRenderingContext2D | null = null;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private lastRenderTimestamp = 0;
  private readonly isMobile: boolean;
  private destroyed = false;

  // Viewport transform (CSS pixels -> logical 390x690)
  private dpr = 1;
  private cssWidth = ARENA_W;
  private cssHeight = ARENA_H;
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;

  // Simulation state
  private saveData!: PlayerSaveData;
  private perks: ActiveRunPerkState = { stacks: {} };
  private stats!: ComputedOperatorStats;

  private externalPaused = false;
  private awaitingPerkChoice = false;
  private awaitingNextWave = false;
  private runOver = false;
  private runTime = 0;
  private hitStopTimer = 0;
  private waveVacuumTimer = 0;
  private pickupCombo = 0;

  // Input
  private joystick: JoystickState = {
    active: false,
    dx: 0,
    dy: 0,
    originX: 0,
    originY: 0,
    currX: 0,
    currY: 0,
  };
  private keyVec = { dx: 0, dy: 0 };

  // Operator state
  private player = {
    x: ARENA_W * 0.5,
    y: ARENA_H - 140,
    vx: 0,
    vy: 0,
    radius: 13,
    angle: -Math.PI * 0.5,
    hp: 120,
    ammo: 24,
    reloading: false,
    reloadTimer: 0,
    fireCooldown: 0,
    burstRemaining: 0,
    burstTimer: 0,
    recoilOffset: 0,
    muzzleFlashTimer: 0,
    hitFlashTimer: 0,
    invulnTimer: 0,
    stepDustTimer: 0,
    stridePhase: 0,
    isMoving: false,
    lockedTargetId: null as number | null,
    emergencyMedkitUsed: false,
    medkitPulseTimer: 0,
    cryoTimer: 2.2,
    empTimer: 1.1,
  };

  // Support drones
  private reconDrone = {
    x: ARENA_W * 0.5 + 34,
    y: ARENA_H - 160,
    angle: -Math.PI * 0.5,
    fireCooldown: 0.4,
    burstLeft: 0,
    burstTimer: 0,
    rotorPhase: 0,
    muzzleFlashTimer: 0,
  };
  private orbitalAngle = 0;
  private orbitalFireTimers: number[] = [0.3, 0.6, 0.9];
  private orbitalAngles: number[] = [-Math.PI * 0.5, -Math.PI * 0.5, -Math.PI * 0.5];
  private orbitalMuzzleFlashes: number[] = [0, 0, 0];

  // Wave & Run metrics
  private wave = 1;
  private runLevel = 1;
  private runXp = 0;
  private runXpToNext = 48;
  private totalKills = 0;
  private killsInWave = 0;
  private creditsEarnedRun = 0;
  private creditsInWave = 0;
  private partsEarnedRun = 0;
  private partsInWave = 0;
  private gemsEarnedRun = 0;
  private operatorXpEarnedRun = 0;
  private cratesCollectedRun = 0;
  private cratesInWave = 0;
  private tookDamageThisWave = false;
  private runMaxHpPenalty = 0;
  private waveEnemiesTotal = 0;
  private spawnQueue: SpawnOrder[] = [];
  private spawnTimer = 0;

  // Entities
  private nextEntityId = 1;
  private obstacles: Obstacle[] = [];
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private tracerStreaks: TracerStreak[] = [];
  private smokeTrails: SmokeTrail[] = [];
  private dynamicLights: DynamicLight[] = [];
  private empPulses: EmpPulse[] = [];
  private meleeSlashes: MeleeSlashEffect[] = [];
  private lightningBolts: LightningBoltEffect[] = [];
  private meteors: MeteorStrikeEffect[] = [];
  private orbitalBlades: RenderOrbitalBlade[] = [];
  private orbitalBladeAngle = 0;
  private bladeHitCooldowns = new Map<number, number>();
  private meteorTimer = 1.6;
  private mortars: MortarLob[] = [];
  private acidPools: AcidPool[] = [];
  private cryoZones: CryoZone[] = [];
  private pickups: Pickup[] = [];
  private decals: GroundDecal[] = [];
  private shells: ShellCasing[] = [];
  private particles: Particle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private floatingTexts: FloatingText[] = [];
  private spawnCues: SpawnCue[] = [];

  // Camera juice
  private shakeIntensity = 0;
  private currentShakeX = 0;
  private currentShakeY = 0;
  private damageVignette = 0;

  // Radio chatter
  private activeChatter: RadioChatter | null = null;
  private chatterExpiry = 0;
  private announcedSpitter = false;
  private announcedCharger = false;
  private announcedBomber = false;
  private announcedShielder = false;
  private announcedWraith = false;
  private lastLowHpChatterAt = -99;
  private lastReloadChatterAt = -99;
  private ultimateCooldownTimer = 0;
  private ultimateActiveTimer = 0;

  // HUD throttle
  private hudEmitTimer = 0;

  constructor(
    canvas: HTMLCanvasElement | HTMLElement,
    callbacks: CombatEngineCallbacks,
    options?: CombatEngineOptions
  ) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.externalRenderer = Boolean(options?.externalRenderer || callbacks.onRenderFrame);
    this.isMobile =
      (typeof navigator !== 'undefined' &&
        /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) ||
      (typeof window !== 'undefined' && window.innerWidth <= 520);

    if (!this.externalRenderer) {
      if (!(canvas instanceof HTMLCanvasElement)) {
        throw new Error('CombatEngine requires an HTMLCanvasElement when externalRenderer is false');
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not acquire 2D rendering context for CombatEngine');
      }
      this.ctx = ctx;

      this.terrainCanvas = document.createElement('canvas');
      this.terrainCanvas.width = ARENA_W * 2;
      this.terrainCanvas.height = ARENA_H * 2;
      const tctx = this.terrainCanvas.getContext('2d');
      if (!tctx) {
        throw new Error('Could not acquire offscreen terrain 2D context');
      }
      this.terrainCtx = tctx;
    }

    this.resize();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || ARENA_W);
    const cssH = Math.max(1, rect.height || ARENA_H);
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    this.cssWidth = cssW;
    this.cssHeight = cssH;
    this.dpr = dpr;

    if (!this.externalRenderer && this.canvas instanceof HTMLCanvasElement) {
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
        this.canvas.width = targetW;
        this.canvas.height = targetH;
      }
    }

    const scale = Math.min(cssW / ARENA_W, cssH / ARENA_H);
    this.viewScale = scale;
    this.viewOffsetX = (cssW - ARENA_W * scale) * 0.5;
    this.viewOffsetY = (cssH - ARENA_H * scale) * 0.5;
  }

  public screenToLogical(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return {
      x: (localX - this.viewOffsetX) / this.viewScale,
      y: (localY - this.viewOffsetY) / this.viewScale,
    };
  }

  public setSoundEnabled(enabled: boolean): void {
    soundEngine.setEnabled(enabled);
  }

  public updateSaveData(nextSave: PlayerSaveData): void {
    this.saveData = nextSave;
    soundEngine.setEnabled(nextSave.soundEnabled);
  }

  public setPaused(paused: boolean): void {
    this.externalPaused = paused;
  }

  public setJoystickInput(
    dx: number,
    dy: number,
    active: boolean,
    originX: number,
    originY: number,
    currX: number,
    currY: number
  ): void {
    this.joystick.active = active;
    this.joystick.dx = dx;
    this.joystick.dy = dy;
    this.joystick.originX = originX;
    this.joystick.originY = originY;
    this.joystick.currX = currX;
    this.joystick.currY = currY;
  }

  public setJoystickRaw(
    dx: number,
    dy: number,
    active: boolean,
    originX: number,
    originY: number,
    currX: number,
    currY: number
  ): void {
    this.setJoystickInput(dx, dy, active, originX, originY, currX, currY);
  }

  public setKeyboardVector(dx: number, dy: number): void {
    this.keyVec.dx = dx;
    this.keyVec.dy = dy;
  }

  private getEffectiveMaxHp(): number {
    return Math.max(20, Math.round(this.stats.maxHp * (1 - this.runMaxHpPenalty)));
  }

  public startRun(saveData: PlayerSaveData): void {
    this.saveData = saveData;
    soundEngine.setEnabled(saveData.soundEnabled);

    this.perks = { stacks: {} };
    this.runMaxHpPenalty = 0;

    // VALKYRIE-X (or any operator with startsWithFreePerk) grants 1 random strong starter perk
    const opDef = getOperatorDef(this.saveData.selectedOperator ?? 'vanguard');
    if (opDef.startsWithFreePerk) {
      const starterPerks: PerkId[] = [
        'adrenaline_stim',
        'ap_rounds',
        'laser_targeter',
        'front_arrow',
        'flak_vest',
      ];
      const chosenStarter = starterPerks[Math.floor(Math.random() * starterPerks.length)];
      this.perks.stacks[chosenStarter] = 1;
    }

    this.stats = computeOperatorStats(this.saveData, this.perks);

    this.wave = 1;
    this.runLevel = 1;
    this.runXp = 0;
    this.runXpToNext = 48;
    this.totalKills = 0;
    this.creditsEarnedRun = 0;
    this.partsEarnedRun = 0;
    this.gemsEarnedRun = 0;
    this.operatorXpEarnedRun = 0;
    this.cratesCollectedRun = 0;
    this.tookDamageThisWave = false;

    this.externalPaused = false;
    this.awaitingPerkChoice = false;
    this.awaitingNextWave = false;
    this.runOver = false;
    this.runTime = 0;
    this.hitStopTimer = 0;
    this.waveVacuumTimer = 0;
    this.pickupCombo = 0;
    this.announcedSpitter = false;
    this.announcedCharger = false;
    this.announcedBomber = false;
    this.announcedShielder = false;
    this.announcedWraith = false;
    this.lastLowHpChatterAt = -99;
    this.lastReloadChatterAt = -99;

    this.player.hp = this.getEffectiveMaxHp();
    this.player.ammo = this.stats.isMelee ? 999 : this.stats.magSize;
    this.player.reloading = false;
    this.player.reloadTimer = 0;
    this.player.fireCooldown = 0.25;
    this.player.burstRemaining = 0;
    this.player.invulnTimer = 0.6;
    this.player.cryoTimer = 2.5;
    this.player.empTimer = 1.0;
    this.ultimateCooldownTimer = Math.round(opDef.ultimateCooldown * 0.45);
    this.ultimateActiveTimer = 0;

    this.setupWave(1);
    this.emitHudSnapshot();

    if (this.rafId === null) {
      this.lastTimestamp = performance.now();
      this.lastRenderTimestamp = 0;
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  public startNextWave(updatedSaveData: PlayerSaveData): void {
    if (this.runOver) return;
    const prevMaxHp = this.getEffectiveMaxHp();
    this.saveData = updatedSaveData;
    soundEngine.setEnabled(updatedSaveData.soundEnabled);
    this.stats = computeOperatorStats(this.saveData, this.perks);

    // If player upgraded armor or HP passives between waves, grant the new HP bonus immediately
    const nextMaxHp = this.getEffectiveMaxHp();
    const hpDelta = Math.max(0, nextMaxHp - prevMaxHp);
    this.player.hp = clamp(this.player.hp + hpDelta, 1, nextMaxHp);
    this.player.ammo = this.stats.isMelee ? 999 : this.stats.magSize;
    this.player.reloading = false;
    this.player.reloadTimer = 0;
    this.player.burstRemaining = 0;
    this.player.fireCooldown = 0.25;
    this.player.invulnTimer = 0.75;

    this.wave += 1;
    this.awaitingNextWave = false;
    this.waveVacuumTimer = 0;
    this.pickupCombo = 0;

    this.setupWave(this.wave);
    this.emitHudSnapshot();
  }

  public applyPerk(perkId: PerkId): void {
    const prevMaxHp = this.getEffectiveMaxHp();
    const prevMag = this.stats.magSize;

    const current = this.perks.stacks[perkId] ?? 0;
    const def = FIELD_PERKS.find((p) => p.id === perkId);
    const maxStacks = def?.maxStacks ?? 3;
    this.perks = {
      stacks: {
        ...this.perks.stacks,
        [perkId]: Math.min(maxStacks, current + 1),
      },
    };

    this.stats = computeOperatorStats(this.saveData, this.perks);

    // Immediate perk effects
    const nextMaxHp = this.getEffectiveMaxHp();
    const gainedMaxHp = Math.max(0, nextMaxHp - prevMaxHp);
    if (gainedMaxHp > 0) {
      this.player.hp = Math.min(nextMaxHp, this.player.hp + gainedMaxHp);
    }

    if (perkId === 'adrenaline_stim') {
      const heal = Math.round(nextMaxHp * 0.25);
      this.healPlayer(heal);
    } else if (perkId === 'flak_vest') {
      const heal = Math.round(nextMaxHp * 0.3);
      this.healPlayer(heal);
    } else if (perkId === 'extended_mag') {
      const addedAmmo = Math.max(0, this.stats.magSize - prevMag);
      this.player.ammo = Math.min(this.stats.magSize, this.player.ammo + addedAmmo);
    } else if (perkId === 'cryo_grenade') {
      this.player.cryoTimer = Math.min(this.player.cryoTimer, 1.0);
    } else if (perkId === 'emp_shockwave') {
      this.player.empTimer = Math.min(this.player.empTimer, 0.35);
    }

    soundEngine.playCratePickup();
    this.awaitingPerkChoice = false;
    this.emitHudSnapshot();
  }

  public applyBonusHeal(ratio: number): void {
    if (this.runOver) return;
    const normalizedRatio = ratio > 1 ? ratio / 100 : ratio;
    const healAmount = Math.max(1, Math.round(this.getEffectiveMaxHp() * normalizedRatio));
    this.healPlayer(healAmount);
    this.player.medkitPulseTimer = 0.8;
    soundEngine.playCratePickup();
    this.emitHudSnapshot();
  }

  public applyRiskBargain(hpCostRatio: number, perkId: PerkId): void {
    if (this.runOver) return;
    const normalizedCost = hpCostRatio > 1 ? hpCostRatio / 100 : hpCostRatio;
    this.runMaxHpPenalty = Math.min(0.45, this.runMaxHpPenalty + normalizedCost);
    this.player.hp = clamp(this.player.hp, 1, this.getEffectiveMaxHp());
    this.applyPerk(perkId);
    this.player.hp = clamp(this.player.hp, 1, this.getEffectiveMaxHp());
    this.emitHudSnapshot();
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private getBossVariant(waveNum: number): 0 | 1 | 2 {
    const sector = this.saveData?.selectedSector ?? 0;
    const raw = Math.floor(waveNum / 5) - 1 + sector;
    return (((raw % 3) + 3) % 3) as 0 | 1 | 2;
  }

  private getBossName(variant: 0 | 1 | 2): string {
    if (variant === 1) return 'APEX JUGGERNAUT';
    if (variant === 2) return 'PHASE OVERLORD';
    return 'HIVE MATRIARCH';
  }

  private setupWave(waveNum: number): void {
    this.killsInWave = 0;
    this.creditsInWave = 0;
    this.partsInWave = 0;
    this.cratesInWave = 0;
    this.tookDamageThisWave = false;
    this.player.emergencyMedkitUsed = false;

    // Reset arena dynamic entities cleanly
    this.enemies = [];
    this.projectiles = [];
    this.tracerStreaks = [];
    this.smokeTrails = [];
    this.dynamicLights = [];
    this.empPulses = [];
    this.meleeSlashes = [];
    this.lightningBolts = [];
    this.meteors = [];
    this.orbitalBlades = [];
    this.bladeHitCooldowns.clear();
    this.meteorTimer = 1.6;
    this.mortars = [];
    this.acidPools = [];
    this.cryoZones = [];
    this.pickups = [];
    this.decals = [];
    this.shells = [];
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.spawnCues = [];

    // Position operator in lower tactical defensive sector
    this.player.x = ARENA_W * 0.5;
    this.player.y = ARENA_H - 135;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.angle = -Math.PI * 0.5;
    this.player.lockedTargetId = null;

    this.reconDrone.x = this.player.x + 30;
    this.reconDrone.y = this.player.y - 24;
    this.reconDrone.muzzleFlashTimer = 0;
    this.orbitalMuzzleFlashes = [0, 0, 0];

    this.generateTerrainTexture(waveNum);
    this.generateWaveObstacles(waveNum, this.saveData?.selectedSector ?? 0);
    this.buildWaveSpawnQueue(waveNum);

    const isBossWave = waveNum % 5 === 0;
    if (isBossWave) {
      const bossVariant = this.getBossVariant(waveNum);
      const bossName = this.getBossName(bossVariant);
      const alertLine =
        bossVariant === 1
          ? `PRIORITY ALERT: ${bossName} inbound — evade chained charges!`
          : bossVariant === 2
            ? `PRIORITY ALERT: ${bossName} warping in — track phase blinks!`
            : `PRIORITY ALERT: ${bossName} detected in sector!`;
      this.triggerChatter('OVERLORD', alertLine, 'critical', 5.0);
    } else if (waveNum === 1) {
      this.triggerChatter(
        'VANGUARD-1',
        "Contact front! 12 o'clock — engage at will!",
        'info',
        3.6
      );
    } else {
      this.triggerChatter(
        'OVERLORD',
        `Wave ${String(waveNum).padStart(2, '0')} inbound. Hold perimeter.`,
        'info',
        3.0
      );
    }
  }

  private generateTerrainTexture(waveNum: number): void {
    const tctx = this.terrainCtx;
    if (!tctx) return;
    const w = ARENA_W;
    const h = ARENA_H;
    tctx.save();
    tctx.setTransform(2, 0, 0, 2, 0, 0);

    // Base ashen desert / weathered concrete tone
    const bgGrad = tctx.createRadialGradient(w * 0.5, h * 0.45, 35, w * 0.5, h * 0.5, h * 0.72);
    bgGrad.addColorStop(0, '#2c2d28');
    bgGrad.addColorStop(0.55, '#242622');
    bgGrad.addColorStop(1, '#1a1c19');
    tctx.fillStyle = bgGrad;
    tctx.fillRect(0, 0, w, h);

    // Deterministic pseudo-random seeded by wave
    let seed = waveNum * 928371 + 1337;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Weathered concrete slabs / tarmac pads
    const slabW = 78;
    const slabH = 86;
    for (let gy = 0; gy < h; gy += slabH) {
      for (let gx = 0; gx < w; gx += slabW) {
        const shade = (rand() - 0.5) * 10;
        const r = Math.round(40 + shade);
        const g = Math.round(42 + shade);
        const b = Math.round(37 + shade * 0.8);
        tctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.35)`;
        tctx.fillRect(gx + 1, gy + 1, slabW - 2, slabH - 2);

        // Expansion joint seam
        tctx.strokeStyle = 'rgba(12, 14, 13, 0.38)';
        tctx.lineWidth = 1;
        tctx.strokeRect(gx + 0.5, gy + 0.5, slabW, slabH);

        // Occasional hairline concrete crack
        if (rand() < 0.32) {
          const sx = gx + 12 + rand() * (slabW - 24);
          const sy = gy + 12 + rand() * (slabH - 24);
          tctx.beginPath();
          tctx.moveTo(sx, sy);
          let cx = sx;
          let cy = sy;
          for (let k = 0; k < 3; k++) {
            cx += (rand() - 0.5) * 24;
            cy += (rand() - 0.5) * 24;
            tctx.lineTo(cx, cy);
          }
          tctx.strokeStyle = 'rgba(14, 15, 13, 0.45)';
          tctx.lineWidth = 0.8;
          tctx.stroke();
        }
      }
    }

    // Subtle dusty soil / ash wind drifts
    for (let i = 0; i < 24; i++) {
      const dx = rand() * w;
      const dy = rand() * h;
      const rx = 26 + rand() * 55;
      const ry = 12 + rand() * 28;
      tctx.save();
      tctx.translate(dx, dy);
      tctx.rotate((rand() - 0.5) * 0.7);
      tctx.fillStyle = rand() > 0.5 ? 'rgba(84, 77, 60, 0.08)' : 'rgba(18, 19, 17, 0.14)';
      tctx.beginPath();
      tctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      tctx.fill();
      tctx.restore();
    }

    // Subtle armored vehicle tire tracks along convoy lane
    const laneX = 85 + rand() * 190;
    tctx.save();
    tctx.strokeStyle = 'rgba(16, 17, 15, 0.22)';
    tctx.lineWidth = 10;
    tctx.setLineDash([4, 5]);
    tctx.beginPath();
    tctx.moveTo(laneX - 18, 0);
    tctx.lineTo(laneX - 18 + (rand() - 0.5) * 26, h);
    tctx.moveTo(laneX + 18, 0);
    tctx.lineTo(laneX + 18 + (rand() - 0.5) * 26, h);
    tctx.stroke();
    tctx.restore();

    // Fine dusty surface grit grain
    for (let i = 0; i < 650; i++) {
      const gx = rand() * w;
      const gy = rand() * h;
      const bright = rand() > 0.5;
      tctx.fillStyle = bright ? 'rgba(175, 168, 148, 0.055)' : 'rgba(10, 11, 10, 0.12)';
      tctx.fillRect(gx, gy, 1.2, 1.2);
    }

    // Tactical grid ticks & faded sector stencil
    tctx.strokeStyle = 'rgba(145, 160, 138, 0.08)';
    tctx.lineWidth = 0.8;
    const gridStep = 65;
    for (let gx = gridStep; gx < w; gx += gridStep) {
      for (let gy = gridStep; gy < h; gy += gridStep) {
        tctx.beginPath();
        tctx.moveTo(gx - 4, gy);
        tctx.lineTo(gx + 4, gy);
        tctx.moveTo(gx, gy - 4);
        tctx.lineTo(gx, gy + 4);
        tctx.stroke();
      }
    }

    // Faded LZ / Sector markings
    tctx.save();
    tctx.fillStyle = 'rgba(182, 166, 128, 0.09)';
    tctx.font = '700 11px "JetBrains Mono", monospace';
    tctx.fillText(`SEC-04 // GRID ${String(waveNum).padStart(2, '0')}N`, 18, h - 18);
    tctx.strokeStyle = 'rgba(190, 164, 108, 0.08)';
    tctx.lineWidth = 1.5;
    tctx.strokeRect(w * 0.5 - 38, h - 172, 76, 76);
    tctx.font = '700 16px "JetBrains Mono", monospace';
    tctx.textAlign = 'center';
    tctx.fillText('LZ-01', w * 0.5, h - 129);
    tctx.restore();

    // Perimeter dashed containment line
    tctx.save();
    tctx.strokeStyle = 'rgba(186, 148, 68, 0.18)';
    tctx.lineWidth = 1;
    tctx.setLineDash([8, 6]);
    tctx.strokeRect(8.5, 48.5, w - 17, h - 58);
    tctx.restore();

    tctx.restore();
  }

  private generateWaveObstacles(waveNum: number, selectedSector = 0): void {
    this.obstacles = [];
    const isBoss = waveNum % 5 === 0;

    // Deterministic seeded PRNG per wave + sector for fresh replayable procedural offsets
    let seed = (waveNum * 7919 + selectedSector * 104729 + 31337) >>> 0;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const jitter = (amt: number): number => (rand() - 0.5) * 2 * amt;

    const playerSafeX = ARENA_W * 0.5;
    const playerSafeY = ARENA_H - 135;
    const playerSafeYLimit = ARENA_H * 0.72; // 496.8

    const tryPlace = (
      kind: ObstacleKind,
      rawX: number,
      rawY: number,
      w: number,
      h: number,
      jitterX = 8,
      jitterY = 8
    ): void => {
      for (let attempt = 0; attempt < 6; attempt++) {
        const jScale = attempt === 0 ? 1 : 0.6;
        const x = clamp(
          rawX + jitter(jitterX * jScale),
          26 + w * 0.5,
          ARENA_W - 26 - w * 0.5
        );
        const y = clamp(
          rawY + jitter(jitterY * jScale),
          94 + h * 0.5,
          ARENA_H - 185 - h * 0.5
        );
        const radius =
          kind === 'crater'
            ? Math.max(26, Math.min(36, w * 0.5))
            : Math.max(w, h) * 0.52;

        // Safety invariant 1: Keep top enemy spawn edge (y < 90) clear
        if (y - h * 0.5 < 92) continue;

        // Safety invariant 2: Keep player spawn zone (y > ARENA_H * 0.72 center) clear
        if (y + h * 0.5 > playerSafeYLimit && Math.abs(x - playerSafeX) < 110) continue;
        if (distSq(x, y, playerSafeX, playerSafeY) < (radius + 68) ** 2) continue;

        // Boss entry lane clearance on boss waves
        if (isBoss && y < 175 && Math.abs(x - ARENA_W * 0.5) < 82) continue;

        // Safety invariant 3: Guarantee >= 56px walkable clearance between solid cover
        let blocked = false;
        for (const other of this.obstacles) {
          if (kind !== 'crater' && other.kind !== 'crater') {
            const gapX = Math.max(0, Math.abs(x - other.x) - (w + other.w) * 0.5);
            const gapY = Math.max(0, Math.abs(y - other.y) - (h + other.h) * 0.5);
            if (Math.hypot(gapX, gapY) < 56) {
              blocked = true;
              break;
            }
          } else {
            const minD = radius + other.radius + 14;
            if (distSq(x, y, other.x, other.y) < minD * minD) {
              blocked = true;
              break;
            }
          }
        }
        if (blocked) continue;

        const maxHp =
          kind === 'sandbag'
            ? 145 + waveNum * 14
            : kind === 'hedgehog'
              ? 220 + waveNum * 22
              : kind === 'barrier'
                ? 320 + waveNum * 28
                : 99999;

        this.obstacles.push({
          id: this.nextEntityId++,
          kind,
          x,
          y,
          w,
          h,
          radius,
          hp: maxHp,
          maxHp,
          destroyed: false,
          hitFlash: 0,
        });
        return;
      }
    };

    // Pattern selection: Boss waves always use BOSS COLISEUM (7); normal waves cycle 0..6
    const patternIdx = isBoss ? 7 : ((waveNum - 1 + selectedSector * 3) % 7 + 7) % 7;

    if (patternIdx === 0) {
      // 1. BUNKER CROSSFIRE: Twin staggered sandbag bunkers mid-field + side concrete barriers
      tryPlace('sandbag', 124, 315, 62, 20, 10, 10);
      tryPlace('sandbag', 266, 355, 62, 20, 10, 10);
      tryPlace('barrier', 74, 195, 22, 58, 8, 10);
      tryPlace('barrier', 316, 205, 22, 58, 8, 10);
      tryPlace('hedgehog', 195, 220, 32, 32, 12, 10);
      tryPlace('crater', 195, 425, 58, 58, 12, 8);
    } else if (patternIdx === 1) {
      // 2. TWIN PILLARS: Symmetrical heavy barrier pillars flanking a central blast crater
      tryPlace('crater', 195, 310, 66, 66, 8, 10);
      tryPlace('barrier', 102, 265, 24, 62, 8, 8);
      tryPlace('barrier', 288, 265, 24, 62, 8, 8);
      tryPlace('sandbag', 102, 415, 58, 20, 10, 8);
      tryPlace('sandbag', 288, 415, 58, 20, 10, 8);
      tryPlace('hedgehog', 195, 168, 32, 32, 10, 8);
    } else if (patternIdx === 2) {
      // 3. CHOKE CORRIDOR: Central tactical lane flanked by staggered barriers & hedgehogs
      tryPlace('barrier', 112, 205, 64, 22, 8, 8);
      tryPlace('barrier', 278, 205, 64, 22, 8, 8);
      tryPlace('hedgehog', 116, 325, 34, 34, 8, 10);
      tryPlace('hedgehog', 274, 325, 34, 34, 8, 10);
      tryPlace('sandbag', 108, 440, 56, 20, 8, 8);
      tryPlace('sandbag', 282, 440, 56, 20, 8, 8);
    } else if (patternIdx === 3) {
      // 4. CRATER FIELD: 2-3 Snow-Ash blast craters + diagonal anti-tank hedgehogs & sandbags
      tryPlace('crater', 135, 225, 62, 62, 10, 10);
      tryPlace('crater', 260, 330, 64, 64, 10, 10);
      tryPlace('crater', 142, 425, 54, 54, 10, 8);
      tryPlace('hedgehog', 272, 195, 34, 34, 10, 10);
      tryPlace('hedgehog', 110, 325, 34, 34, 10, 10);
      tryPlace('sandbag', 268, 438, 60, 20, 10, 8);
    } else if (patternIdx === 4) {
      // 5. FORTRESS DIAMOND: Central diamond sandbag/hedgehog cluster with wide outer kiting ring
      tryPlace('hedgehog', 195, 185, 34, 34, 8, 8);
      tryPlace('sandbag', 122, 295, 20, 56, 8, 8);
      tryPlace('sandbag', 268, 295, 20, 56, 8, 8);
      tryPlace('barrier', 195, 405, 64, 22, 8, 8);
      tryPlace('crater', 195, 295, 56, 56, 6, 6);
    } else if (patternIdx === 5) {
      // 6. ZIG-ZAG TRENCH: Alternating left/right cover walls forcing dynamic Archero weaving
      tryPlace('barrier', 114, 185, 68, 22, 10, 8);
      tryPlace('sandbag', 274, 275, 66, 20, 10, 8);
      tryPlace('hedgehog', 112, 365, 34, 34, 10, 8);
      tryPlace('sandbag', 268, 445, 62, 20, 10, 6);
      tryPlace('crater', 276, 180, 54, 54, 8, 8);
    } else if (patternIdx === 6) {
      // 7. AMBUSH POCKETS: 4 corner/flank cover alcoves + wide open central killbox
      tryPlace('barrier', 86, 185, 58, 22, 8, 8);
      tryPlace('barrier', 304, 185, 58, 22, 8, 8);
      tryPlace('sandbag', 86, 420, 58, 20, 8, 8);
      tryPlace('sandbag', 304, 420, 58, 20, 8, 8);
      tryPlace('hedgehog', 78, 305, 32, 32, 8, 10);
      tryPlace('hedgehog', 312, 305, 32, 32, 8, 10);
    } else {
      // 8. BOSS COLISEUM: Open central arena for dodging boss attacks + 4 outer tactical cover pillars/hedgehogs
      tryPlace('barrier', 80, 220, 22, 56, 6, 8);
      tryPlace('barrier', 310, 220, 22, 56, 6, 8);
      tryPlace('hedgehog', 84, 395, 34, 34, 6, 8);
      tryPlace('hedgehog', 306, 395, 34, 34, 6, 8);
      tryPlace('crater', 195, 310, 58, 58, 8, 8);
    }
  }

  private buildWaveSpawnQueue(waveNum: number): void {
    const queue: SpawnOrder[] = [];
    const isBoss = waveNum % 5 === 0;
    const baseInterval = Math.max(0.28, 0.88 - waveNum * 0.04);
    const lanes: ('top' | 'left' | 'right')[] = ['top', 'left', 'right'];
    const pickFlankLane = (): 'top' | 'left' | 'right' => {
      const roll = Math.random();
      if (roll < 0.56) return 'top';
      if (roll < 0.78) return 'left';
      return 'right';
    };

    if (isBoss) {
      const bossVariant = this.getBossVariant(waveNum);
      queue.push({ kind: 'boss', delay: 0.75, lane: 'top' });
      const escortCount = 7 + Math.min(10, Math.floor(waveNum * 0.6));
      let i = 0;
      while (i < escortCount) {
        const lane = pickFlankLane();
        if (i > 0 && i % 4 === 1 && i + 1 < escortCount) {
          queue.push({ kind: 'swarmer', delay: Math.max(0.65, baseInterval * 1.65), lane });
          queue.push({ kind: 'swarmer', delay: 0.14, lane });
          i += 2;
          continue;
        }
        let kind: EnemyKind = 'swarmer';
        if (bossVariant === 1) {
          // APEX JUGGERNAUT escorts: shielders, bombers, chargers
          if (i % 4 === 3) kind = 'shielder';
          else if (i % 3 === 2) kind = 'bomber';
          else if (waveNum >= 10 && i % 5 === 4) kind = 'charger';
          else if (i % 3 === 0 && i > 0) kind = 'flanker';
        } else if (bossVariant === 2) {
          // PHASE OVERLORD escorts: wraiths, stalkers, spitters
          if (i % 4 === 3) kind = 'wraith';
          else if (i % 3 === 2) kind = 'spitter';
          else if (i % 4 === 0 && i > 0) kind = 'stalker';
          else if (i % 5 === 1) kind = 'bomber';
        } else {
          // HIVE MATRIARCH escorts: swarmers, spitters, bombers, shielders
          if (waveNum >= 10 && i % 5 === 4) kind = 'charger';
          else if (i % 4 === 3) kind = 'bomber';
          else if (i % 3 === 2) kind = 'spitter';
          else if (i % 4 === 0 && i > 0) kind = 'shielder';
        }
        const delay = i === 0 ? 1.5 : Math.max(0.65, baseInterval * 1.85) + Math.random() * 0.3;
        queue.push({ kind, delay, lane });
        i += 1;
      }
    } else if (waveNum === 1) {
      // Wave 1: 14 enemies (Swarmers, Flankers, Spitter)
      const wave1Layout: EnemyKind[] = [
        'swarmer', 'swarmer',
        'flanker',
        'swarmer', 'swarmer',
        'swarmer', 'swarmer',
        'spitter',
        'swarmer', 'swarmer',
        'flanker',
        'swarmer', 'swarmer',
        'swarmer',
      ];
      let idx = 0;
      let packNum = 0;
      let flankerSide = 0;
      while (idx < wave1Layout.length) {
        const kind = wave1Layout[idx];
        const lane = packNum < 2 ? 'top' : lanes[packNum % 3];
        if (kind === 'swarmer') {
          const desiredPack = packNum >= 4 ? 3 : 2;
          let spawnedInPack = 0;
          while (idx < wave1Layout.length && wave1Layout[idx] === 'swarmer' && spawnedInPack < desiredPack) {
            const delay =
              idx === 0
                ? 0.55
                : spawnedInPack === 0
                  ? baseInterval + 0.25 + Math.random() * 0.25
                  : 0.16 + Math.random() * 0.08;
            queue.push({ kind: 'swarmer', delay, lane });
            idx += 1;
            spawnedInPack += 1;
          }
        } else if (kind === 'flanker') {
          queue.push({
            kind: 'flanker',
            delay: baseInterval + 0.25,
            lane: flankerSide++ % 2 === 0 ? 'left' : 'right',
          });
          idx += 1;
        } else {
          queue.push({
            kind,
            delay: baseInterval + 0.35,
            lane: 'top',
          });
          idx += 1;
        }
        packNum += 1;
      }
    } else if (waveNum === 2) {
      // Wave 2: introduces Bile Volatile (bomber) + Shadow Leaper (stalker)
      const wave2Layout: EnemyKind[] = [
        'swarmer', 'swarmer',
        'flanker',
        'bomber',
        'swarmer', 'swarmer',
        'spitter',
        'stalker',
        'swarmer', 'swarmer',
        'bomber',
        'flanker',
        'swarmer', 'swarmer',
        'spitter',
        'stalker',
        'bomber',
        'swarmer', 'swarmer',
      ];
      let idx = 0;
      let packIdx = 0;
      while (idx < wave2Layout.length) {
        const kind = wave2Layout[idx];
        const lane =
          kind === 'flanker'
            ? (packIdx % 2 === 0 ? 'left' : 'right')
            : kind === 'spitter'
              ? 'top'
              : pickFlankLane();
        if (kind === 'swarmer') {
          let spawnedInPack = 0;
          while (idx < wave2Layout.length && wave2Layout[idx] === 'swarmer' && spawnedInPack < 2) {
            const delay =
              idx === 0
                ? 0.5
                : spawnedInPack === 0
                  ? baseInterval + 0.18 + Math.random() * 0.22
                  : 0.14 + Math.random() * 0.08;
            queue.push({ kind: 'swarmer', delay, lane });
            idx += 1;
            spawnedInPack += 1;
          }
        } else {
          queue.push({
            kind,
            delay: baseInterval + 0.2 + Math.random() * 0.2,
            lane,
          });
          idx += 1;
        }
        packIdx += 1;
      }
    } else {
      // Wave 3+: Escalating horde mixing all 8 regular alien archetypes
      // Progressive unlocks: bomber (Wave 2+), shielder (Wave 3+), wraith (Wave 4+)
      const total = Math.min(56, 10 + waveNum * 4 + Math.floor(waveNum * waveNum * 0.28));
      let i = 0;
      let packIdx = 0;
      while (i < total) {
        let kind: EnemyKind = 'swarmer';
        if (waveNum >= 4 && (i % 9 === 5 || (waveNum >= 6 && i % 11 === 8))) {
          kind = 'wraith';
        } else if (i > 1 && (i % 8 === 3 || (waveNum >= 5 && i % 10 === 7))) {
          kind = 'shielder';
        } else if (i > 2 && (i % 7 === 6 || (waveNum >= 5 && i % 6 === 5))) {
          kind = 'charger';
        } else if (i % 6 === 2) {
          kind = 'bomber';
        } else if (i % 6 === 4) {
          kind = 'stalker';
        } else if (i % 5 === 3) {
          kind = 'spitter';
        } else if (i % 4 === 1 && i > 1) {
          kind = 'flanker';
        } else if (waveNum >= 6 && Math.random() < 0.26) {
          const r = Math.random();
          kind =
            r < 0.18
              ? 'wraith'
              : r < 0.36
                ? 'shielder'
                : r < 0.54
                  ? 'bomber'
                  : r < 0.72
                    ? 'charger'
                    : r < 0.86
                      ? 'stalker'
                      : 'spitter';
        }

        const lane =
          kind === 'flanker' || kind === 'wraith'
            ? (packIdx % 2 === 0 ? 'left' : 'right')
            : kind === 'shielder'
              ? 'top'
              : pickFlankLane();

        if (kind === 'swarmer' && i + 1 < total && (packIdx % 2 === 0 || Math.random() < 0.35)) {
          const packSize = Math.min(total - i, waveNum >= 4 && Math.random() < 0.45 ? 3 : 2);
          for (let p = 0; p < packSize; p++) {
            const delay =
              i === 0 && p === 0
                ? 0.5
                : p === 0
                  ? baseInterval + Math.random() * 0.28 + (packIdx > 0 && packIdx % 3 === 0 ? 0.6 : 0)
                  : 0.12 + Math.random() * 0.08;
            queue.push({ kind: 'swarmer', delay, lane });
          }
          i += packSize;
        } else {
          const squadPause = i > 0 && i % 7 === 0 ? 0.55 : 0;
          const delay = i === 0 ? 0.5 : baseInterval + Math.random() * 0.25 + squadPause;
          queue.push({ kind, delay, lane });
          i += 1;
        }
        packIdx += 1;
      }
    }

    this.spawnQueue = queue;
    this.waveEnemiesTotal = queue.length;
    this.spawnTimer = queue.length > 0 ? queue[0].delay : 0;
  }

  private spawnEnemy(
    kind: EnemyKind,
    overrideX?: number,
    overrideY?: number,
    lane?: 'top' | 'left' | 'right'
  ): void {
    const w = this.wave;
    const isHeroMode = this.saveData?.difficultyMode === 'hero';
    const hpScale =
      (1 + (w - 1) * 0.38 + Math.pow(Math.max(0, w - 1), 1.48) * 0.11) * (isHeroMode ? 1.65 : 1);
    const dmgScale = (1 + (w - 1) * 0.16) * (isHeroMode ? 1.35 : 1);

    let x = overrideX ?? 34 + Math.random() * (ARENA_W - 68);
    let y = overrideY ?? 58;

    if (overrideX === undefined || overrideY === undefined) {
      if (kind === 'boss') {
        x = ARENA_W * 0.5;
        y = 78;
      } else {
        const chosenLane =
          lane ??
          (Math.random() < 0.52 ? 'top' : Math.random() < 0.5 ? 'left' : 'right');
        if (chosenLane === 'top') {
          x = 28 + Math.random() * (ARENA_W - 56);
          y = 56;
        } else if (chosenLane === 'left') {
          x = 18;
          y = 82 + Math.random() * 235;
        } else {
          x = ARENA_W - 18;
          y = 82 + Math.random() * 235;
        }
      }
    }

    let radius = 11;
    let maxHp = Math.round(26 * hpScale);
    let armor = 0;
    let speed = 56 + Math.min(26, (w - 1) * 2.4);
    let damage = Math.round(11 * dmgScale);
    let xpValue = 13;
    let creditValue = 6;
    let bossVariant: 0 | 1 | 2 | undefined = undefined;
    let blinkCooldown = 0;

    if (kind === 'flanker') {
      radius = 12;
      maxHp = Math.round(28 * hpScale);
      speed = 68 + Math.min(26, (w - 1) * 2.2);
      damage = Math.round(12 * dmgScale);
      xpValue = 16;
      creditValue = 8;
    } else if (kind === 'stalker') {
      radius = 13;
      maxHp = Math.round(38 * hpScale);
      speed = 58 + Math.min(22, (w - 1) * 2.0);
      damage = Math.round(16 * dmgScale);
      xpValue = 22;
      creditValue = 11;
    } else if (kind === 'bomber') {
      radius = 12.5;
      maxHp = Math.round(24 * hpScale);
      speed = 74 + Math.min(24, (w - 1) * 1.8);
      damage = Math.round(24 * dmgScale);
      xpValue = 20;
      creditValue = 10;
      if (!this.announcedBomber) {
        this.announcedBomber = true;
        this.triggerChatter(
          'OVERLORD',
          'Bile Volatile inbound — detonate it at range for chain blasts!',
          'warning',
          4.2
        );
      }
    } else if (kind === 'shielder') {
      radius = 17;
      maxHp = Math.round(115 * hpScale);
      armor = 10 + Math.floor(w * 1.1);
      speed = 38 + Math.min(12, (w - 1) * 0.9);
      damage = Math.round(18 * dmgScale);
      xpValue = 26;
      creditValue = 13;
      if (!this.announcedShielder) {
        this.announcedShielder = true;
        this.triggerChatter(
          'VANGUARD-1',
          'Carapace Bulwark — frontal shield halves fire! Flank or use AP!',
          'warning',
          4.4
        );
      }
    } else if (kind === 'wraith') {
      radius = 13;
      maxHp = Math.round(44 * hpScale);
      speed = 64 + Math.min(20, (w - 1) * 1.8);
      damage = Math.round(17 * dmgScale);
      xpValue = 25;
      creditValue = 13;
      blinkCooldown = 2.2 + Math.random() * 1.0;
      if (!this.announcedWraith) {
        this.announcedWraith = true;
        this.triggerChatter(
          'OVERLORD',
          'Phase Ravager detected — watch flanks for psionic blinks!',
          'warning',
          4.2
        );
      }
    } else if (kind === 'spitter') {
      radius = 14.5;
      maxHp = Math.round(50 * hpScale);
      speed = 44 + Math.min(16, (w - 1) * 1.3);
      damage = Math.round(15 * dmgScale);
      xpValue = 20;
      creditValue = 9;
      if (!this.announcedSpitter) {
        this.announcedSpitter = true;
        this.triggerChatter(
          'OVERLORD',
          'Spitter acid artillery — displace from impact rings!',
          'warning',
          4.2
        );
      }
    } else if (kind === 'charger') {
      radius = 18;
      maxHp = Math.round(135 * hpScale);
      speed = 42 + Math.min(16, (w - 1) * 1.2);
      damage = Math.round(24 * dmgScale);
      xpValue = 28;
      creditValue = 14;
      if (!this.announcedCharger) {
        this.announcedCharger = true;
        this.triggerChatter(
          'VANGUARD-1',
          'Heavy Charger — flank sides or punch through with AP!',
          'warning',
          4.4
        );
      }
    } else if (kind === 'boss') {
      bossVariant = this.getBossVariant(w);
      radius = bossVariant === 1 ? 36 : 34;
      const bossHpMult = bossVariant === 1 ? 1.12 : bossVariant === 2 ? 0.96 : 1.0;
      maxHp = Math.round(680 * hpScale * bossHpMult);
      armor = bossVariant === 1 ? 8 : 0;
      speed = (bossVariant === 2 ? 44 : 38) + Math.min(12, (w - 1) * 0.8);
      damage = Math.round(28 * dmgScale);
      xpValue = 100;
      creditValue = 75;
      blinkCooldown = bossVariant === 2 ? 4.8 : 0;
    }

    const angle = Math.atan2(this.player.y - y, this.player.x - x);

    this.enemies.push({
      id: this.nextEntityId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius,
      angle,
      hp: maxHp,
      maxHp,
      armor,
      speed,
      damage,
      xpValue,
      creditValue,
      legPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      attackCooldown: kind === 'boss' ? 1.8 : 0.9 + Math.random() * 0.7,
      blinkCooldown,
      state: 'advance',
      stateTimer: 0,
      chargeDirX: 0,
      chargeDirY: 1,
      slowTimer: 0,
      slowFactor: 1,
      burnTimer: 0,
      burnTickTimer: 0,
      burnDps: 0,
      bossVariant,
      bossPatternIdx: 0,
      bossShotsLeft: 0,
      bossChargesLeft: 0,
    });

    this.spawnCues.push({
      x: clamp(x, 14, ARENA_W - 14),
      y: clamp(y, 54, ARENA_H - 14),
      life: 0.9,
      maxLife: 0.9,
    });
  }

  private loop = (timestamp: number): void => {
    if (this.destroyed) return;

    // Pause simulation & rendering while tab is hidden (0% background CPU/GPU)
    if (typeof document !== 'undefined' && document.hidden) {
      this.lastTimestamp = timestamp;
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    // Cap mobile frame rate to 60 FPS (prevents 120Hz ProMotion overheating on iPhone 16 Pro)
    if (this.isMobile && this.lastRenderTimestamp > 0) {
      const elapsedMs = timestamp - this.lastRenderTimestamp;
      if (elapsedMs < 15.5) {
        this.rafId = requestAnimationFrame(this.loop);
        return;
      }
    }
    this.lastRenderTimestamp = timestamp;

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = clamp(rawDt, 0.001, 0.05);

    const simPaused =
      this.externalPaused || this.awaitingPerkChoice || this.awaitingNextWave || this.runOver;

    if (!simPaused) {
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
        this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 18);
      } else {
        this.update(dt);
      }
    }

    if (this.shakeIntensity > 0.1) {
      this.currentShakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.currentShakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    } else {
      this.currentShakeX = 0;
      this.currentShakeY = 0;
    }

    if (this.callbacks.onRenderFrame) {
      this.callbacks.onRenderFrame(this.getRenderState(), dt);
    } else if (!this.externalRenderer) {
      this.render();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  public getRenderState(): CombatRenderState {
    const p = this.player;
    const weaponKind = this.stats?.weaponKind ?? 'rifle';
    const weaponTier = this.stats?.weaponTier ?? 1;
    const range = this.stats?.range ?? 290;
    const reloadTime = this.stats?.reloadTime ?? 1.45;
    const droneTier = this.stats?.droneTier ?? 0;

    const cos = Math.cos(p.angle);
    const sin = Math.sin(p.angle);
    const muzzleDist =
      (weaponKind === 'railgun' ? 21 : weaponKind === 'pistol' ? 14 : 17) - p.recoilOffset * 0.4;
    const muzzleX = p.x + cos * muzzleDist;
    const muzzleY = p.y + sin * muzzleDist;

    let targetX: number | null = null;
    let targetY: number | null = null;
    let targetRadius = 0;
    if (p.lockedTargetId !== null) {
      const target = this.enemies.find((e) => e.id === p.lockedTargetId);
      if (target) {
        targetX = target.x;
        targetY = target.y;
        targetRadius = target.radius;
      }
    }

    const obstacles: RenderObstacleState[] = this.obstacles.map((obs) => ({
      id: obs.id,
      kind: obs.kind,
      x: obs.x,
      y: obs.y,
      w: obs.w,
      h: obs.h,
      radius: obs.radius,
      hpRatio: clamp(obs.hp / obs.maxHp, 0, 1),
      destroyed: obs.destroyed,
      hitFlash: obs.hitFlash,
    }));

    const enemies: RenderEnemyState[] = this.enemies.map((e) => {
      let renderState: RenderEnemyState['state'] = 'advance';
      if (e.state === 'charging' || e.state === 'lunge') {
        renderState = 'charging';
      } else if (
        e.state === 'windup' ||
        e.state === 'spit_windup' ||
        e.state === 'charge_telegraph' ||
        e.state === 'boss_barrage' ||
        e.state === 'boss_spawn'
      ) {
        renderState = 'windup';
      } else if (e.state === 'stunned') {
        renderState = 'stunned';
      }

      return {
        id: e.id,
        kind: e.kind,
        x: e.x,
        y: e.y,
        radius: e.radius,
        angle: e.angle,
        hpRatio: clamp(e.hp / e.maxHp, 0, 1),
        legPhase: e.legPhase,
        hitFlash: e.hitFlash,
        state: renderState,
        stateTimer: e.stateTimer,
        chargeDirX: e.chargeDirX,
        chargeDirY: e.chargeDirY,
        slowed: e.slowTimer > 0,
        burning: e.burnTimer > 0,
        bossVariant: e.bossVariant,
      };
    });

    const tracers: RenderTracerStreak[] = this.tracerStreaks.map((tr) => ({
      id: tr.id,
      x0: tr.x0,
      y0: tr.y0,
      x1: tr.x1,
      y1: tr.y1,
      kind: tr.kind,
      life: tr.life,
      maxLife: tr.maxLife,
      width: tr.width,
    }));

    const smokeTrails: RenderSmokeTrail[] = this.smokeTrails.map((st) => ({
      x0: st.x0,
      y0: st.y0,
      x1: st.x1,
      y1: st.y1,
      life: st.life,
      maxLife: st.maxLife,
      kind: st.kind,
    }));

    const mortars: RenderMortarState[] = this.mortars.map((m) => ({
      id: m.id,
      startX: m.startX,
      startY: m.startY,
      targetX: m.targetX,
      targetY: m.targetY,
      progress: clamp(m.elapsed / m.duration, 0, 1),
      radius: m.blastRadius,
      kind: m.kind,
    }));

    const hazards: RenderHazardState[] = [
      ...this.acidPools.map((pool) => ({
        id: pool.id,
        x: pool.x,
        y: pool.y,
        radius: pool.radius,
        lifeRatio: clamp(pool.life / pool.maxLife, 0, 1),
        kind: 'acid' as const,
      })),
      ...this.cryoZones.map((zone) => ({
        id: zone.id,
        x: zone.x,
        y: zone.y,
        radius: zone.radius,
        lifeRatio: clamp(zone.life / zone.maxLife, 0, 1),
        kind: 'cryo' as const,
      })),
    ];

    const pickups: RenderPickupState[] = this.pickups.map((item) => ({
      id: item.id,
      x: item.x,
      y: item.y,
      kind: item.kind,
      bobPhase: this.runTime * 4.5 + item.id * 1.1,
    }));

    const shells: RenderShellState[] = this.shells.map((s) => ({
      id: s.id,
      x: s.x,
      y: s.y,
      z: s.z,
      angle: s.angle,
      lifeRatio: clamp(s.life / s.maxLife, 0, 1),
    }));

    const sparks: RenderSparkState[] = this.particles.map((pt) => ({
      x: pt.x,
      y: pt.y,
      z: pt.z,
      vx: pt.vx,
      vy: pt.vy,
      vz: pt.vz,
      color: pt.color,
      size: pt.size,
      lifeRatio: clamp(pt.life / pt.maxLife, 0, 1),
      kind: pt.kind,
    }));

    const decals: RenderDecalState[] = this.decals.map((d) => ({
      id: d.id,
      x: d.x,
      y: d.y,
      radius: d.radius,
      rotation: d.angle,
      alpha: d.alpha * clamp(d.life / Math.min(4, d.maxLife), 0, 1),
      kind: d.kind === 'crater_mark' ? 'scorch' : d.kind,
    }));

    const drones: RenderDroneState[] = [];
    if (droneTier > 0) {
      drones.push({
        id: 900001,
        x: this.reconDrone.x,
        y: this.reconDrone.y,
        angle: this.reconDrone.angle,
        muzzleFlash: this.reconDrone.muzzleFlashTimer,
        kind: 'equipped',
      });
    }
    const orbitalStacks = this.perks.stacks.orbital_drone ?? 0;
    for (let i = 0; i < orbitalStacks; i++) {
      const theta = this.orbitalAngle + (i * Math.PI * 2) / orbitalStacks;
      const ox = p.x + Math.cos(theta) * 44;
      const oy = p.y + Math.sin(theta) * 44;
      drones.push({
        id: 900010 + i,
        x: ox,
        y: oy,
        angle: this.orbitalAngles[i] ?? theta + Math.PI * 0.5,
        muzzleFlash: this.orbitalMuzzleFlashes[i] ?? 0,
        kind: 'orbital',
      });
    }

    const floatingTexts: RenderFloatingText[] = this.floatingTexts.map((ft) => ({
      x: ft.x,
      y: ft.y,
      text: ft.text,
      color: ft.color,
      size: ft.size,
      lifeRatio: clamp(ft.life / ft.maxLife, 0, 1),
      isCrit: ft.isCrit,
    }));

    const dynamicLights: RenderDynamicLight[] = this.dynamicLights.map((lt) => ({
      x: lt.x,
      y: lt.y,
      z: lt.z,
      color: lt.color,
      intensity: lt.intensity,
      distance: lt.distance,
    }));

    const empPulses: RenderEmpPulse[] = this.empPulses.map((ep) => ({
      x: ep.x,
      y: ep.y,
      radius: ep.radius,
      maxRadius: ep.maxRadius,
      lifeRatio: clamp(ep.life / ep.maxLife, 0, 1),
    }));

    const meleeSlashes: RenderMeleeSlash[] = this.meleeSlashes.map((sl) => ({
      x: sl.x,
      y: sl.y,
      angle: sl.angle,
      arcRad: sl.arcRad,
      radius: sl.radius,
      lifeRatio: clamp(sl.life / sl.maxLife, 0, 1),
      color: sl.color,
      heavy: sl.heavy,
    }));

    const lightningBolts: RenderLightningBolt[] = this.lightningBolts.map((lb) => ({
      x0: lb.x0,
      y0: lb.y0,
      x1: lb.x1,
      y1: lb.y1,
      lifeRatio: clamp(lb.life / lb.maxLife, 0, 1),
    }));

    const meteors: RenderMeteorStrike[] = this.meteors.map((m) => ({
      x: m.x,
      y: m.y,
      progress:
        m.elapsed < m.fallDuration
          ? clamp(m.elapsed / m.fallDuration, 0, 1)
          : 1 + clamp((m.elapsed - m.fallDuration) / m.detonateDuration, 0, 1) * 0.5,
      radius: m.radius,
    }));

    const orbitalBlades: RenderOrbitalBlade[] = this.orbitalBlades;

    const visualWave = this.wave + (this.saveData?.selectedSector ?? 0) * 10;

    return {
      arenaW: ARENA_W,
      arenaH: ARENA_H,
      wave: visualWave,
      runTime: this.runTime,
      shakeX: this.currentShakeX,
      shakeY: this.currentShakeY,
      damageVignette: this.damageVignette,
      cameraMode: this.saveData?.cameraMode ?? 'tactical',
      graphicsQuality: this.saveData?.graphicsQuality ?? 'high',
      renderStyle: this.saveData?.renderStyle ?? 'pixel',
      player: {
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        angle: p.angle,
        moving: p.isMoving,
        recoilOffset: p.recoilOffset,
        muzzleFlashTimer: p.muzzleFlashTimer,
        muzzleX,
        muzzleY,
        hitFlashTimer: p.hitFlashTimer,
        reloading: this.stats.isMelee ? false : p.reloading,
        reloadProgress: this.stats.isMelee
          ? 1
          : p.reloading
            ? clamp(p.reloadTimer / reloadTime, 0, 1)
            : 1,
        weaponKind,
        weaponTier,
        range,
        targetX,
        targetY,
        targetRadius,
        medkitPulseTimer: p.medkitPulseTimer,
        walkCycle: p.stridePhase,
      },
      obstacles,
      enemies,
      tracers,
      smokeTrails,
      mortars,
      hazards,
      pickups,
      shells,
      sparks,
      decals,
      drones,
      floatingTexts,
      dynamicLights,
      empPulses,
      meleeSlashes,
      orbitalBlades,
      meteors,
      lightningBolts,
      joystick: {
        active: this.joystick.active,
        originX: this.joystick.originX,
        originY: this.joystick.originY,
        currX: this.joystick.currX,
        currY: this.joystick.currY,
      },
    };
  }

  private update(dt: number): void {
    this.runTime += dt;

    // Ultimate timers
    this.ultimateCooldownTimer = Math.max(0, this.ultimateCooldownTimer - dt);
    this.ultimateActiveTimer = Math.max(0, this.ultimateActiveTimer - dt);

    // Camera juice decay
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 26);
    this.damageVignette = Math.max(0, this.damageVignette - dt * 2.2);

    // Chatter expiry
    if (this.activeChatter && this.runTime >= this.chatterExpiry) {
      this.activeChatter = null;
      this.emitHudSnapshot();
    }

    // Obstacle hit flashes
    for (const obs of this.obstacles) {
      if (obs.hitFlash > 0) obs.hitFlash = Math.max(0, obs.hitFlash - dt);
    }

    // End-of-wave magnet vacuum phase: skip spawning/shooting and pull all pickups at 720 px/s
    if (this.waveVacuumTimer > 0) {
      this.waveVacuumTimer = Math.max(0, this.waveVacuumTimer - dt);
      this.updatePickups(dt, true);
      this.updateVisualEffects(dt);

      if (this.runXp >= this.runXpToNext && !this.awaitingPerkChoice) {
        this.gainRunXp(0);
      }

      if (this.waveVacuumTimer <= 0 && !this.awaitingPerkChoice && !this.awaitingNextWave && !this.runOver) {
        this.completeWave();
      }

      this.hudEmitTimer -= dt;
      if (this.hudEmitTimer <= 0) {
        this.hudEmitTimer = 0.065;
        this.emitHudSnapshot();
      }
      return;
    }

    // Spawn queue processing
    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const next = this.spawnQueue.shift()!;
        this.spawnEnemy(next.kind, undefined, undefined, next.lane);
        if (this.spawnQueue.length > 0) {
          this.spawnTimer = this.spawnQueue[0].delay;
        }
      }
    }

    this.updatePlayer(dt);
    this.updateSupportSystems(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateMortars(dt);
    this.updateHazards(dt);
    this.updatePickups(dt, false);
    this.updateVisualEffects(dt);

    // Handle queued run level-ups (e.g. from boss XP bursts)
    if (this.runXp >= this.runXpToNext && !this.awaitingPerkChoice) {
      this.gainRunXp(0);
    }

    // Check wave completion -> enter 0.72s magnet vacuum phase
    if (
      this.spawnQueue.length === 0 &&
      this.enemies.length === 0 &&
      !this.awaitingNextWave &&
      !this.runOver &&
      !this.awaitingPerkChoice
    ) {
      this.waveVacuumTimer = 0.72;
      this.pickupCombo = 0;
      for (const p of this.pickups) {
        p.magnetized = true;
      }
      this.triggerChatter('OVERLORD', 'Sector clear. Consolidate and resupply.', 'info', 3.0);
    }

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.065;
      this.emitHudSnapshot();
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.recoilOffset = Math.max(0, p.recoilOffset - dt * 28);
    p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);
    p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.medkitPulseTimer = Math.max(0, p.medkitPulseTimer - dt);
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);

    // Combine touch joystick + keyboard vector
    let ix = (this.joystick.active ? this.joystick.dx : 0) + this.keyVec.dx;
    let iy = (this.joystick.active ? this.joystick.dy : 0) + this.keyVec.dy;
    const mag = Math.hypot(ix, iy);
    if (mag > 1) {
      ix /= mag;
      iy /= mag;
    }

    const inputMag = Math.min(1, mag);
    p.isMoving = inputMag > 0.14;

    if (p.isMoving) {
      const reloadSlow = p.reloading ? 0.84 : 1.0;
      const moveSpeed = this.getEffectiveMoveSpeed() * reloadSlow * inputMag;
      const dirX = ix / Math.max(0.0001, mag);
      const dirY = iy / Math.max(0.0001, mag);

      p.vx = dirX * moveSpeed;
      p.vy = dirY * moveSpeed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.stridePhase += dt * 13 * inputMag;

      // Cancel mid-burst immediately when dodging
      p.burstRemaining = 0;

      // Face movement direction smoothly
      const moveAngle = Math.atan2(dirY, dirX);
      p.angle = lerpAngle(p.angle, moveAngle, dt * 12);

      // Subtle boot dust
      p.stepDustTimer -= dt;
      if (p.stepDustTimer <= 0) {
        p.stepDustTimer = 0.14;
        this.pushParticle({
          x: p.x - dirX * 8 + (Math.random() - 0.5) * 6,
          y: p.y - dirY * 8 + (Math.random() - 0.5) * 6,
          z: 2,
          vx: -dirX * 14 + (Math.random() - 0.5) * 14,
          vy: -dirY * 14 + (Math.random() - 0.5) * 14,
          vz: 12 + Math.random() * 10,
          gravity: -6,
          bounce: 0,
          size: 2.5 + Math.random() * 2,
          color: '#7a7362',
          alpha: 0.34,
          life: 0.34,
          maxLife: 0.34,
          drag: 3.5,
          kind: 'smoke',
        });
      }
    } else {
      p.vx = 0;
      p.vy = 0;
    }

    // Resolve obstacle collisions (sandbags & concrete barriers)
    for (const obs of this.obstacles) {
      if (obs.destroyed || obs.kind === 'crater') continue;
      const res = resolveCircleRect(p.x, p.y, p.radius, obs.x, obs.y, obs.w, obs.h);
      if (res.hit) {
        p.x = res.x;
        p.y = res.y;
      }
    }

    // Clamp to tactical perimeter
    p.x = clamp(p.x, 18, ARENA_W - 18);
    p.y = clamp(p.y, 58, ARENA_H - 22);

    // Reload timer runs even while moving
    if (p.reloading) {
      p.reloadTimer += dt;
      if (p.reloadTimer >= this.stats.reloadTime) {
        p.reloading = false;
        p.reloadTimer = 0;
        p.ammo = this.stats.magSize;
        soundEngine.playReloadComplete();
        this.emitHudSnapshot();
      }
    }

    // Target acquisition & stop-to-fire logic
    const target = this.acquireTarget();
    p.lockedTargetId = target ? target.id : null;

    if (!p.isMoving && target) {
      const targetAngle = Math.atan2(target.y - p.y, target.x - p.x);
      p.angle = lerpAngle(p.angle, targetAngle, dt * 16);

      const angleDiff = Math.abs(normalizeAngle(targetAngle - p.angle));
      const aimTolerance = this.stats.isMelee ? 0.55 : 0.34;

      if ((!p.reloading || this.stats.isMelee) && angleDiff < aimTolerance) {
        if (p.burstRemaining > 0) {
          p.burstTimer -= dt;
          if (p.burstTimer <= 0) {
            this.fireOperatorShot();
            p.burstRemaining -= 1;
            if (p.burstRemaining > 0 && (this.stats.isMelee || p.ammo > 0)) {
              p.burstTimer = this.stats.burstInterval;
            } else {
              p.burstRemaining = 0;
              p.fireCooldown = 1 / this.getEffectiveFireRate();
            }
          }
        } else if (p.fireCooldown <= 0) {
          if (!this.stats.isMelee && p.ammo <= 0) {
            this.startReload();
          } else {
            p.burstRemaining = this.stats.isMelee
              ? this.stats.burstCount
              : Math.min(this.stats.burstCount, p.ammo);
            this.fireOperatorShot();
            p.burstRemaining -= 1;
            if (p.burstRemaining > 0 && (this.stats.isMelee || p.ammo > 0)) {
              p.burstTimer = this.stats.burstInterval;
            } else {
              p.burstRemaining = 0;
              p.fireCooldown = 1 / this.getEffectiveFireRate();
            }
          }
        }
      }
    }
  }

  private startReload(): void {
    if (this.stats.isMelee || this.player.reloading) return;
    this.player.reloading = true;
    this.player.reloadTimer = 0;
    this.player.burstRemaining = 0;
    soundEngine.playReloadStart();
    if (this.runTime - this.lastReloadChatterAt > 11) {
      this.lastReloadChatterAt = this.runTime;
      this.triggerChatter('VANGUARD-1', 'Mag empty — reloading!', 'info', 2.0);
    }
    this.emitHudSnapshot();
  }

  private hasBarrierLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
    for (const obs of this.obstacles) {
      if (obs.destroyed || obs.kind !== 'barrier') continue;
      if (segmentIntersectsRect(x1, y1, x2, y2, obs.x, obs.y, obs.w, obs.h) !== null) {
        return false;
      }
    }
    return true;
  }

  private acquireTarget(): Enemy | null {
    const p = this.player;
    const acquireRange = this.stats.isMelee ? this.stats.range * 1.1 : this.stats.range;
    const rangeSq = acquireRange * acquireRange;
    let bestVisible: Enemy | null = null;
    let bestVisibleScore = Infinity;
    let bestFallback: Enemy | null = null;
    let bestFallbackDist = Infinity;

    for (const e of this.enemies) {
      const d2 = distSq(p.x, p.y, e.x, e.y);
      if (d2 > rangeSq) continue;

      const d = Math.sqrt(d2);
      if (d < bestFallbackDist) {
        bestFallbackDist = d;
        bestFallback = e;
      }

      if (this.hasBarrierLineOfSight(p.x, p.y, e.x, e.y)) {
        // Slight priority weighting to immediate threats (charging chargers / close bombers)
        let weight = d;
        if (e.state === 'charging') weight *= 0.78;
        else if (e.kind === 'bomber') weight *= 0.85;
        else if (e.kind === 'spitter') weight *= 0.92;

        if (weight < bestVisibleScore) {
          bestVisibleScore = weight;
          bestVisible = e;
        }
      }
    }

    return bestVisible ?? bestFallback;
  }

  private getSupersonicSpeed(
    kind: 'pistol' | 'rifle' | 'shotgun' | 'railgun' | 'smg' | 'sniper' | 'melee' | 'drone'
  ): number {
    switch (kind) {
      case 'pistol':
        return 2400;
      case 'rifle':
        return 2800;
      case 'shotgun':
        return 2400;
      case 'railgun':
        return 4600;
      case 'smg':
        return 2650;
      case 'sniper':
        return 4800;
      case 'melee':
        return 920;
      case 'drone':
        return 2600;
    }
  }

  private spawnPlayerProjectile(
    originX: number,
    originY: number,
    shotAngle: number,
    speed: number,
    weaponKind: 'pistol' | 'rifle' | 'shotgun' | 'railgun' | 'smg' | 'sniper' | 'melee',
    pierceLeft: number,
    bouncesLeft: number,
    incendiaryStacks: number,
    bracedSandbagId: number | null,
    rangeMargin: number,
    damageOverride?: number,
    maxRangeOverride?: number
  ): void {
    const tracerKind: RenderTracerStreak['kind'] =
      weaponKind === 'melee'
        ? 'melee'
        : weaponKind === 'sniper'
          ? 'railgun'
          : weaponKind === 'pistol' || weaponKind === 'smg'
            ? 'rifle'
            : weaponKind;
    const tracerMaxLife =
      weaponKind === 'railgun'
        ? 0.24
        : weaponKind === 'sniper'
          ? 0.22
          : weaponKind === 'melee'
            ? 0.14
            : weaponKind === 'smg'
              ? 0.055
              : weaponKind === 'pistol'
                ? 0.075
                : weaponKind === 'shotgun'
                  ? 0.075
                  : 0.09;
    const tracerWidth =
      weaponKind === 'railgun'
        ? 3.4
        : weaponKind === 'melee'
          ? 3.6
          : weaponKind === 'sniper'
            ? 2.5
            : weaponKind === 'smg'
              ? 1.05
              : weaponKind === 'pistol'
                ? 1.25
                : weaponKind === 'shotgun'
                  ? 1.35
                  : 1.65;

    const tracer = this.spawnTracerStreak(
      originX,
      originY,
      originX + Math.cos(shotAngle) * 8,
      originY + Math.sin(shotAngle) * 8,
      tracerKind,
      tracerMaxLife,
      tracerWidth
    );

    const smokeMaxLife =
      weaponKind === 'railgun' || weaponKind === 'sniper'
        ? 0.45
        : weaponKind === 'smg'
          ? 0.18
          : weaponKind === 'pistol'
            ? 0.26
            : weaponKind === 'shotgun'
              ? 0.32
              : 0.36;
    const smokeTrail =
      weaponKind === 'melee'
        ? null
        : this.spawnSmokeTrail(
            originX,
            originY,
            originX + Math.cos(shotAngle) * 8,
            originY + Math.sin(shotAngle) * 8,
            weaponKind === 'railgun' || weaponKind === 'sniper' ? 'railgun' : 'bullet',
            smokeMaxLife
          );

    const maxTravel = maxRangeOverride ?? this.stats.range + rangeMargin;

    this.projectiles.push({
      id: this.nextEntityId++,
      fromPlayer: true,
      x: originX,
      y: originY,
      prevX: originX,
      prevY: originY,
      vx: Math.cos(shotAngle) * speed,
      vy: Math.sin(shotAngle) * speed,
      damage: damageOverride ?? this.getEffectiveDamage(),
      armorPen: this.stats.armorPen,
      critChance: this.getEffectiveCritChance(),
      critMult: this.stats.critMultiplier,
      radius:
        weaponKind === 'melee'
          ? 12
          : weaponKind === 'railgun' || weaponKind === 'sniper'
            ? 3.5
            : weaponKind === 'pistol' || weaponKind === 'smg'
              ? 2.6
              : 3.0,
      life: 0,
      maxLife: Math.max(0.09, maxTravel / speed),
      weaponKind,
      pierceLeft,
      bouncesLeft,
      hitIds: new Set<number>(),
      incendiaryStacks,
      ignoreSandbagId: bracedSandbagId,
      tracer,
      smokeTrail,
    });
  }

  private performMeleeSwing(): void {
    const p = this.player;
    const weaponKind = this.stats.weaponKind;
    const heavy = weaponKind === 'breach_axe';
    const diagonalStacks = this.perks.stacks.diagonal_arrows ?? 0;
    const frontStacks = this.perks.stacks.front_arrow ?? 0;
    const incendiaryStacks = this.perks.stacks.incendiary_tracers ?? 0;
    const pierceStacks = this.perks.stacks.piercing_sabot ?? 0;
    const cryoSynergy = (this.perks.stacks.cryo_grenade ?? 0) > 0 || this.stats.cryoModuleTier > 0;

    const arcRad = this.stats.meleeArcRad + diagonalStacks * 0.44;
    const cos = Math.cos(p.angle);
    const sin = Math.sin(p.angle);

    p.ammo = 999;
    p.reloading = false;
    p.recoilOffset = heavy ? 4.5 : 2.6;
    p.muzzleFlashTimer = heavy ? 0.16 : 0.12;

    this.meleeSlashes.push({
      x: p.x,
      y: p.y,
      angle: p.angle,
      arcRad,
      radius: this.stats.range,
      life: 0.18,
      maxLife: 0.18,
      color: heavy ? '#ff9d3b' : '#c9df42',
      heavy,
    });

    soundEngine.playMeleeSlash(heavy);
    this.addShake(heavy ? 3.8 : 1.8);
    this.spawnDynamicLight(
      p.x + cos * 26,
      p.y + sin * 26,
      14,
      heavy ? 0xff9d3b : 0xc9df42,
      heavy ? 34 : 24,
      18,
      0.13
    );

    const basePush = heavy ? 42 : 24;
    let hitCount = 0;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > this.stats.range + e.radius) continue;

      const enemyAngle = Math.atan2(dy, dx);
      const angleDelta = Math.abs(normalizeAngle(enemyAngle - p.angle));
      if (dist >= 34 && angleDelta > arcRad * 0.52) continue;

      hitCount++;

      // Armor / weakpoint / crit calculation
      const facingX = Math.cos(e.angle);
      const facingY = Math.sin(e.angle);
      const incomingX = dist > 0.01 ? -dx / dist : -cos;
      const incomingY = dist > 0.01 ? -dy / dist : -sin;
      const frontDot = incomingX * facingX + incomingY * facingY;

      let finalDamage = this.getEffectiveDamage();
      let isArmoredDeflect = false;
      let isWeakpoint = false;

      if (e.kind === 'charger' && frontDot > 0.5736) {
        const armorMitigation = 0.78 * (1 - this.stats.armorPen);
        finalDamage = Math.max(2, Math.round(finalDamage * (1 - armorMitigation)));
        if (this.stats.armorPen < 0.5) {
          isArmoredDeflect = true;
        }
      } else if (e.kind === 'shielder' && frontDot > 0.4226) {
        // Carapace Bulwark frontal tower shield (±65° => cos(65°) ≈ 0.4226)
        if (this.stats.armorPen < 0.45) {
          finalDamage = Math.max(2, Math.round(finalDamage * 0.5));
          isArmoredDeflect = true;
        }
      }

      if (e.armor > 0 && !isArmoredDeflect) {
        const flatMit = Math.round(e.armor * (1 - this.stats.armorPen) * 0.5);
        finalDamage = Math.max(2, finalDamage - flatMit);
      }

      if (e.kind === 'boss' && frontDot < -0.25) {
        finalDamage = Math.round(finalDamage * 1.75);
        isWeakpoint = true;
      }

      const isCrit = !isArmoredDeflect && Math.random() < this.getEffectiveCritChance();
      if (isCrit) {
        finalDamage = Math.round(finalDamage * this.stats.critMultiplier);
      }

      e.hp -= finalDamage;
      e.hitFlash = 0.1;

      // Strong knockback along aim vector
      const push =
        e.kind === 'boss'
          ? basePush * 0.18
          : e.kind === 'charger' || e.kind === 'shielder'
            ? basePush * 0.48
            : basePush;
      e.x = clamp(e.x + cos * push, e.radius + 8, ARENA_W - e.radius - 8);
      e.y = clamp(e.y + sin * push, 52 + e.radius * 0.5, ARENA_H - e.radius - 10);

      // Incendiary burn synergy
      if (incendiaryStacks > 0) {
        e.burnTimer = 3.0;
        e.burnTickTimer = Math.min(e.burnTickTimer || 0.25, 0.35);
        e.burnDps = Math.max(
          e.burnDps,
          this.stats.damage * (0.16 + incendiaryStacks * 0.11)
        );
      }

      // Cryo slow synergy
      if (cryoSynergy) {
        e.slowTimer = Math.max(e.slowTimer, 1.4);
        e.slowFactor = Math.min(e.slowFactor, 0.55);
      }

      if (isArmoredDeflect && e.kind === 'shielder') {
        soundEngine.playEnemyHit(true);
        this.spawnSparks(e.x, e.y, '#66d8ff', 7, -cos, -sin);
        this.spawnDynamicLight(e.x, e.y, 12, 0x55ccff, 20, 14, 0.07);
        this.spawnFloatingText(e.x, e.y - e.radius - 5, `ARMOR ${finalDamage}`, '#66d8ff', 10.5);
      } else {
        this.spawnSparks(e.x, e.y, heavy ? '#ff9d3b' : '#c9df42', heavy ? 7 : 5, cos, sin);
        this.spawnIchorBurst(e.x, e.y, heavy ? 7 : 5, cos, sin);
        this.spawnFloatingText(
          e.x,
          e.y - e.radius - 5,
          isCrit ? `${finalDamage}!` : `${finalDamage}`,
          isCrit ? '#ffd966' : heavy ? '#ff9d3b' : '#d6f06e',
          isCrit ? 14 : 11,
          isCrit
        );
      }

      if (e.hp <= 0) {
        this.killEnemy(i, isCrit || isWeakpoint);
      }
    }

    if (hitCount > 0) {
      soundEngine.playEnemyHit(false);
    }
    if (hitCount >= 2) {
      this.hitStopTimer = Math.min(0.036, Math.max(this.hitStopTimer, 0.028));
    }

    // Tesla Arc Coil (chain_tesla) on melee hit
    if ((this.perks.stacks.chain_tesla ?? 0) > 0 && hitCount > 0) {
      this.triggerTeslaChainFromPoint(p.x + cos * 30, p.y + sin * 30, -1, this.stats.damage);
    }

    // Twin-Linked Barrel (front_arrow) fires a forward piercing crescent energy wave up to 240px!
    if (frontStacks > 0) {
      const waveDamage = Math.max(4, Math.round(this.getEffectiveDamage() * 0.65));
      const waveSpeed = this.getSupersonicSpeed('melee');
      const wavePierce = 3 + pierceStacks * 2;
      const startX = p.x + cos * 18;
      const startY = p.y + sin * 18;
      const perpX = -sin;
      const perpY = cos;
      for (let f = 0; f < frontStacks; f++) {
        const latOffset = (f - (frontStacks - 1) * 0.5) * 14;
        this.spawnPlayerProjectile(
          startX + perpX * latOffset,
          startY + perpY * latOffset,
          p.angle,
          waveSpeed,
          'melee',
          wavePierce,
          0,
          incendiaryStacks,
          null,
          0,
          waveDamage,
          240
        );
      }
    }
  }

  private fireOperatorShot(): void {
    if (this.stats.isMelee) {
      this.performMeleeSwing();
      return;
    }

    const p = this.player;
    if (p.ammo <= 0) {
      this.startReload();
      return;
    }

    const weaponKind = this.stats.weaponKind as
      | 'pistol'
      | 'rifle'
      | 'shotgun'
      | 'railgun'
      | 'smg'
      | 'sniper';
    p.ammo -= 1;
    p.recoilOffset =
      weaponKind === 'shotgun'
        ? 6.5
        : weaponKind === 'railgun'
          ? 7.5
          : weaponKind === 'sniper'
            ? 7.0
            : weaponKind === 'smg'
              ? 2.0
              : weaponKind === 'pistol'
                ? 2.4
                : 3.6;
    p.muzzleFlashTimer =
      weaponKind === 'shotgun'
        ? 0.075
        : weaponKind === 'railgun'
          ? 0.095
          : weaponKind === 'sniper'
            ? 0.085
            : weaponKind === 'smg'
              ? 0.036
              : weaponKind === 'pistol'
                ? 0.042
                : 0.052;

    const cos = Math.cos(p.angle);
    const sin = Math.sin(p.angle);
    const muzzleDist =
      weaponKind === 'railgun' || weaponKind === 'sniper'
        ? 22
        : weaponKind === 'pistol' || weaponKind === 'smg'
          ? 14
          : 17;
    const muzzleX = p.x + cos * muzzleDist;
    const muzzleY = p.y + sin * muzzleDist;

    // Braced cover mechanic: if operator is right behind a sandbag (< 42px), shots clear that sandbag cleanly
    let bracedSandbagId: number | null = null;
    for (const obs of this.obstacles) {
      if (obs.destroyed || obs.kind !== 'sandbag') continue;
      if (distSq(p.x, p.y, obs.x, obs.y) < 42 * 42) {
        bracedSandbagId = obs.id;
        break;
      }
    }

    const ricochetStacks = this.perks.stacks.hp_ricochet ?? 0;
    const incendiaryStacks = this.perks.stacks.incendiary_tracers ?? 0;
    const frontStacks = this.perks.stacks.front_arrow ?? 0;
    const diagonalStacks = this.perks.stacks.diagonal_arrows ?? 0;
    const pierceStacks = this.perks.stacks.piercing_sabot ?? 0;

    const totalPierce =
      (weaponKind === 'railgun' ? 2 : weaponKind === 'sniper' ? 1 : 0) + pierceStacks * 2;
    // Supersonic shotgun fires a crisp 6-pellet flechette/buckshot spread
    const pellets = weaponKind === 'shotgun' ? Math.max(6, this.stats.pellets) : this.stats.pellets;
    const baseSpeed = this.getSupersonicSpeed(weaponKind);
    const rangeMargin =
      weaponKind === 'railgun' || weaponKind === 'sniper'
        ? 200
        : weaponKind === 'shotgun'
          ? 50
          : 120;
    const frontCount = 1 + frontStacks;
    const frontSpacing = 7;

    // Primary forward volley (supports Twin-Linked Barrel parallel offset bullets)
    for (let i = 0; i < pellets; i++) {
      const spreadOffset =
        pellets > 1
          ? ((i / (pellets - 1)) - 0.5) * this.stats.spreadRad + (Math.random() - 0.5) * 0.038
          : (Math.random() - 0.5) * this.stats.spreadRad;
      const shotAngle = p.angle + spreadOffset;
      const speed = baseSpeed * (pellets > 1 ? 0.94 + Math.random() * 0.12 : 1);
      const perpX = -Math.sin(shotAngle);
      const perpY = Math.cos(shotAngle);

      for (let f = 0; f < frontCount; f++) {
        const latOffset = (f - (frontCount - 1) * 0.5) * frontSpacing;
        this.spawnPlayerProjectile(
          muzzleX + perpX * latOffset,
          muzzleY + perpY * latOffset,
          shotAngle,
          speed,
          weaponKind,
          totalPierce,
          ricochetStacks,
          incendiaryStacks,
          bracedSandbagId,
          rangeMargin
        );
      }
    }

    // Flank-Spread Optics (Diagonal Arrows): +2 angled tracers per stack
    for (let s = 1; s <= diagonalStacks; s++) {
      const diagOffset = 0.38 + (s - 1) * 0.22;
      this.spawnPlayerProjectile(
        muzzleX,
        muzzleY,
        p.angle - diagOffset,
        baseSpeed,
        weaponKind,
        totalPierce,
        ricochetStacks,
        incendiaryStacks,
        bracedSandbagId,
        rangeMargin
      );
      this.spawnPlayerProjectile(
        muzzleX,
        muzzleY,
        p.angle + diagOffset,
        baseSpeed,
        weaponKind,
        totalPierce,
        ricochetStacks,
        incendiaryStacks,
        bracedSandbagId,
        rangeMargin
      );
    }

    // Intense brief muzzle flash dynamic light
    if (weaponKind === 'railgun') {
      this.spawnDynamicLight(muzzleX, muzzleY, 16, 0x8ae8ff, 40, 20, 0.11);
      this.spawnDynamicLight(muzzleX, muzzleY, 15, 0xffc66b, 26, 16, 0.065);
    } else if (weaponKind === 'sniper') {
      this.spawnDynamicLight(muzzleX, muzzleY, 16, 0xffe08a, 38, 22, 0.09);
    } else if (weaponKind === 'shotgun') {
      this.spawnDynamicLight(muzzleX, muzzleY, 16, 0xffb84d, 34, 19, 0.075);
    } else if (weaponKind === 'pistol' || weaponKind === 'smg') {
      this.spawnDynamicLight(muzzleX, muzzleY, 15, 0xffc15e, 16, 14, 0.045);
    } else {
      this.spawnDynamicLight(muzzleX, muzzleY, 16, 0xffb84d, 24, 18, 0.055);
    }

    // Muzzle gas & gunsmoke puff
    const puffCount =
      weaponKind === 'shotgun'
        ? 4
        : weaponKind === 'railgun' || weaponKind === 'sniper'
          ? 3
          : weaponKind === 'pistol' || weaponKind === 'smg'
            ? 1
            : 2;
    for (let k = 0; k < puffCount; k++) {
      const spreadA = p.angle + (Math.random() - 0.5) * 0.65;
      const spd = 28 + Math.random() * 48;
      this.pushParticle({
        x: muzzleX,
        y: muzzleY,
        z: 15,
        vx: Math.cos(spreadA) * spd,
        vy: Math.sin(spreadA) * spd,
        vz: 14 + Math.random() * 16,
        gravity: -10,
        bounce: 0,
        size: weaponKind === 'shotgun' ? 5.2 + Math.random() * 2.2 : 3.4 + Math.random() * 1.4,
        color: weaponKind === 'railgun' ? '#b8d9e6' : '#a8a498',
        alpha: 0.36,
        life: 0.24 + Math.random() * 0.14,
        maxLife: 0.38,
        drag: 4.5,
        kind: 'smoke',
      });
    }

    // Brass shell casing ejection to operator's right (+90 deg) with spin & concrete bounce
    if (weaponKind !== 'railgun') {
      const rightAngle = p.angle + Math.PI * 0.5 + (Math.random() - 0.5) * 0.36;
      const ejectSpeed = 52 + Math.random() * 36;
      this.shells.push({
        id: this.nextEntityId++,
        x: p.x + cos * 5,
        y: p.y + sin * 5,
        vx: Math.cos(rightAngle) * ejectSpeed,
        vy: Math.sin(rightAngle) * ejectSpeed,
        z: 13,
        vz: 48 + Math.random() * 24,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 28,
        life: 6.5,
        maxLife: 6.5,
        settled: false,
      });
      if (this.shells.length > 60) {
        this.shells.shift();
      }
    }

    // Weapon audio & camera punch
    if (weaponKind === 'shotgun') {
      soundEngine.playShotgunBlast();
      this.addShake(4.2);
    } else if (weaponKind === 'railgun') {
      soundEngine.playRailgunCrack();
      this.addShake(5.5);
    } else if (weaponKind === 'sniper') {
      soundEngine.playSniperShot();
      this.addShake(4.8);
    } else if (weaponKind === 'smg') {
      soundEngine.playSmgShot();
      this.addShake(0.6);
    } else if (weaponKind === 'pistol') {
      soundEngine.playPistolShot();
      this.addShake(0.65);
    } else {
      soundEngine.playRifleShot();
      this.addShake(1.1);
    }

    if (p.ammo <= 0) {
      this.startReload();
    }
  }

  private updateSupportSystems(dt: number): void {
    const p = this.player;

    // 1. Equipped MQ-9X Recon Drone (hovering flank quad-rotor, fires even while moving)
    const droneTier = this.stats.droneTier;
    this.reconDrone.muzzleFlashTimer = Math.max(0, this.reconDrone.muzzleFlashTimer - dt);
    if (droneTier !== 0) {
      const d = this.reconDrone;
      d.rotorPhase += dt * 32;
      const desiredX = p.x + Math.cos(p.angle + 1.15) * 32;
      const desiredY = p.y + Math.sin(p.angle + 1.15) * 32;
      d.x += (desiredX - d.x) * Math.min(1, dt * 6.5);
      d.y += (desiredY - d.y) * Math.min(1, dt * 6.5);

      const target = this.findNearestEnemy(d.x, d.y, 245);
      if (target) {
        d.angle = lerpAngle(d.angle, Math.atan2(target.y - d.y, target.x - d.x), dt * 14);
        d.fireCooldown -= dt;
        if (d.burstLeft > 0) {
          d.burstTimer -= dt;
          if (d.burstTimer <= 0) {
            d.muzzleFlashTimer = 0.055;
            const droneLvlMult = 1 + (this.stats.droneLevel - 1) * 0.065;
            this.fireDroneShot(
              d.x,
              d.y,
              d.angle,
              Math.round(11 * TIER_STYLES[droneTier].statMult * droneLvlMult),
              0.2
            );
            d.burstLeft -= 1;
            d.burstTimer = 0.085;
          }
        } else if (d.fireCooldown <= 0) {
          d.burstLeft = 2;
          d.burstTimer = 0;
          d.fireCooldown = Math.max(0.45, 0.92 - droneTier * 0.08);
        }
      } else {
        d.angle = lerpAngle(d.angle, p.angle, dt * 5);
      }
    }

    // 2. Orbital Recon Drone Perk (1..3 orbiting tactical gun drones)
    const orbitalStacks = this.perks.stacks.orbital_drone ?? 0;
    if (orbitalStacks > 0) {
      this.orbitalAngle += dt * 1.9;
      for (let i = 0; i < orbitalStacks; i++) {
        this.orbitalMuzzleFlashes[i] = Math.max(0, (this.orbitalMuzzleFlashes[i] ?? 0) - dt);
        const theta = this.orbitalAngle + (i * Math.PI * 2) / orbitalStacks;
        const ox = p.x + Math.cos(theta) * 44;
        const oy = p.y + Math.sin(theta) * 44;

        const nearestForAim = this.findNearestEnemy(ox, oy, 220);
        const desiredAng = nearestForAim
          ? Math.atan2(nearestForAim.y - oy, nearestForAim.x - ox)
          : theta + Math.PI * 0.5;
        this.orbitalAngles[i] = lerpAngle(this.orbitalAngles[i] ?? desiredAng, desiredAng, dt * 14);

        this.orbitalFireTimers[i] = (this.orbitalFireTimers[i] ?? 0.4) - dt;
        if (this.orbitalFireTimers[i] <= 0) {
          if (nearestForAim) {
            const ang = Math.atan2(nearestForAim.y - oy, nearestForAim.x - ox);
            const dmg = Math.max(10, Math.round(this.stats.damage * 0.58));
            this.orbitalAngles[i] = ang;
            this.orbitalMuzzleFlashes[i] = 0.055;
            this.fireDroneShot(ox, oy, ang, dmg, this.stats.armorPen * 0.6);
            this.orbitalFireTimers[i] = 0.52;
          } else {
            this.orbitalFireTimers[i] = 0.15;
          }
        }
      }
    }

    // 3. Cryo Grenade Launcher Perk
    const cryoStacks = this.perks.stacks.cryo_grenade ?? 0;
    if (cryoStacks > 0 && this.enemies.length > 0) {
      p.cryoTimer -= dt;
      if (p.cryoTimer <= 0) {
        const target = this.findNearestEnemy(p.x, p.y, 330);
        if (target) {
          const cooldown = Math.max(2.1, 4.5 - (cryoStacks - 1) * 0.75);
          p.cryoTimer = cooldown;
          this.mortars.push({
            id: this.nextEntityId++,
            kind: 'cryo',
            startX: p.x,
            startY: p.y,
            targetX: clamp(target.x + target.vx * 0.35, 30, ARENA_W - 30),
            targetY: clamp(target.y + target.vy * 0.35, 65, ARENA_H - 35),
            elapsed: 0,
            duration: 0.62,
            blastRadius: 58 + cryoStacks * 10,
            damage: Math.round((24 + this.wave * 6) * (1 + (cryoStacks - 1) * 0.45)),
            slowFactor: Math.max(0.28, 0.52 - (cryoStacks - 1) * 0.11),
          });
          soundEngine.playReloadStart();
        } else {
          p.cryoTimer = 0.4;
        }
      }
    }

    // 4. Tactical EMP Aura Perk (360° close-range stagger & damage pulse)
    const empStacks = this.perks.stacks.emp_shockwave ?? 0;
    if (empStacks > 0 && this.enemies.length > 0) {
      p.empTimer -= dt;
      if (p.empTimer <= 0) {
        const interval = Math.max(1.6, 2.8 - (empStacks - 1) * 0.45);
        p.empTimer = interval;

        const empRadius = 76 + empStacks * 14;
        const empDamage = Math.round(this.stats.damage * (0.65 + empStacks * 0.3));

        this.empPulses.push({
          x: p.x,
          y: p.y,
          radius: 10,
          maxRadius: empRadius,
          life: 0.38,
          maxLife: 0.38,
        });
        this.shockwaves.push({
          x: p.x,
          y: p.y,
          radius: 10,
          maxRadius: empRadius,
          color: '#5ce1ff',
          life: 0.38,
          maxLife: 0.38,
          lineWidth: 2.8,
        });
        this.spawnDynamicLight(p.x, p.y, 14, 0x5ce1ff, 34, 28, 0.32);
        soundEngine.playEmpPulse();
        this.addShake(2.2);

        const empSparkCount = this.saveData?.graphicsQuality === 'low' ? 10 : 24;
        for (let k = 0; k < empSparkCount; k++) {
          const a = (k / empSparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
          const spd = 125 + Math.random() * 115;
          const isHotCore = k % 3 === 0;
          this.pushParticle({
            x: p.x + Math.cos(a) * (10 + Math.random() * 8),
            y: p.y + Math.sin(a) * (10 + Math.random() * 8),
            z: 8 + Math.random() * 10,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            vz: 32 + Math.random() * 52,
            gravity: 145,
            bounce: 0.25,
            size: isHotCore ? 2.8 : 2.2,
            color: isHotCore ? '#ffffff' : '#78f2ff',
            alpha: 0.96,
            life: 0.22 + Math.random() * 0.14,
            maxLife: 0.36,
            drag: 3.2,
            kind: k % 2 === 0 ? 'spark' : 'cryo',
          });
        }

        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          const d2 = distSq(p.x, p.y, e.x, e.y);
          if (d2 <= (empRadius + e.radius) ** 2) {
            const d = Math.max(0.01, Math.sqrt(d2));
            const pushDist = e.kind === 'boss' ? 8 : e.kind === 'charger' ? 16 : 26;
            e.x = clamp(e.x + ((e.x - p.x) / d) * pushDist, e.radius + 8, ARENA_W - e.radius - 8);
            e.y = clamp(
              e.y + ((e.y - p.y) / d) * pushDist,
              52 + e.radius * 0.5,
              ARENA_H - e.radius - 10
            );
            e.slowTimer = Math.max(e.slowTimer, 1.1);
            e.slowFactor = Math.min(e.slowFactor, 0.55);
            e.hp -= empDamage;
            e.hitFlash = 0.1;
            this.spawnFloatingText(e.x, e.y - e.radius - 4, `EMP ${empDamage}`, '#5ce1ff', 10.5);
            if (e.hp <= 0) {
              this.killEnemy(i, false);
            }
          }
        }
      }
    }

    // 4b. Orbital Saw-Blades (blade_orbit)
    for (const [eid, cd] of this.bladeHitCooldowns) {
      if (cd - dt <= 0) {
        this.bladeHitCooldowns.delete(eid);
      } else {
        this.bladeHitCooldowns.set(eid, cd - dt);
      }
    }
    const bladeStacks = this.perks.stacks.blade_orbit ?? 0;
    this.orbitalBlades = [];
    if (bladeStacks > 0) {
      const bladeCount = bladeStacks + 1;
      const bladeRadius = 74;
      this.orbitalBladeAngle += dt * 4.2;
      const bladeDmg = Math.max(4, Math.round(this.stats.damage * 0.52));

      for (let b = 0; b < bladeCount; b++) {
        const theta = this.orbitalBladeAngle + (b * Math.PI * 2) / bladeCount;
        const bx = p.x + Math.cos(theta) * bladeRadius;
        const by = p.y + Math.sin(theta) * bladeRadius;
        this.orbitalBlades.push({
          x: bx,
          y: by,
          angle: theta + this.runTime * 11,
        });

        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (this.bladeHitCooldowns.has(e.id)) continue;
          const hitR = e.radius + 18;
          if (distSq(bx, by, e.x, e.y) <= hitR * hitR) {
            this.bladeHitCooldowns.set(e.id, 0.42);
            e.hp -= bladeDmg;
            e.hitFlash = 0.08;
            this.spawnSparks(e.x, e.y, '#c9df42', 5, bx - e.x, by - e.y);
            this.spawnFloatingText(e.x, e.y - e.radius - 4, `${bladeDmg}`, '#c9df42', 10.5);
            soundEngine.playEnemyHit(false);
            if (e.hp <= 0) {
              this.killEnemy(i, false);
            }
          }
        }
      }
    }

    // 4c. Orbital Thermite (meteor_strike)
    const meteorStacks = this.perks.stacks.meteor_strike ?? 0;
    if (meteorStacks > 0 && this.enemies.length > 0) {
      this.meteorTimer -= dt;
      if (this.meteorTimer <= 0) {
        this.meteorTimer = Math.max(2.2, 4.6 - meteorStacks * 0.65);

        // Pick densest enemy cluster
        let bestTarget = this.enemies[0];
        let bestScore = -1;
        const clusterR2 = 78 * 78;
        for (const cand of this.enemies) {
          let score = 0;
          for (const other of this.enemies) {
            if (distSq(cand.x, cand.y, other.x, other.y) <= clusterR2) {
              score += other.kind === 'boss' ? 3 : 1;
            }
          }
          if (score > bestScore) {
            bestScore = score;
            bestTarget = cand;
          }
        }

        this.meteors.push({
          x: clamp(bestTarget.x, 36, ARENA_W - 36),
          y: clamp(bestTarget.y, 70, ARENA_H - 40),
          elapsed: 0,
          fallDuration: 0.55,
          detonateDuration: 0.42,
          radius: 78,
          damage: Math.max(12, Math.round(this.stats.damage * 1.85)),
          detonated: false,
        });
      }
    }

    // 5. Equipped Cryo Core Module (passive chill aura slowing nearby hostiles)
    const cryoTier = this.stats.cryoModuleTier;
    if (cryoTier > 0 && this.enemies.length > 0) {
      const chillRadius = 95 + cryoTier * 16;
      const chillFactor = Math.max(0.5, 0.76 - cryoTier * 0.05);
      for (const e of this.enemies) {
        if (distSq(p.x, p.y, e.x, e.y) <= (chillRadius + e.radius) ** 2) {
          e.slowTimer = Math.max(e.slowTimer, 0.4);
          e.slowFactor = Math.min(e.slowFactor, chillFactor);
        }
      }
    }
  }

  private fireDroneShot(x: number, y: number, angle: number, damage: number, armorPen: number): void {
    const speed = this.getSupersonicSpeed('drone');
    const spread = (Math.random() - 0.5) * 0.048;
    const a = angle + spread;
    const mx = x + Math.cos(a) * 8;
    const my = y + Math.sin(a) * 8;

    const tracer = this.spawnTracerStreak(
      mx,
      my,
      mx + Math.cos(a) * 8,
      my + Math.sin(a) * 8,
      'drone',
      0.072,
      1.25
    );
    const smokeTrail = this.spawnSmokeTrail(
      mx,
      my,
      mx + Math.cos(a) * 8,
      my + Math.sin(a) * 8,
      'bullet',
      0.26
    );
    this.spawnDynamicLight(mx, my, 24, 0xffca66, 15, 13, 0.045);

    this.projectiles.push({
      id: this.nextEntityId++,
      fromPlayer: true,
      x: mx,
      y: my,
      prevX: mx,
      prevY: my,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      damage,
      armorPen,
      critChance: this.getEffectiveCritChance() * 0.5,
      critMult: 1.5,
      radius: 3.0,
      life: 0,
      maxLife: 310 / speed,
      weaponKind: 'drone',
      pierceLeft: 0,
      bouncesLeft: 0,
      hitIds: new Set<number>(),
      incendiaryStacks: 0,
      ignoreSandbagId: null,
      tracer,
      smokeTrail,
    });
  }

  private findNearestEnemy(x: number, y: number, maxRange: number, excludeIds?: Set<number>): Enemy | null {
    let best: Enemy | null = null;
    let bestD2 = maxRange * maxRange;
    for (const e of this.enemies) {
      if (excludeIds?.has(e.id)) continue;
      const d2 = distSq(x, y, e.x, e.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  private updateEnemies(dt: number): void {
    const p = this.player;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      // Cryo slow decay
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) {
          e.slowFactor = 1;
        }
      }

      // Thermite burn DoT
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        if (Math.random() < dt * 16) {
          this.pushParticle({
            x: e.x + (Math.random() - 0.5) * e.radius * 1.1,
            y: e.y + (Math.random() - 0.5) * e.radius * 1.1,
            z: 6 + Math.random() * 8,
            vx: (Math.random() - 0.5) * 18,
            vy: (Math.random() - 0.5) * 18,
            vz: 48 + Math.random() * 38,
            gravity: -15,
            bounce: 0,
            size: 2.0 + Math.random() * 1.4,
            color: Math.random() < 0.45 ? '#ffd24a' : '#ff7315',
            alpha: 0.92,
            life: 0.24 + Math.random() * 0.14,
            maxLife: 0.38,
            drag: 1.5,
            kind: 'spark',
          });
        }
        e.burnTickTimer -= dt;
        if (e.burnTickTimer <= 0) {
          e.burnTickTimer = 0.48;
          const burnDmg = Math.max(3, Math.round(e.burnDps));
          e.hp -= burnDmg;
          e.hitFlash = 0.06;
          this.spawnFloatingText(e.x + (Math.random() - 0.5) * 10, e.y - e.radius, `${burnDmg}`, '#d96e38', 10);
          this.pushParticle({
            x: e.x + (Math.random() - 0.5) * e.radius,
            y: e.y + (Math.random() - 0.5) * e.radius,
            z: 8,
            vx: (Math.random() - 0.5) * 24,
            vy: -18 + (Math.random() - 0.5) * 20,
            vz: 32 + Math.random() * 26,
            gravity: 35,
            bounce: 0,
            size: 2.6,
            color: '#ff7e2e',
            alpha: 0.85,
            life: 0.3,
            maxLife: 0.3,
            drag: 2,
            kind: 'spark',
          });
          if (e.hp <= 0) {
            this.killEnemy(i, false);
            continue;
          }
        }
      }

      // Crater terrain slow check
      let terrainSlow = 1.0;
      for (const obs of this.obstacles) {
        if (obs.kind === 'crater' && distSq(e.x, e.y, obs.x, obs.y) < obs.radius * obs.radius) {
          terrainSlow = 0.66;
          break;
        }
      }

      const effSpeed = e.speed * e.slowFactor * terrainSlow;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.max(0.001, Math.hypot(dx, dy));
      const dirX = dx / dist;
      const dirY = dy / dist;

      if (e.state === 'stunned') {
        e.stateTimer -= dt;
        e.vx *= 0.85;
        e.vy *= 0.85;
        if (e.stateTimer <= 0) {
          e.state = 'advance';
        }
      } else if (e.kind === 'swarmer') {
        if (e.state === 'lunge') {
          e.stateTimer -= dt;
          e.vx = e.chargeDirX * effSpeed * 2.15;
          e.vy = e.chargeDirY * effSpeed * 2.15;
          if (e.stateTimer <= 0) {
            e.state = 'advance';
            e.attackCooldown = 0.85;
          }
        } else {
          // Subtle organic perpendicular weave when > 50px away so packs spread naturally
          const weave = dist > 50 ? Math.sin(this.runTime * 3.2 + e.id * 1.7) * 0.28 : 0;
          const steerX = dirX - dirY * weave;
          const steerY = dirY + dirX * weave;
          const steerLen = Math.max(0.001, Math.hypot(steerX, steerY));
          e.vx = (steerX / steerLen) * effSpeed;
          e.vy = (steerY / steerLen) * effSpeed;
          e.angle = lerpAngle(e.angle, Math.atan2(e.vy, e.vx), dt * 9);
          if (dist < 48 && e.attackCooldown <= 0) {
            e.state = 'lunge';
            e.stateTimer = 0.22;
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
          }
        }
      } else if (e.kind === 'flanker') {
        // Skitter Strider: wide curved flanking arcs, periodically flipping strafe direction (~2.2s)
        const baseStrafe = e.id % 2 === 0 ? 1 : -1;
        const flipPeriod = Math.floor((this.runTime + (e.id % 7) * 0.31) / 2.2) % 2 === 0 ? 1 : -1;
        const strafeSign = baseStrafe * flipPeriod;
        const tanX = -dirY * strafeSign;
        const tanY = dirX * strafeSign;
        const radialWeight = dist > 34 ? 0.55 : 0.96;
        const tangentWeight = dist > 34 ? 0.68 : 0.18;
        const steerX = dirX * radialWeight + tanX * tangentWeight;
        const steerY = dirY * radialWeight + tanY * tangentWeight;
        const steerLen = Math.max(0.001, Math.hypot(steerX, steerY));
        e.vx = (steerX / steerLen) * effSpeed;
        e.vy = (steerY / steerLen) * effSpeed;
        e.angle = lerpAngle(e.angle, Math.atan2(e.vy, e.vx), dt * 11);
      } else if (e.kind === 'stalker') {
        // Shadow Leaper: erratic lateral zig-zag, crouch windup, then fast bounding leap over cover
        if (e.state === 'windup') {
          e.vx = 0;
          e.vy = 0;
          e.stateTimer -= dt;
          if (e.stateTimer > 0.15) {
            // Lock onto operator's flank during crouch
            const flankSign = e.id % 2 === 0 ? 1 : -1;
            const aimX = p.x + p.vx * 0.2 - dirY * flankSign * 14;
            const aimY = p.y + p.vy * 0.2 + dirX * flankSign * 14;
            const ldx = aimX - e.x;
            const ldy = aimY - e.y;
            const lDist = Math.max(0.001, Math.hypot(ldx, ldy));
            e.chargeDirX = ldx / lDist;
            e.chargeDirY = ldy / lDist;
            e.angle = lerpAngle(e.angle, Math.atan2(e.chargeDirY, e.chargeDirX), dt * 14);
          }
          if (e.stateTimer <= 0) {
            e.state = 'charging';
            e.stateTimer = 0.38;
            e.angle = Math.atan2(e.chargeDirY, e.chargeDirX);
          }
        } else if (e.state === 'charging') {
          const leapSpeed = 245 * e.slowFactor;
          e.vx = e.chargeDirX * leapSpeed;
          e.vy = e.chargeDirY * leapSpeed;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'advance';
            e.attackCooldown = 2.6;
          }
        } else {
          const zigzag = Math.sin(this.runTime * 5 + e.id) * 0.72;
          const steerX = dirX - dirY * zigzag;
          const steerY = dirY + dirX * zigzag;
          const steerLen = Math.max(0.001, Math.hypot(steerX, steerY));
          e.vx = (steerX / steerLen) * effSpeed;
          e.vy = (steerY / steerLen) * effSpeed;
          e.angle = lerpAngle(e.angle, Math.atan2(e.vy, e.vx), dt * 11);
          if (dist >= 75 && dist <= 185 && e.attackCooldown <= 0) {
            e.state = 'windup';
            e.stateTimer = 0.55;
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
            e.angle = Math.atan2(dirY, dirX);
          }
        }
      } else if (e.kind === 'spitter') {
        e.angle = lerpAngle(e.angle, Math.atan2(dy, dx), dt * 6);
        if (e.state === 'spit_windup') {
          e.vx = 0;
          e.vy = 0;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            // Launch telegraphed acid globule
            const leadX = clamp(p.x + p.vx * 0.42 + (Math.random() - 0.5) * 20, 26, ARENA_W - 26);
            const leadY = clamp(p.y + p.vy * 0.42 + (Math.random() - 0.5) * 20, 62, ARENA_H - 26);
            this.mortars.push({
              id: this.nextEntityId++,
              kind: 'acid',
              startX: e.x,
              startY: e.y,
              targetX: leadX,
              targetY: leadY,
              elapsed: 0,
              duration: 1.05,
              blastRadius: 30,
              damage: e.damage,
              slowFactor: 1,
            });
            e.state = 'advance';
            e.attackCooldown = 2.7 + Math.random() * 0.7;
          }
        } else if (dist > 225) {
          e.vx = dirX * effSpeed;
          e.vy = dirY * effSpeed;
        } else if (dist < 120) {
          // Keep artillery spacing
          e.vx = -dirX * effSpeed * 0.65;
          e.vy = -dirY * effSpeed * 0.65;
        } else {
          // Strafe slightly and prepare acid mortar
          e.vx = -dirY * effSpeed * 0.35;
          e.vy = dirX * effSpeed * 0.35;
          if (e.attackCooldown <= 0) {
            e.state = 'spit_windup';
            e.stateTimer = 0.45;
          }
        }
      } else if (e.kind === 'charger') {
        if (e.state === 'charge_telegraph') {
          e.vx = 0;
          e.vy = 0;
          e.stateTimer -= dt;
          // Track gently during early telegraph, lock in last 0.25s
          if (e.stateTimer > 0.25) {
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
            e.angle = Math.atan2(dirY, dirX);
          }
          if (e.stateTimer <= 0) {
            e.state = 'charging';
            e.stateTimer = 0.62;
          }
        } else if (e.state === 'charging') {
          const rushSpeed = 320 * e.slowFactor;
          e.vx = e.chargeDirX * rushSpeed;
          e.vy = e.chargeDirY * rushSpeed;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'advance';
            e.attackCooldown = 2.6;
          }
        } else {
          e.angle = lerpAngle(e.angle, Math.atan2(dy, dx), dt * 4.5);
          e.vx = dirX * effSpeed;
          e.vy = dirY * effSpeed;
          if (dist < 225 && dist > 62 && e.attackCooldown <= 0) {
            e.state = 'charge_telegraph';
            e.stateTimer = 0.75;
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
            e.angle = Math.atan2(dirY, dirX);
          }
        }
      } else if (e.kind === 'bomber') {
        // Bile Volatile: sprints aggressively toward player; detonates within 34px!
        const weave = dist > 90 ? Math.sin(this.runTime * 4.0 + e.id * 1.9) * 0.16 : 0;
        const steerX = dirX - dirY * weave;
        const steerY = dirY + dirX * weave;
        const steerLen = Math.max(0.001, Math.hypot(steerX, steerY));
        e.vx = (steerX / steerLen) * effSpeed;
        e.vy = (steerY / steerLen) * effSpeed;
        e.angle = lerpAngle(e.angle, Math.atan2(e.vy, e.vx), dt * 11);

        if (dist <= 34) {
          this.enemies.splice(i, 1);
          this.detonateBomber(e, false);
          this.emitHudSnapshot();
          continue;
        }
      } else if (e.kind === 'shielder') {
        // Carapace Bulwark: steady deliberate armored advance with slow turn rate so player can flank
        e.angle = lerpAngle(e.angle, Math.atan2(dy, dx), dt * 3.5);
        e.vx = dirX * effSpeed;
        e.vy = dirY * effSpeed;
      } else if (e.kind === 'wraith') {
        // Phase Ravager: medium-fast flanker that phase-blinks 75-95px diagonally every ~3.2s
        const strafeSign = e.id % 2 === 0 ? 1 : -1;
        const tanX = -dirY * strafeSign;
        const tanY = dirX * strafeSign;
        const steerX = dirX * 0.72 + tanX * 0.48;
        const steerY = dirY * 0.72 + tanY * 0.48;
        const steerLen = Math.max(0.001, Math.hypot(steerX, steerY));
        e.vx = (steerX / steerLen) * effSpeed;
        e.vy = (steerY / steerLen) * effSpeed;
        e.angle = lerpAngle(e.angle, Math.atan2(dy, dx), dt * 12);

        e.blinkCooldown -= dt;
        if (e.blinkCooldown <= 0 && dist > 62) {
          e.blinkCooldown = 3.0 + Math.random() * 0.5;
          const blinkDist = 75 + Math.random() * 20;
          const sideSign = Math.random() < 0.5 ? 1 : -1;
          const diagAng = Math.atan2(dy, dx) + sideSign * (0.58 + Math.random() * 0.42);
          let nx = clamp(e.x + Math.cos(diagAng) * blinkDist, e.radius + 14, ARENA_W - e.radius - 14);
          let ny = clamp(e.y + Math.sin(diagAng) * blinkDist, 62 + e.radius, ARENA_H - e.radius - 18);

          // Ensure destination doesn't land directly on top of player
          if (distSq(nx, ny, p.x, p.y) < 52 * 52) {
            const awayAng = Math.atan2(ny - p.y, nx - p.x);
            nx = clamp(p.x + Math.cos(awayAng) * 58, e.radius + 14, ARENA_W - e.radius - 14);
            ny = clamp(p.y + Math.sin(awayAng) * 58, 62 + e.radius, ARENA_H - e.radius - 18);
          }

          this.spawnPhaseBlinkFx(e.x, e.y, false);
          e.x = nx;
          e.y = ny;
          e.angle = Math.atan2(p.y - e.y, p.x - e.x);
          this.spawnPhaseBlinkFx(e.x, e.y, false);
        }
      } else if (e.kind === 'boss') {
        this.updateBossAI(e, dt, dx, dy, dist, dirX, dirY, effSpeed);
      }

      // Move enemy
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const actualSpeed = Math.hypot(e.vx, e.vy);
      e.legPhase += dt * (4 + actualSpeed * 0.14);

      // Soft separation between enemies
      for (let j = i - 1; j >= 0; j--) {
        const other = this.enemies[j];
        const sdx = e.x - other.x;
        const sdy = e.y - other.y;
        const minSep = e.radius + other.radius + 1;
        const d2 = sdx * sdx + sdy * sdy;
        if (d2 > 0.01 && d2 < minSep * minSep) {
          const d = Math.sqrt(d2);
          const push = (minSep - d) * 0.45;
          const nx = sdx / d;
          const ny = sdy / d;
          if (e.kind !== 'boss') {
            e.x += nx * push;
            e.y += ny * push;
          }
          if (other.kind !== 'boss') {
            other.x -= nx * push;
            other.y -= ny * push;
          }
        }
      }

      // Obstacle collisions for enemies (stalker bounds cleanly across cover mid-leap!)
      if (!(e.kind === 'stalker' && e.state === 'charging')) {
        for (const obs of this.obstacles) {
          if (obs.destroyed || obs.kind === 'crater') continue;
          const res = resolveCircleRect(e.x, e.y, e.radius, obs.x, obs.y, obs.w, obs.h);
          if (res.hit) {
            e.x = res.x;
            e.y = res.y;

            if (e.state === 'charging') {
              // Heavy ram into cover!
              this.damageObstacle(obs, e.kind === 'boss' ? 140 : 75);
              this.addShake(4.8);
              soundEngine.playEnemyHit(true);
              if (e.kind === 'charger') {
                e.state = 'stunned';
                e.stateTimer = 0.85;
                this.spawnFloatingText(e.x, e.y - e.radius - 6, 'STUNNED', '#cf9c3e', 10);
              }
            } else if (e.kind === 'swarmer' && obs.kind === 'sandbag') {
              // Swarmers slowly gnaw sandbags if pressed against them
              this.damageObstacle(obs, 14 * dt);
            }
          }
        }
      }

      // Arena clamping
      e.x = clamp(e.x, e.radius + 8, ARENA_W - e.radius - 8);
      e.y = clamp(e.y, 52 + e.radius * 0.5, ARENA_H - e.radius - 10);

      // Melee collision with operator
      const hitDist = e.radius + p.radius - 2;
      if (distSq(e.x, e.y, p.x, p.y) < hitDist * hitDist) {
        if (p.invulnTimer <= 0) {
          const dmg = e.state === 'charging' ? Math.round(e.damage * 1.25) : e.damage;
          this.damagePlayer(dmg);
          // Knockback push away from bug
          const kDist = Math.max(0.01, Math.hypot(p.x - e.x, p.y - e.y));
          p.x = clamp(p.x + ((p.x - e.x) / kDist) * 14, 18, ARENA_W - 18);
          p.y = clamp(p.y + ((p.y - e.y) / kDist) * 14, 58, ARENA_H - 22);
        }
      }
    }
  }

  private spawnPhaseBlinkFx(x: number, y: number, isBoss: boolean): void {
    const count = isBoss ? 18 : 11;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = (isBoss ? 85 : 58) + Math.random() * 95;
      const maxLife = 0.24 + Math.random() * 0.16;
      this.pushParticle({
        x: x + (Math.random() - 0.5) * (isBoss ? 18 : 8),
        y: y + (Math.random() - 0.5) * (isBoss ? 18 : 8),
        z: 10 + Math.random() * 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 40 + Math.random() * 65,
        gravity: 120,
        bounce: 0.15,
        size: isBoss ? 2.8 + Math.random() * 1.8 : 2.1 + Math.random() * 1.3,
        color: k % 2 === 0 ? '#b266ff' : '#55eeff',
        alpha: 0.96,
        life: maxLife,
        maxLife,
        drag: 3.4,
        kind: k % 3 === 0 ? 'cryo' : 'spark',
      });
    }
    this.spawnDynamicLight(x, y, 14, 0x9955ff, isBoss ? 38 : 24, isBoss ? 28 : 18, 0.22);
    this.shockwaves.push({
      x,
      y,
      radius: 6,
      maxRadius: isBoss ? 54 : 30,
      color: '#b266ff',
      life: 0.24,
      maxLife: 0.24,
      lineWidth: isBoss ? 2.6 : 1.8,
    });
  }

  private detonateBomber(e: Enemy, fromKill: boolean): void {
    const blastRadius = 72;
    const p = this.player;

    soundEngine.playEnemyDeath(true);
    this.addShake(fromKill ? 5.2 : 6.8);
    this.spawnDynamicLight(e.x, e.y, 14, 0xff6a1a, 42, 32, 0.36);

    this.shockwaves.push({
      x: e.x,
      y: e.y,
      radius: 8,
      maxRadius: blastRadius,
      color: '#ff7a22',
      life: 0.32,
      maxLife: 0.32,
      lineWidth: 3.0,
    });

    // Fiery orange sparks & scorch decal
    this.spawnSparks(e.x, e.y, '#ff6a1a', 18);
    this.spawnSparks(e.x, e.y, '#ffaa22', 10);
    this.spawnSmokePuffs(e.x, e.y, '#4a3022', 6, 12);

    this.addDecal({
      id: this.nextEntityId++,
      kind: 'scorch',
      x: e.x,
      y: e.y,
      radius: blastRadius * 0.58,
      angle: Math.random() * Math.PI * 2,
      alpha: 0.72,
      life: 16,
      maxLife: 16,
      seed: Math.random() * 1000,
    });

    // Leave a brief small acid/scorch hazard pool
    this.acidPools.push({
      id: this.nextEntityId++,
      x: e.x,
      y: e.y,
      radius: 26,
      life: 2.6,
      maxLife: 2.6,
      tickTimer: 0.42,
      damagePerTick: Math.max(4, Math.round(e.damage * 0.25)),
    });

    // Damage nearby destructible cover
    for (const obs of this.obstacles) {
      if (obs.destroyed || obs.kind === 'crater') continue;
      const res = resolveCircleRect(e.x, e.y, blastRadius * 0.75, obs.x, obs.y, obs.w, obs.h);
      if (res.hit) {
        this.damageObstacle(obs, 38);
      }
    }

    // Damage player if inside AoE blast
    if (distSq(e.x, e.y, p.x, p.y) <= (blastRadius + p.radius * 0.5) ** 2 && p.invulnTimer <= 0) {
      this.damagePlayer(e.damage);
    }

    // Chain-reaction AoE damage to nearby aliens!
    const chainDmg = Math.round(e.damage * (fromKill ? 1.45 : 0.9));
    for (let j = this.enemies.length - 1; j >= 0; j--) {
      const other = this.enemies[j];
      if (!other) continue;
      if (distSq(e.x, e.y, other.x, other.y) <= (blastRadius + other.radius) ** 2) {
        other.hp -= chainDmg;
        other.hitFlash = 0.12;
        this.spawnFloatingText(
          other.x,
          other.y - other.radius - 5,
          `BLAST ${chainDmg}`,
          '#ff8c2e',
          11
        );
        if (other.hp <= 0) {
          this.killEnemy(j, false);
        }
      }
    }
  }

  private updateBossAI(
    e: Enemy,
    dt: number,
    dx: number,
    dy: number,
    dist: number,
    dirX: number,
    dirY: number,
    effSpeed: number
  ): void {
    const p = this.player;
    const variant = e.bossVariant ?? 0;

    // Variant 2 (PHASE OVERLORD): Periodic psionic phase-blink across upper/mid arena every ~5.5s
    if (variant === 2 && e.state === 'advance') {
      e.blinkCooldown -= dt;
      if (e.blinkCooldown <= 0) {
        e.blinkCooldown = 5.4 + Math.random() * 0.6;
        let destX = 64 + Math.random() * (ARENA_W - 128);
        let destY = 105 + Math.random() * 235;
        // Prefer opposite horizontal half from current position for dramatic repositioning
        if (Math.abs(destX - e.x) < 75) {
          destX = e.x < ARENA_W * 0.5 ? ARENA_W - 82 - Math.random() * 45 : 82 + Math.random() * 45;
        }
        if (distSq(destX, destY, p.x, p.y) < 110 * 110) {
          destY = Math.max(96, destY - 95);
        }
        this.spawnPhaseBlinkFx(e.x, e.y, true);
        e.x = clamp(destX, e.radius + 14, ARENA_W - e.radius - 14);
        e.y = clamp(destY, 82, ARENA_H * 0.56);
        e.angle = Math.atan2(p.y - e.y, p.x - e.x);
        this.spawnPhaseBlinkFx(e.x, e.y, true);
        soundEngine.playEmpPulse();
      }
    }

    if (e.state === 'boss_barrage') {
      e.vx = 0;
      e.vy = 0;
      e.angle = lerpAngle(e.angle, Math.atan2(dy, dx), dt * 4);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        if (variant === 2) {
          // PHASE OVERLORD: 3-way fan volley of acid/plasma mortars!
          const baseAng = Math.atan2(p.y - e.y, p.x - e.x);
          const aimDist = clamp(dist, 95, 290);
          for (const fanOffset of [-0.46, 0, 0.46]) {
            const a = baseAng + fanOffset;
            const tx = clamp(e.x + Math.cos(a) * aimDist, 32, ARENA_W - 32);
            const ty = clamp(e.y + Math.sin(a) * aimDist, 75, ARENA_H - 34);
            this.mortars.push({
              id: this.nextEntityId++,
              kind: 'acid',
              startX: e.x,
              startY: e.y,
              targetX: tx,
              targetY: ty,
              elapsed: 0,
              duration: 1.05,
              blastRadius: 34,
              damage: Math.round(e.damage * 0.85),
              slowFactor: 1,
            });
          }
          e.bossShotsLeft -= 1;
          if (e.bossShotsLeft <= 0) {
            e.state = 'advance';
            e.attackCooldown = 2.2;
          } else {
            e.stateTimer = 0.65;
          }
        } else {
          // HIVE MATRIARCH: Acid mortar ring barrage
          const spreadAngle = Math.random() * Math.PI * 2;
          const spreadRad = e.bossShotsLeft === 1 ? 14 : 28 + Math.random() * 44;
          const tx = clamp(p.x + Math.cos(spreadAngle) * spreadRad, 32, ARENA_W - 32);
          const ty = clamp(p.y + Math.sin(spreadAngle) * spreadRad, 75, ARENA_H - 34);
          this.mortars.push({
            id: this.nextEntityId++,
            kind: 'acid',
            startX: e.x,
            startY: e.y,
            targetX: tx,
            targetY: ty,
            elapsed: 0,
            duration: 1.15,
            blastRadius: 34,
            damage: Math.round(e.damage * 0.85),
            slowFactor: 1,
          });
          e.bossShotsLeft -= 1;
          if (e.bossShotsLeft <= 0) {
            e.state = 'advance';
            e.attackCooldown = 2.4;
          } else {
            e.stateTimer = 0.28;
          }
        }
      }
    } else if (e.state === 'charge_telegraph') {
      e.vx = 0;
      e.vy = 0;
      e.stateTimer -= dt;
      if (e.stateTimer > 0.26) {
        e.chargeDirX = dirX;
        e.chargeDirY = dirY;
        e.angle = Math.atan2(dirY, dirX);
      }
      if (e.stateTimer <= 0) {
        e.state = 'charging';
        e.stateTimer = variant === 1 ? 0.62 : 0.68;
      }
    } else if (e.state === 'charging') {
      const rush = (variant === 1 ? 285 : 245) * e.slowFactor;
      e.vx = e.chargeDirX * rush;
      e.vy = e.chargeDirY * rush;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        // Boss Ground Slam shockwave!
        const slamRadius = variant === 1 ? 106 : 96;
        this.addShake(variant === 1 ? 8.8 : 7.5);
        soundEngine.playEnemyDeath(false);
        this.spawnDynamicLight(
          e.x,
          e.y,
          14,
          variant === 1 ? 0xff4422 : 0xff9b38,
          variant === 1 ? 40 : 34,
          28,
          0.3
        );
        this.spawnDebrisBurst(e.x, e.y, variant === 1 ? '#8a3a2e' : '#6e6a5c', variant === 1 ? 14 : 10);
        if (variant === 1) {
          this.spawnSparks(e.x, e.y, '#ff5522', 12);
        }
        this.shockwaves.push({
          x: e.x,
          y: e.y,
          radius: 16,
          maxRadius: slamRadius,
          color: variant === 1 ? '#ff4a2e' : '#cf9c3e',
          life: 0.38,
          maxLife: 0.38,
          lineWidth: variant === 1 ? 3.8 : 3.0,
        });
        if (distSq(e.x, e.y, p.x, p.y) < (slamRadius - 4) ** 2 && p.invulnTimer <= 0) {
          this.damagePlayer(Math.round(e.damage * (variant === 1 ? 1.25 : 1.15)));
        }

        // APEX JUGGERNAUT: Chain into 2nd bull-charge if charges remain!
        if (variant === 1 && e.bossChargesLeft > 1) {
          e.bossChargesLeft -= 1;
          e.state = 'charge_telegraph';
          e.stateTimer = 0.54;
          e.chargeDirX = dirX;
          e.chargeDirY = dirY;
          e.angle = Math.atan2(dirY, dirX);
        } else {
          e.bossChargesLeft = 0;
          e.state = 'advance';
          e.attackCooldown = variant === 1 ? 2.3 : 2.6;
        }
      }
    } else if (e.state === 'boss_spawn') {
      e.vx = 0;
      e.vy = 0;
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        if (variant === 1) {
          // APEX JUGGERNAUT summons shielder + bomber escorts
          const escortKinds: EnemyKind[] =
            this.enemies.length < 14 ? ['shielder', 'bomber'] : ['bomber'];
          for (let k = 0; k < escortKinds.length; k++) {
            const a = e.angle + (k === 0 ? -0.9 : 0.9);
            const sx = clamp(e.x + Math.cos(a) * 44, 26, ARENA_W - 26);
            const sy = clamp(e.y + Math.sin(a) * 44, 65, ARENA_H - 26);
            this.spawnEnemy(escortKinds[k], sx, sy);
            this.waveEnemiesTotal += 1;
          }
        } else if (variant === 2) {
          // PHASE OVERLORD summons wraith escorts
          const spawnCount = this.enemies.length < 15 ? 2 : 1;
          for (let k = 0; k < spawnCount; k++) {
            const a = e.angle + (k === 0 ? -1.1 : 1.1);
            const sx = clamp(e.x + Math.cos(a) * 44, 26, ARENA_W - 26);
            const sy = clamp(e.y + Math.sin(a) * 44, 65, ARENA_H - 26);
            this.spawnEnemy('wraith', sx, sy);
            this.spawnPhaseBlinkFx(sx, sy, false);
            this.waveEnemiesTotal += 1;
          }
        } else {
          // HIVE MATRIARCH summons swarmer brood
          const spawnCount = this.enemies.length < 16 ? 3 : 2;
          for (let k = 0; k < spawnCount; k++) {
            const a = e.angle + Math.PI + (k - 1) * 0.7;
            const sx = clamp(e.x + Math.cos(a) * 38, 26, ARENA_W - 26);
            const sy = clamp(e.y + Math.sin(a) * 38, 65, ARENA_H - 26);
            this.spawnEnemy('swarmer', sx, sy);
            this.waveEnemiesTotal += 1;
          }
        }
        soundEngine.playAcidSplash();
        e.state = 'advance';
        e.attackCooldown = 1.95;
      }
    } else {
      e.angle = lerpAngle(e.angle, Math.atan2(dy, dx), dt * 3.2);
      // Boss advances toward player (Phase Overlord maintains mid-range artillery spacing)
      if (variant === 2 && dist < 175) {
        e.vx = -dirY * effSpeed * 0.75;
        e.vy = dirX * effSpeed * 0.75;
      } else {
        e.vx = dirX * effSpeed;
        e.vy = dirY * effSpeed;
      }

      if (e.attackCooldown <= 0) {
        const pattern = e.bossPatternIdx % 3;
        e.bossPatternIdx += 1;

        if (variant === 1) {
          // APEX JUGGERNAUT: Chained double bull-charges + shielder/bomber summons
          if (pattern === 0 || pattern === 1) {
            e.state = 'charge_telegraph';
            e.stateTimer = 0.72;
            e.bossChargesLeft = 2;
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
            e.angle = Math.atan2(dirY, dirX);
          } else {
            e.state = 'boss_spawn';
            e.stateTimer = 0.55;
          }
        } else if (variant === 2) {
          // PHASE OVERLORD: 3-way fan mortar volleys + wraith summons
          if (pattern === 0 || pattern === 1) {
            e.state = 'boss_barrage';
            e.bossShotsLeft = this.wave >= 15 ? 2 : 1;
            e.stateTimer = 0.28;
          } else {
            e.state = 'boss_spawn';
            e.stateTimer = 0.52;
          }
        } else {
          // HIVE MATRIARCH: Acid Barrage -> Charge Slam -> Swarmer Spawn
          if (pattern === 0) {
            e.state = 'boss_barrage';
            e.bossShotsLeft = 3 + Math.min(3, Math.floor(this.wave / 5));
            e.stateTimer = 0.22;
          } else if (pattern === 1 && dist < 340) {
            e.state = 'charge_telegraph';
            e.stateTimer = 0.78;
            e.bossChargesLeft = 1;
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
            e.angle = Math.atan2(dirY, dirX);
          } else {
            e.state = 'boss_spawn';
            e.stateTimer = 0.55;
          }
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      const segX0 = proj.x;
      const segY0 = proj.y;
      const segX1 = proj.x + proj.vx * dt;
      const segY1 = proj.y + proj.vy * dt;

      proj.prevX = segX0;
      proj.prevY = segY0;
      proj.x = segX1;
      proj.y = segY1;
      proj.life += dt;

      // 1. Find closest swept obstacle intersection along (segX0, segY0) -> (segX1, segY1)
      let bestObs: Obstacle | null = null;
      let bestObsT = Infinity;

      for (const obs of this.obstacles) {
        if (obs.destroyed || obs.kind === 'crater') continue;
        if (obs.kind === 'sandbag' && proj.ignoreSandbagId === obs.id) continue;

        const tHit = segmentIntersectsRect(
          segX0,
          segY0,
          segX1,
          segY1,
          obs.x,
          obs.y,
          obs.w,
          obs.h
        );
        if (tHit !== null && tHit < bestObsT) {
          bestObsT = tHit;
          bestObs = obs;
        }
      }

      // 2. Collect swept enemy intersections closer than the obstacle (anti-tunneling)
      let consumed = false;
      let ricocheted = false;

      if (proj.fromPlayer) {
        const enemyHits: { enemy: Enemy; t: number }[] = [];

        for (let j = 0; j < this.enemies.length; j++) {
          const e = this.enemies[j];
          if (proj.hitIds.has(e.id)) continue;

          const hitR = e.radius + Math.max(3, proj.radius);
          const tEnemy = segmentIntersectsCircle(segX0, segY0, segX1, segY1, e.x, e.y, hitR);
          if (tEnemy !== null && tEnemy <= bestObsT) {
            enemyHits.push({ enemy: e, t: tEnemy });
          }
        }

        if (enemyHits.length > 1) {
          enemyHits.sort((a, b) => a.t - b.t);
        }

        for (const hit of enemyHits) {
          const e = hit.enemy;
          const idx = this.enemies.indexOf(e);
          if (idx === -1) continue;

          const hx = segX0 + (segX1 - segX0) * hit.t;
          const hy = segY0 + (segY1 - segY0) * hit.t;
          proj.x = hx;
          proj.y = hy;
          proj.hitIds.add(e.id);

          this.extendProjectileTrails(proj, hx, hy, false);
          this.resolveBulletEnemyHit(proj, e, idx);

          if (proj.pierceLeft > 0) {
            proj.pierceLeft -= 1;
            proj.damage = Math.round(proj.damage * 0.85);
          } else if (proj.bouncesLeft > 0) {
            // Hollow-Point Ricochet perk
            const nextTarget = this.findNearestEnemy(hx, hy, 135, proj.hitIds);
            if (nextTarget) {
              this.finalizeProjectileTrails(proj, hx, hy);
              proj.bouncesLeft -= 1;
              proj.damage = Math.max(4, Math.round(proj.damage * 0.65));
              const speed = Math.hypot(proj.vx, proj.vy);
              const ang = Math.atan2(nextTarget.y - hy, nextTarget.x - hx);
              proj.x = hx;
              proj.y = hy;
              proj.prevX = hx;
              proj.prevY = hy;
              proj.vx = Math.cos(ang) * speed;
              proj.vy = Math.sin(ang) * speed;
              proj.life = Math.min(proj.life, proj.maxLife - Math.max(0.08, 170 / speed));

              // Start dedicated ricochet tracer & vapor smoke trail
              proj.tracer = this.spawnTracerStreak(
                hx,
                hy,
                hx + Math.cos(ang) * 8,
                hy + Math.sin(ang) * 8,
                'ricochet',
                0.095,
                1.5
              );
              proj.smokeTrail = this.spawnSmokeTrail(
                hx,
                hy,
                hx + Math.cos(ang) * 8,
                hy + Math.sin(ang) * 8,
                'bullet',
                0.28
              );
              this.spawnSparks(hx, hy, '#ffcf70', 5, -proj.vx, -proj.vy);
              this.spawnDynamicLight(hx, hy, 12, 0xffbd4a, 16, 12, 0.055);
              ricocheted = true;
            } else {
              consumed = true;
            }
            break;
          } else {
            consumed = true;
            break;
          }
        }
      }

      if (consumed) {
        this.finalizeProjectileTrails(proj, proj.x, proj.y);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (ricocheted) {
        continue;
      }

      // 3. Resolve obstacle impact if bullet was not consumed before reaching cover
      if (bestObs !== null) {
        const hx = segX0 + (segX1 - segX0) * bestObsT;
        const hy = segY0 + (segY1 - segY0) * bestObsT;
        this.finalizeProjectileTrails(proj, hx, hy);
        this.damageObstacle(bestObs, proj.damage * 0.45);
        this.spawnCoverImpactFx(hx, hy, bestObs.kind, proj.vx, proj.vy, proj.weaponKind === 'railgun');
        this.projectiles.splice(i, 1);
        continue;
      }

      // 4. Bullet flew cleanly across full segment
      proj.x = segX1;
      proj.y = segY1;
      this.extendProjectileTrails(proj, segX1, segY1, true);

      if (
        proj.life >= proj.maxLife ||
        proj.x < -12 ||
        proj.x > ARENA_W + 12 ||
        proj.y < 28 ||
        proj.y > ARENA_H + 12
      ) {
        this.finalizeProjectileTrails(proj, segX1, segY1);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private extendProjectileTrails(proj: Projectile, x: number, y: number, keepAlive: boolean): void {
    const invSpd = 1 / Math.max(0.01, Math.hypot(proj.vx, proj.vy));
    const dirX = proj.vx * invSpd;
    const dirY = proj.vy * invSpd;

    if (proj.tracer) {
      const len = Math.hypot(x - proj.tracer.x0, y - proj.tracer.y0);
      proj.tracer.x1 = len < 4 ? proj.tracer.x0 + dirX * 8 : x;
      proj.tracer.y1 = len < 4 ? proj.tracer.y0 + dirY * 8 : y;
      if (keepAlive) {
        proj.tracer.life = proj.tracer.maxLife;
      }
    }
    if (proj.smokeTrail) {
      const len = Math.hypot(x - proj.smokeTrail.x0, y - proj.smokeTrail.y0);
      proj.smokeTrail.x1 = len < 4 ? proj.smokeTrail.x0 + dirX * 8 : x;
      proj.smokeTrail.y1 = len < 4 ? proj.smokeTrail.y0 + dirY * 8 : y;
      if (keepAlive) {
        proj.smokeTrail.life = proj.smokeTrail.maxLife;
      }
    }
  }

  private finalizeProjectileTrails(proj: Projectile, x: number, y: number): void {
    const invSpd = 1 / Math.max(0.01, Math.hypot(proj.vx, proj.vy));
    const dirX = proj.vx * invSpd;
    const dirY = proj.vy * invSpd;

    if (proj.tracer) {
      const len = Math.hypot(x - proj.tracer.x0, y - proj.tracer.y0);
      proj.tracer.x1 = len < 4 ? proj.tracer.x0 + dirX * 8 : x;
      proj.tracer.y1 = len < 4 ? proj.tracer.y0 + dirY * 8 : y;
      proj.tracer.active = false;
      proj.tracer = null;
    }
    if (proj.smokeTrail) {
      const len = Math.hypot(x - proj.smokeTrail.x0, y - proj.smokeTrail.y0);
      proj.smokeTrail.x1 = len < 4 ? proj.smokeTrail.x0 + dirX * 8 : x;
      proj.smokeTrail.y1 = len < 4 ? proj.smokeTrail.y0 + dirY * 8 : y;
      proj.smokeTrail.active = false;
      proj.smokeTrail = null;
    }
  }

  private resolveBulletEnemyHit(proj: Projectile, e: Enemy, enemyIndex: number): void {
    const bulletSpeed = Math.max(0.01, Math.hypot(proj.vx, proj.vy));
    // Direction from enemy toward incoming bullet source
    const incomingX = -proj.vx / bulletSpeed;
    const incomingY = -proj.vy / bulletSpeed;
    const facingX = Math.cos(e.angle);
    const facingY = Math.sin(e.angle);
    const frontDot = incomingX * facingX + incomingY * facingY;

    let finalDamage = proj.damage;
    let isArmoredDeflect = false;
    let isArmorPen = false;
    let isWeakpoint = false;

    // Armored Charger frontal shield check (±55° => cos(55°) ≈ 0.5736)
    if (e.kind === 'charger' && frontDot > 0.5736) {
      const armorMitigation = 0.78 * (1 - proj.armorPen);
      finalDamage = Math.max(2, Math.round(finalDamage * (1 - armorMitigation)));
      if (proj.armorPen < 0.5) {
        isArmoredDeflect = true;
      } else {
        isArmorPen = true;
      }
    } else if (e.kind === 'shielder' && frontDot > 0.4226) {
      // Carapace Bulwark frontal tower shield (±65° => cos(65°) ≈ 0.4226)
      if (proj.armorPen < 0.45) {
        finalDamage = Math.max(2, Math.round(finalDamage * 0.5));
        isArmoredDeflect = true;
      } else {
        isArmorPen = true;
      }
    }

    if (e.armor > 0 && !isArmoredDeflect) {
      const flatMit = Math.round(e.armor * (1 - proj.armorPen) * 0.5);
      finalDamage = Math.max(2, finalDamage - flatMit);
    }

    // Brood Mother dorsal/rear weak point check (1.75x damage)
    if (e.kind === 'boss') {
      const wpX = e.x - facingX * (e.radius * 0.52);
      const wpY = e.y - facingY * (e.radius * 0.52);
      const hitRearSac = distSq(proj.x, proj.y, wpX, wpY) < 19 * 19;
      if (hitRearSac || frontDot < -0.25) {
        finalDamage = Math.round(finalDamage * 1.75);
        isWeakpoint = true;
      }
    }

    // Critical hit roll (skipped on heavy armor deflect)
    const isCrit = !isArmoredDeflect && Math.random() < proj.critChance;
    if (isCrit) {
      finalDamage = Math.round(finalDamage * proj.critMult);
    }

    e.hp -= finalDamage;
    e.hitFlash = 0.085;

    // Shotgun stagger knockback on smaller bugs
    if (proj.weaponKind === 'shotgun' && e.kind !== 'boss') {
      const push = e.kind === 'charger' ? 2.5 : 7.5;
      e.x += (proj.vx / bulletSpeed) * push;
      e.y += (proj.vy / bulletSpeed) * push;
    }

    // Incendiary tracers thermal ignition
    if (proj.incendiaryStacks > 0) {
      e.burnTimer = 3.0;
      e.burnTickTimer = Math.min(e.burnTickTimer || 0.25, 0.35);
      e.burnDps = Math.max(
        e.burnDps,
        this.stats.damage * (0.16 + proj.incendiaryStacks * 0.11)
      );
    }

    // Hit audio, 3D sparks/ichor particles, dynamic lights, decals & floating combat feedback
    if (isArmoredDeflect) {
      const isShielderBlock = e.kind === 'shielder';
      soundEngine.playEnemyHit(true);
      this.spawnSparks(
        proj.x,
        proj.y,
        isShielderBlock ? '#66d8ff' : '#ffcf88',
        8,
        incomingX,
        incomingY
      );
      this.spawnSmokePuffs(proj.x, proj.y, isShielderBlock ? '#7ab8cc' : '#9ea5ab', 2, 11);
      this.spawnDynamicLight(
        proj.x,
        proj.y,
        12,
        isShielderBlock ? 0x55ccff : 0xffc05c,
        isShielderBlock ? 22 : 18,
        14,
        0.065
      );
      this.spawnFloatingText(
        e.x,
        e.y - e.radius - 4,
        `ARMOR ${finalDamage}`,
        isShielderBlock ? '#66d8ff' : '#8b99a3',
        10
      );
    } else if (isArmorPen) {
      soundEngine.playEnemyHit(false);
      this.spawnSparks(
        proj.x,
        proj.y,
        proj.weaponKind === 'railgun' ? '#9beeff' : '#ffb84d',
        8,
        incomingX,
        incomingY
      );
      this.spawnIchorBurst(proj.x, proj.y, 4, -incomingX, -incomingY);
      this.spawnDynamicLight(
        proj.x,
        proj.y,
        12,
        proj.weaponKind === 'railgun' ? 0x82e6ff : 0xffa838,
        22,
        15,
        0.07
      );
      this.spawnFloatingText(e.x, e.y - e.radius - 5, `PEN! ${finalDamage}`, '#e3a544', 11.5);
    } else if (isWeakpoint) {
      soundEngine.playEnemyHit(false);
      this.spawnIchorBurst(proj.x, proj.y, 7, -incomingX, -incomingY);
      this.addDecal({
        id: this.nextEntityId++,
        kind: 'ichor',
        x: proj.x + (Math.random() - 0.5) * 8,
        y: proj.y + (Math.random() - 0.5) * 8,
        radius: 6 + Math.random() * 4,
        angle: Math.random() * Math.PI * 2,
        alpha: 0.62,
        life: 14,
        maxLife: 14,
        seed: Math.random() * 1000,
      });
      if (proj.weaponKind === 'railgun') {
        this.spawnSparks(proj.x, proj.y, '#9beeff', 7, -incomingX, -incomingY);
        this.spawnDynamicLight(proj.x, proj.y, 12, 0x82e6ff, 22, 16, 0.075);
      }
      if (isCrit && (proj.weaponKind === 'sniper' || proj.weaponKind === 'railgun')) {
        this.hitStopTimer = Math.min(0.036, Math.max(this.hitStopTimer, 0.028));
      }
      this.spawnFloatingText(
        e.x,
        e.y - e.radius - 6,
        isCrit ? `CRIT ${finalDamage}!` : `WEAK ${finalDamage}`,
        isCrit ? '#ffd966' : '#e8b146',
        isCrit ? 14 : 12.5,
        isCrit
      );
    } else if (isCrit) {
      soundEngine.playEnemyHit(false);
      this.spawnIchorBurst(proj.x, proj.y, 6, -incomingX, -incomingY);
      this.addDecal({
        id: this.nextEntityId++,
        kind: 'ichor',
        x: proj.x + (Math.random() - 0.5) * 8,
        y: proj.y + (Math.random() - 0.5) * 8,
        radius: 5 + Math.random() * 3.5,
        angle: Math.random() * Math.PI * 2,
        alpha: 0.55,
        life: 13,
        maxLife: 13,
        seed: Math.random() * 1000,
      });
      if (proj.weaponKind === 'railgun') {
        this.spawnSparks(proj.x, proj.y, '#9beeff', 6, -incomingX, -incomingY);
        this.spawnDynamicLight(proj.x, proj.y, 12, 0x82e6ff, 20, 14, 0.07);
      }
      if (proj.weaponKind === 'sniper' || proj.weaponKind === 'railgun') {
        this.hitStopTimer = Math.min(0.036, Math.max(this.hitStopTimer, 0.028));
      }
      this.spawnFloatingText(e.x, e.y - e.radius - 5, `${finalDamage}!`, '#ffd966', 14, true);
    } else {
      soundEngine.playEnemyHit(false);
      this.spawnIchorBurst(proj.x, proj.y, 4, -incomingX, -incomingY);
      if (Math.random() < 0.45) {
        this.addDecal({
          id: this.nextEntityId++,
          kind: 'ichor',
          x: proj.x + (Math.random() - 0.5) * 6,
          y: proj.y + (Math.random() - 0.5) * 6,
          radius: 3.5 + Math.random() * 3,
          angle: Math.random() * Math.PI * 2,
          alpha: 0.45,
          life: 12,
          maxLife: 12,
          seed: Math.random() * 1000,
        });
      }
      if (proj.weaponKind === 'railgun') {
        this.spawnSparks(proj.x, proj.y, '#9beeff', 5, -incomingX, -incomingY);
        this.spawnDynamicLight(proj.x, proj.y, 12, 0x82e6ff, 18, 14, 0.065);
      }
      this.spawnFloatingText(e.x, e.y - e.radius - 4, `${finalDamage}`, '#d6d3c9', 10.5);
    }

    const ex = e.x;
    const ey = e.y;
    const eid = e.id;

    if (e.hp <= 0) {
      this.killEnemy(enemyIndex, isCrit || isWeakpoint);
    }

    if ((this.perks.stacks.chain_tesla ?? 0) > 0) {
      this.triggerTeslaChainFromPoint(ex, ey, eid, this.stats.damage);
    }
  }

  private triggerTeslaChainFromPoint(
    originX: number,
    originY: number,
    excludeEnemyId: number,
    baseWeaponDamage: number
  ): void {
    const teslaStacks = this.perks.stacks.chain_tesla ?? 0;
    if (teslaStacks <= 0 || this.enemies.length === 0) return;

    const maxChains = 1 + teslaStacks;
    const rangeSq = 155 * 155;
    const arcDamage = Math.max(3, Math.round(baseWeaponDamage * 0.58));
    const hitIds = new Set<number>();
    if (excludeEnemyId >= 0) hitIds.add(excludeEnemyId);

    let currX = originX;
    let currY = originY;

    for (let c = 0; c < maxChains; c++) {
      let bestIdx = -1;
      let bestDist2 = rangeSq;

      for (let i = 0; i < this.enemies.length; i++) {
        const cand = this.enemies[i];
        if (hitIds.has(cand.id) || cand.hp <= 0) continue;
        const d2 = distSq(currX, currY, cand.x, cand.y);
        if (d2 <= bestDist2) {
          bestDist2 = d2;
          bestIdx = i;
        }
      }

      if (bestIdx === -1) break;
      const target = this.enemies[bestIdx];
      hitIds.add(target.id);

      this.lightningBolts.push({
        x0: currX,
        y0: currY,
        x1: target.x,
        y1: target.y,
        life: 0.16,
        maxLife: 0.16,
      });

      currX = target.x;
      currY = target.y;

      target.hp -= arcDamage;
      target.hitFlash = 0.1;
      if (target.kind !== 'boss') {
        target.state = 'stunned';
        target.stateTimer = Math.max(target.stateTimer, 0.15);
      }

      this.spawnSparks(target.x, target.y, '#66f0ff', 5, 0, 0);
      this.spawnDynamicLight(target.x, target.y, 12, 0x66f0ff, 20, 16, 0.08);
      this.spawnFloatingText(target.x, target.y - target.radius - 5, `${arcDamage}`, '#66f0ff', 10.5);

      if (target.hp <= 0) {
        const liveIdx = this.enemies.indexOf(target);
        if (liveIdx !== -1) {
          this.killEnemy(liveIdx, false);
        }
      }
    }
  }

  private killEnemy(index: number, wasCritKill: boolean): void {
    const e = this.enemies[index];
    this.enemies.splice(index, 1);

    const isBoss = e.kind === 'boss';
    soundEngine.playEnemyDeath(isBoss);

    this.totalKills += 1;
    this.killsInWave += 1;
    this.creditsEarnedRun += e.creditValue;
    this.creditsInWave += e.creditValue;

    // Tech Parts salvage on kill (+1-2 normal, +6 boss)
    const partsDrop = isBoss
      ? 6
      : e.kind === 'charger' || e.kind === 'shielder'
        ? 2
        : e.kind === 'spitter' || e.kind === 'stalker' || e.kind === 'wraith' || e.kind === 'bomber'
          ? Math.random() < 0.6 ? 2 : 1
          : e.kind === 'flanker'
            ? Math.random() < 0.48 ? 2 : 1
            : Math.random() < 0.35 ? 2 : 1;
    this.partsEarnedRun += partsDrop;
    this.partsInWave += partsDrop;

    // Bio-Siphon Nanites (Vampiric Siphon perk)
    const vampStacks = this.perks.stacks.vampiric_siphon ?? 0;
    if (vampStacks > 0 && Math.random() < 0.18 * vampStacks) {
      this.healPlayer(3);
    }

    // Shrapnel Nova (plasma_nova perk)
    const novaStacks = this.perks.stacks.plasma_nova ?? 0;
    if (novaStacks > 0) {
      const novaRadius = 65 + novaStacks * 15;
      const novaDmg = Math.max(5, Math.round(0.55 * this.stats.damage * novaStacks));
      this.spawnSparks(e.x, e.y, '#ff6e24', 14, 0, 0);
      this.spawnSparks(e.x, e.y, '#ffd166', 8, 0, 0);
      this.spawnDynamicLight(e.x, e.y, 12, 0xff7b29, 26, 22, 0.22);

      for (let j = this.enemies.length - 1; j >= 0; j--) {
        if (j >= this.enemies.length) continue;
        const other = this.enemies[j];
        const hitR = novaRadius + other.radius * 0.4;
        if (distSq(e.x, e.y, other.x, other.y) <= hitR * hitR) {
          other.hp -= novaDmg;
          other.hitFlash = 0.1;
          this.spawnFloatingText(other.x, other.y - other.radius - 4, `${novaDmg}`, '#ff9442', 11);
          if (other.hp <= 0) {
            this.killEnemy(j, false);
          }
        }
      }
    }

    // Brief hit-stop on critical kills or boss elimination
    if (isBoss) {
      this.hitStopTimer = 0.036;
      this.addShake(11);
      this.spawnDynamicLight(e.x, e.y, 18, 0xffaa38, 42, 32, 0.42);
      this.shockwaves.push({
        x: e.x,
        y: e.y,
        radius: 12,
        maxRadius: 110,
        color: '#cf9c3e',
        life: 0.45,
        maxLife: 0.45,
        lineWidth: 3.5,
      });
    } else if (wasCritKill) {
      this.hitStopTimer = 0.022;
      this.addShake(2.4);
    }

    // Persistent alien ichor splatter decal
    this.addDecal({
      id: this.nextEntityId++,
      kind: 'ichor',
      x: e.x,
      y: e.y,
      radius: isBoss ? 34 : e.radius * 1.15,
      angle: Math.random() * Math.PI * 2,
      alpha: 0.72,
      life: 16,
      maxLife: 16,
      seed: Math.random() * 1000,
    });
    this.spawnIchorBurst(e.x, e.y, isBoss ? 22 : 10);

    // Drop XP shards
    const shardCount = isBoss ? 5 : 1;
    const perShardXp = Math.round(e.xpValue / shardCount);
    for (let s = 0; s < shardCount; s++) {
      const a = Math.random() * Math.PI * 2;
      const spd = isBoss ? 42 + Math.random() * 45 : 22 + Math.random() * 20;
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'xp',
        x: e.x,
        y: e.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        value: perShardXp,
        age: 0,
        magnetized: false,
      });
    }

    // Supply crate drop chance (Hero Mode boosts crate drop bonus)
    const isHeroMode = this.saveData?.difficultyMode === 'hero';
    const baseCrateChance = isBoss
      ? 1.0
      : e.kind === 'charger' || e.kind === 'shielder'
        ? 0.24
        : e.kind === 'spitter' || e.kind === 'wraith'
          ? 0.16
          : e.kind === 'stalker' || e.kind === 'bomber'
            ? 0.14
            : e.kind === 'flanker'
              ? 0.10
              : 0.07;
    const crateChance = isHeroMode ? Math.min(1.0, baseCrateChance * 1.45) : baseCrateChance;
    const crateCount = isBoss ? 2 : Math.random() < crateChance ? 1 : 0;
    for (let c = 0; c < crateCount; c++) {
      const a = Math.random() * Math.PI * 2;
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'crate',
        x: e.x,
        y: e.y,
        vx: Math.cos(a) * 36,
        vy: Math.sin(a) * 36,
        value: 16 + this.wave * 4,
        age: 0,
        magnetized: false,
      });
    }

    // Bile Volatile detonates on death (damages player & nearby aliens for chain reactions!)
    if (e.kind === 'bomber') {
      this.detonateBomber(e, true);
    }

    this.emitHudSnapshot();
  }

  private updateMortars(dt: number): void {
    for (let i = this.mortars.length - 1; i >= 0; i--) {
      const m = this.mortars[i];
      m.elapsed += dt;
      if (m.elapsed >= m.duration) {
        if (m.kind === 'acid') {
          this.detonateAcidMortar(m);
        } else {
          this.detonateCryoMortar(m);
        }
        this.mortars.splice(i, 1);
      }
    }
  }

  private detonateAcidMortar(m: MortarLob): void {
    soundEngine.playAcidSplash();

    // Sandbags near impact absorb & chip from acid spit!
    let absorbedBySandbag = false;
    for (const obs of this.obstacles) {
      if (obs.destroyed || obs.kind === 'crater') continue;
      const res = resolveCircleRect(m.targetX, m.targetY, m.blastRadius * 0.72, obs.x, obs.y, obs.w, obs.h);
      if (res.hit) {
        this.damageObstacle(obs, 34);
        if (obs.kind === 'sandbag') {
          absorbedBySandbag = true;
        }
      }
    }

    // Immediate splash damage on operator (reduced if sandbag absorbed edge)
    const p = this.player;
    if (distSq(m.targetX, m.targetY, p.x, p.y) <= (m.blastRadius + p.radius * 0.6) ** 2) {
      if (p.invulnTimer <= 0) {
        this.damagePlayer(absorbedBySandbag ? Math.round(m.damage * 0.45) : m.damage);
      }
    }

    // Leave hazardous acid pool
    this.acidPools.push({
      id: this.nextEntityId++,
      x: m.targetX,
      y: m.targetY,
      radius: absorbedBySandbag ? m.blastRadius * 0.75 : m.blastRadius,
      life: 3.8,
      maxLife: 3.8,
      tickTimer: 0.45,
      damagePerTick: Math.max(4, Math.round(m.damage * 0.34)),
    });

    this.addDecal({
      id: this.nextEntityId++,
      kind: 'scorch',
      x: m.targetX,
      y: m.targetY,
      radius: m.blastRadius * 0.72,
      angle: Math.random() * Math.PI * 2,
      alpha: 0.55,
      life: 12,
      maxLife: 12,
      seed: Math.random() * 1000,
    });

    // Bright toxic green acid detonation dynamic light
    this.spawnDynamicLight(m.targetX, m.targetY, 12, 0x76ff2b, 32, 24, 0.34);

    this.shockwaves.push({
      x: m.targetX,
      y: m.targetY,
      radius: 6,
      maxRadius: m.blastRadius,
      color: '#8aa83b',
      life: 0.28,
      maxLife: 0.28,
      lineWidth: 2,
    });

    for (let k = 0; k < 14; k++) {
      const a = Math.random() * Math.PI * 2;
      const s = 34 + Math.random() * 72;
      this.pushParticle({
        x: m.targetX,
        y: m.targetY,
        z: 4,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        vz: 65 + Math.random() * 90,
        gravity: 300,
        bounce: 0.2,
        size: 2.6 + Math.random() * 2.4,
        color: k % 3 === 0 ? '#a8ff44' : '#7ac42b',
        alpha: 0.9,
        life: 0.36 + Math.random() * 0.14,
        maxLife: 0.5,
        drag: 3.6,
        kind: 'ichor',
      });
    }
    this.spawnSmokePuffs(m.targetX, m.targetY, '#89b842', 4, 8);
  }

  private detonateCryoMortar(m: MortarLob): void {
    soundEngine.playCryoBlast();
    this.addShake(3.0);

    this.cryoZones.push({
      id: this.nextEntityId++,
      x: m.targetX,
      y: m.targetY,
      radius: m.blastRadius,
      life: 2.6,
      maxLife: 2.6,
    });

    // Bright icy cyan cryo detonation dynamic light
    this.spawnDynamicLight(m.targetX, m.targetY, 14, 0x5ce1ff, 36, 28, 0.42);

    this.shockwaves.push({
      x: m.targetX,
      y: m.targetY,
      radius: 8,
      maxRadius: m.blastRadius,
      color: '#83bcd1',
      life: 0.35,
      maxLife: 0.35,
      lineWidth: 2.5,
    });

    for (let k = 0; k < 18; k++) {
      const a = Math.random() * Math.PI * 2;
      const s = 48 + Math.random() * 92;
      this.pushParticle({
        x: m.targetX,
        y: m.targetY,
        z: 6,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        vz: 75 + Math.random() * 105,
        gravity: 260,
        bounce: 0.3,
        size: 2.4 + Math.random() * 2.6,
        color: k % 2 === 0 ? '#8ef0ff' : '#d6fbff',
        alpha: 0.9,
        life: 0.42 + Math.random() * 0.16,
        maxLife: 0.58,
        drag: 3.8,
        kind: 'cryo',
      });
    }
    this.spawnSmokePuffs(m.targetX, m.targetY, '#a6e4f2', 5, 10);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (distSq(m.targetX, m.targetY, e.x, e.y) <= (m.blastRadius + e.radius) ** 2) {
        e.hp -= m.damage;
        e.hitFlash = 0.1;
        e.slowTimer = 3.0;
        e.slowFactor = Math.min(e.slowFactor, m.slowFactor);
        this.spawnFloatingText(e.x, e.y - e.radius - 4, `CRYO ${m.damage}`, '#8bc4d9', 10.5);
        if (e.hp <= 0) {
          this.killEnemy(i, false);
        }
      }
    }
  }

  private updateHazards(dt: number): void {
    const p = this.player;

    for (let i = this.acidPools.length - 1; i >= 0; i--) {
      const pool = this.acidPools[i];
      pool.life -= dt;
      if (pool.life <= 0) {
        this.acidPools.splice(i, 1);
        continue;
      }

      if (distSq(pool.x, pool.y, p.x, p.y) < (pool.radius + p.radius * 0.45) ** 2) {
        pool.tickTimer -= dt;
        if (pool.tickTimer <= 0) {
          pool.tickTimer = 0.48;
          this.damagePlayer(pool.damagePerTick, true);
        }
      }

      // Rising toxic green bubbles & corrosive vapor wisps (skipped in Low Graphics mode)
      if (this.saveData?.graphicsQuality !== 'low' && Math.random() < dt * 7.5) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.sqrt(Math.random()) * pool.radius * 0.78;
        const bx = pool.x + Math.cos(angle) * dist;
        const by = pool.y + Math.sin(angle) * dist;
        if (Math.random() < 0.65) {
          // Popping toxic bubble droplet
          this.pushParticle({
            x: bx,
            y: by,
            z: 2,
            vx: (Math.random() - 0.5) * 18,
            vy: (Math.random() - 0.5) * 18,
            vz: 38 + Math.random() * 44,
            gravity: 110,
            bounce: 0.1,
            size: 1.5 + Math.random() * 1.4,
            color: Math.random() < 0.5 ? '#8cff1a' : '#c8ff52',
            alpha: 0.9,
            life: 0.34 + Math.random() * 0.22,
            maxLife: 0.56,
            drag: 1.8,
            kind: 'ichor',
          });
        } else {
          // Rising corrosive green vapor wisp
          this.pushParticle({
            x: bx,
            y: by,
            z: 3,
            vx: (Math.random() - 0.5) * 14,
            vy: (Math.random() - 0.5) * 14,
            vz: 22 + Math.random() * 24,
            gravity: -14,
            bounce: 0,
            size: 2.6 + Math.random() * 1.8,
            color: '#6ce028',
            alpha: 0.48,
            life: 0.42 + Math.random() * 0.28,
            maxLife: 0.7,
            drag: 1.4,
            kind: 'smoke',
          });
        }
      }
    }

    for (let i = this.cryoZones.length - 1; i >= 0; i--) {
      const z = this.cryoZones[i];
      z.life -= dt;
      if (z.life <= 0) {
        this.cryoZones.splice(i, 1);
        continue;
      }
      for (const e of this.enemies) {
        if (distSq(z.x, z.y, e.x, e.y) <= (z.radius + e.radius) ** 2) {
          e.slowTimer = Math.max(e.slowTimer, 0.5);
          e.slowFactor = Math.min(e.slowFactor, 0.48);
        }
      }
    }
  }

  private updatePickups(dt: number, isVacuum = false): void {
    const p = this.player;
    const magnetRangeSq = 78 * 78;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.age += dt;
      item.vx *= Math.pow(0.08, dt);
      item.vy *= Math.pow(0.08, dt);

      const d2 = distSq(item.x, item.y, p.x, p.y);
      if (isVacuum || d2 < magnetRangeSq) {
        item.magnetized = true;
      }

      if (item.magnetized) {
        const d = Math.max(0.01, Math.sqrt(d2));
        const pullSpeed = isVacuum ? 720 : item.kind === 'crate' ? 280 : 340;
        item.x += ((p.x - item.x) / d) * pullSpeed * dt;
        item.y += ((p.y - item.y) / d) * pullSpeed * dt;
      } else {
        item.x = clamp(item.x + item.vx * dt, 18, ARENA_W - 18);
        item.y = clamp(item.y + item.vy * dt, 58, ARENA_H - 20);
      }

      if (distSq(item.x, item.y, p.x, p.y) < 18 * 18) {
        soundEngine.playPickupChime(this.pickupCombo++);
        if (item.kind === 'xp') {
          this.gainRunXp(item.value);
        } else {
          const crateParts = 4 + Math.floor(Math.random() * 5); // 4..8 Tech Parts
          this.creditsEarnedRun += item.value;
          this.creditsInWave += item.value;
          this.partsEarnedRun += crateParts;
          this.partsInWave += crateParts;
          this.cratesCollectedRun += 1;
          this.cratesInWave += 1;
          soundEngine.playCratePickup();
          this.spawnFloatingText(
            p.x,
            p.y - 20,
            `+${item.value} CR · +${crateParts} PT`,
            '#cf9c3e',
            11
          );
          this.triggerChatter('OVERLORD', 'Supply drop secured. Credits & parts logged.', 'info', 2.4);
          this.emitHudSnapshot();
        }
        this.pickups.splice(i, 1);
      }
    }
  }

  private gainRunXp(amount: number): void {
    this.runXp += amount;
    if (this.runXp >= this.runXpToNext && !this.awaitingPerkChoice) {
      this.runXp -= this.runXpToNext;
      this.runLevel += 1;
      this.runXpToNext = Math.round(
        48 + (this.runLevel - 1) * 42 + Math.pow(this.runLevel - 1, 1.25) * 10
      );

      // Select up to 3 eligible field perks
      const eligible = FIELD_PERKS.filter(
        (perk) => (this.perks.stacks[perk.id] ?? 0) < perk.maxStacks
      );

      if (eligible.length > 0) {
        const pool = [...eligible];
        const choices: FieldPerkDefinition[] = [];
        while (choices.length < 3 && pool.length > 0) {
          let totalWeight = 0;
          for (const item of pool) {
            totalWeight += item.weight ?? 1.0;
          }
          let roll = Math.random() * totalWeight;
          let pickedIdx = 0;
          for (let i = 0; i < pool.length; i++) {
            roll -= pool[i].weight ?? 1.0;
            if (roll <= 0) {
              pickedIdx = i;
              break;
            }
          }
          choices.push(pool[pickedIdx]);
          pool.splice(pickedIdx, 1);
        }
        this.awaitingPerkChoice = true;
        soundEngine.playRadioBeep();
        this.emitHudSnapshot();
        this.callbacks.onLevelUp(choices, { stacks: { ...this.perks.stacks } });
      }
    }
  }

  private damageObstacle(obs: Obstacle, amount: number): void {
    if (obs.destroyed || obs.kind === 'crater') return;
    obs.hp -= amount;
    obs.hitFlash = 0.08;
    if (obs.hp <= 0) {
      obs.destroyed = true;
      this.addDecal({
        id: this.nextEntityId++,
        kind: 'rubble',
        x: obs.x,
        y: obs.y,
        radius: Math.max(obs.w, obs.h) * 0.45,
        angle: Math.random() * Math.PI,
        alpha: 0.8,
        life: 30,
        maxLife: 30,
        seed: Math.random() * 1000,
      });
      this.spawnDebrisBurst(
        obs.x,
        obs.y,
        obs.kind === 'barrier' ? '#8c908e' : obs.kind === 'hedgehog' ? '#6e4730' : '#9c8c62',
        12
      );
      this.spawnSmokePuffs(
        obs.x,
        obs.y,
        obs.kind === 'barrier' ? '#9e9c94' : obs.kind === 'hedgehog' ? '#806a5c' : '#b2a178',
        6,
        12
      );
      this.spawnSparks(obs.x, obs.y, '#ffb85c', obs.kind === 'hedgehog' ? 10 : 6);
      this.addShake(3.2);
    }
  }

  private damagePlayer(rawAmount: number, isAcidTick = false): void {
    if (this.runOver) return;
    const p = this.player;

    // Evasion / Dodge roll (Stealth Vest, Exo Boots, Evasion talent, Phantom Ult)
    const dodgeChance = this.getEffectiveDodgeChance();
    if (dodgeChance > 0 && Math.random() < dodgeChance) {
      p.invulnTimer = Math.max(p.invulnTimer, 0.25);
      this.spawnFloatingText(p.x, p.y - 24, 'DODGE', '#7ec8ff', 12);
      return;
    }

    const mitigated = Math.max(
      2,
      Math.round(rawAmount - this.getEffectiveFlatArmor() * (isAcidTick ? 0.5 : 1.0))
    );

    this.tookDamageThisWave = true;
    p.hp = Math.max(0, p.hp - mitigated);
    p.hitFlashTimer = 0.16;
    if (!isAcidTick) {
      p.invulnTimer = 0.42;
      this.addShake(6.2);
      this.damageVignette = 0.72;
      soundEngine.playPlayerHit();
    } else {
      this.damageVignette = Math.max(this.damageVignette, 0.35);
    }

    this.spawnFloatingText(p.x, p.y - 22, `-${mitigated}`, '#d95344', 12);

    // Equipped Combat Trauma Kit (Medkit) emergency trigger below 35% HP
    const effectiveMaxHp = this.getEffectiveMaxHp();
    const medkitTier = this.stats.medkitTier;
    if (
      p.hp > 0 &&
      medkitTier !== 0 &&
      !p.emergencyMedkitUsed &&
      p.hp / effectiveMaxHp < 0.35
    ) {
      p.emergencyMedkitUsed = true;
      p.medkitPulseTimer = 0.8;
      const medkitLvlMult = 1 + (this.stats.medkitLevel - 1) * 0.065;
      const healAmount = Math.round(24 * TIER_STYLES[medkitTier].statMult * medkitLvlMult);
      this.healPlayer(healAmount);
      soundEngine.playCratePickup();
      this.triggerChatter(
        'IFAK-7',
        'Emergency trauma stim injected — vitals stabilizing.',
        'info',
        3.2
      );
    } else if (
      p.hp > 0 &&
      p.hp / effectiveMaxHp < 0.32 &&
      this.runTime - this.lastLowHpChatterAt > 12
    ) {
      this.lastLowHpChatterAt = this.runTime;
      this.triggerChatter(
        'VANGUARD-1',
        'Taking heavy fire — armor integrity critical!',
        'warning',
        3.2
      );
    }

    this.emitHudSnapshot();

    if (p.hp <= 0) {
      this.triggerRunOver();
    }
  }

  private healPlayer(amount: number): void {
    const p = this.player;
    const prev = p.hp;
    p.hp = Math.min(this.getEffectiveMaxHp(), p.hp + amount);
    const actual = Math.round(p.hp - prev);
    if (actual > 0) {
      this.spawnFloatingText(p.x, p.y - 26, `+${actual} HP`, '#6ea86e', 12);
    }
  }

  private completeWave(): void {
    this.awaitingNextWave = true;

    const isBossWave = this.wave % 5 === 0;
    const isHeroMode = this.saveData?.difficultyMode === 'hero';
    const baseCredits = Math.round(
      (35 + this.wave * 18 + (isBossWave ? 65 : 0)) * (isHeroMode ? 1.9 : 1)
    );
    const waveCreditsTotal = baseCredits + this.creditsInWave;
    this.creditsEarnedRun += baseCredits;

    const baseParts = Math.round(
      (6 + this.wave * 3 + (isBossWave ? 14 : 0)) * (isHeroMode ? 1.7 : 1)
    );
    const wavePartsTotal = baseParts + this.partsInWave;
    this.partsEarnedRun += baseParts;

    const operatorXpReward = 26 + this.wave * 12 + (isBossWave ? 65 : 0);
    this.operatorXpEarnedRun += operatorXpReward;

    // Gems rewards: Boss wave clear = +20 Gems (+5 per boss tier); every 3rd wave = +5 Gems
    let gemsReward = 0;
    if (isBossWave) {
      const bossTier = Math.max(0, Math.floor(this.wave / 5) - 1);
      gemsReward += 20 + bossTier * 5;
    } else if (this.wave % 3 === 0) {
      gemsReward += 5;
    }
    this.gemsEarnedRun += gemsReward;

    // Medkit wave-end recovery + field bandage + recover/cryo bonus
    const effectiveMaxHp = this.getEffectiveMaxHp();
    const medkitTier = this.stats.medkitTier;
    const medkitLvlMult = 1 + (this.stats.medkitLevel - 1) * 0.065;
    const medkitHeal =
      medkitTier !== 0 ? Math.round(13 * TIER_STYLES[medkitTier].statMult * medkitLvlMult) : 0;
    const fieldTriage = Math.round(effectiveMaxHp * 0.08);
    const prevHp = this.player.hp;
    this.player.hp = Math.min(
      effectiveMaxHp,
      this.player.hp + medkitHeal + fieldTriage + (this.stats.waveHealBonus ?? 0)
    );
    const hpRestored = Math.round(this.player.hp - prevHp);

    // Weighted gear picker (includes all weapons, armor, helmets, support, chips, boots)
    const pickWeightedGearKind = (includePistol = true): GearKind => {
      const pool: GearKind[] = includePistol
        ? [
            'rifle', 'rifle',
            'shotgun', 'shotgun',
            'smg', 'smg',
            'sniper',
            'vibro_blade', 'vibro_blade',
            'breach_axe',
            'railgun',
            'pistol',
            'exo_plate', 'exo_plate',
            'stealth_vest', 'juggernaut_rig',
            'tac_helmet', 'nvg_visor',
            'medkit', 'drone', 'cryo_module',
            'ap_chip', 'overclock_chip',
            'combat_boots', 'magnetic_boots',
          ]
        : [
            'rifle', 'rifle',
            'shotgun', 'shotgun',
            'smg', 'smg',
            'sniper',
            'vibro_blade', 'vibro_blade',
            'breach_axe',
            'railgun',
            'exo_plate', 'exo_plate',
            'stealth_vest', 'juggernaut_rig',
            'tac_helmet', 'nvg_visor',
            'medkit', 'drone', 'cryo_module',
            'ap_chip', 'overclock_chip',
            'combat_boots', 'magnetic_boots',
          ];
      return pool[Math.floor(Math.random() * pool.length)];
    };

    const rollDropTier = (): GearTier => {
      const r = Math.random();
      if (this.wave >= 12 && r < (isHeroMode ? 0.36 : 0.22)) return 3;
      if (this.wave >= 5 && r < (isHeroMode ? 0.52 : 0.34)) return 2;
      if (isHeroMode && r < 0.22) return 2;
      return 1;
    };

    // Loot generation: Boss waves = 3 items (1+ Tier-2+), Wave 1 = 1 guaranteed drop,
    // standard waves = ~48% chance for 1 drop + supply crate bonus.
    const lootDrops: GearItem[] = [];
    if (isBossWave) {
      const topBossTier: GearTier = this.wave >= 10 && Math.random() < (isHeroMode ? 0.52 : 0.35) ? 3 : 2;
      lootDrops.push(createGearItem(pickWeightedGearKind(false), topBossTier));
      lootDrops.push(createGearItem(pickWeightedGearKind(true), rollDropTier()));
      lootDrops.push(createGearItem(pickWeightedGearKind(true), rollDropTier()));
    } else if (this.wave === 1) {
      lootDrops.push(createGearItem(pickWeightedGearKind(false), isHeroMode && Math.random() < 0.25 ? 2 : 1));
    } else {
      const dropChance = Math.min(0.96, (isHeroMode ? 0.68 : 0.48) + this.cratesInWave * 0.16);
      if (Math.random() < dropChance) {
        lootDrops.push(createGearItem(pickWeightedGearKind(true), rollDropTier()));
      }
      if (this.cratesInWave >= 2 && Math.random() < (isHeroMode ? 0.55 : 0.35)) {
        lootDrops.push(createGearItem(pickWeightedGearKind(true), 1));
      }
    }

    // Archero Post-Wave Reward Roulette (exactly 6 distinct options)
    const crSmall = 25 + this.wave * 12;
    const partsCacheAmt = 8 + this.wave * 3;
    const crJackpot = 75 + this.wave * 28;
    const tier1RouletteGear = createGearItem(pickWeightedGearKind(true), 1);

    const freePerkPool: PerkId[] = [
      'front_arrow',
      'diagonal_arrows',
      'emp_shockwave',
      'vampiric_siphon',
      'piercing_sabot',
      'laser_targeter',
    ];
    const eligibleFreePerks = freePerkPool
      .map((id) => FIELD_PERKS.find((fp) => fp.id === id))
      .filter(
        (fp): fp is FieldPerkDefinition =>
          Boolean(fp) && (this.perks.stacks[fp!.id] ?? 0) < fp!.maxStacks
      );
    const fallbackPerks = FIELD_PERKS.filter(
      (fp) => (this.perks.stacks[fp.id] ?? 0) < fp.maxStacks
    );

    let jackpotOption: RouletteRewardOption;
    if (isBossWave || this.wave % 2 === 0 || (eligibleFreePerks.length === 0 && fallbackPerks.length === 0)) {
      const rareTier: GearTier = isBossWave ? 3 : 2;
      const rareGear = createGearItem(pickWeightedGearKind(false), rareTier);
      jackpotOption = {
        id: `r_rare_gear_w${this.wave}`,
        kind: 'rare_gear_drop',
        label: `${GEAR_META[rareGear.kind].shortName} ${TIER_STYLES[rareGear.tier].mkLabel}`,
        sublabel: isBossWave ? 'SPEC-OPS BOSS DROP' : 'REINFORCED MODULE',
        gear: rareGear,
        rarity: 'jackpot',
      };
    } else {
      const pool = eligibleFreePerks.length > 0 ? eligibleFreePerks : fallbackPerks;
      const chosenPerk = pool[Math.floor(Math.random() * pool.length)];
      jackpotOption = {
        id: `r_free_perk_w${this.wave}_${chosenPerk.id}`,
        kind: 'free_perk',
        label: chosenPerk.name.toUpperCase(),
        sublabel: `FREE PERK // ${chosenPerk.subtitle}`,
        perkId: chosenPerk.id,
        rarity: 'jackpot',
      };
    }

    const rouletteOptions: RouletteRewardOption[] = [
      {
        id: `r_cr_small_w${this.wave}`,
        kind: 'credits_small',
        label: `+${crSmall} CR`,
        sublabel: 'COMBAT STIPEND',
        amount: crSmall,
        rarity: 'common',
      },
      {
        id: `r_parts_w${this.wave}`,
        kind: 'parts_cache',
        label: `+${partsCacheAmt} TECH PARTS`,
        sublabel: 'ALLOY SALVAGE',
        amount: partsCacheAmt,
        rarity: 'common',
      },
      {
        id: `r_heal_w${this.wave}`,
        kind: 'combat_heal',
        label: '+35% FIELD STIM',
        sublabel: 'TRAUMA RECOVERY',
        amount: 0.35,
        rarity: 'uncommon',
      },
      {
        id: `r_gear_w${this.wave}`,
        kind: 'gear_drop',
        label: `${GEAR_META[tier1RouletteGear.kind].shortName} MK-I`,
        sublabel: GEAR_META[tier1RouletteGear.kind].code,
        gear: tier1RouletteGear,
        rarity: 'uncommon',
      },
      {
        id: `r_cr_jackpot_w${this.wave}`,
        kind: 'credits_jackpot',
        label: `+${crJackpot} CR JACKPOT`,
        sublabel: 'HIGH-VALUE CACHE',
        amount: crJackpot,
        rarity: 'rare',
      },
      jackpotOption,
    ];

    // Archero-style Black-Ops Risk Bargain Offer (Boss Waves Only)
    let riskBargain: RiskBargainOffer | null = null;
    const flawlessWave = !this.tookDamageThisWave;
    const hpRatio = this.player.hp / effectiveMaxHp;
    if (isBossWave && (flawlessWave || hpRatio >= 0.6) && this.runMaxHpPenalty < 0.45) {
      const eliteIds: PerkId[] = [
        'front_arrow',
        'diagonal_arrows',
        'multishot_burst',
        'piercing_sabot',
        'chain_tesla',
        'blade_orbit',
        'meteor_strike',
        'vampiric_siphon',
        'emp_shockwave',
      ];
      const eligibleElite = eliteIds
        .map((id) => FIELD_PERKS.find((fp) => fp.id === id))
        .filter(
          (fp): fp is FieldPerkDefinition =>
            Boolean(fp) && (this.perks.stacks[fp!.id] ?? 0) < fp!.maxStacks
        );
      if (eligibleElite.length > 0) {
        const chosen = eligibleElite[Math.floor(Math.random() * eligibleElite.length)];
        riskBargain = {
          id: `bargain_w${this.wave}_${chosen.id}`,
          title: flawlessWave ? 'FLAWLESS BLACK-OPS BARGAIN' : 'BLACK-OPS FIELD BARGAIN',
          costLabel: '-15% MAX HP (THIS RUN)',
          hpCostRatio: 0.15,
          rewardPerkId: chosen.id,
          rewardLabel: `${chosen.name} // ${chosen.subtitle}`,
        };
      }
    }

    soundEngine.playRadioBeep();
    this.emitHudSnapshot();

    const summary: WaveClearSummary = {
      wave: this.wave,
      killsInWave: this.killsInWave,
      creditsReward: waveCreditsTotal,
      partsReward: wavePartsTotal,
      gemsReward,
      operatorXpReward,
      lootDrops,
      hpRestored,
      nextWaveIsBoss: (this.wave + 1) % 5 === 0,
      wasBossWave: isBossWave,
      flawlessWave,
      rouletteOptions,
      riskBargain,
    };
    this.callbacks.onWaveClear(summary);
  }

  private triggerRunOver(): void {
    this.runOver = true;
    const summary: RunOverSummary = {
      waveReached: this.wave,
      totalKills: this.totalKills,
      creditsEarned: this.creditsEarnedRun,
      partsEarned: this.partsEarnedRun,
      gemsEarned: this.gemsEarnedRun,
      operatorXpEarned: this.operatorXpEarnedRun + Math.round(this.killsInWave * 3),
      isNewRecord: this.wave > this.saveData.highestWave,
    };
    this.callbacks.onRunOver(summary);
  }

  private updateVisualEffects(dt: number): void {
    // Brass shell casings physics
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shells.splice(i, 1);
        continue;
      }
      if (!s.settled) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.vz -= 210 * dt;
        s.angle += s.vAngle * dt;
        if (s.z <= 0) {
          s.z = 0;
          if (Math.abs(s.vz) > 18) {
            s.vz = -s.vz * 0.36;
            s.vx *= 0.5;
            s.vy *= 0.5;
            s.vAngle *= 0.45;
            if (Math.random() < 0.35) {
              soundEngine.playShellClink();
            }
          } else {
            s.settled = true;
            s.vx = 0;
            s.vy = 0;
            s.vAngle = 0;
          }
        }
      }
    }

    // Decals fade
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.decals.splice(i, 1);
      }
    }

    // Supersonic tracer streaks decay
    for (let i = this.tracerStreaks.length - 1; i >= 0; i--) {
      const tr = this.tracerStreaks[i];
      if (!tr.active) {
        tr.life -= dt;
        if (tr.life <= 0) {
          this.tracerStreaks.splice(i, 1);
        }
      }
    }

    // Gunsmoke vapor trails decay
    for (let i = this.smokeTrails.length - 1; i >= 0; i--) {
      const st = this.smokeTrails[i];
      if (!st.active) {
        st.life -= dt;
        if (st.life <= 0) {
          this.smokeTrails.splice(i, 1);
        }
      }
    }

    // Dynamic lights decay
    for (let i = this.dynamicLights.length - 1; i >= 0; i--) {
      const lt = this.dynamicLights[i];
      lt.life -= dt;
      if (lt.life <= 0) {
        this.dynamicLights.splice(i, 1);
        continue;
      }
      lt.intensity = lt.maxIntensity * clamp(lt.life / lt.maxLife, 0, 1);
    }

    // 3D Particles (sparks, ichor, smoke, debris, cryo) with gravity & bounce
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.vz -= pt.gravity * dt;

      if (pt.z <= 0) {
        pt.z = 0;
        if (pt.bounce > 0 && Math.abs(pt.vz) > 16) {
          pt.vz = -pt.vz * pt.bounce;
          pt.vx *= 0.65;
          pt.vy *= 0.65;
        } else {
          pt.vz = 0;
          if (pt.kind === 'ichor' || pt.kind === 'debris') {
            pt.vx *= 0.45;
            pt.vy *= 0.45;
          }
        }
      }

      const damp = Math.exp(-pt.drag * dt);
      pt.vx *= damp;
      pt.vy *= damp;
    }

    // Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - sw.life / sw.maxLife;
      sw.radius = sw.maxRadius * prog;
    }

    // EMP shockwave pulses (emitted to 3D renderer)
    for (let i = this.empPulses.length - 1; i >= 0; i--) {
      const ep = this.empPulses[i];
      ep.life -= dt;
      if (ep.life <= 0) {
        this.empPulses.splice(i, 1);
        continue;
      }
      const prog = 1 - ep.life / ep.maxLife;
      ep.radius = ep.maxRadius * prog;
    }

    // Melee crescent slash VFX decay
    for (let i = this.meleeSlashes.length - 1; i >= 0; i--) {
      const sl = this.meleeSlashes[i];
      sl.life -= dt;
      if (sl.life <= 0) {
        this.meleeSlashes.splice(i, 1);
      }
    }

    // Tesla lightning bolt VFX decay
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      const lb = this.lightningBolts[i];
      lb.life -= dt;
      if (lb.life <= 0) {
        this.lightningBolts.splice(i, 1);
      }
    }

    // Orbital Thermite meteor strikes
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.elapsed += dt;
      if (!m.detonated && m.elapsed >= m.fallDuration) {
        m.detonated = true;
        this.addShake(6.5);
        this.spawnDynamicLight(m.x, m.y, 16, 0xff6b24, 40, 32, 0.35);
        soundEngine.playShotgunBlast();
        this.addDecal({
          id: this.nextEntityId++,
          kind: 'scorch',
          x: m.x,
          y: m.y,
          radius: m.radius * 0.72,
          angle: Math.random() * Math.PI * 2,
          alpha: 0.85,
          life: 20,
          maxLife: 20,
          seed: Math.random() * 1000,
        });
        this.spawnSparks(m.x, m.y, '#ff7722', 18, 0, 0);
        this.spawnSparks(m.x, m.y, '#ffd166', 10, 0, 0);

        for (let j = this.enemies.length - 1; j >= 0; j--) {
          if (j >= this.enemies.length) continue;
          const e = this.enemies[j];
          const hitR = m.radius + e.radius * 0.5;
          if (distSq(m.x, m.y, e.x, e.y) <= hitR * hitR) {
            e.hp -= m.damage;
            e.hitFlash = 0.12;
            e.burnTimer = Math.max(e.burnTimer, 2.5);
            e.burnTickTimer = Math.min(e.burnTickTimer || 0.25, 0.3);
            e.burnDps = Math.max(e.burnDps, this.stats.damage * 0.28);
            this.spawnFloatingText(e.x, e.y - e.radius - 6, `${m.damage}`, '#ff8c38', 12);
            if (e.hp <= 0) {
              this.killEnemy(j, false);
            }
          }
        }
      }
      if (m.elapsed >= m.fallDuration + m.detonateDuration) {
        this.meteors.splice(i, 1);
      }
    }

    // Floating combat text
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
    }

    // Spawn cues
    for (let i = this.spawnCues.length - 1; i >= 0; i--) {
      this.spawnCues[i].life -= dt;
      if (this.spawnCues[i].life <= 0) {
        this.spawnCues.splice(i, 1);
      }
    }
  }

  private addShake(amount: number): void {
    this.shakeIntensity = Math.min(13, Math.max(this.shakeIntensity, amount));
  }

  private addDecal(decal: GroundDecal): void {
    this.decals.push(decal);
    if (this.decals.length > 64) {
      this.decals.shift();
    }
  }

  private pushParticle(pt: Particle): void {
    this.particles.push(pt);
    if (this.particles.length > 240) {
      this.particles.shift();
    }
  }

  private spawnTracerStreak(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    kind: RenderTracerStreak['kind'],
    maxLife: number,
    width: number
  ): TracerStreak {
    const streak: TracerStreak = {
      id: this.nextEntityId++,
      x0,
      y0,
      x1,
      y1,
      kind,
      life: maxLife,
      maxLife,
      width,
      active: true,
    };
    this.tracerStreaks.push(streak);
    if (this.tracerStreaks.length > 180) {
      this.tracerStreaks.shift();
    }
    return streak;
  }

  private spawnSmokeTrail(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    kind: RenderSmokeTrail['kind'],
    maxLife: number
  ): SmokeTrail {
    const trail: SmokeTrail = {
      x0,
      y0,
      x1,
      y1,
      life: maxLife,
      maxLife,
      kind,
      active: true,
    };
    this.smokeTrails.push(trail);
    if (this.smokeTrails.length > 120) {
      this.smokeTrails.shift();
    }
    return trail;
  }

  private spawnDynamicLight(
    x: number,
    y: number,
    z: number,
    color: number,
    intensity: number,
    distance: number,
    maxLife: number
  ): void {
    this.dynamicLights.push({
      x,
      y,
      z,
      color,
      intensity,
      maxIntensity: intensity,
      distance,
      life: maxLife,
      maxLife,
    });
    if (this.dynamicLights.length > 24) {
      this.dynamicLights.shift();
    }
  }

  private spawnSparks(
    x: number,
    y: number,
    color: string,
    count: number,
    biasX = 0,
    biasY = 0
  ): void {
    const biasMag = Math.hypot(biasX, biasY);
    const hasBias = biasMag > 0.001;
    const baseAng = hasBias ? Math.atan2(biasY, biasX) : 0;

    for (let i = 0; i < count; i++) {
      const a = hasBias
        ? baseAng + (Math.random() - 0.5) * 1.9
        : Math.random() * Math.PI * 2;
      const spd = 85 + Math.random() * 175;
      const sparkColor =
        i % 3 === 0 ? '#fff6d6' : i % 3 === 1 ? color : '#ff8c2e';
      const maxLife = 0.18 + Math.random() * 0.16;
      this.pushParticle({
        x,
        y,
        z: 11 + Math.random() * 4,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 65 + Math.random() * 115,
        gravity: 360,
        bounce: 0.45,
        size: 1.5 + Math.random() * 1.4,
        color: sparkColor,
        alpha: 0.98,
        life: maxLife,
        maxLife,
        drag: 3.2,
        kind: 'spark',
      });
    }
  }

  private spawnSmokePuffs(
    x: number,
    y: number,
    color: string,
    count: number,
    zHeight = 10
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 14 + Math.random() * 32;
      const maxLife = 0.28 + Math.random() * 0.18;
      this.pushParticle({
        x: x + (Math.random() - 0.5) * 5,
        y: y + (Math.random() - 0.5) * 5,
        z: zHeight + Math.random() * 4,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 16 + Math.random() * 20,
        gravity: -10,
        bounce: 0,
        size: 3.2 + Math.random() * 2.6,
        color,
        alpha: 0.42,
        life: maxLife,
        maxLife,
        drag: 3.4,
        kind: 'smoke',
      });
    }
  }

  private spawnCoverImpactFx(
    x: number,
    y: number,
    kind: ObstacleKind,
    projVx: number,
    projVy: number,
    isRailgun: boolean
  ): void {
    const invSpd = 1 / Math.max(0.01, Math.hypot(projVx, projVy));
    const reboundX = -projVx * invSpd;
    const reboundY = -projVy * invSpd;

    // 7-10 high-velocity hot orange-white sparks with 3D arc & gravity bounce
    const sparkCount = isRailgun ? 10 : kind === 'barrier' || kind === 'hedgehog' ? 9 : 6;
    const primarySpark = isRailgun ? '#99ebff' : kind === 'hedgehog' ? '#ffd27a' : '#ffb84d';
    this.spawnSparks(x, y, primarySpark, sparkCount, reboundX, reboundY);

    // Concrete / sandbag / rusted steel dust puffs
    const dustColor =
      kind === 'barrier' ? '#b0aea4' : kind === 'hedgehog' ? '#8c7260' : '#b5a176';
    this.spawnSmokePuffs(x, y, dustColor, 3, 10);

    // Chipped concrete / burlap / rusted steel debris
    if (kind === 'barrier' || kind === 'hedgehog' || isRailgun) {
      this.spawnDebrisBurst(
        x,
        y,
        kind === 'barrier' ? '#7d8180' : kind === 'hedgehog' ? '#633d28' : '#8c7e58',
        3
      );
    }

    // Brief hot impact dynamic light
    this.spawnDynamicLight(
      x,
      y,
      12,
      isRailgun ? 0x7ee8ff : 0xffaa38,
      isRailgun ? 22 : 16,
      isRailgun ? 15 : 12,
      0.06
    );
  }

  private spawnDebrisBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 38 + Math.random() * 88;
      const maxLife = 0.35 + Math.random() * 0.25;
      this.pushParticle({
        x,
        y,
        z: 8 + Math.random() * 6,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 75 + Math.random() * 95,
        gravity: 340,
        bounce: 0.32,
        size: 2.2 + Math.random() * 2.2,
        color,
        alpha: 0.92,
        life: maxLife,
        maxLife,
        drag: 2.6,
        kind: 'debris',
      });
    }
  }

  private spawnIchorBurst(
    x: number,
    y: number,
    count: number,
    biasX = 0,
    biasY = 0
  ): void {
    const biasMag = Math.hypot(biasX, biasY);
    const hasBias = biasMag > 0.001;
    const baseAng = hasBias ? Math.atan2(biasY, biasX) : 0;

    for (let i = 0; i < count; i++) {
      const a = hasBias && i % 3 !== 0
        ? baseAng + (Math.random() - 0.5) * 1.4
        : Math.random() * Math.PI * 2;
      const spd = 42 + Math.random() * 105;
      const maxLife = 0.24 + Math.random() * 0.22;
      this.pushParticle({
        x,
        y,
        z: 9 + Math.random() * 4,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 58 + Math.random() * 92,
        gravity: 320,
        bounce: 0.14,
        size: 2.1 + Math.random() * 2.3,
        color: i % 3 === 0 ? '#5b762c' : i % 2 === 0 ? '#394c1f' : '#212c14',
        alpha: 0.92,
        life: maxLife,
        maxLife,
        drag: 4.2,
        kind: 'ichor',
      });
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    size: number,
    isCrit = false
  ): void {
    if (this.floatingTexts.length > 36) {
      this.floatingTexts.shift();
    }
    this.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 10,
      y,
      vy: -32,
      text,
      color,
      size,
      life: 0.72,
      maxLife: 0.72,
      isCrit,
    });
  }

  private triggerChatter(
    callsign: string,
    text: string,
    priority: 'info' | 'warning' | 'critical',
    durationSec: number
  ): void {
    if (
      this.activeChatter &&
      this.activeChatter.priority === 'critical' &&
      priority !== 'critical' &&
      this.runTime < this.chatterExpiry - 0.5
    ) {
      return;
    }

    this.activeChatter = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      callsign,
      text,
      priority,
      timestamp: Date.now(),
    };
    this.chatterExpiry = this.runTime + durationSec;
    if (priority !== 'info') {
      soundEngine.playRadioBeep();
    }
    this.emitHudSnapshot();
  }

  private getEffectiveDamage(): number {
    const opId = this.saveData?.selectedOperator ?? 'vanguard';
    const mult = this.ultimateActiveTimer > 0 && opId === 'valkyrie' ? 1.3 : 1.0;
    return Math.round(this.stats.damage * mult);
  }

  private getEffectiveFireRate(): number {
    const opId = this.saveData?.selectedOperator ?? 'vanguard';
    const mult = this.ultimateActiveTimer > 0 && opId === 'vanguard' ? 1.5 : 1.0;
    return this.stats.fireRate * mult;
  }

  private getEffectiveMoveSpeed(): number {
    if (this.ultimateActiveTimer <= 0) return this.stats.moveSpeed;
    const opId = this.saveData?.selectedOperator ?? 'vanguard';
    if (opId === 'vanguard') return this.stats.moveSpeed * 1.35;
    if (opId === 'ghost') return this.stats.moveSpeed * 1.25;
    return this.stats.moveSpeed;
  }

  private getEffectiveCritChance(): number {
    const opId = this.saveData?.selectedOperator ?? 'vanguard';
    const bonus = this.ultimateActiveTimer > 0 && opId === 'ghost' ? 0.45 : 0;
    return Math.min(1, this.stats.critChance + bonus);
  }

  private getEffectiveDodgeChance(): number {
    const opId = this.saveData?.selectedOperator ?? 'vanguard';
    const bonus = this.ultimateActiveTimer > 0 && opId === 'ghost' ? 0.4 : 0;
    return this.stats.dodgeChance + bonus;
  }

  private getEffectiveFlatArmor(): number {
    const opId = this.saveData?.selectedOperator ?? 'vanguard';
    const bonus = this.ultimateActiveTimer > 0 && opId === 'ironclad' ? 20 : 0;
    return this.stats.flatArmor + bonus;
  }

  public triggerUltimate(): boolean {
    if (
      this.ultimateCooldownTimer > 0 ||
      this.player.hp <= 0 ||
      this.externalPaused ||
      this.awaitingPerkChoice ||
      this.awaitingNextWave ||
      this.runOver
    ) {
      return false;
    }

    const op = getOperatorDef(this.saveData?.selectedOperator ?? 'vanguard');
    const p = this.player;

    this.ultimateCooldownTimer = op.ultimateCooldown;
    this.ultimateActiveTimer = 5.0;

    this.spawnFloatingText(p.x, p.y - 34, `${op.ultimateName}!`, op.accentColor, 14);
    const accentHex = Number.parseInt(op.accentColor.replace('#', ''), 16) || 0xc9df42;
    this.spawnDynamicLight(p.x, p.y, 18, accentHex, 46, 36, 0.42);
    soundEngine.playEmpPulse();
    soundEngine.playJackpotChime();

    // Radial burst sparks
    const sparkCount = this.saveData?.graphicsQuality === 'low' ? 12 : 24;
    for (let k = 0; k < sparkCount; k++) {
      const a = (k / sparkCount) * Math.PI * 2;
      const spd = 110 + Math.random() * 110;
      this.pushParticle({
        x: p.x + Math.cos(a) * 10,
        y: p.y + Math.sin(a) * 10,
        z: 10,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 36 + Math.random() * 44,
        gravity: 135,
        bounce: 0.2,
        size: k % 3 === 0 ? 3.0 : 2.2,
        color: k % 2 === 0 ? op.accentColor : '#ffffff',
        alpha: 0.95,
        life: 0.28 + Math.random() * 0.16,
        maxLife: 0.44,
        drag: 3.0,
        kind: 'spark',
      });
    }

    if (op.id === 'vanguard') {
      if (!this.stats.isMelee) {
        p.ammo = this.stats.magSize;
        p.reloading = false;
        p.reloadTimer = 0;
        soundEngine.playReloadComplete();
      }
      this.shockwaves.push({
        x: p.x,
        y: p.y,
        radius: 10,
        maxRadius: 96,
        color: op.accentColor,
        life: 0.32,
        maxLife: 0.32,
        lineWidth: 2.6,
      });
    } else if (op.id === 'ghost') {
      const cryoRadius = 160;
      soundEngine.playCryoBlast();
      this.spawnDynamicLight(p.x, p.y, 18, 0x5ce1ff, 44, 38, 0.45);
      this.shockwaves.push({
        x: p.x,
        y: p.y,
        radius: 10,
        maxRadius: cryoRadius,
        color: '#5ce1ff',
        life: 0.4,
        maxLife: 0.4,
        lineWidth: 3.0,
      });
      for (const e of this.enemies) {
        if (distSq(p.x, p.y, e.x, e.y) <= (cryoRadius + e.radius) ** 2) {
          e.slowTimer = Math.max(e.slowTimer, 3.0);
          e.slowFactor = Math.min(e.slowFactor, 0.45);
          this.spawnFloatingText(e.x, e.y - e.radius - 4, 'CRYO', '#5ce1ff', 10);
        }
      }
    } else if (op.id === 'ironclad') {
      const healAmount = Math.max(1, Math.round(this.getEffectiveMaxHp() * 0.2));
      this.healPlayer(healAmount);
      p.invulnTimer = Math.max(p.invulnTimer, 2.2);

      const slamRadius = 175;
      const slamDmg = Math.max(12, Math.round(this.stats.damage * 2.8));
      this.addShake(9.5);
      this.empPulses.push({
        x: p.x,
        y: p.y,
        radius: 12,
        maxRadius: slamRadius,
        life: 0.45,
        maxLife: 0.45,
      });
      this.shockwaves.push({
        x: p.x,
        y: p.y,
        radius: 12,
        maxRadius: slamRadius,
        color: '#cfa3ff',
        life: 0.45,
        maxLife: 0.45,
        lineWidth: 3.4,
      });

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const d2 = distSq(p.x, p.y, e.x, e.y);
        if (d2 <= (slamRadius + e.radius) ** 2) {
          const d = Math.max(0.01, Math.sqrt(d2));
          const pushDist = e.kind === 'boss' ? 18 : e.kind === 'charger' ? 34 : 52;
          e.x = clamp(e.x + ((e.x - p.x) / d) * pushDist, e.radius + 8, ARENA_W - e.radius - 8);
          e.y = clamp(
            e.y + ((e.y - p.y) / d) * pushDist,
            52 + e.radius * 0.5,
            ARENA_H - e.radius - 10
          );
          if (e.kind !== 'boss') {
            e.state = 'stunned';
            e.stateTimer = Math.max(e.stateTimer, 1.4);
          }
          e.hp -= slamDmg;
          e.hitFlash = 0.14;
          this.spawnFloatingText(e.x, e.y - e.radius - 6, `${slamDmg}`, '#cfa3ff', 12);
          if (e.hp <= 0) {
            this.killEnemy(i, false);
          }
        }
      }
    } else if (op.id === 'valkyrie') {
      const clusterR2 = 82 * 82;
      const scored = this.enemies.map((cand) => {
        let score = 0;
        for (const other of this.enemies) {
          if (distSq(cand.x, cand.y, other.x, other.y) <= clusterR2) {
            score += other.kind === 'boss' ? 3 : 1;
          }
        }
        return { x: cand.x, y: cand.y, score };
      });
      scored.sort((a, b) => b.score - a.score);

      const targets: { x: number; y: number }[] = [];
      for (const s of scored) {
        if (targets.length >= 3) break;
        const farEnough = targets.every((t) => distSq(t.x, t.y, s.x, s.y) >= 52 * 52);
        if (farEnough) {
          targets.push({ x: s.x, y: s.y });
        }
      }
      let fallbackIdx = 0;
      while (targets.length < 3) {
        if (scored.length > 0) {
          const base = scored[fallbackIdx % scored.length];
          const angle = fallbackIdx * 2.1;
          targets.push({
            x: base.x + Math.cos(angle) * 42,
            y: base.y + Math.sin(angle) * 42,
          });
        } else {
          const angle = p.angle + (fallbackIdx - 1) * 0.55;
          targets.push({
            x: p.x + Math.cos(angle) * 105,
            y: p.y + Math.sin(angle) * 105,
          });
        }
        fallbackIdx++;
      }

      const staggeredElapsed = [-0.18, -0.08, 0.0];
      const salvoDmg = Math.max(18, Math.round(this.getEffectiveDamage() * 2.2));
      for (let i = 0; i < 3; i++) {
        this.meteors.push({
          x: clamp(targets[i].x, 36, ARENA_W - 36),
          y: clamp(targets[i].y, 70, ARENA_H - 40),
          elapsed: staggeredElapsed[i],
          fallDuration: 0.52,
          detonateDuration: 0.42,
          radius: 86,
          damage: salvoDmg,
          detonated: false,
        });
      }
    }

    this.emitHudSnapshot();
    return true;
  }

  private emitHudSnapshot(): void {
    const boss = this.enemies.find((e) => e.kind === 'boss') ?? null;
    const weaponMeta = GEAR_META[this.stats.weaponKind];
    const op = getOperatorDef(this.saveData?.selectedOperator ?? 'vanguard');
    const snapshot: CombatHudSnapshot = {
      hp: Math.ceil(this.player.hp),
      maxHp: this.getEffectiveMaxHp(),
      ammo: this.stats.isMelee ? 999 : this.player.ammo,
      maxAmmo: this.stats.isMelee ? 999 : this.stats.magSize,
      reloading: this.stats.isMelee ? false : this.player.reloading,
      reloadProgress: this.stats.isMelee
        ? 1
        : this.player.reloading
          ? clamp(this.player.reloadTimer / this.stats.reloadTime, 0, 1)
          : 1,
      wave: this.wave,
      enemiesRemaining: this.enemies.length + this.spawnQueue.length,
      enemiesTotal: Math.max(1, this.waveEnemiesTotal),
      runLevel: this.runLevel,
      runXp: this.runXp,
      runXpToNext: this.runXpToNext,
      kills: this.totalKills,
      creditsEarned: this.creditsEarnedRun,
      partsEarned: this.partsEarnedRun,
      cratesCollected: this.cratesCollectedRun,
      bossName: boss ? this.getBossName(boss.bossVariant ?? 0) : null,
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      chatter: this.activeChatter,
      weaponLabel: weaponMeta.code,
      weaponTier: this.stats.weaponTier,
      ultimateName: op.ultimateName,
      ultimateCooldown: this.ultimateCooldownTimer,
      ultimateMaxCooldown: op.ultimateCooldown,
      ultimateActiveTimer: this.ultimateActiveTimer,
    };
    this.callbacks.onHudUpdate(snapshot);
  }

  // ==================== RENDER PIPELINE ====================

  private render(): void {
    const ctx = this.ctx;
    if (!ctx || !this.terrainCanvas) return;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Fill letterbox margins with dark tactical slate matching arena edges
    ctx.fillStyle = '#121412';
    ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);

    // Apply logical 390x690 viewport transform + micro screen shake
    const shakeX = this.currentShakeX;
    const shakeY = this.currentShakeY;

    ctx.translate(this.viewOffsetX + shakeX * this.viewScale, this.viewOffsetY + shakeY * this.viewScale);
    ctx.scale(this.viewScale, this.viewScale);

    // Clip to arena logical bounds
    ctx.beginPath();
    ctx.rect(0, 0, ARENA_W, ARENA_H);
    ctx.clip();

    // 1. Pre-rendered gritty tactical terrain
    ctx.drawImage(this.terrainCanvas, 0, 0, ARENA_W, ARENA_H);

    // 2. Blast craters (ground depressions)
    this.renderCraters(ctx);

    // 3. Persistent ground decals (ichor, rubble) & brass shell casings
    this.renderDecals(ctx);
    this.renderShellCasings(ctx);

    // 4. Ground hazards (acid pools & cryo frost zones)
    this.renderHazards(ctx);

    // 5. Telegraphed mortar impact circles & Charger charge lanes
    this.renderTelegraphs(ctx);

    // 6. Operator directional volumetric flashlight cone (layered softly on terrain)
    this.renderFlashlightCone(ctx);

    // 7. Pickups (XP shards & supply crates)
    this.renderPickups(ctx);

    // 8. Destructible cover (sandbags & concrete Jersey barriers)
    this.renderCoverObstacles(ctx);

    // 9. IR Laser Sight line (from weapon to locked target)
    this.renderLaserSight(ctx);

    // 10. Enemies
    this.renderEnemies(ctx);

    // 11. Operator + reload arc + drones
    this.renderOperator(ctx);
    this.renderSupportDrones(ctx);

    // 12. Projectiles, tracer streaks & arcing mortar shells
    this.renderProjectiles(ctx);
    this.renderArcingMortars(ctx);

    // 13. Shockwaves, particles & spawn ingress radar chevrons
    this.renderShockwavesAndParticles(ctx);
    this.renderSpawnCues(ctx);

    // 14. Floating combat text
    this.renderFloatingTexts(ctx);

    // 15. Subtle military atmospheric vignette & damage red flash
    this.renderAtmosphere(ctx);

    // 16. Floating virtual tactical joystick reticle when touch active
    if (this.joystick.active) {
      this.renderJoystick(ctx);
    }

    ctx.restore();
  }

  private renderCraters(ctx: CanvasRenderingContext2D): void {
    for (const obs of this.obstacles) {
      if (obs.kind !== 'crater') continue;
      ctx.save();
      ctx.translate(obs.x, obs.y);

      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, obs.radius);
      g.addColorStop(0, 'rgba(12, 13, 11, 0.72)');
      g.addColorStop(0.65, 'rgba(24, 24, 20, 0.58)');
      g.addColorStop(0.88, 'rgba(66, 62, 50, 0.32)');
      g.addColorStop(1, 'rgba(66, 62, 50, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, obs.radius, 0, Math.PI * 2);
      ctx.fill();

      // Inner blasted rim ring
      ctx.strokeStyle = 'rgba(110, 102, 84, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, obs.radius * 0.78, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }
  }

  private renderDecals(ctx: CanvasRenderingContext2D): void {
    for (const d of this.decals) {
      const fade = clamp(d.life / Math.min(4, d.maxLife), 0, 1);
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.globalAlpha = d.alpha * fade;

      if (d.kind === 'ichor') {
        ctx.fillStyle = '#29331c';
        ctx.beginPath();
        ctx.ellipse(0, 0, d.radius * 0.85, d.radius * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3c4a26';
        for (let k = 0; k < 4; k++) {
          const ang = (d.seed + k * 1.65) % (Math.PI * 2);
          const r = d.radius * (0.45 + (k % 2) * 0.35);
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * r, Math.sin(ang) * r, 2.2 + (k % 3) * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (d.kind === 'scorch') {
        ctx.fillStyle = '#1d2217';
        ctx.beginPath();
        ctx.ellipse(0, 0, d.radius * 0.9, d.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'rubble') {
        ctx.fillStyle = '#474944';
        for (let k = 0; k < 6; k++) {
          const ang = (d.seed + k * 1.1) % (Math.PI * 2);
          const dist = (k % 3) * 6;
          ctx.fillRect(Math.cos(ang) * dist - 4, Math.sin(ang) * dist - 3, 7, 5);
        }
      }
      ctx.restore();
    }
  }

  private renderShellCasings(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const s of this.shells) {
      const fade = clamp(s.life / 1.5, 0, 1);
      ctx.save();
      ctx.translate(s.x, s.y - s.z * 0.35);
      ctx.rotate(s.angle);
      ctx.globalAlpha = 0.85 * fade;
      ctx.fillStyle = '#c9a653';
      ctx.fillRect(-2.1, -0.8, 4.2, 1.6);
      ctx.restore();
    }
    ctx.restore();
  }

  private renderHazards(ctx: CanvasRenderingContext2D): void {
    // Acid pools
    for (const pool of this.acidPools) {
      const fade = clamp(pool.life / 1.0, 0, 1);
      ctx.save();
      ctx.translate(pool.x, pool.y);
      ctx.globalAlpha = 0.55 * fade;

      const grad = ctx.createRadialGradient(0, 0, 3, 0, 0, pool.radius);
      grad.addColorStop(0, 'rgba(130, 158, 44, 0.72)');
      grad.addColorStop(0.7, 'rgba(92, 118, 32, 0.45)');
      grad.addColorStop(1, 'rgba(72, 92, 24, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, pool.radius, 0, Math.PI * 2);
      ctx.fill();

      // Subtle bubbling edge
      ctx.strokeStyle = 'rgba(162, 194, 62, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, pool.radius * 0.82, 0, Math.PI * 2);
      ctx.stroke();

      const pulse = Math.sin(this.runTime * 7 + pool.x) * 0.5 + 0.5;
      ctx.fillStyle = 'rgba(182, 214, 78, 0.5)';
      ctx.beginPath();
      ctx.arc(Math.cos(pool.x) * 8, Math.sin(pool.y) * 7, 1.8 + pulse * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Cryo zones
    for (const z of this.cryoZones) {
      const fade = clamp(z.life / 0.8, 0, 1);
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.globalAlpha = 0.48 * fade;
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, z.radius);
      g.addColorStop(0, 'rgba(146, 204, 224, 0.52)');
      g.addColorStop(0.75, 'rgba(90, 148, 174, 0.25)');
      g.addColorStop(1, 'rgba(70, 120, 145, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(165, 220, 240, 0.45)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderTelegraphs(ctx: CanvasRenderingContext2D): void {
    // Acid & Cryo mortar ground warning circles
    for (const m of this.mortars) {
      const prog = clamp(m.elapsed / m.duration, 0, 1);
      ctx.save();
      ctx.translate(m.targetX, m.targetY);

      const isAcid = m.kind === 'acid';
      const stroke = isAcid ? 'rgba(204, 152, 54, 0.85)' : 'rgba(130, 198, 222, 0.85)';
      const fill = isAcid ? 'rgba(162, 186, 52, 0.16)' : 'rgba(120, 190, 218, 0.16)';

      // Outer tactical ring
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, m.blastRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Expanding impact countdown fill
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(0, 0, m.blastRadius * prog, 0, Math.PI * 2);
      ctx.fill();

      // Inner expanding ring
      ctx.strokeStyle = isAcid ? 'rgba(218, 92, 58, 0.72)' : 'rgba(160, 222, 242, 0.8)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, m.blastRadius * prog, 0, Math.PI * 2);
      ctx.stroke();

      // Tactical center cross
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.moveTo(0, -4);
      ctx.lineTo(0, 4);
      ctx.stroke();

      ctx.restore();
    }

    // Charger / Boss charge telegraph lanes
    for (const e of this.enemies) {
      if (e.state !== 'charge_telegraph') continue;
      const len = e.kind === 'boss' ? 185 : 195;
      const halfW = e.radius * 0.85;
      const ex = e.x + e.chargeDirX * len;
      const ey = e.y + e.chargeDirY * len;

      ctx.save();
      const perpX = -e.chargeDirY * halfW;
      const perpY = e.chargeDirX * halfW;

      ctx.fillStyle = 'rgba(196, 69, 54, 0.14)';
      ctx.beginPath();
      ctx.moveTo(e.x + perpX, e.y + perpY);
      ctx.lineTo(ex + perpX, ey + perpY);
      ctx.lineTo(ex - perpX, ey - perpY);
      ctx.lineTo(e.x - perpX, e.y - perpY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(218, 102, 68, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderFlashlightCone(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    const coneLen = 215;
    const halfSpread = 0.44;
    const grad = ctx.createRadialGradient(8, 0, 6, 8, 0, coneLen);
    grad.addColorStop(0, 'rgba(232, 224, 198, 0.17)');
    grad.addColorStop(0.5, 'rgba(215, 206, 178, 0.08)');
    grad.addColorStop(1, 'rgba(215, 206, 178, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.arc(6, 0, coneLen, -halfSpread, halfSpread);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private renderPickups(ctx: CanvasRenderingContext2D): void {
    for (const item of this.pickups) {
      ctx.save();
      ctx.translate(item.x, item.y);

      if (item.kind === 'xp') {
        const pulse = 0.8 + Math.sin(this.runTime * 6 + item.id) * 0.2;
        ctx.fillStyle = `rgba(110, 176, 104, ${0.22 * pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();

        // Tactical muted-green diamond shard
        ctx.fillStyle = '#7bb873';
        ctx.strokeStyle = '#c4e0bd';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -4.5);
        ctx.lineTo(3.5, 0);
        ctx.lineTo(0, 4.5);
        ctx.lineTo(-3.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Olive-drab military Supply Crate
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(-7, -5, 16, 13);

        ctx.fillStyle = '#4f5d38';
        ctx.strokeStyle = '#9aa87b';
        ctx.lineWidth = 1.1;
        ctx.fillRect(-8, -6, 16, 12);
        ctx.strokeRect(-8, -6, 16, 12);

        // Straps & amber stencil
        ctx.fillStyle = '#2d3422';
        ctx.fillRect(-4, -6, 2, 12);
        ctx.fillRect(2, -6, 2, 12);

        ctx.fillStyle = '#cf9c3e';
        ctx.fillRect(-1.5, -1.5, 3, 3);
      }

      ctx.restore();
    }
  }

  private renderCoverObstacles(ctx: CanvasRenderingContext2D): void {
    for (const obs of this.obstacles) {
      if (obs.destroyed || obs.kind === 'crater') continue;
      const hpRatio = clamp(obs.hp / obs.maxHp, 0, 1);

      ctx.save();
      ctx.translate(obs.x, obs.y);

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.fillRect(-obs.w * 0.5 + 3, -obs.h * 0.5 + 4, obs.w, obs.h);

      if (obs.kind === 'sandbag') {
        const isVert = obs.h > obs.w;
        const count = 4;
        const bagColor = obs.hitFlash > 0 ? '#a89f7c' : hpRatio > 0.5 ? '#6e684e' : '#5c5540';
        const bagRim = '#3d392b';

        if (!isVert) {
          const bw = obs.w / count;
          for (let k = 0; k < count; k++) {
            const bx = -obs.w * 0.5 + k * bw + 1;
            ctx.fillStyle = bagColor;
            ctx.strokeStyle = bagRim;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.roundRect(bx, -obs.h * 0.5, bw - 2, obs.h, 5);
            ctx.fill();
            ctx.stroke();

            // Stitching highlight
            ctx.strokeStyle = 'rgba(186, 176, 140, 0.25)';
            ctx.beginPath();
            ctx.moveTo(bx + 3, 0);
            ctx.lineTo(bx + bw - 5, 0);
            ctx.stroke();
          }
        } else {
          const bh = obs.h / count;
          for (let k = 0; k < count; k++) {
            const by = -obs.h * 0.5 + k * bh + 1;
            ctx.fillStyle = bagColor;
            ctx.strokeStyle = bagRim;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.roundRect(-obs.w * 0.5, by, obs.w, bh - 2, 5);
            ctx.fill();
            ctx.stroke();
          }
        }

        // Visual damage tear/sand leak when damaged
        if (hpRatio < 0.72) {
          ctx.strokeStyle = '#242016';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-obs.w * 0.2, -obs.h * 0.35);
          ctx.lineTo(obs.w * 0.08, obs.h * 0.28);
          if (hpRatio < 0.4) {
            ctx.moveTo(obs.w * 0.24, -obs.h * 0.3);
            ctx.lineTo(obs.w * 0.02, obs.h * 0.35);
          }
          ctx.stroke();
        }
      } else if (obs.kind === 'barrier') {
        // Heavy Concrete Jersey Barrier
        ctx.fillStyle = obs.hitFlash > 0 ? '#8c9191' : '#585d5e';
        ctx.strokeStyle = '#272a2b';
        ctx.lineWidth = 1.4;
        ctx.fillRect(-obs.w * 0.5, -obs.h * 0.5, obs.w, obs.h);
        ctx.strokeRect(-obs.w * 0.5, -obs.h * 0.5, obs.w, obs.h);

        // Top beveled concrete ridge
        ctx.fillStyle = '#6f7576';
        if (obs.w > obs.h) {
          ctx.fillRect(-obs.w * 0.5 + 3, -obs.h * 0.22, obs.w - 6, obs.h * 0.44);
          // Weathered amber hazard ends
          ctx.fillStyle = 'rgba(186, 138, 48, 0.55)';
          ctx.fillRect(-obs.w * 0.5 + 2, -obs.h * 0.5 + 2, 6, obs.h - 4);
          ctx.fillRect(obs.w * 0.5 - 8, -obs.h * 0.5 + 2, 6, obs.h - 4);
        } else {
          ctx.fillRect(-obs.w * 0.22, -obs.h * 0.5 + 3, obs.w * 0.44, obs.h - 6);
          ctx.fillStyle = 'rgba(186, 138, 48, 0.55)';
          ctx.fillRect(-obs.w * 0.5 + 2, -obs.h * 0.5 + 2, obs.w - 4, 6);
          ctx.fillRect(-obs.w * 0.5 + 2, obs.h * 0.5 - 8, obs.w - 4, 6);
        }

        // Cracks & chipped rebar as HP lowers
        if (hpRatio < 0.7) {
          ctx.strokeStyle = '#222425';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-obs.w * 0.18, -obs.h * 0.45);
          ctx.lineTo(-obs.w * 0.04, 0);
          ctx.lineTo(obs.w * 0.12, obs.h * 0.45);
          if (hpRatio < 0.38) {
            ctx.moveTo(obs.w * 0.25, -obs.h * 0.4);
            ctx.lineTo(obs.w * 0.05, obs.h * 0.15);
          }
          ctx.stroke();
        }
      } else if (obs.kind === 'hedgehog') {
        // Crossed Rusted Steel Czech Hedgehog Barricade
        const half = Math.min(obs.w, obs.h) * 0.45;
        ctx.strokeStyle = obs.hitFlash > 0 ? '#a87d60' : '#5e3c29';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(-half, -half);
        ctx.lineTo(half, half);
        ctx.moveTo(half, -half);
        ctx.lineTo(-half, half);
        ctx.moveTo(0, -half * 1.1);
        ctx.lineTo(0, half * 1.1);
        ctx.stroke();
        ctx.fillStyle = '#382a22';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle cover integrity bar when damaged
      if (hpRatio < 0.96) {
        const bw = Math.min(34, obs.w * 0.7);
        ctx.fillStyle = 'rgba(14, 16, 16, 0.75)';
        ctx.fillRect(-bw * 0.5, -obs.h * 0.5 - 6, bw, 2.5);
        ctx.fillStyle = hpRatio > 0.45 ? '#8f997a' : '#c46236';
        ctx.fillRect(-bw * 0.5, -obs.h * 0.5 - 6, bw * hpRatio, 2.5);
      }

      ctx.restore();
    }
  }

  private renderLaserSight(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    if (p.isMoving || p.lockedTargetId === null) return;

    const target = this.enemies.find((e) => e.id === p.lockedTargetId);
    if (!target) return;

    const startX = p.x + Math.cos(p.angle) * 15;
    const startY = p.y + Math.sin(p.angle) * 15;
    let endX = target.x;
    let endY = target.y;

    // Clip IR beam at concrete barriers
    let minT = 1;
    for (const obs of this.obstacles) {
      if (obs.destroyed || obs.kind !== 'barrier') continue;
      const t = segmentIntersectsRect(startX, startY, endX, endY, obs.x, obs.y, obs.w, obs.h);
      if (t !== null && t < minT) {
        minT = t;
      }
    }
    endX = startX + (endX - startX) * minT;
    endY = startY + (endY - startY) * minT;

    const hasOptics = (this.perks.stacks.laser_targeter ?? 0) > 0;
    ctx.save();
    ctx.strokeStyle = p.reloading
      ? 'rgba(207, 156, 62, 0.16)'
      : hasOptics
        ? 'rgba(220, 72, 54, 0.48)'
        : 'rgba(208, 78, 56, 0.30)';
    ctx.lineWidth = hasOptics ? 1.3 : 0.9;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Subtle IR target lock dot + corner brackets
    if (!p.reloading && minT > 0.98) {
      ctx.fillStyle = 'rgba(235, 78, 58, 0.85)';
      ctx.beginPath();
      ctx.arc(endX, endY, 2.2, 0, Math.PI * 2);
      ctx.fill();

      const br = target.radius + 5;
      ctx.strokeStyle = hasOptics ? 'rgba(230, 165, 62, 0.72)' : 'rgba(214, 86, 64, 0.45)';
      ctx.lineWidth = 1.1;
      const tick = 5;
      // 4 tactical target corners
      ctx.beginPath();
      ctx.moveTo(target.x - br, target.y - br + tick);
      ctx.lineTo(target.x - br, target.y - br);
      ctx.lineTo(target.x - br + tick, target.y - br);

      ctx.moveTo(target.x + br - tick, target.y - br);
      ctx.lineTo(target.x + br, target.y - br);
      ctx.lineTo(target.x + br, target.y - br + tick);

      ctx.moveTo(target.x - br, target.y + br - tick);
      ctx.lineTo(target.x - br, target.y + br);
      ctx.lineTo(target.x - br + tick, target.y + br);

      ctx.moveTo(target.x + br - tick, target.y + br);
      ctx.lineTo(target.x + br, target.y + br);
      ctx.lineTo(target.x + br, target.y + br - tick);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderEnemies(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(2, 4, e.radius * 0.95, e.radius * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(e.angle);

      const chilled = e.slowTimer > 0;
      const flashed = e.hitFlash > 0;

      if (e.kind === 'spitter') {
        this.drawSpitter(ctx, e, flashed, chilled);
      } else if (e.kind === 'charger') {
        this.drawCharger(ctx, e, flashed, chilled);
      } else if (e.kind === 'boss') {
        this.drawBoss(ctx, e, flashed, chilled);
      } else {
        this.drawSwarmer(ctx, e, flashed, chilled);
      }

      ctx.restore();

      // Burn flame indicator
      if (e.burnTimer > 0) {
        ctx.fillStyle = 'rgba(222, 114, 52, 0.75)';
        ctx.beginPath();
        ctx.arc(Math.sin(this.runTime * 18 + e.id) * 4, -e.radius * 0.3, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Enemy HP bar (for damaged non-boss bugs; boss uses top HUD bar + subtle world bar)
      if (e.hp < e.maxHp && e.kind !== 'boss') {
        const bw = e.kind === 'charger' ? 30 : 22;
        const ratio = clamp(e.hp / e.maxHp, 0, 1);
        ctx.fillStyle = 'rgba(12, 14, 13, 0.8)';
        ctx.fillRect(-bw * 0.5, -e.radius - 8, bw, 3);
        ctx.fillStyle = e.kind === 'charger' ? '#c98838' : '#b8493a';
        ctx.fillRect(-bw * 0.5, -e.radius - 8, bw * ratio, 3);
      }

      ctx.restore();
    }
  }

  private drawSwarmer(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flashed: boolean,
    chilled: boolean
  ): void {
    // 6 skittering insectoid legs
    ctx.strokeStyle = chilled ? '#6f9eb0' : '#2a2e22';
    ctx.lineWidth = 1.6;
    for (let side = -1; side <= 1; side += 2) {
      for (let leg = -1; leg <= 1; leg++) {
        const swing = Math.sin(e.legPhase + leg * 1.6 + side * 0.9) * 3.5;
        const bx = leg * 4;
        ctx.beginPath();
        ctx.moveTo(bx, side * 4);
        ctx.lineTo(bx + swing, side * 12);
        ctx.lineTo(bx + swing * 1.2 + 2, side * 15);
        ctx.stroke();
      }
    }

    // Rear abdomen
    ctx.fillStyle = flashed ? '#d4cfc2' : chilled ? '#496e7d' : '#262b1f';
    ctx.beginPath();
    ctx.ellipse(-5, 0, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Armored thorax carapace
    ctx.fillStyle = flashed ? '#ebe7dc' : chilled ? '#5d8a9c' : '#3a422d';
    ctx.strokeStyle = '#181c14';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(2, 0, 7.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Mandibles
    ctx.strokeStyle = '#997c46';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, -2.5);
    ctx.lineTo(13, -4.5);
    ctx.moveTo(8, 2.5);
    ctx.lineTo(13, 4.5);
    ctx.stroke();
  }

  private drawSpitter(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flashed: boolean,
    chilled: boolean
  ): void {
    // 6 heavier legs
    ctx.strokeStyle = chilled ? '#6f9eb0' : '#292e20';
    ctx.lineWidth = 2;
    for (let side = -1; side <= 1; side += 2) {
      for (let leg = -1; leg <= 1; leg++) {
        const swing = Math.sin(e.legPhase + leg * 1.4 + side) * 2.8;
        ctx.beginPath();
        ctx.moveTo(leg * 5, side * 6);
        ctx.lineTo(leg * 5 + swing, side * 15);
        ctx.stroke();
      }
    }

    // Swollen acid artillery abdomen sac
    const windupGlow = e.state === 'spit_windup' ? 0.25 : 0;
    ctx.fillStyle = flashed
      ? '#d8d4c5'
      : chilled
        ? '#5b8a99'
        : e.state === 'spit_windup'
          ? '#96b33e'
          : '#6a822c';
    ctx.strokeStyle = '#242b16';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-6, 0, 10 + windupGlow * 4, 8.5 + windupGlow * 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle toxic sac veins
    ctx.fillStyle = 'rgba(178, 206, 78, 0.45)';
    ctx.beginPath();
    ctx.arc(-8, -2.5, 3, 0, Math.PI * 2);
    ctx.arc(-6, 3, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Head/thorax
    ctx.fillStyle = flashed ? '#e8e4d8' : '#353d28';
    ctx.beginPath();
    ctx.ellipse(6, 0, 7, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawCharger(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flashed: boolean,
    chilled: boolean
  ): void {
    // Heavy legs
    ctx.strokeStyle = '#25292b';
    ctx.lineWidth = 2.6;
    for (let side = -1; side <= 1; side += 2) {
      for (let leg = -1; leg <= 1; leg++) {
        const swing = Math.sin(e.legPhase + leg * 1.5 + side) * 3;
        ctx.beginPath();
        ctx.moveTo(leg * 6, side * 9);
        ctx.lineTo(leg * 6 + swing, side * 18);
        ctx.stroke();
      }
    }

    // Vulnerable olive-brown rear flank abdomen
    ctx.fillStyle = flashed ? '#dcd7c9' : chilled ? '#4b7382' : '#4a4635';
    ctx.strokeStyle = '#1b1d1c';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(-7, 0, 12, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Heavy Gunmetal Frontal Armor Carapace Shield (±55° front)
    ctx.fillStyle = flashed ? '#cfd6db' : chilled ? '#628594' : '#454e54';
    ctx.strokeStyle = '#1d2226';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(3, 0, 15.5, -1.05, 1.05);
    ctx.lineTo(-2, 10);
    ctx.lineTo(-2, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Metallic bevel highlight on armor plates
    ctx.strokeStyle = 'rgba(182, 198, 208, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(3, 0, 13.5, -0.85, 0.85);
    ctx.stroke();

    // Twin battering horns
    ctx.fillStyle = '#737b80';
    ctx.beginPath();
    ctx.moveTo(15, -6);
    ctx.lineTo(23, -9);
    ctx.lineTo(17, -1);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(15, 6);
    ctx.lineTo(23, 9);
    ctx.lineTo(17, 1);
    ctx.closePath();
    ctx.fill();
  }

  private drawBoss(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flashed: boolean,
    chilled: boolean
  ): void {
    // 8 articulated heavy arachnid legs
    ctx.strokeStyle = chilled ? '#5b8899' : '#232620';
    ctx.lineWidth = 3.2;
    for (let side = -1; side <= 1; side += 2) {
      for (let leg = 0; leg < 4; leg++) {
        const baseOffset = -14 + leg * 10;
        const swing = Math.sin(e.legPhase + leg * 1.2 + side) * 5;
        ctx.beginPath();
        ctx.moveTo(baseOffset, side * 14);
        ctx.lineTo(baseOffset + swing, side * 32);
        ctx.lineTo(baseOffset + swing * 1.1 + 4, side * 40);
        ctx.stroke();
      }
    }

    // Pulsing Rear/Dorsal Vulnerable Weak Point Sac (1.75x damage)
    const pulse = 0.5 + 0.5 * Math.sin(this.runTime * 6.5);
    ctx.fillStyle = flashed ? '#f0dec0' : `rgba(196, 126, 44, ${0.78 + pulse * 0.22})`;
    ctx.strokeStyle = '#332210';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-18, 0, 18 + pulse * 1.8, 15 + pulse * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Weak point inner core ring
    ctx.strokeStyle = 'rgba(245, 206, 112, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-18, 0, 8 + pulse * 2, 0, Math.PI * 2);
    ctx.stroke();

    // Heavy Armored Cephalothorax
    ctx.fillStyle = flashed ? '#d4d0c5' : chilled ? '#496d7a' : '#2e332b';
    ctx.strokeStyle = '#151714';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(8, 0, 22, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dorsal armor ridges
    ctx.strokeStyle = '#535c50';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(8, 0, 14, -1.1, 1.1);
    ctx.stroke();

    // Boss Mandibles & eyes
    ctx.fillStyle = '#c45836';
    ctx.beginPath();
    ctx.arc(22, -6, 2.3, 0, Math.PI * 2);
    ctx.arc(22, 6, 2.3, 0, Math.PI * 2);
    ctx.arc(25, -2.5, 1.8, 0, Math.PI * 2);
    ctx.arc(25, 2.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#6e736a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(26, -7);
    ctx.lineTo(36, -12);
    ctx.moveTo(26, 7);
    ctx.lineTo(36, 12);
    ctx.stroke();
  }

  private renderOperator(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Medkit healing ring pulse
    if (p.medkitPulseTimer > 0) {
      const t = 1 - p.medkitPulseTimer / 0.8;
      ctx.strokeStyle = `rgba(110, 168, 110, ${1 - t})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 16 + t * 22, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle tactical footing shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(1.5, 3.5, 13, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tactical Reload Progress Arc around operator
    if (p.reloading) {
      const prog = clamp(p.reloadTimer / this.stats.reloadTime, 0, 1);
      ctx.strokeStyle = 'rgba(30, 34, 36, 0.78)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#cf9c3e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 21, -Math.PI * 0.5, -Math.PI * 0.5 + prog * Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#cf9c3e';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('RELOAD', 0, -25);
    } else if (p.ammo <= Math.max(2, Math.floor(this.stats.magSize * 0.25))) {
      // Subtle low-ammo tick indicator
      const blink = Math.sin(this.runTime * 12) > 0;
      if (blink) {
        ctx.fillStyle = '#cf9c3e';
        ctx.font = '700 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('LOW AMMO', 0, -24);
      }
    }

    ctx.save();
    ctx.rotate(p.angle);

    // Subtle stride bob for boots
    const stride = p.isMoving ? Math.sin(p.stridePhase) * 3.5 : 0;
    ctx.fillStyle = '#242826';
    ctx.fillRect(-5 + stride, -9, 6, 4);
    ctx.fillRect(-5 - stride, 5, 6, 4);

    // Tactical Plate Carrier / Shoulders (olive drab & gunmetal)
    const flashed = p.hitFlashTimer > 0;
    ctx.fillStyle = flashed ? '#d47466' : '#4a5538';
    ctx.strokeStyle = '#1e241b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-8, -11, 15, 22, 5);
    ctx.fill();
    ctx.stroke();

    // Backpack / comms rig
    ctx.fillStyle = '#363d2d';
    ctx.fillRect(-11, -7, 4.5, 14);

    // Weapon body (with recoil kickback)
    const rx = -p.recoilOffset;
    if (this.stats.weaponKind === 'railgun') {
      // XM-7K Twin-Rail Accelerator
      ctx.fillStyle = '#384045';
      ctx.fillRect(2 + rx, 1.5, 21, 4.6);
      ctx.fillStyle = '#5e6a70';
      ctx.fillRect(8 + rx, 2.2, 15, 1.2);
      ctx.fillRect(8 + rx, 4.4, 15, 1.2);
      // Amber capacitor glow strip
      ctx.fillStyle = '#cf9c3e';
      ctx.fillRect(9 + rx, 3.4, 8, 1);
    } else if (this.stats.weaponKind === 'shotgun') {
      // M890 Breacher Scattergun
      ctx.fillStyle = '#2e3336';
      ctx.fillRect(1 + rx, 1, 16, 5.2);
      ctx.fillStyle = '#5a5040';
      ctx.fillRect(6 + rx, 1.8, 6, 3.6);
    } else if (this.stats.weaponKind === 'pistol') {
      // M9-S Compact Service Pistol
      ctx.fillStyle = '#2b3033';
      ctx.fillRect(3 + rx, 2.0, 11, 3.1);
      ctx.fillStyle = '#565e61';
      ctx.fillRect(5 + rx, 2.4, 6.5, 1.8);
    } else {
      // M41-V Pulse Carbine
      ctx.fillStyle = '#2c3133';
      ctx.fillRect(2 + rx, 1.5, 17, 4);
      ctx.fillStyle = '#4c5457';
      ctx.fillRect(5 + rx, 2.3, 8, 2.2);
    }

    // Tactical Helmet + NVG / Visor rim
    ctx.fillStyle = flashed ? '#e3a59b' : '#586344';
    ctx.strokeStyle = '#1d2219';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Matte visor slit
    ctx.fillStyle = '#212729';
    ctx.beginPath();
    ctx.arc(2.5, 0, 4.2, -0.8, 0.8);
    ctx.fill();

    // Harsh brief directional Muzzle Flash
    if (p.muzzleFlashTimer > 0) {
      const mDist = this.stats.weaponKind === 'railgun' ? 23 : 19;
      const flashLen = this.stats.weaponKind === 'shotgun' ? 18 : this.stats.weaponKind === 'railgun' ? 22 : 12;
      const flashW = this.stats.weaponKind === 'shotgun' ? 10 : 6;
      ctx.save();
      ctx.translate(mDist + rx, 3.5);
      ctx.fillStyle = this.stats.weaponKind === 'railgun' ? 'rgba(235, 200, 120, 0.92)' : 'rgba(255, 224, 150, 0.92)';
      ctx.beginPath();
      ctx.moveTo(0, -flashW * 0.45);
      ctx.lineTo(flashLen, 0);
      ctx.lineTo(0, flashW * 0.45);
      ctx.lineTo(flashLen * 0.35, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  private renderSupportDrones(ctx: CanvasRenderingContext2D): void {
    // 1. Equipped MQ-9X Recon Drone
    if (this.stats.droneTier > 0) {
      const d = this.reconDrone;
      this.drawTacticalDrone(ctx, d.x, d.y, d.angle, d.rotorPhase, '#6e825a');
    }

    // 2. Orbital Recon Drones from perk
    const orbitalStacks = this.perks.stacks.orbital_drone ?? 0;
    for (let i = 0; i < orbitalStacks; i++) {
      const theta = this.orbitalAngle + (i * Math.PI * 2) / orbitalStacks;
      const ox = this.player.x + Math.cos(theta) * 44;
      const oy = this.player.y + Math.sin(theta) * 44;
      this.drawTacticalDrone(ctx, ox, oy, theta + Math.PI * 0.5, this.runTime * 28 + i, '#698a96');
    }
  }

  private drawTacticalDrone(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    rotorPhase: number,
    chassisColor: string
  ): void {
    ctx.save();
    ctx.translate(x, y);

    // Shadow offset below flying drone
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.arc(4, 9, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(angle);

    // Quad-rotor struts
    ctx.strokeStyle = '#2d3336';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(6, 6);
    ctx.moveTo(6, -6);
    ctx.lineTo(-6, 6);
    ctx.stroke();

    // Spinning rotor discs
    const rotorAlpha = 0.28 + Math.sin(rotorPhase) * 0.1;
    ctx.fillStyle = `rgba(180, 190, 185, ${rotorAlpha})`;
    const offsets: [number, number][] = [
      [-6, -6],
      [6, -6],
      [-6, 6],
      [6, 6],
    ];
    for (const [rx, ry] of offsets) {
      ctx.beginPath();
      ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Central armored chassis
    ctx.fillStyle = chassisColor;
    ctx.strokeStyle = '#1b2022';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(-3.5, -3.5, 7.5, 7);
    ctx.fill();
    ctx.stroke();

    // Sensor LED
    ctx.fillStyle = '#cf9c3e';
    ctx.fillRect(2.5, -1, 2, 2);

    ctx.restore();
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.lineCap = 'round';

    // Subtle lingering gunsmoke vapor trails
    for (const st of this.smokeTrails) {
      const ratio = clamp(st.life / st.maxLife, 0, 1);
      ctx.strokeStyle =
        st.kind === 'railgun'
          ? `rgba(176, 224, 240, ${ratio * 0.35})`
          : `rgba(182, 178, 166, ${ratio * 0.22})`;
      ctx.lineWidth = st.kind === 'railgun' ? 2.8 : 1.1;
      ctx.beginPath();
      ctx.moveTo(st.x0, st.y0);
      ctx.lineTo(st.x1, st.y1);
      ctx.stroke();
    }

    // Incandescent supersonic tracer streaks
    for (const tr of this.tracerStreaks) {
      const ratio = clamp(tr.life / tr.maxLife, 0, 1);
      if (tr.kind === 'railgun') {
        ctx.strokeStyle = `rgba(126, 232, 255, ${ratio * 0.72})`;
        ctx.lineWidth = tr.width * 1.45;
        ctx.beginPath();
        ctx.moveTo(tr.x0, tr.y0);
        ctx.lineTo(tr.x1, tr.y1);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 248, 224, ${ratio * 0.96})`;
        ctx.lineWidth = Math.max(1.1, tr.width * 0.45);
        ctx.beginPath();
        ctx.moveTo(tr.x0, tr.y0);
        ctx.lineTo(tr.x1, tr.y1);
        ctx.stroke();
      } else {
        const grad = ctx.createLinearGradient(tr.x0, tr.y0, tr.x1, tr.y1);
        if (tr.kind === 'drone') {
          grad.addColorStop(0, `rgba(188, 220, 148, ${ratio * 0.08})`);
          grad.addColorStop(0.65, `rgba(218, 242, 168, ${ratio * 0.78})`);
          grad.addColorStop(1, `rgba(255, 252, 232, ${ratio * 0.95})`);
        } else if (tr.kind === 'ricochet') {
          grad.addColorStop(0, `rgba(255, 164, 62, ${ratio * 0.14})`);
          grad.addColorStop(0.7, `rgba(255, 212, 118, ${ratio * 0.85})`);
          grad.addColorStop(1, `rgba(255, 248, 226, ${ratio})`);
        } else {
          grad.addColorStop(0, `rgba(255, 178, 72, ${ratio * 0.1})`);
          grad.addColorStop(0.6, `rgba(255, 214, 122, ${ratio * 0.84})`);
          grad.addColorStop(1, `rgba(255, 250, 230, ${ratio * 0.98})`);
        }
        ctx.strokeStyle = grad;
        ctx.lineWidth = tr.width;
        ctx.beginPath();
        ctx.moveTo(tr.x0, tr.y0);
        ctx.lineTo(tr.x1, tr.y1);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private renderArcingMortars(ctx: CanvasRenderingContext2D): void {
    for (const m of this.mortars) {
      const t = clamp(m.elapsed / m.duration, 0, 1);
      const gx = m.startX + (m.targetX - m.startX) * t;
      const gy = m.startY + (m.targetY - m.startY) * t;
      const arcHeight = Math.sin(t * Math.PI) * 58;

      ctx.save();
      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Arcing globule / cryo canister
      const yPos = gy - arcHeight;
      if (m.kind === 'acid') {
        ctx.fillStyle = '#97b83c';
        ctx.strokeStyle = '#384718';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(gx, yPos, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#7bb4c9';
        ctx.strokeStyle = '#243a42';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(gx - 3.5, yPos - 3.5, 7, 7, 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderShockwavesAndParticles(ctx: CanvasRenderingContext2D): void {
    for (const sw of this.shockwaves) {
      const alpha = clamp(sw.life / sw.maxLife, 0, 1);
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha * 0.72;
      ctx.lineWidth = sw.lineWidth;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const pt of this.particles) {
      const alpha = clamp(pt.life / pt.maxLife, 0, 1) * pt.alpha;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - pt.z * 0.35, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderSpawnCues(ctx: CanvasRenderingContext2D): void {
    for (const cue of this.spawnCues) {
      const alpha = clamp(cue.life / cue.maxLife, 0, 1);
      ctx.save();
      ctx.translate(cue.x, cue.y);
      ctx.globalAlpha = alpha * 0.75;
      ctx.strokeStyle = '#c44536';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 8 + (1 - alpha) * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const alpha = clamp(ft.life / (ft.maxLife * 0.45), 0, 1);
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${ft.size}px "JetBrains Mono", monospace`;
      ctx.fillStyle = 'rgba(10, 12, 12, 0.8)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  private renderAtmosphere(ctx: CanvasRenderingContext2D): void {
    // Subtle gritty edge vignette
    const vig = ctx.createRadialGradient(
      ARENA_W * 0.5,
      ARENA_H * 0.5,
      ARENA_W * 0.36,
      ARENA_W * 0.5,
      ARENA_H * 0.5,
      ARENA_H * 0.62
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(8, 10, 9, 0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);

    // Damage hit vignette
    if (this.damageVignette > 0.01) {
      const dv = ctx.createRadialGradient(
        ARENA_W * 0.5,
        ARENA_H * 0.5,
        ARENA_W * 0.25,
        ARENA_W * 0.5,
        ARENA_H * 0.5,
        ARENA_H * 0.58
      );
      dv.addColorStop(0, 'rgba(196, 69, 54, 0)');
      dv.addColorStop(1, `rgba(182, 48, 36, ${this.damageVignette * 0.48})`);
      ctx.fillStyle = dv;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }
  }

  private renderJoystick(ctx: CanvasRenderingContext2D): void {
    const j = this.joystick;
    ctx.save();

    // Outer tactical ring
    ctx.strokeStyle = 'rgba(214, 211, 201, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(j.originX, j.originY, 44, 0, Math.PI * 2);
    ctx.stroke();

    // 4 cardinal military reticle ticks
    ctx.strokeStyle = 'rgba(207, 156, 62, 0.55)';
    ctx.lineWidth = 1.4;
    const rOuter = 48;
    const rInner = 40;
    ctx.beginPath();
    ctx.moveTo(j.originX, j.originY - rOuter);
    ctx.lineTo(j.originX, j.originY - rInner);
    ctx.moveTo(j.originX, j.originY + rInner);
    ctx.lineTo(j.originX, j.originY + rOuter);
    ctx.moveTo(j.originX - rOuter, j.originY);
    ctx.lineTo(j.originX - rInner, j.originY);
    ctx.moveTo(j.originX + rInner, j.originY);
    ctx.lineTo(j.originX + rOuter, j.originY);
    ctx.stroke();

    // Inner dashed deadzone ring
    ctx.strokeStyle = 'rgba(132, 140, 136, 0.25)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(j.originX, j.originY, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Vector tether
    ctx.strokeStyle = 'rgba(207, 156, 62, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(j.originX, j.originY);
    ctx.lineTo(j.currX, j.currY);
    ctx.stroke();

    // Thumb nub
    ctx.fillStyle = 'rgba(30, 35, 36, 0.72)';
    ctx.strokeStyle = 'rgba(214, 211, 201, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(j.currX, j.currY, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#cf9c3e';
    ctx.beginPath();
    ctx.arc(j.currX, j.currY, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
