/**
 * The listening room: the turntable on one side, the collection on the other.
 * The app's one React root renders it, and the small window's stand through a
 * portal, so both read the same state.
 */
import { useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { useSpotifyHost } from "../hooks";
import { useVinyl } from "../state/store";
import { Browse } from "./Browse";
import { Deck } from "./Deck";
import { MiniStand } from "./MiniStand";

export function App({ mini }: { mini: { host: HTMLElement; preview: HTMLElement } | null }) {
  const shown = useVinyl((s) => s.shown);
  const live = useVinyl((s) => s.phase !== "idle");
  useSpotifyHost();

  // The dock's tab glows while a record spins, even with the window shrunk.
  useLayoutEffect(() => {
    document.querySelector("main")?.toggleAttribute("data-vinyl-live", live);
  }, [live]);

  return (
    <>
      {shown && (
        <div className={live ? "vnlRoom live" : "vnlRoom"}>
          <Deck />
          <Browse />
        </div>
      )}
      {mini && createPortal(<MiniStand preview={mini.preview} />, mini.host)}
    </>
  );
}
