// Procedural Web Audio API Military Sound Synthesizer for VANGUARD ZERO

export class SoundEngine {
  private static instance: SoundEngine | null = null;
  public enabled = true;

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastShellClinkAt = 0;
  private lastHitSoundAt = 0;

  private constructor() {}

  public static getInstance(): SoundEngine {
    if (!SoundEngine.instance) {
      SoundEngine.instance = new SoundEngine();
    }
    return SoundEngine.instance;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.gain.setTargetAtTime(enabled ? 0.55 : 0, this.ctx.currentTime, 0.02);
      } catch {
        // Ignore audio context state errors
      }
    }
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
    } catch {
      // Ignore autoplay errors silently
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;

    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;

        const ctx = new AudioCtx();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.knee.value = 18;
        compressor.ratio.value = 6;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.14;

        const master = ctx.createGain();
        master.gain.value = 0.55;

        master.connect(compressor);
        compressor.connect(ctx.destination);

        this.ctx = ctx;
        this.masterGain = master;
        this.noiseBuffer = this.createNoiseBuffer(ctx, 1.2);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      return this.ctx;
    } catch {
      return null;
    }
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    gainPeak: number
  ): void {
    if (!this.noiseBuffer || !this.masterGain) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.006, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    const offset = Math.random() * Math.max(0.05, this.noiseBuffer.duration - duration - 0.05);
    src.start(startTime, offset, duration + 0.02);
  }

  public playPistolShot(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const jitter = 0.95 + Math.random() * 0.1;

      // Sharp, snappy 9mm crack (lighter/higher pitch than carbine)
      this.playNoiseBurst(ctx, now, 0.058, 'bandpass', 2750 * jitter, 980, 1.1, 0.34);
      this.playNoiseBurst(ctx, now, 0.024, 'highpass', 3900 * jitter, 1900, 0.9, 0.22);

      // Compact chamber snap + metallic slide click
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(290 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(78, now + 0.048);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.056);

      // Crisp metallic slide snap
      const slide = ctx.createOscillator();
      const sg = ctx.createGain();
      slide.type = 'square';
      slide.frequency.setValueAtTime(2150 * jitter, now + 0.018);
      slide.frequency.exponentialRampToValueAtTime(1180, now + 0.045);
      sg.gain.setValueAtTime(0.06, now + 0.018);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
      slide.connect(sg);
      sg.connect(this.masterGain);
      slide.start(now + 0.018);
      slide.stop(now + 0.05);
    } catch {
      // silent
    }
  }

  public playRifleShot(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const jitter = 0.94 + Math.random() * 0.12;

      // Crisp supersonic crack
      this.playNoiseBurst(ctx, now, 0.085, 'bandpass', 2100 * jitter, 620, 0.9, 0.42);
      this.playNoiseBurst(ctx, now, 0.032, 'highpass', 3200 * jitter, 1400, 0.7, 0.24);

      // Chamber punch
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.065);
      g.gain.setValueAtTime(0.36, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.075);
    } catch {
      // silent
    }
  }

  public playShotgunBlast(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const jitter = 0.95 + Math.random() * 0.1;

      // Heavy buckshot roar
      this.playNoiseBurst(ctx, now, 0.22, 'lowpass', 2400 * jitter, 240, 0.8, 0.65);
      this.playNoiseBurst(ctx, now, 0.09, 'bandpass', 950 * jitter, 320, 0.7, 0.48);

      // Deep chest thump
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.19);
      g.gain.setValueAtTime(0.62, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.22);
    } catch {
      // silent
    }
  }

  public playRailgunCrack(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;

      // Electromagnetic snap sweep
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1850, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3800, now);
      lp.frequency.exponentialRampToValueAtTime(450, now + 0.18);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.2);

      // Sub sonic boom
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(160, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.22);
      sg.gain.setValueAtTime(0.55, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      sub.connect(sg);
      sg.connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.25);

      // Tungsten air-rip crack
      this.playNoiseBurst(ctx, now, 0.17, 'highpass', 2600, 750, 1.1, 0.44);
    } catch {
      // silent
    }
  }

  public playSmgShot(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const jitter = 0.94 + Math.random() * 0.12;

      // Snappy light high-ROF pop
      this.playNoiseBurst(ctx, now, 0.042, 'bandpass', 3200 * jitter, 1350, 1.3, 0.28);
      this.playNoiseBurst(ctx, now, 0.018, 'highpass', 4200 * jitter, 2200, 1.0, 0.18);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.036);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.044);
    } catch {
      // silent
    }
  }

  public playSniperShot(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const jitter = 0.96 + Math.random() * 0.08;

      // Deep high-caliber anti-materiel crack
      this.playNoiseBurst(ctx, now, 0.16, 'bandpass', 1800 * jitter, 320, 0.75, 0.6);
      this.playNoiseBurst(ctx, now, 0.055, 'highpass', 3400 * jitter, 1200, 0.9, 0.42);

      // Chest-rattling sub punch
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(165 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.24);
      sg.gain.setValueAtTime(0.62, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      sub.connect(sg);
      sg.connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.27);

      // Delayed supersonic whip echo
      this.playNoiseBurst(ctx, now + 0.095, 0.15, 'bandpass', 2400 * jitter, 680, 1.6, 0.26);
    } catch {
      // silent
    }
  }

  public playMeleeSlash(heavy: boolean): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const jitter = 0.95 + Math.random() * 0.1;

      if (heavy) {
        // Heavy kinetic axe air-cleave whoosh + deep metallic thud
        this.playNoiseBurst(ctx, now, 0.19, 'bandpass', 1450 * jitter, 280, 1.35, 0.54);
        this.playNoiseBurst(ctx, now + 0.02, 0.11, 'highpass', 2400 * jitter, 900, 1.1, 0.24);

        // Deep heavy kinetic thud
        const thud = ctx.createOscillator();
        const tg = ctx.createGain();
        thud.type = 'sine';
        thud.frequency.setValueAtTime(135 * jitter, now);
        thud.frequency.exponentialRampToValueAtTime(34, now + 0.16);
        tg.gain.setValueAtTime(0.52, now);
        tg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        thud.connect(tg);
        tg.connect(this.masterGain);
        thud.start(now);
        thud.stop(now + 0.19);

        // Metallic resonant ring
        const ping = ctx.createOscillator();
        const pg = ctx.createGain();
        ping.type = 'triangle';
        ping.frequency.setValueAtTime(1080 * jitter, now + 0.01);
        ping.frequency.exponentialRampToValueAtTime(520, now + 0.15);
        pg.gain.setValueAtTime(0.16, now + 0.01);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        ping.connect(pg);
        pg.connect(this.masterGain);
        ping.start(now + 0.01);
        ping.stop(now + 0.17);
      } else {
        // Fast vibro-katana crisp filtered whoosh + sharp metallic harmonic ping
        this.playNoiseBurst(ctx, now, 0.125, 'bandpass', 2900 * jitter, 680, 1.8, 0.42);
        this.playNoiseBurst(ctx, now, 0.065, 'highpass', 4200 * jitter, 1800, 1.2, 0.22);

        const ping1 = ctx.createOscillator();
        const g1 = ctx.createGain();
        ping1.type = 'sine';
        ping1.frequency.setValueAtTime(2550 * jitter, now);
        ping1.frequency.exponentialRampToValueAtTime(1420, now + 0.11);
        g1.gain.setValueAtTime(0.16, now);
        g1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        ping1.connect(g1);
        g1.connect(this.masterGain);
        ping1.start(now);
        ping1.stop(now + 0.125);

        const ping2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        ping2.type = 'triangle';
        ping2.frequency.setValueAtTime(3820 * jitter, now + 0.008);
        ping2.frequency.exponentialRampToValueAtTime(2100, now + 0.09);
        g2.gain.setValueAtTime(0.09, now + 0.008);
        g2.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        ping2.connect(g2);
        g2.connect(this.masterGain);
        ping2.start(now + 0.008);
        ping2.stop(now + 0.1);
      }
    } catch {
      // silent
    }
  }

  public playReloadStart(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;

      // Mag catch click + slide out
      this.playNoiseBurst(ctx, now, 0.035, 'bandpass', 2800, 1600, 3.2, 0.22);
      this.playNoiseBurst(ctx, now + 0.055, 0.055, 'bandpass', 1400, 900, 2.4, 0.18);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.03);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.04);
    } catch {
      // silent
    }
  }

  public playReloadComplete(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;

      // Mag seat thud + crisp bolt rack
      this.playNoiseBurst(ctx, now, 0.04, 'bandpass', 1900, 1100, 2.8, 0.25);
      this.playNoiseBurst(ctx, now + 0.085, 0.05, 'highpass', 2600, 1800, 1.8, 0.26);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980, now + 0.085);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.13);
      g.gain.setValueAtTime(0.16, now + 0.085);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.135);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + 0.085);
      osc.stop(now + 0.14);
    } catch {
      // silent
    }
  }

  public playShellClink(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      if (now - this.lastShellClinkAt < 0.075) return;
      this.lastShellClinkAt = now;

      const base = 3100 + Math.random() * 1200;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.88, now + 0.045);
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.055);
    } catch {
      // silent
    }
  }

  public playEnemyHit(armored: boolean): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      if (now - this.lastHitSoundAt < 0.032) return;
      this.lastHitSoundAt = now;

      if (armored) {
        // Metallic ricochet ping
        const startFreq = 2100 + Math.random() * 650;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(780, now + 0.09);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.1);
        this.playNoiseBurst(ctx, now, 0.045, 'bandpass', 3400, 1900, 4.5, 0.18);
      } else {
        // Dull organic chitin impact
        this.playNoiseBurst(ctx, now, 0.045, 'lowpass', 850, 260, 1.0, 0.22);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(135, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.045);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.055);
      }
    } catch {
      // silent
    }
  }

  public playEnemyDeath(isBoss: boolean): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;

      if (isBoss) {
        // Deep rupture + long sub drop
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(125, now);
        osc.frequency.exponentialRampToValueAtTime(24, now + 0.65);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(600, now);
        lp.frequency.exponentialRampToValueAtTime(90, now + 0.65);

        g.gain.setValueAtTime(0.5, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.7);

        this.playNoiseBurst(ctx, now, 0.48, 'bandpass', 900, 180, 1.2, 0.45);
      } else {
        // Wet chitinous burst
        this.playNoiseBurst(ctx, now, 0.11, 'bandpass', 1100, 280, 1.5, 0.26);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180 + Math.random() * 40, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
        g.gain.setValueAtTime(0.22, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.13);
      }
    } catch {
      // silent
    }
  }

  public playAcidSplash(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;

      this.playNoiseBurst(ctx, now, 0.26, 'bandpass', 1800, 520, 2.2, 0.3);
      this.playNoiseBurst(ctx, now + 0.03, 0.22, 'highpass', 2400, 1100, 1.2, 0.16);
    } catch {
      // silent
    }
  }

  public playCryoBlast(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;

      // Pressurized frost vent + crystal chime
      this.playNoiseBurst(ctx, now, 0.28, 'highpass', 3600, 1400, 1.4, 0.34);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.21);

      const chime = ctx.createOscillator();
      const cg = ctx.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(2400, now);
      chime.frequency.exponentialRampToValueAtTime(1650, now + 0.22);
      cg.gain.setValueAtTime(0.11, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      chime.connect(cg);
      cg.connect(this.masterGain);
      chime.start(now);
      chime.stop(now + 0.24);
    } catch {
      // silent
    }
  }

  public playPlayerHit(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;

      // Heavy ceramic plate impact
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(130, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now);

      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.21);

      this.playNoiseBurst(ctx, now, 0.12, 'lowpass', 720, 180, 1.0, 0.34);
    } catch {
      // silent
    }
  }

  public playCratePickup(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;

      // Tactical latch + muted comms confirm
      this.playNoiseBurst(ctx, now, 0.035, 'bandpass', 2200, 1500, 2.5, 0.16);

      const tones = [660, 880];
      tones.forEach((freq, idx) => {
        const t = now + idx * 0.065;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + 0.085);
      });
    } catch {
      // silent
    }
  }

  public playRadioBeep(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;

      // Brief PTT squelch burst + roger tone
      this.playNoiseBurst(ctx, now, 0.03, 'bandpass', 2100, 1900, 2.0, 0.09);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1240, now + 0.02);
      g.gain.setValueAtTime(0.09, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + 0.02);
      osc.stop(now + 0.09);
    } catch {
      // silent
    }
  }

  public playEmpPulse(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;

      // Deep tactical electromagnetic bass thump
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(135, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.26);
      sg.gain.setValueAtTime(0.52, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      sub.connect(sg);
      sg.connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.29);

      // Brief electric hum sweep
      const hum = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const hg = ctx.createGain();
      hum.type = 'sawtooth';
      hum.frequency.setValueAtTime(760, now);
      hum.frequency.exponentialRampToValueAtTime(160, now + 0.22);
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(3.2, now);
      bp.frequency.setValueAtTime(1400, now);
      bp.frequency.exponentialRampToValueAtTime(340, now + 0.22);
      hg.gain.setValueAtTime(0.2, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      hum.connect(bp);
      bp.connect(hg);
      hg.connect(this.masterGain);
      hum.start(now);
      hum.stop(now + 0.25);

      // Static discharge crackle
      this.playNoiseBurst(ctx, now, 0.14, 'highpass', 3200, 1200, 1.3, 0.18);
    } catch {
      // silent
    }
  }

  public playRouletteTick(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const jitter = 0.97 + Math.random() * 0.06;

      // Crisp mechanical tactical detent click
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1920 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(740, now + 0.018);
      g.gain.setValueAtTime(0.13, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.025);

      this.playNoiseBurst(ctx, now, 0.014, 'bandpass', 3400, 2200, 3.0, 0.09);
    } catch {
      // silent
    }
  }

  public playJackpotChime(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;

      // Gritty military high-priority confirmation double-chime + latch snap
      this.playNoiseBurst(ctx, now, 0.032, 'bandpass', 2600, 1600, 2.5, 0.14);

      const notes = [
        { freq: 784, delay: 0.0, dur: 0.11, gain: 0.17 },
        { freq: 1175, delay: 0.095, dur: 0.18, gain: 0.2 },
        { freq: 1568, delay: 0.165, dur: 0.22, gain: 0.14 },
      ];
      for (const n of notes) {
        const t = now + n.delay;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(n.gain, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + n.dur);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + n.dur + 0.01);
      }
    } catch {
      // silent
    }
  }

  public playUiClick(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1450, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.022);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.03);
    } catch {
      // silent
    }
  }
}

export const soundEngine = SoundEngine.getInstance();
