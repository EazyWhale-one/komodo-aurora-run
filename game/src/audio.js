// Komodo Aurora Run — fully synthesized WebAudio. No audio files:
// engine hum follows throttle, rings chime, storms crackle.

export class AuroraAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);

    // Little radial engine: two detuned saws through a lowpass.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    const sub = this.ctx.createOscillator();
    sub.type = 'square';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    sub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    sub.start();
    this.subOsc = sub;

    // Wind: looping filtered noise.
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 700;
    band.Q.value = 0.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(band);
    band.connect(this.windGain);
    this.windGain.connect(this.master);
    noise.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  update(throttle, boost, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 52 + throttle * 46 + boost * 22 : 0;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.subOsc.frequency.setTargetAtTime(rpm * 0.5, t, 0.08);
    this.engineGain.gain.setTargetAtTime(flying ? 0.055 + throttle * 0.05 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(flying ? 0.02 + throttle * 0.05 + boost * 0.06 : 0, t, 0.2);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  ring(centred, combo) {
    const base = 620 + Math.min(combo, 10) * 45;
    this.tone(base, 0.32, 'sine', 0.2);
    this.tone(base * 1.5, 0.4, 'sine', 0.16, null, 0.07);
    if (centred) this.tone(base * 2, 0.55, 'triangle', 0.18, null, 0.14);
  }

  orb() {
    this.tone(880, 0.18, 'triangle', 0.16, 1320);
  }

  thud() {
    this.tone(110, 0.3, 'sine', 0.3, 45);
    this.tone(220, 0.16, 'square', 0.08, 90);
  }

  thunder() {
    if (!this.ctx || this.muted) return;
    const len = this.ctx.sampleRate * 0.7;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const low = this.ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 320;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.5;
    src.connect(low);
    low.connect(gain);
    gain.connect(this.master);
    src.start();
  }

  fanfare(won) {
    const notes = won ? [523, 659, 784, 1046] : [392, 330, 262];
    notes.forEach((n, i) => this.tone(n, 0.5, 'triangle', 0.18, null, i * 0.16));
  }
}
