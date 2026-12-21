/**
 * Groovebox's audio. `buildGraph` wires the four machines, the hold-to-play
 * effects and the master into any audio context, so the live instrument and
 * the WAV export (an OfflineAudioContext) play the same notes through the
 * same nodes. `scheduleStep` plays one step of a pattern at a time.
 *
 * Timing follows the "two clocks" pattern: a timer in a worker wakes every
 * 25 ms and schedules every step due in the next 100 ms on the audio clock.
 * The screen reads the audio clock to light the step that is sounding.
 */
import { DEVICES, ROOT_NOTE, STEPS, knobMap, semitone, type DeviceId, type Song } from "./song";

export const FX = ["stutter", "tape", "sweep", "crush", "echo", "wash", "octave", "slow"] as const;
export type FxId = (typeof FX)[number];
export const FX_LABELS: Record<FxId, string> = {
  stutter: "Stutter",
  tape: "Tape stop",
  sweep: "Sweep",
  crush: "Crush",
  echo: "Echo",
  wash: "Wash",
  octave: "Octave",
  slow: "Slow",
};

const LOOKAHEAD = 0.1;
const TICK_MS = 25;
const MAX_VOICES = 32;

interface Voice {
  vca: GainNode;
  sources: AudioScheduledSourceNode[];
  end: number;
}

interface Bus {
  input: GainNode;
  pre: GainNode;
  post: GainNode;
  tone: BiquadFilterNode;
  out: GainNode;
}

export interface Graph {
  ctx: BaseAudioContext;
  buses: Record<DeviceId, Bus>;
  master: GainNode;
  analyser?: AnalyserNode;
  tap?: MediaStreamAudioDestinationNode;
  fx: FxNodes;
  voices: Voice[];
  bassVoice: Voice | null;
  sample: AudioBuffer | null;
}

interface FxNodes {
  dry: GainNode;
  loopIn: GainNode;
  loop: DelayNode;
  loopFb: GainNode;
  loopWet: GainNode;
  crushDry: GainNode;
  crushWet: GainNode;
  sweep: BiquadFilterNode;
  tape: DelayNode;
  tapeGain: GainNode;
  echoSend: GainNode;
  echo: DelayNode;
  washSend: GainNode;
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ctx: BaseAudioContext) {
  let b = noiseCache.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, b);
  }
  return b;
}

function curve(n: number, f: (x: number) => number) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = f((i / (n - 1)) * 2 - 1);
  return c;
}
const SOFT_CLIP = curve(2048, (x) => Math.tanh(x * 1.5) / Math.tanh(1.5));
const CRUSH = curve(2048, (x) => Math.round(x * 7) / 7);

function impulse(ctx: BaseAudioContext, seconds: number) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6;
  }
  return b;
}

export function buildGraph(ctx: BaseAudioContext, opts: { live: boolean }): Graph {
  const g = (v = 1) => {
    const n = ctx.createGain();
    n.gain.value = v;
    return n;
  };
  const mix = g(0.9);
  const buses = {} as Record<DeviceId, Bus>;
  for (const d of DEVICES) {
    const input = g(d === "drum" ? 0.9 : d === "bass" ? 0.75 : d === "synth" ? 0.42 : 0.7);
    const pre = g(1);
    const shaper = ctx.createWaveShaper();
    shaper.curve = SOFT_CLIP;
    shaper.oversample = "2x";
    const post = g(1);
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 18000;
    tone.Q.value = 0.5;
    const out = g(1);
    input.connect(pre).connect(shaper).connect(post).connect(tone).connect(out).connect(mix);
    buses[d] = { input, pre, post, tone, out };
  }

  // Effects, in order: stutter loop → crush → sweep filter → tape stop → master.
  const dry = g(1),
    loopIn = g(1),
    loop = ctx.createDelay(1),
    loopFb = g(0),
    loopWet = g(0);
  mix.connect(dry);
  mix.connect(loopIn).connect(loop);
  loop.connect(loopFb).connect(loop);
  loop.connect(loopWet);
  const crushIn = g(1);
  dry.connect(crushIn);
  loopWet.connect(crushIn);
  const crushDry = g(1),
    crushWet = g(0),
    crusher = ctx.createWaveShaper();
  crusher.curve = CRUSH;
  crushIn.connect(crushDry);
  crushIn.connect(crusher).connect(crushWet);
  const sweep = ctx.createBiquadFilter();
  sweep.type = "lowpass";
  sweep.frequency.value = 20000;
  sweep.Q.value = 0.7;
  crushDry.connect(sweep);
  crushWet.connect(sweep);
  const tape = ctx.createDelay(1);
  tape.delayTime.value = 0;
  const tapeGain = g(1);
  sweep.connect(tape).connect(tapeGain);

  const master = g(0.7);
  tapeGain.connect(master);
  const echoSend = g(0),
    echo = ctx.createDelay(2),
    echoFb = g(0.5),
    echoTone = ctx.createBiquadFilter();
  echoTone.type = "lowpass";
  echoTone.frequency.value = 3500;
  tapeGain.connect(echoSend).connect(echo).connect(echoTone).connect(echoFb).connect(echo);
  echoTone.connect(master);
  const washSend = g(0.1),
    verb = ctx.createConvolver();
  verb.buffer = impulse(ctx, 2.6);
  tapeGain.connect(washSend).connect(verb).connect(master);

  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -14;
  glue.ratio.value = 3;
  glue.attack.value = 0.01;
  glue.release.value = 0.2;
  master.connect(glue).connect(ctx.destination);

  const graph: Graph = {
    ctx,
    buses,
    master,
    fx: { dry, loopIn, loop, loopFb, loopWet, crushDry, crushWet, sweep, tape, tapeGain, echoSend, echo, washSend },
    voices: [],
    bassVoice: null,
    sample: null,
  };
  if (opts.live && ctx instanceof AudioContext) {
    graph.analyser = ctx.createAnalyser();
    graph.analyser.fftSize = 2048;
    glue.connect(graph.analyser);
    graph.tap = ctx.createMediaStreamDestination();
    glue.connect(graph.tap);
  }
  return graph;
}

/* Voices. Each makes its own VCA so the oldest can be cut when too many sound. */
function voice(g: Graph, bus: AudioNode, t: number, end: number, sources: AudioScheduledSourceNode[], vca: GainNode) {
  vca.connect(bus);
  for (const s of sources) {
    s.start(t);
    s.stop(end + 0.05);
  }
  const v: Voice = { vca, sources, end };
  if (g.voices.length) g.voices = g.voices.filter((x) => x.end > g.ctx.currentTime);
  g.voices.push(v);
  if (g.ctx instanceof AudioContext && g.voices.length > MAX_VOICES) cut(g, g.voices.shift()!, t);
  return v;
}
function cut(g: Graph, v: Voice, t: number) {
  const at = Math.max(t, g.ctx.currentTime);
  v.vca.gain.cancelScheduledValues(at);
  v.vca.gain.setTargetAtTime(0, at, 0.008);
  for (const s of v.sources)
    try {
      s.stop(at + 0.06);
    } catch {}
  v.end = at;
}

function env(p: AudioParam, t: number, peak: number, attack: number, decay: number) {
  p.setValueAtTime(0.0001, t);
  p.exponentialRampToValueAtTime(peak, t + attack);
  p.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
function osc(ctx: BaseAudioContext, type: OscillatorType, f: number) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = f;
  return o;
}
function noiseSrc(ctx: BaseAudioContext) {
  const n = ctx.createBufferSource();
  n.buffer = noise(ctx);
  n.loop = true;
  n.loopStart = Math.random() * 0.5;
  return n;
}
function filter(ctx: BaseAudioContext, type: BiquadFilterType, f: number, q = 0.7) {
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}

function drum(g: Graph, t: number, pad: number, k: number[]) {
  const { ctx } = g,
    bus = g.buses.drum.input;
  const tune = knobMap.drum[0](k[0]),
    dec = knobMap.drum[1](k[1]);
  const vca = ctx.createGain();
  vca.gain.value = 0;
  const parts: AudioScheduledSourceNode[] = [];
  // A tone part: an oscillator with a pitch drop and its own envelope.
  const tone = (type: OscillatorType, f0: number, f1: number, drop: number, peak: number, d: number) => {
    const o = osc(ctx, type, f0 * tune),
      a = ctx.createGain();
    o.frequency.setValueAtTime(f0 * tune, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * tune), t + drop);
    env(a.gain, t, peak, 0.002, d * dec);
    o.connect(a).connect(vca);
    parts.push(o);
    return t + d * dec + 0.01;
  };
  const hiss = (type: BiquadFilterType, f: number, q: number, peak: number, d: number, at = t, attack = 0.001) => {
    const n = noiseSrc(ctx),
      a = ctx.createGain();
    env(a.gain, at, peak, attack, d * dec);
    n.connect(filter(ctx, type, f * tune, q)).connect(a).connect(vca);
    parts.push(n);
    return at + d * dec + 0.01;
  };
  vca.gain.setValueAtTime(1, t);
  let end = t;
  const at = (x: number) => (end = Math.max(end, x));
  switch (pad) {
    case 0: at(tone("sine", 165, 46, 0.09, 1, 0.42)); at(hiss("highpass", 3000, 0.7, 0.08, 0.008)); break;
    case 1: at(hiss("bandpass", 1800, 0.8, 0.55, 0.18)); at(tone("triangle", 200, 165, 0.05, 0.5, 0.11)); break;
    case 2: for (const o of [0, 0.011, 0.022]) at(hiss("bandpass", 1150, 1.3, 0.7, 0.012, t + o)); at(hiss("bandpass", 1150, 1.1, 0.5, 0.17, t + 0.03)); break;
    case 3: at(hiss("highpass", 7600, 0.8, 0.32, 0.05)); break;
    case 4: at(hiss("highpass", 7000, 0.7, 0.28, 0.38)); break;
    case 5: at(tone("triangle", 1700, 1650, 0.01, 0.45, 0.035)); at(hiss("highpass", 3000, 0.7, 0.25, 0.012)); break;
    case 6: at(hiss("bandpass", 6200, 2, 0.35, 0.09, t, 0.018)); break;
    case 7: at(tone("square", 540, 540, 0.01, 0.16, 0.26)); at(tone("square", 800, 800, 0.01, 0.16, 0.26)); break;
    case 8: at(tone("sine", 115, 78, 0.12, 0.8, 0.36)); break;
    case 9: at(tone("sine", 165, 112, 0.12, 0.8, 0.32)); break;
    case 10: at(tone("sine", 240, 165, 0.12, 0.8, 0.28)); break;
    case 11: at(tone("sine", 2450, 2400, 0.01, 0.5, 0.05)); break;
    case 12: at(tone("sine", 110, 52, 0.05, 1, 1.4)); break;
    case 13: at(hiss("highpass", 4200, 0.6, 0.3, 1.2)); at(hiss("bandpass", 9000, 1, 0.18, 0.7)); break;
    case 14: at(tone("sine", 1900, 85, 0.13, 0.55, 0.16)); break;
    case 15: at(tone("square", 1250, 1250, 0.01, 0.16, 0.06)); break;
  }
  voice(g, bus, t, end, parts, vca);
}

function bass(g: Graph, t: number, semi: number, k: number[], stepDur: number) {
  const { ctx } = g;
  const f = 440 * 2 ** ((ROOT_NOTE.bass + semi - 69) / 12);
  const cutoff = knobMap.bass[0](k[0]),
    squelch = knobMap.bass[1](k[1]),
    decay = knobMap.bass[2](k[2]);
  if (g.bassVoice && g.bassVoice.end > t) cut(g, g.bassVoice, t);
  const vca = ctx.createGain();
  const saw = osc(ctx, "sawtooth", f),
    sub = osc(ctx, "square", f / 2),
    subGain = ctx.createGain();
  subGain.gain.value = 0.35;
  const lp = filter(ctx, "lowpass", cutoff, 0.7 + squelch * 16);
  const peak = Math.min(16000, cutoff * (1.5 + squelch * 8));
  lp.frequency.setValueAtTime(peak, t);
  lp.frequency.exponentialRampToValueAtTime(cutoff, t + Math.max(0.04, decay * 0.7));
  const len = Math.max(decay, stepDur * 0.9);
  vca.gain.setValueAtTime(0.0001, t);
  vca.gain.exponentialRampToValueAtTime(0.9, t + 0.004);
  vca.gain.setTargetAtTime(0.0001, t + 0.004, len / 3);
  saw.connect(lp);
  sub.connect(subGain).connect(lp);
  lp.connect(vca);
  g.bassVoice = voice(g, g.buses.bass.input, t, t + len * 2, [saw, sub], vca);
}

function synth(g: Graph, t: number, semi: number, k: number[], stepDur: number) {
  const { ctx } = g;
  const f = 440 * 2 ** ((ROOT_NOTE.synth + semi - 69) / 12);
  const shape = knobMap.synth[0](k[0]),
    bright = knobMap.synth[1](k[1]),
    rel = knobMap.synth[2](k[2]),
    width = knobMap.synth[3](k[3]);
  const vca = ctx.createGain();
  const lp = filter(ctx, "lowpass", bright, 1.2);
  lp.frequency.setValueAtTime(Math.min(16000, bright * 2.2), t);
  lp.frequency.exponentialRampToValueAtTime(bright, t + 0.12);
  const sources: AudioScheduledSourceNode[] = [];
  for (const side of [-1, 1]) {
    const pan = ctx.createStereoPanner();
    pan.pan.value = side * width * 0.8;
    const detune = side * width * 18;
    for (const [type, level] of [["triangle", 1 - shape], ["sawtooth", shape * 0.7]] as const) {
      if (level < 0.01) continue;
      const o = osc(ctx, type, f),
        a = ctx.createGain();
      o.detune.value = detune;
      a.gain.value = level * 0.5;
      o.connect(a).connect(pan);
      sources.push(o);
    }
    pan.connect(lp);
  }
  lp.connect(vca);
  const hold = stepDur * 0.8;
  vca.gain.setValueAtTime(0.0001, t);
  vca.gain.exponentialRampToValueAtTime(0.8, t + 0.008);
  vca.gain.setValueAtTime(0.8, t + hold);
  vca.gain.setTargetAtTime(0.0001, t + hold, rel / 3);
  voice(g, g.buses.synth.input, t, t + hold + rel * 2, sources, vca);
}

function sampler(g: Graph, t: number, semi: number, k: number[]) {
  const { ctx } = g;
  if (!g.sample) return;
  const pitch = knobMap.sampler[0](k[0]),
    start = knobMap.sampler[1](k[1]) * g.sample.duration,
    len = knobMap.sampler[2](k[2]),
    tone = knobMap.sampler[3](k[3]);
  const src = ctx.createBufferSource();
  src.buffer = g.sample;
  src.playbackRate.value = 2 ** ((semi + pitch) / 12);
  const vca = ctx.createGain();
  const lp = filter(ctx, "lowpass", tone, 0.6);
  const play = Math.min(len, (g.sample.duration - start) / src.playbackRate.value);
  vca.gain.setValueAtTime(0.0001, t);
  vca.gain.exponentialRampToValueAtTime(1, t + 0.004);
  vca.gain.setValueAtTime(1, t + Math.max(0.005, play - 0.03));
  vca.gain.linearRampToValueAtTime(0, t + play);
  src.connect(lp).connect(vca);
  vca.connect(g.buses.sampler.input);
  src.start(t, start);
  src.stop(t + play + 0.02);
  g.voices.push({ vca, sources: [src], end: t + play });
}

/** The values a machine's knobs have at a step: the song's, or the step's locks. */
export function knobsAt(song: Song, pattern: number, device: DeviceId, step: number) {
  const base = song.knobs[device];
  const lock = song.patterns[pattern]?.[device].l[String(step)];
  return lock ? base.map((v, i) => lock[i] ?? v) : base;
}

/** Bus-wide knobs (drive, tone) follow the step: set them on the audio clock. */
function busAt(g: Graph, device: DeviceId, k: number[], t: number) {
  const b = g.buses[device];
  let drive = 1,
    tone = 18000;
  if (device === "drum") {
    tone = knobMap.drum[2](k[2]);
    drive = knobMap.drum[3](k[3]);
  } else if (device === "bass") drive = knobMap.bass[3](k[3]);
  else if (device === "sampler") tone = 18000;
  b.pre.gain.setTargetAtTime(drive, t, 0.004);
  b.post.gain.setTargetAtTime(1 / drive ** 0.55, t, 0.004);
  b.tone.frequency.setTargetAtTime(tone, t, 0.004);
}

export interface PlayOpts {
  octave?: boolean;
}

/** One pad, now or at time t, with the given knob values. */
export function playPad(g: Graph, song: Song, device: DeviceId, pad: number, t: number, k: number[], stepDur: number, opts: PlayOpts = {}) {
  const semi = semitone(song.mood, pad) + (opts.octave && device !== "drum" ? 12 : 0);
  if (device === "drum") drum(g, t, pad, k);
  else if (device === "bass") bass(g, t, semi, k, stepDur);
  else if (device === "synth") synth(g, t, semi, k, stepDur);
  else sampler(g, t, semi, k);
}

/** Every machine's notes at one step of a pattern. Returns the machines that played. */
export function scheduleStep(g: Graph, song: Song, pattern: number, step: number, t: number, stepDur: number, opts: PlayOpts = {}) {
  const played: DeviceId[] = [];
  const pat = song.patterns[pattern];
  for (const d of DEVICES) {
    const k = knobsAt(song, pattern, d, step);
    busAt(g, d, k, t);
    g.buses[d].out.gain.setTargetAtTime(song.mute[d] ? 0 : 1, t, 0.005);
    const v = pat[d].s[step];
    if (!v || song.mute[d]) continue;
    if (d === "drum") {
      for (let p = 0; p < 16; p++) if (v & (1 << p)) playPad(g, song, d, p, t, k, stepDur, opts);
    } else playPad(g, song, d, v - 1, t, k, stepDur, opts);
    played.push(d);
  }
  return played;
}

export const stepSeconds = (bpm: number) => 60 / bpm / 4;

/** A short chord stab, made offline, so the sampler has a sound before you record one. */
export async function factorySample(sampleRate: number): Promise<AudioBuffer> {
  const len = 1.1;
  const ctx = new OfflineAudioContext(1, Math.ceil(sampleRate * len), sampleRate);
  const out = ctx.createGain();
  out.gain.value = 0.22;
  const lp = filter(ctx, "lowpass", 3200, 2);
  lp.frequency.setValueAtTime(5200, 0);
  lp.frequency.exponentialRampToValueAtTime(700, 0.6);
  lp.connect(out).connect(ctx.destination);
  for (const semi of [0, 4, 7, 11, 14]) {
    for (const det of [-7, 7]) {
      const o = osc(ctx, "sawtooth", 261.63 * 2 ** (semi / 12)),
        a = ctx.createGain();
      o.detune.value = det;
      env(a.gain, 0, 0.5, 0.004, 0.9);
      o.connect(a).connect(lp);
      o.start(0);
      o.stop(len);
    }
  }
  return ctx.startRendering();
}

/* The live instrument: one AudioContext, the graph, and the clock. */
type StepListener = (e: { step: number; pattern: number; time: number; played: DeviceId[] }) => void;

export class Live {
  ctx: AudioContext;
  graph: Graph;
  playing = false;
  private getSong: () => Song;
  private step = 0;
  private bar = 0;
  private chainPos = 0;
  private barPattern = 0;
  private next = 0;
  private queue: { step: number; pattern: number; time: number; played: DeviceId[] }[] = [];
  private clock: Worker | null = null;
  private interval = 0;
  private held = new Set<FxId>();
  skipOnce = new Set<string>();
  onStep: StepListener | null = null;

  constructor(getSong: () => Song) {
    this.getSong = getSong;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctor({ latencyHint: "interactive" });
    this.graph = buildGraph(this.ctx, { live: true });
    this.graph.master.gain.value = (getSong().vol / 100) ** 2;
    try {
      const src = `let t=0;onmessage=e=>{clearInterval(t);if(e.data)t=setInterval(()=>postMessage(0),${TICK_MS})}`;
      this.clock = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
      this.clock.onmessage = () => this.tick();
    } catch {
      this.clock = null;
    }
  }

  /** Call inside a tap or key press: browsers only start audio from one. */
  unlock() {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = "playback";
    if (this.ctx.state !== "running") void this.ctx.resume();
  }

  get stepDur() {
    return stepSeconds(this.getSong().bpm) * (this.held.has("slow") ? 2 : 1);
  }

  start() {
    this.unlock();
    if (this.playing) return;
    this.playing = true;
    this.step = 0;
    this.bar = 0;
    this.chainPos = 0;
    this.barPattern = this.getSong().chain[0] ?? 0;
    this.next = this.ctx.currentTime + 0.06;
    this.queue = [];
    this.tick();
    if (this.clock) this.clock.postMessage(1);
    else this.interval = window.setInterval(() => this.tick(), TICK_MS);
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    if (this.clock) this.clock.postMessage(0);
    clearInterval(this.interval);
    this.queue = [];
    const now = this.ctx.currentTime;
    for (const v of this.graph.voices) if (v.end > now) cut(this.graph, v, now);
    this.graph.voices = [];
  }

  private tick() {
    if (!this.playing) return;
    const song = this.getSong();
    // A tab in the background can fall behind; skip ahead instead of rushing.
    if (this.next < this.ctx.currentTime - 0.2) this.next = this.ctx.currentTime + 0.02;
    while (this.next < this.ctx.currentTime + LOOKAHEAD) {
      if (this.step === 0) {
        const chain = song.chain.length ? song.chain : [0];
        this.chainPos = this.bar === 0 ? 0 : (this.chainPos + 1) % chain.length;
        this.barPattern = chain[this.chainPos] ?? 0;
      }
      const key = `${this.barPattern}:${this.step}`;
      let played: DeviceId[] = [];
      if (!this.skipOnce.delete(key))
        played = scheduleStep(this.graph, song, this.barPattern, this.step, this.next, this.stepDur, { octave: this.held.has("octave") });
      this.queue.push({ step: this.step, pattern: this.barPattern, time: this.next, played });
      this.next += this.stepDur;
      this.step = (this.step + 1) % STEPS;
      if (this.step === 0) this.bar++;
    }
  }

  /** Steps whose time has come, for the screen. Late ones are dropped. */
  due() {
    const now = this.ctx.currentTime - (this.ctx.outputLatency || this.ctx.baseLatency || 0);
    let last = null;
    while (this.queue.length && this.queue[0].time <= now) {
      const e = this.queue.shift()!;
      if (now - e.time < 0.25) last = e;
    }
    return last;
  }

  /** Where a hit at time t lands: the nearest step of the pattern now playing. */
  stepAt(t: number) {
    const ahead = Math.round((this.next - t) / this.stepDur);
    const step = (((this.step - ahead) % STEPS) + STEPS) % STEPS;
    return { step, pattern: this.barPattern, future: ahead <= 0 };
  }

  get playingPattern() {
    return this.barPattern;
  }

  hit(device: DeviceId, pad: number, k: number[]) {
    this.unlock();
    const t = this.ctx.currentTime + 0.005;
    const song = this.getSong();
    if (song.mute[device]) return;
    busAt(this.graph, device, k, t);
    playPad(this.graph, song, device, pad, t, k, this.stepDur, { octave: this.held.has("octave") });
  }

  setVolume(v: number) {
    this.graph.master.gain.setTargetAtTime((v / 100) ** 2, this.ctx.currentTime, 0.02);
  }

  setMute(device: DeviceId, muted: boolean) {
    this.graph.buses[device].out.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.01);
  }

  /** A hold-to-play effect, on while held. */
  fx(id: FxId, on: boolean) {
    if (on === this.held.has(id)) return;
    if (on) this.held.add(id);
    else this.held.delete(id);
    const f = this.graph.fx,
      now = this.ctx.currentTime;
    const to = (p: AudioParam, v: number, tc = 0.01) => {
      p.cancelScheduledValues(now);
      p.setTargetAtTime(v, now, tc);
    };
    switch (id) {
      case "stutter": {
        const slice = this.stepDur;
        if (on) {
          f.loop.delayTime.setValueAtTime(slice, now);
          to(f.loopIn.gain, 0, 0.002);
          to(f.loopFb.gain, 1, 0.002);
          to(f.loopWet.gain, 1, 0.003);
          to(f.dry.gain, 0, 0.003);
        } else {
          to(f.loopIn.gain, 1, 0.002);
          to(f.loopFb.gain, 0, 0.002);
          to(f.loopWet.gain, 0, 0.004);
          to(f.dry.gain, 1, 0.004);
        }
        break;
      }
      case "tape": {
        const p = f.tape.delayTime;
        p.cancelScheduledValues(now);
        if (on) {
          // Delay that grows as t²: the pitch falls from normal to a stop over T.
          const T = 0.9,
            n = 64,
            c = new Float32Array(n);
          for (let i = 0; i < n; i++) c[i] = ((i / (n - 1)) * T) ** 2 / (2 * T);
          p.setValueCurveAtTime(c, now, T);
          to(f.tapeGain.gain, 1);
          f.tapeGain.gain.setTargetAtTime(0, now + T * 0.8, 0.05);
        } else {
          f.tapeGain.gain.cancelScheduledValues(now);
          f.tapeGain.gain.setTargetAtTime(0, now, 0.004);
          p.setValueAtTime(0, now + 0.03);
          f.tapeGain.gain.setTargetAtTime(1, now + 0.035, 0.01);
        }
        break;
      }
      case "sweep":
        f.sweep.frequency.cancelScheduledValues(now);
        f.sweep.frequency.setValueAtTime(f.sweep.frequency.value, now);
        if (on) {
          f.sweep.frequency.exponentialRampToValueAtTime(260, now + 1.4);
          to(f.sweep.Q, 9, 0.1);
        } else {
          f.sweep.frequency.exponentialRampToValueAtTime(20000, now + 0.18);
          to(f.sweep.Q, 0.7, 0.05);
        }
        break;
      case "crush":
        to(f.crushWet.gain, on ? 0.8 : 0, 0.005);
        to(f.crushDry.gain, on ? 0.2 : 1, 0.005);
        break;
      case "echo":
        f.echo.delayTime.setValueAtTime(stepSeconds(this.getSong().bpm) * 3, now);
        to(f.echoSend.gain, on ? 0.7 : 0, on ? 0.01 : 0.05);
        break;
      case "wash":
        to(f.washSend.gain, on ? 1.1 : 0.1, on ? 0.05 : 0.4);
        break;
      case "octave":
      case "slow":
        break; // read by the scheduler
    }
  }

  releaseAllFx() {
    for (const id of [...this.held]) this.fx(id, false);
  }
}
