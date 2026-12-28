export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume = 0.65;
  private muted = false;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setVolume(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  private getReady(): { ctx: AudioContext; out: GainNode } | null {
    if (this.muted || this.volume <= 0.001) return null;
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return null;
    return { ctx: this.ctx, out: this.masterGain };
  }

  private playNoiseBurst(duration: number, filterFreq: number, gainPeak: number, q = 1.2): void {
    const r = this.getReady();
    if (!r) return;
    const { ctx, out } = r;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start();
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
  ): void {
    const r = this.getReady();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSwing(heavy = false): void {
    this.playNoiseBurst(heavy ? 0.22 : 0.14, heavy ? 420 : 680, heavy ? 0.28 : 0.18, 0.9);
    this.playTone(heavy ? 240 : 340, heavy ? 90 : 140, heavy ? 0.2 : 0.13, 'triangle', 0.11);
  }

  playHit(crit = false): void {
    this.playNoiseBurst(0.11, crit ? 1100 : 620, crit ? 0.34 : 0.24, 1.0);
    this.playTone(crit ? 280 : 165, 55, 0.14, 'sawtooth', crit ? 0.22 : 0.15);
    if (crit) {
      this.playTone(880, 1320, 0.14, 'sine', 0.14, 0.02);
    }
  }

  playParry(): void {
    this.playTone(1240, 2100, 0.24, 'triangle', 0.24);
    this.playTone(1860, 1480, 0.3, 'sine', 0.18, 0.02);
    this.playNoiseBurst(0.09, 2600, 0.26, 2.0);
  }

  playBlock(): void {
    this.playTone(320, 140, 0.12, 'square', 0.14);
    this.playNoiseBurst(0.08, 900, 0.2, 1.5);
  }

  playHurt(): void {
    this.playTone(145, 58, 0.18, 'sawtooth', 0.24);
    this.playNoiseBurst(0.12, 340, 0.2, 0.8);
  }

  playSkill(kind: 'magic' | 'heal' | 'nova'): void {
    if (kind === 'heal') {
      this.playTone(440, 660, 0.25, 'sine', 0.16);
      this.playTone(660, 990, 0.32, 'sine', 0.14, 0.08);
      return;
    }
    if (kind === 'nova') {
      this.playNoiseBurst(0.45, 320, 0.36, 0.7);
      this.playTone(220, 48, 0.5, 'sawtooth', 0.26);
      this.playTone(620, 280, 0.42, 'triangle', 0.18, 0.04);
      return;
    }
    this.playTone(520, 920, 0.2, 'triangle', 0.16);
    this.playNoiseBurst(0.18, 1200, 0.2, 1.3);
  }

  playForge(success: boolean): void {
    // Hammer on steel anvil
    this.playTone(1480, 920, 0.28, 'triangle', 0.25);
    this.playTone(2220, 1650, 0.22, 'sine', 0.14, 0.03);
    if (success) {
      this.playTone(523, 784, 0.24, 'sine', 0.16, 0.14);
      this.playTone(784, 1046, 0.32, 'sine', 0.18, 0.26);
    } else {
      this.playTone(240, 130, 0.32, 'sawtooth', 0.16, 0.16);
    }
  }

  playCoin(): void {
    this.playTone(1318, 1760, 0.11, 'sine', 0.14);
    this.playTone(1760, 2093, 0.16, 'sine', 0.14, 0.07);
  }

  playConsume(): void {
    this.playTone(360, 520, 0.12, 'sine', 0.11);
    this.playTone(480, 680, 0.16, 'sine', 0.11, 0.09);
  }

  playFootstep(onStone: boolean, mounted = false): void {
    if (mounted) {
      this.playNoiseBurst(0.055, 480, 0.12, 1.8);
      this.playTone(150, 82, 0.06, 'triangle', 0.09);
      return;
    }
    this.playNoiseBurst(0.05, onStone ? 1250 : 420, onStone ? 0.075 : 0.06, 1.5);
  }

  playGather(): void {
    this.playTone(760, 420, 0.11, 'triangle', 0.15);
    this.playNoiseBurst(0.08, 1400, 0.15, 1.4);
  }

  playLevelUp(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.32, 'triangle', 0.18, idx * 0.09);
    });
  }

  playThunder(): void {
    this.playNoiseBurst(1.1, 140, 0.25, 0.6);
    this.playTone(75, 34, 0.9, 'sawtooth', 0.14);
  }
}
