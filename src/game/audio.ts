import type { EnemyKind, GameSettings, ProjectileType } from './types';

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private musicInterval: number | null = null;
  private settings: GameSettings | null = null;
  private step = 0;

  public setSettings(settings: GameSettings) {
    this.settings = settings;
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startAmbientMusic() {
    this.stopAmbientMusic();
    const notes = [82.41, 98.0, 110.0, 123.47, 73.42, 98.0];
    this.musicInterval = window.setInterval(() => {
      if (!this.settings || this.settings.volMaster <= 0.01 || this.settings.volMusic <= 0.01) return;
      const ctx = this.ensureCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const sub = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        const freq = notes[this.step % notes.length];
        this.step++;
        osc.type = 'sawtooth';
        sub.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        sub.frequency.setValueAtTime(freq * 0.5, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(280, now);
        filter.frequency.exponentialRampToValueAtTime(140, now + 2.1);

        const vol = 0.032 * this.settings.volMaster * this.settings.volMusic;
        gain.gain.setValueAtTime(0.0005, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.5);
        gain.gain.exponentialRampToValueAtTime(0.0004, now + 2.2);

        osc.connect(filter);
        sub.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        sub.start(now);
        osc.stop(now + 2.25);
        sub.stop(now + 2.25);
      } catch {
        // Ignore audio errors on locked autoplay policies
      }
    }, 2300);
  }

  public stopAmbientMusic() {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  public playWeapon(type: ProjectileType | 'bullet') {
    if (!this.settings || this.settings.volMaster <= 0.01 || this.settings.volWeapons <= 0.01) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const pitchVar = 0.92 + Math.random() * 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      let freq = 290;
      let endFreq = 72;
      let wave: OscillatorType = 'sawtooth';
      let dur = 0.085;
      let volMult = 1.0;

      if (type === 'laser') {
        freq = 820; endFreq = 165; wave = 'sine'; dur = 0.13; volMult = 0.9;
      } else if (type === 'rocket') {
        freq = 155; endFreq = 38; wave = 'square'; dur = 0.19; volMult = 1.15;
      } else if (type === 'frost' || type === 'shard') {
        freq = 640; endFreq = 320; wave = 'triangle'; dur = 0.075; volMult = 0.8;
      } else if (type === 'flame' || type === 'plasma') {
        freq = 215; endFreq = 68; wave = 'sawtooth'; dur = 0.095; volMult = 0.8;
      } else if (type === 'wave') {
        freq = 110; endFreq = 34; wave = 'triangle'; dur = 0.24; volMult = 1.3;
      } else if (type === 'saw') {
        freq = 380; endFreq = 260; wave = 'sawtooth'; dur = 0.12;
      }

      osc.type = wave;
      osc.frequency.setValueAtTime(freq * pitchVar, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq * pitchVar), now + dur);
      const vol = 0.055 * volMult * this.settings.volMaster * this.settings.volWeapons;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    } catch {
      // Ignore
    }
  }

  public playMonster(kind: EnemyKind) {
    if (!this.settings || this.settings.volMaster <= 0.01 || this.settings.volMonsters <= 0.01) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const freq = (kind === 'praetorian' ? 88 : kind === 'guard' ? 128 : 165) * (0.9 + Math.random() * 0.2);
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.15);
      const vol = 0.042 * this.settings.volMaster * this.settings.volMonsters;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch {
      // Ignore
    }
  }

  public playHit(heavy = false) {
    if (!this.settings || this.settings.volMaster <= 0.01 || this.settings.volWeapons <= 0.01) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = heavy ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(heavy ? 130 : 210, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + (heavy ? 0.16 : 0.06));
      const vol = (heavy ? 0.065 : 0.025) * this.settings.volMaster * this.settings.volWeapons;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + (heavy ? 0.16 : 0.06));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + (heavy ? 0.17 : 0.07));
    } catch {
      // Ignore
    }
  }

  public playPickup(kind: 'xp' | 'nitra' | 'gold' | 'levelup') {
    if (!this.settings || this.settings.volMaster <= 0.01) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'levelup' ? 'triangle' : 'sine';
      const base = kind === 'xp' ? 560 : kind === 'nitra' ? 420 : kind === 'gold' ? 680 : 392;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'levelup' ? 880 : base * 1.45, now + (kind === 'levelup' ? 0.28 : 0.08));
      const vol = (kind === 'levelup' ? 0.08 : 0.032) * this.settings.volMaster;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + (kind === 'levelup' ? 0.3 : 0.09));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + (kind === 'levelup' ? 0.31 : 0.1));
    } catch {
      // Ignore
    }
  }
}

export const gameAudio = new GameAudioEngine();
