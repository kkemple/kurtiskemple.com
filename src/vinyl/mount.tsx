/**
 * The Vinyl app, as the desktop (src/desktop/app.js) sees it: a listening
 * room, built once and moved into whichever view shows it (the crate at
 * /vinyl/ and each record's own address), so what is on the deck carries over.
 *
 * The room is one React root (./components/Room). These four calls are the
 * desktop's way in; each changes the store and lets React draw.
 */
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import type { VinylRecord } from "./data";
import { randomPick } from "./lib";
import { cue, lift, onAddress, start } from "./state/actions";
import { store } from "./state/store";
import { App } from "./components/Room";

let root: Root | null = null;
/** The root's own element: the desktop moves it between views, and React keeps drawing into it. */
const host = typeof document === "undefined" ? null : Object.assign(document.createElement("div"), { className: "vnlHost" });
let mini: { host: HTMLElement; preview: HTMLElement } | null = null;

function render() {
  if (!host) return;
  root ??= createRoot(host);
  root.render(<App mini={mini} />);
}

export function initVinyl(records: VinylRecord[], address: (i: number | null) => void) {
  store.dispatch({ type: "init", R: records, current: randomPick(records) });
  onAddress(address);
  start();
  render();
}

/** Show the room in a view. pick is the record whose address was opened. */
export function mountVinyl(node: HTMLElement, pick?: number) {
  const slot = node.querySelector<HTMLElement>("[data-vinyl]");
  const s = store.get();
  if (!slot || !host || !s.R.length) return;
  for (const el of node.querySelectorAll<HTMLElement>(".vnlServer")) el.hidden = true;
  if (host.parentElement !== slot) slot.replaceChildren(host);
  if (pick != null && pick !== s.current && s.phase !== "idle") lift(true);
  const status = pick == null ? `Pulled from the crate: ${s.R[s.current].title.replace(/[.!?]$/, "")}. Press Play, or dig for another.` : "";
  // Drawn before this returns: the desktop lays out the view next.
  flushSync(() => store.dispatch({ type: "show", pick, status }));
  if (store.get().phase === "idle") cue();
}

/** The small window's preview becomes the now-playing stand while a record plays. */
export function mountVinylMini(preview: HTMLElement | null) {
  if (!preview) return;
  const el = document.createElement("div");
  el.className = "vnlHost";
  preview.append(el);
  mini = { host: el, preview };
  flushSync(render);
}

export function stopVinyl() {
  lift(true);
}
