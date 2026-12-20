/**
 * Sound Lab's state and actions, shared by every island that shows the
 * groovebox (the full instrument and the desktop's small window). It holds
 * the song, the editing state and the audio engine; React reads it through
 * useSyncExternalStore (./hooks). Nothing here touches the instrument's DOM.
 *
 * The song is immutable: every edit makes a new one, so a snapshot can be
 * compared by identity. The engine reads the current song as it schedules.
 */
import {
  DEVICES,
  DEVICE_INFO,
  MOODS,
  PATTERNS,
  PATTERN_NAMES,
  clone,
  decodeSong,
  demoSong,
  emptyTrack,
  encodeSong,
  mutate,
  sanitize,
  surpriseKnobs,
  surpriseTrack,
  type DeviceId,
  type Song,
} from "./song";
import { Live, factorySample, knobsAt, type FxId } from "./engine";
import { download, renderWav, songMidi, takeFormat } from "./export";

const STORE = "kk-groove";

export interface GrooveState {
  song: Song;
  /** The machine the face is showing. */
  device: DeviceId;
  /** The pad chosen on each machine: the one steps light for. */
  pad: Record<DeviceId, number>;
  /** The pattern being edited. */
  pattern: number;
  /** The step whose knobs are being changed, if any. */
  lock: number | null;
  rec: boolean;
  scope: "waves" | "xy";
  playing: boolean;
  /** The pattern the clock is in, while playing. */
  playingPattern: number;
  /** Something has been changed since the song was loaded. */
  edited: boolean;
  sampleName: string;
  /** Seconds recorded onto tape, while recording. */
  tape: number | null;
  mic: boolean;
  fx: readonly FxId[];
  rendering: boolean;
}

/** A step the clock has reached: what the screen lights. step is -1 once stopped. */
export interface StepEvent {
  step: number;
  pattern: number;
  played: readonly DeviceId[];
}
/** A pad that sounded, so it can flash. */
export interface HitEvent {
  device: DeviceId;
  pad: number;
}

function initial(song: Song): GrooveState {
  return {
    song,
    device: "drum",
    pad: { drum: 0, bass: 0, synth: 5, sampler: 5 },
    pattern: song.chain[0] ?? 0,
    lock: null,
    rec: false,
    scope: "waves",
    playing: false,
    playingPattern: song.chain[0] ?? 0,
    edited: false,
    sampleName: "Stab",
    tape: null,
    mic: false,
    fx: [],
    rendering: false,
  };
}

function load(): Song {
  try {
    const stored = sanitize(JSON.parse(localStorage.getItem(STORE) ?? "null"));
    if (stored) return stored;
  } catch {}
  return demoSong();
}

/** What the page was built with: the demo song, before this visitor's song is read. */
const serverState = initial(demoSong());
let state: GrooveState = typeof window === "undefined" ? serverState : initial(load());

/* The store. */
const listeners = new Set<() => void>();
export const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export const getState = () => state;
export const getServerState = () => serverState;
function set(patch: Partial<GrooveState>) {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}

/* Events that come faster than the screen should re-render for. */
function channel<T>() {
  const fns = new Set<(e: T) => void>();
  return {
    on(fn: (e: T) => void) {
      fns.add(fn);
      return () => void fns.delete(fn);
    },
    emit(e: T) {
      for (const fn of fns) fn(e);
    },
  };
}
export const steps = channel<StepEvent>();
export const hits = channel<HitEvent>();
/** Every animation frame while sound may be playing, with whether it is idle. */
export const frames = channel<boolean>();

/** Say something in the desktop's status line. */
let sayTimer = 0;
export function say(text: string) {
  const m = document.getElementById("status");
  if (!m) return;
  m.textContent = text;
  clearTimeout(sayTimer);
  sayTimer = window.setTimeout(() => (m.textContent = ""), 2600);
}

/* Editing: every change can be undone, and is saved a moment later. */
const undo: { song: Song; key: string; at: number }[] = [];
let saveTimer = 0;
function persist(song: Song) {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(song));
    } catch {}
  }, 400);
}
/** Change the song. Edits with the same key close together undo as one. */
function edit(fn: (song: Song, s: GrooveState) => void, key = "", patch: Partial<GrooveState> = {}) {
  const now = performance.now();
  const top = undo.at(-1);
  if (!key || !top || top.key !== key || now - top.at > 1200) {
    undo.push({ song: state.song, key, at: now });
    if (undo.length > 60) undo.shift();
  } else top.at = now;
  const song = clone(state.song);
  fn(song, state);
  persist(song);
  set({ ...patch, song, edited: true });
}

/* The engine, made on the first tap or key press. */
let live: Live | null = null;
let sample: AudioBuffer | null = null;

function loadSample() {
  if (!sample)
    void factorySample(44100).then((b) => {
      if (sample) return;
      sample = b;
      if (live) live.graph.sample = b;
    });
}

function engine() {
  if (!live) {
    live = new Live(() => state.song);
    live.graph.sample = sample;
    loadSample();
  }
  live.unlock();
  lastSound = performance.now();
  loop();
  return live;
}
/** The engine's analyser, for the scope. */
export const analyser = () => live?.graph.analyser ?? null;

/** Load the factory sample before the first tap, so the sampler is ready. */
export const warmUp = loadSample;

/* The clock: the screen follows the audio, a frame at a time. */
let raf = 0;
let lastSound = 0;
function loop() {
  if (raf) return;
  const frame = (now: number) => {
    raf = 0;
    if (!live) return;
    if (live.playing) {
      const e = live.due();
      if (e) {
        lastSound = now;
        if (e.pattern !== state.playingPattern) set({ playingPattern: e.pattern });
        steps.emit(e);
      }
    }
    const audible = live.playing || now - lastSound < 2500;
    frames.emit(!audible);
    if (audible) raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

/** The knobs as they sound now: a locked step's own, or the machine's. */
export function knobsNow(s: GrooveState, d: DeviceId = s.device) {
  return s.lock != null && d === s.device ? knobsAt(s.song, s.pattern, d, s.lock) : s.song.knobs[d];
}

/* Actions */
export function selectDevice(device: DeviceId) {
  set({ device, lock: null });
}

export function pressPad(pad: number) {
  const e = engine();
  const d = state.device;
  e.hit(d, pad, knobsNow(state, d));
  hits.emit({ device: d, pad });
  const chosen = { pad: { ...state.pad, [d]: pad } };
  if (state.rec && e.playing) {
    const { step, pattern, future } = e.stepAt(e.ctx.currentTime);
    edit(
      (song) => {
        const t = song.patterns[pattern][d];
        t.s[step] = d === "drum" ? t.s[step] | (1 << pad) : pad + 1;
      },
      "rec",
      chosen,
    );
    if (future) e.skipOnce.add(`${pattern}:${step}`);
  } else set(chosen);
}

export function toggleStep(i: number) {
  const d = state.device,
    pad = state.pad[d];
  edit((song, s) => {
    const t = song.patterns[s.pattern][d];
    if (d === "drum") t.s[i] ^= 1 << pad;
    else t.s[i] = t.s[i] === pad + 1 ? 0 : pad + 1;
  });
  if (!live?.playing) {
    const v = state.song.patterns[state.pattern][d].s[i];
    if (d === "drum" ? v & (1 << pad) : v) {
      engine().hit(d, pad, knobsAt(state.song, state.pattern, d, i));
      hits.emit({ device: d, pad });
    }
  }
}

/** Lock the knobs to step i, or unlock (null, or the step already locked). */
export function setLock(i: number | null) {
  set({ lock: state.lock === i ? null : i });
}

export function setKnob(i: number, v: number, key: string) {
  v = Math.max(0, Math.min(100, Math.round(v)));
  edit((song, s) => {
    if (s.lock != null) {
      const t = song.patterns[s.pattern][s.device];
      const lock = t.l[String(s.lock)] ?? [null, null, null, null];
      lock[i] = v;
      t.l[String(s.lock)] = lock;
    } else song.knobs[s.device][i] = v;
  }, key);
}

export function resetKnob(i: number) {
  const { lock, pattern, device } = state;
  if (lock != null && !state.song.patterns[pattern][device].l[String(lock)]) return;
  edit((song) => {
    if (lock != null) {
      const t = song.patterns[pattern][device];
      const l = t.l[String(lock)];
      l[i] = null;
      if (l.every((x) => x == null)) delete t.l[String(lock)];
    } else song.knobs[device][i] = DEVICE_INFO[device].knobs[i].def;
  });
}

export function setBpm(v: number, key: string) {
  edit((song) => (song.bpm = Math.max(60, Math.min(200, Math.round(v)))), key);
}

export function setVolume(v: number, key: string) {
  edit((song) => (song.vol = Math.max(0, Math.min(100, Math.round(v)))), key);
  live?.setVolume(state.song.vol);
}

export function cycleMood() {
  edit((song) => (song.mood = (song.mood + 1) % MOODS.length));
}

export function toggleMute(d: DeviceId) {
  edit((song) => (song.mute[d] = !song.mute[d]));
  live?.setMute(d, state.song.mute[d]);
}

export function setScope(scope: GrooveState["scope"]) {
  set({ scope });
}

export function togglePlay() {
  const e = engine();
  if (e.playing) {
    e.stop();
    e.releaseAllFx();
    steps.emit({ step: -1, pattern: state.pattern, played: [] });
    set({ playing: false, fx: [] });
  } else {
    e.start();
    set({ playing: true, playingPattern: state.song.chain[0] ?? 0 });
    // One thing plays at a time: the Vinyl deck lifts its needle.
    window.dispatchEvent(new CustomEvent("kk:audio", { detail: { who: "soundlab" } }));
  }
}

export function toggleRec() {
  set({ rec: !state.rec });
  if (state.rec && !live?.playing) togglePlay();
}

/** Play pattern i, or with append, add it to the end of the chain. */
export function chooseSlot(i: number, append = false) {
  edit(
    (song) => {
      if (append) song.chain = [...song.chain, i].slice(-16);
      else song.chain = [i];
    },
    "",
    { pattern: i, lock: null },
  );
}

export function stepPattern(d: number) {
  chooseSlot((state.pattern + d + PATTERNS) % PATTERNS);
}

/** Copy the pattern into the next slot and play it after this one. */
export function commit() {
  const from = state.pattern,
    next = from + 1;
  if (next >= PATTERNS) return say(`${PATTERN_NAMES[PATTERNS - 1]} is the last pattern. Pick an earlier one to copy forward.`);
  edit(
    (song) => {
      song.patterns[next] = clone(song.patterns[from]);
      const at = song.chain.lastIndexOf(from);
      song.chain = (at < 0 ? [...song.chain, next] : [...song.chain.slice(0, at + 1), next, ...song.chain.slice(at + 1)]).slice(0, 16);
    },
    "",
    { pattern: next },
  );
  say(`Copied ${PATTERN_NAMES[from]} to ${PATTERN_NAMES[next]}. Change it; it plays after ${PATTERN_NAMES[from]}.`);
}

export function undoLast() {
  const top = undo.pop();
  if (!top) return say("Nothing to undo.");
  if (live) for (const d of DEVICES) live.setMute(d, top.song.mute[d]);
  live?.setVolume(top.song.vol);
  persist(top.song);
  set({ song: top.song, edited: undo.length > 0 });
}

export function clearTrack() {
  edit((song, s) => (song.patterns[s.pattern][s.device] = emptyTrack()), "", { lock: null });
}

/** A new part and new knobs for this machine, and play it. */
export function surprise() {
  edit((song, s) => {
    song.patterns[s.pattern][s.device] = surpriseTrack(s.device);
    song.knobs[s.device] = surpriseKnobs(s.device);
  });
  if (!live?.playing) togglePlay();
}

export function mutateTrack() {
  edit((song, s) => mutate(song, s.pattern, s.device));
}

export function fxHold(id: FxId, on: boolean) {
  const e = on ? engine() : live;
  if (!e) return;
  e.fx(id, on);
  const held = state.fx.includes(id);
  if (on !== held) set({ fx: on ? [...state.fx, id] : state.fx.filter((f) => f !== id) });
}

export function releaseFx() {
  live?.releaseAllFx();
  if (state.fx.length) set({ fx: [] });
}

/* Sharing and exporting. */
export async function saveLink() {
  const code = await encodeSong(state.song);
  const path = "/sound-lab/#s=" + code;
  if (location.pathname === "/sound-lab/") history.replaceState(history.state, "", path);
  try {
    await navigator.clipboard.writeText(location.origin + path);
    say("Link copied. Anyone who opens it hears this song.");
  } catch {
    say("Saved to the address bar. Copy the link from there.");
  }
}

/** Open the song in the address's #s= link, if there is one. */
export async function openLinkedSong() {
  if (!location.hash.startsWith("#s=")) return;
  const song = await decodeSong(location.hash.slice(3));
  if (!song) return say("That song link is damaged. Opening your last song instead.");
  undo.length = 0;
  set({ song, pattern: song.chain[0] ?? 0, lock: null, edited: false });
  say("Song loaded from the link. Press Play.");
}

export async function exportWav() {
  set({ rendering: true });
  try {
    download(await renderWav(state.song, sample), "sound-lab.wav");
    say("WAV downloaded.");
  } catch {
    say("Couldn’t render the WAV in this browser.");
  } finally {
    set({ rendering: false });
  }
}

export function exportMidi() {
  download(songMidi(state.song), "sound-lab.mid");
  say("MIDI file downloaded.");
}

/* Tape: record what plays, up to a minute. */
let take: { rec: MediaRecorder; started: number; timer: number } | null = null;
export function toggleTape() {
  if (take) return stopTape();
  const e = engine();
  const fmt = takeFormat();
  if (!fmt || !e.graph.tap) return say("This browser can’t record audio.");
  const rec = new MediaRecorder(e.graph.tap.stream, fmt.mime ? { mimeType: fmt.mime } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
  rec.onstop = () => {
    const type = rec.mimeType || fmt.mime || "audio/webm";
    download(new Blob(chunks, { type }), `sound-lab-take.${type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : fmt.ext}`);
    say("Take downloaded.");
  };
  rec.start(500);
  const started = performance.now();
  take = {
    rec,
    started,
    timer: window.setInterval(() => {
      const s = Math.floor((performance.now() - started) / 1000);
      if (s >= 60) stopTape();
      else if (s !== state.tape) set({ tape: s });
    }, 250),
  };
  set({ tape: 0 });
  if (!e.playing) togglePlay();
}
function stopTape() {
  if (!take) return;
  clearInterval(take.timer);
  if (take.rec.state !== "inactive") take.rec.stop();
  take = null;
  set({ tape: null });
}

/* The sampler's sound: from the microphone or a file. */
/** Trim the silence before a recorded or loaded sound, and keep at most six seconds. */
function trim(buffer: AudioBuffer, ctx: BaseAudioContext) {
  const data = buffer.getChannelData(0);
  let start = 0;
  while (start < data.length && Math.abs(data[start]) < 0.02) start++;
  start = Math.max(0, start - Math.floor(buffer.sampleRate * 0.005));
  const len = Math.min(buffer.length - start, buffer.sampleRate * 6);
  if (len <= 0) return null;
  const out = ctx.createBuffer(buffer.numberOfChannels, len, buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c++) out.copyToChannel(buffer.getChannelData(c).subarray(start, start + len), c);
  return out;
}
function useSample(buffer: AudioBuffer | null, name: string) {
  if (!buffer) return say("That sound was silent. Try again a little closer.");
  sample = buffer;
  if (live) live.graph.sample = buffer;
  set({ sampleName: name });
  say(`Sampler loaded: ${name}. Tap a pad to play it.`);
}

let mic: { stream: MediaStream; rec: MediaRecorder; timer: number } | null = null;
let micAllowed = false;
type AudioSessionNav = Navigator & { audioSession?: { type: string } };
/** The sample button is pressed: the first time asks for the microphone, then records while held. */
export async function micDown() {
  const e = engine();
  const nav = navigator as AudioSessionNav;
  try {
    if (nav.audioSession) nav.audioSession.type = "play-and-record";
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
    if (!micAllowed) {
      micAllowed = true;
      stream.getTracks().forEach((t) => t.stop());
      if (nav.audioSession) nav.audioSession.type = "playback";
      return say("Microphone ready. Hold the button while you make a sound.");
    }
    const fmt = takeFormat();
    const rec = new MediaRecorder(stream, fmt?.mime ? { mimeType: fmt.mime } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      if (nav.audioSession) nav.audioSession.type = "playback";
      try {
        const buf = await e.ctx.decodeAudioData(await new Blob(chunks).arrayBuffer());
        useSample(trim(buf, e.ctx), "Your sample");
      } catch {
        say("Couldn’t read that recording.");
      }
    };
    rec.start();
    mic = { stream, rec, timer: window.setTimeout(micUp, 4000) };
    set({ mic: true });
  } catch {
    if (nav.audioSession) nav.audioSession.type = "playback";
    say("No microphone. You can load a sound file instead.");
  }
}
export function micUp() {
  if (!mic) return;
  clearTimeout(mic.timer);
  if (mic.rec.state !== "inactive") mic.rec.stop();
  mic = null;
  set({ mic: false });
}

export async function loadFile(file: File) {
  const e = engine();
  try {
    const buf = await e.ctx.decodeAudioData(await file.arrayBuffer());
    useSample(trim(buf, e.ctx), file.name.replace(/\.[^.]+$/, "").slice(0, 24));
  } catch {
    say("Couldn’t read that file. Try a WAV, MP3 or M4A.");
  }
}

/** Stop the instrument: its window closed, or something else started playing. */
export function stopGroove() {
  if (live?.playing) togglePlay();
  stopTape();
  micUp();
  releaseFx();
}

if (typeof window !== "undefined") {
  window.addEventListener("kk:audio", (e) => {
    if ((e as CustomEvent).detail?.who !== "soundlab" && live?.playing) stopGroove();
  });
  window.addEventListener("blur", releaseFx);
}
