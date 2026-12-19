/**
 * Taking a song out of Sound Lab: a WAV rendered offline through the same
 * graph the instrument plays, a Standard MIDI File of its notes, and a live
 * recording of whatever comes out of the speakers.
 */
import { DEVICES, ROOT_NOTE, STEPS, semitone, type Song } from "./song";
import { buildGraph, scheduleStep, stepSeconds } from "./engine";

/** The patterns in play order: the chain, repeated so a one-bar loop is still a few seconds long. */
export function playOrder(song: Song) {
  const chain = song.chain.length ? song.chain : [0];
  const times = Math.max(1, Math.ceil(4 / chain.length));
  return Array.from({ length: times }, () => chain).flat();
}

export async function renderWav(song: Song, sample: AudioBuffer | null, sampleRate = 44100): Promise<Blob> {
  const order = playOrder(song);
  const dur = stepSeconds(song.bpm);
  const tail = 2.2;
  const seconds = order.length * STEPS * dur + tail;
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const g = buildGraph(ctx, { live: false });
  g.master.gain.value = (song.vol / 100) ** 2;
  g.sample = sample;
  let t = 0.02;
  for (const pattern of order)
    for (let step = 0; step < STEPS; step++) {
      scheduleStep(g, song, pattern, step, t, dur);
      t += dur;
    }
  const buffer = await ctx.startRendering();
  return encodeWav(buffer);
}

/** 16-bit PCM WAV. */
export function encodeWav(buffer: AudioBuffer): Blob {
  const channels = buffer.numberOfChannels,
    frames = buffer.length,
    rate = buffer.sampleRate;
  const data = channels * frames * 2;
  const view = new DataView(new ArrayBuffer(44 + data));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + data, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, data, true);
  const chans = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c));
  let at = 44;
  for (let i = 0; i < frames; i++)
    for (let c = 0; c < channels; c++) {
      const s = Math.max(-1, Math.min(1, chans[c][i]));
      view.setInt16(at, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      at += 2;
    }
  return new Blob([view.buffer], { type: "audio/wav" });
}

/* MIDI: format 1, 96 ticks per quarter note, one track per machine. Drums on channel 10 with General MIDI notes. */
const PPQ = 96;
const GM_DRUMS = [36, 38, 39, 42, 46, 37, 70, 56, 45, 47, 50, 75, 35, 49, 81, 76];

function vlq(n: number) {
  const out = [n & 0x7f];
  while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
  return out;
}
function chunk(type: string, body: number[]) {
  const len = body.length;
  return [...[...type].map((c) => c.charCodeAt(0)), (len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255, ...body];
}

export function songMidi(song: Song): Blob {
  const order = playOrder(song);
  const tick = PPQ / 4;
  const tempo = Math.round(60_000_000 / song.bpm);
  const tracks: number[][] = [[0, 0xff, 0x51, 3, (tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255, 0, 0xff, 0x2f, 0]];
  DEVICES.forEach((d, i) => {
    if (song.mute[d]) return;
    const channel = d === "drum" ? 9 : i - 1;
    const events: { at: number; on: boolean; note: number }[] = [];
    order.forEach((pattern, bar) => {
      const s = song.patterns[pattern][d].s;
      for (let step = 0; step < STEPS; step++) {
        const at = (bar * STEPS + step) * tick;
        const notes =
          d === "drum"
            ? GM_DRUMS.filter((_, p) => s[step] & (1 << p))
            : s[step]
              ? [ROOT_NOTE[d] + semitone(song.mood, s[step] - 1)]
              : [];
        for (const note of notes) {
          events.push({ at, on: true, note });
          events.push({ at: at + tick - 2, on: false, note });
        }
      }
    });
    events.sort((a, b) => a.at - b.at || Number(a.on) - Number(b.on));
    const name = [...("Sound Lab " + d)].map((c) => c.charCodeAt(0));
    const body = [0, 0xff, 0x03, name.length, ...name];
    let last = 0;
    for (const e of events) {
      body.push(...vlq(e.at - last), (e.on ? 0x90 : 0x80) | channel, e.note, e.on ? 100 : 0);
      last = e.at;
    }
    body.push(0, 0xff, 0x2f, 0);
    tracks.push(body);
  });
  const header = chunk("MThd", [0, 1, 0, tracks.length, 0, PPQ]);
  return new Blob([new Uint8Array([...header, ...tracks.flatMap((t) => chunk("MTrk", t))])], { type: "audio/midi" });
}

/** The recording format this browser can write, and the file extension to give it. */
export function takeFormat(): { mime: string; ext: string } | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const [mime, ext] of [
    ["audio/webm;codecs=opus", "webm"],
    ["audio/mp4", "m4a"],
    ["audio/ogg;codecs=opus", "ogg"],
    ["audio/webm", "webm"],
  ])
    if (MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  return { mime: "", ext: "webm" };
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
