import * as THREE from 'three';

export function createFlashlightConeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xdce8d8) },
      uOpacity: { value: 0.13 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      void main() {
        // Soft Fresnel edge attenuation so cone boundaries dissolve naturally
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float edgeAtten = pow(clamp(ndotv, 0.0, 1.0), 1.6);

        // Axial distance falloff along vUv.y (Three.js ConeGeometry: 1.0 = apex/emitter, 0.0 = far end)
        float emitterSoft = smoothstep(1.0, 0.82, vUv.y);
        float farFalloff = pow(smoothstep(0.0, 0.86, vUv.y), 1.45);
        float axialAtten = emitterSoft * farFalloff;

        // Subtle atmospheric dust mote drift inside the beam
        vec2 dustCoord1 = vWorldPos.xz * 0.42 + vec2(uTime * 0.14, -uTime * 0.09);
        vec2 dustCoord2 = vec2(vUv.x * 6.0, vUv.y * 4.5 - uTime * 0.18);
        float dust = valueNoise(dustCoord1) * 0.6 + valueNoise(dustCoord2) * 0.4;
        float dustShimmer = 0.84 + 0.24 * dust;

        // Slight hotter core near emitter transitioning to dusty scatter
        vec3 beamColor = uColor * mix(0.78, 1.12, vUv.y);
        float alpha = edgeAtten * axialAtten * dustShimmer * uOpacity;

        if (alpha < 0.002) discard;
        gl_FragColor = vec4(beamColor, alpha);
      }
    `,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
  });
}

export function createTracerMaterial(
  colorCore: number,
  colorGlow: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCoreColor: { value: new THREE.Color(colorCore) },
      uGlowColor: { value: new THREE.Color(colorGlow) },
      uOpacity: { value: 1.0 },
      uLengthFade: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCoreColor;
      uniform vec3 uGlowColor;
      uniform float uOpacity;
      uniform float uLengthFade;

      varying vec2 vUv;

      void main() {
        // vUv.x: 0.0 = tail, 1.0 = leading bullet tip
        float x = clamp(vUv.x, 0.0, 1.0);
        // vUv.y: 0.0..1.0 across ribbon width, center at 0.5
        float distY = abs(vUv.y - 0.5) * 2.0;

        // Taper width smoothly toward trailing tail
        float widthScale = mix(0.42, 1.0, pow(x, 0.55));
        float normY = distY / max(widthScale, 0.001);

        // Hot leading tip near 0.85..1.0 with crisp nose rolloff
        float noseCap = smoothstep(1.0, 0.96, x);
        float headBoost = smoothstep(0.78, 0.95, x) * noseCap;
        float tailFade = pow(x, 1.75) * mix(0.45, 1.0, clamp(uLengthFade, 0.0, 1.0));

        // Razor-sharp white-hot core + tight molten halo
        float core = exp(-normY * normY * 26.0) * (0.4 + 0.6 * smoothstep(0.25, 0.92, x));
        float halo = exp(-normY * normY * 5.2);
        float edgeMask = smoothstep(1.0, 0.72, distY);

        vec3 color = uGlowColor * halo * (0.95 + 0.45 * headBoost)
                   + uCoreColor * core * (1.35 + 0.95 * headBoost);

        float alpha = clamp((halo * 0.72 + core) * tailFade * noseCap * edgeMask * uOpacity, 0.0, 1.0);
        if (alpha < 0.004) discard;

        gl_FragColor = vec4(color, alpha);
      }
    `,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
  });
}

export function createTelegraphRingMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uProgress: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uProgress;
      uniform float uTime;

      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float prog = clamp(uProgress, 0.0, 1.0);
        float angle = atan(p.y, p.x);

        // Slow rotating dashed outer tactical perimeter
        float dashPhase = fract((angle / 6.2831853) * 24.0 + uTime * 0.12);
        float dashMask = smoothstep(0.12, 0.18, dashPhase) * smoothstep(0.84, 0.78, dashPhase);
        float outerBand = smoothstep(0.925, 0.945, r) * smoothstep(1.0, 0.982, r);
        float outerDashed = outerBand * (0.35 + 0.65 * dashMask);

        // Crisp thin inner containment border
        float innerBorder = smoothstep(0.885, 0.90, r) * smoothstep(0.922, 0.908, r) * 0.55;

        // Expanding inner impact fill ring
        float fillRadius = prog * 0.90;
        float insideFill = smoothstep(fillRadius + 0.02, fillRadius - 0.01, r);
        float fillTint = insideFill * (0.12 + 0.18 * (r / max(fillRadius, 0.05))) * (0.65 + 0.35 * prog);

        // Leading expanding shock ring edge
        float leadingRing = smoothstep(fillRadius - 0.045, fillRadius - 0.008, r)
                          * smoothstep(fillRadius + 0.018, fillRadius - 0.002, r)
                          * step(0.02, prog);

        // Subtle tactical 4-way crosshair ticks & center reticle
        float axisX = smoothstep(0.032, 0.014, abs(p.y));
        float axisY = smoothstep(0.032, 0.014, abs(p.x));
        float crossAxes = max(axisX, axisY);
        float outerTicks = crossAxes * smoothstep(0.74, 0.76, r) * smoothstep(0.90, 0.88, r) * 0.65;
        float centerReticle = crossAxes * smoothstep(0.16, 0.13, r) * smoothstep(0.035, 0.055, r) * 0.55;

        // Urgent subtle pulse near detonation
        float urgency = smoothstep(0.7, 1.0, prog);
        float pulse = 1.0 + urgency * 0.25 * sin(uTime * 18.0);

        float alpha = clamp(
          (outerDashed * 0.92 + innerBorder + fillTint + leadingRing * 0.82 + outerTicks + centerReticle) * pulse,
          0.0,
          0.95
        );

        if (alpha < 0.01) discard;

        // Slightly brighten leading edge and perimeter
        vec3 col = mix(uColor, vec3(1.0, 0.96, 0.88), clamp(leadingRing * 0.45 + outerDashed * 0.15, 0.0, 0.55));
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function createReloadArcMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0.0 },
      uActive: { value: 0.0 },
      uColor: { value: new THREE.Color(0xcf9c3e) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uActive;
      uniform vec3 uColor;

      varying vec2 vUv;

      void main() {
        if (uActive < 0.01) discard;

        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);

        // Clean thin ground ring around the operator's boots
        float ring = smoothstep(0.75, 0.78, r) * smoothstep(0.92, 0.89, r);
        if (ring < 0.01) discard;

        // Clockwise progress starting at 12 o'clock (0..1)
        float cw = fract(0.25 - atan(p.y, p.x) / 6.2831853);
        float prog = clamp(uProgress, 0.0, 1.0);

        // 16 crisp tactical arc segments
        float segPhase = fract(cw * 16.0);
        float segMask = smoothstep(0.06, 0.11, segPhase) * smoothstep(0.94, 0.89, segPhase);

        float filled = smoothstep(prog + 0.008, prog - 0.008, cw);
        float leadTip = smoothstep(0.035, 0.0, abs(cw - prog)) * step(0.01, prog);

        float trackAlpha = ring * segMask * 0.20;
        float activeAlpha = ring * segMask * filled * 0.88;
        float alpha = max(trackAlpha, activeAlpha) * clamp(uActive, 0.0, 1.0);

        if (alpha < 0.01) discard;

        vec3 col = mix(uColor * 0.55, uColor, filled);
        col = mix(col, vec3(1.0, 0.95, 0.82), leadTip * 0.65);

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function createAcidPoolMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uLife: { value: 1.0 },
      uSeed: { value: 0.0 },
      uLowQuality: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLife;
      uniform float uSeed;
      uniform float uLowQuality;

      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p, float lowQ) {
        float v = valueNoise(p) * 0.58;
        if (lowQ < 0.5) {
          v += valueNoise(p * 2.07 + vec2(17.3, 9.1)) * 0.29;
          v += valueNoise(p * 4.13 - vec2(4.2, 21.7)) * 0.13;
        } else {
          v += valueNoise(p * 2.05 + vec2(17.3, 9.1)) * 0.42;
        }
        return v;
      }

      void main() {
        float lifeFade = smoothstep(0.0, 0.24, clamp(uLife, 0.0, 1.0));
        if (lifeFade < 0.01) discard;

        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float seedOff = uSeed * 3.7;

        // Irregular splattered organic puddle boundary (multi-harmonic + 2D noise warp)
        float lobe1 = sin(angle * 3.0 + seedOff) * 0.085;
        float lobe2 = sin(angle * 5.0 - seedOff * 1.4 + uTime * 0.45) * 0.055;
        float lobe3 = cos(angle * 7.0 + seedOff * 2.1) * 0.035;
        float nEdge = (fbm(p * 2.6 + vec2(seedOff, uTime * 0.18), uLowQuality) - 0.5) * 0.24;
        float boundary = 0.74 + lobe1 + lobe2 + lobe3 + nEdge;

        // Distance inside/outside puddle edge
        float edgeDist = r - boundary;
        if (edgeDist > 0.11) discard;

        // Dark scorched outer crust around the acid spill
        float crustMask = smoothstep(0.10, 0.02, edgeDist) * smoothstep(-0.04, 0.03, edgeDist);
        float liquidMask = smoothstep(0.025, -0.045, edgeDist);

        // Swirling toxic caustic interior
        vec2 swirlUv = p * 3.2 + vec2(uTime * 0.32, -uTime * 0.24) + seedOff;
        float n1 = fbm(swirlUv, uLowQuality);
        float n2 = valueNoise(p * 5.8 - vec2(uTime * 0.55, uTime * 0.38) + n1 * 1.8);
        float caustic = smoothstep(0.32, 0.82, n1 * 0.55 + n2 * 0.55);

        // Animated cellular boiling bubbles rising & popping
        float bubbleHighlight = 0.0;
        vec2 bGrid = p * 5.2 + vec2(seedOff * 0.7, seedOff * 1.3);
        vec2 bCell = floor(bGrid);
        vec2 bLocal = fract(bGrid) - 0.5;
        float bRnd = hash21(bCell + floor(uSeed));
        float bCycle = fract(uTime * (0.55 + bRnd * 0.75) + bRnd * 6.28);
        float bRad = mix(0.05, 0.34, bCycle) * step(0.38, bRnd);
        float bDist = length(bLocal - (vec2(hash21(bCell + 11.3), hash21(bCell + 29.7)) - 0.5) * 0.38);
        float bRing = smoothstep(bRad + 0.05, bRad, bDist) * smoothstep(bRad - 0.09, bRad - 0.02, bDist);
        float bPop = sin(bCycle * 3.14159);
        bubbleHighlight = bRing * bPop;

        if (uLowQuality < 0.5) {
          vec2 bGrid2 = p * 8.4 + vec2(-seedOff * 1.1, seedOff * 0.6);
          vec2 bCell2 = floor(bGrid2);
          vec2 bLocal2 = fract(bGrid2) - 0.5;
          float bRnd2 = hash21(bCell2 + 41.0);
          float bCycle2 = fract(uTime * (0.85 + bRnd2 * 0.9) + bRnd2 * 4.1);
          float bRad2 = mix(0.04, 0.28, bCycle2) * step(0.48, bRnd2);
          float bDist2 = length(bLocal2);
          float bRing2 = smoothstep(bRad2 + 0.04, bRad2, bDist2) * smoothstep(bRad2 - 0.07, bRad2 - 0.015, bDist2);
          bubbleHighlight = max(bubbleHighlight, bRing2 * sin(bCycle2 * 3.14159) * 0.85);
        }

        // Pulsing toxic radioactive rim just inside the scorched crust
        float rimBand = smoothstep(-0.14, -0.03, edgeDist) * smoothstep(0.03, -0.02, edgeDist);
        float rimPulse = 0.78 + 0.26 * sin(uTime * 5.2 + angle * 3.0 + seedOff);

        vec3 crustCol = vec3(0.05, 0.08, 0.03);
        vec3 deepToxic = vec3(0.11, 0.36, 0.07);
        vec3 midAcid = vec3(0.22, 0.79, 0.20);   // #39c932
        vec3 hotAcid = vec3(0.55, 1.00, 0.10);   // #8cff1a
        vec3 bubbleCol = vec3(0.86, 1.00, 0.48);

        vec3 liquidCol = mix(deepToxic, midAcid, caustic);
        liquidCol = mix(liquidCol, hotAcid, clamp(caustic * caustic * 0.85 + rimBand * rimPulse * 0.95, 0.0, 1.0));
        liquidCol = mix(liquidCol, bubbleCol, clamp(bubbleHighlight * 0.92, 0.0, 1.0));

        vec3 col = mix(crustCol, liquidCol, liquidMask);
        float alpha = clamp((crustMask * 0.78 + liquidMask * (0.72 + caustic * 0.18 + rimBand * 0.2)) * lifeFade, 0.0, 0.95);

        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

export function createCryoZoneMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uLife: { value: 1.0 },
      uSeed: { value: 0.0 },
      uLowQuality: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLife;
      uniform float uSeed;
      uniform float uLowQuality;

      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      void main() {
        float lifeFade = smoothstep(0.0, 0.22, clamp(uLife, 0.0, 1.0));
        if (lifeFade < 0.01) discard;

        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float seedOff = uSeed * 2.9;

        // Jagged crystalline ice-shard perimeter (sharp triangular harmonics)
        float spike6 = abs(sin(angle * 3.0 + seedOff)) * 0.11;
        float spike12 = abs(sin(angle * 6.0 - seedOff * 1.3)) * 0.065;
        float jagNoise = (valueNoise(vec2(angle * 3.5 + seedOff, r * 3.0)) - 0.5) * 0.12;
        float boundary = 0.72 + spike6 + spike12 + jagNoise;

        float edgeDist = r - boundary;
        if (edgeDist > 0.06) discard;

        float bodyMask = smoothstep(0.04, -0.03, edgeDist);

        // Radial ice-fracture veins & crystalline facets
        float veinFreq1 = abs(sin(angle * 6.0 + seedOff + valueNoise(p * 4.5) * 0.9));
        float veins = pow(1.0 - veinFreq1, 9.0) * smoothstep(0.06, 0.32, r);
        if (uLowQuality < 0.5) {
          float veinFreq2 = abs(sin(angle * 11.0 - seedOff * 1.7 + valueNoise(p * 7.5) * 1.1));
          veins = max(veins, pow(1.0 - veinFreq2, 11.0) * smoothstep(0.22, 0.58, r) * 0.75);
        }

        // Shimmering glacial frost texture
        float frostNoise = valueNoise(p * 5.2 + vec2(uTime * 0.15, -uTime * 0.12) + seedOff);
        float sparkle = pow(valueNoise(p * 14.0 + vec2(uTime * 1.4, uTime * 0.9)), 5.0) * (1.0 - uLowQuality * 0.65);

        // Frosted crystalline rim & bright cold core
        float rim = smoothstep(-0.13, -0.02, edgeDist) * smoothstep(0.04, -0.01, edgeDist);
        float rimShimmer = 0.8 + 0.25 * sin(uTime * 4.5 + angle * 6.0);
        float coreGlow = exp(-r * r * 3.4) * (0.55 + 0.18 * sin(uTime * 3.2 + seedOff));

        vec3 deepIce = vec3(0.10, 0.34, 0.48);
        vec3 cyanIce = vec3(0.48, 0.91, 1.00);   // #7ae8ff
        vec3 frostWhite = vec3(0.88, 0.98, 1.00); // #e0faff

        vec3 col = mix(deepIce, cyanIce, clamp(frostNoise * 0.7 + coreGlow * 0.65, 0.0, 1.0));
        col = mix(col, frostWhite, clamp(veins * 0.95 + rim * rimShimmer * 0.9 + sparkle * 1.2 + coreGlow * 0.45, 0.0, 1.0));

        float alpha = clamp(bodyMask * (0.42 + frostNoise * 0.22 + veins * 0.34 + rim * 0.45 + coreGlow * 0.25) * lifeFade, 0.0, 0.92);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

export function createEmpPulseMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uLife: { value: 1.0 },
      uSeed: { value: 0.0 },
      uLowQuality: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLife;
      uniform float uSeed;
      uniform float uLowQuality;

      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      void main() {
        float life = clamp(uLife, 0.0, 1.0);
        if (life < 0.005) discard;

        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float tFast = uTime * 19.0 + uSeed * 5.0;

        // 1. High-frequency jagged electric lightning-arc perimeter ring
        float arcNoise1 = valueNoise(vec2(angle * 6.5 + tFast * 0.45, floor(tFast * 0.6)));
        float arcNoise2 = valueNoise(vec2(angle * 15.0 - tFast * 0.75, uSeed + 3.1));
        float jitter = ((arcNoise1 - 0.5) * 0.11 + (arcNoise2 - 0.5) * 0.06) * (0.65 + 0.35 * life);
        float outerR = 0.86 + jitter;
        float distOuter = abs(r - outerR);

        float lightningCore = exp(-distOuter * 42.0);
        float lightningHalo = exp(-distOuter * 11.0);

        // Secondary crackling offset filament riding along the shockwave front
        float filament = 0.0;
        if (uLowQuality < 0.5) {
          float arcNoise3 = valueNoise(vec2(angle * 11.0 + tFast * 0.9, floor(tFast * 0.8) + 9.2));
          float filR = 0.80 + (arcNoise3 - 0.5) * 0.16;
          float crackleGate = smoothstep(0.32, 0.78, valueNoise(vec2(angle * 8.0 - tFast * 0.5, 2.7)));
          filament = exp(-abs(r - filR) * 48.0) * crackleGate * 0.9;
        }

        // 2. Secondary inner ionized blue-white shockwave ripple
        float innerR = 0.64 + (arcNoise1 - 0.5) * 0.04;
        float distInner = abs(r - innerR);
        float innerRipple = exp(-distInner * 22.0) * 0.72;
        float innerFill = smoothstep(outerR + 0.02, innerR - 0.08, r) * smoothstep(0.28, 0.68, r) * 0.22;

        // Radial plasma spokes connecting inner ripple to outer lightning front
        float spokePattern = pow(abs(sin(angle * 9.0 + arcNoise2 * 3.2 + tFast * 0.3)), 10.0);
        float spokes = spokePattern * smoothstep(0.48, 0.64, r) * smoothstep(0.92, 0.82, r) * (1.0 - uLowQuality * 0.6) * 0.55;

        // 3. Bright core flash at early detonation (uLife near 1.0)
        float coreFlash = exp(-r * r * 5.2) * pow(life, 2.6) * 1.15;

        vec3 cyanCol = vec3(0.40, 0.94, 1.00);  // #66f0ff
        vec3 deepBlue = vec3(0.14, 0.58, 1.00);
        vec3 whiteHot = vec3(1.00, 1.00, 1.00);

        vec3 col = deepBlue * (lightningHalo * 0.7 + innerFill)
                 + cyanCol * (lightningHalo * 0.95 + innerRipple * 1.1 + filament * 1.2 + spokes)
                 + whiteHot * (lightningCore * 1.35 + filament * 0.7 + coreFlash);

        float intensity = (lightningCore * 1.15 + lightningHalo * 0.65 + filament * 0.85 + innerRipple * 0.65 + innerFill + spokes + coreFlash);
        float fade = pow(life, 0.68);
        float edgeClamp = smoothstep(1.0, 0.92, r);
        float alpha = clamp(intensity * fade * edgeClamp, 0.0, 1.0);

        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col * fade, alpha);
      }
    `,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

export function createLightningBoltMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uLife: { value: 1.0 },
      uSeed: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLife;
      uniform float uSeed;

      varying vec2 vUv;

      float hash11(float p) {
        p = fract(p * 0.1031);
        p *= p + 33.33;
        p *= p + p;
        return fract(p);
      }

      float segNoise(float x, float segs, float seed) {
        float sx = x * segs;
        float i = floor(sx);
        float f = fract(sx);
        float a = hash11(i + seed) * 2.0 - 1.0;
        float b = hash11(i + 1.0 + seed) * 2.0 - 1.0;
        return mix(a, b, f);
      }

      void main() {
        float life = clamp(uLife, 0.0, 1.0);
        if (life < 0.01) discard;

        float x = clamp(vUv.x, 0.0, 1.0);
        float y = (vUv.y - 0.5) * 2.0; // -1..1 across ribbon width

        // Pin both ends cleanly at x=0 and x=1
        float env = sin(x * 3.14159265);
        float flicker = floor(uTime * 36.0 + uSeed * 7.3);

        // Primary jagged multi-segment bolt
        float jag1 = segNoise(x, 9.0, flicker + uSeed * 13.7) * 0.44
                   + segNoise(x, 21.0, flicker * 1.7 + uSeed * 5.1) * 0.16;
        float path1 = jag1 * env;
        float d1 = abs(y - path1);

        float core1 = exp(-d1 * 32.0);
        float glow1 = exp(-d1 * 7.2);

        // Secondary crackling fork filament
        float jag2 = segNoise(x, 12.0, flicker * 1.3 + uSeed * 29.1 + 17.0) * 0.55;
        float path2 = jag2 * env;
        float d2 = abs(y - path2);
        float core2 = exp(-d2 * 38.0) * 0.65;
        float glow2 = exp(-d2 * 9.5) * 0.45;

        // End-node bright spark flare
        float endFade = smoothstep(0.0, 0.04, x) * smoothstep(1.0, 0.96, x);
        float edgeClamp = smoothstep(1.0, 0.85, abs(y));

        vec3 deepCyan = vec3(0.12, 0.62, 1.00);
        vec3 brightCyan = vec3(0.42, 0.95, 1.00);
        vec3 whiteHot = vec3(1.00, 1.00, 1.00);

        vec3 col = deepCyan * (glow1 * 0.8 + glow2 * 0.7)
                 + brightCyan * (glow1 * 0.95 + core2 * 1.1)
                 + whiteHot * (core1 * 1.5 + core2 * 0.7);

        float fade = pow(life, 0.55);
        float alpha = clamp((core1 * 1.2 + glow1 * 0.85 + core2 * 0.8 + glow2 * 0.45) * fade * endFade * edgeClamp, 0.0, 1.0);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col * fade, alpha);
      }
    `,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

export function createFireballExplosionMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uProgress: { value: 0.0 }, // 0..1 over detonation
      uSeed: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform float uSeed;

      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vLocalPos = normalize(position + vec3(0.0001));
        float billow = sin(position.x * 5.2 + uTime * 9.0 + uSeed)
                     * cos(position.z * 5.2 - uTime * 7.5)
                     * sin(position.y * 4.5 + uTime * 8.0);
        float disp = billow * (0.08 + 0.10 * (1.0 - uProgress));
        vec3 displaced = position + normal * disp;

        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vec4 mvPosition = viewMatrix * worldPos;
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform float uSeed;

      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = valueNoise(p) * 0.56;
        v += valueNoise(p * 2.13 + vec2(11.7, 5.3)) * 0.30;
        v += valueNoise(p * 4.21 - vec2(7.1, 19.4)) * 0.14;
        return v;
      }

      void main() {
        float prog = clamp(uProgress, 0.0, 1.0);
        float lifeFade = smoothstep(1.0, 0.25, prog);
        if (lifeFade < 0.01) discard;

        // Boiling magma/plasma turbulence rising along dome height
        vec2 flowUv = vLocalPos.xz * 3.4 + vec2(uSeed * 1.7, -uTime * 2.6 - vLocalPos.y * 2.4);
        float n1 = fbm(flowUv);
        float n2 = valueNoise(vLocalPos.xy * 5.8 + vec2(uTime * 3.1, -uTime * 2.2) + n1 * 1.6);
        float heat = clamp(n1 * 0.6 + n2 * 0.55 + (1.0 - prog) * 0.42 - vLocalPos.y * 0.18, 0.0, 1.35);

        // Volumetric Fresnel fiery rim
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 1.65);

        vec3 darkEmber = vec3(0.32, 0.05, 0.01);
        vec3 moltenRed = vec3(1.00, 0.30, 0.04);
        vec3 solarGold = vec3(1.00, 0.78, 0.22);
        vec3 whitePlasma = vec3(1.00, 0.98, 0.86);

        vec3 col = mix(darkEmber, moltenRed, smoothstep(0.18, 0.52, heat));
        col = mix(col, solarGold, smoothstep(0.50, 0.85, heat));
        col = mix(col, whitePlasma, smoothstep(0.84, 1.18, heat) * (1.0 - prog * 0.6));
        col += moltenRed * fresnel * 0.85;

        // Ground-seam fade near dome base (y < 0.08)
        float baseSoft = smoothstep(-0.08, 0.16, vLocalPos.y);
        float alpha = clamp((0.52 + heat * 0.48 + fresnel * 0.35) * lifeFade * baseSoft, 0.0, 0.96);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col * lifeFade, alpha);
      }
    `,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}
