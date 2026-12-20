/**
 * What the room does: pull a record, play, pause, lift the needle. Each
 * command changes the store and drives the turntable's sound and Spotify's
 * player (../deck). Timers and the preview clock belong to the record that
 * started them: lifting the needle cancels them all.
 */
import * as deck from "../deck";
import { PREVIEW_MS } from "../lib";
import { places } from "./places";
import { progress, store } from "./store";

const get = store.get;
const dispatch = store.dispatch;


let address: (i: number | null) => void = () => {};
export function onAddress(fn: (i: number | null) => void) {
  address = fn;
}

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const say = (text: string) => dispatch({ type: "say", text });
const claimAudio = () => window.dispatchEvent(new CustomEvent("kk:audio", { detail: { who: "vinyl" } }));

let token = 0;
let timers: number[] = [];
let clock = 0;
const later = (fn: () => void, ms: number) => void timers.push(window.setTimeout(fn, ms));
function cancelAll() {
  ++token;
  timers.forEach(clearTimeout);
  timers = [];
  cancelAnimationFrame(clock);
}

/* The crate's sound */

let lastTick = 0;
/** The soft flick of a cover going past, kept out from under Spotify. */
export function tick(allowStart = false) {
  const { stream, phase } = get();
  const now = performance.now();
  if (now - lastTick < 28 || ((stream === "spotify" || stream === "wait") && phase !== "idle" && phase !== "paused")) return;
  lastTick = now;
  deck.flick(allowStart);
}

/* Browsing */

export function setFront(i: number) {
  dispatch({ type: "front", i });
}

/** Put a record on the deck. Picking another while one plays keeps the music going. */
export function pull(i: number, fromPointer: boolean) {
  const s = get();
  if (i === s.current) {
    if (s.phase === "idle" || s.phase === "paused" || s.phase === "runout") toggle();
    return;
  }
  const keepPlaying = s.phase === "playing" || s.phase === "dropping";
  if (s.phase !== "idle") lift(true);
  dispatch({ type: "load", i });
  address(i);
  if (keepPlaying) drop();
  else {
    const r = s.R[i];
    say(`On the deck: ${r.title} by ${r.artist}.`);
    cue();
  }
  const stage = places.stage;
  if (fromPointer && stage) {
    const top = stage.getBoundingClientRect();
    if (top.bottom < 0 || top.top > innerHeight - 80) stage.scrollIntoView({ block: "nearest", behavior: reduced() ? "instant" : "smooth" });
  }
}

/** Previous or next record in the crate as it is filtered. */
export function skip(dir: 1 | -1) {
  const s = get();
  const list = s.ids.length ? s.ids : s.R.map((_, i) => i);
  const at = list.indexOf(s.current);
  const i = list[(at < 0 ? (dir > 0 ? 0 : list.length - 1) : at + dir + list.length) % list.length];
  setFront(i);
  pull(i, false);
}

/** A record at random from those shown, not the one on the deck. */
export function dig() {
  const s = get();
  const pool = s.ids.length ? s.ids : s.R.map((_, i) => i);
  const others = pool.filter((i) => i !== s.current);
  const from = others.length ? others : pool;
  const i = from[Math.floor(Math.random() * from.length)];
  setFront(i);
  pull(i, true);
}

/* Playing */

/** The one play control: play, pause, resume, or play again. */
export function toggle() {
  const { phase } = get();
  if (phase === "idle" || phase === "runout") drop();
  else if (phase === "paused") resume();
  else if (phase === "playing") pause();
  else lift();
}

/** Load the record into Spotify's player without playing, so a click plays at once. */
export function cue() {
  const r = get().R[get().current];
  if (!r.spotify) return;
  void deck.spotifyCue(r.spotify, false).then(() => dispatch({ type: "spotify", failed: deck.spotifyFailed() }));
}

function drop() {
  const s = get();
  const r = s.R[s.current];
  if (s.phase !== "idle") lift(true);
  const mine = ++token;
  claimAudio();
  progress.set(0);
  const stream = r.spotify && !deck.spotifyFailed() ? "wait" : "surface";
  dispatch({ type: "playback", phase: "dropping", stream, duration: PREVIEW_MS });
  say(`Cueing ${r.title}…`);
  if (stream === "surface") {
    later(() => token === mine && deck.needleDrop(), reduced() ? 0 : 650);
    later(() => token === mine && surface(r.spotify ? "Spotify’s player didn’t load, so here’s the surface noise." : "Not on Spotify, so here’s the surface noise."), 700);
    return;
  }
  void deck.spotifyPlay(r.spotify).then((ok) => {
    dispatch({ type: "spotify", failed: deck.spotifyFailed() });
    if (token !== mine) return;
    if (!ok) {
      deck.needleDrop();
      return surface("Spotify’s player didn’t load, so here’s the surface noise.");
    }
    later(() => {
      if (token === mine && get().stream === "wait") say("Press play on the Spotify player to start the preview.");
    }, 3500);
  });
}

/** No stream: the needle rides the groove for a preview's length over surface noise. */
function surface(message: string) {
  dispatch({ type: "playback", phase: "playing", stream: "surface" });
  deck.surfaceOnly();
  say(message);
  runClock();
}

function runClock() {
  const mine = token,
    duration = get().duration,
    t0 = performance.now() - progress.get() * duration;
  cancelAnimationFrame(clock);
  const frame = (t: number) => {
    if (token !== mine || get().phase !== "playing") return;
    progress.set((t - t0) / duration);
    if (progress.get() >= 1) runout();
    else clock = requestAnimationFrame(frame);
  };
  clock = requestAnimationFrame(frame);
}

export function pause() {
  const s = get();
  if (s.phase !== "playing") return;
  if (s.stream === "spotify") deck.spotifyPause();
  cancelAnimationFrame(clock);
  paused("Paused.");
}

/** A paused deck is quiet: the platter stops and the needle stays where it was. */
function paused(message: string) {
  dispatch({ type: "playback", phase: "paused" });
  deck.surfaceOff();
  say(message);
}

function resume() {
  const s = get();
  claimAudio();
  dispatch({ type: "playback", phase: "playing" });
  if (s.stream === "spotify") {
    deck.spotifyResume();
    deck.duck();
  } else {
    deck.surfaceOnly();
    runClock();
  }
  say(`Playing ${s.R[s.current].title}.`);
}

function runout() {
  const s = get();
  const mine = token;
  cancelAnimationFrame(clock);
  progress.set(1);
  dispatch({ type: "playback", phase: "runout" });
  deck.runout(s.R[s.current].press.rpm);
  say("That’s the end of the preview. Play it again, or pick another record.");
  later(() => token === mine && lift(), 14000);
}

/** Lift the needle. Quietly, when something else takes over the sound or another record goes on. */
export function lift(quiet = false) {
  const s = get();
  if (s.phase === "idle") return;
  cancelAll();
  if (quiet) deck.surfaceOff();
  else deck.needleLift();
  if (s.stream === "spotify" || s.stream === "wait") deck.spotifyPause();
  progress.set(0);
  dispatch({ type: "playback", phase: "idle", stream: "none" });
  if (!quiet) say("Needle up.");
}

/** Spotify's player reports its state: started here or from its own button, paused, or at the end. */
function synced(u: deck.PlaybackUpdate) {
  const s = get();
  const r = s.R[s.current];
  if (s.stream === "surface" || !r || deck.spotifyLoaded() !== r.spotify) return;
  if (u.duration && u.duration !== s.duration) dispatch({ type: "playback", phase: s.phase, duration: u.duration });
  if (!u.isPaused) {
    if (s.phase !== "playing" || s.stream !== "spotify") {
      if (s.phase === "idle" || s.phase === "runout") {
        cancelAll();
        claimAudio();
      }
      dispatch({ type: "playback", phase: "playing", stream: "spotify" });
      deck.duck();
      say(`Playing a preview of ${r.title}.`);
    }
  } else if (s.phase === "idle") {
    return;
  } else if (u.duration && u.position >= u.duration - 600) {
    if (s.phase !== "runout") runout();
    return;
  } else if (s.stream === "spotify" && s.phase === "playing") {
    paused("Paused.");
  }
  if (u.duration && get().phase !== "runout") progress.set(u.position / u.duration);
}

let started = false;
/** Listen to Spotify's player and to the rest of the desktop's sound, once. */
export function start() {
  if (started) return;
  started = true;
  deck.onPlayback(synced);
  window.addEventListener("kk:audio", (e) => {
    if ((e as CustomEvent).detail?.who !== "vinyl") lift(true);
  });
}
