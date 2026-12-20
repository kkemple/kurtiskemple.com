/**
 * The desktop's small Sound Lab window: a pocket groovebox, the island the
 * preview renders (src/components/desktop/previews/Music.astro). It shows
 * the pattern playing on all four machines and has its own transport, on
 * the same song as the full instrument.
 */
import type { CSSProperties } from "react";
import { DEVICES, DEVICE_INFO, MOODS, PATTERN_NAMES, STEPS } from "../song";
import { useGroove, usePlayhead } from "../hooks";
import { setVolume, stepPattern, togglePlay } from "../store";
import { cx } from "./keys";

export default function GrooveMini() {
  const { song, playing, playingPattern, pattern } = useGroove();
  const head = usePlayhead();
  const p = playing ? playingPattern : pattern;
  const name = PATTERN_NAMES[p];
  return (
    <div className={cx("deck gbxPocket", playing && "playing")}>
      <div className="tune">
        <div className="spk" aria-hidden="true" />
        <div>
          <small id="channel">{`Groovebox · ${song.bpm} BPM · ${MOODS[song.mood].name}`}</small>
          <b id="track">{name}</b>
          <div id="wave" className="gbxMini" role="img" aria-label={`${name} on four machines`}>
            {DEVICES.map((d) => (
              <div key={d} data-device={d} className={cx(song.mute[d] && "muted") || undefined} style={{ "--paint": DEVICE_INFO[d].paint } as CSSProperties}>
                {Array.from({ length: STEPS }, (_, i) => (
                  <i key={i} className={cx(!!song.patterns[p][d].s[i] && "on", playing && head.step === i && "now") || undefined} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="transport">
        <button type="button" className="gbxPrev" aria-label="Previous pattern" onClick={() => stepPattern(-1)}>
          ◀◀
        </button>
        <button type="button" id="play" aria-label={playing ? "Stop the groovebox" : "Play the groovebox"} onClick={togglePlay}>
          {playing ? "Ⅱ" : "▶"}
        </button>
        <button type="button" className="gbxNext" aria-label="Next pattern" onClick={() => stepPattern(1)}>
          ▶▶
        </button>
        <input
          type="range"
          id="vol"
          value={song.vol}
          min={0}
          max={100}
          aria-label="Groovebox volume"
          onChange={(e) => setVolume(Number(e.currentTarget.value), "vol")}
        />
      </div>
    </div>
  );
}
