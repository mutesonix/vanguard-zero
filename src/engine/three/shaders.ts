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
