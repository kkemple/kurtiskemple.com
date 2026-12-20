import { useGroove } from "../hooks";
import { clearTrack, commit, exportMidi, exportWav, mutateTrack, saveLink, surprise, togglePlay, toggleRec, toggleTape, undoLast } from "../store";

/** The bottom row: play and record, edit the part, and take the song away. */
export function Transport() {
  const { playing, rec, edited, rendering, tape } = useGroove();
  return (
    <div className="gbxTransport">
      <div className="gbxGroup">
        <button type="button" className="gbxPlay" aria-pressed={playing} onClick={togglePlay}>
          {playing ? "Stop" : "Play"}
        </button>
        <button type="button" className="gbxRec" aria-pressed={rec} onClick={toggleRec}>
          Rec
        </button>
        <button type="button" title="Copy this pattern into the next slot and play it after this one" onClick={commit}>
          Commit
        </button>
      </div>
      <div className="gbxGroup">
        <button type="button" disabled={!edited} onClick={undoLast}>
          Undo
        </button>
        <button type="button" onClick={clearTrack}>
          Clear
        </button>
        <button type="button" title="A new part for this machine" onClick={surprise}>
          Surprise me
        </button>
        <button type="button" title="Nudge this machine's knobs and a couple of steps" onClick={mutateTrack}>
          Mutate
        </button>
      </div>
      <div className="gbxGroup gbxOut">
        <button type="button" className="gbxSave" onClick={() => void saveLink()}>
          Save link
        </button>
        <button type="button" disabled={rendering} onClick={() => void exportWav()}>
          {rendering ? "Rendering…" : "WAV"}
        </button>
        <button type="button" onClick={exportMidi}>
          MIDI
        </button>
        <button type="button" className="gbxTape" aria-pressed={tape != null} title="Record what you play, up to a minute" onClick={toggleTape}>
          {tape == null ? "Tape" : `● 0:${String(tape).padStart(2, "0")}`}
        </button>
      </div>
    </div>
  );
}
