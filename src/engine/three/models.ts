import * as THREE from 'three';
import type { GearTier } from '../../types/game';
import {
  createChitinBumpTexture,
  createContactShadowTexture,
  createFabricBumpTexture,
} from './textures';
import type {
  RenderEnemyKind,
  RenderEnemyState,
  RenderObstacleState,
  RenderPlayerState,
  RenderWeaponKind,
} from './types';

export interface OperatorRig {
  group: THREE.Group;
  weapons: Record<RenderWeaponKind, THREE.Group>;
  setWeapon(kind: RenderWeaponKind): void;
  update(state: RenderPlayerState, dt: number): void;
  muzzleLocalPos: THREE.Vector3;
}

export interface EnemyRig {
  group: THREE.Group;
  update(state: RenderEnemyState, dt: number): void;
}

export interface ObstacleRig {
  group: THREE.Group;
  update(state: RenderObstacleState): void;
}

function setShadows(root: THREE.Object3D, cast: boolean, receive: boolean): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = cast;
      obj.receiveShadow = receive;
    }
  });
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = normalizeAngle(target - current);
  return current + diff * (1 - Math.exp(-lambda * dt));
}

// Lazy-cached shared procedural textures (never disposed on individual rig removal)
let cachedFabricBump: THREE.CanvasTexture | null = null;
function getSharedFabricBump(): THREE.CanvasTexture {
  if (!cachedFabricBump) cachedFabricBump = createFabricBumpTexture();
  return cachedFabricBump;
}

let cachedChitinBump: THREE.CanvasTexture | null = null;
function getSharedChitinBump(): THREE.CanvasTexture {
  if (!cachedChitinBump) cachedChitinBump = createChitinBumpTexture();
  return cachedChitinBump;
}

let cachedContactShadowTex: THREE.CanvasTexture | null = null;
function getSharedContactShadowTex(): THREE.CanvasTexture {
  if (!cachedContactShadowTex) cachedContactShadowTex = createContactShadowTexture();
  return cachedContactShadowTex;
}

let cachedCraterTex: THREE.CanvasTexture | null = null;
function getSharedCraterTexture(): THREE.CanvasTexture {
  if (cachedCraterTex) return cachedCraterTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    const maxR = size * 0.49;

    ctx.clearRect(0, 0, size, size);

    // 1. Base radial blast gradient: charred ash core -> churned wet mud -> snow-dusted outer ring -> feathered alpha 0
    const baseGrad = ctx.createRadialGradient(cx, cy, maxR * 0.04, cx, cy, maxR);
    baseGrad.addColorStop(0.0, 'rgba(17, 15, 14, 0.94)');
    baseGrad.addColorStop(0.22, 'rgba(28, 24, 21, 0.88)');
    baseGrad.addColorStop(0.44, 'rgba(54, 46, 38, 0.78)');
    baseGrad.addColorStop(0.64, 'rgba(76, 69, 60, 0.54)');
    baseGrad.addColorStop(0.80, 'rgba(146, 152, 158, 0.28)');
    baseGrad.addColorStop(0.92, 'rgba(182, 190, 196, 0.09)');
    baseGrad.addColorStop(1.0, 'rgba(182, 190, 196, 0.0)');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // Deterministic pseudo-random helper so crater texture is crisp and consistent
    let seed = 48271;
    const rand = (): number => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // 2. Radial blast streaks radiating outward from impact center
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const inner = maxR * (0.12 + rand() * 0.14);
      const outer = maxR * (0.58 + rand() * 0.30);
      const width = 2.0 + rand() * 5.2;
      const isDark = i % 3 !== 0;

      ctx.save();
      ctx.rotate(ang);
      const streakGrad = ctx.createLinearGradient(inner, 0, outer, 0);
      if (isDark) {
        streakGrad.addColorStop(0.0, 'rgba(14, 12, 11, 0.42)');
        streakGrad.addColorStop(0.55, 'rgba(42, 36, 30, 0.24)');
        streakGrad.addColorStop(1.0, 'rgba(42, 36, 30, 0.0)');
      } else {
        streakGrad.addColorStop(0.0, 'rgba(92, 86, 78, 0.28)');
        streakGrad.addColorStop(0.65, 'rgba(162, 170, 176, 0.18)');
        streakGrad.addColorStop(1.0, 'rgba(162, 170, 176, 0.0)');
      }
      ctx.fillStyle = streakGrad;
      ctx.beginPath();
      ctx.moveTo(inner, -width * 0.25);
      ctx.lineTo(outer, -width * 0.6);
      ctx.lineTo(outer, width * 0.6);
      ctx.lineTo(inner, width * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 3. Churned mud, soot & snow-dust speckle grain with radial falloff
    for (let i = 0; i < 420; i++) {
      const rNorm = Math.sqrt(rand()) * 0.88;
      const ang = rand() * Math.PI * 2;
      const px = cx + Math.cos(ang) * rNorm * maxR;
      const py = cy + Math.sin(ang) * rNorm * maxR;
      const rad = 1.0 + rand() * 3.4;
      const edgeFade = Math.max(0, 1 - Math.max(0, (rNorm - 0.62) / 0.28));

      if (rNorm < 0.34) {
        ctx.fillStyle = `rgba(12, 10, 9, ${(0.28 * edgeFade).toFixed(3)})`;
      } else if (rNorm < 0.66) {
        const mudTone = 42 + Math.floor(rand() * 32);
        ctx.fillStyle = `rgba(${mudTone + 8}, ${mudTone + 2}, ${mudTone - 6}, ${(0.32 * edgeFade).toFixed(3)})`;
      } else {
        ctx.fillStyle = `rgba(196, 204, 212, ${(0.28 * edgeFade).toFixed(3)})`;
      }
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Subtle warm scorch glow at very center beneath the embers
    const emberGlow = ctx.createRadialGradient(cx, cy, 1, cx, cy, maxR * 0.28);
    emberGlow.addColorStop(0.0, 'rgba(120, 42, 14, 0.36)');
    emberGlow.addColorStop(0.55, 'rgba(48, 22, 12, 0.14)');
    emberGlow.addColorStop(1.0, 'rgba(20, 14, 12, 0.0)');
    ctx.fillStyle = emberGlow;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedCraterTex = tex;
  return tex;
}

function createContactShadowDisc(radius: number, opacity = 0.62): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI * 0.5);
  const mat = new THREE.MeshBasicMaterial({
    map: getSharedContactShadowTex(),
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.024;
  mesh.renderOrder = 1;
  return mesh;
}

function createBeveledArmorPlate(
  width: number,
  height: number,
  depth: number,
  topTaper = 0.78,
  bottomTaper = 0.90,
  bevelSize = 0.022
): THREE.ExtrudeGeometry {
  const hwTop = (width * topTaper) * 0.5;
  const hwMid = width * 0.5;
  const hwBot = (width * bottomTaper) * 0.5;
  const hh = height * 0.5;

  const shape = new THREE.Shape();
  shape.moveTo(-hwBot, -hh);
  shape.lineTo(hwBot, -hh);
  shape.lineTo(hwMid, -hh * 0.18);
  shape.lineTo(hwMid, hh * 0.44);
  shape.lineTo(hwTop, hh);
  shape.lineTo(-hwTop, hh);
  shape.lineTo(-hwMid, hh * 0.44);
  shape.lineTo(-hwMid, -hh * 0.18);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createMuzzleFinGeometry(): THREE.BufferGeometry {
  // Elongated diamond star fin pointing along +X
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.16, 0.14);
  shape.lineTo(0.62, 0);
  shape.lineTo(0.16, -0.14);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

function createMuzzleFlashStar(scale = 1.0): THREE.Group {
  const flashGroup = new THREE.Group();
  const finGeo = createMuzzleFinGeometry();

  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xffd27a,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff6dd,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 3 intersecting axial fins around X axis (60 deg apart)
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(finGeo, outerMat);
    fin.rotation.x = (i * Math.PI) / 3;
    fin.scale.setScalar(scale);
    flashGroup.add(fin);
  }

  // Perpendicular muzzle brake flare cross
  const crossGeo = new THREE.PlaneGeometry(0.32 * scale, 0.08 * scale);
  const cross1 = new THREE.Mesh(crossGeo, coreMat);
  cross1.position.x = 0.09 * scale;
  cross1.rotation.y = Math.PI * 0.5;
  flashGroup.add(cross1);

  const cross2 = new THREE.Mesh(crossGeo, coreMat);
  cross2.position.x = 0.09 * scale;
  cross2.rotation.y = Math.PI * 0.5;
  cross2.rotation.x = Math.PI * 0.5;
  flashGroup.add(cross2);

  // Inner hot core diamond
  const innerCore = new THREE.Mesh(finGeo, coreMat);
  innerCore.scale.set(0.58 * scale, 0.65 * scale, 0.65 * scale);
  flashGroup.add(innerCore);

  flashGroup.visible = false;
  return flashGroup;
}

// ============================================================================
// 1. TACTICAL MILSIM OPERATOR RIG (~1.95 world units tall, facing +X)
// ============================================================================
export function createOperatorRig(): OperatorRig {
  const group = new THREE.Group();
  const fabricBump = getSharedFabricBump();

  // Soft ground contact shadow disc
  const contactShadow = createContactShadowDisc(0.72, 0.55);
  group.add(contactShadow);

  // Per-operator PBR materials so hit-flash & medkit pulse work cleanly
  const uniformMat = new THREE.MeshStandardMaterial({
    color: 0x474e3e,
    bumpMap: fabricBump,
    bumpScale: 0.024,
    roughness: 0.84,
    metalness: 0.06,
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: 0x3b3e33,
    bumpMap: fabricBump,
    bumpScale: 0.022,
    roughness: 0.86,
    metalness: 0.05,
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x5c5845,
    bumpMap: fabricBump,
    bumpScale: 0.018,
    roughness: 0.72,
    metalness: 0.16,
  });
  const gearDarkMat = new THREE.MeshStandardMaterial({
    color: 0x242725,
    roughness: 0.68,
    metalness: 0.28,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b18,
    roughness: 0.80,
    metalness: 0.12,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0x3f4638,
    roughness: 0.56,
    metalness: 0.22,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x111920,
    roughness: 0.14,
    metalness: 0.78,
  });
  const iffAccentMat = new THREE.MeshStandardMaterial({
    color: 0xb8d438,
    emissive: new THREE.Color(0x9ec028),
    emissiveIntensity: 0.85,
    roughness: 0.35,
    metalness: 0.2,
  });
  const gunSteelMat = new THREE.MeshStandardMaterial({
    color: 0x31363c,
    roughness: 0.36,
    metalness: 0.76,
  });
  const gunPolymerMat = new THREE.MeshStandardMaterial({
    color: 0x1f2124,
    roughness: 0.62,
    metalness: 0.26,
  });
  const gunAccentMat = new THREE.MeshStandardMaterial({
    color: 0x4b493e,
    roughness: 0.50,
    metalness: 0.40,
  });
  const tierAccentMat = new THREE.MeshStandardMaterial({
    color: 0x5c6058,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0.0,
    roughness: 0.38,
    metalness: 0.58,
  });
  const shellRedMat = new THREE.MeshStandardMaterial({
    color: 0xa62d26,
    roughness: 0.52,
    metalness: 0.12,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c3c,
    roughness: 0.28,
    metalness: 0.84,
  });
  const opticRedMat = new THREE.MeshStandardMaterial({
    color: 0xff3c28,
    emissive: new THREE.Color(0xff2e1c),
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const railCoilMat = new THREE.MeshStandardMaterial({
    color: 0x4ce2ff,
    emissive: new THREE.Color(0x28c8f0),
    emissiveIntensity: 1.05,
    roughness: 0.24,
    metalness: 0.45,
  });
  const vibroEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xc9df42,
    emissive: new THREE.Color(0xb8e030),
    emissiveIntensity: 1.6,
    roughness: 0.18,
    metalness: 0.35,
  });
  const axeEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xff9d3b,
    emissive: new THREE.Color(0xff7e1a),
    emissiveIntensity: 1.7,
    roughness: 0.2,
    metalness: 0.4,
  });
  const nvgLensMat = new THREE.MeshStandardMaterial({
    color: 0x34784a,
    emissive: new THREE.Color(0x38a85a),
    emissiveIntensity: 0.75,
    roughness: 0.14,
    metalness: 0.45,
  });

  const reactiveMats = [uniformMat, trouserMat, plateMat, helmetMat];

  // --- Lower Body Group (rotates independently toward movement direction!) ---
  const lowerBody = new THREE.Group();
  group.add(lowerBody);

  interface ArticulatedOperatorLeg {
    hip: THREE.Group;
    knee: THREE.Group;
    ankle: THREE.Group;
  }

  const createLeg = (zSide: number): ArticulatedOperatorLeg => {
    const hip = new THREE.Group();
    hip.position.set(0, 0.88, zSide * 0.155);

    // Tapered anatomical thigh
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.112, 0.094, 0.42, 10),
      trouserMat
    );
    thigh.position.set(0, -0.21, 0);
    hip.add(thigh);

    // Cargo pocket bulge on outer thigh
    const cargoPocket = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 0.045), trouserMat);
    cargoPocket.position.set(0, -0.20, zSide * 0.095);
    hip.add(cargoPocket);

    // Knee Pivot at bottom of thigh
    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    // Sculpted hard-shell tactical knee pad
    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.13, 0.145), gearDarkMat);
    kneePad.position.set(0.068, 0.0, 0);
    knee.add(kneePad);

    const kneeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 8, 6),
      plateMat
    );
    kneeCap.scale.set(0.65, 1.05, 0.92);
    kneeCap.position.set(0.092, 0.0, 0);
    knee.add(kneeCap);

    // Tapered shin
    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.074, 0.34, 10),
      trouserMat
    );
    shin.position.set(-0.01, -0.17, 0);
    knee.add(shin);

    // Ankle / Combat Boot Pivot
    const ankle = new THREE.Group();
    ankle.position.set(0, -0.34, 0);
    knee.add(ankle);

    const bootShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.088, 0.14, 10),
      bootMat
    );
    bootShaft.position.set(0, -0.04, 0);
    ankle.add(bootShaft);

    const bootToe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.095, 0.155), bootMat);
    bootToe.position.set(0.075, -0.075, 0);
    ankle.add(bootToe);

    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.035, 0.165), gearDarkMat);
    bootSole.position.set(0.065, -0.115, 0);
    ankle.add(bootSole);

    return { hip, knee, ankle };
  };

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);
  lowerBody.add(leftLeg.hip, rightLeg.hip);

  // Pelvis / Battle Belt / Holster / Dump Pouch
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.16, 0.48), trouserMat);
  pelvis.position.set(0, 0.88, 0);
  lowerBody.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.085, 0.52), gearDarkMat);
  belt.position.set(0, 0.92, 0);
  lowerBody.add(belt);

  // Drop-leg tactical holster (+Z) & dump pouch (-Z)
  const holster = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.19, 0.08), gearDarkMat);
  holster.position.set(0.02, 0.77, 0.28);
  lowerBody.add(holster);

  const dumpPouch = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.09), plateMat);
  dumpPouch.position.set(-0.08, 0.83, -0.28);
  lowerBody.add(dumpPouch);

  // --- Upper Body Group (locks onto aim direction +X, breathing, combat lean, recoil) ---
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.94, 0);
  upperBody.rotation.z = -0.06;
  group.add(upperBody);

  // Anatomical tapered combat torso
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.19, 0.54, 10),
    uniformMat
  );
  torso.scale.set(0.76, 1.0, 1.12);
  torso.position.set(0, 0.27, 0);
  upperBody.add(torso);

  // Beveled Front & Rear Ballistic Armor Plates (facing +X / -X)
  const plateGeo = createBeveledArmorPlate(0.40, 0.42, 0.06, 0.74, 0.92, 0.022);
  plateGeo.rotateY(Math.PI * 0.5);

  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.position.set(0.155, 0.30, 0);
  upperBody.add(frontPlate);

  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.position.set(-0.155, 0.30, 0);
  upperBody.add(rearPlate);

  // Cummerbund side armor wraps
  for (const side of [-1, 1]) {
    const cummer = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.06), plateMat);
    cummer.position.set(0, 0.22, side * 0.23);
    upperBody.add(cummer);

    // Padded shoulder straps
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.09), gearDarkMat);
    strap.position.set(0, 0.53, side * 0.145);
    upperBody.add(strap);
  }

  // 3 Chest Magazine Pouches + Pull Tabs
  for (const zOff of [-0.115, 0, 0.115]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.165, 0.088), plateMat);
    pouch.position.set(0.225, 0.20, zOff);
    upperBody.add(pouch);

    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.032, 0.052), gearDarkMat);
    tab.position.set(0.24, 0.295, zOff);
    upperBody.add(tab);
  }

  // High-visibility signature chartreuse-lime IFF chest & shoulder patches
  const chestIff = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.062, 0.15), iffAccentMat);
  chestIff.position.set(0.205, 0.41, 0);
  upperBody.add(chestIff);

  // Tactical Assault Backpack (-X) with hydro/comms pack & flexible whip antenna
  const packMain = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.40, 0.34), gearDarkMat);
  packMain.position.set(-0.27, 0.31, 0);
  upperBody.add(packMain);

  const packTop = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.28), plateMat);
  packTop.position.set(-0.28, 0.52, 0);
  upperBody.add(packTop);

  // Secondary-physics comms whip antenna pivot
  const antennaPivot = new THREE.Group();
  antennaPivot.position.set(-0.30, 0.54, -0.125);
  upperBody.add(antennaPivot);

  const antennaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.020, 0.08, 6), gearDarkMat);
  antennaBase.position.y = 0.04;
  antennaPivot.add(antennaBase);

  const antennaWhip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, 0.50, 5), gearDarkMat);
  antennaWhip.position.y = 0.32;
  antennaPivot.add(antennaWhip);

  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), iffAccentMat);
  antennaTip.position.y = 0.57;
  antennaPivot.add(antennaTip);

  // Sculpted Angled Shoulder Armor Pauldrons
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.12), plateMat);
    pauldron.position.set(0.01, 0.48, side * 0.305);
    pauldron.rotation.x = side * 0.24;
    upperBody.add(pauldron);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.022), iffAccentMat);
    trim.position.set(0.01, 0.50, side * 0.365);
    upperBody.add(trim);
  }

  // --- Head & Ballistic FAST Helmet (centered around Y = 1.68 world) ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0.03, 0.72, 0);
  upperBody.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.14, 10), gearDarkMat);
  neck.position.set(0, -0.10, 0);
  headGroup.add(neck);

  // Balaclava head core
  const headCore = new THREE.Mesh(new THREE.SphereGeometry(0.168, 12, 10), gearDarkMat);
  headGroup.add(headCore);

  // Ballistic FAST helmet shell
  const helmetDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.208, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.60),
    helmetMat
  );
  helmetDome.position.set(-0.01, 0.032, 0);
  headGroup.add(helmetDome);

  // Rear counterweight battery pouch
  const helmetBack = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.28), plateMat);
  helmetBack.position.set(-0.15, 0.02, 0);
  headGroup.add(helmetBack);

  // Crown IFF strobe beacon
  const helmetStrobe = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.028, 0.055), iffAccentMat);
  helmetStrobe.position.set(-0.03, 0.242, 0);
  headGroup.add(helmetStrobe);

  // ARC side rails + Peltor tactical ear-pro headset cups
  for (const side of [-1, 1]) {
    const arcRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.03), gearDarkMat);
    arcRail.position.set(-0.01, 0.055, side * 0.195);
    headGroup.add(arcRail);

    const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.058, 10), gearDarkMat);
    earCup.rotation.x = Math.PI * 0.5;
    earCup.position.set(-0.015, -0.015, side * 0.202);
    headGroup.add(earCup);
  }

  // Glossy curved ballistic eye visor
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.178, 0.176, 0.088, 12, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
    visorMat
  );
  visor.rotation.y = Math.PI * 0.5;
  visor.position.set(0.015, 0.015, 0);
  headGroup.add(visor);

  // NVG shroud + stowed dual-tube GPNVG mount
  const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.105), gearDarkMat);
  nvgMount.position.set(0.185, 0.135, 0);
  headGroup.add(nvgMount);

  for (const side of [-1, 1]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.029, 0.115, 8), gearDarkMat);
    tube.rotation.z = Math.PI * 0.5 - 0.32;
    tube.position.set(0.225, 0.175, side * 0.056);
    headGroup.add(tube);

    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.014, 8), nvgLensMat);
    lens.rotation.z = Math.PI * 0.5 - 0.32;
    lens.position.set(0.278, 0.196, side * 0.056);
    headGroup.add(lens);
  }

  // --- Articulated Arms (shoulders animate with recoil & multi-stage reload) ---
  const rightArmGroup = new THREE.Group();
  upperBody.add(rightArmGroup);

  const rightUpperArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.066, 0.28, 9),
    uniformMat
  );
  rightUpperArm.position.set(0.08, 0.36, 0.31);
  rightUpperArm.rotation.z = 0.45;
  rightArmGroup.add(rightUpperArm);

  const rightForearm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.056, 0.28, 9),
    uniformMat
  );
  rightForearm.rotation.z = Math.PI * 0.5;
  rightForearm.position.set(0.25, 0.25, 0.27);
  rightForearm.rotation.y = 0.22;
  rightArmGroup.add(rightForearm);

  const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.095, 0.095), gearDarkMat);
  rightHand.position.set(0.39, 0.24, 0.22);
  rightArmGroup.add(rightHand);

  // Left support arm (pivots from left shoulder for reload magazine swap!)
  const leftShoulderPivot = new THREE.Group();
  leftShoulderPivot.position.set(0.06, 0.44, -0.28);
  upperBody.add(leftShoulderPivot);

  const leftUpperArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.066, 0.30, 9),
    uniformMat
  );
  leftUpperArm.position.set(0.08, -0.08, -0.01);
  leftUpperArm.rotation.z = 0.65;
  leftUpperArm.rotation.y = -0.35;
  leftShoulderPivot.add(leftUpperArm);

  const leftForearm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.060, 0.054, 0.42, 9),
    uniformMat
  );
  leftForearm.rotation.z = Math.PI * 0.5;
  leftForearm.position.set(0.39, -0.20, 0.23);
  leftForearm.rotation.y = -0.68;
  leftShoulderPivot.add(leftForearm);

  const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.105), gearDarkMat);
  leftHand.position.set(0.58, -0.22, 0.45);
  leftShoulderPivot.add(leftHand);

  // --- Swappable 3D Weapon Rig ---
  const weaponAnchor = new THREE.Group();
  weaponAnchor.position.set(0.22, 0.26, 0.22);
  upperBody.add(weaponAnchor);

  const weaponRecoilGroup = new THREE.Group();
  weaponAnchor.add(weaponRecoilGroup);

  // Moving mechanical weapon sub-parts
  let pistolSlide: THREE.Group;
  let rifleMag: THREE.Mesh;
  let shotgunPump: THREE.Group;

  // 0) M9-S Service Pistol ('pistol')
  const pistolGroup = new THREE.Group();
  {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.155, 0.056), gunPolymerMat);
    grip.position.set(0.28, -0.064, 0);
    grip.rotation.z = 0.24;
    pistolGroup.add(grip);

    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.026, 0.062), tierAccentMat);
    magBase.position.set(0.262, -0.142, 0);
    magBase.rotation.z = 0.24;
    pistolGroup.add(magBase);

    const lowerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.052, 0.058), gunPolymerMat);
    lowerFrame.position.set(0.40, 0.018, 0);
    pistolGroup.add(lowerFrame);

    const guardBottom = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.042), gunPolymerMat);
    guardBottom.position.set(0.385, -0.044, 0);
    pistolGroup.add(guardBottom);

    const guardFront = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.054, 0.042), gunPolymerMat);
    guardFront.position.set(0.436, -0.018, 0);
    pistolGroup.add(guardFront);

    // Blowback machined slide group
    pistolSlide = new THREE.Group();
    pistolGroup.add(pistolSlide);

    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.072, 0.066), gunSteelMat);
    slide.position.set(0.40, 0.066, 0);
    pistolSlide.add(slide);

    const ejectionPort = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.016, 0.048), gunPolymerMat);
    ejectionPort.position.set(0.41, 0.100, 0.008);
    pistolSlide.add(ejectionPort);

    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.054), gunPolymerMat);
    rearSight.position.set(0.25, 0.110, 0);
    pistolSlide.add(rearSight);

    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.018), gunAccentMat);
    frontSight.position.set(0.56, 0.110, 0);
    pistolSlide.add(frontSight);

    const tritiumDot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), iffAccentMat);
    tritiumDot.position.set(0.56, 0.122, 0);
    pistolSlide.add(tritiumDot);

    const microRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.020, 0.048), gunAccentMat);
    microRail.position.set(0.50, -0.015, 0);
    pistolGroup.add(microRail);

    const tacLight = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.11, 8), gunPolymerMat);
    tacLight.rotation.z = Math.PI * 0.5;
    tacLight.position.set(0.52, -0.036, 0);
    pistolGroup.add(tacLight);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.14, 8), gunSteelMat);
    barrel.rotation.z = Math.PI * 0.5;
    barrel.position.set(0.625, 0.064, 0);
    pistolGroup.add(barrel);
  }

  // 1) M41-V Carbine ('rifle')
  const rifleGroup = new THREE.Group();
  {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.135, 0.072), gunPolymerMat);
    stock.position.set(-0.08, -0.01, 0);
    rifleGroup.add(stock);

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.086), gunSteelMat);
    receiver.position.set(0.26, 0.02, 0);
    rifleGroup.add(receiver);

    // Tier accent receiver rail strip
    const railStrip = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.024, 0.056), tierAccentMat);
    railStrip.position.set(0.46, 0.095, 0);
    rifleGroup.add(railStrip);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.065), gunPolymerMat);
    grip.position.set(0.16, -0.10, 0);
    grip.rotation.z = 0.24;
    rifleGroup.add(grip);

    // Detachable curved 30-round PMAG
    rifleMag = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.25, 0.062), gunAccentMat);
    rifleMag.position.set(0.36, -0.145, 0);
    rifleMag.rotation.z = 0.22;
    rifleGroup.add(rifleMag);

    // Vented M-LOK handguard
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.092), gunPolymerMat);
    handguard.position.set(0.66, 0.03, 0);
    rifleGroup.add(handguard);

    // PEQ-15 tactical laser box
    const peq = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.068), gunAccentMat);
    peq.position.set(0.76, 0.08, 0.06);
    rifleGroup.add(peq);

    // Barrel + tactical suppressor + locking collar
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.34, 8), gunSteelMat);
    barrel.rotation.z = Math.PI * 0.5;
    barrel.position.set(1.00, 0.03, 0);
    rifleGroup.add(barrel);

    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.26, 10), gunPolymerMat);
    suppressor.rotation.z = Math.PI * 0.5;
    suppressor.position.set(1.21, 0.03, 0);
    rifleGroup.add(suppressor);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.038, 10), gunSteelMat);
    collar.rotation.z = Math.PI * 0.5;
    collar.position.set(1.09, 0.03, 0);
    rifleGroup.add(collar);

    // EOTech holographic optic hood + red reticle glint
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.078), gunPolymerMat);
    optic.position.set(0.28, 0.14, 0);
    rifleGroup.add(optic);

    const reticle = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 5), opticRedMat);
    reticle.position.set(0.32, 0.145, 0);
    rifleGroup.add(reticle);
  }

  // 2) M890 Breacher ('shotgun')
  const shotgunGroup = new THREE.Group();
  {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.08), gunPolymerMat);
    stock.position.set(-0.08, -0.02, 0);
    stock.rotation.z = 0.08;
    shotgunGroup.add(stock);

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.155, 0.102), gunSteelMat);
    receiver.position.set(0.24, 0.02, 0);
    shotgunGroup.add(receiver);

    // 4-shell side-saddle carrier (+Z outer face)
    for (let i = 0; i < 4; i++) {
      const sx = 0.12 + i * 0.068;
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.095, 7), shellRedMat);
      sh.position.set(sx, 0.025, 0.066);
      shotgunGroup.add(sh);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.026, 7), brassMat);
      cap.position.set(sx, -0.025, 0.066);
      shotgunGroup.add(cap);
    }

    const heavyBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.80, 10), gunSteelMat);
    heavyBarrel.rotation.z = Math.PI * 0.5;
    heavyBarrel.position.set(0.84, 0.05, 0);
    shotgunGroup.add(heavyBarrel);

    // Breacher muzzle choke
    const choke = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.040, 0.08, 10), tierAccentMat);
    choke.rotation.z = Math.PI * 0.5;
    choke.position.set(1.22, 0.05, 0);
    shotgunGroup.add(choke);

    const heatshield = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.062, 0.096), gunPolymerMat);
    heatshield.position.set(0.74, 0.078, 0);
    shotgunGroup.add(heatshield);

    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.72, 8), gunSteelMat);
    magTube.rotation.z = Math.PI * 0.5;
    magTube.position.set(0.80, -0.02, 0);
    shotgunGroup.add(magTube);

    // Animated pump forend group
    shotgunPump = new THREE.Group();
    shotgunGroup.add(shotgunPump);

    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.105, 0.118), gunAccentMat);
    pump.position.set(0.68, -0.02, 0);
    shotgunPump.add(pump);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.07), gunPolymerMat);
    grip.position.set(0.12, -0.09, 0);
    grip.rotation.z = 0.28;
    shotgunGroup.add(grip);
  }

  // 3) XM-7 Kinetic Railgun ('railgun')
  const railgunGroup = new THREE.Group();
  {
    const batteryStock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.11), gunPolymerMat);
    batteryStock.position.set(-0.04, 0.01, 0);
    railgunGroup.add(batteryStock);

    const heavyReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.20, 0.132), gunSteelMat);
    heavyReceiver.position.set(0.32, 0.03, 0);
    railgunGroup.add(heavyReceiver);

    // Twin parallel accelerator rails
    const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.066, 0.102), gunSteelMat);
    upperRail.position.set(1.00, 0.095, 0);
    railgunGroup.add(upperRail);

    const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.066, 0.102), gunSteelMat);
    lowerRail.position.set(0.99, -0.025, 0);
    railgunGroup.add(lowerRail);

    // Tier accent cheek rails
    const cheekRail = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.035, 0.142), tierAccentMat);
    cheekRail.position.set(0.32, 0.08, 0);
    railgunGroup.add(cheekRail);

    // 4 Glowing electromagnetic accelerator capacitor coils
    for (let i = 0; i < 4; i++) {
      const coil = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.058, 0.072), railCoilMat);
      coil.position.set(0.68 + i * 0.18, 0.035, 0);
      railgunGroup.add(coil);
    }

    const opticShroud = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.095, 0.092), gunPolymerMat);
    opticShroud.position.set(0.42, 0.165, 0);
    railgunGroup.add(opticShroud);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.07), gunPolymerMat);
    grip.position.set(0.18, -0.11, 0);
    grip.rotation.z = 0.22;
    railgunGroup.add(grip);
  }

  // 4) MP-9X Vector SMG ('smg')
  const smgGroup = new THREE.Group();
  {
    const foldStock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.095, 0.056), gunPolymerMat);
    foldStock.position.set(-0.02, 0.02, 0);
    smgGroup.add(foldStock);

    const upperBodySmg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.125, 0.082), gunSteelMat);
    upperBodySmg.position.set(0.28, 0.035, 0);
    smgGroup.add(upperBodySmg);

    const lowerKriss = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.145, 0.074), gunPolymerMat);
    lowerKriss.position.set(0.42, -0.055, 0);
    lowerKriss.rotation.z = -0.16;
    smgGroup.add(lowerKriss);

    const stickMag = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.27, 0.048), gunAccentMat);
    stickMag.position.set(0.45, -0.18, 0);
    stickMag.rotation.z = -0.22;
    smgGroup.add(stickMag);

    const smgGrip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.06), gunPolymerMat);
    smgGrip.position.set(0.16, -0.085, 0);
    smgGrip.rotation.z = 0.24;
    smgGroup.add(smgGrip);

    const smgRail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.052), tierAccentMat);
    smgRail.position.set(0.32, 0.105, 0);
    smgGroup.add(smgRail);

    const microOptic = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.068, 0.062), gunPolymerMat);
    microOptic.position.set(0.26, 0.145, 0);
    smgGroup.add(microOptic);

    const smgReticle = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 5), opticRedMat);
    smgReticle.position.set(0.29, 0.15, 0);
    smgGroup.add(smgReticle);

    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.24, 8), gunSteelMat);
    shroud.rotation.z = Math.PI * 0.5;
    shroud.position.set(0.60, 0.035, 0);
    smgGroup.add(shroud);
  }

  // 5) M200-K Anti-Materiel Sniper ('sniper')
  const sniperGroup = new THREE.Group();
  {
    const chassisStock = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.145, 0.078), gunPolymerMat);
    chassisStock.position.set(-0.10, -0.01, 0);
    sniperGroup.add(chassisStock);

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.15, 0.094), gunSteelMat);
    receiver.position.set(0.30, 0.02, 0);
    sniperGroup.add(receiver);

    const sniperRail = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.025, 0.058), tierAccentMat);
    sniperRail.position.set(0.52, 0.105, 0);
    sniperGroup.add(sniperRail);

    const boxMag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.066), gunAccentMat);
    boxMag.position.set(0.34, -0.11, 0);
    sniperGroup.add(boxMag);

    const sniperGrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.065), gunPolymerMat);
    sniperGrip.position.set(0.13, -0.10, 0);
    sniperGrip.rotation.z = 0.22;
    sniperGroup.add(sniperGrip);

    const longHandguard = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.105, 0.088), gunPolymerMat);
    longHandguard.position.set(0.76, 0.03, 0);
    sniperGroup.add(longHandguard);

    const longBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.030, 0.62, 8), gunSteelMat);
    longBarrel.rotation.z = Math.PI * 0.5;
    longBarrel.position.set(1.24, 0.04, 0);
    sniperGroup.add(longBarrel);

    const heavySuppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.36, 10), gunPolymerMat);
    heavySuppressor.rotation.z = Math.PI * 0.5;
    heavySuppressor.position.set(1.62, 0.04, 0);
    sniperGroup.add(heavySuppressor);

    // Long-range magnified optic scope + rings
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.48, 10), gunSteelMat);
    scopeTube.rotation.z = Math.PI * 0.5;
    scopeTube.position.set(0.38, 0.185, 0);
    sniperGroup.add(scopeTube);

    const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.042, 0.12, 10), gunPolymerMat);
    scopeBell.rotation.z = Math.PI * 0.5;
    scopeBell.position.set(0.64, 0.185, 0);
    sniperGroup.add(scopeBell);

    const scopeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.016, 10), opticRedMat);
    scopeLens.rotation.z = Math.PI * 0.5;
    scopeLens.position.set(0.70, 0.185, 0);
    sniperGroup.add(scopeLens);
  }

  // 6) VB-4 Vibro-Katana ('vibro_blade')
  const vibroBladeGroup = new THREE.Group();
  {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.36, 8), gunPolymerMat);
    hilt.rotation.z = Math.PI * 0.5;
    hilt.position.set(0.24, 0.0, 0);
    vibroBladeGroup.add(hilt);

    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.06, 8), tierAccentMat);
    pommel.rotation.z = Math.PI * 0.5;
    pommel.position.set(0.05, 0.0, 0);
    vibroBladeGroup.add(pommel);

    const tsuba = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.14), gunSteelMat);
    tsuba.position.set(0.43, 0.01, 0);
    vibroBladeGroup.add(tsuba);

    // Sleek dark-steel katana spine
    const bladeSpine = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.072, 0.024), gunSteelMat);
    bladeSpine.position.set(1.03, 0.045, 0);
    bladeSpine.rotation.z = 0.045;
    vibroBladeGroup.add(bladeSpine);

    // Glowing chartreuse (#c9df42) high-frequency vibro cutting edge
    const vibroEdge = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.032, 0.014), vibroEdgeMat);
    vibroEdge.position.set(1.05, 0.002, 0);
    vibroEdge.rotation.z = 0.045;
    vibroBladeGroup.add(vibroEdge);

    // Angled tanto tip
    const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 4), vibroEdgeMat);
    bladeTip.rotation.z = -Math.PI * 0.5 + 0.06;
    bladeTip.position.set(1.72, 0.055, 0);
    vibroBladeGroup.add(bladeTip);
  }

  // 7) AX-9 Kinetic Breaching Axe ('breach_axe')
  const breachAxeGroup = new THREE.Group();
  {
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 1.38, 8), gunPolymerMat);
    haft.rotation.z = Math.PI * 0.5;
    haft.position.set(0.64, 0.0, 0);
    breachAxeGroup.add(haft);

    const gripWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.38, 8), gunAccentMat);
    gripWrap.rotation.z = Math.PI * 0.5;
    gripWrap.position.set(0.26, 0.0, 0);
    breachAxeGroup.add(gripWrap);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.12), tierAccentMat);
    collar.position.set(1.24, 0.0, 0);
    breachAxeGroup.add(collar);

    // Heavy armored axe head
    const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.068), gunSteelMat);
    axeHead.position.set(1.28, -0.14, 0);
    breachAxeGroup.add(axeHead);

    // Rear breaching spike
    const rearPick = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 4), gunSteelMat);
    rearPick.position.set(1.26, 0.18, 0);
    breachAxeGroup.add(rearPick);

    // Glowing orange-amber (#ff9d3b) kinetic bevel edge
    const kineticEdge = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.085, 0.032), axeEdgeMat);
    kineticEdge.position.set(1.30, -0.34, 0);
    breachAxeGroup.add(kineticEdge);
  }

  const weapons: Record<RenderWeaponKind, THREE.Group> = {
    pistol: pistolGroup,
    rifle: rifleGroup,
    shotgun: shotgunGroup,
    railgun: railgunGroup,
    smg: smgGroup,
    sniper: sniperGroup,
    vibro_blade: vibroBladeGroup,
    breach_axe: breachAxeGroup,
  };

  weaponRecoilGroup.add(
    pistolGroup,
    rifleGroup,
    shotgunGroup,
    railgunGroup,
    smgGroup,
    sniperGroup,
    vibroBladeGroup,
    breachAxeGroup
  );

  const muzzleFlash = createMuzzleFlashStar(1.0);
  weaponRecoilGroup.add(muzzleFlash);

  const weaponTipMap: Record<RenderWeaponKind, { x: number; y: number }> = {
    pistol: { x: 0.71, y: 0.064 },
    rifle: { x: 1.33, y: 0.03 },
    shotgun: { x: 1.24, y: 0.03 },
    railgun: { x: 1.44, y: 0.03 },
    smg: { x: 0.74, y: 0.035 },
    sniper: { x: 1.80, y: 0.04 },
    vibro_blade: { x: 1.65, y: 0.04 },
    breach_axe: { x: 1.36, y: -0.15 },
  };

  const muzzleLocalPos = new THREE.Vector3(1.55, 1.18, 0.22);
  let activeWeapon: RenderWeaponKind = 'rifle';
  let activeTier: GearTier | null = null;

  const setWeapon = (kind: RenderWeaponKind): void => {
    activeWeapon = kind;
    (Object.keys(weapons) as RenderWeaponKind[]).forEach((k) => {
      weapons[k].visible = k === kind;
    });

    if (kind === 'pistol') {
      rightUpperArm.position.set(0.15, 0.35, 0.30);
      rightUpperArm.rotation.set(0, 0.14, 0.88);
      rightForearm.position.set(0.36, 0.27, 0.25);
      rightForearm.rotation.set(0, 0.16, Math.PI * 0.5);
      rightHand.position.set(0.50, 0.25, 0.22);

      leftUpperArm.position.set(0.09, -0.09, 0.01);
      leftUpperArm.rotation.set(0, -0.34, 0.88);
      leftForearm.position.set(0.30, -0.18, 0.26);
      leftForearm.rotation.set(0, -0.66, Math.PI * 0.5);
      leftHand.position.set(0.43, -0.20, 0.47);
    } else {
      rightUpperArm.position.set(0.08, 0.36, 0.31);
      rightUpperArm.rotation.set(0, 0, 0.45);
      rightForearm.position.set(0.25, 0.25, 0.27);
      rightForearm.rotation.set(0, 0.22, Math.PI * 0.5);
      rightHand.position.set(0.39, 0.24, 0.22);

      leftUpperArm.position.set(0.08, -0.08, -0.01);
      leftUpperArm.rotation.set(0, -0.35, 0.65);
      leftForearm.position.set(0.39, -0.20, 0.23);
      leftForearm.rotation.set(0, -0.68, Math.PI * 0.5);
      leftHand.position.set(0.58, -0.22, 0.45);
    }

    const tip = weaponTipMap[kind];
    muzzleFlash.position.set(tip.x, tip.y, 0);
    muzzleLocalPos.set(0.22 + tip.x, 1.18 + (tip.y - 0.03), 0.22);
  };

  setWeapon('rifle');
  setShadows(group, true, true);
  setShadows(muzzleFlash, false, false);
  setShadows(contactShadow, false, false);

  let animTime = 0;
  let flashSpin = 0;
  let lowerRelYaw = 0.22; // bladed combat stance offset
  let smoothMoveBlend = 0;
  let antennaBendX = 0;
  let antennaBendZ = 0;
  let pumpTimer = 0;
  let prevMuzzleFlash = 0;
  let meleeSwingDir = 1;
  let hitFlinch = 0;
  let prevHitFlash = 0;

  const hitColor = new THREE.Color(0xc93b2b);
  const medColor = new THREE.Color(0x3a8c4e);
  const zeroColor = new THREE.Color(0x000000);

  const tierColors: Record<GearTier, { base: number; emissive: number; intensity: number }> = {
    1: { base: 0x555952, emissive: 0x000000, intensity: 0.0 },
    2: { base: 0x4f7850, emissive: 0x2a542c, intensity: 0.18 },
    3: { base: 0x3b76ad, emissive: 0x225a94, intensity: 0.32 },
    4: { base: 0xd4962c, emissive: 0xb06e14, intensity: 0.45 },
    5: { base: 0xb8e038, emissive: 0x90c41e, intensity: 0.65 },
  };

  const update = (state: RenderPlayerState, dt: number): void => {
    animTime += dt;

    if (state.weaponKind !== activeWeapon) {
      setWeapon(state.weaponKind);
    }
    if (state.weaponTier !== activeTier) {
      activeTier = state.weaponTier;
      const tc = tierColors[state.weaponTier] ?? tierColors[1];
      tierAccentMat.color.setHex(tc.base);
      tierAccentMat.emissive.setHex(tc.emissive);
      tierAccentMat.emissiveIntensity = tc.intensity;
    }

    // 1. Face aim direction cleanly (-angle maps +X to (cos(angle), sin(angle)))
    group.rotation.y = -state.angle;

    // 2. Detect new shot & hit impulses
    const isMeleeWeapon =
      state.weaponKind === 'vibro_blade' || state.weaponKind === 'breach_axe';
    const shotJustFired = state.muzzleFlashTimer > prevMuzzleFlash + 0.01;
    prevMuzzleFlash = state.muzzleFlashTimer;
    if (shotJustFired && state.weaponKind === 'shotgun') {
      pumpTimer = 0.24;
    }
    if (shotJustFired && isMeleeWeapon) {
      meleeSwingDir = -meleeSwingDir;
    }
    if (pumpTimer > 0) {
      pumpTimer = Math.max(0, pumpTimer - dt);
    }

    if (state.hitFlashTimer > prevHitFlash + 0.02) {
      hitFlinch = 1.0;
    }
    prevHitFlash = state.hitFlashTimer;
    hitFlinch = Math.max(0, hitFlinch - dt * 6.5);

    // 3. Upper/Lower Body Split + 2-Joint Articulated Legs
    const speed = Math.hypot(state.vx, state.vy);
    const isMoving = state.moving && speed > 4;
    const moveTarget = isMoving ? 1 : 0;
    smoothMoveBlend += (moveTarget - smoothMoveBlend) * Math.min(1, dt * 14);

    let strideSign = 1;
    let targetLowerYaw = 0.22; // tactical bladed stance when idle
    if (isMoving) {
      const moveAngle = Math.atan2(state.vy, state.vx);
      let rel = normalizeAngle(moveAngle - state.angle);
      if (Math.abs(rel) > Math.PI * 0.56) {
        // Backpedaling: keep hips forward-ish and reverse leg stride
        rel = normalizeAngle(rel + Math.PI);
        strideSign = -1;
      }
      targetLowerYaw = -Math.max(-0.95, Math.min(0.95, rel));
    }
    lowerRelYaw = dampAngle(lowerRelYaw, targetLowerYaw, 14, dt);
    lowerBody.rotation.y = lowerRelYaw;

    const cycle = state.walkCycle * strideSign;
    const stride = Math.sin(cycle);
    const cosCycle = Math.cos(cycle);

    // Left & Right 2-joint hip + knee + ankle articulation
    const lHipRun = stride * 0.62;
    const rHipRun = -stride * 0.62;
    const lKneeRun = Math.max(0.08, -cosCycle * 0.72 + 0.26);
    const rKneeRun = Math.max(0.08, cosCycle * 0.72 + 0.26);

    // Idle combat-ready slight knee bend
    const lHipIdle = 0.14;
    const rHipIdle = -0.14;
    const idleKnee = 0.18;

    leftLeg.hip.rotation.z = lHipIdle * (1 - smoothMoveBlend) + lHipRun * smoothMoveBlend;
    rightLeg.hip.rotation.z = rHipIdle * (1 - smoothMoveBlend) + rHipRun * smoothMoveBlend;
    leftLeg.knee.rotation.z = -(idleKnee * (1 - smoothMoveBlend) + lKneeRun * smoothMoveBlend);
    rightLeg.knee.rotation.z = -(idleKnee * (1 - smoothMoveBlend) + rKneeRun * smoothMoveBlend);
    leftLeg.ankle.rotation.z = (cosCycle * 0.22) * smoothMoveBlend;
    rightLeg.ankle.rotation.z = (-cosCycle * 0.22) * smoothMoveBlend;

    // 4. Upper Body Breathing, Stride Bob, Lean, and Hit Flinch
    const breath = Math.sin(animTime * 2.6) * 0.014;
    const runBob = Math.abs(stride) * 0.055 * smoothMoveBlend;
    upperBody.position.y = 0.94 + breath * (1 - smoothMoveBlend) + runBob;

    const recoilUnits = Math.min(0.32, Math.max(0, state.recoilOffset * 0.068));
    const flinchTilt = hitFlinch * 0.18;

    upperBody.rotation.y = stride * 0.065 * smoothMoveBlend;
    upperBody.rotation.z = -0.06 - 0.085 * smoothMoveBlend + recoilUnits * 0.32 + flinchTilt;
    upperBody.rotation.x = Math.sin(animTime * 1.4) * 0.012 * (1 - smoothMoveBlend);

    // Head subtle counter-stabilization & idle micro-scan
    headGroup.rotation.z = -upperBody.rotation.z * 0.55 - recoilUnits * 0.25;
    headGroup.rotation.y = Math.sin(animTime * 1.15) * 0.055 * (1 - smoothMoveBlend);

    // 5. Weapon Recoil + Multi-Stage Tactical Reload Animation
    const reloadP = state.reloading ? Math.max(0, Math.min(1, state.reloadProgress)) : 1;
    let targetWeaponRotY = 0;
    let targetWeaponRotZ = recoilUnits * 0.44;
    let targetWeaponRotX = 0;
    let leftArmRotX = 0;
    let leftArmRotY = 0;
    let leftArmRotZ = 0;
    let magDropY = 0;

    if (isMeleeWeapon && state.muzzleFlashTimer > 0) {
      // Snappy horizontal cleave swing animation for Vibro-Katana & Breach Axe
      const swingDur = state.weaponKind === 'breach_axe' ? 0.16 : 0.12;
      const swingP = 1 - Math.max(0, Math.min(1, state.muzzleFlashTimer / swingDur));
      targetWeaponRotY = meleeSwingDir * (-1.45 + swingP * 2.9);
      targetWeaponRotZ = -0.28 + Math.sin(swingP * Math.PI) * 0.42;
      targetWeaponRotX = meleeSwingDir * 0.45;
    } else if (state.reloading) {
      if (reloadP < 0.22) {
        // Stage 1: Cant weapon sideways & tilt up
        const t = reloadP / 0.22;
        targetWeaponRotY = 0.42 * t;
        targetWeaponRotZ = 0.28 * t;
        targetWeaponRotX = -0.48 * t;
        leftArmRotZ = -0.45 * t;
        leftArmRotY = -0.25 * t;
      } else if (reloadP < 0.68) {
        // Stage 2: Drop old magazine & seat fresh mag
        const t = (reloadP - 0.22) / 0.46;
        targetWeaponRotY = 0.42;
        targetWeaponRotZ = 0.28;
        targetWeaponRotX = -0.48;
        const dip = Math.sin(t * Math.PI);
        leftArmRotZ = -0.45 - dip * 0.55;
        leftArmRotY = -0.25 - dip * 0.22;
        leftArmRotX = dip * 0.25;
        magDropY = -dip * 0.22;
      } else if (reloadP < 0.88) {
        // Stage 3: Rack bolt / charging handle snap
        const t = (reloadP - 0.68) / 0.20;
        const rack = Math.sin(t * Math.PI);
        targetWeaponRotY = 0.34 * (1 - t * 0.4);
        targetWeaponRotZ = 0.22 - rack * 0.14;
        targetWeaponRotX = -0.35 * (1 - t * 0.4);
        leftArmRotZ = -0.25 + rack * 0.18;
        leftArmRotY = -0.12 - rack * 0.22;
      } else {
        // Stage 4: Smooth return to combat ready
        const t = (reloadP - 0.88) / 0.12;
        const rem = 1 - t;
        targetWeaponRotY = 0.20 * rem;
        targetWeaponRotZ = 0.12 * rem;
        targetWeaponRotX = -0.20 * rem;
      }
    }

    const lerpSpeed = Math.min(1, dt * (isMeleeWeapon && state.muzzleFlashTimer > 0 ? 34 : 18));
    weaponRecoilGroup.position.x = isMeleeWeapon ? 0.08 : -recoilUnits;
    weaponRecoilGroup.position.y = Math.sin(animTime * 2.6) * 0.008 * (1 - smoothMoveBlend);
    weaponRecoilGroup.rotation.y += (targetWeaponRotY - weaponRecoilGroup.rotation.y) * lerpSpeed;
    weaponRecoilGroup.rotation.z += (targetWeaponRotZ - weaponRecoilGroup.rotation.z) * lerpSpeed;
    weaponRecoilGroup.rotation.x += (targetWeaponRotX - weaponRecoilGroup.rotation.x) * lerpSpeed;

    // Right arm subtly absorbs weapon recoil
    rightArmGroup.position.x = -recoilUnits * 0.65;

    // Left shoulder pivot smoothly animates reload & recoil
    leftShoulderPivot.position.x = 0.06 - recoilUnits * 0.55;
    leftShoulderPivot.rotation.x += (leftArmRotX - leftShoulderPivot.rotation.x) * lerpSpeed;
    leftShoulderPivot.rotation.y += (leftArmRotY - leftShoulderPivot.rotation.y) * lerpSpeed;
    leftShoulderPivot.rotation.z += (leftArmRotZ - leftShoulderPivot.rotation.z) * lerpSpeed;

    // Mechanical weapon animations:
    // - Pistol slide blowback
    pistolSlide.position.x = -Math.min(0.09, recoilUnits * 0.42);
    // - Rifle magazine drop/insert during reload
    rifleMag.position.y = -0.145 + magDropY;
    // - Shotgun pump rack after shot
    if (pumpTimer > 0) {
      const pFrac = Math.sin((pumpTimer / 0.24) * Math.PI);
      shotgunPump.position.x = -pFrac * 0.18;
    } else {
      shotgunPump.position.x *= 0.8;
    }
    // - Railgun coils surge on discharge & pulse subtly
    if (state.weaponKind === 'railgun') {
      const surge = state.muzzleFlashTimer > 0 ? 2.4 : 0;
      railCoilMat.emissiveIntensity = 0.85 + Math.sin(animTime * 6.0) * 0.22 + surge;
    }

    // 6. Secondary Physics: Comms Whip Antenna Inertia + IFF Strobe Pulse
    const targetAntBendZ = 0.14 + smoothMoveBlend * 0.34 + recoilUnits * 0.85;
    const targetAntBendX = Math.sin(animTime * 5.2) * (0.04 + smoothMoveBlend * 0.12);
    antennaBendZ += (targetAntBendZ - antennaBendZ) * Math.min(1, dt * 10);
    antennaBendX += (targetAntBendX - antennaBendX) * Math.min(1, dt * 10);
    antennaPivot.rotation.z = antennaBendZ;
    antennaPivot.rotation.x = antennaBendX;

    // Subtle tactical helmet IFF beacon heartbeat
    const strobe = Math.pow(0.5 + 0.5 * Math.sin(animTime * 4.2), 6);
    iffAccentMat.emissiveIntensity = 0.55 + strobe * 1.35;

    // 7. Muzzle flash star toggle (hidden for melee weapons)
    if (state.muzzleFlashTimer > 0 && !isMeleeWeapon) {
      muzzleFlash.visible = true;
      flashSpin += 1.9 + dt * 45;
      muzzleFlash.rotation.x = flashSpin;
      const wScale =
        state.weaponKind === 'shotgun'
          ? 1.38
          : state.weaponKind === 'railgun' || state.weaponKind === 'sniper'
            ? 1.28
            : state.weaponKind === 'pistol' || state.weaponKind === 'smg'
              ? 0.74
              : 0.96;
      const jitter = 0.85 + (Math.sin(flashSpin * 3.7) * 0.5 + 0.5) * 0.35;
      muzzleFlash.scale.setScalar(wScale * jitter);
    } else {
      muzzleFlash.visible = false;
    }

    // 8. Hit flash / medkit pulse tint on armor materials
    if (state.hitFlashTimer > 0) {
      const intensity = Math.min(0.85, state.hitFlashTimer * 6.0);
      for (const m of reactiveMats) {
        m.emissive.copy(hitColor);
        m.emissiveIntensity = intensity;
      }
    } else if (state.medkitPulseTimer > 0) {
      const intensity = Math.min(0.55, state.medkitPulseTimer * 2.4);
      for (const m of reactiveMats) {
        m.emissive.copy(medColor);
        m.emissiveIntensity = intensity;
      }
    } else {
      for (const m of reactiveMats) {
        m.emissive.copy(zeroColor);
        m.emissiveIntensity = 0;
      }
    }
  };

  return {
    group,
    weapons,
    setWeapon,
    update,
    muzzleLocalPos,
  };
}

// ============================================================================
// 2. CHITINOUS ALIEN INSECTOID ENEMY RIGS (facing +X)
// ============================================================================
interface ArticulatedLeg {
  pivot: THREE.Group;
  kneePivot: THREE.Group;
  side: number;
  phaseOffset: number;
  baseRotY: number;
  baseKneeX: number;
}

function buildInsectLeg(
  chitinMat: THREE.Material,
  clawMat: THREE.Material,
  side: number,
  xPos: number,
  yPos: number,
  zPos: number,
  upperLen: number,
  lowerLen: number,
  thickness: number,
  baseRotY: number,
  phaseOffset: number
): ArticulatedLeg {
  const pivot = new THREE.Group();
  pivot.position.set(xPos, yPos, zPos);
  pivot.rotation.y = baseRotY;

  // Coxa socket joint
  const coxa = new THREE.Mesh(new THREE.SphereGeometry(thickness * 0.72, 6, 5), clawMat);
  pivot.add(coxa);

  // Upper femur extending outward (+Z * side) and slightly up
  const femur = new THREE.Mesh(
    new THREE.CylinderGeometry(thickness * 0.48, thickness * 0.66, upperLen, 6),
    chitinMat
  );
  const femurTilt = 0.46; // rises outward
  femur.rotation.x = side * (Math.PI * 0.5 - femurTilt);
  const tipY = Math.sin(femurTilt) * upperLen;
  const tipZ = side * Math.cos(femurTilt) * upperLen;
  femur.position.set(0, tipY * 0.5, tipZ * 0.5);
  pivot.add(femur);

  // Articulated Knee Pivot at distal end of femur
  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, tipY, tipZ);
  pivot.add(kneePivot);

  const kneeBulb = new THREE.Mesh(new THREE.SphereGeometry(thickness * 0.62, 6, 5), clawMat);
  kneePivot.add(kneeBulb);

  // Lower sharp tibia/tarsus claw pointing downward and slightly outward
  const baseKneeX = side * 0.24;
  kneePivot.rotation.x = baseKneeX;

  const tarsus = new THREE.Mesh(
    new THREE.ConeGeometry(thickness * 0.56, lowerLen, 6),
    clawMat
  );
  tarsus.rotation.x = Math.PI;
  tarsus.position.set(0, -lowerLen * 0.5, 0);
  kneePivot.add(tarsus);

  return {
    pivot,
    kneePivot,
    side,
    phaseOffset,
    baseRotY,
    baseKneeX,
  };
}

export function createEnemyRig(
  kind: RenderEnemyKind,
  radius: number,
  bossVariant: 0 | 1 | 2 = 0
): EnemyRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const worldR = radius > 5.5 ? radius / 10 : radius;
  const chitinBump = getSharedChitinBump();

  // Soft ground contact shadow disc
  const shadowRadius =
    kind === 'boss'
      ? worldR * 1.15
      : kind === 'charger' || kind === 'shielder'
        ? worldR * 1.1
        : kind === 'wraith'
          ? worldR * 0.92
          : worldR * 1.05;
  const contactShadow = createContactShadowDisc(
    shadowRadius,
    kind === 'boss' ? 0.66 : kind === 'wraith' ? 0.38 : 0.52
  );
  group.add(contactShadow);

  const chitinBaseColor =
    kind === 'swarmer'
      ? 0x262c22
      : kind === 'spitter'
        ? 0x252e23
        : kind === 'charger'
          ? 0x24262a
          : kind === 'stalker'
            ? 0x261d2b
            : kind === 'flanker'
              ? 0x1e2c2e
              : kind === 'bomber'
                ? 0x261c16
                : kind === 'shielder'
                  ? 0x1c252b
                  : kind === 'wraith'
                    ? 0x1a1328
                    : bossVariant === 1
                      ? 0x2d1516
                      : bossVariant === 2
                        ? 0x1c122d
                        : 0x2c201e;

  const chitinMat = new THREE.MeshStandardMaterial({
    color: chitinBaseColor,
    bumpMap: chitinBump,
    bumpScale: 0.032,
    roughness: 0.24,
    metalness: 0.26,
  });

  const darkClawMat = new THREE.MeshStandardMaterial({
    color:
      kind === 'stalker' || kind === 'wraith' || (kind === 'boss' && bossVariant === 2)
        ? 0x181122
        : kind === 'bomber'
          ? 0x17110e
          : 0x151714,
    roughness: 0.28,
    metalness: 0.34,
  });

  const armorPlateMat = new THREE.MeshStandardMaterial({
    color:
      kind === 'charger'
        ? 0x424a54
        : kind === 'flanker'
          ? 0x4b747a
          : kind === 'stalker'
            ? 0x3b2c44
            : kind === 'bomber'
              ? 0x3b2820
              : kind === 'shielder'
                ? 0x3c5261
                : kind === 'wraith'
                  ? 0x422a66
                  : bossVariant === 1
                    ? 0x7c2320
                    : bossVariant === 2
                      ? 0x452a70
                      : 0x3b3531,
    bumpMap: chitinBump,
    bumpScale: 0.025,
    roughness: kind === 'flanker' || kind === 'shielder' ? 0.26 : 0.30,
    metalness: kind === 'flanker' || kind === 'shielder' ? 0.66 : 0.58,
  });

  const eyeColorHex =
    kind === 'stalker'
      ? 0xff5228
      : kind === 'flanker'
        ? 0xffd27a
        : kind === 'bomber'
          ? 0xff8822
          : kind === 'shielder'
            ? 0x55e2ff
            : kind === 'wraith'
              ? 0x55eeff
              : bossVariant === 1
                ? 0xff3624
                : bossVariant === 2
                  ? 0x55eeff
                  : 0xf25822;

  const eyeMat = new THREE.MeshStandardMaterial({
    color: eyeColorHex,
    emissive: new THREE.Color(eyeColorHex),
    emissiveIntensity: kind === 'stalker' || kind === 'wraith' ? 1.65 : 1.35,
    roughness: 0.16,
    metalness: 0.12,
  });

  const bodyMats: THREE.MeshStandardMaterial[] = [chitinMat, darkClawMat, armorPlateMat];
  const legs: ArticulatedLeg[] = [];

  let pulseSacMesh: THREE.Mesh | null = null;
  let pulseSacMat: THREE.MeshStandardMaterial | null = null;
  let creviceMat: THREE.MeshStandardMaterial | null = null;
  let mandibles: [THREE.Group, THREE.Group] | null = null;
  let antennae: [THREE.Group, THREE.Group] | null = null;
  let tailGroup: THREE.Group | null = null;
  let floatRingMesh: THREE.Mesh | null = null;

  if (kind === 'swarmer') {
    const s = worldR / 1.25;
    bodyGroup.scale.setScalar(s);

    // Sculpted predatory thorax
    const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), chitinMat);
    thorax.scale.set(1.25, 0.58, 0.72);
    thorax.position.set(0.06, 0.46, 0);
    bodyGroup.add(thorax);

    // Overlapping dorsal spine plates
    for (let i = 0; i < 3; i++) {
      const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.24 - i * 0.03, 0.42, 5), armorPlateMat);
      ridge.rotation.z = -Math.PI * 0.5 + 0.38;
      ridge.scale.set(0.65, 1.0, 1.08);
      ridge.position.set(0.30 - i * 0.26, 0.62 - i * 0.03, 0);
      bodyGroup.add(ridge);
    }

    // Articulated arched scorpion-raptor tail (-X)
    tailGroup = new THREE.Group();
    tailGroup.position.set(-0.42, 0.46, 0);
    bodyGroup.add(tailGroup);

    const tailBase = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 6), chitinMat);
    tailBase.rotation.z = Math.PI * 0.5 - 0.22;
    tailBase.position.set(-0.28, 0.06, 0);
    tailGroup.add(tailBase);

    const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.38, 5), darkClawMat);
    stinger.rotation.z = Math.PI * 0.5 + 0.25;
    stinger.position.set(-0.62, 0.16, 0);
    tailGroup.add(stinger);

    // Angular predator head + 4 ocular slits
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 9, 7), chitinMat);
    head.scale.set(1.15, 0.74, 0.92);
    head.position.set(0.66, 0.44, 0);
    bodyGroup.add(head);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.09), eyeMat);
      eye.position.set(0.86, 0.49, side * 0.11);
      eye.rotation.y = side * 0.36;
      bodyGroup.add(eye);
    }

    // Twitching sensory antennae
    const lAnt = new THREE.Group();
    lAnt.position.set(0.76, 0.54, -0.10);
    const lAntMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 0.46, 5), darkClawMat);
    lAntMesh.rotation.z = -0.95;
    lAntMesh.rotation.x = -0.45;
    lAntMesh.position.set(0.16, 0.12, -0.09);
    lAnt.add(lAntMesh);

    const rAnt = new THREE.Group();
    rAnt.position.set(0.76, 0.54, 0.10);
    const rAntMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 0.46, 5), darkClawMat);
    rAntMesh.rotation.z = -0.95;
    rAntMesh.rotation.x = 0.45;
    rAntMesh.position.set(0.16, 0.12, 0.09);
    rAnt.add(rAntMesh);

    bodyGroup.add(lAnt, rAnt);
    antennae = [lAnt, rAnt];

    // Sharp forward scythe mandibles
    const leftMand = new THREE.Group();
    leftMand.position.set(0.82, 0.38, -0.14);
    const lBlade = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.46, 5), darkClawMat);
    lBlade.rotation.z = -Math.PI * 0.5;
    lBlade.rotation.y = -0.28;
    lBlade.position.set(0.20, 0, 0.04);
    leftMand.add(lBlade);

    const rightMand = new THREE.Group();
    rightMand.position.set(0.82, 0.38, 0.14);
    const rBlade = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.46, 5), darkClawMat);
    rBlade.rotation.z = -Math.PI * 0.5;
    rBlade.rotation.y = 0.28;
    rBlade.position.set(0.20, 0, -0.04);
    rightMand.add(rBlade);

    bodyGroup.add(leftMand, rightMand);
    mandibles = [leftMand, rightMand];

    // 6 articulated 2-joint skittering legs (tripod gait)
    const xOffsets = [0.34, 0.0, -0.34];
    const yawOffsets = [0.36, 0.0, -0.38];
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const phase = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 0 : Math.PI;
        const leg = buildInsectLeg(
          chitinMat,
          darkClawMat,
          side,
          xOffsets[i],
          0.42,
          side * 0.24,
          0.46,
          0.62,
          0.075,
          side * yawOffsets[i],
          phase
        );
        bodyGroup.add(leg.pivot);
        legs.push(leg);
      }
    }
  } else if (kind === 'spitter') {
    const s = worldR / 1.55;
    bodyGroup.scale.setScalar(s);

    // Hunched sculpted armored thorax
    const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.56, 10, 8), chitinMat);
    thorax.scale.set(1.12, 0.72, 0.85);
    thorax.position.set(0.24, 0.58, 0);
    bodyGroup.add(thorax);

    // Layered dorsal hood plates
    for (let i = 0; i < 2; i++) {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.56 - i * 0.1, 0.16, 0.74 - i * 0.08), armorPlateMat);
      hood.position.set(0.36 - i * 0.36, 0.86 - i * 0.04, 0);
      hood.rotation.z = -0.22;
      bodyGroup.add(hood);
    }

    // Hunched head & flaring acid-spitting mandibles
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.30, 9, 7), chitinMat);
    head.scale.set(1.05, 0.78, 0.94);
    head.position.set(0.86, 0.48, 0);
    bodyGroup.add(head);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.11), eyeMat);
      eye.position.set(1.08, 0.56, side * 0.14);
      bodyGroup.add(eye);
    }

    const leftMand = new THREE.Group();
    leftMand.position.set(1.04, 0.42, -0.15);
    const lJaw = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.36, 5), darkClawMat);
    lJaw.rotation.z = -Math.PI * 0.5;
    lJaw.rotation.y = -0.22;
    lJaw.position.set(0.16, 0, 0.03);
    leftMand.add(lJaw);

    const rightMand = new THREE.Group();
    rightMand.position.set(1.04, 0.42, 0.15);
    const rJaw = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.36, 5), darkClawMat);
    rJaw.rotation.z = -Math.PI * 0.5;
    rJaw.rotation.y = 0.22;
    rJaw.position.set(0.16, 0, -0.03);
    rightMand.add(rJaw);

    bodyGroup.add(leftMand, rightMand);
    mandibles = [leftMand, rightMand];

    // Large bulbous bio-acid abdomen sac (-X) with bright inner core
    pulseSacMat = new THREE.MeshStandardMaterial({
      color: 0x64b82e,
      emissive: new THREE.Color(0x52ad1e),
      emissiveIntensity: 0.82,
      roughness: 0.14,
      metalness: 0.08,
      transparent: true,
      opacity: 0.90,
    });
    const sac = new THREE.Mesh(new THREE.SphereGeometry(0.70, 14, 12), pulseSacMat);
    sac.scale.set(1.24, 0.96, 1.0);
    sac.position.set(-0.62, 0.78, 0);
    bodyGroup.add(sac);
    pulseSacMesh = sac;

    // Bright bioluminescent inner nucleus inside the translucent sac
    const innerCoreMat = new THREE.MeshBasicMaterial({
      color: 0xb8ff4a,
      transparent: true,
      opacity: 0.55,
    });
    const innerCore = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), innerCoreMat);
    innerCore.position.set(0, 0.02, 0);
    sac.add(innerCore);

    // Protective chitin ribs curving around base of acid sac
    for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.13, 0.13), armorPlateMat);
      rib.position.set(-0.46, 0.54, side * 0.54);
      rib.rotation.y = -side * 0.28;
      bodyGroup.add(rib);
    }

    // 6 articulated 2-joint legs
    const xOffsets = [0.54, 0.10, -0.34];
    const yawOffsets = [0.32, 0.0, -0.35];
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const phase = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 0 : Math.PI;
        const leg = buildInsectLeg(
          chitinMat,
          darkClawMat,
          side,
          xOffsets[i],
          0.48,
          side * 0.34,
          0.54,
          0.68,
          0.095,
          side * yawOffsets[i],
          phase
        );
        bodyGroup.add(leg.pivot);
        legs.push(leg);
      }
    }
  } else if (kind === 'charger') {
    const s = worldR / 2.0;
    bodyGroup.scale.setScalar(s);

    // Hulking armored beetle chassis
    const coreBody = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.86, 1.38), chitinMat);
    coreBody.position.set(-0.12, 0.76, 0);
    bodyGroup.add(coreBody);

    // Layered rear carapace dome + dorsal plates
    const backShell = new THREE.Mesh(new THREE.SphereGeometry(0.94, 12, 10), chitinMat);
    backShell.scale.set(1.20, 0.70, 0.94);
    backShell.position.set(-0.24, 1.06, 0);
    bodyGroup.add(backShell);

    for (let i = 0; i < 2; i++) {
      const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.20, 1.36 - i * 0.16), armorPlateMat);
      dorsal.position.set(0.18 - i * 0.56, 1.44 - i * 0.08, 0);
      dorsal.rotation.z = -0.18;
      bodyGroup.add(dorsal);
    }

    // Thick beveled frontal battering plow shield (+X)
    const shieldGeo = createBeveledArmorPlate(1.62, 1.02, 0.34, 0.84, 0.96, 0.06);
    shieldGeo.rotateY(Math.PI * 0.5);
    const frontShield = new THREE.Mesh(shieldGeo, armorPlateMat);
    frontShield.position.set(0.94, 0.76, 0);
    frontShield.rotation.z = 0.28;
    bodyGroup.add(frontShield);

    // Angled side ram cheeks + twin brow spikes
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.72, 0.30), armorPlateMat);
      cheek.position.set(0.64, 0.68, side * 0.76);
      cheek.rotation.y = side * 0.34;
      bodyGroup.add(cheek);

      const browHorn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.50, 6), darkClawMat);
      browHorn.rotation.z = -Math.PI * 0.5 + 0.22;
      browHorn.rotation.y = -side * 0.22;
      browHorn.position.set(1.22, 1.02, side * 0.44);
      bodyGroup.add(browHorn);
    }

    // Sweeping central rhino battering horn
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.98, 7), armorPlateMat);
    horn.rotation.z = -Math.PI * 0.5 + 0.34;
    horn.position.set(1.40, 0.64, 0);
    bodyGroup.add(horn);

    // Glowing thermal warning-orange crevices behind frontal shield
    creviceMat = new THREE.MeshStandardMaterial({
      color: 0xe66a18,
      emissive: new THREE.Color(0xf55f10),
      emissiveIntensity: 0.32,
      roughness: 0.25,
      metalness: 0.12,
    });
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.50, 0.16), creviceMat);
      strip.position.set(0.68, 0.88, side * 0.58);
      strip.rotation.z = 0.22;
      bodyGroup.add(strip);

      const rearVent = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.14), creviceMat);
      rearVent.position.set(-0.26, 1.18, side * 0.68);
      bodyGroup.add(rearVent);
    }

    // 6 heavy armored 2-joint stomping legs
    const xOffsets = [0.46, -0.14, -0.76];
    const yawOffsets = [0.24, 0.0, -0.26];
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const phase = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 0 : Math.PI;
        const leg = buildInsectLeg(
          armorPlateMat,
          darkClawMat,
          side,
          xOffsets[i],
          0.56,
          side * 0.62,
          0.54,
          0.78,
          0.17,
          side * yawOffsets[i],
          phase
        );
        bodyGroup.add(leg.pivot);
        legs.push(leg);
      }
    }
  } else if (kind === 'stalker') {
    // 'stalker' (Shadow Leaper): sleek obsidian-violet mantis/leaper with huge folded hind legs & scythe claws
    const s = worldR / 1.3;
    bodyGroup.scale.setScalar(s);

    // Elongated crouching predatory thorax
    const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), chitinMat);
    thorax.scale.set(1.58, 0.52, 0.62);
    thorax.position.set(0.14, 0.54, 0);
    thorax.rotation.z = -0.14;
    bodyGroup.add(thorax);

    // Tapered sleek predator spine ridges
    for (let i = 0; i < 3; i++) {
      const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.16 - i * 0.025, 0.44, 5), armorPlateMat);
      ridge.rotation.z = -Math.PI * 0.5 + 0.52;
      ridge.scale.set(0.55, 1.0, 0.85);
      ridge.position.set(0.32 - i * 0.30, 0.72 - i * 0.04, 0);
      bodyGroup.add(ridge);
    }

    // Whip-thin counterbalance tail (-X)
    tailGroup = new THREE.Group();
    tailGroup.position.set(-0.48, 0.50, 0);
    bodyGroup.add(tailGroup);

    const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.92, 6), chitinMat);
    tailMesh.rotation.z = Math.PI * 0.5 - 0.18;
    tailMesh.position.set(-0.42, 0.08, 0);
    tailGroup.add(tailMesh);

    // Narrow triangular mantis head + flaring amber-crimson eyes
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 6), chitinMat);
    head.rotation.z = -Math.PI * 0.5;
    head.scale.set(0.75, 1.0, 1.05);
    head.position.set(0.84, 0.56, 0);
    bodyGroup.add(head);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.10), eyeMat);
      eye.position.set(0.96, 0.61, side * 0.11);
      eye.rotation.y = side * 0.38;
      bodyGroup.add(eye);

      const sideEye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.07), eyeMat);
      sideEye.position.set(0.84, 0.63, side * 0.16);
      sideEye.rotation.y = side * 0.55;
      bodyGroup.add(sideEye);
    }

    // Sharp front scythe claws (raptorial mantis forelimbs mounted on mandibles)
    const buildScytheArm = (side: number): THREE.Group => {
      const armPivot = new THREE.Group();
      armPivot.position.set(0.66, 0.44, side * 0.22);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 0.44, 6), armorPlateMat);
      upper.rotation.z = -Math.PI * 0.5 + 0.42;
      upper.rotation.y = -side * 0.22;
      upper.position.set(0.18, -0.06, side * 0.06);
      armPivot.add(upper);

      const scytheBlade = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.64, 5), darkClawMat);
      scytheBlade.rotation.z = -Math.PI * 0.5 - 0.35;
      scytheBlade.rotation.y = side * 0.32;
      scytheBlade.position.set(0.50, -0.14, side * 0.02);
      armPivot.add(scytheBlade);

      return armPivot;
    };
    const leftScythe = buildScytheArm(-1);
    const rightScythe = buildScytheArm(1);
    bodyGroup.add(leftScythe, rightScythe);
    mandibles = [leftScythe, rightScythe];

    // 2 Oversized muscular folded mantis/leaper hind legs
    for (const side of [-1, 1]) {
      const hindLeg = buildInsectLeg(
        armorPlateMat,
        darkClawMat,
        side,
        -0.28,
        0.52,
        side * 0.22,
        0.78,
        1.04,
        0.115,
        -side * 0.54,
        side > 0 ? 0 : Math.PI
      );
      // High-coiled spring posture on hind femurs
      hindLeg.pivot.rotation.z = 0.28;
      bodyGroup.add(hindLeg.pivot);
      legs.push(hindLeg);
    }

    // 2 Sleek mid-body stabilizer legs
    for (const side of [-1, 1]) {
      const midLeg = buildInsectLeg(
        chitinMat,
        darkClawMat,
        side,
        0.22,
        0.46,
        side * 0.22,
        0.48,
        0.64,
        0.068,
        side * 0.26,
        side > 0 ? Math.PI : 0
      );
      bodyGroup.add(midLeg.pivot);
      legs.push(midLeg);
    }
  } else if (kind === 'flanker') {
    // 'flanker' (Skitter Strider): wide low-slung armored crab/strider carapace with slate-teal chevrons & 6 splayed legs
    const s = worldR / 1.25;
    bodyGroup.scale.setScalar(s);

    // Wide, low-slung flattened armored crab carapace
    const carapace = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 8), chitinMat);
    carapace.scale.set(0.95, 0.38, 1.32);
    carapace.position.set(0.0, 0.36, 0);
    bodyGroup.add(carapace);

    // Beveled front carapace brow rim
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 1.06), chitinMat);
    brow.position.set(0.42, 0.34, 0);
    brow.rotation.z = -0.18;
    bodyGroup.add(brow);

    // Subtle metallic slate-teal dorsal chevrons (V-shaped armor strips pointing +X)
    for (let i = 0; i < 2; i++) {
      const xOff = 0.14 - i * 0.30;
      const wScale = 1.0 - i * 0.18;
      for (const side of [-1, 1]) {
        const chevron = new THREE.Mesh(
          new THREE.BoxGeometry(0.34 * wScale, 0.065, 0.12),
          armorPlateMat
        );
        chevron.position.set(xOff, 0.56 - i * 0.02, side * (0.24 * wScale));
        chevron.rotation.y = side * 0.52;
        bodyGroup.add(chevron);
      }
    }

    // Dual glowing pale-amber side sensors + forward optic slits
    for (const side of [-1, 1]) {
      const sideSensor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.08), eyeMat);
      sideSensor.position.set(0.08, 0.41, side * 0.72);
      sideSensor.rotation.y = side * 0.16;
      bodyGroup.add(sideSensor);

      const frontEye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.12), eyeMat);
      frontEye.position.set(0.56, 0.38, side * 0.22);
      bodyGroup.add(frontEye);
    }

    // Compact snapping crab pincers (+X)
    const leftPinc = new THREE.Group();
    leftPinc.position.set(0.54, 0.30, -0.26);
    const lpMesh = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.36, 5), darkClawMat);
    lpMesh.rotation.z = -Math.PI * 0.5;
    lpMesh.rotation.y = -0.34;
    lpMesh.position.set(0.16, 0, 0.06);
    leftPinc.add(lpMesh);

    const rightPinc = new THREE.Group();
    rightPinc.position.set(0.54, 0.30, 0.26);
    const rpMesh = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.36, 5), darkClawMat);
    rpMesh.rotation.z = -Math.PI * 0.5;
    rpMesh.rotation.y = 0.34;
    rpMesh.position.set(0.16, 0, -0.06);
    rightPinc.add(rpMesh);

    bodyGroup.add(leftPinc, rightPinc);
    mandibles = [leftPinc, rightPinc];

    // 6 wide splayed rapid-skittering lateral legs
    const xOffsets = [0.28, -0.02, -0.32];
    const yawOffsets = [0.34, 0.0, -0.36];
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const phase = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 0 : Math.PI;
        const leg = buildInsectLeg(
          chitinMat,
          darkClawMat,
          side,
          xOffsets[i],
          0.32,
          side * 0.56,
          0.54,
          0.54,
          0.072,
          side * yawOffsets[i],
          phase
        );
        bodyGroup.add(leg.pivot);
        legs.push(leg);
      }
    }
  } else if (kind === 'bomber') {
    // 'bomber' (Bile Volatile): hunched dark-chitin alien with large pulsing molten orange-amber explosive sac on back
    const s = worldR / 1.3;
    bodyGroup.scale.setScalar(s);

    // Hunched forward-leaning dark chitin thorax
    const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), chitinMat);
    thorax.scale.set(1.18, 0.66, 0.82);
    thorax.position.set(0.24, 0.48, 0);
    thorax.rotation.z = -0.22;
    bodyGroup.add(thorax);

    // Hunched forward head with glowing orange ocular slits
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 9, 7), chitinMat);
    head.scale.set(1.12, 0.72, 0.90);
    head.position.set(0.76, 0.36, 0);
    bodyGroup.add(head);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.048, 0.10), eyeMat);
      eye.position.set(0.95, 0.41, side * 0.12);
      eye.rotation.y = side * 0.32;
      bodyGroup.add(eye);
    }

    // Small snapping front mandibles
    const leftMand = new THREE.Group();
    leftMand.position.set(0.90, 0.28, -0.13);
    const lJaw = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 5), darkClawMat);
    lJaw.rotation.z = -Math.PI * 0.5;
    lJaw.rotation.y = -0.26;
    lJaw.position.set(0.14, 0, 0.03);
    leftMand.add(lJaw);

    const rightMand = new THREE.Group();
    rightMand.position.set(0.90, 0.28, 0.13);
    const rJaw = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 5), darkClawMat);
    rJaw.rotation.z = -Math.PI * 0.5;
    rJaw.rotation.y = 0.26;
    rJaw.position.set(0.14, 0, -0.03);
    rightMand.add(rJaw);

    bodyGroup.add(leftMand, rightMand);
    mandibles = [leftMand, rightMand];

    // Large pulsing molten orange-amber explosive sac on back (#ff6a1a / #ffaa22)
    pulseSacMat = new THREE.MeshStandardMaterial({
      color: 0xff6a1a,
      emissive: new THREE.Color(0xff7718),
      emissiveIntensity: 1.35,
      roughness: 0.16,
      metalness: 0.06,
      transparent: true,
      opacity: 0.94,
    });
    const sac = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), pulseSacMat);
    sac.scale.set(1.16, 1.02, 0.98);
    sac.position.set(-0.26, 0.92, 0);
    bodyGroup.add(sac);
    pulseSacMesh = sac;

    // Bright molten amber inner core inside the sac
    const magmaCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffcc44,
      transparent: true,
      opacity: 0.72,
    });
    const magmaCore = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), magmaCoreMat);
    sac.add(magmaCore);

    // Charred chitin spine ribs cradling the explosive sac
    for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.12), armorPlateMat);
      rib.position.set(-0.22, 0.64, side * 0.56);
      rib.rotation.z = 0.24;
      rib.rotation.y = -side * 0.22;
      bodyGroup.add(rib);
    }

    // 6 fast sprinting insectoid legs
    const xOffsets = [0.44, 0.04, -0.36];
    const yawOffsets = [0.34, 0.0, -0.36];
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const phase = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 0 : Math.PI;
        const leg = buildInsectLeg(
          chitinMat,
          darkClawMat,
          side,
          xOffsets[i],
          0.42,
          side * 0.28,
          0.48,
          0.62,
          0.08,
          side * yawOffsets[i],
          phase
        );
        bodyGroup.add(leg.pivot);
        legs.push(leg);
      }
    }
  } else if (kind === 'shielder') {
    // 'shielder' (Carapace Bulwark): broad heavy armored alien with curved forward bio-chitin tower shield + cyan-slate veins
    const s = worldR / 1.85;
    bodyGroup.scale.setScalar(s);

    // Broad heavy armored torso
    const coreBody = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.88, 1.38), chitinMat);
    coreBody.position.set(-0.18, 0.76, 0);
    bodyGroup.add(coreBody);

    // Layered heavy dorsal carapace plates
    const backDome = new THREE.Mesh(new THREE.SphereGeometry(0.84, 12, 9), armorPlateMat);
    backDome.scale.set(1.06, 0.64, 1.02);
    backDome.position.set(-0.26, 1.12, 0);
    bodyGroup.add(backDome);

    // Glowing cyan-slate bio-vein material for tower shield & shoulder seams
    creviceMat = new THREE.MeshStandardMaterial({
      color: 0x55d8ff,
      emissive: new THREE.Color(0x3bc8f5),
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.22,
    });

    // Curved Forward Bio-Chitin Tower Shield (+X)
    const shieldCurve = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.12, 1.54, 12, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
      armorPlateMat
    );
    shieldCurve.rotation.y = Math.PI * 0.5;
    shieldCurve.position.set(0.20, 0.86, 0);
    bodyGroup.add(shieldCurve);

    // Reinforced central vertical shield spine & beveled front plate
    const shieldCoreGeo = createBeveledArmorPlate(1.32, 1.48, 0.24, 0.88, 0.96, 0.05);
    shieldCoreGeo.rotateY(Math.PI * 0.5);
    const shieldFront = new THREE.Mesh(shieldCoreGeo, armorPlateMat);
    shieldFront.position.set(1.16, 0.88, 0);
    bodyGroup.add(shieldFront);

    // Glowing cyan-slate bio-veins running down tower shield + flank wing guards
    for (const side of [-1, 1]) {
      const vein = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.18, 0.09), creviceMat);
      vein.position.set(1.30, 0.88, side * 0.34);
      bodyGroup.add(vein);

      const wingShield = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.24, 0.20), armorPlateMat);
      wingShield.position.set(0.92, 0.84, side * 0.82);
      wingShield.rotation.y = side * 0.52;
      bodyGroup.add(wingShield);

      // Visor slit eyes peering over top of tower shield
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.16), eyeMat);
      eye.position.set(1.12, 1.48, side * 0.22);
      bodyGroup.add(eye);
    }

    // Center diamond cyan core emblem on shield face
    const shieldEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), creviceMat);
    shieldEmblem.scale.set(0.45, 1.25, 0.85);
    shieldEmblem.position.set(1.32, 0.94, 0);
    bodyGroup.add(shieldEmblem);

    // 6 stout heavy armored legs
    const xOffsets = [0.36, -0.22, -0.78];
    const yawOffsets = [0.22, 0.0, -0.24];
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const phase = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 0 : Math.PI;
        const leg = buildInsectLeg(
          armorPlateMat,
          darkClawMat,
          side,
          xOffsets[i],
          0.54,
          side * 0.60,
          0.50,
          0.72,
          0.16,
          side * yawOffsets[i],
          phase
        );
        bodyGroup.add(leg.pivot);
        legs.push(leg);
      }
    }
  } else if (kind === 'wraith') {
    // 'wraith' (Phase Ravager): sleek hovering bioluminescent violet-cyan alien with swept scythe blades & glowing core
    const s = worldR / 1.3;
    bodyGroup.scale.setScalar(s);

    // Sleek floating dark-violet elongated carapace cowl
    const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.32, 8), chitinMat);
    cowl.rotation.z = Math.PI * 0.5 - 0.18;
    cowl.scale.set(0.82, 1.0, 0.92);
    cowl.position.set(0.05, 0.96, 0);
    bodyGroup.add(cowl);

    // Swept dorsal crest fins
    for (const side of [-1, 1]) {
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.07), armorPlateMat);
      crest.position.set(-0.08, 1.24, side * 0.20);
      crest.rotation.z = 0.28;
      crest.rotation.y = side * 0.16;
      bodyGroup.add(crest);
    }

    // Glowing bioluminescent violet-cyan energy core (#b266ff / #55eeff)
    pulseSacMat = new THREE.MeshStandardMaterial({
      color: 0xb266ff,
      emissive: new THREE.Color(0x9b4dff),
      emissiveIntensity: 1.55,
      roughness: 0.14,
      metalness: 0.15,
    });
    const coreOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), pulseSacMat);
    coreOrb.position.set(0.18, 0.78, 0);
    bodyGroup.add(coreOrb);
    pulseSacMesh = coreOrb;

    // Orbiting cyan psionic phase ring
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x55eeff,
      emissive: new THREE.Color(0x3ad8ff),
      emissiveIntensity: 1.7,
      roughness: 0.15,
      metalness: 0.3,
    });
    const phaseRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.04, 6, 18), ringMat);
    phaseRing.rotation.x = Math.PI * 0.5;
    phaseRing.position.set(0.08, 0.72, 0);
    bodyGroup.add(phaseRing);
    floatRingMesh = phaseRing;

    // Hooded predator head + twin glowing cyan eyes
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.50, 6), armorPlateMat);
    head.rotation.z = -Math.PI * 0.5;
    head.position.set(0.76, 1.04, 0);
    bodyGroup.add(head);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.048, 0.09), eyeMat);
      eye.position.set(0.88, 1.06, side * 0.11);
      eye.rotation.y = side * 0.36;
      bodyGroup.add(eye);
    }

    // Swept floating scythe energy blades (mounted as articulated mandibles)
    const scytheMat = new THREE.MeshStandardMaterial({
      color: 0x55eeff,
      emissive: new THREE.Color(0x44ccff),
      emissiveIntensity: 1.35,
      roughness: 0.16,
      metalness: 0.45,
    });
    const buildWraithScythe = (side: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(0.46, 0.86, side * 0.34);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.09), armorPlateMat);
      arm.position.set(0.22, -0.04, side * 0.14);
      arm.rotation.y = -side * 0.38;
      pivot.add(arm);

      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.86, 4), scytheMat);
      blade.rotation.z = -Math.PI * 0.5 - 0.15;
      blade.rotation.y = side * 0.25;
      blade.position.set(0.62, -0.10, side * 0.16);
      pivot.add(blade);

      return pivot;
    };
    const leftScythe = buildWraithScythe(-1);
    const rightScythe = buildWraithScythe(1);
    bodyGroup.add(leftScythe, rightScythe);
    mandibles = [leftScythe, rightScythe];

    // Tapered floating lower energy tail/tendril (-X)
    tailGroup = new THREE.Group();
    tailGroup.position.set(-0.48, 0.82, 0);
    bodyGroup.add(tailGroup);

    const tendril = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.96, 6), armorPlateMat);
    tendril.rotation.z = Math.PI * 0.5 + 0.16;
    tendril.position.set(-0.42, -0.10, 0);
    tailGroup.add(tendril);
  } else {
    // 'boss' — 3 Distinct Boss Archetypes:
    // Variant 0: HIVE MATRIARCH | Variant 1: APEX JUGGERNAUT | Variant 2: PHASE OVERLORD
    const variantScale = bossVariant === 1 ? 1.08 : bossVariant === 2 ? 0.98 : 1.0;
    const s = (worldR / 3.2) * variantScale;
    bodyGroup.scale.setScalar(s);

    // Massive armored central thorax
    const thorax = new THREE.Mesh(new THREE.SphereGeometry(1.18, 14, 10), chitinMat);
    thorax.scale.set(1.18, 0.68, 0.92);
    thorax.position.set(0.24, 1.24, 0);
    bodyGroup.add(thorax);

    // 4 Ridged overlapping dorsal carapace armor plates
    for (let i = 0; i < 4; i++) {
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.30, 2.02 - i * 0.16),
        armorPlateMat
      );
      plate.position.set(1.02 - i * 0.62, 1.94 - i * 0.06, 0);
      plate.rotation.z = -0.18;
      bodyGroup.add(plate);
    }

    // Crowned boss head (+X)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 9), chitinMat);
    head.scale.set(1.02, 0.76, 1.08);
    head.position.set(1.64, 1.18, 0);
    bodyGroup.add(head);

    const headCrest = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.32, 1.54), armorPlateMat);
    headCrest.position.set(1.52, 1.68, 0);
    headCrest.rotation.z = 0.26;
    bodyGroup.add(headCrest);

    // Crown spines + 6 glowing ocular slits
    for (const side of [-1, 1]) {
      const crownHorn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.72, 6), darkClawMat);
      crownHorn.rotation.z = 0.48;
      crownHorn.rotation.x = side * 0.24;
      crownHorn.position.set(1.26, 2.02, side * 0.56);
      bodyGroup.add(crownHorn);

      const eye1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.22), eyeMat);
      eye1.position.set(2.12, 1.34, side * 0.26);
      bodyGroup.add(eye1);

      const eye2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.16), eyeMat);
      eye2.position.set(2.02, 1.15, side * 0.44);
      bodyGroup.add(eye2);

      const eye3 = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.14), eyeMat);
      eye3.position.set(1.94, 1.46, side * 0.42);
      bodyGroup.add(eye3);
    }

    // Boss Variant 1 (APEX JUGGERNAUT): Massive crimson shoulder pauldrons, frontal battering plow & twin bull horns
    if (bossVariant === 1) {
      creviceMat = new THREE.MeshStandardMaterial({
        color: 0xff3b22,
        emissive: new THREE.Color(0xff2a14),
        emissiveIntensity: 0.75,
        roughness: 0.2,
        metalness: 0.15,
      });

      const ramShieldGeo = createBeveledArmorPlate(2.05, 1.24, 0.40, 0.84, 0.96, 0.07);
      ramShieldGeo.rotateY(Math.PI * 0.5);
      const ramShield = new THREE.Mesh(ramShieldGeo, armorPlateMat);
      ramShield.position.set(2.18, 1.22, 0);
      ramShield.rotation.z = 0.24;
      bodyGroup.add(ramShield);

      for (const side of [-1, 1]) {
        const pauldron = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.68, 0.62), armorPlateMat);
        pauldron.position.set(0.86, 1.72, side * 1.28);
        pauldron.rotation.x = side * 0.32;
        bodyGroup.add(pauldron);

        const bullHorn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.55, 7), darkClawMat);
        bullHorn.rotation.z = -Math.PI * 0.5 + 0.26;
        bullHorn.rotation.y = -side * 0.28;
        bullHorn.position.set(2.58, 1.56, side * 0.72);
        bodyGroup.add(bullHorn);

        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.22), creviceMat);
        vent.position.set(1.32, 1.55, side * 1.18);
        bodyGroup.add(vent);
      }
    }

    // Boss Variant 2 (PHASE OVERLORD): Glowing violet-cyan psionic crown spires & orbiting halo ring
    if (bossVariant === 2) {
      creviceMat = new THREE.MeshStandardMaterial({
        color: 0x55eeff,
        emissive: new THREE.Color(0x8855ff),
        emissiveIntensity: 1.45,
        roughness: 0.14,
        metalness: 0.25,
      });

      for (let i = -2; i <= 2; i++) {
        const spireH = 1.15 - Math.abs(i) * 0.18;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, spireH, 5), creviceMat);
        spire.position.set(1.42 - Math.abs(i) * 0.14, 2.28 + (2 - Math.abs(i)) * 0.12, i * 0.36);
        spire.rotation.z = -0.18;
        spire.rotation.x = i * 0.18;
        bodyGroup.add(spire);
      }

      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.085, 8, 24), creviceMat);
      halo.rotation.x = Math.PI * 0.5;
      halo.position.set(-1.55, 1.42, 0);
      bodyGroup.add(halo);
      floatRingMesh = halo;
    }

    // Massive serrated articulated pincer mandibles
    const leftMand = new THREE.Group();
    leftMand.position.set(2.04, 0.94, -0.46);
    const lPincer = new THREE.Mesh(new THREE.ConeGeometry(0.19, 1.12, 6), darkClawMat);
    lPincer.rotation.z = -Math.PI * 0.5;
    lPincer.rotation.y = -0.28;
    lPincer.position.set(0.48, 0, 0.10);
    leftMand.add(lPincer);

    const rightMand = new THREE.Group();
    rightMand.position.set(2.04, 0.94, 0.46);
    const rPincer = new THREE.Mesh(new THREE.ConeGeometry(0.19, 1.12, 6), darkClawMat);
    rPincer.rotation.z = -Math.PI * 0.5;
    rPincer.rotation.y = 0.28;
    rPincer.position.set(0.48, 0, -0.10);
    rightMand.add(rPincer);

    bodyGroup.add(leftMand, rightMand);
    mandibles = [leftMand, rightMand];

    // Pulsing exposed rear weak-point sac (-X), colored by bossVariant
    const sacColor = bossVariant === 2 ? 0x9944ff : bossVariant === 1 ? 0xd9261c : 0xc93d1a;
    const sacEmissive = bossVariant === 2 ? 0x55ccff : bossVariant === 1 ? 0xff4418 : 0xeb4c16;
    pulseSacMat = new THREE.MeshStandardMaterial({
      color: sacColor,
      emissive: new THREE.Color(sacEmissive),
      emissiveIntensity: bossVariant === 2 ? 1.35 : 1.05,
      roughness: 0.16,
      metalness: 0.08,
    });
    const weakSac = new THREE.Mesh(new THREE.SphereGeometry(1.22, 16, 14), pulseSacMat);
    weakSac.scale.set(1.34, 0.96, 1.04);
    weakSac.position.set(-1.68, 1.38, 0);
    bodyGroup.add(weakSac);
    pulseSacMesh = weakSac;

    // Protective chitin frame ribs flanking the weak-point sac
    for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.24, 0.24), armorPlateMat);
      rib.position.set(-1.35, 1.04, side * 1.00);
      rib.rotation.y = -side * 0.22;
      bodyGroup.add(rib);
    }

    // 8 sweeping 2-joint articulated legs (4 per side)
    const xOffsets = [1.10, 0.35, -0.45, -1.25];
    const yawOffsets = [0.42, 0.14, -0.16, -0.44];
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        const phase = i * 1.45 + (side > 0 ? Math.PI : 0);
        const leg = buildInsectLeg(
          bossVariant === 1 ? armorPlateMat : chitinMat,
          darkClawMat,
          side,
          xOffsets[i],
          0.95,
          side * 0.88,
          1.06,
          1.34,
          0.22,
          side * yawOffsets[i],
          phase
        );
        bodyGroup.add(leg.pivot);
        legs.push(leg);
      }
    }
  }

  setShadows(group, true, true);
  setShadows(contactShadow, false, false);

  let animTime = 0;
  let spawnTimer = 0;
  let initializedAngle = false;
  let currentYaw = 0;
  let flinchImpulse = 0;
  let prevHitFlash = 0;

  const hitFlashColor = new THREE.Color(0xfff0d4);
  const cryoColor = new THREE.Color(0x4b87ad);
  const burnColor = new THREE.Color(0xe85a14);
  const blackColor = new THREE.Color(0x000000);

  const baseBodyScale = bodyGroup.scale.x;

  const update = (state: RenderEnemyState, dt: number): void => {
    animTime += dt;
    spawnTimer = Math.min(1, spawnTimer + dt * 4.2);

    // 1. Smooth facing rotation (-angle maps local +X to (cos(angle), sin(angle)))
    const targetYaw = -state.angle;
    if (!initializedAngle) {
      currentYaw = targetYaw;
      initializedAngle = true;
    } else {
      const turnLambda =
        kind === 'swarmer' || kind === 'flanker' || kind === 'stalker' || kind === 'bomber' || kind === 'wraith'
          ? 16
          : kind === 'boss' || kind === 'shielder'
            ? 7
            : 12;
      currentYaw = dampAngle(currentYaw, targetYaw, turnLambda, dt);
    }
    group.rotation.y = currentYaw;

    // 2. Smooth spawn-emerge ease-out (pop-free ground rise)
    const emerge = 1 - Math.pow(1 - spawnTimer, 3);
    bodyGroup.scale.setScalar(baseBodyScale * (0.25 + 0.75 * emerge));

    // 3. Hit-flinch recoil jolt on fresh bullet impact
    if (state.hitFlash > prevHitFlash + 0.02) {
      flinchImpulse = 1.0;
    }
    prevHitFlash = state.hitFlash;
    flinchImpulse = Math.max(0, flinchImpulse - dt * 8.5);

    // 4. 2-Joint Articulated Insectoid Leg Gait
    const gaitSpeedAmp = state.slowed
      ? 0.55
      : state.state === 'charging'
        ? 1.45
        : state.state === 'stunned'
          ? 0.25
          : 1.0;
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const phase = state.legPhase + leg.phaseOffset;
      const wave = Math.sin(phase);
      const lift = Math.max(0, Math.cos(phase));
      leg.pivot.rotation.y = leg.baseRotY + wave * 0.32 * gaitSpeedAmp;
      leg.pivot.rotation.x = -leg.side * lift * 0.26 * gaitSpeedAmp;
      // Knee flexes on lift-off and extends cleanly on stance plant
      leg.kneePivot.rotation.x = leg.baseKneeX + leg.side * (lift * 0.42 - 0.12) * gaitSpeedAmp;
    }

    // 5. Mandibles, antennae & tail secondary motion
    if (mandibles) {
      const flare = state.state === 'windup' ? 0.34 : state.state === 'charging' ? 0.22 : 0;
      const snap = Math.sin(animTime * (state.state === 'windup' ? 22.0 : 9.5) + state.id) * 0.14;
      mandibles[0].rotation.y = -flare + snap;
      mandibles[1].rotation.y = flare - snap;
    }
    if (antennae) {
      const twitch = Math.sin(animTime * 14.0 + state.id * 2.1) * 0.18;
      antennae[0].rotation.y = twitch;
      antennae[1].rotation.y = -twitch * 0.85;
    }
    if (tailGroup) {
      tailGroup.rotation.z = Math.sin(state.legPhase * 1.2 + state.id) * 0.16;
    }

    // 6. State-driven posture, banking & hit-flinch
    const flinchX = -flinchImpulse * 0.14 * worldR;
    const flinchPitch = flinchImpulse * (kind === 'boss' ? 0.08 : 0.18);
    const emergeY = -(1 - emerge) * 0.55 * worldR;

    if (state.state === 'windup') {
      const windPulse = Math.sin(animTime * 26.0) * 0.045 * worldR;
      bodyGroup.position.x = -0.16 * worldR + windPulse + flinchX;
      bodyGroup.rotation.z = (kind === 'stalker' ? 0.24 : kind === 'boss' ? 0.14 : 0.12) + flinchPitch;
      bodyGroup.rotation.x = Math.sin(animTime * 30.0) * 0.05;
      bodyGroup.position.y = emergeY - (kind === 'stalker' ? 0.14 : 0.05) * worldR;
    } else if (state.state === 'charging') {
      bodyGroup.position.x = 0.12 * worldR + flinchX * 0.5;
      bodyGroup.rotation.z = (kind === 'stalker' ? -0.22 : -0.14) + flinchPitch * 0.4;
      bodyGroup.rotation.x = Math.sin(state.legPhase * 2.0) * 0.06;
      if (kind === 'stalker') {
        const leapFrac = Math.min(1, Math.max(0, state.stateTimer / 0.38));
        const leapArc = Math.sin(leapFrac * Math.PI) * 0.92 * worldR;
        bodyGroup.position.y = emergeY + leapArc;
      } else {
        bodyGroup.position.y = emergeY - 0.06 * worldR;
      }
    } else if (state.state === 'stunned') {
      bodyGroup.position.x = Math.sin(animTime * 34.0) * 0.06 + flinchX;
      bodyGroup.rotation.z = 0.14 + flinchPitch;
      bodyGroup.rotation.x = Math.sin(animTime * 18.0) * 0.12;
      bodyGroup.position.y = emergeY - 0.09 * worldR;
    } else if (kind === 'wraith') {
      // Smooth hovering float + subtle psionic bank
      const hoverY = 0.28 * worldR + Math.sin(animTime * 5.2 + state.id) * 0.12 * worldR;
      bodyGroup.position.x = flinchX;
      bodyGroup.rotation.z = -0.08 + flinchPitch;
      bodyGroup.rotation.x = Math.sin(animTime * 3.8 + state.id) * 0.12;
      bodyGroup.position.y = emergeY + hoverY;
    } else {
      const strideBob = Math.abs(Math.sin(state.legPhase)) * 0.048 * worldR;
      const strideRoll = Math.sin(state.legPhase) * (kind === 'boss' ? 0.04 : 0.065);
      bodyGroup.position.x = flinchX;
      bodyGroup.rotation.z = flinchPitch;
      bodyGroup.rotation.x = strideRoll;
      bodyGroup.position.y = emergeY + strideBob;
    }

    if (floatRingMesh) {
      floatRingMesh.rotation.z = animTime * (kind === 'boss' ? 1.8 : 3.2);
    }

    // 7. Spitter bio-acid sac, Bomber explosive sac, Wraith core & Boss rear weak-point sac pulsing
    if (pulseSacMesh && pulseSacMat) {
      if (kind === 'spitter') {
        const isWindup = state.state === 'windup';
        const freq = isWindup ? 19.0 : 4.8;
        const p = 0.5 + 0.5 * Math.sin(animTime * freq + state.id);
        const swell = isWindup ? 1.20 + p * 0.24 : 1.0 + p * 0.07;
        pulseSacMesh.scale.set(1.24 * swell, 0.96 * swell, 1.0 * swell);
        pulseSacMat.emissiveIntensity = isWindup ? 1.55 + p * 0.95 : 0.72 + p * 0.28;
      } else if (kind === 'bomber') {
        const urgency = 1.0 + (1 - state.hpRatio) * 1.2;
        const p = 0.5 + 0.5 * Math.sin(animTime * 11.5 * urgency + state.id);
        const swell = 1.0 + p * 0.18 + (1 - state.hpRatio) * 0.12;
        pulseSacMesh.scale.set(1.16 * swell, 1.02 * swell, 0.98 * swell);
        pulseSacMat.emissiveIntensity = 1.25 + p * 1.35 + (1 - state.hpRatio) * 0.8;
      } else if (kind === 'wraith') {
        const p = 0.5 + 0.5 * Math.sin(animTime * 8.0 + state.id);
        const swell = 0.92 + p * 0.22;
        pulseSacMesh.scale.setScalar(swell);
        pulseSacMesh.rotation.y = animTime * 3.5;
        pulseSacMat.emissiveIntensity = 1.35 + p * 0.95;
      } else if (kind === 'boss') {
        const p = 0.5 + 0.5 * Math.sin(animTime * 6.8);
        const lowHpBoost = (1 - state.hpRatio) * 0.65;
        const swell = 1.0 + p * 0.10 + lowHpBoost * 0.09;
        pulseSacMesh.scale.set(1.34 * swell, 0.96 * swell, 1.04 * swell);
        pulseSacMat.emissiveIntensity = 0.95 + p * 0.72 + lowHpBoost;
      }
    }

    // 8. Charger / Shielder / Boss crevices & Stalker predatory eye flare
    if (creviceMat) {
      if (kind === 'shielder') {
        const p = 0.5 + 0.5 * Math.sin(animTime * 4.5 + state.id);
        creviceMat.emissiveIntensity = state.hitFlash > 0 ? 2.4 : 0.85 + p * 0.45;
      } else if (kind === 'boss' && bossVariant === 2) {
        const p = 0.5 + 0.5 * Math.sin(animTime * 6.0);
        creviceMat.emissiveIntensity = state.state === 'windup' ? 2.5 + p * 0.8 : 1.25 + p * 0.55;
      } else if (state.state === 'windup' || state.state === 'charging') {
        const p = 0.5 + 0.5 * Math.sin(animTime * 22.0);
        creviceMat.emissiveIntensity = 1.55 + p * 1.25;
      } else {
        creviceMat.emissiveIntensity = 0.24;
      }
    }
    if (kind === 'stalker') {
      if (state.state === 'windup') {
        const p = 0.5 + 0.5 * Math.sin(animTime * 26.0);
        eyeMat.emissiveIntensity = 2.8 + p * 1.5;
      } else if (state.state === 'charging') {
        eyeMat.emissiveIntensity = 2.5;
      } else {
        eyeMat.emissiveIntensity = 1.55;
      }
    }

    // 9. Combined status effects: hitFlash > burning > slowed
    if (state.hitFlash > 0) {
      const flash = Math.min(1.0, state.hitFlash * 6.5);
      for (const m of bodyMats) {
        m.emissive.copy(hitFlashColor);
        m.emissiveIntensity = 0.95 * flash;
      }
    } else if (state.burning) {
      const flicker = 0.55 + 0.45 * Math.sin(animTime * 26.0 + state.id * 1.7);
      for (const m of bodyMats) {
        m.emissive.copy(burnColor);
        m.emissiveIntensity = 0.48 + 0.42 * flicker;
      }
    } else if (state.slowed) {
      for (const m of bodyMats) {
        m.emissive.copy(cryoColor);
        m.emissiveIntensity = 0.52;
      }
    } else {
      for (const m of bodyMats) {
        m.emissive.copy(blackColor);
        m.emissiveIntensity = 0;
      }
    }

    chitinMat.roughness = state.slowed ? 0.12 : 0.24;
  };

  return { group, update };
}

// ============================================================================
// 3. DESTRUCTIBLE TACTICAL OBSTACLES (sandbag, barrier, crater)
// ============================================================================
let sharedSandbagGeo: THREE.BufferGeometry | null = null;
function getSandbagUnitGeometry(): THREE.BufferGeometry {
  if (sharedSandbagGeo) return sharedSandbagGeo;
  // Slightly flattened rounded burlap pillow shape
  const geo = new THREE.SphereGeometry(0.5, 10, 7);
  geo.scale(1.0, 0.44, 0.62);
  sharedSandbagGeo = geo;
  return sharedSandbagGeo;
}

function createJerseyBarrierGeometry(length: number, depth: number, height: number): THREE.BufferGeometry {
  // Classic trapezoidal Jersey barrier profile in XY, extruded along Z then centered
  const halfBase = depth * 0.5;
  const halfMid = depth * 0.34;
  const halfTop = depth * 0.17;

  const shape = new THREE.Shape();
  shape.moveTo(-halfBase, 0);
  shape.lineTo(halfBase, 0);
  shape.lineTo(halfBase, height * 0.16);
  shape.lineTo(halfMid, height * 0.36);
  shape.lineTo(halfTop, height * 0.92);
  shape.lineTo(halfTop * 0.72, height);
  shape.lineTo(-halfTop * 0.72, height);
  shape.lineTo(-halfTop, height * 0.92);
  shape.lineTo(-halfMid, height * 0.36);
  shape.lineTo(-halfBase, height * 0.16);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: Math.min(0.06, length * 0.03),
    bevelSize: Math.min(0.05, depth * 0.05),
    bevelSegments: 2,
  });

  // Center along Z (extrusion axis) and put bottom squarely on Y = 0
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    const centerZ = (geo.boundingBox.min.z + geo.boundingBox.max.z) * 0.5;
    geo.translate(0, -geo.boundingBox.min.y, -centerZ);
  }

  // Rotate so length lies along X and cross-section depth lies along Z
  geo.rotateY(Math.PI * 0.5);

  // Normalize UVs so U spans 0..1 along X (length, placing hazard stripes at ends!) and V spans 0..1 along Y (height)
  geo.computeBoundingBox();
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (geo.boundingBox && pos && uv) {
    const minX = geo.boundingBox.min.x;
    const spanX = Math.max(0.001, geo.boundingBox.max.x - minX);
    const minY = geo.boundingBox.min.y;
    const spanY = Math.max(0.001, geo.boundingBox.max.y - minY);
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getX(i) - minX) / spanX;
      const v = (pos.getY(i) - minY) / spanY;
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
  }

  geo.computeVertexNormals();
  return geo;
}

export function createObstacleRig(
  obs: RenderObstacleState,
  textures: {
    concrete: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
    sandbag: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  }
): ObstacleRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const worldW = Math.max(0.45, obs.w / 10);
  const worldH = Math.max(0.45, obs.h / 10);
  const hitColor = new THREE.Color(0x8c7b5c);
  const zeroColor = new THREE.Color(0x000000);

  if (obs.kind === 'sandbag') {
    const mat = new THREE.MeshStandardMaterial({
      map: textures.sandbag.map,
      bumpMap: textures.sandbag.bumpMap,
      bumpScale: 0.04,
      roughness: 0.92,
      metalness: 0.0,
    });

    const bagGeo = getSandbagUnitGeometry();
    const longAlongX = worldW >= worldH;
    const length = longAlongX ? worldW : worldH;
    const depth = longAlongX ? worldH : worldW;

    const stackGroup = new THREE.Group();
    if (!longAlongX) {
      stackGroup.rotation.y = Math.PI * 0.5;
    }
    bodyGroup.add(stackGroup);

    const bags: Array<{
      mesh: THREE.Mesh;
      threshold: number;
      baseY: number;
    }> = [];

    const rows = 3;
    const rowHeight = 0.30; // ~0.95 total height
    const baseCount = Math.max(2, Math.round(length / 0.92));

    for (let row = 0; row < rows; row++) {
      const count = Math.max(1, baseCount - (row === 2 ? 1 : 0));
      const bagLen = (length * 1.04) / count;
      const bagDepth = Math.min(depth * 0.95, 0.95);
      const stagger = row % 2 === 1 ? bagLen * 0.12 : 0;

      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(bagGeo, mat);
        const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
        const xPos = frac * (length - bagLen * 0.72) + (i % 2 === 0 ? stagger * 0.35 : -stagger * 0.35);
        const yPos = 0.18 + row * rowHeight;
        const zJitter = ((i * 37 + row * 19 + obs.id * 7) % 11 - 5) * 0.012;

        mesh.position.set(xPos, yPos, zJitter);
        mesh.scale.set(bagLen * 1.08, 0.78, bagDepth * 1.48);
        mesh.rotation.y = ((i * 17 + row * 23) % 9 - 4) * 0.035;
        stackGroup.add(mesh);

        // Top row disappears first as hpRatio drops from 0.88 -> 0.52, middle 0.52 -> 0.22, bottom 0.22 -> 0
        const rowTop = row === 2 ? 0.88 : row === 1 ? 0.54 : 0.22;
        const rowBot = row === 2 ? 0.54 : row === 1 ? 0.22 : 0.02;
        const orderFrac = count === 1 ? 0.5 : ((i * 5 + obs.id) % count) / count;
        const threshold = rowBot + orderFrac * (rowTop - rowBot);

        bags.push({ mesh, threshold, baseY: yPos });
      }
    }

    // Burst sand rubble mound revealed once destroyed
    const rubbleMat = new THREE.MeshStandardMaterial({
      color: 0x6b6048,
      roughness: 0.96,
      metalness: 0.0,
    });
    const rubbleMound = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(length, depth) * 0.42, Math.max(length, depth) * 0.48, 0.16, 9),
      rubbleMat
    );
    rubbleMound.scale.set(length / Math.max(length, depth), 1, depth / Math.max(length, depth));
    rubbleMound.position.y = 0.07;
    rubbleMound.visible = false;
    stackGroup.add(rubbleMound);

    setShadows(group, true, true);

    const update = (state: RenderObstacleState): void => {
      if (state.destroyed) {
        for (const b of bags) b.mesh.visible = false;
        rubbleMound.visible = true;
        mat.emissive.copy(zeroColor);
        mat.emissiveIntensity = 0;
        return;
      }

      rubbleMound.visible = state.hpRatio < 0.45;
      rubbleMound.scale.y = 0.6 + (1 - state.hpRatio) * 0.6;

      for (const b of bags) {
        if (state.hpRatio <= b.threshold) {
          b.mesh.visible = false;
        } else {
          b.mesh.visible = true;
          const nearBreak = Math.min(1, (state.hpRatio - b.threshold) / 0.12);
          b.mesh.position.y = b.baseY - (1 - nearBreak) * 0.12;
        }
      }

      if (state.hitFlash > 0) {
        mat.emissive.copy(hitColor);
        mat.emissiveIntensity = Math.min(0.7, state.hitFlash * 4.5);
      } else {
        mat.emissive.copy(zeroColor);
        mat.emissiveIntensity = 0;
      }
    };

    update(obs);
    return { group, update };
  }

  if (obs.kind === 'barrier') {
    const mat = new THREE.MeshStandardMaterial({
      map: textures.concrete.map,
      bumpMap: textures.concrete.bumpMap,
      bumpScale: 0.045,
      roughness: 0.84,
      metalness: 0.06,
    });

    const longAlongX = worldW >= worldH;
    const length = longAlongX ? worldW : worldH;
    const depth = longAlongX ? worldH : worldW;

    const barrierGeo = createJerseyBarrierGeometry(length, depth, 1.35);
    const barrierMesh = new THREE.Mesh(barrierGeo, mat);
    if (!longAlongX) {
      barrierMesh.rotation.y = Math.PI * 0.5;
    }
    bodyGroup.add(barrierMesh);

    // Chipped concrete rubble chunks that appear as barrier takes damage
    const chipMat = new THREE.MeshStandardMaterial({
      color: 0x56544e,
      roughness: 0.90,
      metalness: 0.04,
    });
    const chips: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + (obs.id % 5) * 0.4;
      const chip = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.14 + (i % 3) * 0.05, 0),
        chipMat
      );
      chip.position.set(
        Math.cos(ang) * worldW * 0.44,
        0.10,
        Math.sin(ang) * worldH * 0.46
      );
      chip.scale.set(1.2, 0.65, 1.0);
      chip.rotation.set(i * 0.7, i * 1.1, i * 0.4);
      chip.visible = false;
      bodyGroup.add(chip);
      chips.push(chip);
    }

    setShadows(group, true, true);

    const tiltDir = obs.id % 2 === 0 ? 1 : -1;

    const update = (state: RenderObstacleState): void => {
      if (state.destroyed) {
        barrierMesh.visible = false;
        for (const c of chips) {
          c.visible = true;
          c.scale.set(1.5, 0.75, 1.3);
        }
        mat.emissive.copy(zeroColor);
        mat.emissiveIntensity = 0;
        return;
      }

      barrierMesh.visible = true;
      const dmg = 1 - Math.max(0, Math.min(1, state.hpRatio));
      // Subtle progressive battle-damage tilt & settling
      barrierMesh.rotation.z = tiltDir * dmg * 0.095;
      barrierMesh.rotation.x = -tiltDir * dmg * 0.055;
      barrierMesh.position.y = -dmg * 0.14;

      // Darken concrete slightly with scorch/damage
      const shade = 1.0 - dmg * 0.24;
      mat.color.setRGB(shade, shade, shade);

      for (let i = 0; i < chips.length; i++) {
        chips[i].visible = dmg > 0.22 + i * 0.11;
      }

      if (state.hitFlash > 0) {
        mat.emissive.copy(hitColor);
        mat.emissiveIntensity = Math.min(0.65, state.hitFlash * 4.5);
      } else {
        mat.emissive.copy(zeroColor);
        mat.emissiveIntensity = 0;
      }
    };

    update(obs);
    return { group, update };
  }

  if (obs.kind === 'hedgehog') {
    // Crossed rusted steel anti-tank Czech hedgehog barricade with snow dusting (destructible cover)
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x4a352a,
      roughness: 0.62,
      metalness: 0.68,
    });
    const rustBoltMat = new THREE.MeshStandardMaterial({
      color: 0x623b26,
      roughness: 0.74,
      metalness: 0.54,
    });
    const snowDustMat = new THREE.MeshStandardMaterial({
      color: 0xd6e0e8,
      roughness: 0.92,
      metalness: 0.0,
    });

    const span = Math.max(1.5, Math.min(worldW, worldH) * 0.92);
    const beamLen = span * 1.18;
    const beamThick = Math.max(0.14, span * 0.09);

    const hedgehogGroup = new THREE.Group();
    hedgehogGroup.position.y = span * 0.42;
    hedgehogGroup.rotation.y = ((obs.id * 41) % 7) * 0.28;
    bodyGroup.add(hedgehogGroup);

    const beamGeo = new THREE.BoxGeometry(beamLen, beamThick, beamThick);
    const flangeGeo = new THREE.BoxGeometry(beamLen * 0.98, beamThick * 0.35, beamThick * 1.45);
    const beams: THREE.Group[] = [];

    // 3 mutually orthogonal crossed girders tilted onto tripod stance
    const tilts: [number, number, number][] = [
      [Math.PI * 0.25, 0, Math.PI * 0.25],
      [-Math.PI * 0.25, Math.PI * 0.33, -Math.PI * 0.25],
      [Math.PI * 0.25, -Math.PI * 0.33, -Math.PI * 0.25],
    ];

    for (let i = 0; i < 3; i++) {
      const girder = new THREE.Group();
      const [rx, ry, rz] = tilts[i];
      girder.rotation.set(rx, ry, rz);

      const core = new THREE.Mesh(beamGeo, steelMat);
      girder.add(core);

      const flangeTop = new THREE.Mesh(flangeGeo, rustBoltMat);
      flangeTop.position.y = beamThick * 0.48;
      girder.add(flangeTop);

      const flangeBot = new THREE.Mesh(flangeGeo, rustBoltMat);
      flangeBot.position.y = -beamThick * 0.48;
      girder.add(flangeBot);

      // Subtle snow dusting strip on upper face of girder
      const snowStrip = new THREE.Mesh(
        new THREE.BoxGeometry(beamLen * 0.56, 0.032, beamThick * 0.9),
        snowDustMat
      );
      snowStrip.position.set(0, beamThick * 0.68, 0);
      girder.add(snowStrip);

      hedgehogGroup.add(girder);
      beams.push(girder);
    }

    // Central bolted gusset junction plate
    const gusset = new THREE.Mesh(
      new THREE.OctahedronGeometry(beamThick * 1.55, 0),
      rustBoltMat
    );
    hedgehogGroup.add(gusset);

    setShadows(group, true, true);

    const tiltDir = obs.id % 2 === 0 ? 1 : -1;

    const update = (state: RenderObstacleState): void => {
      if (state.destroyed) {
        hedgehogGroup.position.y = 0.14;
        hedgehogGroup.scale.set(1.08, 0.22, 1.08);
        hedgehogGroup.rotation.z = tiltDir * 0.35;
        steelMat.emissive.copy(zeroColor);
        steelMat.emissiveIntensity = 0;
        return;
      }

      const dmg = 1 - Math.max(0, Math.min(1, state.hpRatio));
      hedgehogGroup.position.y = span * (0.42 - dmg * 0.08);
      hedgehogGroup.scale.set(1, 1 - dmg * 0.12, 1);
      hedgehogGroup.rotation.z = tiltDir * dmg * 0.18;

      if (state.hitFlash > 0) {
        steelMat.emissive.copy(hitColor);
        steelMat.emissiveIntensity = Math.min(0.75, state.hitFlash * 5.0);
      } else {
        steelMat.emissive.copy(zeroColor);
        steelMat.emissiveIntensity = 0;
      }
    };

    update(obs);
    return { group, update };
  }

  // 'crater' — Feathered procedural radial blast crater + 3D snow-dusted rim mounds, rebar & glowing embers
  const r = obs.radius > 0 ? obs.radius / 10 : Math.max(worldW, worldH) * 0.5;

  // 1. Flat ground radial blast crater disc with feathered alpha edge (seamless snow-ash blend)
  const craterDiscGeo = new THREE.CircleGeometry(r * 1.18, 28);
  craterDiscGeo.rotateX(-Math.PI * 0.5);
  const craterDiscMat = new THREE.MeshStandardMaterial({
    map: getSharedCraterTexture(),
    transparent: true,
    depthWrite: false,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const craterDisc = new THREE.Mesh(craterDiscGeo, craterDiscMat);
  craterDisc.position.y = 0.024;
  craterDisc.rotation.y = obs.id * 1.37;
  craterDisc.receiveShadow = true;
  craterDisc.castShadow = false;
  craterDisc.renderOrder = 2;
  bodyGroup.add(craterDisc);

  // 2. 7 irregular 3D snow-dusted earthen/concrete rim mounds & jagged rubble chunks
  const earthMoundMat = new THREE.MeshStandardMaterial({
    color: 0x463d34,
    roughness: 0.96,
    metalness: 0.02,
  });
  const concreteChunkMat = new THREE.MeshStandardMaterial({
    map: textures.concrete.map,
    bumpMap: textures.concrete.bumpMap,
    bumpScale: 0.035,
    color: 0x72706b,
    roughness: 0.88,
    metalness: 0.06,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xd8e1e8,
    roughness: 0.92,
    metalness: 0.0,
  });

  const rimCount = 7;
  for (let i = 0; i < rimCount; i++) {
    const jitter = Math.sin(obs.id * 3.1 + i * 2.3) * 0.24;
    const ang = (i / rimCount) * Math.PI * 2 + obs.id * 0.61 + jitter;
    const distR = r * (0.76 + ((i * 7 + obs.id) % 5) * 0.055);
    const isConcrete = i % 3 === 1;
    const baseSize = (0.17 + ((i * 3 + obs.id) % 4) * 0.045) * Math.min(1.25, Math.max(0.75, r / 2.2));

    const chunk = new THREE.Mesh(
      new THREE.DodecahedronGeometry(baseSize, 0),
      isConcrete ? concreteChunkMat : earthMoundMat
    );
    chunk.position.set(Math.cos(ang) * distR, baseSize * 0.34, Math.sin(ang) * distR);
    chunk.scale.set(
      isConcrete ? 1.35 : 1.75,
      isConcrete ? 0.82 : 0.56,
      isConcrete ? 0.95 : 1.28
    );
    chunk.rotation.set(
      ((i * 11 + obs.id) % 7) * 0.14,
      ang + 0.4,
      ((i * 5 + obs.id) % 5) * 0.12
    );
    chunk.castShadow = true;
    chunk.receiveShadow = true;
    bodyGroup.add(chunk);

    // Snow-dusted crest perched on earthen rim mounds
    if (!isConcrete && i % 2 === 0) {
      const snowCap = new THREE.Mesh(
        new THREE.DodecahedronGeometry(baseSize * 0.62, 0),
        snowCapMat
      );
      snowCap.position.set(
        Math.cos(ang) * (distR + baseSize * 0.15),
        baseSize * 0.58,
        Math.sin(ang) * (distR + baseSize * 0.15)
      );
      snowCap.scale.set(1.45, 0.28, 1.15);
      snowCap.rotation.y = ang;
      snowCap.castShadow = false;
      snowCap.receiveShadow = true;
      bodyGroup.add(snowCap);
    }
  }

  // 3. Two angled rusted rebar sticks jutting from blasted concrete rubble
  const rebarMat = new THREE.MeshStandardMaterial({
    color: 0x5c3624,
    roughness: 0.82,
    metalness: 0.48,
  });
  for (let i = 0; i < 2; i++) {
    const rAng = obs.id * 1.1 + i * 2.55 + 0.5;
    const rLen = Math.max(0.45, r * (0.34 + i * 0.08));
    const rebar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, rLen, 5),
      rebarMat
    );
    rebar.position.set(
      Math.cos(rAng) * r * 0.72,
      0.16 + i * 0.04,
      Math.sin(rAng) * r * 0.72
    );
    rebar.rotation.set(0.65 + i * 0.18, rAng, 0.42 - i * 0.25);
    rebar.castShadow = true;
    rebar.receiveShadow = true;
    bodyGroup.add(rebar);
  }

  // 4. Subtle warm glowing ember coal cluster tucked in the scorched center
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0x2b1710,
    emissive: new THREE.Color(0xff5a18),
    emissiveIntensity: 0.95,
    roughness: 0.85,
    metalness: 0.08,
  });
  const ashLumpMat = new THREE.MeshStandardMaterial({
    color: 0x1d1a18,
    roughness: 0.98,
    metalness: 0.0,
  });
  for (let i = 0; i < 5; i++) {
    const eAng = (i / 5) * Math.PI * 2 + obs.id * 0.85;
    const eDist = r * (0.06 + (i % 3) * 0.065);
    const coalSize = 0.055 + (i % 2) * 0.028;
    const coal = new THREE.Mesh(
      new THREE.DodecahedronGeometry(coalSize, 0),
      i === 4 ? ashLumpMat : emberMat
    );
    coal.position.set(Math.cos(eAng) * eDist, 0.036, Math.sin(eAng) * eDist);
    coal.scale.set(1.25, 0.55, 1.05);
    coal.rotation.set(i * 0.6, eAng, i * 0.4);
    coal.castShadow = false;
    coal.receiveShadow = true;
    bodyGroup.add(coal);
  }

  const update = (_state: RenderObstacleState): void => {
    // Crater is already a permanent blast depression
  };

  return { group, update };
}

// ============================================================================
// 4. TACTICAL QUAD-ROTOR DRONE (facing +X, altitude positioned by renderer)
// ============================================================================
export function createDroneMesh(kind: 'equipped' | 'orbital'): {
  group: THREE.Group;
  update(dt: number, muzzleFlash: number): void;
} {
  const group = new THREE.Group();
  const droneBody = new THREE.Group();
  group.add(droneBody);

  const isOrbital = kind === 'orbital';
  const scale = isOrbital ? 1.18 : 1.0;
  droneBody.scale.setScalar(scale);

  const chassisMat = new THREE.MeshStandardMaterial({
    color: isOrbital ? 0x323942 : 0x3b423b,
    roughness: 0.38,
    metalness: 0.64,
  });
  const armMat = new THREE.MeshStandardMaterial({
    color: 0x202327,
    roughness: 0.48,
    metalness: 0.54,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x181a1c,
    roughness: 0.38,
    metalness: 0.42,
  });
  const rotorBlurMat = new THREE.MeshBasicMaterial({
    color: isOrbital ? 0xd9a85c : 0x94c4a2,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ledColor = isOrbital ? 0xf09c2b : 0xb8d438;
  const ledMat = new THREE.MeshStandardMaterial({
    color: ledColor,
    emissive: new THREE.Color(ledColor),
    emissiveIntensity: 1.75,
    roughness: 0.18,
  });

  // Angular matte gunmetal core chassis
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.20, 0.46), chassisMat);
  droneBody.add(core);

  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.085, 0.34), armMat);
  topDeck.position.y = 0.135;
  droneBody.add(topDeck);

  // Front armored sensor pod + glowing optic eye + top status beacon
  const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 0.20), armMat);
  sensor.position.set(0.34, -0.02, 0);
  droneBody.add(sensor);

  const sensorEye = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 8), ledMat);
  sensorEye.rotation.z = Math.PI * 0.5;
  sensorEye.position.set(0.405, -0.02, 0);
  droneBody.add(sensorEye);

  const led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.042, 0.10), ledMat);
  led.position.set(0.18, 0.185, 0);
  droneBody.add(led);

  // Underbelly gimbaled micro-gun with animated barrel recoil
  const gimbal = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.14), armMat);
  gimbal.position.set(0.08, -0.15, 0);
  droneBody.add(gimbal);

  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(0.36, -0.16, 0);
  droneBody.add(barrelGroup);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.50, 8), armMat);
  barrel.rotation.z = Math.PI * 0.5;
  barrelGroup.add(barrel);

  // Muzzle flash star at micro-gun barrel tip
  const flash = createMuzzleFlashStar(0.62);
  flash.position.set(0.26, 0, 0);
  barrelGroup.add(flash);

  // 4 diagonal quad-rotor arms + protective shroud rings + spinning blades
  const rotors: THREE.Group[] = [];
  const rotorAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.75, -Math.PI * 0.25];
  const armLen = 0.60;
  const blurRingGeo = new THREE.RingGeometry(0.07, 0.29, 16);
  blurRingGeo.rotateX(-Math.PI * 0.5);
  const shroudGeo = new THREE.TorusGeometry(0.30, 0.018, 6, 16);
  shroudGeo.rotateX(Math.PI * 0.5);

  for (let i = 0; i < 4; i++) {
    const a = rotorAngles[i];
    const ax = Math.cos(a) * armLen;
    const az = Math.sin(a) * armLen;

    const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.045, 0.058), armMat);
    arm.position.set(ax * 0.5, 0.04, az * 0.5);
    arm.rotation.y = -a;
    droneBody.add(arm);

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.09, 8), chassisMat);
    motor.position.set(ax, 0.08, az);
    droneBody.add(motor);

    const shroud = new THREE.Mesh(shroudGeo, armMat);
    shroud.position.set(ax, 0.125, az);
    droneBody.add(shroud);

    const rotorHub = new THREE.Group();
    rotorHub.position.set(ax, 0.14, az);

    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.012, 0.05), bladeMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.54), bladeMat);
    rotorHub.add(blade1, blade2);

    const blurDisc = new THREE.Mesh(blurRingGeo, rotorBlurMat);
    rotorHub.add(blurDisc);

    droneBody.add(rotorHub);
    rotors.push(rotorHub);
  }

  setShadows(droneBody, true, false);
  setShadows(flash, false, false);

  let hoverTime = isOrbital ? 1.7 : 0;
  let flashRoll = 0;
  let gunRecoil = 0;

  const update = (dt: number, muzzleFlash: number): void => {
    hoverTime += dt;

    // Gentle hover micro-bank & pitch
    droneBody.position.y = Math.sin(hoverTime * 4.2) * 0.08;
    droneBody.rotation.z = Math.sin(hoverTime * 2.3) * 0.06 - gunRecoil * 0.18;
    droneBody.rotation.x = Math.cos(hoverTime * 2.7) * 0.06;

    // Spin quad rotors (counter-rotating pairs)
    for (let i = 0; i < rotors.length; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      rotors[i].rotation.y += dir * dt * 42.0;
    }

    // Status beacon heartbeat
    ledMat.emissiveIntensity = 1.2 + Math.sin(hoverTime * 6.5) * 0.65;

    // Muzzle flash spike & underbelly barrel recoil kick
    if (muzzleFlash > 0) {
      flash.visible = true;
      flashRoll += 2.3 + dt * 50;
      flash.rotation.x = flashRoll;
      gunRecoil = 1.0;
    } else {
      flash.visible = false;
      gunRecoil = Math.max(0, gunRecoil - dt * 12);
    }
    barrelGroup.position.x = 0.36 - gunRecoil * 0.10;
  };

  return { group, update };
}

// ============================================================================
// 5. MILITARY PICKUPS ('xp' bio-sample data shard & 'crate' supply crate)
// ============================================================================
export function createPickupMesh(kind: 'xp' | 'crate'): THREE.Group {
  const group = new THREE.Group();

  if (kind === 'xp') {
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x58cf70,
      emissive: new THREE.Color(0x3ea854),
      emissiveIntensity: 0.95,
      roughness: 0.20,
      metalness: 0.28,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x2c3034,
      roughness: 0.42,
      metalness: 0.68,
    });

    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.25, 0), coreMat);
    prism.scale.set(0.85, 1.38, 0.85);
    prism.position.y = 0.44;
    group.add(prism);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.10, 6), capMat);
    topCap.position.y = 0.71;
    group.add(topCap);

    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.10, 6), capMat);
    botCap.position.y = 0.17;
    group.add(botCap);

    // Subtle glowing holographic ring
    const ringGeo = new THREE.RingGeometry(0.28, 0.36, 16);
    ringGeo.rotateX(-Math.PI * 0.5);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x62e87d,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.05;
    group.add(ring);

    setShadows(group, true, false);
    setShadows(ring, false, false);
    return group;
  }

  // 'crate' — Detailed olive drab military supply crate with amber latches & stencil cross strip
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0x4c543b,
    roughness: 0.74,
    metalness: 0.16,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x2a2d28,
    roughness: 0.52,
    metalness: 0.50,
  });
  const latchMat = new THREE.MeshStandardMaterial({
    color: 0xe09f2e,
    emissive: new THREE.Color(0x9e6a14),
    emissiveIntensity: 0.55,
    roughness: 0.34,
    metalness: 0.48,
  });
  const stencilMat = new THREE.MeshStandardMaterial({
    color: 0xd6caa2,
    roughness: 0.68,
    metalness: 0.06,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 0.68), crateMat);
  body.position.y = 0.26;
  group.add(body);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.12, 0.74), crateMat);
  lid.position.y = 0.54;
  group.add(lid);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 0.12), trimMat);
      bumper.position.set(sx * 0.44, 0.29, sz * 0.32);
      group.add(bumper);
    }
  }

  for (const sz of [-1, 1]) {
    for (const sx of [-0.22, 0.22]) {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.05), latchMat);
      latch.position.set(sx, 0.46, sz * 0.36);
      group.add(latch);
    }
  }

  const crossA = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.015, 0.10), stencilMat);
  crossA.position.y = 0.608;
  group.add(crossA);

  const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.015, 0.34), stencilMat);
  crossB.position.y = 0.608;
  group.add(crossB);

  // Subtle amber beacon halo ring under crate
  const crateRingGeo = new THREE.RingGeometry(0.62, 0.74, 20);
  crateRingGeo.rotateX(-Math.PI * 0.5);
  const crateRingMat = new THREE.MeshBasicMaterial({
    color: 0xe8a838,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const crateRing = new THREE.Mesh(crateRingGeo, crateRingMat);
  crateRing.position.y = 0.04;
  group.add(crateRing);

  setShadows(group, true, true);
  setShadows(crateRing, false, false);
  return group;
}
