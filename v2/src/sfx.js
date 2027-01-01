// Small synthesised sounds for moves the original game had no audio for.

export class Sfx {
  constructor(sound) {
    this.sound = sound;
    this.hushed = false;   // while the game shows itself off to an empty room
    if (!sound.context) return;
    this.bus = sound.context.createGain(); // one place to listen in, for recording
    this.bus.connect(sound.context.destination);
  }

  get ctx() {
    const c = this.sound.context;
    return c && c.state === 'running' && !this.sound.mute && !this.hushed ? c : null;
  }

  tone(type, from, to, dur, vol, delay = 0) {
    const c = this.ctx;
    if (!c) return;
    const at = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + dur);
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
    osc.connect(gain).connect(this.bus);
    osc.start(at);
    osc.stop(at + dur);
  }

  /** One note of a trumpet: it speaks a moment after it is blown, opens up, and is let go of. */
  brass(freq, dur, vol, delay = 0) {
    const c = this.ctx;
    if (!c) return;
    const at = c.currentTime + delay, end = at + dur;
    const gain = c.createGain(), bell = c.createBiquadFilter();
    bell.type = 'lowpass';
    bell.Q.value = 1.5;
    bell.frequency.setValueAtTime(freq * 1.5, at);
    bell.frequency.linearRampToValueAtTime(freq * 7, at + 0.035);
    bell.frequency.linearRampToValueAtTime(freq * 4, end);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(vol, at + 0.018);
    gain.gain.linearRampToValueAtTime(vol * 0.7, end);
    gain.gain.linearRampToValueAtTime(0, end + 0.05);
    for (const off of [0.998, 1.002]) { // two that are not quite in tune sound like one that is real
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * off * 0.97, at);
      osc.frequency.linearRampToValueAtTime(freq * off, at + 0.025);
      osc.connect(bell);
      osc.start(at);
      osc.stop(end + 0.06);
    }
    bell.connect(gain).connect(this.bus);
  }

  noise(freq, dur, vol) {
    const c = this.ctx;
    if (!c) return;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = c.createBufferSource();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();
    src.buffer = buf;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.bus);
    src.start();
  }

  /** Rain or wind, for as long as it is asked for. Called every frame. */
  ambience(kind) {
    const c = this.ctx, want = c ? kind : 'none';
    if (want === (this.air?.kind ?? 'none')) return;
    if (this.air) {
      const { gain, src } = this.air, at = gain.context.currentTime;
      gain.gain.cancelScheduledValues(at);
      gain.gain.setTargetAtTime(0, at, 0.15);
      src.stop(at + 1);
      this.air = null;
    }
    const look = { rain: ['lowpass', 2600, 0.3, 0.05], thunderstorm: ['lowpass', 3000, 0.3, 0.075], snow: ['bandpass', 420, 1.6, 0.07] }[want];
    if (!look) return;
    const [type, freq, q, vol] = look;
    const n = c.sampleRate * 4, buf = c.createBuffer(1, n, c.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain();
    Object.assign(src, { buffer: buf, loop: true });
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    if (want === 'snow') { // the wind rises and falls
      const slow = c.createOscillator(), much = c.createGain();
      slow.frequency.value = 0.13;
      much.gain.value = 180;
      slow.connect(much).connect(filter.frequency);
      slow.start();
      src.onended = () => slow.stop();
    }
    gain.gain.setValueAtTime(0, c.currentTime);
    gain.gain.setTargetAtTime(vol, c.currentTime, 0.6);
    src.connect(filter).connect(gain).connect(this.bus);
    src.start();
    this.air = { kind: want, src, gain };
  }

  /** `near`: 0 for a mutter far off, 1 for a crack overhead. */
  thunder(near) {
    const c = this.ctx;
    if (!c) return;
    const long = 3.4, n = Math.ceil(c.sampleRate * long), buf = c.createBuffer(1, n, c.sampleRate), data = buf.getChannelData(0);
    const rolls = [[0, 1, 0.5], [0.5, 0.7, 0.45], [1.1, 0.8, 0.6], [1.9, 0.45, 0.7]]; // when, how loud, how long
    for (let i = 0; i < n; i++) {
      const t = i / c.sampleRate;
      let loud = 0;
      for (const [at, much, fade] of rolls) if (t >= at) loud += much * Math.min(1, (t - at) * 30) * Math.exp(-(t - at) / fade);
      data[i] = (Math.random() * 2 - 1) * loud * Math.min(1, (long - t) * 3);
    }
    const src = c.createBufferSource(), low = c.createBiquadFilter(), gain = c.createGain();
    src.buffer = buf;
    low.type = 'lowpass';
    low.frequency.setValueAtTime(260 + 900 * near, c.currentTime);
    low.frequency.exponentialRampToValueAtTime(110, c.currentTime + 1);
    gain.gain.value = 0.45 + 0.5 * near;
    src.connect(low).connect(gain).connect(this.bus);
    src.start();
    if (near > 0.6) this.noise(2400, 0.16, 0.3 * near);
  }

  thrust() { this.noise(1800, 0.12, 0.35); }
  clank(dur = 0.05) { this.noise(3400, dur, 0.16); this.noise(420, 0.09, 0.4); } // a plated footfall
  crunch() { this.noise(2300, 0.07, 0.1); this.noise(700, 0.1, 0.12); } // a step in snow
  dodge() { this.noise(600, 0.16, 0.4); }
  parry() { this.tone('square', 1320, 1300, 0.25, 0.08); this.tone('square', 1980, 1960, 0.35, 0.06, 0.04); }
  foil() { this.tone('triangle', 740, 733, 0.6, 0.14); this.tone('triangle', 1109, 1100, 0.7, 0.1, 0.05); this.noise(3800, 0.22, 0.3); } // two spears ringing: only ever heard when a counter is turned aside
  knock(hard = 1) { this.tone('triangle', 520, 300, 0.07, 0.3 * hard); this.tone('triangle', 910, 640, 0.05, 0.14 * hard, 0.005); this.noise(1300, 0.05, 0.4 * hard); } // wood on wood
  fanfare() { this.knock(1.3); for (const [f, d, at] of [[392, 0.07, 0.03], [392, 0.07, 0.12], [587, 0.34, 0.21]]) this.brass(f, d, 0.11, at); } // a trumpet, for a lesson learned: ta-ta-taa
  chirp() { // a sparrow
    const at = 2900 + Math.random() * 900, n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) this.tone('sine', at * (1 + Math.random() * 0.12), at * (1.25 + Math.random() * 0.2), 0.05 + Math.random() * 0.04, 0.035, i * (0.09 + Math.random() * 0.03));
  }
  lock() { this.noise(3200, 0.3, 0.4); this.tone('sawtooth', 420, 260, 0.25, 0.05); }
  push(ahead) { this.noise(2600, 0.06, 0.25); this.tone('square', 240 + ahead * 160, 200 + ahead * 140, 0.05, 0.05); }
  helm() { this.noise(2400, 0.08, 0.5); this.tone('square', 880, 860, 0.3, 0.07); this.tone('triangle', 1410, 1390, 0.45, 0.1, 0.01); } // struck like a bell
  ringing() { this.tone('sine', 3150, 3120, 2.4, 0.05); this.tone('sine', 4210, 4190, 1.9, 0.025); this.tone('sine', 70, 45, 0.5, 0.5); } // inside a struck helmet
  gasp() { for (const [f, d] of [[1100, 0.35], [1700, 0.28], [2500, 0.22]]) this.noise(f, d, 0.16); } // a street drawing breath
  clink(vol) { this.tone('triangle', 1250, 1180, 0.12, 0.12 * vol); this.noise(3000, 0.04, 0.25 * vol); }
  beg() { this.tone('triangle', 520, 660, 0.12, 0.12); this.tone('triangle', 640, 400, 0.3, 0.12, 0.13); } // a whimper
  hold() { this.tone('sawtooth', 294, 292, 0.28, 0.07); this.tone('sawtooth', 220, 218, 0.6, 0.08, 0.26); this.tone('triangle', 440, 436, 0.6, 0.06, 0.26); } // a horn
  coin() { this.tone('square', 988, 988, 0.07, 0.05); this.tone('square', 1319, 1310, 0.3, 0.05, 0.07); }
  thud(vol = 1) { this.noise(160, 0.18, 0.9 * vol); this.noise(2200, 0.07, 0.2 * vol); }
  straw(force = 1) { this.noise(1100, 0.1, 0.4); this.noise(3800, 0.2, 0.1 * force); this.noise(170, 0.12, 0.45 * force); } // a rustle and a thump
  arrive() { for (const [f, d, at] of [[294, 0.16, 0], [294, 0.1, 0.2], [440, 0.7, 0.32]]) { this.tone('sawtooth', f, f * 0.995, d, 0.07, at); this.tone('triangle', f * 1.5, f * 1.49, d, 0.05, at); } } // a horn, with better news
  plant() { this.noise(3400, 0.08, 0.3); this.noise(180, 0.14, 0.8); } // the last step of a charge
  surge() { this.noise(420, 0.34, 0.8); this.tone('sawtooth', 90, 210, 0.22, 0.09); }
  special() { this.tone('triangle', 988, 980, 0.5, 0.13, 0.05); this.tone('triangle', 1480, 1470, 0.6, 0.11, 0.13); } // only ever heard when a lunge lands
  smash() { this.noise(240, 0.3, 1); this.noise(2600, 0.14, 0.45); this.tone('square', 660, 220, 0.28, 0.08); }
  shove() { this.noise(300, 0.22, 0.7); }
  wound() { this.noise(900, 0.14, 0.7); this.tone('sawtooth', 190, 70, 0.18, 0.12); }
  hurl() { // off it goes, with a cartoon whistle up and down
    this.noise(900, 0.2, 0.5);
    this.tone('sine', 600, 1500, 0.8, 0.09, 0.05);
    this.tone('sine', 1500, 420, 0.95, 0.12, 0.7);
  }
  lob() { this.noise(700, 0.18, 0.45); this.tone('triangle', 330, 240, 0.25, 0.08); } // something heavier than it should be, going too far
  stick() { this.noise(260, 0.12, 0.7); this.tone('triangle', 210, 160, 0.3, 0.12); }
  tug() { this.noise(520, 0.09, 0.3); this.tone('sawtooth', 120, 95, 0.1, 0.05); } // metal and wood, giving nothing
  unstick() { this.noise(1500, 0.1, 0.45); this.noise(380, 0.18, 0.6); this.tone('sine', 130, 260, 0.1, 0.2); } // and then all at once
  lift() { this.noise(1500, 0.06, 0.2); this.tone('triangle', 390, 520, 0.12, 0.12); }
  cry() { this.noise(700, 0.8, 0.3); this.tone('sawtooth', 140, 210, 0.3, 0.08, 0.1); this.tone('sawtooth', 210, 190, 0.6, 0.08, 0.35); this.tone('sawtooth', 190, 105, 0.5, 0.07, 0.8); }
  cheer() { for (const f of [650, 900, 1300]) this.noise(f, 0.7, 0.16); }
  boo() { for (const [f, at] of [[196, 0], [165, 0.05], [147, 0.12]]) this.tone('sawtooth', f, f * 0.72, 0.8, 0.03, at); this.noise(330, 0.8, 0.35); } // a whole street of it
  splat(vol = 1) { this.noise(500, 0.1, 0.8 * vol); this.noise(1400, 0.16, 0.25 * vol); this.tone('sine', 170, 60, 0.12, 0.25 * vol); }
  tick() { this.tone('square', 330, 320, 0.05, 0.04); } // the menu cursor
  pick() { this.tone('square', 440, 440, 0.07, 0.05); this.tone('square', 660, 650, 0.12, 0.05, 0.07); }
  start() { this.tone('triangle', 330, 325, 0.3, 0.2); this.tone('triangle', 495, 490, 0.4, 0.2, 0.12); }
  beat(vol) { this.tone('sine', 75, 40, 0.12, vol); this.tone('sine', 60, 35, 0.12, vol * 0.7, 0.14); }
}
