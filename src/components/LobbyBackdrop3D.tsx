import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createConcreteTextures,
  createGroundTextures,
  createSandbagTextures,
  createSoftParticleTexture,
} from '../engine/three/textures';

export interface LobbyBackdrop3DProps {
  weaponKind?: 'pistol' | 'rifle' | 'shotgun' | 'railgun';
  hasDrone?: boolean;
  mode?: 'lobby' | 'auth';
  className?: string;
}

interface SmokePuff {
  sprite: THREE.Sprite;
  baseY: number;
  baseOpacity: number;
  authOpacityBoost: number;
  speedX: number;
  bobAmp: number;
  bobFreq: number;
  phase: number;
  rotSpeed: number;
  minX: number;
  maxX: number;
}

interface DynamicSceneRefs {
  weaponKind: 'pistol' | 'rifle' | 'shotgun' | 'railgun';
  hasDrone: boolean;
  mode: 'lobby' | 'auth';
  weaponSwapImpulse: number;
}

function createFabricBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgb(126,126,126)';
    ctx.fillRect(0, 0, size, size);

    // Ballistic Cordura / ripstop micro-weave
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const alt = ((x >> 2) + (y >> 2)) & 1;
        ctx.fillStyle = alt ? 'rgb(154,154,154)' : 'rgb(104,104,104)';
        ctx.fillRect(x, y, 3, 3);
      }
    }

    // Subtle ripstop reinforcement grid lines
    ctx.strokeStyle = 'rgba(182,182,182,0.45)';
    ctx.lineWidth = 1;
    for (let i = 0; i < size; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGroinStencilTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Charcoal matte armor backing
    ctx.fillStyle = '#1b1f1e';
    ctx.fillRect(0, 0, size, size);

    // Subtle woven texture lines
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 2;
    for (let y = 0; y < size; y += 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }

    // Recessed Velcro border frame
    ctx.strokeStyle = 'rgba(184, 212, 56, 0.24)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 34, size - 48, size - 68);

    // Signature chartreuse-lime tactical chevron stencil
    ctx.strokeStyle = '#b8d438';
    ctx.lineWidth = 10;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(64, 118);
    ctx.lineTo(128, 72);
    ctx.lineTo(192, 118);
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(184, 212, 56, 0.72)';
    ctx.beginPath();
    ctx.moveTo(82, 140);
    ctx.lineTo(128, 106);
    ctx.lineTo(174, 140);
    ctx.stroke();

    // Micro stencil lettering
    ctx.fillStyle = 'rgba(184, 212, 56, 0.82)';
    ctx.font = '700 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('VZ-01 // OPS', 128, 184);

    // Subtle battle dust scuffing
    ctx.fillStyle = 'rgba(24, 26, 24, 0.34)';
    ctx.fillRect(48, 86, 26, 12);
    ctx.fillRect(156, 166, 38, 10);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createOutpostEnvMap(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0d1211);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const addPanel = (
    color: number,
    w: number,
    h: number,
    pos: [number, number, number],
    lookAt: [number, number, number]
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    disposableGeos.push(geo);
    disposableMats.push(mat);
  };

  // Cool overcast sky strip
  addPanel(0x889da6, 10, 5, [3.2, 5.2, 4.2], [0, 0, 0]);
  // Signature olive-chartreuse tactical rim reflection card
  addPanel(0xa9c842, 6, 4.5, [4.6, 2.5, -2.2], [0, 0, 0]);
  // Warm amber distant horizon reflection bounce
  addPanel(0xc88f38, 6, 3.2, [-4.8, 0.9, -2.8], [0, 0, 0]);
  // Subtle cool-slate fill card
  addPanel(0x2a3538, 10, 4, [-3.0, 2.2, 4.5], [0, 0, 0]);

  const envRT = pmrem.fromScene(envScene, 0.04);

  for (const g of disposableGeos) g.dispose();
  for (const m of disposableMats) m.dispose();
  pmrem.dispose();

  return envRT;
}

function createLimbMesh(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radiusStart: number,
  radiusEnd: number,
  material: THREE.Material,
  radialSegments = 12
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(end, start);
  const length = dir.length();
  const geo = new THREE.CylinderGeometry(radiusEnd, radiusStart, length, radialSegments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createBeveledPlateGeometry(
  width: number,
  height: number,
  depth: number,
  topTaper = 0.78,
  bottomTaper = 0.92,
  bevelSize = 0.012
): THREE.ExtrudeGeometry {
  const hwTop = (width * topTaper) / 2;
  const hwMid = width / 2;
  const hwBot = (width * bottomTaper) / 2;
  const hh = height / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-hwBot, -hh);
  shape.lineTo(hwBot, -hh);
  shape.lineTo(hwMid, -hh * 0.2);
  shape.lineTo(hwMid, hh * 0.42);
  shape.lineTo(hwTop, hh);
  shape.lineTo(-hwTop, hh);
  shape.lineTo(-hwMid, hh * 0.42);
  shape.lineTo(-hwMid, -hh * 0.2);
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

function buildWeaponPistol(mats: {
  gunmetal: THREE.MeshStandardMaterial;
  gunmetalDark: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  metallicBuckle: THREE.MeshStandardMaterial;
  redGlint: THREE.MeshStandardMaterial;
  nvgLed: THREE.MeshStandardMaterial;
  opticGlass: THREE.MeshStandardMaterial;
  laserBeamMat: THREE.MeshBasicMaterial;
}): THREE.Group {
  const g = new THREE.Group();

  // Offset so grip sits dead-center inside clasped low-ready hands across chest
  g.position.set(0.006, 0.010, 0.048);

  // Ergonomic contoured tactical grip + stippled side panels + flared magwell & extended baseplate
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.112, 0.034), mats.polymer);
  grip.position.set(-0.012, -0.056, 0);
  grip.rotation.z = -0.26;
  grip.castShadow = true;
  g.add(grip);

  const gripPanel = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.082, 0.038), mats.gunmetalDark);
  gripPanel.position.set(-0.012, -0.054, 0);
  gripPanel.rotation.z = -0.26;
  g.add(gripPanel);

  const magBaseplate = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.020, 0.038), mats.gunmetal);
  magBaseplate.position.set(-0.026, -0.114, 0);
  magBaseplate.rotation.z = -0.22;
  magBaseplate.castShadow = true;
  g.add(magBaseplate);

  // Lower polymer frame, beavertail tang & machined dust cover
  const lowerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.030, 0.034), mats.gunmetalDark);
  lowerFrame.position.set(0.082, 0.004, 0);
  lowerFrame.castShadow = true;
  g.add(lowerFrame);

  const beavertail = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.018, 0.030), mats.gunmetalDark);
  beavertail.position.set(-0.034, 0.006, 0);
  g.add(beavertail);

  // Trigger guard & curved match trigger
  const guardBottom = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.009, 0.022), mats.polymer);
  guardBottom.position.set(0.056, -0.046, 0);
  g.add(guardBottom);

  const guardFront = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.038, 0.022), mats.polymer);
  guardFront.position.set(0.090, -0.028, 0);
  g.add(guardFront);

  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.028, 0.010), mats.gunmetal);
  trigger.position.set(0.046, -0.024, 0);
  trigger.rotation.z = 0.28;
  g.add(trigger);

  // Slide stop lever & takedown latch on camera-facing outer side (+Z)
  const slideStop = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.009, 0.007), mats.metallicBuckle);
  slideStop.position.set(0.028, 0.014, 0.020);
  g.add(slideStop);

  const takedownLatch = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.011, 0.008),
    mats.metallicBuckle
  );
  takedownLatch.position.set(0.082, 0.006, 0.020);
  g.add(takedownLatch);

  // Machined matte gunmetal M9-S slide + top crown bevel + ejection port + skeletonized hammer
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.236, 0.044, 0.038), mats.gunmetal);
  slide.position.set(0.088, 0.036, 0);
  slide.castShadow = true;
  g.add(slide);

  const slideCrown = new THREE.Mesh(new THREE.BoxGeometry(0.228, 0.010, 0.030), mats.gunmetal);
  slideCrown.position.set(0.088, 0.060, 0);
  g.add(slideCrown);

  const ejectionPort = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.016, 0.034), mats.gunmetalDark);
  ejectionPort.position.set(0.095, 0.056, 0.004);
  g.add(ejectionPort);

  // Rear & front slide cocking serrations
  for (let i = 0; i < 5; i++) {
    const serration = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.032, 0.0405),
      mats.gunmetalDark
    );
    serration.position.set(-0.014 + i * 0.011, 0.036, 0);
    g.add(serration);
  }
  for (let i = 0; i < 3; i++) {
    const frontSerration = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.030, 0.0405),
      mats.gunmetalDark
    );
    frontSerration.position.set(0.162 + i * 0.011, 0.036, 0);
    g.add(frontSerration);
  }

  // Exposed rear hammer spur
  const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.014), mats.gunmetalDark);
  hammer.position.set(-0.034, 0.028, 0);
  hammer.rotation.z = -0.35;
  g.add(hammer);

  // 3-Dot Tactical Iron Sights (rear notch + front blade + tritium front dot)
  const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.032), mats.gunmetalDark);
  rearSight.position.set(-0.016, 0.070, 0);
  g.add(rearSight);

  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.010), mats.gunmetalDark);
  frontSight.position.set(0.194, 0.071, 0);
  g.add(frontSight);

  const tritiumDot = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 8), mats.nvgLed);
  tritiumDot.position.set(0.194, 0.074, 0.005);
  g.add(tritiumDot);

  // Extended threaded tactical barrel + knurled thread protector collar
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0115, 0.0115, 0.052, 12),
    mats.gunmetalDark
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0.226, 0.036, 0);
  barrel.castShadow = true;
  g.add(barrel);

  const threadCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0138, 0.0138, 0.018, 12),
    mats.metallicBuckle
  );
  threadCap.rotation.z = Math.PI / 2;
  threadCap.position.set(0.242, 0.036, 0);
  g.add(threadCap);

  const muzzleBore = new THREE.Mesh(new THREE.CircleGeometry(0.0085, 10), mats.polymer);
  muzzleBore.rotation.y = Math.PI / 2;
  muzzleBore.position.set(0.253, 0.036, 0);
  g.add(muzzleBore);

  // Underbarrel micro Picatinny rail + compact SureFire-style tactical weapon light & laser diode
  const underRail = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.011, 0.026), mats.gunmetalDark);
  underRail.position.set(0.146, -0.014, 0);
  g.add(underRail);

  const tacLightBody = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.032, 0.034), mats.polymer);
  tacLightBody.position.set(0.158, -0.034, 0);
  tacLightBody.castShadow = true;
  g.add(tacLightBody);

  const lightBezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.015, 0.024, 12),
    mats.gunmetal
  );
  lightBezel.rotation.z = Math.PI / 2;
  lightBezel.position.set(0.206, -0.034, 0);
  g.add(lightBezel);

  const lightLens = new THREE.Mesh(new THREE.CircleGeometry(0.013, 12), mats.opticGlass);
  lightLens.rotation.y = Math.PI / 2;
  lightLens.position.set(0.219, -0.034, 0);
  g.add(lightLens);

  const microLaser = new THREE.Mesh(new THREE.CircleGeometry(0.0038, 8), mats.redGlint);
  microLaser.rotation.y = Math.PI / 2;
  microLaser.position.set(0.200, -0.048, 0);
  g.add(microLaser);

  const beamGeo = new THREE.CylinderGeometry(0.0009, 0.0032, 0.24, 8, 1, true);
  beamGeo.rotateZ(-Math.PI / 2);
  const laserBeam = new THREE.Mesh(beamGeo, mats.laserBeamMat);
  laserBeam.position.set(0.322, -0.048, 0);
  g.add(laserBeam);

  return g;
}

function buildWeaponRifle(mats: {
  gunmetal: THREE.MeshStandardMaterial;
  gunmetalDark: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  olivePolymer: THREE.MeshStandardMaterial;
  redGlint: THREE.MeshStandardMaterial;
  opticGlass: THREE.MeshStandardMaterial;
  laserBeamMat: THREE.MeshBasicMaterial;
}): THREE.Group {
  const g = new THREE.Group();

  // Upper & Lower receiver (M41-V Carbine)
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.052, 0.044), mats.gunmetal);
  upper.position.set(0.0, 0.014, 0);
  upper.castShadow = true;
  g.add(upper);

  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.042, 0.04), mats.gunmetalDark);
  lower.position.set(-0.025, -0.024, 0);
  lower.castShadow = true;
  g.add(lower);

  // Brass deflector & forward assist detail
  const deflector = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.014), mats.gunmetalDark);
  deflector.position.set(-0.04, 0.012, 0.024);
  g.add(deflector);

  // Full-length top Picatinny rail + teeth
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 0.028), mats.gunmetalDark);
  topRail.position.set(0.095, 0.044, 0);
  g.add(topRail);

  for (let i = 0; i < 14; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.007, 0.03), mats.gunmetal);
    tooth.position.set(-0.11 + i * 0.031, 0.052, 0);
    g.add(tooth);
  }

  // Adjustable SOPMOD stock
  const bufferTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.16, 10),
    mats.gunmetalDark
  );
  bufferTube.rotation.z = Math.PI / 2;
  bufferTube.position.set(-0.185, 0.018, 0);
  g.add(bufferTube);

  const stockBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.088, 0.046), mats.polymer);
  stockBody.position.set(-0.225, -0.004, 0);
  stockBody.castShadow = true;
  g.add(stockBody);

  const buttpad = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.105, 0.048), mats.gunmetalDark);
  buttpad.position.set(-0.296, -0.008, 0);
  g.add(buttpad);

  // Pistol grip & trigger guard
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.098, 0.032), mats.polymer);
  grip.position.set(-0.098, -0.075, 0);
  grip.rotation.z = -0.32;
  grip.castShadow = true;
  g.add(grip);

  const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.008, 0.018), mats.gunmetalDark);
  triggerGuard.position.set(-0.055, -0.055, 0);
  g.add(triggerGuard);

  // Curved 30-round polymer PMAG
  const magUpper = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.092, 0.028), mats.polymer);
  magUpper.position.set(0.025, -0.085, 0);
  magUpper.rotation.z = 0.08;
  magUpper.castShadow = true;
  g.add(magUpper);

  const magLower = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.085, 0.027), mats.polymer);
  magLower.position.set(0.042, -0.155, 0);
  magLower.rotation.z = 0.24;
  magLower.castShadow = true;
  g.add(magLower);

  // M-LOK vented handguard
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.052, 0.048), mats.gunmetal);
  handguard.position.set(0.225, 0.014, 0);
  handguard.castShadow = true;
  g.add(handguard);

  // Handguard vent cuts
  for (let i = 0; i < 4; i++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.051), mats.gunmetalDark);
    slot.position.set(0.145 + i * 0.052, 0.014, 0);
    g.add(slot);
  }

  // Angled Foregrip (gripped by left hand)
  const afgBase = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.022, 0.034), mats.polymer);
  afgBase.position.set(0.195, -0.022, 0);
  g.add(afgBase);

  const afgSlope = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.036, 0.032), mats.polymer);
  afgSlope.position.set(0.215, -0.036, 0);
  afgSlope.rotation.z = 0.42;
  g.add(afgSlope);

  // Holographic Optic (EOTech hood + recessed glass + faint red lens glint)
  const opticMount = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.018, 0.036), mats.gunmetalDark);
  opticMount.position.set(0.01, 0.058, 0);
  g.add(opticMount);

  const opticHoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.009, 0.044), mats.polymer);
  opticHoodTop.position.set(0.015, 0.104, 0);
  g.add(opticHoodTop);

  for (const side of [-1, 1]) {
    const hoodWall = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.044, 0.007), mats.polymer);
    hoodWall.position.set(0.015, 0.082, side * 0.019);
    g.add(hoodWall);
  }

  const opticLens = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.034, 0.03), mats.opticGlass);
  opticLens.position.set(0.044, 0.082, 0);
  g.add(opticLens);

  const redGlintFront = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.016), mats.redGlint);
  redGlintFront.rotation.y = Math.PI / 2;
  redGlintFront.position.set(0.049, 0.083, 0);
  g.add(redGlintFront);

  const redGlintRear = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.014), mats.redGlint);
  redGlintRear.rotation.y = -Math.PI / 2;
  redGlintRear.position.set(0.039, 0.083, 0);
  g.add(redGlintRear);

  // Subtle side-visible red reticle indicator dot inside optic hood
  const redGlintCore = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 8), mats.redGlint);
  redGlintCore.position.set(0.022, 0.083, 0);
  g.add(redGlintCore);

  // PEQ-15 Tactical Laser Box (top-front handguard with glowing red emitter)
  const peqBox = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.028, 0.046), mats.olivePolymer);
  peqBox.position.set(0.275, 0.056, 0.012);
  peqBox.castShadow = true;
  g.add(peqBox);

  const laserEmitter = new THREE.Mesh(new THREE.CircleGeometry(0.0055, 10), mats.redGlint);
  laserEmitter.rotation.y = Math.PI / 2;
  laserEmitter.position.set(0.317, 0.057, 0.022);
  g.add(laserEmitter);

  // Subtle short atmospheric laser beam shimmer
  const beamGeo = new THREE.CylinderGeometry(0.0012, 0.0045, 0.34, 8, 1, true);
  beamGeo.rotateZ(-Math.PI / 2);
  const laserBeam = new THREE.Mesh(beamGeo, mats.laserBeamMat);
  laserBeam.position.set(0.49, 0.057, 0.022);
  g.add(laserBeam);

  // Heavy fluted barrel & tactical suppressor
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.012, 0.14, 12),
    mats.gunmetalDark
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0.365, 0.015, 0);
  g.add(barrel);

  const suppressor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.165, 16),
    mats.gunmetalDark
  );
  suppressor.rotation.z = Math.PI / 2;
  suppressor.position.set(0.475, 0.015, 0);
  suppressor.castShadow = true;
  g.add(suppressor);

  // Suppressor locking collar & endcap
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0245, 0.0245, 0.022, 16),
    mats.gunmetal
  );
  collar.rotation.z = Math.PI / 2;
  collar.position.set(0.402, 0.015, 0);
  g.add(collar);

  return g;
}

function buildWeaponShotgun(mats: {
  gunmetal: THREE.MeshStandardMaterial;
  gunmetalDark: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  redGlint: THREE.MeshStandardMaterial;
  opticGlass: THREE.MeshStandardMaterial;
  shellRed: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
}): THREE.Group {
  const g = new THREE.Group();

  // Heavy M890 Breacher receiver
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.048), mats.gunmetal);
  receiver.position.set(0.0, 0.008, 0);
  receiver.castShadow = true;
  g.add(receiver);

  // Side-saddle 4-shell carrier on outer receiver face (+Z toward camera)
  const saddlePlate = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.042, 0.008), mats.polymer);
  saddlePlate.position.set(0.01, 0.006, 0.026);
  g.add(saddlePlate);

  for (let i = 0; i < 4; i++) {
    const sx = -0.036 + i * 0.028;
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.048, 10),
      mats.shellRed
    );
    shell.position.set(sx, 0.012, 0.033);
    g.add(shell);

    const brassCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0095, 0.0095, 0.014, 10),
      mats.brass
    );
    brassCap.position.set(sx, -0.012, 0.033);
    g.add(brassCap);
  }

  // Reinforced tactical stock & pistol grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.1, 0.034), mats.polymer);
  grip.position.set(-0.105, -0.068, 0);
  grip.rotation.z = -0.34;
  grip.castShadow = true;
  g.add(grip);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.082, 0.044), mats.polymer);
  stock.position.set(-0.215, -0.012, 0);
  stock.rotation.z = 0.08;
  stock.castShadow = true;
  g.add(stock);

  const stockPad = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.108, 0.048), mats.gunmetalDark);
  stockPad.position.set(-0.308, -0.018, 0);
  g.add(stockPad);

  // Top rail + compact reflex optic
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.028), mats.gunmetalDark);
  rail.position.set(0.015, 0.046, 0);
  g.add(rail);

  const microOptic = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.056, 12),
    mats.gunmetalDark
  );
  microOptic.rotation.z = Math.PI / 2;
  microOptic.position.set(0.025, 0.068, 0);
  g.add(microOptic);

  const opticGlass = new THREE.Mesh(new THREE.CircleGeometry(0.014, 12), mats.opticGlass);
  opticGlass.rotation.y = Math.PI / 2;
  opticGlass.position.set(0.054, 0.068, 0);
  g.add(opticGlass);

  const redDot = new THREE.Mesh(new THREE.CircleGeometry(0.0045, 10), mats.redGlint);
  redDot.rotation.y = Math.PI / 2;
  redDot.position.set(0.055, 0.068, 0);
  g.add(redDot);

  // Thick heavy barrel
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.018, 0.42, 14),
    mats.gunmetalDark
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0.32, 0.024, 0);
  barrel.castShadow = true;
  g.add(barrel);

  // Perforated tactical heatshield over top barrel (+Y)
  const heatshieldGeo = new THREE.CylinderGeometry(
    0.0225,
    0.0225,
    0.3,
    14,
    1,
    true,
    -Math.PI * 0.6,
    Math.PI * 1.2
  );
  heatshieldGeo.rotateY(-Math.PI / 2);
  heatshieldGeo.rotateZ(-Math.PI / 2);
  const heatshield = new THREE.Mesh(heatshieldGeo, mats.gunmetal);
  heatshield.position.set(0.28, 0.026, 0);
  g.add(heatshield);

  // Heatshield cooling ribs / perforations wrapping over top (+Y) of barrel
  const ribGeo = new THREE.TorusGeometry(0.0228, 0.0028, 6, 14, Math.PI * 1.15);
  ribGeo.rotateZ(-Math.PI * 0.075);
  ribGeo.rotateY(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(ribGeo, mats.gunmetalDark);
    ring.position.set(0.165 + i * 0.044, 0.026, 0);
    g.add(ring);
  }

  // Spiked breacher muzzle choke
  const choke = new THREE.Mesh(
    new THREE.CylinderGeometry(0.023, 0.020, 0.048, 12),
    mats.gunmetal
  );
  choke.rotation.z = Math.PI / 2;
  choke.position.set(0.535, 0.024, 0);
  g.add(choke);

  // Underbarrel tubular magazine
  const magTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.38, 12),
    mats.gunmetal
  );
  magTube.rotation.z = Math.PI / 2;
  magTube.position.set(0.30, -0.012, 0);
  magTube.castShadow = true;
  g.add(magTube);

  // Ribbed pump forend (gripped by left hand)
  const forend = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.16, 12),
    mats.polymer
  );
  forend.rotation.z = Math.PI / 2;
  forend.position.set(0.21, -0.014, 0);
  forend.castShadow = true;
  g.add(forend);

  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0275, 0.0275, 0.009, 12),
      mats.gunmetalDark
    );
    rib.rotation.z = Math.PI / 2;
    rib.position.set(0.15 + i * 0.024, -0.014, 0);
    g.add(rib);
  }

  // Barrel clamp joining barrel & tube
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.068, 0.034), mats.gunmetalDark);
  clamp.position.set(0.455, 0.006, 0);
  g.add(clamp);

  return g;
}

function buildWeaponRailgun(mats: {
  gunmetal: THREE.MeshStandardMaterial;
  gunmetalDark: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  opticGlass: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  capacitorGlow: THREE.MeshStandardMaterial;
}): { group: THREE.Group; glowMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();

  // Heavy XM-7 Kinetic Railgun central chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.088, 0.058), mats.gunmetal);
  chassis.position.set(-0.01, 0.012, 0);
  chassis.castShadow = true;
  g.add(chassis);

  // Upper cowling armor
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.026, 0.062), mats.gunmetalDark);
  cowl.position.set(0.03, 0.056, 0);
  g.add(cowl);

  // Reinforced skeletonized recoil stock
  const stockTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.028, 0.044), mats.polymer);
  stockTop.position.set(-0.22, 0.032, 0);
  g.add(stockTop);

  const stockBot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.024, 0.038), mats.gunmetalDark);
  stockBot.position.set(-0.21, -0.034, 0);
  stockBot.rotation.z = -0.15;
  g.add(stockBot);

  const stockPad = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.118, 0.05), mats.polymer);
  stockPad.position.set(-0.305, -0.006, 0);
  g.add(stockPad);

  // Ergonomic pistol grip + power cell mag block
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.098, 0.036), mats.polymer);
  grip.position.set(-0.098, -0.074, 0);
  grip.rotation.z = -0.28;
  g.add(grip);

  const cellMag = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.11, 0.042), mats.gunmetalDark);
  cellMag.position.set(0.025, -0.078, 0);
  cellMag.castShadow = true;
  g.add(cellMag);

  // Twin parallel gunmetal kinetic accelerator rails (upper & lower with open bore gap!)
  const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.026, 0.042), mats.gunmetal);
  upperRail.position.set(0.32, 0.036, 0);
  upperRail.castShadow = true;
  g.add(upperRail);

  const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.026, 0.042), mats.gunmetal);
  lowerRail.position.set(0.32, -0.008, 0);
  lowerRail.castShadow = true;
  g.add(lowerRail);

  // Front muzzle stabilizer collar
  const muzzleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.074, 0.052), mats.gunmetalDark);
  muzzleFrame.position.set(0.515, 0.014, 0);
  g.add(muzzleFrame);

  // Copper induction coils + glowing amber-lime capacitor vents between the twin rails!
  for (let i = 0; i < 5; i++) {
    const rx = 0.165 + i * 0.068;
    const coil = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.03), mats.copper);
    coil.position.set(rx, 0.014, 0);
    g.add(coil);

    const glowVent = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.011, 0.046),
      mats.capacitorGlow
    );
    glowVent.position.set(rx + 0.024, 0.014, 0);
    g.add(glowVent);
  }

  // Side capacitor louver strip on main receiver
  for (let i = 0; i < 3; i++) {
    const sideVent = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.009, 0.061),
      mats.capacitorGlow
    );
    sideVent.position.set(-0.02 + i * 0.042, 0.022, 0);
    g.add(sideVent);
  }

  // Forward tactical support grip (left hand anchor)
  const foreGrip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.034, 0.04), mats.polymer);
  foreGrip.position.set(0.20, -0.032, 0);
  g.add(foreGrip);

  // Heavy hooded long-range smart optic
  const scopeBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.046, 0.044), mats.gunmetalDark);
  scopeBody.position.set(0.035, 0.095, 0);
  scopeBody.castShadow = true;
  g.add(scopeBody);

  const scopeLens = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.032, 0.034), mats.opticGlass);
  scopeLens.position.set(0.106, 0.095, 0);
  g.add(scopeLens);

  const scopeGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.012), mats.capacitorGlow);
  scopeGlow.rotation.y = Math.PI / 2;
  scopeGlow.position.set(0.112, 0.095, 0);
  g.add(scopeGlow);

  return { group: g, glowMat: mats.capacitorGlow };
}

function buildReconDrone(mats: {
  gunmetal: THREE.MeshStandardMaterial;
  gunmetalDark: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  opticGlass: THREE.MeshStandardMaterial;
  greenLed: THREE.MeshStandardMaterial;
  redLed: THREE.MeshStandardMaterial;
  rotorBlur: THREE.MeshBasicMaterial;
}): {
  group: THREE.Group;
  rotors: THREE.Object3D[];
  navLedMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const rotors: THREE.Object3D[] = [];

  // Central stealth-chamfered drone chassis
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.048, 0.17), mats.gunmetal);
  core.castShadow = true;
  group.add(core);

  const topShell = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.13), mats.gunmetalDark);
  topShell.position.set(0, 0.03, -0.005);
  group.add(topShell);

  // Under-slung optical sensor gimbal pod
  const gimbalMount = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.024, 0.054), mats.polymer);
  gimbalMount.position.set(0, -0.032, 0.04);
  group.add(gimbalMount);

  const cameraBall = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 12), mats.gunmetalDark);
  cameraBall.position.set(0, -0.046, 0.052);
  group.add(cameraBall);

  const cameraLens = new THREE.Mesh(new THREE.CircleGeometry(0.014, 12), mats.opticGlass);
  cameraLens.position.set(0, -0.046, 0.079);
  group.add(cameraLens);

  // Front green tactical nav LED & rear red tail LED
  const greenLed = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 10, 10), mats.greenLed);
  greenLed.position.set(0, 0.012, 0.088);
  group.add(greenLed);

  const redLed = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), mats.redLed);
  redLed.position.set(0, 0.012, -0.088);
  group.add(redLed);

  // 4 Angled quad-rotor arms + protective shrouds + spinning blades
  const armAngles = [
    Math.PI * 0.25,
    Math.PI * 0.75,
    -Math.PI * 0.25,
    -Math.PI * 0.75,
  ];
  const armReach = 0.175;

  for (const angle of armAngles) {
    const endX = Math.cos(angle) * armReach;
    const endZ = Math.sin(angle) * armReach;

    const arm = createLimbMesh(
      new THREE.Vector3(Math.cos(angle) * 0.045, 0.008, Math.sin(angle) * 0.045),
      new THREE.Vector3(endX, 0.022, endZ),
      0.011,
      0.009,
      mats.polymer,
      8
    );
    group.add(arm);

    // Motor housing
    const motor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.016, 0.028, 12),
      mats.gunmetalDark
    );
    motor.position.set(endX, 0.026, endZ);
    group.add(motor);

    // Protective ducted shroud ring
    const shroud = new THREE.Mesh(
      new THREE.TorusGeometry(0.072, 0.0055, 8, 20),
      mats.gunmetalDark
    );
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(endX, 0.036, endZ);
    group.add(shroud);

    // Spinning blade assembly
    const rotorHub = new THREE.Group();
    rotorHub.position.set(endX, 0.044, endZ);

    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.003, 0.012), mats.polymer);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.003, 0.128), mats.polymer);
    rotorHub.add(blade1, blade2);

    const blurDisc = new THREE.Mesh(new THREE.CircleGeometry(0.064, 18), mats.rotorBlur);
    blurDisc.rotation.x = -Math.PI / 2;
    blurDisc.position.y = 0.001;
    rotorHub.add(blurDisc);

    group.add(rotorHub);
    rotors.push(rotorHub);
  }

  return { group, rotors, navLedMat: mats.greenLed };
}

export const LobbyBackdrop3D: React.FC<LobbyBackdrop3DProps> = ({
  weaponKind = 'rifle',
  hasDrone = false,
  mode = 'lobby',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const dynamicRef = useRef<DynamicSceneRefs>({
    weaponKind,
    hasDrone,
    mode,
    weaponSwapImpulse: 0,
  });

  useEffect(() => {
    if (dynamicRef.current.weaponKind !== weaponKind) {
      dynamicRef.current.weaponKind = weaponKind;
      dynamicRef.current.weaponSwapImpulse = 1;
    }
    dynamicRef.current.hasDrone = hasDrone;
    dynamicRef.current.mode = mode;
  }, [weaponKind, hasDrone, mode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let rafId = 0;
    let resizeObserver: ResizeObserver | null = null;
    let disposed = false;

    const trackedTextures: THREE.Texture[] = [];

    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerTarget.x = Math.max(-1, Math.min(1, nx));
      pointerTarget.y = Math.max(-1, Math.min(1, ny));
    };

    const handlePointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };

    try {
      const initialW = Math.max(1, container.clientWidth);
      const initialH = Math.max(1, container.clientHeight);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(initialW, initialH, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const canvas = renderer.domElement;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      container.innerHTML = '';
      container.appendChild(canvas);

      const handleContextLost = (event: Event) => {
        event.preventDefault();
        if (!disposed) {
          setWebglFailed(true);
        }
      };
      canvas.addEventListener('webglcontextlost', handleContextLost, false);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0c0f0e);
      const fog = new THREE.FogExp2(0x121614, dynamicRef.current.mode === 'auth' ? 0.105 : 0.085);
      scene.fog = fog;

      envRT = createOutpostEnvMap(renderer);
      scene.environment = envRT.texture;

      const camera = new THREE.PerspectiveCamera(36, initialW / initialH, 0.1, 45);
      camera.position.set(-0.22, 1.34, 2.25);

      // -----------------------------------------------------------------------
      // PROCEDURAL TEXTURES
      // -----------------------------------------------------------------------
      const groundTex = createGroundTextures();
      groundTex.map.repeat.set(6, 6);
      groundTex.bumpMap.repeat.set(6, 6);
      groundTex.roughnessMap.repeat.set(6, 6);

      const concreteTex = createConcreteTextures();
      const sandbagTex = createSandbagTextures();
      const softParticleTex = createSoftParticleTexture();
      const fabricBumpTex = createFabricBumpTexture();
      const groinStencilTex = createGroinStencilTexture();

      trackedTextures.push(
        groundTex.map,
        groundTex.bumpMap,
        groundTex.roughnessMap,
        concreteTex.map,
        concreteTex.bumpMap,
        sandbagTex.map,
        sandbagTex.bumpMap,
        softParticleTex,
        fabricBumpTex,
        groinStencilTex
      );

      // -----------------------------------------------------------------------
      // DRAMATIC CINEMATIC 3-POINT TACTICAL LIGHTING
      // -----------------------------------------------------------------------
      const hemiLight = new THREE.HemisphereLight(0x6e8086, 0x181c17, 0.58);
      scene.add(hemiLight);

      // 1. Cool overcast key light from upper-right-front casting crisp shadows
      const keyLight = new THREE.DirectionalLight(0xc4d4dc, 2.2);
      keyLight.position.set(2.35, 3.85, 3.15);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -2.4;
      keyLight.shadow.camera.right = 2.4;
      keyLight.shadow.camera.top = 2.8;
      keyLight.shadow.camera.bottom = -1.2;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      // 2. Signature Olive-Chartreuse Tactical Rim Light (COD MW olive glow!)
      const oliveRimSpot = new THREE.SpotLight(0xa8c840, 14, 14, Math.PI * 0.36, 0.65, 1.35);
      oliveRimSpot.position.set(2.15, 2.28, -1.35);
      oliveRimSpot.target.position.set(0.08, 1.4, 0.12);
      scene.add(oliveRimSpot);
      scene.add(oliveRimSpot.target);

      // Close olive edge accent for crisp silhouette separation on helmet & shoulder
      const oliveEdgeFill = new THREE.PointLight(0xa8c840, 2.4, 5.2, 1.9);
      oliveEdgeFill.position.set(1.25, 1.72, -0.78);
      scene.add(oliveEdgeFill);

      // 3. Warm-amber low back-rim bounce separating operator from foggy urban ruin
      const amberBackRim = new THREE.PointLight(0xd9a042, 6, 9.5, 1.55);
      amberBackRim.position.set(-1.75, 1.02, -1.45);
      scene.add(amberBackRim);

      // Subtle cool glint kicker to catch glossy goggles & weapon optic
      const goggleKicker = new THREE.PointLight(0x9fb8c2, 0.55, 3.8, 2.0);
      goggleKicker.position.set(-0.65, 1.78, 1.65);
      scene.add(goggleKicker);

      // -----------------------------------------------------------------------
      // WAR-TORN RUINED URBAN / MILITARY CONCRETE ENVIRONMENT
      // -----------------------------------------------------------------------
      const envGroup = new THREE.Group();
      scene.add(envGroup);

      // Grounded concrete street floor
      const groundMat = new THREE.MeshStandardMaterial({
        map: groundTex.map,
        bumpMap: groundTex.bumpMap,
        bumpScale: 0.045,
        roughnessMap: groundTex.roughnessMap,
        roughness: 0.92,
        metalness: 0.08,
        color: 0x626761,
      });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      envGroup.add(ground);

      // Subtle dark wet concrete sheen patch in mid-background reflecting beacon & rim light
      const puddleMat = new THREE.MeshStandardMaterial({
        color: 0x161b18,
        roughness: 0.14,
        metalness: 0.35,
        transparent: true,
        opacity: 0.45,
      });
      const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.45, 24), puddleMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.scale.set(1.5, 0.85, 1);
      puddle.position.set(-1.35, 0.004, -3.2);
      puddle.receiveShadow = true;
      envGroup.add(puddle);

      const barrierConcreteMat = new THREE.MeshStandardMaterial({
        map: concreteTex.map,
        bumpMap: concreteTex.bumpMap,
        bumpScale: 0.04,
        roughness: 0.9,
        metalness: 0.05,
        color: 0x52554f,
      });

      const ruinConcreteMat = new THREE.MeshStandardMaterial({
        map: concreteTex.map,
        bumpMap: concreteTex.bumpMap,
        bumpScale: 0.05,
        roughness: 0.94,
        metalness: 0.04,
        color: 0x353936,
      });

      const rustedSteelMat = new THREE.MeshStandardMaterial({
        color: 0x262826,
        roughness: 0.72,
        metalness: 0.65,
      });

      const sandbagMat = new THREE.MeshStandardMaterial({
        map: sandbagTex.map,
        bumpMap: sandbagTex.bumpMap,
        bumpScale: 0.035,
        roughness: 0.96,
        metalness: 0.02,
        color: 0x595443,
      });

      // Mid-ground Jersey barriers flanking the street
      const addJerseyBarrier = (x: number, z: number, rotY: number) => {
        const bGroup = new THREE.Group();
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.28, 0.56), barrierConcreteMat);
        base.position.y = 0.14;
        base.receiveShadow = true;
        const mid = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 0.3), barrierConcreteMat);
        mid.position.y = 0.52;
        mid.receiveShadow = true;
        bGroup.add(base, mid);
        bGroup.position.set(x, 0, z);
        bGroup.rotation.y = rotY;
        envGroup.add(bGroup);
      };
      addJerseyBarrier(-2.15, -3.4, 0.24);
      addJerseyBarrier(2.45, -3.9, -0.32);

      // Sandbag emplacement silhouette on left flank
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3 - row * 0.5; col++) {
          const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 6, 10), sandbagMat);
          bag.rotation.z = Math.PI / 2;
          bag.rotation.y = 0.28 + (col % 2) * 0.08;
          bag.scale.set(1.0, 1.0, 0.65);
          bag.position.set(-1.7 + col * 0.34 + row * 0.08, 0.1 + row * 0.16, -2.55 - col * 0.08);
          envGroup.add(bag);
        }
      }

      // Scattered concrete rubble & debris blocks on the street
      const rubbleSpecs: Array<[number, number, number, number, number, number]> = [
        [-1.1, -1.65, 0.24, 0.12, 0.18, 0.4],
        [-0.78, -1.9, 0.15, 0.09, 0.14, 1.1],
        [1.15, -1.45, 0.28, 0.14, 0.22, -0.5],
        [1.48, -1.85, 0.16, 0.08, 0.15, 0.9],
        [-1.85, -1.1, 0.32, 0.16, 0.26, 0.2],
        [0.45, -2.6, 0.36, 0.18, 0.24, -0.8],
        [-0.35, -3.4, 0.42, 0.2, 0.32, 0.35],
        [2.05, -2.4, 0.3, 0.15, 0.25, 0.65],
      ];
      for (const [rx, rz, w, h, d, ry] of rubbleSpecs) {
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), ruinConcreteMat);
        chunk.scale.set(w, h, d);
        chunk.position.set(rx, h * 0.38, rz);
        chunk.rotation.set(ry * 0.5, ry, ry * 0.3);
        chunk.receiveShadow = true;
        envGroup.add(chunk);
      }

      // Distant ruined concrete brutalist pillars, broken overpass archways & rebar fading into fog
      const addRuinedPillar = (
        x: number,
        z: number,
        w: number,
        h: number,
        d: number,
        rotY = 0,
        hasRebar = true
      ) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ruinConcreteMat);
        pillar.position.set(x, h / 2, z);
        pillar.rotation.y = rotY;
        envGroup.add(pillar);

        // Jagged broken concrete cap
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.42, d * 0.8), ruinConcreteMat);
        cap.position.set(x - w * 0.06, h + 0.1, z);
        cap.rotation.set(0.18, rotY, -0.22);
        envGroup.add(cap);

        if (hasRebar) {
          for (let i = 0; i < 3; i++) {
            const rod = new THREE.Mesh(
              new THREE.CylinderGeometry(0.014, 0.014, 0.72, 6),
              rustedSteelMat
            );
            rod.position.set(x + (i - 1) * (w * 0.24), h + 0.35, z + (i % 2) * 0.08);
            rod.rotation.z = (i - 1) * 0.22;
            rod.rotation.x = 0.15;
            envGroup.add(rod);
          }
        }
      };

      addRuinedPillar(-3.1, -5.8, 0.95, 4.4, 0.95, 0.08);
      addRuinedPillar(3.2, -6.2, 1.05, 4.9, 1.0, -0.1);
      addRuinedPillar(-1.25, -8.4, 1.15, 5.6, 1.1, 0.05);
      addRuinedPillar(1.85, -9.1, 1.2, 5.2, 1.15, -0.06);
      addRuinedPillar(-5.4, -7.8, 1.6, 6.2, 1.8, 0.14, false);
      addRuinedPillar(5.2, -8.4, 1.7, 5.8, 1.6, -0.12, false);

      // Broken concrete overhead archway beam bridging distant pillars
      const archBeamLeft = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.62, 0.85), ruinConcreteMat);
      archBeamLeft.position.set(-1.35, 4.15, -6.0);
      archBeamLeft.rotation.z = -0.09;
      envGroup.add(archBeamLeft);

      const archBeamRight = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.58, 0.82), ruinConcreteMat);
      archBeamRight.position.set(2.25, 4.55, -6.2);
      archBeamRight.rotation.z = 0.12;
      envGroup.add(archBeamRight);

      // Distant olive-amber hazard beacon on steel tripod mast
      const beaconGroup = new THREE.Group();
      beaconGroup.position.set(-2.35, 0, -6.65);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 2.35, 8), rustedSteelMat);
      mast.position.y = 1.175;
      beaconGroup.add(mast);

      const beaconHousing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.085, 0.16, 10),
        rustedSteelMat
      );
      beaconHousing.position.y = 2.38;
      beaconGroup.add(beaconHousing);

      const beaconBulbMat = new THREE.MeshStandardMaterial({
        color: 0xdca438,
        emissive: 0xdca438,
        emissiveIntensity: 3.4,
        roughness: 0.25,
      });
      const beaconBulb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), beaconBulbMat);
      beaconBulb.position.y = 2.48;
      beaconGroup.add(beaconBulb);

      const beaconGlowMat = new THREE.SpriteMaterial({
        map: softParticleTex,
        color: 0xc9a838,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const beaconGlow = new THREE.Sprite(beaconGlowMat);
      beaconGlow.position.set(0, 2.48, 0);
      beaconGlow.scale.set(1.65, 1.65, 1);
      beaconGroup.add(beaconGlow);

      const beaconLight = new THREE.PointLight(0xcda135, 3.2, 8.5, 1.8);
      beaconLight.position.set(0, 2.48, 0.2);
      beaconGroup.add(beaconLight);

      envGroup.add(beaconGroup);

      // -----------------------------------------------------------------------
      // HERO-DETAIL PROCEDURAL 3D TACTICAL SPEC-OPS OPERATOR
      // -----------------------------------------------------------------------
      const operatorRoot = new THREE.Group();
      operatorRoot.rotation.y = 0.22; // Heroic 3/4 stance facing camera
      scene.add(operatorRoot);

      // Shared Tactical PBR Materials
      const fabricPantsMat = new THREE.MeshStandardMaterial({
        color: 0x242825,
        roughness: 0.9,
        metalness: 0.04,
        bumpMap: fabricBumpTex,
        bumpScale: 0.012,
      });

      const combatShirtMat = new THREE.MeshStandardMaterial({
        color: 0x202422,
        roughness: 0.88,
        metalness: 0.05,
        bumpMap: fabricBumpTex,
        bumpScale: 0.01,
      });

      const armorCharcoalMat = new THREE.MeshStandardMaterial({
        color: 0x1a1e1e,
        roughness: 0.68,
        metalness: 0.16,
        bumpMap: fabricBumpTex,
        bumpScale: 0.008,
      });

      const armorPlateMat = new THREE.MeshStandardMaterial({
        color: 0x1e2222,
        roughness: 0.56,
        metalness: 0.24,
      });

      const helmetShellMat = new THREE.MeshStandardMaterial({
        color: 0x232726,
        roughness: 0.6,
        metalness: 0.2,
        bumpMap: fabricBumpTex,
        bumpScale: 0.004,
      });

      const balaclavaMat = new THREE.MeshStandardMaterial({
        color: 0x161819,
        roughness: 0.94,
        metalness: 0.02,
        bumpMap: fabricBumpTex,
        bumpScale: 0.009,
      });

      const gogglesLensMat = new THREE.MeshStandardMaterial({
        color: 0x0b1214,
        roughness: 0.12,
        metalness: 0.55,
        envMapIntensity: 1.85,
      });

      const chartreuseStrapMat = new THREE.MeshStandardMaterial({
        color: 0xb8d438,
        emissive: 0x242f06,
        emissiveIntensity: 0.55,
        roughness: 0.58,
        metalness: 0.08,
      });

      const groinPatchMat = new THREE.MeshStandardMaterial({
        map: groinStencilTex,
        roughness: 0.66,
        metalness: 0.12,
      });

      const gunmetalMat = new THREE.MeshStandardMaterial({
        color: 0x2b3033,
        roughness: 0.36,
        metalness: 0.76,
      });

      const gunmetalDarkMat = new THREE.MeshStandardMaterial({
        color: 0x1b1e20,
        roughness: 0.42,
        metalness: 0.72,
      });

      const polymerMat = new THREE.MeshStandardMaterial({
        color: 0x181a1b,
        roughness: 0.72,
        metalness: 0.14,
      });

      const olivePolymerMat = new THREE.MeshStandardMaterial({
        color: 0x3b3f30,
        roughness: 0.64,
        metalness: 0.16,
      });

      const metallicBuckleMat = new THREE.MeshStandardMaterial({
        color: 0x626966,
        roughness: 0.34,
        metalness: 0.82,
      });

      const opticGlassMat = new THREE.MeshStandardMaterial({
        color: 0x112026,
        roughness: 0.08,
        metalness: 0.85,
        envMapIntensity: 2.0,
      });

      const redGlintMat = new THREE.MeshStandardMaterial({
        color: 0xff3b30,
        emissive: 0xff2820,
        emissiveIntensity: 3.0,
        roughness: 0.2,
      });

      const nvgLedMat = new THREE.MeshStandardMaterial({
        color: 0x7ef238,
        emissive: 0x7ef238,
        emissiveIntensity: 2.8,
        roughness: 0.2,
      });

      const droneGreenLedMat = new THREE.MeshStandardMaterial({
        color: 0x74f53d,
        emissive: 0x74f53d,
        emissiveIntensity: 3.2,
        roughness: 0.2,
      });

      const droneRedLedMat = new THREE.MeshStandardMaterial({
        color: 0xff3a2e,
        emissive: 0xff3a2e,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      });

      const laserBeamMat = new THREE.MeshBasicMaterial({
        color: 0xff2d24,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const shellRedMat = new THREE.MeshStandardMaterial({
        color: 0x78231e,
        roughness: 0.45,
        metalness: 0.1,
      });

      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xb08d42,
        roughness: 0.3,
        metalness: 0.85,
      });

      const copperMat = new THREE.MeshStandardMaterial({
        color: 0x9c5e34,
        roughness: 0.35,
        metalness: 0.82,
      });

      const capacitorGlowMat = new THREE.MeshStandardMaterial({
        color: 0xcbe23c,
        emissive: 0xc8de38,
        emissiveIntensity: 2.2,
        roughness: 0.22,
      });

      const rotorBlurMat = new THREE.MeshBasicMaterial({
        color: 0x9aa6a2,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      // --- LEGS & PELVIS (grounded to y = 0, framed mid-thigh up in lobby, full silhouette in auth) ---
      const leftHip = new THREE.Vector3(0.115, 0.96, 0.02);
      const leftKnee = new THREE.Vector3(0.138, 0.51, 0.065);
      const leftAnkle = new THREE.Vector3(0.15, 0.09, 0.04);

      const rightHip = new THREE.Vector3(-0.115, 0.96, -0.02);
      const rightKnee = new THREE.Vector3(-0.142, 0.51, -0.02);
      const rightAnkle = new THREE.Vector3(-0.155, 0.09, -0.065);

      operatorRoot.add(
        createLimbMesh(leftHip, leftKnee, 0.098, 0.078, fabricPantsMat, 14),
        createLimbMesh(leftKnee, leftAnkle, 0.074, 0.058, fabricPantsMat, 12),
        createLimbMesh(rightHip, rightKnee, 0.098, 0.078, fabricPantsMat, 14),
        createLimbMesh(rightKnee, rightAnkle, 0.074, 0.058, fabricPantsMat, 12)
      );

      // Molded hard-shell knee pads
      const addKneePad = (pos: THREE.Vector3) => {
        const pad = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), armorPlateMat);
        pad.scale.set(0.95, 1.15, 0.58);
        pad.position.set(pos.x, pos.y, pos.z + 0.052);
        pad.castShadow = true;
        operatorRoot.add(pad);
      };
      addKneePad(leftKnee);
      addKneePad(rightKnee);

      // Tactical combat boots
      const addBoot = (ankle: THREE.Vector3, rotY: number) => {
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.25), polymerMat);
        boot.position.set(ankle.x, 0.055, ankle.z + 0.045);
        boot.rotation.y = rotY;
        boot.castShadow = true;
        boot.receiveShadow = true;
        operatorRoot.add(boot);
      };
      addBoot(leftAnkle, 0.14);
      addBoot(rightAnkle, -0.18);

      // Pelvis block & Tactical Duty Belt with Cobra Buckle
      const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.22), fabricPantsMat);
      pelvis.position.set(0, 0.98, 0);
      pelvis.castShadow = true;
      operatorRoot.add(pelvis);

      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.062, 0.245), armorCharcoalMat);
      belt.position.set(0, 1.03, 0.005);
      belt.castShadow = true;
      operatorRoot.add(belt);

      const cobraBuckle = new THREE.Mesh(
        new THREE.BoxGeometry(0.062, 0.05, 0.022),
        metallicBuckleMat
      );
      cobraBuckle.position.set(0, 1.03, 0.128);
      operatorRoot.add(cobraBuckle);

      // Drop-leg thigh holster (right thigh) & utility pouch (left thigh)
      const rightHolster = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.11), armorPlateMat);
      rightHolster.position.set(-0.215, 0.78, -0.01);
      rightHolster.castShadow = true;
      operatorRoot.add(rightHolster);

      for (const dy of [-0.045, 0.045]) {
        const strap = new THREE.Mesh(
          new THREE.TorusGeometry(0.092, 0.01, 6, 16),
          armorCharcoalMat
        );
        strap.rotation.x = Math.PI / 2;
        strap.position.set(-0.132, 0.78 + dy, -0.01);
        operatorRoot.add(strap);
      }

      const leftThighPouch = new THREE.Mesh(
        new THREE.BoxGeometry(0.056, 0.13, 0.11),
        armorCharcoalMat
      );
      leftThighPouch.position.set(0.215, 0.79, 0.03);
      leftThighPouch.castShadow = true;
      operatorRoot.add(leftThighPouch);

      // --- UPPER BODY / CHEST GROUP (animated with breathing heave!) ---
      const chestGroup = new THREE.Group();
      chestGroup.position.set(0, 1.04, 0);
      operatorRoot.add(chestGroup);

      // Combat shirt torso base
      const torsoCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.185, 0.155, 0.44, 16),
        combatShirtMat
      );
      torsoCore.scale.set(1.12, 1.0, 0.78);
      torsoCore.position.set(0, 0.23, 0);
      torsoCore.castShadow = true;
      torsoCore.receiveShadow = true;
      chestGroup.add(torsoCore);

      // Sculpted Heavy Ballistic Plate Carrier (front & rear beveled SAPI plates)
      const frontPlateGeo = createBeveledPlateGeometry(0.31, 0.35, 0.062, 0.74, 0.94, 0.014);
      const frontPlate = new THREE.Mesh(frontPlateGeo, armorCharcoalMat);
      frontPlate.position.set(0, 0.245, 0.115);
      frontPlate.castShadow = true;
      frontPlate.receiveShadow = true;
      chestGroup.add(frontPlate);

      const backPlateGeo = createBeveledPlateGeometry(0.31, 0.36, 0.068, 0.78, 0.94, 0.014);
      const backPlate = new THREE.Mesh(backPlateGeo, armorCharcoalMat);
      backPlate.position.set(0, 0.25, -0.11);
      backPlate.castShadow = true;
      chestGroup.add(backPlate);

      // Side padded cummerbund armor wings
      for (const side of [-1, 1]) {
        const cummerbund = new THREE.Mesh(
          new THREE.BoxGeometry(0.055, 0.2, 0.22),
          armorCharcoalMat
        );
        cummerbund.position.set(side * 0.18, 0.16, 0.0);
        cummerbund.castShadow = true;
        chestGroup.add(cummerbund);
      }

      // Upper chest sculpted chest-rig panel & MOLLE webbing straps
      const upperChestPanel = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.105, 0.026),
        armorPlateMat
      );
      upperChestPanel.position.set(0, 0.325, 0.152);
      upperChestPanel.castShadow = true;
      chestGroup.add(upperChestPanel);

      // MOLLE horizontal rows
      for (let r = 0; r < 3; r++) {
        const molleStrip = new THREE.Mesh(
          new THREE.BoxGeometry(0.255, 0.015, 0.012),
          polymerMat
        );
        molleStrip.position.set(0, 0.28 + r * 0.032, 0.164);
        chestGroup.add(molleStrip);
      }

      // 3 Front Rifle Magazine Pouches across lower chest + protruding mag tops
      for (let i = -1; i <= 1; i++) {
        const mx = i * 0.088;
        const pouch = new THREE.Mesh(
          new THREE.BoxGeometry(0.072, 0.125, 0.048),
          armorCharcoalMat
        );
        pouch.position.set(mx, 0.135, 0.165);
        pouch.castShadow = true;
        pouch.receiveShadow = true;
        chestGroup.add(pouch);

        // Protruding matte polymer PMAG top inside pouch
        const magTop = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.042, 0.028), polymerMat);
        magTop.position.set(mx, 0.205, 0.162);
        chestGroup.add(magTop);

        // Elastic bungee retention pull-tab (subtle chartreuse accent tip!)
        const pullTab = new THREE.Mesh(
          new THREE.BoxGeometry(0.016, 0.012, 0.036),
          i === 0 ? chartreuseStrapMat : polymerMat
        );
        pullTab.position.set(mx, 0.228, 0.164);
        chestGroup.add(pullTab);
      }

      // Groin Armor Flap with subtle yellow-lime stencil patch
      const groinFlap = new THREE.Mesh(
        new THREE.BoxGeometry(0.185, 0.155, 0.034),
        armorCharcoalMat
      );
      groinFlap.position.set(0, -0.025, 0.145);
      groinFlap.rotation.x = -0.06;
      groinFlap.castShadow = true;
      chestGroup.add(groinFlap);

      const groinStencilPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(0.145, 0.125),
        groinPatchMat
      );
      groinStencilPanel.position.set(0, -0.025, 0.164);
      groinStencilPanel.rotation.x = -0.06;
      chestGroup.add(groinStencilPanel);

      // Signature Hi-Vis Chartreuse-Lime (#b8d438) Tactical Shoulder & Chest Straps!
      for (const side of [-1, 1]) {
        // Heavy padded shoulder strap base
        const shoulderStrapBase = new THREE.Mesh(
          new THREE.BoxGeometry(0.074, 0.042, 0.22),
          armorCharcoalMat
        );
        shoulderStrapBase.position.set(side * 0.128, 0.448, 0.004);
        shoulderStrapBase.rotation.z = -side * 0.14;
        shoulderStrapBase.castShadow = true;
        chestGroup.add(shoulderStrapBase);

        // Chartreuse hi-vis tactical webbing ribbon running over shoulder & down upper chest
        const topAccent = new THREE.Mesh(
          new THREE.BoxGeometry(0.032, 0.014, 0.232),
          chartreuseStrapMat
        );
        topAccent.position.set(side * 0.128, 0.468, 0.004);
        topAccent.rotation.z = -side * 0.14;
        chestGroup.add(topAccent);

        const frontAccent = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, 0.155, 0.016),
          chartreuseStrapMat
        );
        frontAccent.position.set(side * 0.118, 0.378, 0.152);
        frontAccent.rotation.z = side * 0.06;
        chestGroup.add(frontAccent);

        // Quick-release metallic shoulder buckle
        const buckle = new THREE.Mesh(
          new THREE.BoxGeometry(0.044, 0.032, 0.024),
          metallicBuckleMat
        );
        buckle.position.set(side * 0.115, 0.32, 0.158);
        chestGroup.add(buckle);
      }

      // Tactical PRC-152 Radio Pouch on left rib + curved whip antenna + PTT switch
      const radioBody = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.14, 0.042), olivePolymerMat);
      radioBody.position.set(0.192, 0.255, 0.078);
      radioBody.castShadow = true;
      chestGroup.add(radioBody);

      const antenna = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0035, 0.0055, 0.34, 6),
        polymerMat
      );
      antenna.position.set(0.205, 0.465, 0.055);
      antenna.rotation.z = -0.14;
      antenna.rotation.x = -0.18;
      chestGroup.add(antenna);

      const pttSwitch = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.048, 0.022), polymerMat);
      pttSwitch.position.set(0.112, 0.355, 0.168);
      chestGroup.add(pttSwitch);

      // Sculpted Deltoid Shoulder Armor Pads (with subtle chartreuse trim tab!)
      for (const side of [-1, 1]) {
        const deltoid = new THREE.Mesh(
          new THREE.SphereGeometry(0.105, 14, 12),
          armorPlateMat
        );
        deltoid.scale.set(0.76, 1.15, 0.96);
        deltoid.position.set(side * 0.238, 0.375, 0.005);
        deltoid.rotation.z = -side * 0.18;
        deltoid.castShadow = true;
        deltoid.receiveShadow = true;
        chestGroup.add(deltoid);

        const padTab = new THREE.Mesh(
          new THREE.BoxGeometry(0.014, 0.028, 0.072),
          chartreuseStrapMat
        );
        padTab.position.set(side * 0.305, 0.375, 0.01);
        chestGroup.add(padTab);
      }

      // --- NECK & HEAD / FAST BALLISTIC HELMET ---
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.078, 0.11, 12),
        balaclavaMat
      );
      neck.position.set(0, 0.495, 0.008);
      neck.castShadow = true;
      chestGroup.add(neck);

      // Collar guard
      const collarGuard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.098, 0.115, 0.052, 14, 1, true),
        armorCharcoalMat
      );
      collarGuard.position.set(0, 0.462, 0.008);
      chestGroup.add(collarGuard);

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.54, 0.01);
      headGroup.rotation.y = -0.15; // Eyes focused intently toward camera
      chestGroup.add(headGroup);

      // Dark textured balaclava head silhouette
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 18), balaclavaMat);
      skull.scale.set(0.92, 1.08, 1.0);
      skull.position.set(0, 0.115, 0.0);
      skull.castShadow = true;
      skull.receiveShadow = true;
      headGroup.add(skull);

      // Sculpted lower jaw / breather mask guard
      const jawGuard = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.088, 0.095), balaclavaMat);
      jawGuard.position.set(0, 0.055, 0.048);
      jawGuard.rotation.x = 0.14;
      jawGuard.castShadow = true;
      headGroup.add(jawGuard);

      const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.044, 0.032), balaclavaMat);
      noseBridge.position.set(0, 0.105, 0.102);
      headGroup.add(noseBridge);

      // Matte Charcoal Ballistic FAST High-Cut Helmet Dome
      const helmetDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.128, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.59),
        helmetShellMat
      );
      helmetDome.scale.set(0.98, 1.02, 1.08);
      helmetDome.position.set(0, 0.132, -0.004);
      helmetDome.castShadow = true;
      helmetDome.receiveShadow = true;
      headGroup.add(helmetDome);

      // Helmet lower rear nape brim
      const helmetRearRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.124, 0.129, 0.056, 20, 1, false, Math.PI * 0.65, Math.PI * 0.7),
        helmetShellMat
      );
      helmetRearRim.position.set(0, 0.102, -0.012);
      helmetRearRim.castShadow = true;
      headGroup.add(helmetRearRim);

      // Front CNC Aluminum NVG Shroud Mount + Folded Low-Profile Dual-Tube Arm
      const nvgShroud = new THREE.Mesh(
        new THREE.BoxGeometry(0.058, 0.062, 0.026),
        gunmetalMat
      );
      nvgShroud.position.set(0, 0.195, 0.126);
      nvgShroud.rotation.x = -0.26;
      nvgShroud.castShadow = true;
      headGroup.add(nvgShroud);

      const nvgArm = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.058), gunmetalDarkMat);
      nvgArm.position.set(0, 0.214, 0.152);
      nvgArm.rotation.x = -0.32;
      headGroup.add(nvgArm);

      // Folded dual-tube micro PVS-31 housings tucked high on helmet brow (leaves goggles completely clear!)
      for (const side of [-1, 1]) {
        const tube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.019, 0.017, 0.072, 12),
          gunmetalDarkMat
        );
        tube.rotation.x = Math.PI / 2 - 0.36;
        tube.position.set(side * 0.038, 0.224, 0.148);
        tube.castShadow = true;
        headGroup.add(tube);

        const tubeLens = new THREE.Mesh(new THREE.CircleGeometry(0.014, 12), opticGlassMat);
        tubeLens.position.set(side * 0.038, 0.237, 0.182);
        tubeLens.rotation.x = -0.36;
        headGroup.add(tubeLens);
      }

      // ARC Side Accessory Rails (left & right)
      for (const side of [-1, 1]) {
        const sideRail = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.032, 0.135),
          polymerMat
        );
        sideRail.position.set(side * 0.124, 0.148, 0.005);
        sideRail.rotation.z = -side * 0.12;
        headGroup.add(sideRail);

        // Tactical Ear-Pro Comms Headset (Peltor ComTac style)
        const earCup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.044, 0.046, 0.038, 16),
          olivePolymerMat
        );
        earCup.rotation.z = Math.PI / 2;
        earCup.scale.set(1.12, 1.0, 0.88);
        earCup.position.set(side * 0.122, 0.092, -0.006);
        earCup.castShadow = true;
        headGroup.add(earCup);

        const earCushion = new THREE.Mesh(
          new THREE.TorusGeometry(0.038, 0.011, 8, 16),
          polymerMat
        );
        earCushion.rotation.y = Math.PI / 2;
        earCushion.position.set(side * 0.104, 0.092, -0.006);
        headGroup.add(earCushion);

        // Steel rail wire mount arm
        const wireArm = new THREE.Mesh(
          new THREE.CylinderGeometry(0.004, 0.004, 0.056, 6),
          metallicBuckleMat
        );
        wireArm.position.set(side * 0.134, 0.124, -0.004);
        wireArm.rotation.z = side * 0.16;
        headGroup.add(wireArm);
      }

      // Boom comms microphone curving from left ear-pro to mouth
      const micBoom = createLimbMesh(
        new THREE.Vector3(0.122, 0.072, 0.02),
        new THREE.Vector3(0.032, 0.052, 0.108),
        0.0045,
        0.004,
        polymerMat,
        6
      );
      headGroup.add(micBoom);

      const micFoam = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), polymerMat);
      micFoam.position.set(0.026, 0.05, 0.112);
      headGroup.add(micFoam);

      // Dark Glossy Tactical Goggles (curved visor lens + molded matte gasket frame)
      const goggleFrame = new THREE.Mesh(
        new THREE.CylinderGeometry(0.112, 0.112, 0.058, 22, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
        polymerMat
      );
      goggleFrame.position.set(0, 0.126, 0.016);
      headGroup.add(goggleFrame);

      const goggleRimGeo = new THREE.TorusGeometry(0.1135, 0.0085, 8, 24, Math.PI * 0.68);
      goggleRimGeo.rotateX(Math.PI / 2);
      goggleRimGeo.rotateY(-Math.PI * 0.16);

      const goggleTopRim = new THREE.Mesh(goggleRimGeo, polymerMat);
      goggleTopRim.position.set(0, 0.155, 0.016);
      headGroup.add(goggleTopRim);

      const goggleBotRim = new THREE.Mesh(goggleRimGeo, polymerMat);
      goggleBotRim.position.set(0, 0.097, 0.016);
      headGroup.add(goggleBotRim);

      // Glossy curved ballistic lens
      const goggleLens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1145, 0.1145, 0.048, 24, 1, true, -Math.PI * 0.31, Math.PI * 0.62),
        gogglesLensMat
      );
      goggleLens.position.set(0, 0.126, 0.017);
      headGroup.add(goggleLens);

      // Rear-left helmet NVG battery counterweight pack + subtle pulsing GREEN strobe LED
      const batteryPack = new THREE.Mesh(
        new THREE.BoxGeometry(0.072, 0.052, 0.036),
        polymerMat
      );
      batteryPack.position.set(0.055, 0.148, -0.124);
      batteryPack.rotation.y = 0.35;
      headGroup.add(batteryPack);

      const strobeHousing = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.022, 0.024),
        gunmetalDarkMat
      );
      strobeHousing.position.set(0.096, 0.195, -0.058);
      strobeHousing.rotation.z = -0.35;
      headGroup.add(strobeHousing);

      const nvgStrobeLed = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 10, 10), nvgLedMat);
      nvgStrobeLed.position.set(0.106, 0.205, -0.052);
      headGroup.add(nvgStrobeLed);

      // --- ARTICULATED ARMS + LOW-READY HERO WEAPON RIG ---
      const weaponAndArmsGroup = new THREE.Group();
      chestGroup.add(weaponAndArmsGroup);

      // 1) Two-handed long-gun low-ready stance (rifle / shotgun / railgun)
      const longGunArmsGroup = new THREE.Group();
      weaponAndArmsGroup.add(longGunArmsGroup);

      // Exact anatomical anchors in chestGroup space
      const rightShoulder = new THREE.Vector3(-0.228, 0.395, 0.005);
      const rightElbow = new THREE.Vector3(-0.268, 0.175, 0.068);
      const rightWrist = new THREE.Vector3(-0.132, 0.162, 0.228);

      const leftShoulder = new THREE.Vector3(0.228, 0.395, 0.008);
      const leftElbow = new THREE.Vector3(0.252, 0.145, 0.122);
      const leftWrist = new THREE.Vector3(0.148, 0.132, 0.285);

      // Right arm
      longGunArmsGroup.add(
        createLimbMesh(rightShoulder, rightElbow, 0.068, 0.056, combatShirtMat, 12),
        createLimbMesh(rightElbow, rightWrist, 0.054, 0.044, combatShirtMat, 12)
      );
      // Left arm
      longGunArmsGroup.add(
        createLimbMesh(leftShoulder, leftElbow, 0.068, 0.056, combatShirtMat, 12),
        createLimbMesh(leftElbow, leftWrist, 0.054, 0.044, combatShirtMat, 12)
      );

      // Tactical elbow pads & reinforced combat gloves gripping the weapon
      for (const elbow of [rightElbow, leftElbow]) {
        const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), armorPlateMat);
        elbowPad.scale.set(0.95, 1.0, 0.85);
        elbowPad.position.copy(elbow);
        elbowPad.castShadow = true;
        longGunArmsGroup.add(elbowPad);
      }

      const rightGlove = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.068, 0.068), polymerMat);
      rightGlove.position.copy(rightWrist).add(new THREE.Vector3(0.012, -0.005, 0.014));
      rightGlove.rotation.set(0.1, -0.25, -0.22);
      rightGlove.castShadow = true;
      longGunArmsGroup.add(rightGlove);

      const leftGlove = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.062, 0.068), polymerMat);
      leftGlove.position.copy(leftWrist).add(new THREE.Vector3(0.012, 0.008, 0.008));
      leftGlove.rotation.set(0.15, -0.2, -0.18);
      leftGlove.castShadow = true;
      longGunArmsGroup.add(leftGlove);

      // Tactical Wrist GPS / Forearm Watch on left wrist
      const wristGps = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.048), gunmetalDarkMat);
      wristGps.position.copy(leftWrist).add(new THREE.Vector3(0.025, 0.036, -0.026));
      wristGps.rotation.set(0.3, -0.4, -0.2);
      longGunArmsGroup.add(wristGps);

      // 2) Disciplined two-handed low-ready sidearm stance (M9-S Service Pistol across chest)
      const pistolArmsGroup = new THREE.Group();
      weaponAndArmsGroup.add(pistolArmsGroup);

      const pRightElbow = new THREE.Vector3(-0.242, 0.186, 0.112);
      const pRightWrist = new THREE.Vector3(-0.046, 0.182, 0.284);

      const pLeftElbow = new THREE.Vector3(0.232, 0.174, 0.128);
      const pLeftWrist = new THREE.Vector3(0.026, 0.176, 0.298);

      pistolArmsGroup.add(
        createLimbMesh(rightShoulder, pRightElbow, 0.068, 0.056, combatShirtMat, 12),
        createLimbMesh(pRightElbow, pRightWrist, 0.054, 0.044, combatShirtMat, 12),
        createLimbMesh(leftShoulder, pLeftElbow, 0.068, 0.056, combatShirtMat, 12),
        createLimbMesh(pLeftElbow, pLeftWrist, 0.054, 0.044, combatShirtMat, 12)
      );

      for (const elbow of [pRightElbow, pLeftElbow]) {
        const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), armorPlateMat);
        elbowPad.scale.set(0.95, 1.0, 0.85);
        elbowPad.position.copy(elbow);
        elbowPad.castShadow = true;
        pistolArmsGroup.add(elbowPad);
      }

      const pRightGlove = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.068, 0.068), polymerMat);
      pRightGlove.position.copy(pRightWrist).add(new THREE.Vector3(0.020, -0.004, 0.012));
      pRightGlove.rotation.set(0.08, -0.18, -0.18);
      pRightGlove.castShadow = true;
      pistolArmsGroup.add(pRightGlove);

      const pLeftGlove = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.064, 0.068), polymerMat);
      pLeftGlove.position.copy(pLeftWrist).add(new THREE.Vector3(-0.020, -0.004, 0.010));
      pLeftGlove.rotation.set(0.12, 0.18, -0.14);
      pLeftGlove.castShadow = true;
      pistolArmsGroup.add(pLeftGlove);

      const pWristGps = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.048), gunmetalDarkMat);
      pWristGps.position.copy(pLeftWrist).add(new THREE.Vector3(0.032, 0.034, -0.024));
      pWristGps.rotation.set(0.28, -0.35, -0.18);
      pistolArmsGroup.add(pWristGps);

      // Hero Weapon Mount (low-ready tactical carry across chest)
      const weaponMount = new THREE.Group();
      weaponMount.position.set(-0.02, 0.212, 0.252);
      weaponMount.rotation.set(0.06, -0.22, -0.24);
      weaponAndArmsGroup.add(weaponMount);

      const pistolModel = buildWeaponPistol({
        gunmetal: gunmetalMat,
        gunmetalDark: gunmetalDarkMat,
        polymer: polymerMat,
        metallicBuckle: metallicBuckleMat,
        redGlint: redGlintMat,
        nvgLed: nvgLedMat,
        opticGlass: opticGlassMat,
        laserBeamMat,
      });

      const rifleModel = buildWeaponRifle({
        gunmetal: gunmetalMat,
        gunmetalDark: gunmetalDarkMat,
        polymer: polymerMat,
        olivePolymer: olivePolymerMat,
        redGlint: redGlintMat,
        opticGlass: opticGlassMat,
        laserBeamMat,
      });

      const shotgunModel = buildWeaponShotgun({
        gunmetal: gunmetalMat,
        gunmetalDark: gunmetalDarkMat,
        polymer: polymerMat,
        redGlint: redGlintMat,
        opticGlass: opticGlassMat,
        shellRed: shellRedMat,
        brass: brassMat,
      });

      const railgunBuilt = buildWeaponRailgun({
        gunmetal: gunmetalMat,
        gunmetalDark: gunmetalDarkMat,
        polymer: polymerMat,
        opticGlass: opticGlassMat,
        copper: copperMat,
        capacitorGlow: capacitorGlowMat,
      });

      weaponMount.add(pistolModel, rifleModel, shotgunModel, railgunBuilt.group);

      // --- OPTIONAL HOVERING 3D RECON DRONE (behind operator's right shoulder) ---
      const droneBuilt = buildReconDrone({
        gunmetal: gunmetalMat,
        gunmetalDark: gunmetalDarkMat,
        polymer: polymerMat,
        opticGlass: opticGlassMat,
        greenLed: droneGreenLedMat,
        redLed: droneRedLedMat,
        rotorBlur: rotorBlurMat,
      });
      const droneAnchor = new THREE.Group();
      droneAnchor.position.set(-0.46, 1.72, -0.44);
      droneAnchor.rotation.set(0.08, 0.32, -0.06);
      droneAnchor.add(droneBuilt.group);
      droneAnchor.visible = dynamicRef.current.hasDrone;
      scene.add(droneAnchor);

      // -----------------------------------------------------------------------
      // DRIFTING ATMOSPHERIC SMOKE / MIST BILLBOARDS
      // -----------------------------------------------------------------------
      const smokePuffs: SmokePuff[] = [];
      const smokePalette = [0x262e2a, 0x2d3528, 0x222927, 0x332d24];

      // Layered background, midground & subtle foreground mist
      const smokeConfigs: Array<{
        x: number;
        y: number;
        z: number;
        scale: number;
        opacity: number;
        authBoost: number;
        speed: number;
        colorIdx: number;
      }> = [
        // Deep foggy backdrop clouds
        { x: -3.2, y: 1.5, z: -5.4, scale: 5.6, opacity: 0.24, authBoost: 0.08, speed: 0.14, colorIdx: 0 },
        { x: 0.4, y: 1.9, z: -5.8, scale: 6.2, opacity: 0.22, authBoost: 0.08, speed: 0.11, colorIdx: 1 },
        { x: 3.6, y: 1.6, z: -5.1, scale: 5.4, opacity: 0.24, authBoost: 0.07, speed: 0.15, colorIdx: 2 },
        { x: -1.6, y: 2.8, z: -6.5, scale: 6.8, opacity: 0.2, authBoost: 0.07, speed: 0.09, colorIdx: 3 },
        { x: 2.2, y: 2.9, z: -6.2, scale: 6.2, opacity: 0.18, authBoost: 0.08, speed: 0.12, colorIdx: 0 },
        // Mid-ground smoke weaving behind operator & ruins
        { x: -2.4, y: 0.9, z: -2.6, scale: 3.8, opacity: 0.22, authBoost: 0.08, speed: 0.2, colorIdx: 1 },
        { x: 0.1, y: 1.15, z: -2.3, scale: 3.6, opacity: 0.18, authBoost: 0.09, speed: 0.17, colorIdx: 0 },
        { x: 2.5, y: 1.0, z: -2.8, scale: 4.1, opacity: 0.21, authBoost: 0.08, speed: 0.19, colorIdx: 2 },
        { x: -0.9, y: 0.55, z: -1.4, scale: 2.9, opacity: 0.17, authBoost: 0.08, speed: 0.24, colorIdx: 1 },
        { x: 1.3, y: 0.65, z: -1.5, scale: 3.1, opacity: 0.16, authBoost: 0.08, speed: 0.22, colorIdx: 3 },
        { x: -1.8, y: 1.85, z: -3.2, scale: 4.3, opacity: 0.17, authBoost: 0.07, speed: 0.16, colorIdx: 0 },
        { x: 1.7, y: 1.95, z: -3.4, scale: 4.4, opacity: 0.16, authBoost: 0.07, speed: 0.14, colorIdx: 1 },
        // Close ground-hugging mist wisps around legs & foreground (stronger in auth mode)
        { x: -1.3, y: 0.45, z: 0.65, scale: 2.4, opacity: 0.07, authBoost: 0.1, speed: 0.26, colorIdx: 0 },
        { x: 0.7, y: 0.52, z: 0.75, scale: 2.5, opacity: 0.065, authBoost: 0.1, speed: 0.23, colorIdx: 1 },
        { x: -0.4, y: 1.35, z: 0.85, scale: 2.8, opacity: 0.035, authBoost: 0.085, speed: 0.21, colorIdx: 2 },
        { x: 1.5, y: 1.2, z: 0.6, scale: 2.6, opacity: 0.04, authBoost: 0.075, speed: 0.25, colorIdx: 0 },
      ];

      for (let i = 0; i < smokeConfigs.length; i++) {
        const cfg = smokeConfigs[i];
        const sMat = new THREE.SpriteMaterial({
          map: softParticleTex,
          color: smokePalette[cfg.colorIdx],
          transparent: true,
          opacity: cfg.opacity,
          depthWrite: false,
          fog: true,
        });
        sMat.rotation = (i * 1.17) % (Math.PI * 2);
        const sprite = new THREE.Sprite(sMat);
        sprite.position.set(cfg.x, cfg.y, cfg.z);
        sprite.scale.set(cfg.scale * 1.35, cfg.scale * 0.88, 1);
        scene.add(sprite);

        smokePuffs.push({
          sprite,
          baseY: cfg.y,
          baseOpacity: cfg.opacity,
          authOpacityBoost: cfg.authBoost,
          speedX: cfg.speed,
          bobAmp: 0.08 + (i % 3) * 0.04,
          bobFreq: 0.28 + (i % 4) * 0.07,
          phase: i * 0.9,
          rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.015 + (i % 3) * 0.008),
          minX: -4.8,
          maxX: 4.8,
        });
      }

      // -----------------------------------------------------------------------
      // FLOATING EMBERS & ATMOSPHERIC DUST MOTES
      // -----------------------------------------------------------------------
      const moteCount = 72;
      const motePositions = new Float32Array(moteCount * 3);
      const moteColors = new Float32Array(moteCount * 3);
      const moteSeeds = new Float32Array(moteCount * 3);

      const emberColor = new THREE.Color(0xe5a23e);
      const oliveSparkColor = new THREE.Color(0xb6cf4a);
      const dustColor = new THREE.Color(0x9ea8a4);

      for (let i = 0; i < moteCount; i++) {
        const rx = ((i * 73.13) % 100) / 100;
        const ry = ((i * 41.79) % 100) / 100;
        const rz = ((i * 29.53) % 100) / 100;

        motePositions[i * 3] = (rx - 0.5) * 5.6;
        motePositions[i * 3 + 1] = 0.25 + ry * 2.4;
        motePositions[i * 3 + 2] = -3.8 + rz * 5.1;

        moteSeeds[i * 3] = 0.14 + (i % 5) * 0.045; // horizontal drift
        moteSeeds[i * 3 + 1] = 0.05 + (i % 7) * 0.018; // upward float
        moteSeeds[i * 3 + 2] = i * 0.77; // phase

        const c = i % 5 === 0 ? emberColor : i % 7 === 0 ? oliveSparkColor : dustColor;
        moteColors[i * 3] = c.r;
        moteColors[i * 3 + 1] = c.g;
        moteColors[i * 3 + 2] = c.b;
      }

      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
      moteGeo.setAttribute('color', new THREE.BufferAttribute(moteColors, 3));

      const moteMat = new THREE.PointsMaterial({
        map: softParticleTex,
        size: 0.055,
        vertexColors: true,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      });

      const motes = new THREE.Points(moteGeo, moteMat);
      scene.add(motes);

      // -----------------------------------------------------------------------
      // RESPONSIVE VIEWPORT & CAMERA FRAMING
      // -----------------------------------------------------------------------
      let viewportAspect = initialW / initialH;

      const updateSize = (w: number, h: number) => {
        if (!renderer || disposed) return;
        const safeW = Math.max(1, Math.round(w));
        const safeH = Math.max(1, Math.round(h));
        viewportAspect = safeW / safeH;
        camera.aspect = viewportAspect;
        camera.updateProjectionMatrix();
        renderer.setSize(safeW, safeH, false);
      };

      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          updateSize(entry.contentRect.width, entry.contentRect.height);
        }
      });
      resizeObserver.observe(container);

      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      window.addEventListener('pointerleave', handlePointerLeave, { passive: true });

      // Reusable vectors for zero-allocation animation loop
      const targetCamPos = new THREE.Vector3();
      const targetLookAt = new THREE.Vector3();
      const currentCamPos = new THREE.Vector3(-0.22, 1.32, 2.25);
      const currentLookAt = new THREE.Vector3(-0.12, 1.28, 0.0);

      let dronePresence = dynamicRef.current.hasDrone ? 1 : 0;
      let currentFov = 36;
      let elapsed = 0;
      let lastTime = performance.now();

      const animate = (now: number) => {
        if (disposed || !renderer) return;
        rafId = window.requestAnimationFrame(animate);

        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;

        const { weaponKind: activeWeapon, hasDrone: droneEnabled, mode: activeMode } =
          dynamicRef.current;

        // 1. Live weapon visibility swap + matching arm stance + subtle tactical settle impulse
        const isPistol = activeWeapon === 'pistol';
        pistolModel.visible = isPistol;
        rifleModel.visible = activeWeapon === 'rifle';
        shotgunModel.visible = activeWeapon === 'shotgun';
        railgunBuilt.group.visible = activeWeapon === 'railgun';
        pistolArmsGroup.visible = isPistol;
        longGunArmsGroup.visible = !isPistol;

        if (dynamicRef.current.weaponSwapImpulse > 0.001) {
          dynamicRef.current.weaponSwapImpulse = Math.max(
            0,
            dynamicRef.current.weaponSwapImpulse - dt * 3.2
          );
        }
        const swapKick =
          Math.sin(dynamicRef.current.weaponSwapImpulse * Math.PI) *
          dynamicRef.current.weaponSwapImpulse;

        // 2. Smooth pointer parallax damping
        const pLerp = 1 - Math.exp(-dt * 4.5);
        pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * pLerp;
        pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * pLerp;

        // 3. Responsive Lobby vs Auth Camera Framing + Handheld Micro-Breathe
        const isPortrait = viewportAspect < 0.78;
        const isAuth = activeMode === 'auth';

        let baseCamX: number;
        let baseCamY: number;
        let baseCamZ: number;
        let baseLookX: number;
        let baseLookY: number;
        let desiredFov: number;

        if (isAuth) {
          // Wider, moodier misty outpost silhouette behind the login terminal
          baseCamX = isPortrait ? 0.0 : -0.14;
          baseCamY = 1.12;
          baseCamZ = isPortrait ? 3.35 : 2.95;
          baseLookX = 0.0;
          baseLookY = 1.24;
          desiredFov = isPortrait ? 40 : 35;
        } else {
          // Hero lobby framing: mid-thigh up, operator slightly right-of-center for clean left/bottom HUD
          baseCamX = isPortrait ? -0.11 : -0.34;
          baseCamY = isPortrait ? 1.27 : 1.33;
          baseCamZ = isPortrait ? 2.22 : 1.96;
          baseLookX = isPortrait ? -0.095 : -0.28;
          baseLookY = isPortrait ? 1.24 : 1.31;
          desiredFov = isPortrait ? 38 : 33;
        }

        // Handheld cinematic micro-breathe drift
        const handX = Math.sin(elapsed * 0.42) * 0.018 + Math.cos(elapsed * 0.87) * 0.006;
        const handY = Math.sin(elapsed * 0.61 + 1.2) * 0.012;

        const parallaxX = pointerSmooth.x * (isAuth ? 0.09 : 0.075);
        const parallaxY = -pointerSmooth.y * (isAuth ? 0.045 : 0.038);

        targetCamPos.set(
          baseCamX + handX + parallaxX,
          baseCamY + handY + parallaxY,
          baseCamZ
        );
        targetLookAt.set(
          baseLookX + parallaxX * 0.25,
          baseLookY + parallaxY * 0.2,
          0.02
        );

        const camLerp = 1 - Math.exp(-dt * 3.4);
        currentCamPos.lerp(targetCamPos, camLerp);
        currentLookAt.lerp(targetLookAt, camLerp);
        currentFov += (desiredFov - currentFov) * camLerp;

        if (Math.abs(camera.fov - currentFov) > 0.01) {
          camera.fov = currentFov;
          camera.updateProjectionMatrix();
        }

        camera.position.copy(currentCamPos);
        camera.lookAt(currentLookAt);

        // Smooth fog density transition between lobby & auth
        const desiredFog = isAuth ? 0.106 : 0.085;
        fog.density += (desiredFog - fog.density) * camLerp;

        // 4. Operator Alive Idle Animation (breathing, subtle weight shift, weapon sway, head scan)
        const breath = Math.sin(elapsed * 1.48);
        const breathLift = (breath * 0.5 + 0.5) * 0.011;
        chestGroup.position.y = 1.04 + breathLift;
        chestGroup.rotation.x = -0.012 - breath * 0.012;
        chestGroup.rotation.z = Math.sin(elapsed * 0.52) * 0.008;

        // Subtle weapon low-ready sway + weapon swap settle
        const baseMountRotZ = isPistol ? -0.18 : -0.24;
        const baseMountRotY = isPistol ? -0.16 : -0.22;
        weaponMount.position.y = 0.212 + Math.sin(elapsed * 1.48 - 0.35) * 0.004 - swapKick * 0.028;
        weaponMount.rotation.z = baseMountRotZ + Math.sin(elapsed * 0.74) * 0.012 + swapKick * 0.09;
        weaponMount.rotation.y = baseMountRotY + Math.cos(elapsed * 0.58) * 0.01;

        // Alert tactical head scan (slow organic gaze sweep with micro-pauses)
        const headSweep =
          Math.sin(elapsed * 0.38) * 0.085 + Math.sin(elapsed * 0.85) * 0.022;
        headGroup.rotation.y = -0.15 + headSweep + pointerSmooth.x * 0.06;
        headGroup.rotation.x =
          -0.02 + Math.sin(elapsed * 0.48 + 0.7) * 0.022 + pointerSmooth.y * 0.035;

        // Subtle NVG green battery strobe pulse (tactical IR beacon cadence)
        const strobeCycle = elapsed % 2.4;
        const strobeOn =
          (strobeCycle > 0.0 && strobeCycle < 0.12) ||
          (strobeCycle > 0.22 && strobeCycle < 0.32);
        nvgLedMat.emissiveIntensity = strobeOn ? 4.4 : 0.75;

        // Railgun kinetic capacitor subtle breathing glow
        if (activeWeapon === 'railgun') {
          railgunBuilt.glowMat.emissiveIntensity = 1.85 + Math.sin(elapsed * 3.1) * 0.55;
        }

        // 5. Optional Hovering 3D Recon Drone animation
        const targetDrone = droneEnabled ? 1 : 0;
        dronePresence += (targetDrone - dronePresence) * (1 - Math.exp(-dt * 4.5));
        droneAnchor.visible = dronePresence > 0.02;
        if (droneAnchor.visible) {
          const hoverY = Math.sin(elapsed * 1.9) * 0.042 + Math.cos(elapsed * 0.95) * 0.016;
          const hoverX = Math.sin(elapsed * 0.82) * 0.035;
          droneAnchor.position.set(
            -0.46 + hoverX,
            1.72 + hoverY - (1 - dronePresence) * 0.25,
            -0.44 + Math.cos(elapsed * 0.7) * 0.025
          );
          droneAnchor.scale.setScalar(0.55 + dronePresence * 0.45);
          droneAnchor.rotation.z = -0.06 + Math.cos(elapsed * 0.82) * 0.05;
          droneAnchor.rotation.x = 0.08 + Math.sin(elapsed * 1.1) * 0.04;
          droneAnchor.rotation.y = 0.32 + Math.sin(elapsed * 0.45) * 0.09;

          for (let r = 0; r < droneBuilt.rotors.length; r++) {
            droneBuilt.rotors[r].rotation.y += (r % 2 === 0 ? 1 : -1) * dt * 28;
          }

          droneBuilt.navLedMat.emissiveIntensity = 1.8 + Math.sin(elapsed * 4.2) * 1.4;
        }

        // 6. Distant olive-amber hazard beacon slow atmospheric pulse
        const beaconPulse = 0.65 + Math.sin(elapsed * 2.15) * 0.35;
        beaconBulbMat.emissiveIntensity = 2.0 + beaconPulse * 2.4;
        beaconGlowMat.opacity = 0.22 + beaconPulse * 0.28;
        beaconLight.intensity = 1.8 + beaconPulse * 2.4;

        // 7. Drifting atmospheric smoke layers
        for (let i = 0; i < smokePuffs.length; i++) {
          const p = smokePuffs[i];
          p.sprite.position.x += p.speedX * dt;
          if (p.sprite.position.x > p.maxX) {
            p.sprite.position.x = p.minX;
          }
          p.sprite.position.y = p.baseY + Math.sin(elapsed * p.bobFreq + p.phase) * p.bobAmp;
          p.sprite.material.rotation += p.rotSpeed * dt;

          const desiredOp = isAuth ? p.baseOpacity + p.authOpacityBoost : p.baseOpacity;
          p.sprite.material.opacity += (desiredOp - p.sprite.material.opacity) * camLerp;
        }

        // 8. Floating embers & dust motes
        const posAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let i = 0; i < moteCount; i++) {
          const idx = i * 3;
          const vx = moteSeeds[idx];
          const vy = moteSeeds[idx + 1];
          const phase = moteSeeds[idx + 2];

          arr[idx] += (vx + Math.sin(elapsed * 0.7 + phase) * 0.05) * dt;
          arr[idx + 1] += vy * dt;

          if (arr[idx] > 2.9) arr[idx] = -2.9;
          if (arr[idx + 1] > 2.75) {
            arr[idx + 1] = 0.2;
            arr[idx] = ((i * 37.3 + elapsed * 11) % 5.6) - 2.8;
          }
        }
        posAttr.needsUpdate = true;

        renderer.render(scene, camera);
      };

      rafId = window.requestAnimationFrame(animate);

      return () => {
        disposed = true;
        window.cancelAnimationFrame(rafId);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerleave', handlePointerLeave);
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        if (resizeObserver) {
          resizeObserver.disconnect();
        }

        // Dispose all unique geometries and materials in scene graph
        const geometries = new Set<THREE.BufferGeometry>();
        const materials = new Set<THREE.Material>();

        scene.traverse((obj) => {
          if (
            obj instanceof THREE.Mesh ||
            obj instanceof THREE.Points ||
            obj instanceof THREE.Sprite ||
            obj instanceof THREE.Line
          ) {
            if ('geometry' in obj && obj.geometry) {
              geometries.add(obj.geometry);
            }
            const mat = obj.material;
            if (Array.isArray(mat)) {
              for (const m of mat) materials.add(m);
            } else if (mat) {
              materials.add(mat);
            }
          }
        });

        for (const geo of geometries) geo.dispose();
        for (const mat of materials) mat.dispose();

        for (const tex of trackedTextures) {
          tex.dispose();
        }

        if (envRT) {
          envRT.dispose();
        }
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        }
      };
    } catch {
      if (envRT) envRT.dispose();
      if (renderer) renderer.dispose();
      for (const tex of trackedTextures) tex.dispose();
      setWebglFailed(true);
      return undefined;
    }
  }, []);

  const posClass = /\b(absolute|fixed|sticky)\b/.test(className) ? '' : 'relative';

  if (webglFailed) {
    return (
      <div
        className={`${posClass} w-full h-full overflow-hidden pointer-events-none select-none ${className}`}
        style={{
          background:
            mode === 'auth'
              ? 'radial-gradient(ellipse 75% 65% at 50% 42%, rgba(84, 102, 42, 0.26) 0%, rgba(22, 27, 25, 0.88) 48%, #0b0e0d 100%)'
              : 'radial-gradient(ellipse 70% 62% at 64% 40%, rgba(112, 138, 46, 0.28) 0%, rgba(24, 30, 27, 0.84) 46%, #0c0f0e 100%)',
        }}
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              'radial-gradient(circle at 22% 72%, rgba(217, 160, 66, 0.22), transparent 46%), linear-gradient(180deg, rgba(12, 15, 14, 0.2) 0%, rgba(12, 15, 14, 0.78) 100%)',
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`${posClass} w-full h-full overflow-hidden pointer-events-none select-none bg-[#0c0f0e] ${className}`}
      aria-hidden="true"
    >
      <div ref={containerRef} className="w-full h-full" />
      {/* Subtle cinematic vignette to help translucent tactical HUD pop cleanly */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            mode === 'auth'
              ? 'radial-gradient(ellipse 80% 75% at 50% 44%, rgba(12,15,14,0.08) 0%, rgba(10,13,12,0.52) 68%, rgba(8,10,9,0.84) 100%)'
              : 'radial-gradient(ellipse 82% 78% at 60% 42%, rgba(12,15,14,0) 38%, rgba(10,13,12,0.42) 78%, rgba(8,10,9,0.74) 100%)',
        }}
      />
    </div>
  );
};
