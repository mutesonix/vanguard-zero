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

  const weapons: Record<RenderWeaponKind, THREE.Group> = {
    pistol: pistolGroup,
    rifle: rifleGroup,
    shotgun: shotgunGroup,
    railgun: railgunGroup,
  };

  weaponRecoilGroup.add(pistolGroup, rifleGroup, shotgunGroup, railgunGroup);

  const muzzleFlash = createMuzzleFlashStar(1.0);
  weaponRecoilGroup.add(muzzleFlash);

  const weaponTipMap: Record<RenderWeaponKind, { x: number; y: number }> = {
    pistol: { x: 0.71, y: 0.064 },
    rifle: { x: 1.33, y: 0.03 },
    shotgun: { x: 1.24, y: 0.03 },
    railgun: { x: 1.44, y: 0.03 },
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
    const shotJustFired = state.muzzleFlashTimer > prevMuzzleFlash + 0.01;
    prevMuzzleFlash = state.muzzleFlashTimer;
    if (shotJustFired && state.weaponKind === 'shotgun') {
      pumpTimer = 0.24;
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

    if (state.reloading) {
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

    const lerpSpeed = Math.min(1, dt * 18);
    weaponRecoilGroup.position.x = -recoilUnits;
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

    // 7. Muzzle flash star toggle
    if (state.muzzleFlashTimer > 0) {
      muzzleFlash.visible = true;
      flashSpin += 1.9 + dt * 45;
      muzzleFlash.rotation.x = flashSpin;
      const wScale =
        state.weaponKind === 'shotgun'
          ? 1.38
          : state.weaponKind === 'railgun'
            ? 1.28
            : state.weaponKind === 'pistol'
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
  side: number;
  phaseOffset: number;
  baseRotY: number;
  baseRotZ: number;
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

  // Upper femur extending outward (+Z * side) and slightly up
  const femur = new THREE.Mesh(
    new THREE.BoxGeometry(thickness, thickness * 1.15, upperLen),
    chitinMat
  );
  femur.position.set(0, upperLen * 0.22, side * upperLen * 0.45);
  femur.rotation.x = -side * 0.42;
  pivot.add(femur);

  // Lower sharp tarsus claw pointing down to the ground
  const tarsus = new THREE.Mesh(
    new THREE.ConeGeometry(thickness * 0.65, lowerLen, 5),
    clawMat
  );
  tarsus.position.set(0, upperLen * 0.14 - lowerLen * 0.44, side * (upperLen * 0.88));
  tarsus.rotation.x = Math.PI + side * 0.24;
  pivot.add(tarsus);

  return {
    pivot,
    side,
    phaseOffset,
    baseRotY,
    baseRotZ: 0,
  };
}

export function createEnemyRig(kind: RenderEnemyKind, radius: number): EnemyRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Defensively handle either logical pixels (e.g. 12..40) or pre-scaled world units (1.2..4.0)
  const worldR = radius > 5.5 ? radius / 10 : radius;

  // Glossy dark chitin base material (per-enemy cloneable state)
  const chitinBaseColor =
    kind === 'swarmer'
      ? 0x22261e
      : kind === 'spitter'
        ? 0x242a22
        : kind === 'charger'
          ? 0x212224
          : 0x261f1e;

  const chitinMat = new THREE.MeshStandardMaterial({
    color: chitinBaseColor,
    roughness: 0.26,
    metalness: 0.22,
  });

  const darkClawMat = new THREE.MeshStandardMaterial({
    color: 0x161814,
    roughness: 0.30,
    metalness: 0.28,
  });

  const armorPlateMat = new THREE.MeshStandardMaterial({
    color: kind === 'charger' ? 0x3b4148 : 0x34312e,
    roughness: 0.35,
    metalness: 0.55,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xd94b1e,
    emissive: new THREE.Color(0xc93f16),
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.1,
  });

  const bodyMats: THREE.MeshStandardMaterial[] = [chitinMat, darkClawMat, armorPlateMat];
  const legs: ArticulatedLeg[] = [];

  let pulseSacMesh: THREE.Mesh | null = null;
  let pulseSacMat: THREE.MeshStandardMaterial | null = null;
  let creviceMat: THREE.MeshStandardMaterial | null = null;
  let mandibles: [THREE.Group, THREE.Group] | null = null;

  if (kind === 'swarmer') {
    const s = worldR / 1.25;
    bodyGroup.scale.setScalar(s);

    // Sleek low predatory thorax
    const thorax = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.58), chitinMat);
    thorax.position.set(0.05, 0.44, 0);
    bodyGroup.add(thorax);

    // Ridged dorsal carapace
    const carapace = new THREE.Mesh(new THREE.ConeGeometry(0.40, 0.92, 6), chitinMat);
    carapace.rotation.z = -Math.PI * 0.5;
    carapace.scale.set(0.65, 1.0, 1.05);
    carapace.position.set(0.08, 0.60, 0);
    bodyGroup.add(carapace);

    // Tapered abdomen tail (-X)
    const abdomen = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 6), chitinMat);
    abdomen.rotation.z = Math.PI * 0.5 - 0.16;
    abdomen.position.set(-0.74, 0.46, 0);
    bodyGroup.add(abdomen);

    // Head + dim amber-red eye slits
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.28, 0.42), chitinMat);
    head.position.set(0.66, 0.42, 0);
    bodyGroup.add(head);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.045, 0.10), eyeMat);
      eye.position.set(0.84, 0.47, side * 0.11);
      eye.rotation.y = side * 0.35;
      bodyGroup.add(eye);
    }

    // Sharp forward mandibles
    const leftMand = new THREE.Group();
    leftMand.position.set(0.82, 0.36, -0.14);
    const lBlade = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 5), darkClawMat);
    lBlade.rotation.z = -Math.PI * 0.5;
    lBlade.rotation.y = -0.25;
    lBlade.position.set(0.18, 0, 0.04);
    leftMand.add(lBlade);

    const rightMand = new THREE.Group();
    rightMand.position.set(0.82, 0.36, 0.14);
    const rBlade = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 5), darkClawMat);
    rBlade.rotation.z = -Math.PI * 0.5;
    rBlade.rotation.y = 0.25;
    rBlade.position.set(0.18, 0, -0.04);
    rightMand.add(rBlade);

    bodyGroup.add(leftMand, rightMand);
    mandibles = [leftMand, rightMand];

    // 6 articulated skittering legs (tripod gait)
    const xOffsets = [0.34, 0.0, -0.34];
    const yawOffsets = [0.35, 0.0, -0.38];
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
          0.48,
          0.56,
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

    // Hunched armored thorax
    const thorax = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.78), chitinMat);
    thorax.position.set(0.22, 0.58, 0);
    thorax.rotation.z = -0.15;
    bodyGroup.add(thorax);

    const dorsalPlate = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.20, 0.72), armorPlateMat);
    dorsalPlate.position.set(0.20, 0.86, 0);
    dorsalPlate.rotation.z = -0.22;
    bodyGroup.add(dorsalPlate);

    // Hunched head & acid-spitting mandibles
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.52), chitinMat);
    head.position.set(0.84, 0.48, 0);
    bodyGroup.add(head);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.11), eyeMat);
      eye.position.set(1.04, 0.56, side * 0.14);
      bodyGroup.add(eye);
    }

    // Large bulbous bio-acid abdomen sac (-X)
    pulseSacMat = new THREE.MeshStandardMaterial({
      color: 0x5aa82c,
      emissive: new THREE.Color(0x46961c),
      emissiveIntensity: 0.72,
      roughness: 0.16,
      metalness: 0.06,
      transparent: true,
      opacity: 0.92,
    });
    const sac = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), pulseSacMat);
    sac.scale.set(1.22, 0.94, 0.98);
    sac.position.set(-0.62, 0.76, 0);
    bodyGroup.add(sac);
    pulseSacMesh = sac;

    // Protective chitin ribs curving around base of acid sac
    for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.12), chitinMat);
      rib.position.set(-0.46, 0.54, side * 0.52);
      rib.rotation.y = -side * 0.28;
      bodyGroup.add(rib);
    }

    // 6 legs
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
          0.55,
          0.64,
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

    // Hulking beetle body
    const coreBody = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.88, 1.38), chitinMat);
    coreBody.position.set(-0.12, 0.76, 0);
    bodyGroup.add(coreBody);

    // Layered rear carapace hump
    const backShell = new THREE.Mesh(new THREE.SphereGeometry(0.92, 10, 8), chitinMat);
    backShell.scale.set(1.18, 0.68, 0.92);
    backShell.position.set(-0.24, 1.05, 0);
    bodyGroup.add(backShell);

    // Thick angled gunmetal-chitin frontal battering shield plates (+X)
    const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.98, 1.62), armorPlateMat);
    frontShield.position.set(0.92, 0.74, 0);
    frontShield.rotation.z = 0.28;
    bodyGroup.add(frontShield);

    // Angled side ram cheeks
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.30), armorPlateMat);
      cheek.position.set(0.64, 0.68, side * 0.76);
      cheek.rotation.y = side * 0.34;
      bodyGroup.add(cheek);
    }

    // Sweeping rhino battering horn
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.92, 6), armorPlateMat);
    horn.rotation.z = -Math.PI * 0.5 + 0.34;
    horn.position.set(1.36, 0.62, 0);
    bodyGroup.add(horn);

    // Glowing warning-orange crevices behind frontal shield (ignites during windup/charging)
    creviceMat = new THREE.MeshStandardMaterial({
      color: 0xd96218,
      emissive: new THREE.Color(0xe85a10),
      emissiveIntensity: 0.25,
      roughness: 0.3,
      metalness: 0.1,
    });
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.16), creviceMat);
      strip.position.set(0.68, 0.88, side * 0.56);
      strip.rotation.z = 0.22;
      bodyGroup.add(strip);
    }

    // 6 heavy armored stomping legs
    const xOffsets = [0.46, -0.14, -0.76];
    const yawOffsets = [0.22, 0.0, -0.25];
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
          0.74,
          0.17,
          side * yawOffsets[i],
          phase
        );
        bodyGroup.add(leg.pivot);
        legs.push(leg);
      }
    }
  } else {
    // 'boss' — Towering Brood Mother Matriarch with 8 legs & pulsing rear weak-point sac
    const s = worldR / 3.2;
    bodyGroup.scale.setScalar(s);

    // Massive armored central thorax
    const thorax = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.25, 1.85), chitinMat);
    thorax.position.set(0.25, 1.25, 0);
    bodyGroup.add(thorax);

    // Ridged overlapping dorsal carapace armor plates
    for (let i = 0; i < 3; i++) {
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 0.32, 1.98 - i * 0.18),
        armorPlateMat
      );
      plate.position.set(0.82 - i * 0.72, 1.92 - i * 0.06, 0);
      plate.rotation.z = -0.16;
      bodyGroup.add(plate);
    }

    // Crowned matriarch head (+X)
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.76, 1.25), chitinMat);
    head.position.set(1.62, 1.18, 0);
    bodyGroup.add(head);

    const headCrest = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.32, 1.48), armorPlateMat);
    headCrest.position.set(1.52, 1.66, 0);
    headCrest.rotation.z = 0.25;
    bodyGroup.add(headCrest);

    // 4 glowing ocular slits
    for (const side of [-1, 1]) {
      const eye1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.20), eyeMat);
      eye1.position.set(2.06, 1.32, side * 0.26);
      bodyGroup.add(eye1);

      const eye2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.16), eyeMat);
      eye2.position.set(1.98, 1.14, side * 0.42);
      bodyGroup.add(eye2);
    }

    // Massive serrated pincer mandibles
    const leftMand = new THREE.Group();
    leftMand.position.set(2.02, 0.94, -0.44);
    const lPincer = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.05, 6), darkClawMat);
    lPincer.rotation.z = -Math.PI * 0.5;
    lPincer.rotation.y = -0.28;
    lPincer.position.set(0.46, 0, 0.10);
    leftMand.add(lPincer);

    const rightMand = new THREE.Group();
    rightMand.position.set(2.02, 0.94, 0.44);
    const rPincer = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.05, 6), darkClawMat);
    rPincer.rotation.z = -Math.PI * 0.5;
    rPincer.rotation.y = 0.28;
    rPincer.position.set(0.46, 0, -0.10);
    rightMand.add(rPincer);

    bodyGroup.add(leftMand, rightMand);
    mandibles = [leftMand, rightMand];

    // Distinct pulsing bio-amber/crimson exposed rear weak-point sac (-X)
    pulseSacMat = new THREE.MeshStandardMaterial({
      color: 0xc23c1b,
      emissive: new THREE.Color(0xe04816),
      emissiveIntensity: 0.95,
      roughness: 0.18,
      metalness: 0.08,
    });
    const weakSac = new THREE.Mesh(new THREE.SphereGeometry(1.18, 14, 12), pulseSacMat);
    weakSac.scale.set(1.32, 0.96, 1.04);
    weakSac.position.set(-1.68, 1.38, 0);
    bodyGroup.add(weakSac);
    pulseSacMesh = weakSac;

    // Protective chitin frame ribs flanking the weak-point sac
    for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.22, 0.24), armorPlateMat);
      rib.position.set(-1.35, 1.04, side * 0.98);
      rib.rotation.y = -side * 0.22;
      bodyGroup.add(rib);
    }

    // 8 sweeping articulated legs (4 per side)
    const xOffsets = [1.10, 0.35, -0.45, -1.25];
    const yawOffsets = [0.42, 0.14, -0.16, -0.44];
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        const phase = i * 1.45 + (side > 0 ? Math.PI : 0);
        const leg = buildInsectLeg(
          chitinMat,
          darkClawMat,
          side,
          xOffsets[i],
          0.95,
          side * 0.88,
          1.08,
          1.28,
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

  let animTime = 0;
  const hitFlashColor = new THREE.Color(0xfff0d4);
  const cryoColor = new THREE.Color(0x4b87ad);
  const burnColor = new THREE.Color(0xe85a14);
  const blackColor = new THREE.Color(0x000000);

  const update = (state: RenderEnemyState, dt: number): void => {
    animTime += dt;

    // Articulated leg gait driven by legPhase
    const gaitSpeedAmp = state.slowed ? 0.55 : state.state === 'charging' ? 1.35 : 1.0;
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const wave = Math.sin(state.legPhase + leg.phaseOffset);
      const lift = Math.max(0, Math.cos(state.legPhase + leg.phaseOffset));
      leg.pivot.rotation.y = leg.baseRotY + wave * 0.28 * gaitSpeedAmp;
      leg.pivot.rotation.x = -leg.side * lift * 0.22 * gaitSpeedAmp;
    }

    // Mandible snapping
    if (mandibles) {
      const snap = Math.sin(animTime * 9.0 + state.id) * 0.14;
      mandibles[0].rotation.y = snap;
      mandibles[1].rotation.y = -snap;
    }

    // Posture shifts by enemy AI state
    if (state.state === 'windup') {
      const windPulse = Math.sin(animTime * 22.0) * 0.04;
      bodyGroup.position.x = -0.14 * worldR + windPulse;
      bodyGroup.rotation.z = 0.08;
      bodyGroup.position.y = -0.04 * worldR;
    } else if (state.state === 'charging') {
      bodyGroup.position.x = 0.10 * worldR;
      bodyGroup.rotation.z = -0.12;
      bodyGroup.position.y = -0.05 * worldR;
    } else if (state.state === 'stunned') {
      bodyGroup.position.x = Math.sin(animTime * 36.0) * 0.05;
      bodyGroup.rotation.z = 0.12;
      bodyGroup.position.y = -0.08 * worldR;
    } else {
      bodyGroup.position.x = 0;
      bodyGroup.rotation.z = 0;
      bodyGroup.position.y = Math.abs(Math.sin(state.legPhase)) * 0.04 * worldR;
    }

    // Spitter bio-acid sac & Boss rear weak-point sac pulsing
    if (pulseSacMesh && pulseSacMat) {
      if (kind === 'spitter') {
        const isWindup = state.state === 'windup';
        const freq = isWindup ? 18.0 : 4.5;
        const p = 0.5 + 0.5 * Math.sin(animTime * freq + state.id);
        const swell = isWindup ? 1.18 + p * 0.22 : 1.0 + p * 0.06;
        pulseSacMesh.scale.set(1.22 * swell, 0.94 * swell, 0.98 * swell);
        pulseSacMat.emissiveIntensity = isWindup ? 1.45 + p * 0.85 : 0.65 + p * 0.25;
      } else if (kind === 'boss') {
        const p = 0.5 + 0.5 * Math.sin(animTime * 6.5);
        const lowHpBoost = (1 - state.hpRatio) * 0.55;
        const swell = 1.0 + p * 0.09 + lowHpBoost * 0.08;
        pulseSacMesh.scale.set(1.32 * swell, 0.96 * swell, 1.04 * swell);
        pulseSacMat.emissiveIntensity = 0.90 + p * 0.65 + lowHpBoost;
      }
    }

    // Charger frontal warning crevices glow during windup / charging
    if (creviceMat) {
      if (state.state === 'windup' || state.state === 'charging') {
        const p = 0.5 + 0.5 * Math.sin(animTime * 20.0);
        creviceMat.emissiveIntensity = 1.35 + p * 1.1;
      } else {
        creviceMat.emissiveIntensity = 0.18;
      }
    }

    // Combined status effects: hitFlash > burning > slowed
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

    // Icy glossy roughness sheen while cryo-slowed
    chitinMat.roughness = state.slowed ? 0.14 : 0.26;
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

  // 'crater' — 3D recessed blast crater rim + charred interior disc
  const r = obs.radius > 0 ? obs.radius / 10 : Math.max(worldW, worldH) * 0.5;

  const rimGeo = new THREE.TorusGeometry(r * 0.88, Math.max(0.14, r * 0.18), 6, 18);
  rimGeo.rotateX(Math.PI * 0.5);
  // Organic jagged crater rim displacement
  const pos = rimGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const jagged = 1.0 + Math.sin(ang * 5 + obs.id) * 0.09 + Math.cos(ang * 9) * 0.05;
    pos.setXYZ(i, vx * jagged, vy * 0.45 + 0.05, vz * jagged);
  }
  rimGeo.computeVertexNormals();

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x3b362e,
    roughness: 0.96,
    metalness: 0.0,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  bodyGroup.add(rimMesh);

  // Charred dark interior blast disc
  const pitGeo = new THREE.CircleGeometry(r * 0.86, 18);
  pitGeo.rotateX(-Math.PI * 0.5);
  const pitMat = new THREE.MeshStandardMaterial({
    color: 0x161412,
    roughness: 0.98,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const pitMesh = new THREE.Mesh(pitGeo, pitMat);
  pitMesh.position.y = 0.025;
  pitMesh.receiveShadow = true;
  bodyGroup.add(pitMesh);

  // Scattered debris rocks around the rim
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x4a453d,
    roughness: 0.94,
    metalness: 0.02,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + obs.id * 0.7;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 + (i % 2) * 0.05, 0), rockMat);
    rock.position.set(Math.cos(a) * r * 0.95, 0.08, Math.sin(a) * r * 0.95);
    rock.scale.set(1.2, 0.6, 1.0);
    rock.castShadow = true;
    rock.receiveShadow = true;
    bodyGroup.add(rock);
  }

  const update = (_state: RenderObstacleState): void => {
    // Crater is already a permanent blast depression
  };

  return { group, update };
}

// ============================================================================
// 4. TACTICAL QUAD-ROTOR DRONE (hovering at Y = 2.6, facing +X)
// ============================================================================
export function createDroneMesh(kind: 'equipped' | 'orbital'): {
  group: THREE.Group;
  update(dt: number, muzzleFlash: number): void;
} {
  const group = new THREE.Group();
  const droneBody = new THREE.Group();
  droneBody.position.y = 2.6;
  group.add(droneBody);

  const isOrbital = kind === 'orbital';
  const scale = isOrbital ? 1.15 : 0.96;
  droneBody.scale.setScalar(scale);

  const chassisMat = new THREE.MeshStandardMaterial({
    color: isOrbital ? 0x30363e : 0x383e38,
    roughness: 0.44,
    metalness: 0.56,
  });
  const armMat = new THREE.MeshStandardMaterial({
    color: 0x222529,
    roughness: 0.54,
    metalness: 0.48,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c1e,
    roughness: 0.4,
    metalness: 0.35,
  });
  const rotorBlurMat = new THREE.MeshBasicMaterial({
    color: 0x8a949a,
    transparent: true,
    opacity: 0.20,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ledColor = isOrbital ? 0xe0962b : 0x52c45a;
  const ledMat = new THREE.MeshStandardMaterial({
    color: ledColor,
    emissive: new THREE.Color(ledColor),
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  // Angular matte gunmetal core chassis
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.20, 0.44), chassisMat);
  droneBody.add(core);

  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.34), armMat);
  topDeck.position.y = 0.13;
  droneBody.add(topDeck);

  // Front sensor eye & tactical status LED
  const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.18), armMat);
  sensor.position.set(0.33, -0.02, 0);
  droneBody.add(sensor);

  const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.08), ledMat);
  led.position.set(0.24, 0.16, 0);
  droneBody.add(led);

  // Underbelly gimbaled micro-gun pointing +X
  const gimbal = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.14), armMat);
  gimbal.position.set(0.08, -0.15, 0);
  droneBody.add(gimbal);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.48, 6), armMat);
  barrel.rotation.z = Math.PI * 0.5;
  barrel.position.set(0.36, -0.16, 0);
  droneBody.add(barrel);

  // Muzzle flash star at micro-gun barrel tip
  const flash = createMuzzleFlashStar(0.58);
  flash.position.set(0.60, -0.16, 0);
  droneBody.add(flash);

  // 4 diagonal quad-rotor arms + spinning blades
  const rotors: THREE.Group[] = [];
  const rotorAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.75, -Math.PI * 0.25];
  const armLen = 0.58;
  const blurRingGeo = new THREE.RingGeometry(0.08, 0.28, 14);
  blurRingGeo.rotateX(-Math.PI * 0.5);

  for (let i = 0; i < 4; i++) {
    const a = rotorAngles[i];
    const ax = Math.cos(a) * armLen;
    const az = Math.sin(a) * armLen;

    const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.045, 0.055), armMat);
    arm.position.set(ax * 0.5, 0.04, az * 0.5);
    arm.rotation.y = -a;
    droneBody.add(arm);

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.09, 8), chassisMat);
    motor.position.set(ax, 0.08, az);
    droneBody.add(motor);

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

  const update = (dt: number, muzzleFlash: number): void => {
    hoverTime += dt;

    // Gentle hover bob and tactical micro-bank
    droneBody.position.y = 2.6 + Math.sin(hoverTime * 3.8) * 0.09;
    droneBody.rotation.z = Math.sin(hoverTime * 2.1) * 0.05;
    droneBody.rotation.x = Math.cos(hoverTime * 2.5) * 0.05;

    // Spin quad rotors (counter-rotating pairs)
    for (let i = 0; i < rotors.length; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      rotors[i].rotation.y += dir * dt * 38.0;
    }

    // Muzzle flash spike
    if (muzzleFlash > 0) {
      flash.visible = true;
      flashRoll += 2.3 + dt * 50;
      flash.rotation.x = flashRoll;
    } else {
      flash.visible = false;
    }
  };

  return { group, update };
}

// ============================================================================
// 5. MILITARY PICKUPS ('xp' bio-sample data shard & 'crate' supply crate)
// ============================================================================
export function createPickupMesh(kind: 'xp' | 'crate'): THREE.Group {
  const group = new THREE.Group();

  if (kind === 'xp') {
    // Compact beveled military data-shard / bio-sample prism
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x54b868,
      emissive: new THREE.Color(0x3a944d),
      emissiveIntensity: 0.78,
      roughness: 0.24,
      metalness: 0.22,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x2c3034,
      roughness: 0.45,
      metalness: 0.65,
    });

    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), coreMat);
    prism.scale.set(0.85, 1.35, 0.85);
    prism.position.y = 0.44;
    group.add(prism);

    // Metallic sample vial end-caps
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.10, 6), capMat);
    topCap.position.y = 0.70;
    group.add(topCap);

    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.10, 6), capMat);
    botCap.position.y = 0.18;
    group.add(botCap);

    setShadows(group, true, false);
    return group;
  }

  // 'crate' — Detailed olive drab military supply crate with amber latches & stencil cross strip
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0x4c543b,
    roughness: 0.76,
    metalness: 0.14,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x2a2d28,
    roughness: 0.56,
    metalness: 0.46,
  });
  const latchMat = new THREE.MeshStandardMaterial({
    color: 0xd4962c,
    emissive: new THREE.Color(0x8a5c14),
    emissiveIntensity: 0.35,
    roughness: 0.38,
    metalness: 0.45,
  });
  const stencilMat = new THREE.MeshStandardMaterial({
    color: 0xcfc49e,
    roughness: 0.72,
    metalness: 0.05,
  });

  // Main body resting on Y = 0
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 0.68), crateMat);
  body.position.y = 0.26;
  group.add(body);

  // Overhanging reinforced lid
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.12, 0.74), crateMat);
  lid.position.y = 0.54;
  group.add(lid);

  // Dark steel corner bumper rails
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 0.12), trimMat);
      bumper.position.set(sx * 0.44, 0.29, sz * 0.32);
      group.add(bumper);
    }
  }

  // Warm-amber latches on front & back faces
  for (const sz of [-1, 1]) {
    for (const sx of [-0.22, 0.22]) {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.05), latchMat);
      latch.position.set(sx, 0.46, sz * 0.36);
      group.add(latch);
    }
  }

  // Stencil supply cross strip on top of lid
  const crossA = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.015, 0.10), stencilMat);
  crossA.position.y = 0.608;
  group.add(crossA);

  const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.015, 0.34), stencilMat);
  crossB.position.y = 0.608;
  group.add(crossB);

  setShadows(group, true, true);
  return group;
}
