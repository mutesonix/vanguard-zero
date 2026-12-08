import React, { useEffect, useRef, useState } from 'react';
import type { GraphicsQuality } from '../types/game';

export interface LobbyBackdrop3DProps {
  weaponKind?: 'pistol' | 'rifle' | 'shotgun' | 'railgun';
  hasDrone?: boolean;
  mode?: 'lobby' | 'auth';
  portraitSrc?: string;
  graphicsQuality?: GraphicsQuality;
  className?: string;
}

interface SnowParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  swayAmp: number;
  swayFreq: number;
  layer: 0 | 1; // 0 = far depth, 1 = near foreground
  isAsh: boolean;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  phase: number;
  hueWarm: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const DEFAULT_LOBBY_PORTRAIT = '/assets/lobby-operator-snow.jpg';

export const LobbyBackdrop3D: React.FC<LobbyBackdrop3DProps> = ({
  weaponKind = 'rifle',
  hasDrone = false,
  mode = 'lobby',
  portraitSrc = DEFAULT_LOBBY_PORTRAIT,
  graphicsQuality = 'high',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);

  const desiredSrc =
    mode === 'auth' ? '/assets/auth-outpost-snow.jpg' : portraitSrc || DEFAULT_LOBBY_PORTRAIT;
  const [imageSrc, setImageSrc] = useState(desiredSrc);

  useEffect(() => {
    setImageSrc(desiredSrc);
    setImageLoaded(false);
  }, [desiredSrc]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isMobile =
      (typeof navigator !== 'undefined' &&
        /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) ||
      (typeof window !== 'undefined' && window.innerWidth <= 520);

    let width = Math.max(1, container.clientWidth);
    let height = Math.max(1, container.clientHeight);
    let dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      if (!container || !canvas) return;
      width = Math.max(1, container.clientWidth);
      height = Math.max(1, container.clientHeight);
      dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    resizeCanvas();

    const resizeObserver = new ResizeObserver(() => {
      resizeCanvas();
    });
    resizeObserver.observe(container);

    // Smooth pointer parallax target (-1..+1 -> ±8px)
    let targetPtrX = 0;
    let targetPtrY = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      targetPtrX = clamp((e.clientX / vw) * 2 - 1, -1, 1);
      targetPtrY = clamp((e.clientY / vh) * 2 - 1, -1, 1);
    };

    const handlePointerLeave = () => {
      targetPtrX = 0;
      targetPtrY = 0;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    const isLowQuality = graphicsQuality === 'low';

    // Initialize 2-layer drifting snow & windblown ash particles (reduced on mobile & low battery mode)
    const baseSnowCount = isMobile ? 36 : 115;
    const snowCount = isLowQuality ? Math.max(8, Math.round(baseSnowCount * 0.3)) : baseSnowCount;
    const farCount = Math.round(snowCount * 0.64);
    const snow: SnowParticle[] = [];
    for (let i = 0; i < snowCount; i++) {
      const layer: 0 | 1 = i < farCount ? 0 : 1;
      const isAsh = i % 7 === 0;
      snow.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (layer === 0 ? 14 : 32) + Math.random() * (layer === 0 ? 14 : 26),
        vy: (layer === 0 ? 18 : 42) + Math.random() * (layer === 0 ? 18 : 34),
        radius: layer === 0 ? 0.9 + Math.random() * 1.15 : 1.7 + Math.random() * 2.1,
        alpha: layer === 0 ? 0.22 + Math.random() * 0.28 : 0.42 + Math.random() * 0.42,
        phase: Math.random() * Math.PI * 2,
        swayAmp: layer === 0 ? 8 + Math.random() * 10 : 16 + Math.random() * 18,
        swayFreq: 0.7 + Math.random() * 1.1,
        layer,
        isAsh,
      });
    }

    // Initialize rising warm orange embers from lower-left flank (burning tank glow)
    const baseEmberCount = isMobile ? 14 : 26;
    const emberCount = isLowQuality ? Math.max(4, Math.round(baseEmberCount * 0.3)) : baseEmberCount;
    const embers: EmberParticle[] = [];
    const spawnEmber = (prewarm: boolean): EmberParticle => {
      const maxLife = 2.6 + Math.random() * 3.2;
      return {
        x: -20 + Math.random() * (width * 0.48),
        y: prewarm ? height * (0.35 + Math.random() * 0.65) : height + 8 + Math.random() * 36,
        vx: 14 + Math.random() * 26,
        vy: -(32 + Math.random() * 44),
        radius: 1.1 + Math.random() * 1.9,
        life: prewarm ? Math.random() * maxLife : 0,
        maxLife,
        phase: Math.random() * Math.PI * 2,
        hueWarm: Math.random() < 0.65,
      };
    };

    for (let i = 0; i < emberCount; i++) {
      embers.push(spawnEmber(true));
    }

    let rafId = 0;
    let lastTs = performance.now();
    let lastDrawTs = 0;
    let elapsed = 0;

    const frame = (ts: number) => {
      // Pause completely while tab is backgrounded
      if (typeof document !== 'undefined' && document.hidden) {
        lastTs = ts;
        rafId = window.requestAnimationFrame(frame);
        return;
      }

      // Throttle lobby snow canvas: ~20 FPS in low battery mode, 30 FPS on mobile
      const minFrameMs = isLowQuality ? 50 : isMobile ? 32 : 0;
      if (minFrameMs > 0 && lastDrawTs > 0 && ts - lastDrawTs < minFrameMs) {
        rafId = window.requestAnimationFrame(frame);
        return;
      }
      lastDrawTs = ts;

      const dt = clamp((ts - lastTs) / 1000, 0.001, 0.066);
      lastTs = ts;
      elapsed += dt;

      // 1. Update smooth pointer parallax (±8px) + slow cinematic breathing scale
      const damp = 1 - Math.exp(-5.0 * dt);
      smoothPtrX += (targetPtrX - smoothPtrX) * damp;
      smoothPtrY += (targetPtrY - smoothPtrY) * damp;

      if (imgWrapRef.current) {
        const px = (-smoothPtrX * 8).toFixed(2);
        const py = (-smoothPtrY * 8).toFixed(2);
        const breathScale = (1.048 + Math.sin(elapsed * 0.36) * 0.014).toFixed(4);
        imgWrapRef.current.style.transform = `translate3d(${px}px, ${py}px, 0) scale(${breathScale})`;
      }

      // 2. Render live 60fps Canvas2D Snow-Ash & Firelight Atmosphere
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // 2a. Soft breathing warm firelight radial pulse on lower-left flank
      const firePulse =
        0.5 +
        0.28 * Math.sin(elapsed * 2.4) +
        0.14 * Math.sin(elapsed * 5.7) +
        0.08 * Math.cos(elapsed * 9.3);
      const fireAlpha = (mode === 'auth' ? 0.14 : 0.18) + firePulse * 0.09;
      const fireCx = width * 0.12;
      const fireCy = height * 0.78;
      const fireR = Math.max(width, height) * 0.62;
      const fireGrad = ctx.createRadialGradient(fireCx, fireCy, 0, fireCx, fireCy, fireR);
      fireGrad.addColorStop(0, `rgba(255, 126, 36, ${fireAlpha.toFixed(3)})`);
      fireGrad.addColorStop(0.38, `rgba(232, 94, 24, ${(fireAlpha * 0.45).toFixed(3)})`);
      fireGrad.addColorStop(1, 'rgba(255, 110, 24, 0)');
      ctx.fillStyle = fireGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle cold moonlit rim pulse on upper-right flank
      const moonCx = width * 0.86;
      const moonCy = height * 0.18;
      const moonR = Math.max(width, height) * 0.55;
      const moonGrad = ctx.createRadialGradient(moonCx, moonCy, 0, moonCx, moonCy, moonR);
      moonGrad.addColorStop(0, 'rgba(130, 182, 236, 0.10)');
      moonGrad.addColorStop(0.5, 'rgba(92, 136, 188, 0.04)');
      moonGrad.addColorStop(1, 'rgba(92, 136, 188, 0)');
      ctx.fillStyle = moonGrad;
      ctx.fillRect(0, 0, width, height);

      // 2b. Far-layer snowflakes & ash
      for (let i = 0; i < snow.length; i++) {
        const p = snow[i];
        const sway = Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp;
        p.x += (p.vx + sway * 0.35) * dt;
        p.y += p.vy * dt;

        if (p.x > width + 16) p.x = -16;
        if (p.x < -20) p.x = width + 14;
        if (p.y > height + 16) {
          p.y = -12;
          p.x = Math.random() * width;
        }

        const parallaxShift = p.layer === 1 ? 6 : 2;
        const drawX = p.x - smoothPtrX * parallaxShift;
        const drawY = p.y - smoothPtrY * parallaxShift;

        ctx.beginPath();
        ctx.arc(drawX, drawY, p.radius, 0, Math.PI * 2);
        if (p.isAsh) {
          ctx.fillStyle = `rgba(176, 186, 198, ${(p.alpha * 0.65).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(232, 242, 255, ${p.alpha.toFixed(3)})`;
        }
        ctx.fill();

        if (p.layer === 1 && !p.isAsh) {
          ctx.beginPath();
          ctx.arc(drawX, drawY, p.radius * 2.1, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(210, 230, 255, ${(p.alpha * 0.16).toFixed(3)})`;
          ctx.fill();
        }
      }

      // 2c. Rising warm orange embers from lower-left
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        e.life += dt;
        if (e.life >= e.maxLife || e.y < -20 || e.x > width + 24) {
          embers[i] = spawnEmber(false);
          continue;
        }

        const swirl = Math.sin(elapsed * 2.8 + e.phase) * 18;
        e.x += (e.vx + swirl) * dt;
        e.y += e.vy * dt;

        const t = e.life / e.maxLife;
        const fadeIn = clamp(t * 5.0, 0, 1);
        const fadeOut = clamp((1 - t) * 1.4, 0, 1);
        const flicker = 0.72 + 0.28 * Math.sin(elapsed * 14 + e.phase);
        const alpha = fadeIn * fadeOut * flicker * 0.85;

        const ex = e.x - smoothPtrX * 5;
        const ey = e.y - smoothPtrY * 5;

        // Outer warm ember halo
        ctx.beginPath();
        ctx.arc(ex, ey, e.radius * 2.8, 0, Math.PI * 2);
        ctx.fillStyle = e.hueWarm
          ? `rgba(255, 118, 28, ${(alpha * 0.28).toFixed(3)})`
          : `rgba(255, 178, 64, ${(alpha * 0.24).toFixed(3)})`;
        ctx.fill();

        // Bright incandescent ember core
        ctx.beginPath();
        ctx.arc(ex, ey, e.radius, 0, Math.PI * 2);
        ctx.fillStyle = e.hueWarm
          ? `rgba(255, 188, 92, ${alpha.toFixed(3)})`
          : `rgba(255, 228, 152, ${alpha.toFixed(3)})`;
        ctx.fill();
      }
      ctx.restore();

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [mode, graphicsQuality]);

  const posClass = /\b(absolute|fixed|sticky)\b/.test(className) ? '' : 'relative';

  return (
    <div
      ref={containerRef}
      data-weapon={weaponKind}
      data-drone={hasDrone ? '1' : '0'}
      data-mode={mode}
      className={`${posClass} w-full h-full overflow-hidden pointer-events-none select-none ${className}`}
      style={{
        background:
          'radial-gradient(ellipse 72% 62% at 14% 78%, rgba(196, 86, 22, 0.22) 0%, rgba(18, 26, 38, 0.88) 48%, #090d14 100%), linear-gradient(180deg, #0b111c 0%, #111b2a 52%, #090d14 100%)',
      }}
      aria-hidden="true"
    >
      {/* AAA Painterly Snow-Ash Key Art Layer with smooth pointer parallax + breathing scale */}
      <div
        ref={imgWrapRef}
        className="absolute inset-0 will-change-transform"
        style={{ transform: 'translate3d(0px, 0px, 0) scale(1.048)' }}
      >
        <img
          src={imageSrc}
          alt=""
          decoding="async"
          onLoad={() => setImageLoaded(true)}
          onError={() => {
            if (imageSrc !== DEFAULT_LOBBY_PORTRAIT) {
              setImageSrc(DEFAULT_LOBBY_PORTRAIT);
            }
          }}
          className={`w-full h-full object-cover object-top transition-opacity duration-500 ${
            imageLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>

      {/* Live 60fps Canvas2D Snowflakes, Windblown Ash, Rising Embers & Warm Firelight Pulse */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Cold Moonlit Vignette so translucent tactical HUD pops cleanly */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            mode === 'auth'
              ? 'radial-gradient(ellipse 78% 74% at 50% 42%, rgba(10, 16, 26, 0.12) 0%, rgba(8, 13, 22, 0.56) 66%, rgba(6, 9, 15, 0.86) 100%)'
              : 'radial-gradient(ellipse 84% 80% at 56% 38%, rgba(10, 16, 26, 0.04) 34%, rgba(8, 13, 22, 0.44) 76%, rgba(6, 9, 15, 0.78) 100%)',
        }}
      />
    </div>
  );
};
