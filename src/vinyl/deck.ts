/**
 * The turntable's sound and its link to Spotify.
 *
 * The room's own sounds (needle drop, surface noise, the run-out tick) are
 * synthesized here and belong to this site. They play around the music,
 * never under it: Spotify's terms forbid overlapping its audio, so the
 * surface noise ducks to silence while a preview plays.
 *
 * Spotify plays in its own embed, which must stay visible. One embed lives
 * for the whole session in a host that floats over whichever window shows
 * the deck: moving an iframe in the page reloads it and stops the music.
 */

/* Synthesized atmosphere */

let ctx: AudioContext | null = null;
let master: GainNode;
let surface: GainNode;
let surfaceSrc: AudioBufferSourceNode | null = null;
let tickTimer = 0;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    surface = ctx.createGain();
    surface.gain.value = 0;
    surface.connect(master);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Six seconds of surface noise: faint hiss, sparse clicks, the odd pop. */
function surfaceBuffer(c: AudioContext) {
  const len = Math.floor(c.sampleRate * 6);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp += 0.18 * (Math.random() * 2 - 1 - lp);
      d[i] = lp * 0.035;
    }
    // Clicks: about 14 a second, mostly tiny, now and then loud.
    let t = 0;
    while ((t += -Math.log(Math.random()) / 14) < 6) {
      const at = Math.floor(t * c.sampleRate);
      const amp = Math.random() ** 3 * 0.32 * (Math.random() < 0.5 ? -1 : 1);
      const n = Math.floor(c.sampleRate * (0.0002 + Math.random() * 0.0016));
      for (let k = 0; k < n && at + k < len; k++) d[at + k] += amp * Math.exp((-5 * k) / n);
    }
    // Pops: one every few seconds, softer and longer.
    for (let p = 0; p < 2; p++) {
      const at = Math.floor(Math.random() * (len - 2000));
      const n = Math.floor(c.sampleRate * 0.012);
      let v = 0;
      for (let k = 0; k < n; k++) {
        v += 0.3 * ((Math.random() * 2 - 1) * Math.exp((-4 * k) / n) - v);
        d[at + k] += v * 0.5;
      }
    }
  }
  return buf;
}

function surfaceOn(level: number, ramp = 0.25) {
  const c = audio();
  if (!surfaceSrc) {
    surfaceSrc = c.createBufferSource();
    surfaceSrc.buffer = surfaceBuffer(c);
    surfaceSrc.loop = true;
    surfaceSrc.connect(surface);
    surfaceSrc.start();
  }
  surface.gain.cancelScheduledValues(c.currentTime);
  surface.gain.setTargetAtTime(level, c.currentTime, ramp / 3);
}

/** The stylus meeting the lead-in: a low thump and a brush of noise. */
export function needleDrop() {
  const c = audio();
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.setValueAtTime(72, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.12);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.42, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.2);
  burst(0.03, 0.12, 1800);
  surfaceOn(0.55, 0.3);
}

/** A sleeve flicking past in the crate: a dry, quiet tick. */
export function flick(allowStart: boolean) {
  // The wheel isn't a gesture that may start sound; a click or a key is.
  if (!ctx && !allowStart) return;
  if (ctx && ctx.state !== "running" && !allowStart) return;
  burst(0.011, 0.07, 2900 + Math.random() * 600);
}

/** Lifting off: a short scratch. */
export function needleLift() {
  if (!ctx) return;
  burst(0.07, 0.06, 2600);
  surfaceOff();
}

function burst(seconds: number, level: number, hz: number) {
  const c = audio();
  const n = Math.floor(c.sampleRate * seconds);
  const b = c.createBuffer(1, n, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource();
  const f = c.createBiquadFilter();
  const g = c.createGain();
  s.buffer = b;
  f.type = "bandpass";
  f.frequency.value = hz;
  f.Q.value = 0.9;
  g.gain.value = level;
  s.connect(f).connect(g).connect(master);
  s.start();
}

/** Spotify is playing: the room goes quiet. */
export function duck() {
  if (ctx) surfaceOn(0, 0.15);
  stopTick();
}
/** Between songs or with no stream: surface noise only. */
export function surfaceOnly() {
  surfaceOn(0.55);
}
export function surfaceOff() {
  if (!ctx || !surfaceSrc) return;
  surface.gain.cancelScheduledValues(ctx.currentTime);
  surface.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
  stopTick();
}

/** The locked run-out groove: noise and a soft tick once a revolution. */
export function runout(rpm: 33 | 45) {
  surfaceOn(0.45);
  stopTick();
  const every = rpm === 45 ? 1333 : 1800;
  const tick = () => burst(0.004, 0.5, 900);
  tick();
  tickTimer = window.setInterval(tick, every);
}
function stopTick() {
  clearInterval(tickTimer);
  tickTimer = 0;
}

/* Spotify */

interface Controller {
  loadUri(uri: string): void;
  play(): void;
  pause(): void;
  resume(): void;
  togglePlay(): void;
  addListener(event: string, fn: (e: { data: Record<string, unknown> }) => void): void;
}
interface IFrameAPI {
  createController(el: HTMLElement, opts: Record<string, unknown>, cb: (c: Controller) => void): void;
}
export interface PlaybackUpdate {
  position: number;
  duration: number;
  isPaused: boolean;
}

let apiPromise: Promise<IFrameAPI | null> | null = null;
let controller: Controller | null = null;
let ready: Promise<Controller | null> | null = null;
let loaded = "";
let host: HTMLElement | null = null;
const listeners = new Set<(u: PlaybackUpdate) => void>();

function loadApi() {
  apiPromise ??= new Promise((resolve) => {
    const done = (api: IFrameAPI | null) => {
      clearTimeout(timer);
      resolve(api);
    };
    const timer = window.setTimeout(() => done(null), 8000);
    (window as unknown as { onSpotifyIframeApiReady: (api: IFrameAPI) => void }).onSpotifyIframeApiReady = (api) => done(api);
    const s = document.createElement("script");
    s.src = "https://open.spotify.com/embed/iframe-api/v1";
    s.async = true;
    s.onerror = () => done(null);
    document.head.append(s);
  });
  return apiPromise;
}

/** The one floating box the embed lives in. */
export function playerHost() {
  if (!host) {
    host = document.createElement("div");
    host.className = "vnlPlayer";
    host.hidden = true;
    host.append(document.createElement("div"));
    (document.querySelector(".space") ?? document.body).append(host);
  }
  return host;
}

let failed = false;

/**
 * Load an album into the embed, and play it when asked. Loading ahead of a
 * click makes play start at once, and lets the embed's own button work.
 * Resolves false when Spotify can't be reached.
 */
export async function spotifyCue(albumId: string, play: boolean): Promise<boolean> {
  const uri = `spotify:album:${albumId}`;
  if (!ready) {
    ready = loadApi().then(
      (api) =>
        api &&
        new Promise<Controller | null>((resolve) => {
          const el = playerHost().firstElementChild as HTMLElement;
          const timer = window.setTimeout(() => resolve(null), 8000);
          api.createController(el, { uri, width: "100%", height: 152 }, (c) => {
            clearTimeout(timer);
            controller = c;
            loaded = uri;
            c.addListener("playback_update", (e) => {
              const d = e.data as { position: number; duration: number; isPaused: boolean };
              for (const fn of listeners) fn({ position: d.position, duration: d.duration, isPaused: d.isPaused });
            });
            resolve(c);
          });
        }),
    );
  }
  const c = await ready;
  failed = !c;
  if (!c) {
    // Try again on the next cue: the network may come back.
    ready = null;
    apiPromise = null;
    return false;
  }
  if (loaded !== uri) {
    c.loadUri(uri);
    loaded = uri;
  }
  if (play) c.play();
  return true;
}

export const spotifyPlay = (albumId: string) => spotifyCue(albumId, true);
/** The album the embed holds, as an id. */
export const spotifyLoaded = () => loaded.replace("spotify:album:", "");
export const spotifyFailed = () => failed;
export function spotifyResume() {
  controller?.resume();
}
export function spotifyPause() {
  controller?.pause();
}
export function onPlayback(fn: (u: PlaybackUpdate) => void) {
  listeners.add(fn);
}
export const spotifyReady = () => !!controller;
