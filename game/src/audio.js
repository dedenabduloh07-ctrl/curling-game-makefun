// Synthesised rink sounds with WebAudio — no audio files, no network.
// Granite rumble tied to stone speed, a clack on impact, brush swish
// while sweeping, and soft chimes when an end is scored.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
    this.brushGain = null;
  }

  // Browsers require a user gesture before audio; call on first input.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.rumbleGain = this.makeNoiseLoop(180, 'lowpass', 0);
    this.brushGain = this.makeNoiseLoop(2400, 'bandpass', 0);
  }

  makeNoiseLoop(frequency, type, level) {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04; // brownish rumble
      data[i] = type === 'lowpass' ? last * 3.2 : white * 0.5;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.value = level;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return gain;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  // Continuous levels, updated each frame from the game state.
  setRumble(speed) {
    if (!this.rumbleGain) return;
    const level = Math.min(0.34, speed / 1400);
    this.rumbleGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.08);
  }

  setBrush(active, effort) {
    if (!this.brushGain) return;
    const level = active ? 0.05 + effort * 0.1 : 0;
    this.brushGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.05);
  }

  clack(strength) {
    if (!this.ctx || strength <= 0.02) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620 + strength * 500, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.09);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12 + strength * 0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  release() {
    this.tone(196, 0.18, 0.12, 'sine');
    this.tone(294, 0.22, 0.07, 'sine', 0.05);
  }

  score(points, forPlayer) {
    const base = forPlayer ? 523 : 392;
    for (let i = 0; i < Math.max(1, points); i++) {
      this.tone(base * Math.pow(1.122, i), 0.34, 0.14, 'sine', i * 0.13);
    }
  }

  click() {
    this.tone(840, 0.05, 0.06, 'square');
  }

  tone(frequency, duration, level, type = 'sine', delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }
}
