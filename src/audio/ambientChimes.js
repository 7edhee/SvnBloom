const PENTATONIC_HZ = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.0,  // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0,  // A5
  1174.66 // D6
];

export class AmbientChimesEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.delayNode = null;
    this.padOsc1 = null;
    this.padOsc2 = null;
    this.enabled = false;
    this.lastChimeAt = 0;
  }

  isEnabled() {
    return this.enabled;
  }

  setEnabled(next) {
    this.enabled = next;
    if (next) {
      this.ensureContext();
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(0.24, this.ctx.currentTime, 0.45);
      }
      this.triggerChime(0.45, 5);
    } else if (this.masterGain && this.ctx) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.25);
    }
  }

  ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.38;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.34;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 1800;

    delay.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(delay);
    delayFilter.connect(master);

    const padGain = ctx.createGain();
    padGain.gain.value = 0.045;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 420;
    padFilter.connect(padGain);
    padGain.connect(master);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 146.83;
    osc1.connect(padFilter);
    osc1.start();

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 220.0;
    osc2.connect(padFilter);
    osc2.start();

    this.ctx = ctx;
    this.masterGain = master;
    this.delayNode = delay;
    this.padOsc1 = osc1;
    this.padOsc2 = osc2;
  }

  triggerAssemblyPulse(progress) {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = performance.now();
    const interval = progress < 0.95 ? 240 : 2800;
    if (now - this.lastChimeAt < interval) return;
    this.lastChimeAt = now;

    const baseIdx = Math.floor(progress * (PENTATONIC_HZ.length - 3));
    const jitter = Math.floor(Math.random() * 3);
    const noteIdx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, baseIdx + jitter));
    const gain = progress < 0.95 ? 0.22 + progress * 0.14 : 0.14;
    this.triggerChime(gain, noteIdx);
  }

  triggerChime(volume, noteIndex) {
    if (!this.ctx || !this.masterGain || !this.delayNode) return;
    const now = this.ctx.currentTime;
    const freq = PENTATONIC_HZ[noteIndex % PENTATONIC_HZ.length];

    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const overtoneGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);
    overtoneGain.gain.value = 0.18;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume * 0.35, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

    osc.connect(env);
    overtone.connect(overtoneGain);
    overtoneGain.connect(env);

    env.connect(this.masterGain);
    env.connect(this.delayNode);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 2.7);
    overtone.stop(now + 2.7);
  }

  dispose() {
    try {
      this.padOsc1?.stop();
      this.padOsc2?.stop();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // Ignore audio teardown errors
    }
    this.ctx = null;
    this.masterGain = null;
    this.delayNode = null;
    this.padOsc1 = null;
    this.padOsc2 = null;
  }
}
