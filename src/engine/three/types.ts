import type { CameraMode, GearTier, GraphicsQuality, RenderStyle } from '../../types/game';

export type RenderWeaponKind =
  | 'pistol'
  | 'rifle'
  | 'shotgun'
  | 'railgun'
  | 'smg'
  | 'sniper'
  | 'vibro_blade'
  | 'breach_axe';
export type RenderObstacleKind = 'sandbag' | 'barrier' | 'crater' | 'hedgehog';
export type RenderEnemyKind =
  | 'swarmer'
  | 'spitter'
  | 'charger'
  | 'boss'
  | 'stalker'
  | 'flanker'
  | 'bomber'
  | 'shielder'
  | 'wraith';

export interface RenderPlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  moving: boolean;
  recoilOffset: number;
  muzzleFlashTimer: number;
  muzzleX: number;
  muzzleY: number;
  hitFlashTimer: number;
  reloading: boolean;
  reloadProgress: number;
  weaponKind: RenderWeaponKind;
  weaponTier: GearTier;
  range: number;
  targetX: number | null;
  targetY: number | null;
  targetRadius: number;
  medkitPulseTimer: number;
  walkCycle: number;
}

export interface RenderObstacleState {
  id: number;
  kind: RenderObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
  hpRatio: number;
  destroyed: boolean;
  hitFlash: number;
}

export interface RenderEnemyState {
  id: number;
  kind: RenderEnemyKind;
  x: number;
  y: number;
  radius: number;
  angle: number;
  hpRatio: number;
  legPhase: number;
  hitFlash: number;
  state: 'advance' | 'windup' | 'charging' | 'stunned';
  stateTimer: number;
  chargeDirX: number;
  chargeDirY: number;
  slowed: boolean;
  burning: boolean;
  bossVariant?: 0 | 1 | 2;
}

export interface RenderTracerStreak {
  id: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  kind: 'rifle' | 'shotgun' | 'railgun' | 'drone' | 'ricochet' | 'melee';
  life: number;
  maxLife: number;
  width: number;
}

export interface RenderSmokeTrail {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  life: number;
  maxLife: number;
  kind: 'bullet' | 'railgun';
}

export interface RenderDynamicLight {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
}

export interface RenderMortarState {
  id: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number; // 0..1
  radius: number;
  kind: 'acid' | 'cryo';
}

export interface RenderHazardState {
  id: number;
  x: number;
  y: number;
  radius: number;
  lifeRatio: number;
  kind: 'acid' | 'cryo';
}

export interface RenderPickupState {
  id: number;
  x: number;
  y: number;
  kind: 'xp' | 'crate';
  bobPhase: number;
}

export interface RenderShellState {
  id: number;
  x: number;
  y: number;
  z: number;
  angle: number;
  lifeRatio: number;
}

export interface RenderSparkState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  lifeRatio: number;
  kind: 'spark' | 'ichor' | 'smoke' | 'debris' | 'cryo';
}

export interface RenderDecalState {
  id: number;
  x: number;
  y: number;
  radius: number;
  rotation: number;
  alpha: number;
  kind: 'ichor' | 'scorch' | 'rubble';
}

export interface RenderDroneState {
  id: number;
  x: number;
  y: number;
  angle: number;
  muzzleFlash: number;
  kind: 'equipped' | 'orbital';
}

export interface RenderFloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  lifeRatio: number;
  isCrit?: boolean;
}

export interface RenderJoystickState {
  active: boolean;
  originX: number;
  originY: number;
  currX: number;
  currY: number;
}

export interface RenderEmpPulse {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  lifeRatio: number;
}

export interface RenderMeleeSlash {
  x: number;
  y: number;
  angle: number;
  arcRad: number;
  radius: number;
  lifeRatio: number; // 1 -> 0
  color: string;
  heavy: boolean;
}

export interface RenderOrbitalBlade {
  x: number;
  y: number;
  angle: number;
}

export interface RenderMeteorStrike {
  x: number;
  y: number;
  progress: number; // 0..1 falling, 1..1.5 detonating
  radius: number;
}

export interface RenderLightningBolt {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  lifeRatio: number;
}

export interface CombatRenderState {
  arenaW: number;
  arenaH: number;
  wave: number;
  runTime: number;
  shakeX: number;
  shakeY: number;
  damageVignette: number;
  player: RenderPlayerState;
  obstacles: RenderObstacleState[];
  enemies: RenderEnemyState[];
  tracers: RenderTracerStreak[];
  smokeTrails: RenderSmokeTrail[];
  mortars: RenderMortarState[];
  hazards: RenderHazardState[];
  pickups: RenderPickupState[];
  shells: RenderShellState[];
  sparks: RenderSparkState[];
  decals: RenderDecalState[];
  drones: RenderDroneState[];
  floatingTexts: RenderFloatingText[];
  dynamicLights: RenderDynamicLight[];
  empPulses?: RenderEmpPulse[];
  meleeSlashes?: RenderMeleeSlash[];
  orbitalBlades?: RenderOrbitalBlade[];
  meteors?: RenderMeteorStrike[];
  lightningBolts?: RenderLightningBolt[];
  cameraMode?: CameraMode;
  graphicsQuality?: GraphicsQuality;
  renderStyle?: RenderStyle;
  joystick: RenderJoystickState;
}
