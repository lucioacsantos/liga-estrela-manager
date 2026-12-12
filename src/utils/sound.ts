// Procedural Web Audio API sound effects for match atmosphere & UI feedback

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private getCtx(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public whistle(pattern: 'short' | 'double' | 'triple' | 'long' = 'short') {
    const ctx = this.getCtx();
    if (!ctx) return;

    const pulses =
      pattern === 'short'
        ? [{ start: 0, dur: 0.22 }]
        : pattern === 'long'
          ? [{ start: 0, dur: 0.55 }]
          : pattern === 'double'
            ? [
                { start: 0, dur: 0.2 },
                { start: 0.28, dur: 0.42 },
              ]
            : [
                { start: 0, dur: 0.18 },
                { start: 0.24, dur: 0.18 },
                { start: 0.48, dur: 0.58 },
              ];

    const now = ctx.currentTime;
    for (const p of pulses) {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(2850, now + p.start);
      osc.frequency.linearRampToValueAtTime(2650, now + p.start + p.dur);

      // Pea-whistle trill modulation
      lfo.frequency.setValueAtTime(36, now + p.start);
      lfoGain.gain.setValueAtTime(95, now + p.start);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.001, now + p.start);
      gain.gain.linearRampToValueAtTime(0.11, now + p.start + 0.03);
      gain.gain.setValueAtTime(0.1, now + p.start + p.dur - 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + p.start + p.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + p.start);
      lfo.start(now + p.start);
      osc.stop(now + p.start + p.dur + 0.02);
      lfo.stop(now + p.start + p.dur + 0.02);
    }
  }

  public kick(power = 0.6) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140 + power * 80, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);

    gain.gain.setValueAtTime(0.06 + power * 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public goalRoar() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // White noise filtered as crowd roar
    const bufferSize = ctx.sampleRate * 1.9;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.7;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.linearRampToValueAtTime(1150, now + 0.5);
    filter.frequency.linearRampToValueAtTime(750, now + 1.8);
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.2);
    gain.gain.setValueAtTime(0.19, now + 1.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    // Celebratory anime brass/synth chord
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + idx * 0.04);
      og.gain.setValueAtTime(0.001, now + idx * 0.04);
      og.gain.linearRampToValueAtTime(0.035, now + idx * 0.04 + 0.05);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(og);
      og.connect(ctx.destination);
      osc.start(now + idx * 0.04);
      osc.stop(now + 0.9);
    });
  }

  public cardAlert(isRed = false) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(isRed ? 310 : 540, now);
    osc.frequency.setValueAtTime(isRed ? 220 : 440, now + 0.14);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public postHit() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.35);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public subBeep() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.1);
      gain.gain.setValueAtTime(0.07, now + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.1);
      osc.stop(now + i * 0.1 + 0.14);
    });
  }
}

export const sound = new SoundEngine();

// Unlock Web Audio on first Android touch / pointer gesture
if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    sound.kick(0);
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('touchstart', unlockAudio);
  };
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });
}
