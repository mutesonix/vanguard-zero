import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for procedural texture.');
  }
  return { canvas, ctx };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  options: {
    srgb?: boolean;
    repeat?: boolean;
    anisotropy?: number;
  } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (options.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.anisotropy = options.anisotropy ?? 4;
  tex.needsUpdate = true;
  return tex;
}

function drawJaggedCrack(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  angle: number,
  length: number,
  segments: number,
  rand: () => number,
  color: string,
  lineWidth: number,
  branchDepth = 1
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  let x = startX;
  let y = startY;
  let dir = angle;
  ctx.moveTo(x, y);

  const step = length / segments;
  for (let i = 0; i < segments; i++) {
    dir += (rand() - 0.5) * 0.72;
    x += Math.cos(dir) * step * (0.7 + rand() * 0.6);
    y += Math.sin(dir) * step * (0.7 + rand() * 0.6);
    ctx.lineTo(x, y);

    if (branchDepth > 0 && i > 1 && i < segments - 1 && rand() < 0.28) {
      const branchAngle = dir + (rand() < 0.5 ? 1 : -1) * (0.45 + rand() * 0.55);
      drawJaggedCrack(
        ctx,
        x,
        y,
        branchAngle,
        length * (0.28 + rand() * 0.28),
        Math.max(3, Math.floor(segments * 0.5)),
        rand,
        color,
        Math.max(0.7, lineWidth * 0.58),
        branchDepth - 1
      );
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function createGroundTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const rand = mulberry32(41097);

  const colorC = createCanvas(size, size);
  const bumpC = createCanvas(size, size);
  const roughC = createCanvas(size, size);

  const cCtx = colorC.ctx;
  const bCtx = bumpC.ctx;
  const rCtx = roughC.ctx;

  // 1. Base concrete slab tone + mid-gray bump + base matte-worn roughness (~0.82 -> 209)
  cCtx.fillStyle = '#433f37';
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = 'rgb(208,208,208)';
  rCtx.fillRect(0, 0, size, size);

  // Subtle slab-to-slab tonal variation (4x4 slabs of 256px)
  const slabSize = 256;
  for (let sy = 0; sy < 4; sy++) {
    for (let sx = 0; sx < 4; sx++) {
      const delta = Math.floor((rand() - 0.5) * 14);
      const r = 67 + delta;
      const g = 63 + delta;
      const b = 55 + Math.floor(delta * 0.85);
      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.fillRect(sx * slabSize, sy * slabSize, slabSize, slabSize);

      const roughBase = 200 + Math.floor((rand() - 0.5) * 18);
      rCtx.fillStyle = `rgb(${roughBase},${roughBase},${roughBase})`;
      rCtx.fillRect(sx * slabSize, sy * slabSize, slabSize, slabSize);
    }
  }

  // 2. Fine mineral concrete aggregate & micro-grit directly into ImageData
  const cImg = cCtx.getImageData(0, 0, size, size);
  const bImg = bCtx.getImageData(0, 0, size, size);
  const rImg = rCtx.getImageData(0, 0, size, size);
  const cData = cImg.data;
  const bData = bImg.data;
  const rData = rImg.data;

  for (let i = 0; i < cData.length; i += 4) {
    const n1 = (rand() - 0.5) * 18;
    const n2 = rand() < 0.04 ? (rand() - 0.5) * 34 : 0;
    const grain = n1 + n2;

    cData[i] = Math.max(0, Math.min(255, cData[i] + grain));
    cData[i + 1] = Math.max(0, Math.min(255, cData[i + 1] + grain * 0.96));
    cData[i + 2] = Math.max(0, Math.min(255, cData[i + 2] + grain * 0.88));

    const bv = Math.max(0, Math.min(255, bData[i] + grain * 1.4));
    bData[i] = bv;
    bData[i + 1] = bv;
    bData[i + 2] = bv;

    const rv = Math.max(90, Math.min(250, rData[i] + (rand() - 0.5) * 14));
    rData[i] = rv;
    rData[i + 1] = rv;
    rData[i + 2] = rv;
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // 3. Broad weathered concrete mottling (dark damp ash & lighter worn concrete)
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 55 + rand() * 165;
    const dark = rand() < 0.55;

    const grad = cCtx.createRadialGradient(x, y, rad * 0.1, x, y, rad);
    if (dark) {
      grad.addColorStop(0, 'rgba(30, 28, 24, 0.22)');
      grad.addColorStop(1, 'rgba(30, 28, 24, 0)');
    } else {
      grad.addColorStop(0, 'rgba(104, 96, 82, 0.18)');
      grad.addColorStop(1, 'rgba(104, 96, 82, 0)');
    }
    cCtx.fillStyle = grad;
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();

    // Worn traffic areas slightly glossier (~0.58 -> 148)
    if (!dark) {
      const rGrad = rCtx.createRadialGradient(x, y, rad * 0.15, x, y, rad);
      rGrad.addColorStop(0, 'rgba(148, 148, 148, 0.55)');
      rGrad.addColorStop(1, 'rgba(148, 148, 148, 0)');
      rCtx.fillStyle = rGrad;
      rCtx.beginPath();
      rCtx.arc(x, y, rad, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  // 4. Concrete expansion slab seams (tileable at 0, 256, 512, 768)
  for (let idx = 0; idx < 4; idx++) {
    const pos = idx * slabSize;

    // Highlighted worn edge next to seam
    cCtx.strokeStyle = 'rgba(116, 108, 94, 0.28)';
    cCtx.lineWidth = 6;
    cCtx.beginPath();
    cCtx.moveTo(pos + 3, 0);
    cCtx.lineTo(pos + 3, size);
    cCtx.moveTo(0, pos + 3);
    cCtx.lineTo(size, pos + 3);
    cCtx.stroke();

    // Recessed tar/dirt expansion joint
    cCtx.strokeStyle = 'rgba(20, 18, 16, 0.85)';
    cCtx.lineWidth = 3.5;
    cCtx.beginPath();
    cCtx.moveTo(pos, 0);
    cCtx.lineTo(pos, size);
    cCtx.moveTo(0, pos);
    cCtx.lineTo(size, pos);
    cCtx.stroke();

    // Bump groove + raised shoulder
    bCtx.strokeStyle = 'rgb(162,162,162)';
    bCtx.lineWidth = 7;
    bCtx.beginPath();
    bCtx.moveTo(pos + 2, 0);
    bCtx.lineTo(pos + 2, size);
    bCtx.moveTo(0, pos + 2);
    bCtx.lineTo(size, pos + 2);
    bCtx.stroke();

    bCtx.strokeStyle = 'rgb(28,28,28)';
    bCtx.lineWidth = 3.5;
    bCtx.beginPath();
    bCtx.moveTo(pos, 0);
    bCtx.lineTo(pos, size);
    bCtx.moveTo(0, pos);
    bCtx.lineTo(size, pos);
    bCtx.stroke();

    // Seam dust roughness (very matte inside joint)
    rCtx.strokeStyle = 'rgb(242,242,242)';
    rCtx.lineWidth = 5;
    rCtx.beginPath();
    rCtx.moveTo(pos, 0);
    rCtx.lineTo(pos, size);
    rCtx.moveTo(0, pos);
    rCtx.lineTo(size, pos);
    rCtx.stroke();
  }

  // 5. Weathered concrete cracks branching off seams and slab interiors
  const crackSeedRand = mulberry32(99123);
  for (let i = 0; i < 24; i++) {
    const onSeam = crackSeedRand() < 0.65;
    let cx = crackSeedRand() * size;
    let cy = crackSeedRand() * size;
    if (onSeam) {
      if (crackSeedRand() < 0.5) {
        cx = Math.floor(crackSeedRand() * 4) * slabSize;
      } else {
        cy = Math.floor(crackSeedRand() * 4) * slabSize;
      }
    }
    const angle = crackSeedRand() * Math.PI * 2;
    const len = 60 + crackSeedRand() * 145;
    const segs = 7 + Math.floor(crackSeedRand() * 6);
    const width = 1.2 + crackSeedRand() * 1.4;

    // Duplicate PRNG state so color and bump cracks match identically
    const branchSeed = Math.floor(crackSeedRand() * 1_000_000);
    drawJaggedCrack(
      cCtx,
      cx,
      cy,
      angle,
      len,
      segs,
      mulberry32(branchSeed),
      'rgba(22, 20, 17, 0.72)',
      width,
      1
    );
    drawJaggedCrack(
      bCtx,
      cx,
      cy,
      angle,
      len,
      segs,
      mulberry32(branchSeed),
      'rgb(26, 26, 26)',
      width * 1.35,
      1
    );
  }

  // 6. Armored vehicle tire tracks (paired IFV tread impressions)
  const drawTirePair = (
    xOffset: number,
    driftX: number,
    trackSpacing: number,
    alpha: number
  ) => {
    const treadStep = 14;
    for (let y = 0; y < size; y += treadStep) {
      const t = y / size;
      const cx = xOffset + Math.sin(t * Math.PI * 2) * driftX;
      for (const side of [-0.5, 0.5]) {
        const tx = cx + side * trackSpacing;

        // Subtle dark rubber/grime base band
        cCtx.fillStyle = `rgba(26, 23, 20, ${alpha * 0.35})`;
        cCtx.fillRect(tx - 15, y, 30, treadStep + 1);

        // Dual chevron tire lugs
        cCtx.fillStyle = `rgba(20, 18, 16, ${alpha})`;
        cCtx.fillRect(tx - 14, y + 2, 11, 5);
        cCtx.fillRect(tx + 3, y + 7, 11, 5);

        // Bump impression
        bCtx.fillStyle = 'rgba(84, 84, 84, 0.55)';
        bCtx.fillRect(tx - 14, y + 2, 11, 5);
        bCtx.fillRect(tx + 3, y + 7, 11, 5);

        // Slightly smoother compacted rubber rut (~0.62 -> 158)
        rCtx.fillStyle = 'rgba(158, 158, 158, 0.45)';
        rCtx.fillRect(tx - 15, y, 30, treadStep);
      }
    }
  };
  drawTirePair(312, 18, 86, 0.36);
  drawTirePair(780, -14, 92, 0.24);

  // 7. Oil spills & scorch grime patches (glossy specular highlights in roughnessMap!)
  for (let i = 0; i < 14; i++) {
    const ox = rand() * size;
    const oy = rand() * size;
    const orad = 24 + rand() * 68;
    const isOil = rand() < 0.62;

    cCtx.save();
    cCtx.translate(ox, oy);
    cCtx.scale(1 + rand() * 0.7, 0.6 + rand() * 0.6);
    cCtx.rotate(rand() * Math.PI);

    const g = cCtx.createRadialGradient(0, 0, orad * 0.08, 0, 0, orad);
    if (isOil) {
      g.addColorStop(0, 'rgba(14, 17, 19, 0.58)');
      g.addColorStop(0.55, 'rgba(20, 22, 23, 0.34)');
      g.addColorStop(1, 'rgba(20, 22, 23, 0)');
    } else {
      g.addColorStop(0, 'rgba(16, 14, 12, 0.52)');
      g.addColorStop(0.6, 'rgba(30, 26, 22, 0.25)');
      g.addColorStop(1, 'rgba(30, 26, 22, 0)');
    }
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(0, 0, orad, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();

    if (isOil) {
      // Glossy oil streak (~0.45..0.55 -> 115..140)
      rCtx.save();
      rCtx.translate(ox, oy);
      rCtx.scale(1 + rand() * 0.5, 0.65 + rand() * 0.5);
      rCtx.rotate(rand() * Math.PI);
      const rg = rCtx.createRadialGradient(0, 0, orad * 0.1, 0, 0, orad);
      rg.addColorStop(0, 'rgba(118, 118, 118, 0.92)');
      rg.addColorStop(0.65, 'rgba(142, 142, 142, 0.6)');
      rg.addColorStop(1, 'rgba(142, 142, 142, 0)');
      rCtx.fillStyle = rg;
      rCtx.beginPath();
      rCtx.arc(0, 0, orad, 0, Math.PI * 2);
      rCtx.fill();
      rCtx.restore();
    }
  }

  // 8. Subtle weathered asphalt/concrete lane line & coordinate ticks (no repeating text)
  cCtx.save();
  cCtx.strokeStyle = 'rgba(184, 178, 162, 0.16)';
  cCtx.lineWidth = 4;
  cCtx.setLineDash([28, 26]);
  cCtx.beginPath();
  cCtx.moveTo(526, 12);
  cCtx.lineTo(526, size - 12);
  cCtx.stroke();
  cCtx.setLineDash([]);

  // Subtle coordinate ticks & crosshairs at slab centers
  cCtx.strokeStyle = 'rgba(180, 174, 158, 0.18)';
  cCtx.lineWidth = 1.5;
  cCtx.font = '600 13px monospace';
  cCtx.fillStyle = 'rgba(180, 174, 158, 0.14)';
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const mx = gx * slabSize + 128;
      const my = gy * slabSize + 128;
      cCtx.beginPath();
      cCtx.moveTo(mx - 10, my);
      cCtx.lineTo(mx + 10, my);
      cCtx.moveTo(mx, my - 10);
      cCtx.lineTo(mx, my + 10);
      cCtx.stroke();

      if ((gx + gy) % 2 === 0) {
        cCtx.fillText(`${gx + 1}${gy + 1}`, mx + 8, my - 8);
      }
    }
  }
  cCtx.restore();

  // Slightly smoother paint on stencil zones in roughnessMap (~0.68 -> 174)
  rCtx.fillStyle = 'rgba(174, 174, 174, 0.45)';
  rCtx.fillRect(120, 118, 220, 70);
  rCtx.fillRect(576, 630, 230, 62);

  // 9. Dusty desert sand drifts blown across concrete (very matte ~0.93 -> 238)
  for (let i = 0; i < 26; i++) {
    const dx = rand() * size;
    const dy = rand() * size;
    const rx = 70 + rand() * 170;
    const ry = 28 + rand() * 65;
    const rot = -0.35 + (rand() - 0.5) * 0.4;

    cCtx.save();
    cCtx.translate(dx, dy);
    cCtx.rotate(rot);
    const sg = cCtx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    sg.addColorStop(0, 'rgba(116, 102, 78, 0.36)');
    sg.addColorStop(0.55, 'rgba(104, 92, 72, 0.18)');
    sg.addColorStop(1, 'rgba(104, 92, 72, 0)');
    cCtx.fillStyle = sg;
    cCtx.scale(1, ry / rx);
    cCtx.beginPath();
    cCtx.arc(0, 0, rx, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();

    // Sand drift is slightly raised in bump and very matte in roughness
    bCtx.save();
    bCtx.translate(dx, dy);
    bCtx.rotate(rot);
    const bg = bCtx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    bg.addColorStop(0, 'rgba(162, 162, 162, 0.38)');
    bg.addColorStop(1, 'rgba(162, 162, 162, 0)');
    bCtx.fillStyle = bg;
    bCtx.scale(1, ry / rx);
    bCtx.beginPath();
    bCtx.arc(0, 0, rx, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();

    rCtx.save();
    rCtx.translate(dx, dy);
    rCtx.rotate(rot);
    const rg = rCtx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    rg.addColorStop(0, 'rgba(240, 240, 240, 0.85)');
    rg.addColorStop(0.65, 'rgba(232, 232, 232, 0.5)');
    rg.addColorStop(1, 'rgba(232, 232, 232, 0)');
    rCtx.fillStyle = rg;
    rCtx.scale(1, ry / rx);
    rCtx.beginPath();
    rCtx.arc(0, 0, rx, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();
  }

  return {
    map: configureTexture(colorC.canvas, { srgb: true, repeat: true, anisotropy: 4 }),
    bumpMap: configureTexture(bumpC.canvas, { srgb: false, repeat: true, anisotropy: 4 }),
    roughnessMap: configureTexture(roughC.canvas, { srgb: false, repeat: true, anisotropy: 4 }),
  };
}

export function createConcreteTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rand = mulberry32(77312);

  const colorC = createCanvas(size, size);
  const bumpC = createCanvas(size, size);
  const cCtx = colorC.ctx;
  const bCtx = bumpC.ctx;

  // Base reinforced concrete
  cCtx.fillStyle = '#5e5c56';
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = 'rgb(132,132,132)';
  bCtx.fillRect(0, 0, size, size);

  // Aggregate grain & pitting
  const cImg = cCtx.getImageData(0, 0, size, size);
  const bImg = bCtx.getImageData(0, 0, size, size);
  const cd = cImg.data;
  const bd = bImg.data;
  for (let i = 0; i < cd.length; i += 4) {
    const n = (rand() - 0.5) * 24;
    const pit = rand() < 0.018 ? -38 : 0;
    const d = n + pit;
    cd[i] = Math.max(0, Math.min(255, cd[i] + d));
    cd[i + 1] = Math.max(0, Math.min(255, cd[i + 1] + d));
    cd[i + 2] = Math.max(0, Math.min(255, cd[i + 2] + d * 0.94));

    const bv = Math.max(0, Math.min(255, bd[i] + n * 1.4 + pit * 2.2));
    bd[i] = bv;
    bd[i + 1] = bv;
    bd[i + 2] = bv;
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  // Formwork seams & tie-rod dimples
  cCtx.strokeStyle = 'rgba(34, 32, 29, 0.35)';
  cCtx.lineWidth = 2;
  bCtx.strokeStyle = 'rgb(88,88,88)';
  bCtx.lineWidth = 3;
  for (const y of [128, 256, 384]) {
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(size, y);
    cCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();
  }

  for (const y of [170, 340]) {
    for (const x of [110, 256, 402]) {
      cCtx.fillStyle = 'rgba(26, 25, 22, 0.65)';
      cCtx.beginPath();
      cCtx.arc(x, y, 5, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = 'rgb(30,30,30)';
      bCtx.beginPath();
      bCtx.arc(x, y, 6, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  // Yellow/black tactical hazard stripes at both horizontal ends (u < 0.16 and u > 0.84)
  const drawHazardEnd = (xStart: number, width: number) => {
    cCtx.save();
    cCtx.beginPath();
    cCtx.rect(xStart, 40, width, size - 95);
    cCtx.clip();

    cCtx.fillStyle = '#b78e2c';
    cCtx.fillRect(xStart, 40, width, size - 95);

    cCtx.fillStyle = '#1b1a18';
    const stripeW = 24;
    for (let s = -size; s < size * 2; s += stripeW * 2) {
      cCtx.beginPath();
      cCtx.moveTo(xStart + s, 40);
      cCtx.lineTo(xStart + s + stripeW, 40);
      cCtx.lineTo(xStart + s + stripeW - 140, size - 55);
      cCtx.lineTo(xStart + s - 140, size - 55);
      cCtx.closePath();
      cCtx.fill();
    }
    cCtx.restore();
  };
  drawHazardEnd(0, 82);
  drawHazardEnd(size - 82, 82);

  // Surface pitting chips & weathering grime over both concrete and stripes
  for (let i = 0; i < 65; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 2 + rand() * 7;
    cCtx.fillStyle = rand() < 0.5 ? 'rgba(34, 32, 28, 0.45)' : 'rgba(112, 108, 98, 0.35)';
    cCtx.beginPath();
    cCtx.arc(px, py, pr, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = 'rgb(42,42,42)';
    bCtx.beginPath();
    bCtx.arc(px, py, pr * 0.9, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Vertical rain & dirt streaking from top and mud splash near bottom
  for (let i = 0; i < 36; i++) {
    const sx = rand() * size;
    const sw = 4 + rand() * 14;
    const sh = 60 + rand() * 180;
    const grad = cCtx.createLinearGradient(0, 0, 0, sh);
    grad.addColorStop(0, 'rgba(26, 24, 21, 0.34)');
    grad.addColorStop(1, 'rgba(26, 24, 21, 0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(sx, 0, sw, sh);
  }

  const mudGrad = cCtx.createLinearGradient(0, size - 110, 0, size);
  mudGrad.addColorStop(0, 'rgba(54, 46, 36, 0)');
  mudGrad.addColorStop(1, 'rgba(48, 41, 32, 0.62)');
  cCtx.fillStyle = mudGrad;
  cCtx.fillRect(0, size - 110, size, 110);

  return {
    map: configureTexture(colorC.canvas, { srgb: true, repeat: false, anisotropy: 4 }),
    bumpMap: configureTexture(bumpC.canvas, { srgb: false, repeat: false, anisotropy: 4 }),
  };
}

export function createSandbagTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rand = mulberry32(55219);

  const colorC = createCanvas(size, size);
  const bumpC = createCanvas(size, size);
  const cCtx = colorC.ctx;
  const bCtx = bumpC.ctx;

  // Base olive-khaki burlap
  cCtx.fillStyle = '#685f47';
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = 'rgb(110,110,110)';
  bCtx.fillRect(0, 0, size, size);

  // Woven burlap warp & weft fibers
  const threadPitch = 8;
  for (let y = 0; y < size; y += threadPitch) {
    for (let x = 0; x < size; x += threadPitch) {
      const over = ((x / threadPitch + y / threadPitch) & 1) === 0;
      const jitter = Math.floor((rand() - 0.5) * 18);

      if (over) {
        // Horizontal weft fiber on top
        const r = 112 + jitter;
        const g = 102 + jitter;
        const b = 76 + Math.floor(jitter * 0.8);
        cCtx.fillStyle = `rgb(${r},${g},${b})`;
        cCtx.fillRect(x, y + 1, threadPitch, threadPitch - 2);

        cCtx.fillStyle = 'rgba(42, 37, 26, 0.42)';
        cCtx.fillRect(x, y, threadPitch, 1.5);

        bCtx.fillStyle = `rgb(${182 + jitter},${182 + jitter},${182 + jitter})`;
        bCtx.fillRect(x, y + 1, threadPitch, threadPitch - 2);
      } else {
        // Vertical warp fiber on top
        const r = 98 + jitter;
        const g = 90 + jitter;
        const b = 67 + Math.floor(jitter * 0.8);
        cCtx.fillStyle = `rgb(${r},${g},${b})`;
        cCtx.fillRect(x + 1, y, threadPitch - 2, threadPitch);

        cCtx.fillStyle = 'rgba(38, 34, 24, 0.45)';
        cCtx.fillRect(x, y, 1.5, threadPitch);

        bCtx.fillStyle = `rgb(${156 + jitter},${156 + jitter},${156 + jitter})`;
        bCtx.fillRect(x + 1, y, threadPitch - 2, threadPitch);
      }
    }
  }

  // Dust & weathered dirt mottling
  for (let i = 0; i < 38; i++) {
    const mx = rand() * size;
    const my = rand() * size;
    const mr = 25 + rand() * 85;
    const grad = cCtx.createRadialGradient(mx, my, 4, mx, my, mr);
    if (rand() < 0.55) {
      grad.addColorStop(0, 'rgba(48, 42, 30, 0.34)');
      grad.addColorStop(1, 'rgba(48, 42, 30, 0)');
    } else {
      grad.addColorStop(0, 'rgba(138, 126, 98, 0.25)');
      grad.addColorStop(1, 'rgba(138, 126, 98, 0)');
    }
    cCtx.fillStyle = grad;
    cCtx.beginPath();
    cCtx.arc(mx, my, mr, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Stitched burlap seam across midline
  cCtx.strokeStyle = 'rgba(40, 35, 25, 0.72)';
  cCtx.lineWidth = 3;
  cCtx.setLineDash([7, 5]);
  cCtx.beginPath();
  cCtx.moveTo(0, size * 0.5);
  cCtx.lineTo(size, size * 0.5);
  cCtx.stroke();
  cCtx.setLineDash([]);

  bCtx.strokeStyle = 'rgb(42,42,42)';
  bCtx.lineWidth = 4;
  bCtx.beginPath();
  bCtx.moveTo(0, size * 0.5);
  bCtx.lineTo(size, size * 0.5);
  bCtx.stroke();

  return {
    map: configureTexture(colorC.canvas, { srgb: true, repeat: true, anisotropy: 4 }),
    bumpMap: configureTexture(bumpC.canvas, { srgb: false, repeat: true, anisotropy: 4 }),
  };
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = createCanvas(size, size);
  const rand = mulberry32(1337);
  const half = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // Soft primary Gaussian puff
  const baseGrad = ctx.createRadialGradient(half, half, 2, half, half, half * 0.92);
  baseGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  baseGrad.addColorStop(0.32, 'rgba(248, 248, 245, 0.62)');
  baseGrad.addColorStop(0.68, 'rgba(235, 235, 230, 0.18)');
  baseGrad.addColorStop(1, 'rgba(235, 235, 230, 0)');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(half, half, half * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // Subtle organic cloud sub-lobes (strictly inside outer radius so borders stay 0)
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + rand() * 0.6;
    const dist = 8 + rand() * 14;
    const r = 20 + rand() * 14;
    const lx = half + Math.cos(ang) * dist;
    const ly = half + Math.sin(ang) * dist;
    const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(canvas, { srgb: true, repeat: false, anisotropy: 2 });
}

export function createIchorDecalTexture(): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas(size, size);
  const rand = mulberry32(88421);
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // Outer translucent acidic-olive stain halo
  const halo = ctx.createRadialGradient(cx, cy, 12, cx, cy, 98);
  halo.addColorStop(0, 'rgba(32, 52, 22, 0.85)');
  halo.addColorStop(0.55, 'rgba(24, 38, 17, 0.48)');
  halo.addColorStop(1, 'rgba(20, 32, 14, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 98, 0, Math.PI * 2);
  ctx.fill();

  // Organic main ichor blotch (perturbed polygon)
  const drawBlob = (
    bx: number,
    by: number,
    baseR: number,
    points: number,
    fillStyle: string
  ) => {
    ctx.beginPath();
    for (let i = 0; i <= points; i++) {
      const a = (i / points) * Math.PI * 2;
      const wobble = 0.72 + Math.sin(a * 3 + 0.7) * 0.16 + rand() * 0.28;
      const r = baseR * wobble;
      const px = bx + Math.cos(a) * r;
      const py = by + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
  };

  drawBlob(cx, cy, 56, 22, 'rgba(28, 46, 20, 0.90)');
  drawBlob(cx + 3, cy - 2, 38, 18, 'rgba(15, 24, 12, 0.94)');

  // Radiating viscous splatter tendrils & satellite droplets
  for (let i = 0; i < 16; i++) {
    const ang = rand() * Math.PI * 2;
    const len = 46 + rand() * 64;
    const startR = 26 + rand() * 14;
    const x0 = cx + Math.cos(ang) * startR;
    const y0 = cy + Math.sin(ang) * startR;
    const x1 = cx + Math.cos(ang) * len;
    const y1 = cy + Math.sin(ang) * len;

    ctx.strokeStyle = 'rgba(22, 36, 16, 0.82)';
    ctx.lineWidth = 2.5 + rand() * 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Terminal droplet
    const dropR = 3 + rand() * 6.5;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(18, 30, 14, 0.92)' : 'rgba(42, 68, 26, 0.85)';
    ctx.beginPath();
    ctx.arc(x1 + Math.cos(ang) * (4 + rand() * 12), y1 + Math.sin(ang) * (4 + rand() * 12), dropR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle wet specular highlights inside ichor pool
  for (let i = 0; i < 5; i++) {
    const hx = cx + (rand() - 0.5) * 44;
    const hy = cy + (rand() - 0.5) * 44;
    ctx.fillStyle = 'rgba(92, 132, 62, 0.28)';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 4 + rand() * 7, 2 + rand() * 3, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(canvas, { srgb: true, repeat: false, anisotropy: 4 });
}

export function createScorchDecalTexture(): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas(size, size);
  const rand = mulberry32(64015);
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // Outer ash soot ring
  const outer = ctx.createRadialGradient(cx, cy, 18, cx, cy, 118);
  outer.addColorStop(0, 'rgba(10, 9, 8, 0.94)');
  outer.addColorStop(0.42, 'rgba(20, 18, 16, 0.78)');
  outer.addColorStop(0.72, 'rgba(38, 34, 30, 0.32)');
  outer.addColorStop(1, 'rgba(38, 34, 30, 0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();

  // Radial blast carbon streaks
  for (let i = 0; i < 28; i++) {
    const ang = (i / 28) * Math.PI * 2 + (rand() - 0.5) * 0.18;
    const len = 62 + rand() * 54;
    const spread = 0.06 + rand() * 0.09;

    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, len);
    g.addColorStop(0, 'rgba(8, 7, 6, 0.85)');
    g.addColorStop(0.65, 'rgba(22, 20, 18, 0.42)');
    g.addColorStop(1, 'rgba(22, 20, 18, 0)');

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, len, ang - spread, ang + spread);
    ctx.closePath();
    ctx.fill();
  }

  // Pitch-black charred impact pit center
  const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, 42);
  core.addColorStop(0, 'rgba(6, 5, 5, 0.96)');
  core.addColorStop(0.6, 'rgba(14, 12, 11, 0.82)');
  core.addColorStop(1, 'rgba(14, 12, 11, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();

  return configureTexture(canvas, { srgb: true, repeat: false, anisotropy: 4 });
}

/**
 * Procedural ballistic Cordura / ripstop fabric bump texture for Operator uniform & vest.
 */
export function createFabricBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas(size, size);

  ctx.fillStyle = 'rgb(126,126,126)';
  ctx.fillRect(0, 0, size, size);

  // Micro-weave crosshatch
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const alt = ((x >> 2) + (y >> 2)) & 1;
      ctx.fillStyle = alt ? 'rgb(156,156,156)' : 'rgb(102,102,102)';
      ctx.fillRect(x, y, 3, 3);
    }
  }

  // Ripstop reinforcement grid
  ctx.strokeStyle = 'rgba(186,186,186,0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = configureTexture(canvas, { srgb: false, repeat: true, anisotropy: 2 });
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Procedural organic segmented chitin bump texture for alien insectoid carapaces.
 */
export function createChitinBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas(size, size);
  const rand = mulberry32(314159);

  ctx.fillStyle = 'rgb(128,128,128)';
  ctx.fillRect(0, 0, size, size);

  // Subtle layered chitin ridges
  for (let y = 0; y < size; y += 24) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 24);
    grad.addColorStop(0, 'rgb(174,174,174)');
    grad.addColorStop(0.55, 'rgb(134,134,134)');
    grad.addColorStop(0.9, 'rgb(78,78,78)');
    grad.addColorStop(1, 'rgb(155,155,155)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, size, 24);
  }

  // Organic carapace dimples & pores
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.5 + rand() * 4.5;
    const g = ctx.createRadialGradient(x, y, 0.5, x, y, r);
    if (rand() < 0.65) {
      g.addColorStop(0, 'rgba(64,64,64,0.55)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
    } else {
      g.addColorStop(0, 'rgba(196,196,196,0.45)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = configureTexture(canvas, { srgb: false, repeat: true, anisotropy: 2 });
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Soft radial ground ambient-occlusion / contact shadow disc texture.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = createCanvas(size, size);
  const half = size * 0.5;

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(half, half, 4, half, half, half * 0.96);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.68)');
  grad.addColorStop(0.48, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.08)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, half * 0.96, 0, Math.PI * 2);
  ctx.fill();

  return configureTexture(canvas, { srgb: false, repeat: false, anisotropy: 1 });
}
