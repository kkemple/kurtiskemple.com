/**
 * Sound Lab, the groovebox. Builds the instrument into the Sound Lab view
 * and keeps the screen in step with the song and the sound.
 *
 * Four machines share one clock and one row of sixteen steps. Pick a
 * machine, tap a pad to hear it and choose it, then light the steps where it
 * should play. Hold a step (or Shift-click it) and turn a knob to change that
 * knob for that step only. Hold an effect pad to bend everything while held.
 */
import {
  DEVICES,
  DEVICE_INFO,
  MOODS,
  PADS,
  PATTERNS,
  PATTERN_NAMES,
  STEPS,
  clone,
  decodeSong,
  demoSong,
  emptyTrack,
  encodeSong,
  mutate,
  padName,
  sanitize,
  surpriseKnobs,
  surpriseTrack,
  type DeviceId,
  type Song,
} from "./song";
import { FX, FX_LABELS, Live, factorySample, knobsAt, type FxId } from "./engine";
import { download, renderWav, songMidi, takeFormat } from "./export";

const STORE = "kk-groove";
const KNOB_COLORS = ["#ff8f7e", "#68d8c2", "#b195ff", "#ffd36b"];
const PAD_KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyA", "KeyS", "KeyD", "KeyF", "KeyZ", "KeyX", "KeyC", "KeyV"];
const PAD_KEY_LABELS = ["1", "2", "3", "4", "Q", "W", "E", "R", "A", "S", "D", "F", "Z", "X", "C", "V"];
const FX_KEYS = ["Digit7", "Digit8", "Digit9", "Digit0", "KeyU", "KeyI", "KeyO", "KeyP"];
const FX_KEY_LABELS = ["7", "8", "9", "0", "U", "I", "O", "P"];
const KEY_FALLBACK: Record<string, string> = Object.fromEntries(
  [...PAD_KEYS, ...FX_KEYS].map((code) => [code.replace(/^(Key|Digit)/, "").toLowerCase(), code]),
);

let song: Song = load();
let live: Live | null = null;
let sample: AudioBuffer | null = null;
let sampleName = "Stab";
const ui = {
  device: "drum" as DeviceId,
  pad: { drum: 0, bass: 0, synth: 5, sampler: 5 } as Record<DeviceId, number>,
  pattern: song.chain[0] ?? 0,
  lock: null as number | null,
  rec: false,
  scope: "waves" as "waves" | "xy",
  lastSound: 0,
};
const undo: { json: string; key: string; at: number }[] = [];

let root: HTMLElement | null = null;
let els: ReturnType<typeof build> | null = null;
let raf = 0;
let saveTimer = 0;
let take: { rec: MediaRecorder; chunks: Blob[]; ext: string; started: number; timer: number } | null = null;

function load(): Song {
  try {
    const stored = sanitize(JSON.parse(localStorage.getItem(STORE) ?? "null"));
    if (stored) return stored;
  } catch {}
  return demoSong();
}

/* Small DOM helper. */
type Attrs = Record<string, string | number | boolean | undefined>;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string)[]) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    el.setAttribute(k, v === true ? "" : String(v));
  }
  el.append(...kids);
  return el;
}

function say(text: string) {
  const m = document.getElementById("status");
  if (!m) return;
  m.textContent = text;
  clearTimeout((say as unknown as { t: number }).t);
  (say as unknown as { t: number }).t = window.setTimeout(() => (m.textContent = ""), 2600);
}

function build(host: HTMLElement) {
  const scope = h("canvas", { class: "gbxScope", "aria-hidden": "true" });
  const scopeWaves = h("button", { type: "button", "aria-pressed": "true" }, "Waves");
  const scopeXY = h("button", { type: "button", "aria-pressed": "false" }, "X / Y");
  const who = h("strong", { class: "gbxWho" });
  const hint = h("p", { class: "gbxHint", "aria-live": "polite" });
  const reads = KNOB_COLORS.map((c) => h("span", { class: "gbxRead", style: `--k:${c}` }));
  const lockDone = h("button", { type: "button", class: "gbxChip", hidden: true }, "Done");
  const bpm = h("div", { class: "gbxBpm", role: "slider", tabindex: 0, "aria-label": "Tempo", "aria-valuemin": 60, "aria-valuemax": 200 });
  const mood = h("button", { type: "button", class: "gbxMood" });
  const lamp = h("span", { class: "gbxLamp" }, "Stopped");
  const slots = PATTERN_NAMES.map((n, i) => h("button", { type: "button", class: "gbxSlot", "data-slot": i }, n));
  const chain = h("small", { class: "gbxChain" });
  const vol = h("div", { class: "gbxKnob gbxVol", role: "slider", tabindex: 0, "aria-label": "Volume", "aria-valuemin": 0, "aria-valuemax": 100, style: "--k:#f2ebd8" }, h("i"), h("span", {}, "Vol"));

  const rack = DEVICES.map((d) => {
    const info = DEVICE_INFO[d];
    const pick = h("button", { type: "button", class: "gbxDevice", "data-device": d, style: `--paint:${info.paint}` }, h("i", { "aria-hidden": "true" }), h("b", {}, info.name), h("small", {}, info.blurb));
    const mute = h("button", { type: "button", class: "gbxMute", "aria-label": `Mute ${info.name}`, "aria-pressed": "false" }, "M");
    return { d, pick, mute, card: h("div", { class: "gbxCard", "data-device": d }, pick, mute) };
  });

  const knobs = [0, 1, 2, 3].map((i) =>
    h("div", { class: "gbxKnob", role: "slider", tabindex: 0, "aria-valuemin": 0, "aria-valuemax": 100, style: `--k:${KNOB_COLORS[i]}`, "data-knob": i }, h("i"), h("span")),
  );
  const micBtn = h("button", { type: "button", class: "gbxTool" }, "Hold to sample");
  const fileInput = h("input", { type: "file", accept: "audio/*", class: "gbxFile", "aria-label": "Load a sound file" });
  const fileBtn = h("label", { class: "gbxTool" }, "Load a file", fileInput);
  const sampleLabel = h("small", { class: "gbxSampleName" });
  const tools = h("div", { class: "gbxTools", hidden: true }, sampleLabel, micBtn, fileBtn);
  const pads = Array.from({ length: PADS }, (_, i) => h("button", { type: "button", class: "gbxPad", "data-pad": i }, h("span"), h("kbd", { "aria-hidden": "true" }, PAD_KEY_LABELS[i])));
  const face = h("div", { class: "gbxFace" }, h("div", { class: "gbxKnobs" }, ...knobs, tools), h("div", { class: "gbxPads", role: "group", "aria-label": "Pads" }, ...pads));

  const fx = FX.map((id, i) => h("button", { type: "button", class: "gbxFx", "data-fx": id, "aria-pressed": "false" }, h("span", {}, FX_LABELS[id]), h("kbd", { "aria-hidden": "true" }, FX_KEY_LABELS[i])));

  const steps = Array.from({ length: STEPS }, (_, i) => h("button", { type: "button", class: "gbxStep", "data-step": i, tabindex: i ? -1 : 0, "aria-pressed": "false" }, h("i")));
  const stepRow = h("div", { class: "gbxSteps", role: "toolbar", "aria-label": "Steps" }, ...steps);

  const play = h("button", { type: "button", class: "gbxPlay", "aria-pressed": "false" }, "Play");
  const rec = h("button", { type: "button", class: "gbxRec", "aria-pressed": "false" }, "Rec");
  const commit = h("button", { type: "button", title: "Copy this pattern into the next slot and play it after this one" }, "Commit");
  const undoBtn = h("button", { type: "button" }, "Undo");
  const clear = h("button", { type: "button" }, "Clear");
  const dice = h("button", { type: "button", title: "A new part for this machine" }, "Surprise me");
  const mut = h("button", { type: "button", title: "Nudge this machine's knobs and a couple of steps" }, "Mutate");
  const saveBtn = h("button", { type: "button", class: "gbxSave" }, "Save link");
  const wav = h("button", { type: "button" }, "WAV");
  const midi = h("button", { type: "button" }, "MIDI");
  const tape = h("button", { type: "button", class: "gbxTape", "aria-pressed": "false", title: "Record what you play, up to a minute" }, "Tape");

  const gbx = h(
    "div",
    { class: "gbx" },
    h(
      "div",
      { class: "gbxDisplay" },
      h("div", { class: "gbxScreen" }, scope, h("div", { class: "gbxScopeModes" }, scopeWaves, scopeXY)),
      h("div", { class: "gbxLcd" }, h("div", { class: "gbxLcdTop" }, who, lockDone), h("div", { class: "gbxReads" }, ...reads), hint),
      h("div", { class: "gbxClock" }, h("div", { class: "gbxClockTop" }, bpm, vol), h("div", { class: "gbxClockMid" }, mood, lamp), h("div", { class: "gbxSlots" }, ...slots), chain),
    ),
    h(
      "div",
      { class: "gbxBody" },
      h("div", { class: "gbxRack", role: "group", "aria-label": "Machines" }, ...rack.map((r) => r.card)),
      face,
      h("div", { class: "gbxFxPads", role: "group", "aria-label": "Hold for effects" }, ...fx),
    ),
    stepRow,
    h(
      "div",
      { class: "gbxTransport" },
      h("div", { class: "gbxGroup" }, play, rec, commit),
      h("div", { class: "gbxGroup" }, undoBtn, clear, dice, mut),
      h("div", { class: "gbxGroup gbxOut" }, saveBtn, wav, midi, tape),
    ),
  );
  host.replaceChildren(gbx);
  return { gbx, scope, scopeWaves, scopeXY, who, hint, reads, lockDone, bpm, mood, lamp, slots, chain, vol, rack, knobs, tools, sampleLabel, micBtn, fileInput, pads, face, fx, steps, play, rec, commit, undoBtn, clear, dice, mut, saveBtn, wav, midi, tape };
}

/* Editing: every change can be undone, and is saved a moment later. */
function edit(fn: () => void, key = "") {
  const now = performance.now();
  const top = undo.at(-1);
  if (!key || !top || top.key !== key || now - top.at > 1200) {
    undo.push({ json: JSON.stringify(song), key, at: now });
    if (undo.length > 60) undo.shift();
  } else top.at = now;
  fn();
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(song));
    } catch {}
  }, 400);
  render();
}

function loadSample() {
  if (!sample)
    void factorySample(44100).then((b) => {
      if (sample) return;
      sample = b;
      if (live) live.graph.sample = b;
    });
}

function ensureLive() {
  if (!live) {
    live = new Live(() => song);
    live.graph.sample = sample;
    loadSample();
  }
  live.unlock();
  ui.lastSound = performance.now();
  loop();
  return live;
}

function currentKnobs(d: DeviceId = ui.device) {
  return ui.lock != null && d === ui.device ? knobsAt(song, ui.pattern, d, ui.lock) : song.knobs[d];
}

/* Actions */
function selectDevice(d: DeviceId) {
  ui.device = d;
  ui.lock = null;
  render();
}

function pressPad(pad: number) {
  const engine = ensureLive();
  const d = ui.device;
  engine.hit(d, pad, currentKnobs(d));
  flashPad(pad);
  ui.pad[d] = pad;
  if (ui.rec && engine.playing) {
    const { step, pattern, future } = engine.stepAt(engine.ctx.currentTime);
    edit(() => {
      const t = song.patterns[pattern][d];
      t.s[step] = d === "drum" ? t.s[step] | (1 << pad) : pad + 1;
    }, "rec");
    if (future) engine.skipOnce.add(`${pattern}:${step}`);
  } else render();
}

function toggleStep(i: number) {
  const d = ui.device,
    pad = ui.pad[d];
  edit(() => {
    const t = song.patterns[ui.pattern][d];
    if (d === "drum") t.s[i] ^= 1 << pad;
    else t.s[i] = t.s[i] === pad + 1 ? 0 : pad + 1;
  });
  if (!live?.playing) {
    const on = d === "drum" ? song.patterns[ui.pattern][d].s[i] & (1 << pad) : song.patterns[ui.pattern][d].s[i];
    if (on) {
      ensureLive().hit(d, pad, knobsAt(song, ui.pattern, d, i));
      flashPad(pad);
    }
  }
}

function setLock(i: number | null) {
  ui.lock = ui.lock === i ? null : i;
  render();
  if (ui.lock != null) els?.knobs[0].focus({ preventScroll: true });
}

function setKnob(i: number, v: number, key: string) {
  v = Math.max(0, Math.min(100, Math.round(v)));
  const d = ui.device;
  edit(() => {
    if (ui.lock != null) {
      const t = song.patterns[ui.pattern][d];
      const lock = t.l[String(ui.lock)] ?? [null, null, null, null];
      lock[i] = v;
      t.l[String(ui.lock)] = lock;
    } else song.knobs[d][i] = v;
  }, key);
}

function resetKnob(i: number) {
  const d = ui.device;
  edit(() => {
    if (ui.lock != null) {
      const t = song.patterns[ui.pattern][d];
      const lock = t.l[String(ui.lock)];
      if (!lock) return;
      lock[i] = null;
      if (lock.every((x) => x == null)) delete t.l[String(ui.lock)];
    } else song.knobs[d][i] = DEVICE_INFO[d].knobs[i].def;
  });
}

function togglePlay() {
  const engine = ensureLive();
  if (engine.playing) {
    engine.stop();
    engine.releaseAllFx();
  } else {
    engine.start();
    // One thing plays at a time: the Vinyl deck lifts its needle.
    window.dispatchEvent(new CustomEvent("kk:audio", { detail: { who: "soundlab" } }));
  }
  render();
}

window.addEventListener("kk:audio", (e) => {
  if ((e as CustomEvent).detail?.who !== "soundlab" && live?.playing) stopGroove();
});

function chooseSlot(i: number, append: boolean) {
  ui.pattern = i;
  ui.lock = null;
  edit(() => {
    if (append) song.chain = [...song.chain, i].slice(-16);
    else song.chain = [i];
  });
}

function commit() {
  const next = ui.pattern + 1;
  if (next >= PATTERNS) return say(`${PATTERN_NAMES[PATTERNS - 1]} is the last pattern. Pick an earlier one to copy forward.`);
  edit(() => {
    song.patterns[next] = clone(song.patterns[ui.pattern]);
    const at = song.chain.lastIndexOf(ui.pattern);
    song.chain = at < 0 ? [...song.chain, next] : [...song.chain.slice(0, at + 1), next, ...song.chain.slice(at + 1)];
    song.chain = song.chain.slice(0, 16);
  });
  say(`Copied ${PATTERN_NAMES[ui.pattern]} to ${PATTERN_NAMES[next]}. Change it; it plays after ${PATTERN_NAMES[ui.pattern]}.`);
  ui.pattern = next;
  render();
}

function undoLast() {
  const top = undo.pop();
  if (!top) return say("Nothing to undo.");
  song = sanitize(JSON.parse(top.json)) ?? song;
  if (live) for (const d of DEVICES) live.setMute(d, song.mute[d]);
  try {
    localStorage.setItem(STORE, JSON.stringify(song));
  } catch {}
  render();
}

async function saveLink() {
  const code = await encodeSong(song);
  const path = "/sound-lab/#s=" + code;
  if (location.pathname === "/sound-lab/") history.replaceState(history.state, "", path);
  const url = location.origin + path;
  try {
    await navigator.clipboard.writeText(url);
    say("Link copied. Anyone who opens it hears this song.");
  } catch {
    say("Saved to the address bar. Copy the link from there.");
  }
}

async function exportWav() {
  if (!els) return;
  const btn = els.wav;
  btn.disabled = true;
  btn.textContent = "Rendering…";
  try {
    download(await renderWav(song, sample), "sound-lab.wav");
    say("WAV downloaded.");
  } catch {
    say("Couldn’t render the WAV in this browser.");
  } finally {
    btn.disabled = false;
    btn.textContent = "WAV";
  }
}

function toggleTape() {
  if (take) return stopTape();
  const engine = ensureLive();
  const fmt = takeFormat();
  if (!fmt || !engine.graph.tap) return say("This browser can’t record audio.");
  const rec = new MediaRecorder(engine.graph.tap.stream, fmt.mime ? { mimeType: fmt.mime } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    const type = rec.mimeType || fmt.mime || "audio/webm";
    download(new Blob(chunks, { type }), `sound-lab-take.${type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : fmt.ext}`);
    say("Take downloaded.");
  };
  rec.start(500);
  take = { rec, chunks, ext: fmt.ext, started: performance.now(), timer: window.setInterval(paintTape, 250) };
  if (!engine.playing) togglePlay();
  paintTape();
}
function stopTape() {
  if (!take) return;
  clearInterval(take.timer);
  if (take.rec.state !== "inactive") take.rec.stop();
  take = null;
  paintTape();
}
function paintTape() {
  if (!els) return;
  if (!take) {
    els.tape.textContent = "Tape";
    els.tape.setAttribute("aria-pressed", "false");
    return;
  }
  const s = Math.floor((performance.now() - take.started) / 1000);
  if (s >= 60) return stopTape();
  els.tape.textContent = `● 0:${String(s).padStart(2, "0")}`;
  els.tape.setAttribute("aria-pressed", "true");
}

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
  sampleName = name;
  if (live) live.graph.sample = buffer;
  render();
  say(`Sampler loaded: ${name}. Tap a pad to play it.`);
}

let mic: { stream: MediaStream; rec: MediaRecorder; chunks: Blob[]; timer: number } | null = null;
let micAllowed = false;
async function micDown() {
  const engine = ensureLive();
  const nav = navigator as Navigator & { audioSession?: { type: string } };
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
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      if (nav.audioSession) nav.audioSession.type = "playback";
      try {
        const buf = await engine.ctx.decodeAudioData(await new Blob(chunks).arrayBuffer());
        useSample(trim(buf, engine.ctx), "Your sample");
      } catch {
        say("Couldn’t read that recording.");
      }
    };
    rec.start();
    mic = { stream, rec, chunks, timer: window.setTimeout(micUp, 4000) };
    if (els) {
      els.micBtn.textContent = "Recording…";
      els.micBtn.classList.add("on");
    }
  } catch {
    if (nav.audioSession) nav.audioSession.type = "playback";
    say("No microphone. You can load a sound file instead.");
  }
}
function micUp() {
  if (!mic) return;
  clearTimeout(mic.timer);
  if (mic.rec.state !== "inactive") mic.rec.stop();
  mic = null;
  if (els) {
    els.micBtn.textContent = "Hold to sample";
    els.micBtn.classList.remove("on");
  }
}
async function loadFile(file: File) {
  const engine = ensureLive();
  try {
    const buf = await engine.ctx.decodeAudioData(await file.arrayBuffer());
    useSample(trim(buf, engine.ctx), file.name.replace(/\.[^.]+$/, "").slice(0, 24));
  } catch {
    say("Couldn’t read that file. Try a WAV, MP3 or M4A.");
  }
}

/* Painting the instrument from the song. */
function hasNotes(p: number) {
  return DEVICES.some((d) => song.patterns[p][d].s.some(Boolean));
}

function render() {
  const isLive = !!live?.playing;
  document.querySelector("main")?.toggleAttribute("data-groove-live", isLive);
  paintMini();
  if (!els || !root?.isConnected) return;
  const e = els,
    d = ui.device,
    info = DEVICE_INFO[d],
    pat = song.patterns[ui.pattern][d],
    pad = ui.pad[d];
  e.gbx.dataset.device = d;
  e.gbx.style.setProperty("--paint", info.paint);
  e.who.textContent = `${info.name} · ${padName(d, song.mood, pad)} · ${PATTERN_NAMES[ui.pattern]}`;
  const k = currentKnobs();
  const locks = ui.lock != null ? pat.l[String(ui.lock)] : null;
  info.knobs.forEach((kn, i) => {
    const el = e.knobs[i];
    el.style.setProperty("--v", String(k[i] / 100));
    el.setAttribute("aria-valuenow", String(k[i]));
    el.setAttribute("aria-valuetext", `${kn.name}: ${kn.read(k[i])}`);
    el.setAttribute("aria-label", `${info.name} ${kn.name}${ui.lock != null ? `, step ${ui.lock + 1}` : ""}`);
    el.querySelector("span")!.textContent = kn.name;
    el.classList.toggle("locked", locks?.[i] != null);
    e.reads[i].textContent = `${kn.name} ${kn.read(k[i])}`;
    e.reads[i].classList.toggle("locked", locks?.[i] != null);
  });
  e.lockDone.hidden = ui.lock == null;
  e.hint.textContent =
    ui.lock != null
      ? `Step ${String(ui.lock + 1).padStart(2, "0")}: turn a knob to change it for this step only. Double-click a knob to unlock it.`
      : ui.rec && live?.playing
        ? `Recording into ${PATTERN_NAMES[live.playingPattern]}. Play the pads in time.`
        : !live?.playing && !undo.length
          ? "Press Play to hear the demo, or tap a pad. Then light up steps."
          : d === "sampler"
            ? "Hold to sample your voice, or load a file. The pads play it at different pitches."
            : `Tap a pad, then light the steps where ${info.name.toLowerCase()} should play.`;

  e.bpm.textContent = String(song.bpm);
  e.bpm.setAttribute("aria-valuenow", String(song.bpm));
  e.bpm.setAttribute("aria-valuetext", `${song.bpm} beats per minute`);
  e.vol.style.setProperty("--v", String(song.vol / 100));
  e.vol.setAttribute("aria-valuenow", String(song.vol));
  e.mood.textContent = MOODS[song.mood].name;
  e.mood.setAttribute("aria-label", `Mood: ${MOODS[song.mood].name}. Change mood`);
  e.mood.title = "The scale the pads play. Every note fits.";
  const playingPat = live?.playing ? live.playingPattern : -1;
  e.slots.forEach((b, i) => {
    b.classList.toggle("sel", i === ui.pattern);
    b.classList.toggle("now", i === playingPat);
    b.classList.toggle("filled", hasNotes(i));
    b.setAttribute("aria-pressed", String(i === ui.pattern));
    b.title = "Click to play this pattern. Shift-click to add it to the chain.";
  });
  e.chain.textContent = song.chain.map((c) => PATTERN_NAMES[c]).join(" → ");
  e.chain.title = "Plays in this order: " + e.chain.textContent;

  for (const r of e.rack) {
    r.card.classList.toggle("sel", r.d === d);
    r.pick.setAttribute("aria-pressed", String(r.d === d));
    r.mute.setAttribute("aria-pressed", String(song.mute[r.d]));
    r.card.classList.toggle("muted", song.mute[r.d]);
  }

  e.tools.hidden = d !== "sampler";
  e.sampleLabel.textContent = `Sample: ${sampleName}`;
  e.pads.forEach((b, i) => {
    b.querySelector("span")!.textContent = padName(d, song.mood, i);
    b.classList.toggle("sel", i === pad);
    b.setAttribute("aria-pressed", String(i === pad));
    b.setAttribute("aria-label", `${padName(d, song.mood, i)}, key ${PAD_KEY_LABELS[i]}`);
  });

  e.steps.forEach((b, i) => {
    const v = pat.s[i];
    const mine = d === "drum" ? !!(v & (1 << pad)) : v === pad + 1;
    b.classList.toggle("any", !!v);
    b.classList.toggle("mine", mine);
    b.classList.toggle("lock", !!pat.l[String(i)]);
    b.classList.toggle("latched", ui.lock === i);
    b.setAttribute("aria-pressed", String(mine));
    b.setAttribute("aria-label", `Step ${i + 1}${v && !mine ? ", other notes" : ""}${pat.l[String(i)] ? ", locked knobs" : ""}`);
  });
  e.gbx.querySelector(".gbxSteps")!.setAttribute("aria-label", `Steps for ${padName(d, song.mood, pad)}. Shift-click or hold a step to lock knobs to it.`);

  const isPlaying = !!live?.playing;
  e.play.textContent = isPlaying ? "Stop" : "Play";
  e.play.setAttribute("aria-pressed", String(isPlaying));
  e.rec.setAttribute("aria-pressed", String(ui.rec));
  e.lamp.textContent = isPlaying ? "Playing" : "Stopped";
  e.lamp.classList.toggle("lit", isPlaying);
  e.undoBtn.disabled = !undo.length;
  e.scopeWaves.setAttribute("aria-pressed", String(ui.scope === "waves"));
  e.scopeXY.setAttribute("aria-pressed", String(ui.scope === "xy"));
  if (!isPlaying) e.steps.forEach((b) => b.classList.remove("now"));
  paintTape();
}

function flashPad(pad: number) {
  const b = els?.pads[pad];
  if (!b) return;
  b.classList.remove("hit");
  void b.offsetWidth;
  b.classList.add("hit");
}
function flashDevice(d: DeviceId) {
  const c = els?.rack.find((r) => r.d === d)?.card;
  if (!c) return;
  c.classList.remove("hit");
  void c.offsetWidth;
  c.classList.add("hit");
}

/* The screen follows the audio clock. */
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let lastScope = 0;
function loop() {
  if (raf) return;
  const frame = (now: number) => {
    raf = 0;
    if (!live) return;
    const big = !!els && !!root?.isConnected;
    if (live.playing) {
      const e = live.due();
      if (e) paintMiniStep(e.step, e.pattern);
      if (e && els && big) {
        els.steps.forEach((b, i) => b.classList.toggle("now", i === e.step && e.pattern === ui.pattern));
        els.slots.forEach((b, i) => b.classList.toggle("now", i === e.pattern));
        for (const d of e.played) flashDevice(d);
        const v = song.patterns[e.pattern][ui.device].s[e.step];
        if (v && e.played.includes(ui.device)) {
          if (ui.device === "drum") for (let p = 0; p < PADS; p++) v & (1 << p) && flashPad(p);
          else flashPad(v - 1);
        }
      }
      if (e) ui.lastSound = now;
    }
    if (big && (!reduced.matches || now - lastScope > 250)) {
      drawScope();
      lastScope = now;
    }
    if (live.playing || now - ui.lastSound < 2500) raf = requestAnimationFrame(frame);
    else if (big) drawScope(true);
  };
  raf = requestAnimationFrame(frame);
}

const wave = new Float32Array(2048);
function drawScope(idle = false) {
  const c = els?.scope;
  if (!c) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = Math.max(1, Math.round(c.clientWidth * dpr)),
    hgt = Math.max(1, Math.round(c.clientHeight * dpr));
  if (c.width !== w || c.height !== hgt) {
    c.width = w;
    c.height = hgt;
  }
  const g = c.getContext("2d");
  if (!g) return;
  g.fillStyle = "#232341";
  g.fillRect(0, 0, w, hgt);
  g.strokeStyle = "#414063";
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 1; i < 16; i++) {
    const x = Math.round((i * w) / 16) + 0.5;
    g.moveTo(x, 0);
    g.lineTo(x, hgt);
  }
  for (let i = 1; i < 4; i++) {
    const y = Math.round((i * hgt) / 4) + 0.5;
    g.moveTo(0, y);
    g.lineTo(w, y);
  }
  g.stroke();
  const an = live?.graph.analyser;
  if (an && !idle) an.getFloatTimeDomainData(wave);
  else wave.fill(0);
  g.lineWidth = 2.5 * dpr;
  g.lineJoin = "round";
  g.beginPath();
  if (ui.scope === "xy") {
    // The signal against itself a moment later: a phase portrait of the mix.
    const lag = 40;
    g.strokeStyle = "#ffaece";
    for (let i = 0; i < 1400; i++) {
      const x = w / 2 + wave[i] * w * 0.42,
        y = hgt / 2 - wave[i + lag] * hgt * 0.9;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
  } else {
    // Start at a rising zero crossing so the wave stands still.
    let s = 0;
    for (let i = 1; i < 1024; i++)
      if (wave[i - 1] < 0 && wave[i] >= 0) {
        s = i;
        break;
      }
    g.strokeStyle = "#a7f6da";
    const n = 1024;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * w,
        y = hgt / 2 - wave[s + i] * hgt * 0.9;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
  }
  g.stroke();
}

/* Knob-like controls: drag up and down, scroll, or use the keys a slider uses. */
function dial(el: HTMLElement, get: () => number, set: (v: number, key: string) => void, opts: { min: number; max: number; reset?: () => void }) {
  const range = opts.max - opts.min;
  let drag: { y: number; v: number; key: string; id: number } | null = null;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    drag = { y: e.clientY, v: get(), key: "dial" + Math.random(), id: e.pointerId };
  });
  el.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const per = e.shiftKey ? 900 : 180;
    set(drag.v + ((drag.y - e.clientY) / per) * range, drag.key);
  });
  const end = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.id) drag = null;
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
  el.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      set(get() - Math.sign(e.deltaY) * Math.max(1, range / 50), "wheel" + el.dataset.knob);
    },
    { passive: false },
  );
  el.addEventListener("keydown", (e) => {
    const step = Math.max(1, range / 100) * (e.shiftKey ? 10 : 1);
    const big = Math.max(1, range / 10);
    const keys: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: big, PageDown: -big };
    let v: number | null = null;
    if (e.key in keys) v = get() + keys[e.key];
    else if (e.key === "Home") v = opts.min;
    else if (e.key === "End") v = opts.max;
    if (v == null) return;
    e.preventDefault();
    e.stopPropagation();
    set(v, "key" + el.dataset.knob);
  });
  if (opts.reset) el.addEventListener("dblclick", opts.reset);
}

function bind(e: NonNullable<typeof els>) {
  e.scopeWaves.onclick = () => {
    ui.scope = "waves";
    render();
    drawScope(!live?.playing);
  };
  e.scopeXY.onclick = () => {
    ui.scope = "xy";
    render();
    drawScope(!live?.playing);
  };
  e.lockDone.onclick = () => setLock(null);
  dial(e.bpm, () => song.bpm, (v, key) => edit(() => (song.bpm = Math.max(60, Math.min(200, Math.round(v)))), key), { min: 60, max: 200 });
  dial(
    e.vol,
    () => song.vol,
    (v, key) => {
      edit(() => (song.vol = Math.max(0, Math.min(100, Math.round(v)))), key);
      live?.setVolume(song.vol);
    },
    { min: 0, max: 100 },
  );
  e.mood.onclick = () => edit(() => (song.mood = (song.mood + 1) % MOODS.length));
  e.slots.forEach((b, i) => (b.onclick = (ev) => chooseSlot(i, ev.shiftKey)));

  for (const r of e.rack) {
    r.pick.onclick = () => selectDevice(r.d);
    r.mute.onclick = () => {
      edit(() => (song.mute[r.d] = !song.mute[r.d]));
      live?.setMute(r.d, song.mute[r.d]);
    };
  }

  e.knobs.forEach((el, i) =>
    dial(el, () => currentKnobs()[i], (v, key) => setKnob(i, v, key), { min: 0, max: 100, reset: () => resetKnob(i) }),
  );

  e.pads.forEach((b, i) => {
    b.addEventListener("pointerdown", (ev) => {
      if (ev.button > 0) return;
      ev.preventDefault();
      pressPad(i);
    });
    b.addEventListener("click", (ev) => {
      if (ev.detail === 0) pressPad(i); // keyboard Enter or Space
    });
  });

  e.fx.forEach((b) => {
    const id = b.dataset.fx as FxId;
    const off = () => fxHold(id, false);
    b.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      b.setPointerCapture(ev.pointerId);
      fxHold(id, true);
    });
    b.addEventListener("pointerup", off);
    b.addEventListener("pointercancel", off);
    b.addEventListener("lostpointercapture", off);
    b.addEventListener("keydown", (ev) => {
      if ((ev.key === " " || ev.key === "Enter") && !ev.repeat) {
        ev.preventDefault();
        fxHold(id, true);
      }
    });
    b.addEventListener("keyup", (ev) => {
      if (ev.key === " " || ev.key === "Enter") off();
    });
    b.addEventListener("blur", off);
  });

  e.steps.forEach((b, i) => {
    let timer = 0,
      held = false;
    b.addEventListener("pointerdown", (ev) => {
      if (ev.button > 0) return;
      held = false;
      timer = window.setTimeout(() => {
        held = true;
        setLock(i);
      }, 420);
    });
    const cancel = () => clearTimeout(timer);
    b.addEventListener("pointerup", cancel);
    b.addEventListener("pointerleave", cancel);
    b.addEventListener("pointercancel", cancel);
    b.addEventListener("click", (ev) => {
      if (held) return void (held = false);
      if (ev.shiftKey || ui.lock === i) return setLock(i);
      if (ui.lock != null) setLock(null);
      toggleStep(i);
    });
    b.addEventListener("keydown", (ev) => {
      const to = ev.key === "ArrowRight" ? i + 1 : ev.key === "ArrowLeft" ? i - 1 : ev.key === "Home" ? 0 : ev.key === "End" ? STEPS - 1 : -1;
      if (to < 0 || to >= STEPS) return;
      ev.preventDefault();
      ev.stopPropagation();
      e.steps.forEach((s, j) => (s.tabIndex = j === to ? 0 : -1));
      e.steps[to].focus();
    });
  });

  e.play.onclick = togglePlay;
  e.rec.onclick = () => {
    ui.rec = !ui.rec;
    if (ui.rec && !live?.playing) togglePlay();
    else render();
  };
  e.commit.onclick = commit;
  e.undoBtn.onclick = undoLast;
  e.clear.onclick = () =>
    edit(() => {
      song.patterns[ui.pattern][ui.device] = emptyTrack();
      ui.lock = null;
    });
  e.dice.onclick = () => {
    edit(() => {
      song.patterns[ui.pattern][ui.device] = surpriseTrack(ui.device);
      song.knobs[ui.device] = surpriseKnobs(ui.device);
    });
    if (!live?.playing) togglePlay();
  };
  e.mut.onclick = () => edit(() => mutate(song, ui.pattern, ui.device));
  e.saveBtn.onclick = () => void saveLink();
  e.wav.onclick = () => void exportWav();
  e.midi.onclick = () => {
    download(songMidi(song), "sound-lab.mid");
    say("MIDI file downloaded.");
  };
  e.tape.onclick = toggleTape;

  e.micBtn.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    e.micBtn.setPointerCapture(ev.pointerId);
    void micDown();
  });
  e.micBtn.addEventListener("pointerup", micUp);
  e.micBtn.addEventListener("pointercancel", micUp);
  e.fileInput.addEventListener("change", () => {
    const f = e.fileInput.files?.[0];
    if (f) void loadFile(f);
    e.fileInput.value = "";
  });
}

function fxHold(id: FxId, on: boolean) {
  const engine = on ? ensureLive() : live;
  if (!engine) return;
  engine.fx(id, on);
  els?.fx.find((b) => b.dataset.fx === id)?.setAttribute("aria-pressed", String(on));
}

/* Keys: only while Sound Lab is the window in front. */
function active() {
  const w = document.getElementById("app-soundlab");
  return !!w && !w.hidden && w.classList.contains("active") && !!root?.isConnected;
}
function codeOf(e: KeyboardEvent) {
  return e.code || KEY_FALLBACK[e.key.toLowerCase()] || "";
}
function onKeyDown(e: KeyboardEvent) {
  if (!active() || e.defaultPrevented || e.isComposing) return;
  const target = e.target as HTMLElement;
  if (target.closest?.("input,textarea,select,[contenteditable],.top")) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    return undoLast();
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const code = codeOf(e);
  if (e.shiftKey && /^Digit[1-4]$/.test(code)) {
    e.preventDefault();
    return selectDevice(DEVICES[Number(code.slice(5)) - 1]);
  }
  const pad = PAD_KEYS.indexOf(code);
  if (pad >= 0) {
    e.preventDefault();
    if (!e.repeat) pressPad(pad);
    return;
  }
  const fx = FX_KEYS.indexOf(code);
  if (fx >= 0) {
    e.preventDefault();
    if (!e.repeat) fxHold(FX[fx], true);
    return;
  }
  if (e.key === " " && !target.closest?.("button,[role=slider],a")) {
    e.preventDefault();
    togglePlay();
  }
}
function onKeyUp(e: KeyboardEvent) {
  const fx = FX_KEYS.indexOf(codeOf(e));
  if (fx >= 0) fxHold(FX[fx], false);
}
function onEscape(e: KeyboardEvent) {
  if (e.key === "Escape" && ui.lock != null && active()) {
    e.stopPropagation();
    e.preventDefault();
    setLock(null);
  }
}

let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  addEventListener("keydown", onKeyDown);
  addEventListener("keyup", onKeyUp);
  addEventListener("keydown", onEscape, true);
  addEventListener("blur", () => live?.releaseAllFx());
}

/** Mount the instrument into the Sound Lab view. Safe to call every time the view opens. */
export function mountGroove(view: Element | null) {
  const host = view?.querySelector<HTMLElement>("[data-groove]");
  if (!host) return;
  listen();
  if (root !== host || !host.querySelector(".gbx")) {
    root = host;
    els = build(host);
    bind(els);
  }
  render();
  drawScope(true);
  if (live?.playing) loop();
  loadSample();
  if (location.hash.startsWith("#s="))
    void decodeSong(location.hash.slice(3)).then((s) => {
      if (!s) return say("That song link is damaged. Opening your last song instead.");
      song = s;
      ui.pattern = s.chain[0] ?? 0;
      undo.length = 0;
      render();
      say("Song loaded from the link. Press Play.");
    });
}

/** Stop the instrument: the window closed. */
export function stopGroove() {
  if (live?.playing) {
    live.stop();
    live.releaseAllFx();
  }
  stopTape();
  micUp();
  render();
}

/* The desktop's small Sound Lab window: the same song, all four machines at a glance, with its own transport. */
let mini: {
  deck: HTMLElement;
  info: HTMLElement;
  name: HTMLElement;
  grid: HTMLElement;
  rows: HTMLElement[];
  cells: HTMLElement[][];
  play: HTMLButtonElement;
  vol: HTMLInputElement;
} | null = null;
let miniPattern = -1;

function paintMini() {
  if (!mini?.deck.isConnected) return;
  const m = mini;
  const playing = !!live?.playing;
  const p = playing ? live!.playingPattern : ui.pattern;
  miniPattern = p;
  m.info.textContent = `Groovebox · ${song.bpm} BPM · ${MOODS[song.mood].name}`;
  m.name.textContent = PATTERN_NAMES[p];
  m.grid.setAttribute("aria-label", `${PATTERN_NAMES[p]} on four machines`);
  DEVICES.forEach((d, r) => {
    const t = song.patterns[p][d];
    m.cells[r].forEach((c, i) => c.classList.toggle("on", !!t.s[i]));
    m.rows[r].classList.toggle("muted", song.mute[d]);
  });
  m.play.textContent = playing ? "Ⅱ" : "▶";
  m.play.setAttribute("aria-label", playing ? "Stop the groovebox" : "Play the groovebox");
  m.deck.classList.toggle("playing", playing);
  if (document.activeElement !== m.vol) m.vol.value = String(song.vol);
  if (!playing) paintMiniStep(-1, p);
}

function paintMiniStep(step: number, pattern: number) {
  if (!mini?.deck.isConnected) return;
  if (pattern !== miniPattern && step >= 0) paintMini();
  for (const row of mini.cells) row.forEach((c, i) => c.classList.toggle("now", i === step));
}

function stepPattern(d: number) {
  chooseSlot((ui.pattern + d + PATTERNS) % PATTERNS, false);
}

/** Wire the desktop's small Sound Lab window to the groovebox. */
export function mountMini(deck: HTMLElement | null) {
  if (!deck || mini?.deck === deck) return;
  const grid = deck.querySelector<HTMLElement>(".gbxMini");
  const play = deck.querySelector<HTMLButtonElement>("#play");
  const vol = deck.querySelector<HTMLInputElement>("#vol");
  const info = deck.querySelector<HTMLElement>("#channel");
  const name = deck.querySelector<HTMLElement>("#track");
  if (!grid || !play || !vol || !info || !name) return;
  const rows = DEVICES.map((d) => grid.querySelector<HTMLElement>(`[data-device="${d}"]`)!);
  mini = { deck, info, name, grid, rows, cells: rows.map((r) => [...r.querySelectorAll<HTMLElement>("i")]), play, vol };
  play.onclick = () => togglePlay();
  deck.querySelector<HTMLButtonElement>(".gbxPrev")!.onclick = () => stepPattern(-1);
  deck.querySelector<HTMLButtonElement>(".gbxNext")!.onclick = () => stepPattern(1);
  vol.oninput = () => {
    edit(() => (song.vol = Math.max(0, Math.min(100, Math.round(Number(vol.value))))), "vol");
    live?.setVolume(song.vol);
  };
  listen();
  paintMini();
}
