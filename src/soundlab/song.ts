/**
 * Sound Lab's song: four machines, four patterns of sixteen steps, and the
 * knob settings that shape each machine. Everything a visitor makes is this
 * one plain object, so it can be autosaved, undone, put in a link and
 * rendered to a file the same way.
 *
 * Knob values are whole numbers 0–100 so a song stays small in a URL.
 */

export const DEVICES = ["drum", "bass", "synth", "sampler"] as const;
export type DeviceId = (typeof DEVICES)[number];

export const STEPS = 16;
export const PADS = 16;
export const PATTERNS = 4;
export const SLOT_NAMES = ["A", "B", "C", "D"];

export interface KnobInfo {
  name: string;
  def: number;
  read: (v: number) => string;
}

export interface DeviceInfo {
  id: DeviceId;
  name: string;
  blurb: string;
  paint: string;
  knobs: [KnobInfo, KnobInfo, KnobInfo, KnobInfo];
}

const pct = (v: number) => `${Math.round(v)}%`;
const exp = (v: number, lo: number, hi: number) => lo * (hi / lo) ** (v / 100);
const hz = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(1)}k` : `${Math.round(f)}`) + "Hz";
const secs = (s: number) => (s < 1 ? `${Math.round(s * 1000)}ms` : `${s.toFixed(2)}s`);

/** Knob value (0–100) to the number the engine uses. Shared with the readouts. */
export const knobMap = {
  drum: [
    (v: number) => 2 ** ((v - 50) / 50), // tune ×0.5–×2
    (v: number) => exp(v, 0.3, 2.6) / exp(45, 0.3, 2.6), // decay ×, 1 at default
    (v: number) => exp(v, 350, 18000), // tone (bus lowpass)
    (v: number) => 1 + (v / 100) ** 2 * 18, // drive (bus pre-gain)
  ],
  bass: [
    (v: number) => exp(v, 90, 4200), // cutoff
    (v: number) => v / 100, // squelch: resonance + envelope
    (v: number) => exp(v, 0.07, 1.4), // decay
    (v: number) => 1 + (v / 100) ** 2 * 22, // drive
  ],
  synth: [
    (v: number) => v / 100, // shape: triangle → saw
    (v: number) => exp(v, 280, 9500), // brightness
    (v: number) => exp(v, 0.06, 1.8), // length (release)
    (v: number) => v / 100, // width: detune + spread
  ],
  sampler: [
    (v: number) => Math.round(((v - 50) / 50) * 12), // pitch, semitones
    (v: number) => (v / 100) * 0.9, // start, fraction of the sample
    (v: number) => exp(v, 0.05, 2.4), // length
    (v: number) => exp(v, 300, 18000), // tone
  ],
} satisfies Record<DeviceId, ((v: number) => number)[]>;

export const DEVICE_INFO: Record<DeviceId, DeviceInfo> = {
  drum: {
    id: "drum",
    name: "Drum",
    blurb: "16 synthesized hits",
    paint: "var(--peach)",
    knobs: [
      { name: "Tune", def: 50, read: (v) => `×${knobMap.drum[0](v).toFixed(2)}` },
      { name: "Decay", def: 45, read: (v) => `×${knobMap.drum[1](v).toFixed(2)}` },
      { name: "Tone", def: 85, read: (v) => hz(knobMap.drum[2](v)) },
      { name: "Drive", def: 18, read: pct },
    ],
  },
  bass: {
    id: "bass",
    name: "Bass",
    blurb: "One rubbery voice",
    paint: "var(--mint)",
    knobs: [
      { name: "Cutoff", def: 34, read: (v) => hz(knobMap.bass[0](v)) },
      { name: "Squelch", def: 45, read: pct },
      { name: "Decay", def: 38, read: (v) => secs(knobMap.bass[2](v)) },
      { name: "Drive", def: 25, read: pct },
    ],
  },
  synth: {
    id: "synth",
    name: "Synth",
    blurb: "Two-oscillator keys",
    paint: "var(--lilac)",
    knobs: [
      { name: "Shape", def: 30, read: (v) => (v < 20 ? "soft" : v < 70 ? "mixed" : "buzzy") },
      { name: "Bright", def: 52, read: (v) => hz(knobMap.synth[1](v)) },
      { name: "Length", def: 40, read: (v) => secs(knobMap.synth[2](v)) },
      { name: "Width", def: 35, read: pct },
    ],
  },
  sampler: {
    id: "sampler",
    name: "Sampler",
    blurb: "Your voice, pitched",
    paint: "var(--sun)",
    knobs: [
      { name: "Pitch", def: 50, read: (v) => { const s = knobMap.sampler[0](v); return (s > 0 ? "+" : "") + s + " st"; } },
      { name: "Start", def: 0, read: pct },
      { name: "Length", def: 55, read: (v) => secs(knobMap.sampler[2](v)) },
      { name: "Tone", def: 90, read: (v) => hz(knobMap.sampler[3](v)) },
    ],
  },
};

export const DRUM_PADS = [
  "Kick", "Snare", "Clap", "Hat",
  "Open hat", "Rim", "Shaker", "Cowbell",
  "Low tom", "Mid tom", "High tom", "Clave",
  "Boom", "Crash", "Zap", "Blip",
];

/** Scales, named for how they feel. Only their notes are on the pads, so nothing is out of key. */
export const MOODS = [
  { name: "Bright", steps: [0, 2, 4, 7, 9] },
  { name: "Moody", steps: [0, 3, 5, 7, 10] },
  { name: "Blues", steps: [0, 3, 5, 6, 7, 10] },
  { name: "Dreamy", steps: [0, 2, 4, 6, 7, 9, 11] },
  { name: "Expert", steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
];

/** A pad's distance in semitones above the machine's root, in a mood. */
export function semitone(mood: number, pad: number): number {
  const steps = MOODS[mood]?.steps ?? MOODS[0].steps;
  return steps[pad % steps.length] + 12 * Math.floor(pad / steps.length);
}

const NOTE_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
/** Machine roots as MIDI notes: bass C2, synth C4, sampler C4 (its sample's own pitch). */
export const ROOT_NOTE: Record<DeviceId, number> = { drum: 36, bass: 36, synth: 60, sampler: 60 };

export function padName(device: DeviceId, mood: number, pad: number): string {
  if (device === "drum") return DRUM_PADS[pad];
  const midi = ROOT_NOTE[device] + semitone(mood, pad);
  return NOTE_NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
}

/**
 * A machine's steps in one pattern. `s` has one number per step: for the
 * drum, a bit per pad; for the others, the pad's index + 1, or 0 for rest.
 * `l` holds per-step knob locks: step → four values, null where unlocked.
 */
export interface Track {
  s: number[];
  l: Record<string, (number | null)[]>;
}
export type Pattern = Record<DeviceId, Track>;

export interface Song {
  v: 1;
  bpm: number;
  mood: number;
  vol: number;
  chain: number[];
  patterns: Pattern[];
  knobs: Record<DeviceId, number[]>;
  mute: Record<DeviceId, boolean>;
}

export const emptyTrack = (): Track => ({ s: Array(STEPS).fill(0), l: {} });
export const emptyPattern = (): Pattern => ({ drum: emptyTrack(), bass: emptyTrack(), synth: emptyTrack(), sampler: emptyTrack() });
export const defaultKnobs = (): Record<DeviceId, number[]> =>
  Object.fromEntries(DEVICES.map((d) => [d, DEVICE_INFO[d].knobs.map((k) => k.def)])) as Record<DeviceId, number[]>;

const bits = (...pads: number[]) => pads.reduce((m, p) => m | (1 << p), 0);
function drumTrack(lanes: Record<number, number[]>): Track {
  const t = emptyTrack();
  for (const [pad, steps] of Object.entries(lanes)) for (const s of steps) t.s[s] |= bits(+pad);
  return t;
}
function noteTrack(notes: Record<number, number>): Track {
  const t = emptyTrack();
  for (const [step, pad] of Object.entries(notes)) t.s[+step] = pad + 1;
  return t;
}

/**
 * The loop a first visit opens on. Its synth line is the old Sound Lab's
 * "Phase portrait" study (a perfect fifth arpeggio) moved onto the Bright scale.
 */
export function demoSong(): Song {
  const a: Pattern = {
    drum: drumTrack({ 0: [0, 8, 10], 2: [4, 12], 3: [0, 2, 4, 6, 8, 10, 12], 4: [14], 6: [3, 7, 11, 15] }),
    bass: noteTrack({ 0: 0, 3: 0, 6: 5, 8: 3, 11: 3, 14: 4 }),
    synth: noteTrack({ 0: 5, 2: 8, 4: 10, 6: 12, 8: 13, 10: 12, 12: 10, 14: 8 }),
    sampler: noteTrack({ 4: 5, 12: 7 }),
  };
  a.synth.l["13"] = [null, 80, null, null];
  const b: Pattern = {
    drum: drumTrack({ 0: [0, 6, 8, 11], 1: [4, 12], 3: [0, 2, 4, 6, 8, 10, 12, 14], 5: [7, 15], 9: [13], 10: [14], 13: [0] }),
    bass: noteTrack({ 0: 3, 3: 3, 6: 8, 8: 4, 10: 4, 12: 2, 14: 1 }),
    synth: noteTrack({ 0: 8, 2: 10, 4: 13, 6: 15, 8: 14, 10: 12, 12: 10, 14: 9 }),
    sampler: noteTrack({ 0: 3, 8: 4 }),
  };
  return {
    v: 1,
    bpm: 112,
    mood: 0,
    vol: 70,
    chain: [0],
    patterns: [a, b, emptyPattern(), emptyPattern()],
    knobs: defaultKnobs(),
    mute: { drum: false, bass: false, synth: false, sampler: false },
  };
}

export const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const clampInt = (x: unknown, lo: number, hi: number, d: number) =>
  typeof x === "number" && Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.round(x))) : d;

/** A song from untrusted JSON (a link, an old save): every field checked, anything odd replaced. */
export function sanitize(raw: unknown): Song | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<Song>;
  if (r.v !== 1) return null;
  const song = demoSong();
  song.bpm = clampInt(r.bpm, 60, 200, 112);
  song.mood = clampInt(r.mood, 0, MOODS.length - 1, 0);
  song.vol = clampInt(r.vol, 0, 100, 70);
  if (Array.isArray(r.chain)) {
    const chain = r.chain.map((c) => clampInt(c, 0, PATTERNS - 1, 0)).slice(0, 16);
    if (chain.length) song.chain = chain;
  }
  for (let p = 0; p < PATTERNS; p++) {
    const pat = Array.isArray(r.patterns) ? r.patterns[p] : undefined;
    song.patterns[p] = emptyPattern();
    for (const d of DEVICES) {
      const t = pat?.[d];
      if (!t || !Array.isArray(t.s)) continue;
      const max = d === "drum" ? 0xffff : PADS;
      song.patterns[p][d].s = Array.from({ length: STEPS }, (_, i) => clampInt(t.s[i], 0, max, 0));
      if (t.l && typeof t.l === "object")
        for (const [k, vals] of Object.entries(t.l)) {
          const step = Number(k);
          if (!Number.isInteger(step) || step < 0 || step >= STEPS || !Array.isArray(vals)) continue;
          song.patterns[p][d].l[String(step)] = [0, 1, 2, 3].map((i) => (vals[i] == null ? null : clampInt(vals[i], 0, 100, 50)));
        }
    }
  }
  for (const d of DEVICES) {
    const k = r.knobs?.[d];
    if (Array.isArray(k)) song.knobs[d] = [0, 1, 2, 3].map((i) => clampInt(k[i], 0, 100, DEVICE_INFO[d].knobs[i].def));
    song.mute[d] = !!r.mute?.[d];
  }
  return song;
}

/* Links: the song as JSON, deflated, in base64url after "#s=1." */
const toB64 = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64 = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export async function encodeSong(song: Song): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(song));
  if (typeof CompressionStream === "function") return "1." + toB64(await pipe(json, new CompressionStream("deflate-raw")));
  return "j." + toB64(json);
}

export async function decodeSong(code: string): Promise<Song | null> {
  try {
    const [kind, data] = code.split(".");
    if (!data) return null;
    let bytes = fromB64(data);
    if (kind === "1") bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
    else if (kind !== "j") return null;
    return sanitize(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}

/* Surprise me: a random part that still sounds like music. */
const chance = (p: number) => Math.random() < p;
const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

export function surpriseTrack(device: DeviceId): Track {
  const t = emptyTrack();
  if (device === "drum") {
    const kick = pick([[0, 8], [0, 6, 8], [0, 8, 10], [0, 3, 8, 11], [0, 4, 8, 12]]);
    const snare = pick([[4, 12], [4, 12, 15], [12], [4, 10, 12]]);
    const hats = pick([[0, 2, 4, 6, 8, 10, 12, 14], [2, 6, 10, 14], Array.from({ length: 16 }, (_, i) => i)]);
    for (const s of kick) t.s[s] |= bits(chance(0.25) ? 12 : 0);
    for (const s of snare) t.s[s] |= bits(chance(0.5) ? 1 : 2);
    for (const s of hats) if (chance(0.85)) t.s[s] |= bits(chance(0.12) ? 4 : 3);
    for (let i = 0; i < 3; i++) if (chance(0.6)) t.s[Math.floor(Math.random() * 16)] |= bits(pick([5, 6, 7, 8, 9, 10, 11, 14, 15]));
    return t;
  }
  const density = device === "bass" ? 0.45 : device === "synth" ? 0.55 : 0.18;
  let pad = device === "bass" ? pick([0, 0, 3, 5]) : pick([5, 7, 8, 10]);
  for (let i = 0; i < STEPS; i++) {
    const strong = i % 4 === 0;
    if (!chance(strong ? density + 0.3 : density)) continue;
    pad = Math.max(0, Math.min(PADS - 1, pad + pick([-2, -1, -1, 0, 1, 1, 2, 3, -3])));
    t.s[i] = pad + 1;
  }
  if (!t.s.some(Boolean)) t.s[0] = pad + 1;
  return t;
}

export function surpriseKnobs(device: DeviceId): number[] {
  return DEVICE_INFO[device].knobs.map((k) => Math.max(0, Math.min(100, Math.round(k.def + (Math.random() - 0.5) * 70))));
}

/** Mutate: nudge half the knobs a little, and move a couple of steps. */
export function mutate(song: Song, pattern: number, device: DeviceId) {
  song.knobs[device] = song.knobs[device].map((v) => (chance(0.5) ? Math.max(0, Math.min(100, v + Math.round((Math.random() - 0.5) * 20))) : v));
  const t = song.patterns[pattern][device];
  for (let n = 0; n < 2; n++) {
    const i = Math.floor(Math.random() * STEPS);
    if (device === "drum") t.s[i] ^= bits(pick([3, 3, 6, 5, 2, 14]));
    else if (t.s[i]) t.s[i] = Math.max(1, Math.min(PADS, t.s[i] + pick([-1, 1, 2, -2])));
  }
}
