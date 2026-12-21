/** Chess in Ink: the island its Labs page renders (src/components/desktop/views/Experiment.astro). */
import { useState } from "react";
import { games } from "../games";
import { createInk, strokes } from "../studies/ink";
import { LiveStage, Seek, useStage } from "./stage";
import { Slider } from "./Slider";

const SPEED = 0.75;
const LIMIT = 2_000_000;

export default function ChessInInk({ n }: { n: number }) {
  const [game, setGame] = useState(0);
  /** A game the visitor loaded. It stays on this device. */
  const [own, setOwn] = useState<string | null>(null);
  const [speed, setSpeed] = useState(SPEED);
  const [board, setBoard] = useState(true);
  const [pgn, setPgn] = useState("");
  const [error, setError] = useState("");
  // The first game starts finished, so the page opens on a whole print.
  const [model] = useState(() => {
    const m = createInk(strokes(games[0].pgn), SPEED);
    m.position = m.end;
    return m;
  });
  const stage = useStage(model);

  const paint = (i: number, source: string) => {
    const moves = strokes(source);
    stage.pause();
    setGame(i);
    setError("");
    model.setGame(moves);
    stage.change();
  };
  const load = (text: string) => {
    try {
      if (text.length > LIMIT) throw new Error("Too long");
      paint(games.length, text);
      setOwn(text);
    } catch {
      setError("Couldn’t read that game. Use a single standard chess PGN under 2 MB with legal moves.");
    }
  };

  return (
    <LiveStage
      n={n}
      stage={stage}
      playLabel="Paint game"
      paper
      onReset={() => {
        setBoard(true);
        setSpeed(SPEED);
        setError("");
        Object.assign(model, { showBoard: true, rate: 1 / SPEED, position: 0 });
      }}
    >
      <label className="labField">
        Game
        <select value={game} onChange={(e) => {
          const i = Number(e.currentTarget.value);
          paint(i, i < games.length ? games[i].pgn : own!);
        }}>
          {games.map((g, i) => (
            <option key={g.name} value={i}>{g.name}</option>
          ))}
          {own != null && <option value={games.length}>Your PGN</option>}
        </select>
      </label>
      <Slider
        label="Seconds per stroke"
        value={speed}
        min={0.15}
        max={2}
        step={0.05}
        text={speed + " s"}
        onChange={(v) => {
          setSpeed(v);
          model.rate = 1 / v;
          stage.change(true);
        }}
      />
      <Seek stage={stage} label="Stroke" />
      <label className="labCheck">
        <input
          type="checkbox"
          checked={board}
          onChange={(e) => {
            setBoard(e.currentTarget.checked);
            model.showBoard = e.currentTarget.checked;
            stage.change();
          }}
        />{" "}
        Show board while painting
      </label>
      <details>
        <summary>Use your own game</summary>
        <p>Choose a standard chess PGN or paste one game below. Your moves stay on this device.</p>
        <input
          type="file"
          aria-label="Choose a PGN file"
          accept=".pgn,.txt"
          onChange={async (e) => {
            const input = e.currentTarget;
            const chosen = input.files?.[0];
            if (!chosen) return;
            try {
              if (chosen.size > LIMIT) throw new Error("Too big");
              const text = await chosen.text();
              if (input.files?.[0] !== chosen) return;
              setPgn(text);
              load(text);
            } catch {
              setError("Choose a readable PGN file under 2 MB.");
            }
          }}
        />
        <label className="labField">
          PGN
          <textarea rows={5} spellCheck={false} placeholder="1. e4 e5 2. Nf3 Nc6" value={pgn} onChange={(e) => setPgn(e.currentTarget.value)} />
        </label>
        <div className="toolBtns">
          <button type="button" onClick={() => load(pgn)}>Load game</button>
        </div>
        <p role="alert" hidden={!error}>{error}</p>
      </details>
    </LiveStage>
  );
}
