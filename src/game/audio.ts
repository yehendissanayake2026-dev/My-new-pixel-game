class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.08,
    delay = 0,
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, gainPeak = 0.05) {
    const ctx = this.ensure();
    if (!ctx) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  public unlock() {
    this.ensure();
  }

  public step() {
    this.tone(120 + Math.random() * 25, 80, 0.04, 'triangle', 0.02);
  }

  public till() {
    this.noise(0.08, 0.08);
    this.tone(150, 70, 0.1, 'triangle', 0.09);
  }

  public water() {
    this.noise(0.14, 0.06);
    this.tone(520 + Math.random() * 80, 780, 0.11, 'sine', 0.05);
  }

  public plant() {
    this.tone(360, 560, 0.09, 'sine', 0.07);
  }

  public harvest() {
    this.tone(523, 523, 0.08, 'triangle', 0.08, 0);
    this.tone(659, 659, 0.08, 'triangle', 0.08, 0.06);
    this.tone(784, 988, 0.16, 'triangle', 0.08, 0.12);
  }

  public chop() {
    this.noise(0.07, 0.08);
    this.tone(190 + Math.random() * 30, 85, 0.09, 'square', 0.045);
  }

  public mine() {
    this.tone(920 + Math.random() * 140, 460, 0.09, 'square', 0.045);
    this.noise(0.06, 0.06);
  }

  public swing() {
    this.noise(0.06, 0.05);
    this.tone(320, 140, 0.08, 'sawtooth', 0.035);
  }

  public hit(heavy = false) {
    this.noise(heavy ? 0.12 : 0.06, heavy ? 0.12 : 0.07);
    this.tone(heavy ? 140 : 220, 55, heavy ? 0.16 : 0.09, 'sawtooth', heavy ? 0.09 : 0.06);
  }

  public shieldReflect() {
    this.tone(1100, 720, 0.14, 'square', 0.06);
    this.tone(1400, 980, 0.12, 'triangle', 0.05, 0.04);
  }

  public hurt() {
    this.tone(180, 70, 0.22, 'sawtooth', 0.09);
  }

  public coin() {
    this.tone(880, 880, 0.07, 'sine', 0.07, 0);
    this.tone(1320, 1320, 0.14, 'sine', 0.08, 0.06);
  }

  public heart() {
    this.tone(523, 523, 0.09, 'sine', 0.07, 0);
    this.tone(659, 659, 0.09, 'sine', 0.07, 0.08);
    this.tone(784, 784, 0.12, 'sine', 0.07, 0.16);
    this.tone(1046, 1046, 0.22, 'sine', 0.08, 0.24);
  }

  public levelUp() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => this.tone(n, n, 0.15, 'triangle', 0.08, i * 0.09));
  }

  public splash() {
    this.noise(0.16, 0.08);
    this.tone(420, 220, 0.15, 'sine', 0.07);
  }

  public bite() {
    this.tone(680, 980, 0.09, 'square', 0.06, 0);
    this.tone(880, 1180, 0.12, 'square', 0.06, 0.1);
  }

  public qteAlert() {
    this.tone(440, 880, 0.18, 'sawtooth', 0.07, 0);
    this.tone(660, 1040, 0.16, 'triangle', 0.07, 0.16);
  }

  public stun() {
    this.tone(330, 110, 0.26, 'square', 0.08, 0);
    this.tone(523, 784, 0.2, 'triangle', 0.07, 0.08);
  }

  public sleep() {
    const notes = [440, 392, 349, 294];
    notes.forEach((n, i) => this.tone(n, n * 0.98, 0.28, 'sine', 0.06, i * 0.14));
  }

  public click() {
    this.tone(520, 420, 0.04, 'triangle', 0.04);
  }

  public error() {
    this.tone(190, 130, 0.12, 'square', 0.04);
  }

  public explosion() {
    this.noise(0.32, 0.14);
    this.tone(120, 38, 0.34, 'sawtooth', 0.11);
  }
}

export const sfx = new SoundEngine();
