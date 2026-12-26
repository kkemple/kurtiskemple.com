import {
  DISTANCE_PER_PX,
  LANE_COUNT,
  LANE_H,
  rand,
  ROAD_BOTTOM,
  PLAYER_START_X,
  ROAD_TOP,
  VIEW_H,
  VIEW_W,
  WHIP_RECOVER_S,
  WHIP_SWING_S,
} from "./constants";
import {
  dissolveLayerWeight,
  DISSOLVE_LAYER_START_S,
  drawDissolveForegroundStrip,
  drawStageBackground,
  drawStageDissolve,
  drawForegroundStrip,
} from "./background";
import {
  blinkOn,
  dissolveDurationS,
  INK,
  isPixelStage,
  LANDMARK_LABEL_FONT_PX,
  PAPER,
  PINK,
  reducedMotion,
  roadOutlineColor,
  YELLOW,
} from "./palette";
import { drawRoadHazard } from "./road-hazards";
import { stageAt, stageProgress, type StageDef } from "./route";
import { sign } from "./scenery-props";
import type {
  Entity,
  GameState,
  Particle,
  PlayerState,
  Popup,
  StateSign,
  Warning,
} from "./types";

const FONT = '"Courier New", monospace';
const OUTLINE_W = 2;

interface DrawState {
  game: GameState;
  player: PlayerState;
  entities: readonly Entity[];
  warnings: readonly Warning[];
  particles: readonly Particle[];
  popups: readonly Popup[];
  stateSigns: readonly StateSign[];
  tutorial: { readonly tip: string | null; readonly timer: number };
}

const stateSignArt = new Map<string, HTMLCanvasElement>();

function stateSignCanvas(state: string): HTMLCanvasElement {
  const cached = stateSignArt.get(state);
  if (cached !== undefined) return cached;
  const art = sign(["WELCOME TO", state], PAPER);
  stateSignArt.set(state, art);
  return art;
}

export function draw(ctx: CanvasRenderingContext2D, state: DrawState): void {
  ctx.save();
  // shakeTime only counts down while playing, so only shake while playing:
  // otherwise a shake that was live at pause or stage end runs forever.
  if (
    state.game.mode === "playing" &&
    state.game.shakeTime > 0 &&
    !reducedMotion()
  ) {
    ctx.translate(
      rand(-state.game.shakeMag, state.game.shakeMag),
      rand(-state.game.shakeMag, state.game.shakeMag),
    );
  }

  const dissolve = state.game.mode === "dissolve";
  const stage = dissolve
    ? stageAt(state.game.dissolveFromIndex)
    : stageAt(state.game.stageIndex);
  const nextStage = dissolve ? stageAt(state.game.dissolveFromIndex + 1) : null;
  const p = stageProgress(state.game.stageDistance, stage);
  if (dissolve && nextStage !== null) {
    drawStageDissolve(
      ctx,
      stage.id,
      nextStage.id,
      1,
      0,
      state.game.dissolveTime,
      state.game.scrollX,
      state.game.dissolveShort,
    );
    const roadW = dissolveLayerWeight(
      state.game.dissolveTime,
      DISSOLVE_LAYER_START_S.road,
      state.game.dissolveShort,
    );
    const roadColor = lerpHex(stage.colors.road, nextStage.colors.road, roadW);
    drawRoad(ctx, state, roadColor);
  } else if (isPixelStage(stage.id)) {
    drawStageBackground(ctx, stage.id, p, state.game.scrollX);
    drawRoad(ctx, state, stage.colors.road);
  } else {
    drawPlaceholderBackground(ctx, state, stage);
    drawRoad(ctx, state, stage.colors.road);
  }
  drawGasStations(ctx, state);
  drawStateSigns(ctx, state);

  const sprites: { y: number; paint: () => void }[] = [];
  for (const entity of state.entities) {
    sprites.push({
      y: entity.y,
      paint: () => {
        drawEntity(ctx, state, entity);
      },
    });
  }
  sprites.push({
    y: state.player.y,
    paint: () => {
      if (dissolve) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        drawPlayerChopper(ctx, state);
        ctx.restore();
      } else {
        drawPlayerChopper(ctx, state);
      }
    },
  });
  sprites.sort((left, right) => left.y - right.y);
  for (const sprite of sprites) sprite.paint();

  if (dissolve && nextStage !== null) {
    drawDissolveForegroundStrip(
      ctx,
      stage.id,
      nextStage.id,
      state.game.scrollX,
      state.game.dissolveTime,
      state.game.dissolveShort,
    );
  } else if (isPixelStage(stage.id)) {
    drawForegroundStrip(ctx, stage.id, state.game.scrollX, p);
  }

  for (const particle of state.particles) {
    ctx.fillStyle = particle.color;
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.life * 2.2));
    ctx.fillRect(
      Math.round(particle.x),
      Math.round(particle.y),
      particle.size,
      particle.size,
    );
  }
  ctx.globalAlpha = 1;

  drawTrafficWarnings(ctx, state);

  ctx.textAlign = "center";
  for (const popup of state.popups) {
    ctx.globalAlpha = Math.max(0, Math.min(1, popup.life));
    ctx.font = `900 ${popup.size}px ${FONT}`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.strokeText(popup.text, popup.x, popup.y);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, popup.x, popup.y);
  }
  ctx.globalAlpha = 1;

  const labelStage =
    dissolve && nextStage !== null
      ? state.game.dissolveTime >= dissolveDurationS(state.game.dissolveShort) / 2
        ? nextStage
        : stage
      : stage;
  drawLandmarkLabel(ctx, labelStage);
  drawTip(ctx, state);
  ctx.restore();
}

// A first-ride tip, in a box above the road so it never covers traffic.
function drawTip(ctx: CanvasRenderingContext2D, state: DrawState): void {
  const tip = state.tutorial.tip;
  if (tip === null || state.game.mode !== "playing") return;
  const fade = Math.min(1, state.tutorial.timer / 0.4, (4.5 - state.tutorial.timer) / 0.25);
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  ctx.font = `900 16px ${FONT}`;
  const width = Math.min(VIEW_W - 40, ctx.measureText(tip).width + 36);
  const x = (VIEW_W - width) / 2;
  const y = 206;
  ctx.fillStyle = INK;
  ctx.fillRect(x, y, width, 36);
  ctx.strokeStyle = YELLOW;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, 36);
  ctx.fillStyle = YELLOW;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(tip, VIEW_W / 2, y + 19);
  ctx.restore();
}

function lerpHex(from: string, to: string, t: number): string {
  const a = Math.max(0, Math.min(1, t));
  const ch = (hex: string, i: number) =>
    parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const mix = (f: number, t0: number) =>
    Math.round(f + (t0 - f) * a)
      .toString(16)
      .padStart(2, "0");
  return `#${mix(ch(from, 0), ch(to, 0))}${mix(ch(from, 1), ch(to, 1))}${mix(ch(from, 2), ch(to, 2))}`;
}

function drawStateSigns(ctx: CanvasRenderingContext2D, state: DrawState): void {
  const signs = state.stateSigns;
  if (signs === undefined || signs.length === 0) return;
  const y = 228;
  ctx.imageSmoothingEnabled = false;
  for (const roadside of signs) {
    const art = stateSignCanvas(roadside.state);
    const w = art.width * 2;
    const h = art.height * 2;
    ctx.drawImage(art, Math.round(roadside.x), y, w, h);
  }
}

function drawLandmarkLabel(ctx: CanvasRenderingContext2D, stage: StageDef): void {
  const label = stage.landmark.toUpperCase();
  const baseline = 14 + Math.round(LANDMARK_LABEL_FONT_PX * 0.8);
  ctx.save();
  ctx.font = `900 ${LANDMARK_LABEL_FONT_PX}px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  ctx.lineWidth = 6;
  ctx.strokeStyle = PAPER;
  ctx.strokeText(label, 18, baseline);
  ctx.fillStyle = INK;
  ctx.fillText(label, 18, baseline);
  ctx.restore();
}

function drawPlaceholderBackground(
  ctx: CanvasRenderingContext2D,
  state: DrawState,
  stage: StageDef,
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, ROAD_TOP);
  sky.addColorStop(0, stage.colors.skyTop);
  sky.addColorStop(0.55, stage.colors.skyMid);
  sky.addColorStop(1, stage.colors.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, ROAD_TOP);

  ctx.fillStyle = YELLOW;
  ctx.beginPath();
  ctx.arc(820, 68, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  ctx.beginPath();
  ctx.arc(820, 68, 46, 0, Math.PI * 2);
  ctx.fill();

  const cloudOffset = (state.game.scrollX * 0.08) % 340;
  ctx.fillStyle = "#ffffff";
  for (let x = -340; x < VIEW_W + 340; x += 340) {
    const cx = x - cloudOffset;
    ctx.fillRect(cx + 36, 46, 74, 20);
    ctx.fillRect(cx + 52, 34, 42, 16);
    ctx.fillRect(cx + 190, 78, 64, 18);
    ctx.fillRect(cx + 206, 68, 34, 14);
  }

  const scroll = state.game.scrollX;
  const mid = stage.colors.mid;
  const accent = stage.colors.accent;

  ctx.fillStyle = mid;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(0, ROAD_TOP - 88, VIEW_W, 56);
  ctx.globalAlpha = 1;

  const ridgeOffset = (scroll * 0.14) % 420;
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.4;
  for (let x = -420; x < VIEW_W + 420; x += 420) {
    const rx = x - ridgeOffset;
    ctx.beginPath();
    ctx.moveTo(rx, ROAD_TOP - 16);
    ctx.lineTo(rx + 70, ROAD_TOP - 110);
    ctx.lineTo(rx + 160, ROAD_TOP - 70);
    ctx.lineTo(rx + 250, ROAD_TOP - 120);
    ctx.lineTo(rx + 340, ROAD_TOP - 16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = stage.colors.skyBot;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(0, ROAD_TOP - 40, VIEW_W, 40);
  ctx.globalAlpha = 1;

  const propOffset = (scroll * 0.42) % 380;
  for (let x = -380; x < VIEW_W + 380; x += 380) {
    const px = x - propOffset;
    ctx.fillStyle = accent;
    ctx.fillRect(px + 48, ROAD_TOP - 92, 10, 76);
    ctx.fillStyle = mid;
    ctx.fillRect(px + 36, ROAD_TOP - 70, 34, 12);

    ctx.fillStyle = YELLOW;
    ctx.fillRect(px + 170, ROAD_TOP - 114, 144, 62);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 170, ROAD_TOP - 114, 144, 62);
    ctx.font = `900 14px ${FONT}`;
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.strokeText("CHOPPER", px + 242, ROAD_TOP - 88);
    ctx.fillStyle = PINK;
    ctx.fillText("CHOPPER", px + 242, ROAD_TOP - 88);
    ctx.strokeStyle = INK;
    ctx.strokeText("OR DIE!!", px + 242, ROAD_TOP - 68);
    ctx.fillStyle = INK;
    ctx.fillText("OR DIE!!", px + 242, ROAD_TOP - 68);
  }
}

function formatGasAheadSign(aheadFrac: number, stageMiles: number): string {
  const milesAhead = Math.max(1, Math.round(aheadFrac * stageMiles));
  return `GAS ${milesAhead} MI`;
}

function drawGasStations(ctx: CanvasRenderingContext2D, state: DrawState): void {
  const stage = stageAt(state.game.stageIndex);
  const outline = roadOutlineColor(stage.id);
  const p = stageProgress(state.game.stageDistance, stage);
  for (let index = 0; index < stage.stationFractions.length; index += 1) {
    const frac = stage.stationFractions[index];
    if (frac === undefined) continue;
    // Placed in road distance, so it scrolls with the road and reaches the
    // bike as the station is reached. (It used to be placed by stage
    // fraction, crawling ~200x slower than the road and vanishing mid-screen.)
    const x =
      PLAYER_START_X + (frac * stage.distanceUnits - state.game.stageDistance) / DISTANCE_PER_PX;
    if (x < -60 || x > VIEW_W + 60) continue;
    const signTop = ROAD_TOP - 70;
    const signH = 28;
    const signBottom = signTop + signH;
    ctx.fillStyle = INK;
    ctx.fillRect(x - 18, signBottom, 4, ROAD_TOP - signBottom);
    ctx.fillRect(x + 14, signBottom, 4, ROAD_TOP - signBottom);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - 28, signTop, 56, signH);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 28, signTop, 56, signH);
    // Fill only: an ink stroke over ink fill closed the letters up.
    ctx.font = `900 14px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillStyle = INK;
    ctx.fillText("GAS", x, ROAD_TOP - 50);
    ctx.fillStyle = YELLOW;
    ctx.fillRect(x - 40, ROAD_TOP + 8, 80, 14);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 40, ROAD_TOP + 8, 80, 14);
  }
  for (let index = 0; index < stage.stationFractions.length; index += 1) {
    const frac = stage.stationFractions[index];
    if (frac === undefined) continue;
    const ahead = frac - p;
    if (ahead > 0.05 || ahead <= 0.02) continue;
    const sx = VIEW_W - 120;
    ctx.fillStyle = YELLOW;
    ctx.fillRect(sx, ROAD_TOP - 96, 88, 36);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, ROAD_TOP - 96, 88, 36);
    ctx.font = `900 11px ${FONT}`;
    ctx.textAlign = "center";
    const aheadLabel = formatGasAheadSign(ahead, stage.miles);
    ctx.fillStyle = INK;
    ctx.fillText(aheadLabel, sx + 44, ROAD_TOP - 72);
  }
}

function drawRoad(
  ctx: CanvasRenderingContext2D,
  state: DrawState,
  roadColor: string,
): void {
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(0, ROAD_TOP - 16, VIEW_W, 16);
  ctx.fillStyle = INK;
  ctx.fillRect(0, ROAD_TOP - 2, VIEW_W, 3);

  ctx.fillStyle = roadColor;
  ctx.fillRect(0, ROAD_TOP, VIEW_W, ROAD_BOTTOM - ROAD_TOP);

  const dashOffset = state.game.scrollX % 76;
  ctx.fillStyle = YELLOW;
  for (let lane = 1; lane < LANE_COUNT; lane += 1) {
    const ly = ROAD_TOP + lane * LANE_H;
    for (let x = -76; x < VIEW_W + 76; x += 76) {
      ctx.fillRect(x - dashOffset, ly - 2, 40, 4);
    }
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, ROAD_BOTTOM, VIEW_W, 5);
  ctx.fillStyle = "#334155";
  ctx.fillRect(0, ROAD_BOTTOM + 5, VIEW_W, VIEW_H - ROAD_BOTTOM - 5);
}

function drawTrafficWarnings(ctx: CanvasRenderingContext2D, state: DrawState): void {
  for (const warning of state.warnings) {
    const flash = reducedMotion() ? true : blinkOn(state.game.time);
    const wx = 44;
    const wy = warning.y - 14;

    ctx.fillStyle = flash ? "rgba(255, 212, 0, 0.24)" : "rgba(255, 42, 133, 0.16)";
    ctx.beginPath();
    ctx.moveTo(0, warning.y - 16);
    ctx.lineTo(135, warning.y - 26);
    ctx.lineTo(135, warning.y + 18);
    ctx.lineTo(0, warning.y + 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flash ? YELLOW : PINK;
    ctx.fillRect(wx - 34, wy - 18, 68, 34);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(wx - 34, wy - 18, 68, 34);

    ctx.fillStyle = flash ? INK : "#ffffff";
    ctx.font = `900 13px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("! ▶", wx, wy);
    ctx.font = `900 10px ${FONT}`;
    ctx.fillText(warning.isMoto ? "BIKE!" : "CAR!", wx, wy + 12);
  }
}

function drawEntity(
  ctx: CanvasRenderingContext2D,
  state: DrawState,
  entity: Entity,
): void {
  const outline = roadOutlineColor(stageAt(state.game.stageIndex).id);

  if (entity.type !== "pothole" && entity.type !== "oil") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.beginPath();
    ctx.ellipse(
      entity.x,
      entity.y + 10,
      entity.type === "pass_car" ? 54 : 24,
      7,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  ctx.save();
  ctx.translate(entity.x, entity.y - entity.z);
  if (entity.rot) ctx.rotate(entity.rot);

  if (entity.type === "ramp") {
    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.moveTo(-40, 12);
    ctx.lineTo(40, 12);
    ctx.lineTo(40, -24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.stroke();
    ctx.fillStyle = PINK;
    ctx.fillRect(10, -4, 14, 8);
    ctx.fillStyle = YELLOW;
    ctx.fillRect(22, -12, 12, 8);
  } else if (entity.type === "pothole" || entity.type === "oil") {
    drawRoadHazard(ctx, entity, entity.type, outline);
  } else if (entity.type === "trash") {
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(-14, -24, 28, 34);
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.strokeRect(-14, -24, 28, 34);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(-16, -29, 32, 6);
    ctx.strokeRect(-16, -29, 32, 6);
  } else if (entity.type === "sheep") {
    // Woolly body, black face and legs, so it reads as a sheep at speed.
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.fillStyle = INK;
    for (const lx of [-12, -4, 6, 13]) ctx.fillRect(lx, 2, 4, 10);
    ctx.fillStyle = "#f7f4ea";
    ctx.beginPath();
    for (const [cx, cy, r] of [
      [-12, -10, 10],
      [0, -14, 11],
      [12, -10, 10],
      [-6, -2, 10],
      [7, -2, 10],
    ] as const) {
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillRect(-30, -18, 14, 13);
    ctx.fillRect(-32, -20, 5, 4);
    ctx.fillRect(-19, -20, 5, 4);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-27, -14, 3, 3);
  } else if (entity.type === "deer") {
    // Legs, neck, antlers and a white tail: a deer, not a brown box.
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.fillStyle = "#6b4a2e";
    for (const lx of [-14, -8, 8, 14]) ctx.fillRect(lx, -2, 4, 16);
    ctx.fillStyle = "#a0723f";
    ctx.fillRect(-18, -20, 38, 20);
    ctx.strokeRect(-18, -20, 38, 20);
    ctx.fillRect(-24, -36, 10, 20);
    ctx.strokeRect(-24, -36, 10, 20);
    ctx.fillRect(-32, -40, 14, 10);
    ctx.strokeRect(-32, -40, 14, 10);
    ctx.fillStyle = "#f2efe6";
    ctx.fillRect(18, -20, 6, 6);
    ctx.fillStyle = INK;
    ctx.fillRect(-32, -37, 3, 3);
    ctx.strokeStyle = "#e9d8b4";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-24, -40);
    ctx.lineTo(-28, -52);
    ctx.lineTo(-34, -56);
    ctx.moveTo(-28, -52);
    ctx.lineTo(-22, -58);
    ctx.moveTo(-20, -40);
    ctx.lineTo(-16, -52);
    ctx.lineTo(-10, -56);
    ctx.stroke();
  } else if (entity.type === "rival") {
    // The rider sits on a dark bike with a lit headlight, facing you.
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    for (const wx of [-22, 22]) {
      ctx.fillStyle = "#18181b";
      ctx.beginPath();
      ctx.arc(wx, 6, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(wx - 2, 4, 4, 4);
    }
    ctx.fillStyle = "#3b0764";
    ctx.fillRect(-24, -6, 48, 9);
    ctx.strokeRect(-24, -6, 48, 9);
    ctx.fillStyle = "#fff7ae";
    ctx.beginPath();
    ctx.arc(-28, -4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = YELLOW;
    ctx.fillRect(-20, 4, 40, 5);
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.strokeRect(-20, 4, 40, 5);
    ctx.fillStyle = PINK;
    ctx.fillRect(-14, 8, 6, 4);
    ctx.fillRect(8, 8, 6, 4);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-8, -12, 16, 16);
    ctx.strokeRect(-8, -12, 16, 16);
    ctx.fillStyle = "#00c4b4";
    ctx.fillRect(-9, -32, 18, 20);
    ctx.strokeRect(-9, -32, 18, 20);
    ctx.fillStyle = "#f5c29b";
    ctx.fillRect(-6, -43, 12, 11);
    ctx.strokeRect(-6, -43, 12, 11);
    ctx.fillStyle = PINK;
    ctx.fillRect(-4, -52, 10, 9);
    ctx.strokeRect(-4, -52, 10, 9);
  } else if (entity.type === "pick") {
    const bob = Math.sin(state.game.time * 7) * 4;
    ctx.translate(0, bob - 18);
    drawPickupBadge(ctx, YELLOW);
    ctx.fillStyle = YELLOW;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(-13, -6);
    ctx.quadraticCurveTo(0, -16, 13, -6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.stroke();
  } else if (entity.type === "gas") {
    const bob = Math.sin(state.game.time * 7) * 4;
    ctx.translate(0, bob - 18);
    drawPickupBadge(ctx, "#e62325", 23);
    ctx.fillStyle = "#e62325";
    ctx.fillRect(-12, -16, 24, 30);
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.strokeRect(-12, -16, 24, 30);
    ctx.fillStyle = YELLOW;
    ctx.fillRect(-8, -8, 16, 10);
    ctx.fillStyle = INK;
    ctx.font = `900 9px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("GAS", 0, 8);
  } else if (entity.type === "slugger") {
    const bob = Math.sin(state.game.time * 6) * 4;
    ctx.translate(0, bob - 22);
    ctx.save();
    ctx.translate(0, -16);
    drawPickupBadge(ctx, YELLOW, 32);
    ctx.restore();
    ctx.fillStyle = "#c47a2c";
    ctx.fillRect(-6, -40, 12, 52);
    ctx.fillStyle = "#8a5520";
    ctx.fillRect(-10, -44, 20, 10);
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.strokeRect(-6, -40, 12, 52);
    ctx.strokeRect(-10, -44, 20, 10);
  } else if (entity.type === "soda") {
    const bob = Math.sin(state.game.time * 8) * 4;
    ctx.translate(0, bob - 18);
    drawPickupBadge(ctx, "#00c4b4");
    ctx.fillStyle = "#00c4b4";
    ctx.fillRect(-9, -14, 18, 28);
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.strokeRect(-9, -14, 18, 28);
    ctx.fillStyle = PINK;
    ctx.fillRect(-7, -4, 14, 8);
  } else if (entity.type === "wrench") {
    const bob = Math.sin(state.game.time * 6) * 4;
    ctx.translate(0, bob - 18);
    ctx.rotate(-0.6);
    drawPickupBadge(ctx, "#e2e8f0", 24);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(-14, -4, 28, 8);
    ctx.beginPath();
    ctx.arc(-14, 0, 8, 0, Math.PI * 2);
    ctx.arc(14, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.stroke();
    ctx.strokeRect(-14, -4, 28, 8);
  } else if (entity.type === "pass_car") {
    drawPassingCar(ctx, state, entity.variant, entity.color, outline);
  } else if (entity.type === "pass_moto") {
    drawPassingMoto(ctx, state, entity.color, outline);
  }

  ctx.restore();
}

function drawPassingCar(
  ctx: CanvasRenderingContext2D,
  state: DrawState,
  variant: string,
  color: string,
  outline: string,
): void {
  const spin = state.game.time * 22;
  const drawCarWheel = (wx: number, wy: number): void => {
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.arc(wx, wy, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.arc(wx, wy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.beginPath();
    ctx.arc(wx, wy, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(spin) * 5, wy + Math.sin(spin) * 5);
    ctx.lineTo(wx - Math.cos(spin) * 5, wy - Math.sin(spin) * 5);
    ctx.stroke();
  };

  if (variant === "van") {
    ctx.fillStyle = "#fdfaf0";
    ctx.fillRect(-52, -38, 104, 38);
    ctx.fillStyle = color;
    ctx.fillRect(-52, -18, 104, 14);
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.strokeRect(-52, -38, 104, 38);
    ctx.fillStyle = "#7dd3fc";
    ctx.fillRect(16, -33, 28, 15);
    ctx.fillRect(-40, -33, 24, 13);
    ctx.strokeRect(16, -33, 28, 15);
    ctx.fillStyle = INK;
    ctx.fillRect(-42, -43, 76, 4);
    ctx.fillStyle = YELLOW;
    ctx.fillRect(-34, -48, 60, 5);
  } else if (variant === "convertible") {
    ctx.fillStyle = color;
    ctx.fillRect(-50, -22, 100, 22);
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.strokeRect(-50, -22, 100, 22);
    ctx.fillStyle = "#7dd3fc";
    ctx.beginPath();
    ctx.moveTo(12, -22);
    ctx.lineTo(24, -36);
    ctx.lineTo(28, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f2be96";
    ctx.fillRect(-4, -34, 10, 10);
    ctx.fillStyle = INK;
    ctx.fillRect(0, -31, 6, 3);
  } else {
    ctx.fillStyle = color;
    ctx.fillRect(-54, -22, 108, 22);
    ctx.fillRect(-30, -37, 56, 16);
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.strokeRect(-54, -22, 108, 22);
    ctx.strokeRect(-30, -37, 56, 16);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-52, -13, 104, 4);
    ctx.fillStyle = "#7dd3fc";
    ctx.fillRect(-24, -34, 44, 11);
  }

  ctx.fillStyle = YELLOW;
  ctx.fillRect(48, -18, 6, 7);
  ctx.fillStyle = "#e62325";
  ctx.fillRect(-54, -18, 5, 7);
  drawCarWheel(-32, 2);
  drawCarWheel(32, 2);
}

function drawPassingMoto(
  ctx: CanvasRenderingContext2D,
  state: DrawState,
  color: string,
  outline: string,
): void {
  const spin = state.game.time * 26;
  const drawWheel = (wx: number, wy: number, radius: number): void => {
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.arc(wx, wy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.beginPath();
    ctx.arc(wx, wy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = OUTLINE_W;
    ctx.beginPath();
    ctx.arc(wx, wy, radius - 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(
      wx + Math.cos(spin) * (radius - 4),
      wy + Math.sin(spin) * (radius - 4),
    );
    ctx.lineTo(
      wx - Math.cos(spin) * (radius - 4),
      wy - Math.sin(spin) * (radius - 4),
    );
    ctx.stroke();
  };
  drawWheel(-28, 0, 13);
  drawWheel(32, 0, 13);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-26, -14);
  ctx.lineTo(14, -26);
  ctx.lineTo(34, -14);
  ctx.lineTo(18, -4);
  ctx.lineTo(-22, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = OUTLINE_W;
  ctx.stroke();

  ctx.fillStyle = YELLOW;
  ctx.fillRect(26, -22, 6, 6);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(-16, -38, 16, 20);
  ctx.strokeStyle = outline;
  ctx.strokeRect(-16, -38, 16, 20);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-4, -44, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.fillStyle = "#7dd3fc";
  ctx.fillRect(-1, -47, 6, 4);
}

const JUMP_DRAW_TOP = 72;

// A dark badge behind collectibles, so they read on light roads (stages 3, 4
// and 7 swallowed yellow picks and white wrenches).
function drawPickupBadge(ctx: CanvasRenderingContext2D, ring: string, radius = 21): void {
  ctx.fillStyle = "#16161f";
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ring;
  ctx.lineWidth = 3;
  ctx.stroke();
}

const WHIP_LINKS = 10;
const WHIP_LINK_LEN = 6;

/** Angle of the throw, `u` through the swing: from up behind the helmet, over
 * the top and out ahead in the first third, then sagging. 0 points ahead. */
function whipAngle(u: number): number {
  const thrown = 1 - (1 - Math.max(0, Math.min(1, u / 0.34))) ** 3;
  const sag = Math.max(0, (u - 0.5) / 0.5);
  return -2.3 + 2.4 * thrown + 0.55 * sag * sag;
}

/** The rider's near arm throwing the chain, in the rider's own space. Each
 * link trails the one before it, so the chain cracks out from the hand.
 * `level` undoes a trick pose's tilt so the chain still lands ahead. */
function drawWhip(ctx: CanvasRenderingContext2D, u: number, outline: string, level: number): void {
  const shoulder = { x: -10, y: -38 };
  const arm = whipAngle(u + 0.06) + level;
  const elbow = { x: shoulder.x + Math.cos(arm + 0.35) * 10, y: shoulder.y + Math.sin(arm + 0.35) * 10 };
  const hand = { x: elbow.x + Math.cos(arm - 0.2) * 11, y: elbow.y + Math.sin(arm - 0.2) * 11 };

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  let { x, y } = hand;
  const links = Array.from({ length: WHIP_LINKS }, (_, i) => {
    const angle = whipAngle(u - (i / WHIP_LINKS) * 0.16) + level;
    const link = { x, y, angle };
    x += Math.cos(angle) * WHIP_LINK_LEN;
    y += Math.sin(angle) * WHIP_LINK_LEN;
    return link;
  });

  // One dark edge behind the whole chain, then links alternately face-on and
  // edge-on, as a real chain hangs.
  ctx.strokeStyle = outline;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(hand.x, hand.y);
  for (const link of links.slice(1)) ctx.lineTo(link.x, link.y);
  ctx.lineTo(x, y);
  ctx.stroke();
  links.forEach((link, i) => {
    ctx.save();
    ctx.translate(link.x, link.y);
    ctx.rotate(link.angle);
    ctx.strokeStyle = i % 2 === 0 ? "#f1f5f9" : "#94a3b8";
    ctx.lineWidth = i % 2 === 0 ? 1.5 : 2.5;
    ctx.beginPath();
    if (i % 2 === 0) ctx.ellipse(WHIP_LINK_LEN / 2, 0, 4, 2.4, 0, 0, Math.PI * 2);
    else {
      ctx.moveTo(1, 0);
      ctx.lineTo(WHIP_LINK_LEN - 1, 0);
    }
    ctx.stroke();
    ctx.restore();
  });
  // A weight on the end.
  ctx.fillStyle = "#cbd5e1";
  ctx.strokeStyle = outline;
  ctx.lineWidth = OUTLINE_W;
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const drawArm = (color: string, width: number): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(shoulder.x, shoulder.y);
    ctx.lineTo(elbow.x, elbow.y);
    ctx.lineTo(hand.x, hand.y);
    ctx.stroke();
  };
  drawArm(outline, 7);
  drawArm("#f2be96", 4.5);
  ctx.fillStyle = INK;
  ctx.fillRect(hand.x - 3, hand.y - 3, 6, 6);
  ctx.restore();
}

function drawPlayerChopper(ctx: CanvasRenderingContext2D, state: DrawState): void {
  const { game, player } = state;
  // While invulnerable the bike flickers dim rather than vanishing, so you can
  // still see where you are.
  const dimmed =
    player.invulnTimer > 0 && !reducedMotion() && blinkOn(game.time) && player.wipeoutTimer <= 0;
  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.35;

  const outline = roadOutlineColor(stageAt(game.stageIndex).id);
  const shadowScale = Math.max(0.35, 1 - player.z / 260);
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.ellipse(
    player.x,
    player.y + 11,
    48 * shadowScale,
    11 * shadowScale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  ctx.save();
  // Boosted ramp jumps can go higher than the screen; the sprite stops just
  // under the top edge (physics keeps the real height).
  ctx.translate(player.x, player.y - Math.max(0, Math.min(player.z, player.y - JUMP_DRAW_TOP)));
  if (player.wipeoutTimer > 0) ctx.rotate(game.time * 14);
  else ctx.rotate(player.wheelieAngle);

  if (player.boostTimer > 0) {
    ctx.fillStyle = "rgba(255, 212, 0, 0.32)";
    ctx.beginPath();
    ctx.ellipse(0, -18, 64, 36, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawWheel = (wx: number, wy: number, radius: number): void => {
    ctx.fillStyle = "#18181b";
    ctx.beginPath();
    ctx.arc(wx, wy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = OUTLINE_W;
    ctx.beginPath();
    ctx.arc(wx, wy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(wx, wy, radius - 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(player.wheelSpin);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    for (let spoke = 0; spoke < 4; spoke += 1) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(-(radius - 5), 0);
      ctx.lineTo(radius - 5, 0);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawWheel(-34, 0, 16);
  drawWheel(46, 0, 14);

  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.lineTo(-48, -6);
  ctx.moveTo(-4, -10);
  ctx.lineTo(-46, -14);
  ctx.stroke();

  ctx.strokeStyle = "#3b1260";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-34, 0, 18, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.strokeStyle = "#a855f7";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(-34, 0, 19.5, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();

  ctx.strokeStyle = "#3b1260";
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(-8, -23);
  ctx.lineTo(15, -26);
  ctx.lineTo(-4, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = outline;
  ctx.lineWidth = OUTLINE_W;
  ctx.stroke();

  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(-10, -19, 19, 17);
  ctx.strokeStyle = outline;
  ctx.lineWidth = OUTLINE_W;
  ctx.strokeRect(-10, -19, 19, 17);
  ctx.fillStyle = "#334155";
  ctx.fillRect(-8, -17, 6, 13);
  ctx.fillRect(1, -17, 6, 13);

  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(46, 0);
  ctx.lineTo(16, -36);
  ctx.stroke();

  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(16, -36);
  ctx.lineTo(10, -56);
  ctx.lineTo(3, -56);
  ctx.stroke();

  ctx.fillStyle = "#4c1d95";
  ctx.beginPath();
  ctx.ellipse(6, -28, 14, 8, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = OUTLINE_W;
  ctx.stroke();
  ctx.fillStyle = "#c084fc";
  ctx.beginPath();
  ctx.ellipse(5, -31, 8, 2.5, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, -28, 10, 2.5);

  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.lineTo(-44, -48);
  ctx.stroke();

  ctx.fillStyle = YELLOW;
  ctx.fillRect(25, -30, 7, 7);

  ctx.save();
  if (player.trickPose === "superman") {
    ctx.translate(-22, -20);
    ctx.rotate(-0.45);
  } else if (player.trickPose === "nohand" || player.trickPose === "salute") {
    ctx.translate(-4, -6);
  }

  ctx.fillStyle = "#1e3a8a";
  ctx.fillRect(-18, -22, 18, 9);
  ctx.fillRect(-2, -17, 14, 7);
  ctx.fillStyle = "#3b2416";
  ctx.fillRect(9, -14, 9, 7);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-20, -45, 17, 23);
  ctx.strokeStyle = outline;
  ctx.lineWidth = OUTLINE_W;
  ctx.strokeRect(-20, -45, 17, 23);

  ctx.fillStyle = "#6b3e26";
  ctx.fillRect(-20, -44, 14, 21);
  ctx.strokeStyle = "#3d2214";
  ctx.lineWidth = OUTLINE_W;
  ctx.strokeRect(-20, -44, 14, 21);
  ctx.fillStyle = YELLOW;
  ctx.fillRect(-9, -40, 2, 2);
  ctx.fillRect(-9, -34, 2, 2);
  ctx.fillRect(-9, -28, 2, 2);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-13, -43, 8, 9);

  ctx.strokeStyle = "#f2be96";
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (player.trickPose === "nohand") {
    ctx.moveTo(-8, -38);
    ctx.lineTo(-22, -64);
  } else if (player.trickPose === "salute") {
    ctx.moveTo(-8, -38);
    ctx.lineTo(14, -68);
  } else {
    ctx.moveTo(-8, -38);
    ctx.lineTo(5, -54);
  }
  ctx.stroke();

  ctx.fillStyle = "#f2be96";
  ctx.fillRect(-14, -58, 12, 13);
  ctx.fillStyle = INK;
  ctx.fillRect(-7, -55, 6, 3.5);

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-11, -55, 9.5, Math.PI * 0.65, Math.PI * 2.08);
  ctx.lineTo(-9, -49);
  ctx.lineTo(-17, -47);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = OUTLINE_W;
  ctx.stroke();
  ctx.strokeStyle = PINK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-11, -55, 7, Math.PI * 1.05, Math.PI * 1.85);
  ctx.stroke();
  if (player.whipTimer > 0) {
    drawWhip(ctx, 1 - player.whipTimer / WHIP_SWING_S, outline, player.trickPose === "superman" ? 0.45 : 0);
  }
  ctx.restore();

  if (player.whipTimer <= 0 && player.whipCooldown > 0) {
    // The whip is recovering: a small bar under the bike fills back up.
    const ready = 1 - player.whipCooldown / WHIP_RECOVER_S;
    ctx.fillStyle = outline;
    ctx.fillRect(-22, 27, 44, 6);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(-21, 28, 42 * Math.max(0, Math.min(1, ready)), 4);
  }

  ctx.restore();
  ctx.restore();
}
