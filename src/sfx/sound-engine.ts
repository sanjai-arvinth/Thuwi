/**
 * SoundEngine — every sound is synthesized with the Web Audio API.
 * No audio files, no network: works offline and starts instantly.
 *
 * Browsers only allow audio after a user gesture, so the AudioContext is
 * created lazily on the first pointer/key event.
 */

type Wave = OscillatorType;

interface ToneOpts {
  freq: number;
  to?: number; // glide target frequency
  type?: Wave;
  at?: number; // seconds from now
  dur?: number; // seconds
  gain?: number;
  attack?: number;
  detune?: number;
  lowpass?: number;
}

const NOTE = {
  C4: 261.63, E4: 329.63, G4: 392.0, A4: 440.0,
  C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5, E6: 1318.51, G6: 1567.98, B6: 1975.53,
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private _muted = false;
  private _volume = 0.6;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window === "undefined") return;
    this._muted = localStorage.getItem("thuwi:muted") === "1";
    const v = Number(localStorage.getItem("thuwi:volume"));
    if (Number.isFinite(v) && v > 0) this._volume = Math.min(1, v);
    const unlock = () => {
      this.ensure();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
  }

  // ─── state ──────────────────────────────────────────────────────────────
  get muted() {
    return this._muted;
  }
  setMuted(m: boolean) {
    this._muted = m;
    localStorage.setItem("thuwi:muted", m ? "1" : "0");
    this.listeners.forEach((l) => l());
  }
  toggleMute() {
    this.setMuted(!this._muted);
    if (!this._muted) this.pop();
  }
  get volume() {
    return this._volume;
  }
  setVolume(v: number) {
    this._volume = Math.max(0, Math.min(1, v));
    localStorage.setItem("thuwi:volume", String(this._volume));
    if (this.master) this.master.gain.value = this._volume;
    this.listeners.forEach((l) => l());
  }
  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      // Gentle compressor keeps stacked sounds (arpeggio + coin) from clipping.
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master = this.ctx.createGain();
      this.master.gain.value = this._volume;
      this.master.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private ready() {
    if (this._muted) return null;
    return this.ensure();
  }

  // ─── primitives ─────────────────────────────────────────────────────────
  private tone(ctx: AudioContext, o: ToneOpts) {
    const t0 = ctx.currentTime + (o.at ?? 0);
    const dur = o.dur ?? 0.15;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type ?? "sine";
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    if (o.detune) osc.detune.value = o.detune;
    const peak = o.gain ?? 0.2;
    const attack = o.attack ?? 0.004;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node: AudioNode = osc;
    if (o.lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = o.lowpass;
      node.connect(f);
      node = f;
    }
    node.connect(g).connect(this.master!);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noise(
    ctx: AudioContext,
    o: { at?: number; dur: number; gain: number; type: BiquadFilterType; from: number; to?: number; q?: number; attack?: number },
  ) {
    const t0 = ctx.currentTime + (o.at ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.type;
    f.Q.value = o.q ?? 1;
    f.frequency.setValueAtTime(o.from, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + o.dur);
    const g = ctx.createGain();
    const attack = o.attack ?? 0.002;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + o.dur + 0.02);
  }

  // ─── sounds ─────────────────────────────────────────────────────────────

  /** Crisp mechanical click — UI taps, menu selections. */
  click() {
    const ctx = this.ready();
    if (!ctx) return;
    this.noise(ctx, { dur: 0.018, gain: 0.18, type: "highpass", from: 3500, q: 0.7 });
    this.tone(ctx, { freq: 2200, to: 900, dur: 0.03, gain: 0.07, type: "triangle" });
  }

  /** Bubbly pop — creating or checking off a task. */
  pop() {
    const ctx = this.ready();
    if (!ctx) return;
    this.noise(ctx, { dur: 0.012, gain: 0.12, type: "highpass", from: 4000 });
    this.tone(ctx, { freq: 420, to: 1100, dur: 0.08, gain: 0.22, type: "sine" });
    this.tone(ctx, { freq: 1600, dur: 0.05, gain: 0.04, type: "triangle", at: 0.01 });
  }

  /** Satisfying check-off: pop + bright tick. */
  check() {
    const ctx = this.ready();
    if (!ctx) return;
    this.tone(ctx, { freq: 600, to: 1250, dur: 0.07, gain: 0.2 });
    this.tone(ctx, { freq: NOTE.E6, dur: 0.18, gain: 0.06, type: "triangle", at: 0.045 });
  }

  /** Soft un-check. */
  uncheck() {
    const ctx = this.ready();
    if (!ctx) return;
    this.tone(ctx, { freq: 900, to: 420, dur: 0.09, gain: 0.12 });
  }

  /** Glassy two-partial chime — timer start. */
  chimeStart() {
    const ctx = this.ready();
    if (!ctx) return;
    // woody knock
    this.noise(ctx, { dur: 0.05, gain: 0.12, type: "bandpass", from: 900, q: 6 });
    this.tone(ctx, { freq: NOTE.A5, dur: 0.9, gain: 0.12, attack: 0.006 });
    this.tone(ctx, { freq: NOTE.E6, dur: 0.7, gain: 0.08, attack: 0.006, at: 0.06 });
    this.tone(ctx, { freq: NOTE.A5 * 2.76, dur: 0.25, gain: 0.02, at: 0.06 }); // inharmonic glass shimmer
  }

  /** Descending soft chime — timer pause / stop. */
  chimePause() {
    const ctx = this.ready();
    if (!ctx) return;
    this.noise(ctx, { dur: 0.04, gain: 0.08, type: "bandpass", from: 700, q: 6 });
    this.tone(ctx, { freq: NOTE.E6, dur: 0.45, gain: 0.08 });
    this.tone(ctx, { freq: NOTE.A5, dur: 0.6, gain: 0.1, at: 0.08 });
  }

  /** Bell for pomodoro phase change. */
  bell() {
    const ctx = this.ready();
    if (!ctx) return;
    [NOTE.C6, NOTE.G6].forEach((f, i) => this.tone(ctx, { freq: f, dur: 1.4, gain: 0.1, at: i * 0.18 }));
    this.tone(ctx, { freq: NOTE.C6 * 2.4, dur: 0.4, gain: 0.02 });
  }

  /** Coin clink — XP/gold earned, rewards redeemed. */
  coin() {
    const ctx = this.ready();
    if (!ctx) return;
    this.tone(ctx, { freq: NOTE.B5, dur: 0.08, gain: 0.07, type: "square", lowpass: 5000 });
    this.tone(ctx, { freq: NOTE.E6, dur: 0.38, gain: 0.07, type: "square", lowpass: 6000, at: 0.075 });
    this.tone(ctx, { freq: NOTE.E6 * 2, dur: 0.2, gain: 0.02, at: 0.08 });
  }

  /** Purchase — a few coins tumbling. */
  spend() {
    const ctx = this.ready();
    if (!ctx) return;
    [0, 0.06, 0.12].forEach((at, i) =>
      this.tone(ctx, { freq: NOTE.E6 - i * 120, dur: 0.12, gain: 0.05, type: "square", lowpass: 5000, at }),
    );
    this.tone(ctx, { freq: NOTE.G5, dur: 0.5, gain: 0.07, at: 0.2 });
  }

  /** Airy completion swoosh — dragging an issue to Done. */
  swoosh() {
    const ctx = this.ready();
    if (!ctx) return;
    this.noise(ctx, { dur: 0.38, gain: 0.16, type: "bandpass", from: 350, to: 3200, q: 1.4, attack: 0.12 });
    this.tone(ctx, { freq: NOTE.C6, dur: 0.35, gain: 0.04, at: 0.22 });
  }

  /** Ascending arpeggio fanfare — level up. */
  levelUp() {
    const ctx = this.ready();
    if (!ctx) return;
    const seq = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6];
    seq.forEach((f, i) => {
      this.tone(ctx, { freq: f, dur: 0.22, gain: 0.1, type: "triangle", at: i * 0.085 });
      this.tone(ctx, { freq: f, dur: 0.18, gain: 0.03, type: "square", lowpass: 3000, at: i * 0.085 });
    });
    const end = seq.length * 0.085;
    [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f) =>
      this.tone(ctx, { freq: f, dur: 1.1, gain: 0.06, type: "triangle", at: end, attack: 0.02, detune: 4 }),
    );
    this.noise(ctx, { dur: 0.8, gain: 0.03, type: "highpass", from: 6000, at: end, attack: 0.05 });
  }

  /** Short brass-ish fanfare — streak milestone. */
  streak() {
    const ctx = this.ready();
    if (!ctx) return;
    const seq: [number, number, number][] = [
      [NOTE.G4, 0, 0.12],
      [NOTE.C5, 0.12, 0.12],
      [NOTE.E5, 0.24, 0.12],
      [NOTE.G5, 0.36, 0.5],
    ];
    seq.forEach(([f, at, dur]) => {
      this.tone(ctx, { freq: f, dur, gain: 0.07, type: "sawtooth", lowpass: 2200, at, attack: 0.015 });
      this.tone(ctx, { freq: f * 2, dur, gain: 0.03, type: "triangle", at });
    });
  }

  /** Sparkle — critical hit. */
  crit() {
    const ctx = this.ready();
    if (!ctx) return;
    [NOTE.E6, NOTE.G6, NOTE.B6, NOTE.E6 * 2, NOTE.G6 * 2].forEach((f, i) =>
      this.tone(ctx, { freq: f, dur: 0.16, gain: 0.05, at: i * 0.045 }),
    );
  }

  /** Low thud — negative habit, HP damage. */
  hurt() {
    const ctx = this.ready();
    if (!ctx) return;
    this.tone(ctx, { freq: 220, to: 70, dur: 0.22, gain: 0.25 });
    this.noise(ctx, { dur: 0.08, gain: 0.08, type: "lowpass", from: 600 });
  }

  // ─── rank fanfares (original compositions) ──────────────────────────────

  /** Equal-temperament note: semitones from A4. */
  private n(semi: number) {
    return 440 * Math.pow(2, semi / 12);
  }

  /** Two detuned saws through a low-pass — a fat 80s synth-brass voice. */
  private brass(ctx: AudioContext, freq: number, at: number, dur: number, gain = 0.05, cutoff = 2600) {
    for (const d of [-9, 9]) this.tone(ctx, { freq, at, dur, gain, type: "sawtooth", detune: d, lowpass: cutoff, attack: 0.012 });
  }

  private kick(ctx: AudioContext, at: number, gain = 0.5) {
    this.tone(ctx, { freq: 150, to: 42, at, dur: 0.22, gain, type: "sine" });
  }

  private snare(ctx: AudioContext, at: number, gain = 0.16, dur = 0.16) {
    this.noise(ctx, { at, dur, gain, type: "bandpass", from: 1800, q: 0.8 });
    this.tone(ctx, { freq: 210, to: 160, at, dur: 0.08, gain: gain * 0.6, type: "triangle" });
  }

  /** Rank up inside a league — neon synthwave stab sequence, ~2.4 s. */
  rankUp() {
    const ctx = this.ready();
    if (!ctx) return;
    const s = 0.15; // step
    // i – VI – VII – I in A minor → A major lift
    const chords: [number[], number][] = [
      [[-12, -9, -5], 0],
      [[-16, -12, -9], 2],
      [[-14, -10, -7], 4],
      [[-12, -8, -5, 0], 6],
    ];
    chords.forEach(([notes, step], i) => {
      const at = step * s;
      const dur = i === chords.length - 1 ? 1.5 : s * 1.6;
      notes.forEach((semi) => this.brass(ctx, this.n(semi), at, dur, i === chords.length - 1 ? 0.045 : 0.04, i === 3 ? 3400 : 2200));
      this.tone(ctx, { freq: this.n(notes[0] - 12), at, dur: dur * 0.9, gain: 0.12, type: "triangle" });
      this.snare(ctx, at + s, 0.1, 0.22); // big gated snare on the off-beat
    });
    // sparkling arpeggio on top of the final chord
    [0, 4, 7, 12, 16].forEach((semi, i) => this.tone(ctx, { freq: this.n(semi + 12), at: 6 * s + 0.08 + i * 0.07, dur: 0.5, gain: 0.04, type: "square", lowpass: 4200 }));
    this.noise(ctx, { at: 6 * s, dur: 1.2, gain: 0.03, type: "highpass", from: 7000, attack: 0.05 });
  }

  /** New league — a longer, funkier victory groove with a big final hit, ~3.6 s. */
  leagueUp() {
    const ctx = this.ready();
    if (!ctx) return;
    const b = 0.19; // eighth note
    // drums: two bars of kick / snare / hats
    for (let i = 0; i < 12; i++) {
      const at = i * b;
      if (i % 4 === 0 || i === 6) this.kick(ctx, at);
      if (i % 4 === 2) this.snare(ctx, at);
      this.noise(ctx, { at, dur: 0.04, gain: 0.04, type: "highpass", from: 8000 });
    }
    // syncopated bass in D
    const bass: [number, number, number][] = [
      [-19, 0, 0.3], [-19, 1.5, 0.15], [-12, 2, 0.2], [-14, 3, 0.2],
      [-17, 4, 0.3], [-17, 5.5, 0.15], [-10, 6, 0.2], [-12, 7, 0.3],
      [-19, 8, 0.25], [-7, 10, 0.25],
    ];
    bass.forEach(([semi, step, dur]) => this.tone(ctx, { freq: this.n(semi - 12), at: step * b, dur, gain: 0.16, type: "square", lowpass: 700 }));
    // brass stabs answering the bass
    const stabs: [number[], number][] = [
      [[-7, -3, 0], 1],
      [[-7, -3, 0], 3],
      [[-5, -2, 2], 5],
      [[-3, 0, 4], 7],
      [[-2, 2, 5], 9],
    ];
    stabs.forEach(([notes, step]) => notes.forEach((semi) => this.brass(ctx, this.n(semi), step * b, 0.16, 0.035, 2800)));
    // final hit: big D major chord, cymbal swell, bell shimmer
    const end = 12 * b;
    this.kick(ctx, end, 0.6);
    [-19, -7, -3, 0, 5, 9].forEach((semi) => this.brass(ctx, this.n(semi), end, 1.7, 0.035, 3800));
    this.noise(ctx, { at: end - 0.4, dur: 2, gain: 0.06, type: "highpass", from: 5000, attack: 0.4 });
    [9, 14, 17, 21].forEach((semi, i) => this.tone(ctx, { freq: this.n(semi), at: end + 0.05 + i * 0.09, dur: 1.2, gain: 0.035, type: "triangle" }));
  }

  /** Play an uploaded sound file at the current volume. Returns the element, or null when muted. */
  playFile(url: string): HTMLAudioElement | null {
    if (this._muted || typeof window === "undefined") return null;
    const a = new Audio(url);
    a.volume = this._volume;
    void a.play().catch(() => {});
    return a;
  }

  /** Error / not enough gold. */
  error() {
    const ctx = this.ready();
    if (!ctx) return;
    this.tone(ctx, { freq: 330, dur: 0.09, gain: 0.08, type: "square", lowpass: 1500 });
    this.tone(ctx, { freq: 247, dur: 0.14, gain: 0.08, type: "square", lowpass: 1500, at: 0.1 });
  }
}

let instance: SoundEngine | null = null;

/** Lazily-constructed singleton (safe to import in server components). */
export function sfx(): SoundEngine {
  if (!instance) instance = new SoundEngine();
  return instance;
}

export type { SoundEngine };
