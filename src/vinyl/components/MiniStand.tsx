/**
 * The desktop's small Vinyl window becomes a now-playing stand while the
 * needle is down: the record, how far in, Spotify's player, and the keys.
 */
import { useCallback, useLayoutEffect } from "react";
import { PLAY_LABEL } from "../lib";
import { skip, toggle } from "../state/actions";
import { places } from "../state/places";
import { useVinyl } from "../state/store";
import { Bar, Clock } from "./Deck";
import { NextIcon } from "./Icons";

export function MiniStand({ preview }: { preview: HTMLElement }) {
  const r = useVinyl((s) => s.R[s.current]);
  const phase = useVinyl((s) => s.phase);
  const stream = useVinyl((s) => s.stream);
  const live = phase !== "idle";
  const player = !!r?.spotify && stream !== "surface";
  const slot = useCallback((el: HTMLDivElement | null) => {
    places.miniSlot = el;
  }, []);

  // The sleeves stacked in the window step aside for the stand.
  useLayoutEffect(() => {
    const anchor = preview.querySelector<HTMLElement>(".waxAnchor");
    if (anchor) anchor.hidden = live;
  }, [preview, live]);

  if (!r) return null;
  const note = phase === "runout" ? "End of the preview" : stream === "surface" ? "Surface noise only" : stream === "wait" ? "Cueing…" : phase === "paused" ? "Paused" : "Spotify preview";
  const disc = { "--label": r.pal.label, "--face": r.press.color ?? "#141418", "--turn": r.press.rpm === 45 ? "1.333s" : "1.8s" } as React.CSSProperties;
  return (
    <div className="vnlMini" hidden={!live}>
      <div className="vnlMiniTop">
        <span className={phase === "playing" || phase === "dropping" ? "vnlMiniDisc spinning" : "vnlMiniDisc"} style={disc}>
          <i style={{ backgroundImage: r.cover ? `url("${r.cover}")` : "none" }} />
        </span>
        <div>
          <small>Now spinning</small>
          <strong>{r.title}</strong>
          <span>{r.artist}</span>
        </div>
      </div>
      <Bar className="vnlMiniBar" />
      <p className="vnlMiniNote">
        <span>{note}</span>
        <Clock className="vnlMiniTime" always />
      </p>
      <div className={player ? "vnlMiniSlot" : "vnlMiniSlot empty"} hidden={!player} ref={slot} />
      <div className="vnlMiniBtns">
        <button type="button" className="vnlBtn vnlMiniPlay" onClick={toggle}>
          {PLAY_LABEL[phase]}
        </button>
        <button type="button" className="vnlKey" aria-label="Next record" title="Next record" onClick={() => skip(1)}>
          <NextIcon />
        </button>
        <a href="/vinyl/" data-action="vinyl" className="vnlBtn">
          Open the deck
        </a>
      </div>
    </div>
  );
}
