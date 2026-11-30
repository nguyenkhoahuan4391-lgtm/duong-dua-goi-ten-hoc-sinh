import { MusicMode } from '../types/race';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicMode: MusicMode = 'cheerful';
  private loopTimer: number | null = null;
  private noteStep = 0;
  private customAudio: HTMLAudioElement | null = null;
  private customObjectUrl: string | null = null;
  private customFileName: string | null = null;
  private isMusicPlaying = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.pauseBackgroundMusic();
    } else if (this.isMusicPlaying) {
      this.resumeBackgroundMusic();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicMode(mode: MusicMode): void {
    this.musicMode = mode;
    if (this.isMusicPlaying) {
      this.stopBackgroundMusic();
      this.startBackgroundMusic();
    }
  }

  public setCustomMusicFile(file: File): string {
    if (this.customObjectUrl) {
      URL.revokeObjectURL(this.customObjectUrl);
    }
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio = null;
    }
    this.customObjectUrl = URL.createObjectURL(file);
    this.customFileName = file.name;
    this.customAudio = new Audio(this.customObjectUrl);
    this.customAudio.loop = true;
    this.customAudio.volume = 0.45;
    return file.name;
  }

  public getCustomFileName(): string | null {
    return this.customFileName;
  }

  public hasCustomMusic(): boolean {
    return Boolean(this.customAudio);
  }

  public playCountdownTick(num: 3 | 2 | 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const freq = num === 1 ? 659.25 : 523.25;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playStartWhistle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const mainGain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(2650, now);
    osc2.frequency.setValueAtTime(2790, now);

    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(95, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    mainGain.gain.setValueAtTime(0.001, now);
    mainGain.gain.linearRampToValueAtTime(0.22, now + 0.03);
    mainGain.gain.setValueAtTime(0.2, now + 0.35);
    mainGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

    osc1.connect(mainGain);
    osc2.connect(mainGain);
    mainGain.connect(ctx.destination);

    lfo.start(now);
    osc1.start(now);
    osc2.start(now);
    lfo.stop(now + 0.54);
    osc1.stop(now + 0.54);
    osc2.stop(now + 0.54);
  }

  public playBananaSlip(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.36);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playSprintAlert(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = [587.33, 783.99, 987.77];
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.18);
    });
  }

  public playFinishFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sequence = [
      { freq: 523.25, delay: 0, dur: 0.14 },
      { freq: 659.25, delay: 0.12, dur: 0.14 },
      { freq: 783.99, delay: 0.24, dur: 0.16 },
      { freq: 1046.5, delay: 0.38, dur: 0.48 },
    ];

    for (const item of sequence) {
      const start = ctx.currentTime + item.delay;
      const osc = ctx.createOscillator();
      const oscHarm = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      oscHarm.type = 'sine';
      osc.frequency.setValueAtTime(item.freq, start);
      oscHarm.frequency.setValueAtTime(item.freq * 1.5, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.2, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, start + item.dur);

      osc.connect(gain);
      oscHarm.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      oscHarm.start(start);
      osc.stop(start + item.dur + 0.02);
      oscHarm.stop(start + item.dur + 0.02);
    }
  }

  public startBackgroundMusic(): void {
    this.stopBackgroundMusic();
    this.isMusicPlaying = true;
    if (this.muted || this.musicMode === 'off') return;

    if (this.musicMode === 'custom' && this.customAudio) {
      this.customAudio.currentTime = 0;
      this.customAudio.play().catch(() => {});
      return;
    }

    const melody = [
      523.25, 587.33, 659.25, 783.99,
      659.25, 783.99, 880.0, 783.99,
      659.25, 587.33, 523.25, 659.25,
      587.33, 493.88, 523.25, 0,
    ];
    const bass = [261.63, 0, 392.0, 0, 329.63, 0, 392.0, 0, 293.66, 0, 392.0, 0, 261.63, 0, 196.0, 0];

    this.noteStep = 0;
    this.loopTimer = window.setInterval(() => {
      if (this.muted || !this.isMusicPlaying) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const idx = this.noteStep % melody.length;
      const melFreq = melody[idx];
      const bassFreq = bass[idx];
      const now = ctx.currentTime;

      if (melFreq > 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(melFreq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.075, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.17);
      }

      if (bassFreq > 0) {
        const bOsc = ctx.createOscillator();
        const bGain = ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bassFreq, now);
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(0.06, now + 0.02);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        bOsc.connect(bGain);
        bGain.connect(ctx.destination);
        bOsc.start(now);
        bOsc.stop(now + 0.19);
      }

      this.noteStep++;
    }, 185);
  }

  public pauseBackgroundMusic(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.customAudio) {
      this.customAudio.pause();
    }
  }

  public resumeBackgroundMusic(): void {
    if (!this.isMusicPlaying || this.muted || this.musicMode === 'off') return;
    if (this.musicMode === 'custom' && this.customAudio) {
      this.customAudio.play().catch(() => {});
      return;
    }
    if (this.loopTimer === null) {
      this.startBackgroundMusic();
    }
  }

  public stopBackgroundMusic(): void {
    this.isMusicPlaying = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio.currentTime = 0;
    }
  }
}

export const soundEngine = new SoundEngine();
