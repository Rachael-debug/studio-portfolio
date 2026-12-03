/*
  All of the site's sound, synthesised live with the Web Audio API: no audio files to download or license.

  Room tone      soft filtered noise and a faint hum, always there while sound is on
  Birds          morning and afternoon, fewer towards sunset
  Crickets       evening and night
  Effects        lights flickering on, keyboard taps, camera whooshes, clicks, hover blips,
                 pinboard pops, clock ticks and a chime

  Browsers only allow audio after the visitor interacts, so nothing plays until enable() is called
  from a click (the "Enter with sound" button or the sound toggle).
*/

type Ambience = { birds: number; crickets: number };

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private amb: Ambience = { birds: 0, crickets: 0 };
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastHover = 0;
  on = false;

  /** Turn sound on. Must be called from a user gesture the first time. */
  async enable() {
    if (!this.ctx) this.build();
    if (this.ctx!.state === 'suspended') await this.ctx!.resume();
    this.on = true;
    this.fade(0.9, 0.8);
    if (!this.timer) this.timer = setInterval(() => this.ambienceTick(), 250);
  }

  disable() {
    this.on = false;
    this.fade(0, 0.4);
  }

  private build() {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    // brown noise: the raw material for room tone, whooshes and key clicks
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.5;
    }
    this.noise = buf;

    // room tone
    const room = ctx.createBufferSource();
    room.buffer = buf; room.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const rg = ctx.createGain(); rg.gain.value = 0.05;
    room.connect(lp).connect(rg).connect(this.master);
    room.start();
    const hum = ctx.createOscillator(); hum.frequency.value = 50;
    const hg = ctx.createGain(); hg.gain.value = 0.006;
    hum.connect(hg).connect(this.master);
    hum.start();

    // pause when the tab is hidden
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else if (this.on) this.ctx.resume();
    });
  }

  private fade(to: number, secs: number) {
    if (!this.ctx || !this.master) return;
    const g = this.master.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(to, t + secs);
  }

  private ready() { return this.on && this.ctx && this.master && this.ctx.state === 'running'; }

  /** Envelope helper: a gain node that rises to `peak` and decays over `len` seconds, starting at `at`. */
  private env(at: number, peak: number, attack: number, len: number) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    return g;
  }

  private noiseBurst(at: number, len: number, filter: BiquadFilterType, freq: number, peak: number, q = 1) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise; src.playbackRate.value = 3 + Math.random() * 2;
    const f = ctx.createBiquadFilter(); f.type = filter; f.frequency.value = freq; f.Q.value = q;
    const g = this.env(at, peak, 0.002, len);
    src.connect(f).connect(g).connect(this.master!);
    src.start(at, Math.random() * 3, len + 0.05);
  }

  private tone(at: number, freq: number, len: number, peak: number, type: OscillatorType = 'sine', glideTo?: number, pan = 0) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + len * 0.8);
    const g = this.env(at, peak, Math.min(0.01, len / 4), len);
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    o.connect(g).connect(p).connect(this.master!);
    o.start(at); o.stop(at + len + 0.05);
  }

  // ---------------------------------------------------------------- effects

  /** Switch clunk and a fluorescent-style buzz that flickers with the lights coming on. */
  lightsOn() {
    if (!this.ready()) return;
    const ctx = this.ctx!, t = ctx.currentTime;
    this.noiseBurst(t, 0.06, 'lowpass', 900, 0.5);
    this.tone(t, 90, 0.08, 0.25, 'triangle', 60);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 100;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    const g = ctx.createGain(); g.gain.value = 0;
    [[0, 0], [0.08, 0.05], [0.2, 0.005], [0.27, 0.06], [0.5, 0.01], [0.56, 0.04], [0.95, 0.015], [1.7, 0]].forEach(([dt, v]) => g.gain.linearRampToValueAtTime(v, t + dt));
    o.connect(lp).connect(g).connect(this.master!);
    o.start(t); o.stop(t + 1.8);
  }

  /** One keyboard key. */
  key(at?: number) {
    if (!this.ready()) return;
    const t = at ?? this.ctx!.currentTime;
    this.noiseBurst(t, 0.03, 'highpass', 1800 + Math.random() * 1200, 0.18 + Math.random() * 0.1);
    this.noiseBurst(t, 0.05, 'lowpass', 300, 0.25);
  }

  /** Keys timed to text appearing: `chars` keys, `perSecond` apart, starting `delay` seconds from now. */
  typing(chars: number, perSecond: number, delay = 0) {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime + delay;
    for (let i = 0; i < chars; i++) this.key(t + i / perSecond + (Math.random() - 0.5) * 0.02);
  }

  /** Air moving as the camera travels. */
  whoosh(len = 1.4) {
    if (!this.ready()) return;
    const ctx = this.ctx!, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = 1.5;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(250, t);
    bp.frequency.exponentialRampToValueAtTime(1300, t + len * 0.45);
    bp.frequency.exponentialRampToValueAtTime(350, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + len * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(bp).connect(g).connect(this.master!);
    src.start(t, Math.random() * 2, len + 0.1);
  }

  click() {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    this.tone(t, 1100, 0.05, 0.12, 'sine', 700);
    this.noiseBurst(t, 0.02, 'highpass', 3000, 0.08);
  }

  hover() {
    if (!this.ready()) return;
    const now = performance.now();
    if (now - this.lastHover < 120) return;
    this.lastHover = now;
    this.tone(this.ctx!.currentTime, 1500, 0.06, 0.035, 'sine', 1800);
  }

  /** Little pops as the pinboard pieces land, `count` of them `gap` seconds apart after `delay`. */
  pops(count: number, delay: number, gap: number) {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime + delay;
    for (let i = 0; i < count; i++) {
      this.tone(t + i * gap, 380 + i * 35, 0.09, 0.12, 'sine', 620 + i * 40, (i % 2 ? 0.2 : -0.2));
      this.noiseBurst(t + i * gap + 0.01, 0.03, 'bandpass', 2200, 0.06, 2);
    }
  }

  /** Clock ticking quickly through the day, then a soft chime. */
  timeLapse(secs: number) {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    let at = 0;
    while (at < secs) {
      const speed = Math.sin((at / secs) * Math.PI); // fastest in the middle, like the time-lapse
      this.noiseBurst(t + at, 0.02, 'bandpass', 3200, 0.12, 4);
      at += 0.32 - 0.24 * speed;
    }
    this.tone(t + secs, 880, 1.6, 0.12, 'sine');
    this.tone(t + secs + 0.02, 1320, 1.4, 0.07, 'sine');
  }

  // ---------------------------------------------------------------- ambience

  /** How much birdsong and how many crickets, from the time of day (0..1 each). */
  setAmbience(a: Ambience) { this.amb = a; }

  private ambienceTick() {
    if (!this.ready()) return;
    if (Math.random() < this.amb.birds * 0.09) this.bird();
    if (Math.random() < this.amb.crickets * 0.22) this.cricket();
  }

  private bird() {
    const t = this.ctx!.currentTime, pan = Math.random() * 0.8 + 0.1; // from the window side
    const base = 2600 + Math.random() * 1400, n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const at = t + i * (0.11 + Math.random() * 0.05);
      this.tone(at, base * (0.9 + Math.random() * 0.25), 0.09, 0.028, 'sine', base * (1.3 + Math.random() * 0.3), pan);
    }
  }

  private cricket() {
    const t = this.ctx!.currentTime, pan = Math.random() * 0.8 + 0.1;
    const f = 4300 + Math.random() * 500;
    for (let i = 0; i < 3; i++) this.tone(t + i * 0.045, f, 0.03, 0.012, 'sine', undefined, pan);
  }
}

export const sound = typeof window === 'undefined' ? (null as unknown as SoundEngine) : new SoundEngine();

/** Sound preference, remembered in this browser only. */
export const soundPref = {
  get(): boolean | null {
    try { const v = localStorage.getItem('studio-sound'); return v === null ? null : v === 'on'; } catch { return null; }
  },
  set(on: boolean) { try { localStorage.setItem('studio-sound', on ? 'on' : 'off'); } catch { /* private mode */ } },
};
