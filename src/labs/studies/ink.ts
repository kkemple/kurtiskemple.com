/**
 * Chess in Ink: a game painted one brush stroke a move. Position counts
 * strokes; one past the last fades the board away.
 */
import { Chess, type PieceSymbol } from "chess.js";
import { clamp, dot, random, type Pen } from "../draw";
import type { Instrument } from "../player";

export type Stroke = {
  from: string;
  to: string;
  piece: PieceSymbol;
  capture: boolean;
  color: string;
  label: string;
};

/** A game's strokes. Throws on a PGN chess.js can't read or a game with no moves. */
export function strokes(pgn: string) {
  const game = new Chess();
  game.loadPgn(pgn.trim());
  const result: Stroke[] = [];
  for (const m of game.history({ verbose: true })) {
    const white = m.color === "w";
    const color = white ? "#c1432e" : "#233d63";
    const label = (white ? "White · " : "Black · ") + m.san;
    result.push({ from: m.from, to: m.to, piece: m.piece, capture: !!m.captured, color, label });
    if (m.isKingsideCastle() || m.isQueensideCastle()) {
      const rank = white ? "1" : "8",
        short = m.isKingsideCastle();
      result.push({
        from: (short ? "h" : "a") + rank,
        to: (short ? "f" : "d") + rank,
        piece: "r",
        capture: false,
        color,
        label: label + " · rook",
      });
    }
  }
  if (!result.length) throw new Error("Empty game");
  return result;
}

const pitch = 122,
  edge = 52,
  scale = 800 / 1080;
const center = (n: number) => edge + pitch * (n + 0.5);
const coords = (sq: string) => [center(sq.charCodeAt(0) - 97), center(8 - Number(sq[1]))];

function board(ctx: Pen, opacity: number) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.globalAlpha = opacity;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#30281e28";
  ctx.fillStyle = "#30281e76";
  ctx.font = "28px Georgia,serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const s = edge + i * pitch;
    ctx.moveTo(edge, s);
    ctx.lineTo(1080 - edge, s);
    ctx.moveTo(s, edge);
    ctx.lineTo(s, 1080 - edge);
    if (i < 8) {
      ctx.fillText("abcdefgh"[i], center(i), 1080 - edge / 2);
      ctx.fillText(String(8 - i), edge / 2, center(i));
    }
  }
  ctx.stroke();
  ctx.restore();
}

// Radius, curvature, tip length and pressure along the path, by piece.
const brushes = {
  p: [14, 5, 7, 0.69, 1.04, 0.98, 0.77, 0.46],
  n: [22, 36, 14, 0.4, 1.02, 0.96, 0.58, 0.19],
  b: [17, 11, 18, 0.76, 1.03, 0.77, 0.46, 0.11],
  r: [26, 3, 8, 0.96, 1.03, 0.95, 0.91, 0.81],
  q: [32, 17, 22, 0.84, 1.09, 0.99, 0.66, 0.27],
  k: [23, 9, 5, 0.54, 1.08, 1.04, 0.92, 0.52],
};

function brush(ctx: Pen, move: Stroke, index: number, fraction: number) {
  const [x, y] = coords(move.from),
    [u, v] = coords(move.to);
  const length = Math.hypot(u - x, v - y);
  const [radius, bend, fringe, ...pressure] = brushes[move.piece];
  const rand = random(7919 * (index + 1) + 1481);
  const size = radius * (0.88 + 0.24 * rand()) * (move.capture ? 1.09 : 1);
  const curve = bend * (rand() > 0.5 ? -1 : 1);
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(v - y, u - x));
  ctx.strokeStyle = move.color;
  ctx.lineCap = "round";
  for (let i = 0; i < 84; i++) {
    const offset = (i / 42 - 1) * size * (0.94 + 0.12 * rand());
    const start = (rand() - 0.65) * radius * 0.65;
    const finish = length + (rand() - 0.4) * fringe;
    const wave = rand() * 6.28;
    ctx.globalAlpha = 0.11 + 0.48 * rand();
    ctx.lineWidth = 0.6 + rand() * size * 0.105;
    ctx.beginPath();
    const steps = Math.ceil(length / 7);
    for (let k = 0; k <= steps; k++) {
      const t = Math.min(k / steps, fraction);
      const j = Math.min(3, Math.floor(4 * t));
      const width = pressure[j] + (pressure[j + 1] - pressure[j]) * (4 * t - j);
      const wobble = 0.92 * Math.sin(25 * t + wave) + 0.65 * Math.sin(47 * t + wave);
      ctx.lineTo(start + (finish - start) * t, offset * width + curve * Math.sin(Math.PI * t) + wobble);
      if (t >= fraction) break;
    }
    ctx.stroke();
  }
  if (move.capture && fraction > 0.85) {
    for (let i = 0; i < 30; i++) {
      const distance = 74 * rand() ** 2,
        angle = 6.28 * rand();
      ctx.globalAlpha = (0.28 + 0.65 * rand()) * clamp((fraction - 0.85) / 0.15);
      dot(ctx, length + distance * Math.cos(angle), distance * Math.sin(angle), 0.8 + 4.2 * rand() ** 4, move.color);
    }
  }
  ctx.restore();
}

export function paintGame(moves: Stroke[]) {
  const layer = document.createElement("canvas");
  layer.width = layer.height = 800;
  const pen = layer.getContext("2d")!;
  const paper = pen.createImageData(800, 800);
  const rand = random(3401);
  for (let i = 0; i < paper.data.length; i += 4) {
    const n = (rand() + rand() - 1) * 13;
    paper.data[i] = 247 + n;
    paper.data[i + 1] = 239 + n;
    paper.data[i + 2] = 218 + n;
    paper.data[i + 3] = 255;
  }
  // Cache only the completed strokes. A backwards seek rebuilds the same print.
  let painted = -1;
  return (ctx: Pen, position: number, showBoard: boolean) => {
    const whole = Math.min(moves.length, Math.floor(position));
    if (painted < 0 || whole < painted) {
      pen.putImageData(paper, 0, 0);
      painted = 0;
    }
    while (painted < whole) {
      brush(pen, moves[painted], painted, 1);
      painted++;
    }
    ctx.drawImage(layer, 0, 0);
    if (whole < moves.length && position > whole) brush(ctx, moves[whole], whole, position - whole);
    if (showBoard && position < moves.length + 1) board(ctx, clamp(moves.length + 1 - position));
    return position >= moves.length + 1
      ? "Complete · " + moves.length + " strokes"
      : position === 0
        ? "White in vermilion · Black in indigo"
        : moves[Math.ceil(Math.min(position, moves.length)) - 1].label;
  };
}

export type InkModel = Instrument & { showBoard: boolean; setGame: (moves: Stroke[]) => void };

export function createInk(moves: Stroke[], seconds: number): InkModel {
  let paint: ReturnType<typeof paintGame> | undefined;
  const model: InkModel = {
    position: 0,
    end: 1,
    rate: 1 / seconds,
    loop: false,
    showBoard: true,
    seekText: () => Math.min(Math.ceil(model.position), model.end - 1) + " / " + (model.end - 1),
    draw: (ctx) => (paint ??= paintGame(moves))(ctx, model.position, model.showBoard),
    setGame(next) {
      moves = next;
      paint = undefined;
      model.end = next.length + 1;
      model.position = 0;
    },
  };
  model.setGame(moves);
  return model;
}
