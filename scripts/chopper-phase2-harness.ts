import { SoundEngine } from "../src/chopper-or-die/audio.ts";
import { VIEW_W, VIEW_H, ROAD_TOP, ROAD_BOTTOM, LANE_H } from "../src/chopper-or-die/constants.ts";
import {
  ART_H,
  ART_W,
  BLINK_HZ,
  blinkOn,
  contrastRatio,
  DISSOLVE_DURATION_S,
  dissolveDurationS,
  fullyVisibleFraction,
  GG_FULLY_VISIBLE_FRAC,
  GG_FULLY_VISIBLE_MI,
  INK,
  LANDMARK_LABEL_FONT_PX,
  LIGHT_OUTLINE,
  MOBILE_CANVAS_CSS_W,
  PAPER,
  PINK,
  reducedMotion,
  roadOutlineColor,
  ROAD_OBJECT_CONTRAST,
  ROAD_OUTLINE_MIN_RATIO,
  S1,
  S2,
  SNOW_ON_GRANITE_RATIO,
  STATE_CROSSING_S2,
  TEAL,
  TEAL_ON_WHITE_RATIO,
  WHITE,
  YELLOW,
  outlineMeetsRoadRule,
} from "../src/chopper-or-die/palette.ts";
import {
  drawStageBackground,
  drawStageDissolve,
  dissolveLayerWeight,
  DISSOLVE_LAYER_START_S,
  FRAME_PROPS,
  measureGoldenGatePropOcclusionMax,
  measureLayerWrapSeamPartsPreSeal,
  measureParallaxLayerDelta,
  measurePlacedPropsExcludeOverlapMax,
  measurePropsWrapOutOfRange,
  measureRenoYellowVisibilityMin,
  measureWrapSeamMismatch,
} from "../src/chopper-or-die/background.ts";
import {
  advanceFromStageClear,
  createSession,
  update,
} from "../src/chopper-or-die/game.ts";
import { draw, type DrawState } from "../src/chopper-or-die/render.ts";
import { billboard } from "../src/chopper-or-die/scenery-props.ts";
import { STAGE_STATE_CROSSINGS, stageAt, stageProgress } from "../src/chopper-or-die/route.ts";
import type { Entity, GameState, HudNodes, PlayerState, Warning } from "../src/chopper-or-die/types.ts";

const FONT = '"Courier New", monospace';
const SEAM_P = [0.25, 0.4, 0.6, 0.9] as const;
const WRAP_LAYERS_S1 = ["sky", "clouds", "fog", "mid", "fg", "props"] as const;
const WRAP_LAYERS_S2 = ["sky", "clouds", "mid", "fg", "props"] as const;

function parseColor(input: string) {
  if (typeof input !== "string") return null;
  const hex = input.trim().toLowerCase();
  if (hex === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const short = /^#([0-9a-f]{3})$/i.exec(hex);
  if (short) {
    const s = short[1]!;
    return {
      r: parseInt(s[0]! + s[0]!, 16),
      g: parseInt(s[1]! + s[1]!, 16),
      b: parseInt(s[2]! + s[2]!, 16),
      a: 255,
    };
  }
  const full = /^#([0-9a-f]{6})$/i.exec(hex);
  if (full) {
    const h = full[1]!;
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 255,
    };
  }
  return null;
}

function pixelMatches(data: Uint8ClampedArray, i: number, hex: string, alphaMin = 200) {
  const want = parseColor(hex);
  if (!want || data[i + 3]! < alphaMin) return false;
  return (
    Math.abs(data[i]! - want.r) <= 2 &&
    Math.abs(data[i + 1]! - want.g) <= 2 &&
    Math.abs(data[i + 2]! - want.b) <= 2
  );
}

function inkBbox(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  hex: string,
  y0: number,
  y1: number,
  x0 = 0,
  x1 = w,
  alphaMin = 250,
) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const i = (y * w + x) * 4;
      if (!pixelMatches(data, i, hex, alphaMin)) continue;
      count += 1;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (!count) return null;
  return {
    minX,
    minY,
    maxX,
    maxY,
    height: maxY - minY + 1,
    width: maxX - minX + 1,
    count,
  };
}

function labelInkMask(
  full: Uint8ClampedArray,
  sky: Uint8ClampedArray,
  w: number,
  h: number,
  y0: number,
  y1: number,
) {
  const mask = new Uint8Array(w * h);
  for (let y = y0; y < y1; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      if (pixelMatches(full, i, INK, 250) && !pixelMatches(sky, i, INK, 200)) {
        mask[y * w + x] = 1;
      }
    }
  }
  return mask;
}

function maskBbox(mask: Uint8Array, w: number, h: number, y0: number, y1: number) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!mask[y * w + x]) continue;
      count += 1;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (!count) return null;
  return {
    minX,
    minY,
    maxX,
    maxY,
    height: maxY - minY + 1,
    width: maxX - minX + 1,
    count,
  };
}

function countColor(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  hex: string,
  bandY0 = 0,
  bandY1 = h,
) {
  const want = parseColor(hex);
  if (!want) return 0;
  let n = 0;
  for (let y = bandY0; y < bandY1; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      if (data[i + 3]! < 200) continue;
      if (
        Math.abs(data[i]! - want.r) <= 2 &&
        Math.abs(data[i + 1]! - want.g) <= 2 &&
        Math.abs(data[i + 2]! - want.b) <= 2
      ) {
        n += 1;
      }
    }
  }
  return n;
}

function blankGame(stageIndex: number, stageDistance: number): GameState {
  const stage = stageAt(stageIndex);
  return {
    mode: "playing",
    score: 0,
    scoreCarry: 0,
    distance: stageDistance,
    stageDistance,
    stageIndex,
    fuelGal: 5,
    ridesTaken: 1,
    stageScore: 0,
    lowFuelWarned: false,
    sputterTimer: 0,
    outOfGasPending: false,
    sluggerSpawned: false,
    stationsVisited: [],
    speed: 7,
    baseSpeed: 7,
    minSpeed: 4.4,
    maxSpeed: 13.5,
    health: 4,
    maxHealth: 5,
    combo: 1,
    bestCombo: 1,
    comboTimer: 0,
    scrollX: 0,
    time: 0.25,
    shakeTime: 0,
    shakeMag: 0,
    spawnTimer: 1,
    trafficTimer: 1,
    stageMiles: stage.miles,
    dissolveTime: 0,
    dissolveFromIndex: stageIndex,
  };
}

function blankPlayer(): PlayerState {
  return {
    x: 210,
    y: ROAD_TOP + LANE_H * 2.2,
    z: 0,
    vz: 0,
    wheelie: false,
    wheelieAngle: 0,
    whipTimer: 0,
    trickTimer: 0,
    trickPose: "none",
    airTricks: 0,
    invulnTimer: 0,
    wipeoutTimer: 0,
    wobbleTimer: 0,
    boostTimer: 0,
    wheelSpin: 0,
    airHadTrick: false,
  };
}

function entity(type: Entity["type"], x: number, y: number, extra: Partial<Entity> = {}): Entity {
  return {
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    rot: 0,
    bashed: false,
    hit: false,
    passing: type === "pass_car" || type === "pass_moto",
    variant: "muscle",
    color: PINK,
    whooshed: false,
    dodged: false,
    ...extra,
  } as Entity;
}

function makeDrawState(stageIndex: number, stageDistance: number, entities: Entity[] = []): DrawState {
  return {
    game: blankGame(stageIndex, stageDistance),
    player: blankPlayer(),
    entities,
    warnings: [],
    particles: [],
    popups: [],
  };
}

function getCanvas(): HTMLCanvasElement {
  const canvas = document.getElementById("game") as HTMLCanvasElement | null;
  if (!canvas) throw new Error("missing #game canvas");
  return canvas;
}

function drawToCanvas(state: DrawState): CanvasRenderingContext2D {
  const canvas = getCanvas();
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d unavailable");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  draw(ctx, state);
  return ctx;
}

function getImageFull(): Uint8ClampedArray {
  const canvas = getCanvas();
  const ctx = canvas.getContext("2d")!;
  return ctx.getImageData(0, 0, VIEW_W, VIEW_H).data;
}

function drawBackgroundOnly(stageIndex: number, stageDistance: number): Uint8ClampedArray {
  const canvas = document.createElement("canvas");
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext("2d")!;
  const stage = stageAt(stageIndex);
  const p = stageProgress(stageDistance, stage);
  drawStageBackground(ctx, stage.id, p, 0);
  return ctx.getImageData(0, 0, VIEW_W, VIEW_H).data;
}

function drawFrameOffPlayer(stageIndex: number, stageDistance: number, entities: Entity[] = []) {
  const state = makeDrawState(stageIndex, stageDistance, entities);
  state.player.x = -400;
  state.player.y = -400;
  const ctx = drawToCanvas(state);
  return {
    data: ctx.getImageData(0, 0, VIEW_W, VIEW_H).data,
    metrics: { strokeStyles: [] as string[], strokeRectStyles: [] as string[] },
  };
}

function measuredBlinkHzSelf() {
  const step = 0.00025;
  let rising = blinkOn(0) ? 1 : 0;
  for (let t = step; t < 1; t += step) {
    if (blinkOn(t) && !blinkOn(t - step)) rising += 1;
  }
  return rising;
}

function warningFaceOn(data: Uint8ClampedArray, warnY: number) {
  const wx = 44;
  const wy = warnY - 14;
  const x0 = wx - 30;
  const x1 = wx + 30;
  const y0 = wy - 14;
  const y1 = wy + 14;
  let yellow = 0;
  let pink = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const i = (y * VIEW_W + x) * 4;
      if (pixelMatches(data, i, YELLOW, 180)) yellow += 1;
      else if (pixelMatches(data, i, PINK, 180)) pink += 1;
    }
  }
  return yellow > pink;
}

function measureDrawBlinkHz(kind: "warning" | "invuln") {
  const duration = 2;
  const step = 1 / 360;
  const warnY = ROAD_TOP + LANE_H * 2;
  let rising = 0;
  let prevOn = false;
  for (let t = 0; t < duration; t += step) {
    const state = makeDrawState(0, 0, []);
    state.game.time = t;
    state.player.x = -500;
    state.player.y = -500;
    if (kind === "warning") {
      const w: Warning = {
        lane: 2,
        y: warnY,
        isMoto: false,
        variant: "muscle",
        color: PINK,
        timer: 2,
      };
      state.warnings = [w];
    } else {
      state.player.x = 210;
      state.player.y = ROAD_TOP + LANE_H * 2.2;
      state.player.invulnTimer = 2;
    }
    const baseState = makeDrawState(0, 0, []);
    baseState.game.time = t;
    baseState.player.x = state.player.x;
    baseState.player.y = state.player.y;
    baseState.player.invulnTimer = 0;
    const off = document.createElement("canvas");
    off.width = VIEW_W;
    off.height = VIEW_H;
    const baseCanvas = document.createElement("canvas");
    baseCanvas.width = VIEW_W;
    baseCanvas.height = VIEW_H;
    draw(baseCanvas.getContext("2d")!, baseState);
    draw(off.getContext("2d")!, state);
    const data = off.getContext("2d")!.getImageData(0, 0, VIEW_W, VIEW_H).data;
    const baseData = baseCanvas.getContext("2d")!.getImageData(0, 0, VIEW_W, VIEW_H).data;
    let on = false;
    if (kind === "warning") on = warningFaceOn(data, warnY);
    else {
      const px = Math.round(state.player.x);
      const py = Math.round(state.player.y - 30);
      let delta = 0;
      for (let y = py - 28; y < py + 18; y += 1) {
        for (let x = px - 40; x < px + 40; x += 1) {
          if (x < 0 || y < 0 || x >= VIEW_W || y >= VIEW_H) continue;
          const i = (y * VIEW_W + x) * 4;
          if (
            Math.abs(data[i]! - baseData[i]!) > 12 ||
            Math.abs(data[i + 1]! - baseData[i + 1]!) > 12 ||
            Math.abs(data[i + 2]! - baseData[i + 2]!) > 12
          ) {
            delta += 1;
          }
        }
      }
      on = delta > 80;
    }
    if (on && !prevOn) rising += 1;
    prevOn = on;
  }
  return rising / duration;
}

function backgroundDeltaFrac(a: Uint8ClampedArray, b: Uint8ClampedArray, yEnd: number) {
  let diff = 0;
  let total = 0;
  for (let y = 0; y < yEnd; y += 1) {
    for (let x = 0; x < VIEW_W; x += 1) {
      const i = (y * VIEW_W + x) * 4;
      total += 1;
      const dr = Math.abs(a[i]! - b[i]!);
      const dg = Math.abs(a[i + 1]! - b[i + 1]!);
      const db = Math.abs(a[i + 2]! - b[i + 2]!);
      const da = Math.abs(a[i + 3]! - b[i + 3]!);
      if (dr > 10 || dg > 10 || db > 10 || da > 10) diff += 1;
    }
  }
  return total ? diff / total : 0;
}

function dissolveLinearBlendFrac(dissolveTime: number) {
  const w = Math.max(0, Math.min(1, dissolveTime / dissolveDurationS()));
  const from = drawBackgroundOnly(0, 0);
  const to = drawBackgroundOnly(1, 0);
  const state = makeDrawState(0, 0, []);
  state.game.mode = "dissolve";
  state.game.dissolveFromIndex = 0;
  state.game.dissolveTime = dissolveTime;
  state.player.x = -500;
  state.player.y = -500;
  const canvas = document.createElement("canvas");
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  draw(canvas.getContext("2d")!, state);
  const actual = canvas.getContext("2d")!.getImageData(0, 0, VIEW_W, VIEW_H).data;
  let linearish = 0;
  let total = 0;
  for (let y = 0; y < ROAD_TOP; y += 1) {
    for (let x = 0; x < VIEW_W; x += 1) {
      const i = (y * VIEW_W + x) * 4;
      total += 1;
      const lr = Math.round(from[i]! * (1 - w) + to[i]! * w);
      const lg = Math.round(from[i + 1]! * (1 - w) + to[i + 1]! * w);
      const lb = Math.round(from[i + 2]! * (1 - w) + to[i + 2]! * w);
      const dr = Math.abs(actual[i]! - lr);
      const dg = Math.abs(actual[i + 1]! - lg);
      const db = Math.abs(actual[i + 2]! - lb);
      if (dr <= 10 && dg <= 10 && db <= 10) linearish += 1;
    }
  }
  return total ? linearish / total : 0;
}

function landmarkTextOnCanvas(data: Uint8ClampedArray): string | null {
  const labelTopY1 = Math.ceil(12 + LANDMARK_LABEL_FONT_PX * 0.8 + 4);
  const mask = labelInkMask(data, drawBackgroundOnly(0, 0), VIEW_W, VIEW_H, 0, labelTopY1);
  const bbox = maskBbox(mask, VIEW_W, VIEW_H, 0, labelTopY1);
  if (!bbox || bbox.count < 20) return null;
  const stage = stageAt(0);
  const next = stageAt(1);
  const a = stage.landmark.toUpperCase();
  const b = next.landmark.toUpperCase();
  const off = document.createElement("canvas");
  off.width = VIEW_W;
  off.height = VIEW_H;
  const ctx = off.getContext("2d")!;
  ctx.font = `900 ${LANDMARK_LABEL_FONT_PX}px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const baseline = 12 + Math.round(LANDMARK_LABEL_FONT_PX * 0.8);
  ctx.fillStyle = INK;
  ctx.fillText(a, 18, baseline);
  const mA = ctx.getImageData(0, 0, VIEW_W, VIEW_H).data;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillText(b, 18, baseline);
  const mB = ctx.getImageData(0, 0, VIEW_W, VIEW_H).data;
  let scoreA = 0;
  let scoreB = 0;
  for (let y = 0; y < labelTopY1; y += 1) {
    for (let x = 0; x < VIEW_W; x += 1) {
      if (!mask[y * VIEW_W + x]) continue;
      const i = (y * VIEW_W + x) * 4;
      if (pixelMatches(mA, i, INK, 200)) scoreA += 1;
      if (pixelMatches(mB, i, INK, 200)) scoreB += 1;
    }
  }
  return scoreA >= scoreB ? a : b;
}

function mockHud(): HudNodes {
  const el = (tag: string, className?: string) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  };
  const overlay = () => {
    const o = el("div", "overlay hidden");
    o.classList.add("hidden");
    return o;
  };
  return {
    score: el("span", "hud-val"),
    hiScore: el("span", "hud-val pink"),
    speed: el("span", "hud-val teal"),
    combo: el("span", "hud-val pink"),
    zone: el("span", "hud-val"),
    health: el("div", "health-bar"),
    fuelSegments: el("div"),
    fuelValue: el("span"),
    fuelGauge: el("div", "fuel-gauge"),
    stationAhead: el("span", "station-ahead hidden"),
    goalList: el("ul"),
    progressFill: el("div"),
    progressLabel: el("span"),
    progressTicks: el("div"),
    pauseGoals: el("ul"),
    titleOverlay: overlay(),
    pauseOverlay: overlay(),
    gameOverOverlay: overlay(),
    stageClearOverlay: overlay(),
    stageFailedOverlay: overlay(),
    outOfGasOverlay: overlay(),
    finaleOverlay: overlay(),
    clearTitle: el("span"),
    clearSubtitle: el("span"),
    clearGoals: el("ul"),
    clearScore: el("span"),
    clearBonus: el("span"),
    clearRides: el("span"),
    clearFuel: el("span"),
    clearMiles: el("span"),
    failedTitle: el("span"),
    failedGoals: el("ul"),
    failedRide: el("span"),
    oogLine: el("span"),
    oogScore: el("span"),
    goScore: el("span"),
    goDist: el("span"),
    goCombo: el("span"),
    newHiBadge: el("span"),
  };
}

function measureHudInkCssHeight(): number {
  const hudEl = document.querySelector(".hud-val") as HTMLElement | null;
  if (!hudEl) throw new Error("missing .hud-val");
  hudEl.textContent = "1/12";
  const style = getComputedStyle(hudEl);
  const off = document.createElement("canvas");
  off.width = 200;
  off.height = 80;
  const ctx = off.getContext("2d")!;
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = INK;
  const y = 48;
  ctx.fillText("1/12", 6, y);
  const bbox = inkBbox(ctx.getImageData(0, 0, 200, 80).data, 200, 80, INK, 0, 80, 0, 200, 250);
  if (!bbox) throw new Error("hud ink bbox failed");
  return bbox.height;
}

function rgbHex(data: Uint8ClampedArray, i: number) {
  const r = data[i]!;
  const g = data[i + 1]!;
  const b = data[i + 2]!;
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function assertOutlineStroke(stageIndex: number, type: Entity["type"]) {
  const stage = stageAt(stageIndex);
  const expected = roadOutlineColor(stage.id).toLowerCase();
  const y = Math.round(ROAD_TOP + LANE_H * 1.5);
  const dist = stage.distanceUnits * 0.05;
  const baseline = drawFrameOffPlayer(stageIndex, dist, []);
  const withEntity = drawFrameOffPlayer(stageIndex, dist, [entity(type, 420, y)]);
  const withCount = countColor(
    withEntity.data,
    VIEW_W,
    VIEW_H,
    expected,
    ROAD_TOP - 40,
    VIEW_H,
  );
  const baseCount = countColor(
    baseline.data,
    VIEW_W,
    VIEW_H,
    expected,
    ROAD_TOP - 40,
    VIEW_H,
  );
  const delta = withCount - baseCount;
  const roadHex = stage.colors.road.toLowerCase();
  let measured = Infinity;
  let matched = 0;
  const neighborOffsets = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ] as const;
  for (let yy = y - 40; yy < y + 40; yy += 1) {
    for (let x = 380; x < 460; x += 1) {
      if (yy < 0 || yy >= VIEW_H || x < 0 || x >= VIEW_W) continue;
      const i = (yy * VIEW_W + x) * 4;
      const newOutline =
        pixelMatches(withEntity.data, i, expected, 220) &&
        !pixelMatches(baseline.data, i, expected, 220);
      if (!newOutline) continue;
      const fg = rgbHex(withEntity.data, i);
      let localMin = Infinity;
      let foundRoad = false;
      for (const [dx, dy] of neighborOffsets) {
        const rx = x + dx;
        const ry = yy + dy;
        if (ry < 0 || ry >= VIEW_H || rx < 0 || rx >= VIEW_W) continue;
        const ri = (ry * VIEW_W + rx) * 4;
        if (!pixelMatches(withEntity.data, ri, roadHex, 180)) continue;
        const bg = rgbHex(withEntity.data, ri);
        localMin = Math.min(localMin, contrastRatio(fg, bg));
        foundRoad = true;
      }
      if (!foundRoad) continue;
      measured = Math.min(measured, localMin);
      matched += 1;
    }
  }
  return {
    measured: matched ? Number(measured.toFixed(2)) : null,
    delta,
    expected,
    matched,
  };
}

function propListHasBb(list: readonly (readonly [string, number])[]) {
  return list.some((slot) => slot[0] === "bb");
}

const DISSOLVE_LAYERS = ["sky", "hero", "mid", "props", "road"] as const;

function maxDissolveLayerWeightStep(dt: number) {
  const dur = dissolveDurationS();
  let worst = 0;
  for (const layer of DISSOLVE_LAYERS) {
    const start = DISSOLVE_LAYER_START_S[layer];
    const wAt0 = dissolveLayerWeight(0, start);
    worst = Math.max(worst, wAt0);
    for (let t = 0; t <= dur + dt; t += dt) {
      const w0 = dissolveLayerWeight(t, start);
      const w1 = dissolveLayerWeight(t + dt, start);
      worst = Math.max(worst, Math.abs(w1 - w0));
    }
  }
  return worst;
}

function playerInkDelta(data: Uint8ClampedArray, base: Uint8ClampedArray, px: number, py: number) {
  let delta = 0;
  for (let y = py - 28; y < py + 18; y += 1) {
    for (let x = px - 40; x < px + 40; x += 1) {
      if (x < 0 || y < 0 || x >= VIEW_W || y >= VIEW_H) continue;
      const i = (y * VIEW_W + x) * 4;
      if (
        Math.abs(data[i]! - base[i]!) > 12 ||
        Math.abs(data[i + 1]! - base[i + 1]!) > 12 ||
        Math.abs(data[i + 2]! - base[i + 2]!) > 12
      ) {
        delta += 1;
      }
    }
  }
  return delta;
}

interface Phase2Api {
  runPaletteStatic(): Record<string, unknown>;
  runD1(): Record<string, unknown>;
  runD2(): Record<string, unknown>;
  runD3(): Record<string, unknown>;
  runD4(): Record<string, unknown>;
  runD5(): Record<string, unknown>;
  runOutlinesGasBillboard(): Record<string, unknown>;
  runRenoGg(): Record<string, unknown>;
}

function buildApi(): Phase2Api {
  return {
    runPaletteStatic() {
      const blinkHzMeasured = measuredBlinkHzSelf();
      const outlineS1 = roadOutlineColor(1);
      const outlineS2 = roadOutlineColor(2);
      const outlineRatioS1 = contrastRatio(outlineS1, S1.road);
      const outlineRatioS2 = contrastRatio(outlineS2, S2.road);
      return {
        blinkHzMeasured,
        BLINK_HZ,
        outlineRatioS1,
        outlineRatioS2,
        ggFullyVisibleFrac: GG_FULLY_VISIBLE_FRAC,
        ggMeasuredFrac: fullyVisibleFraction(360),
        stateCrossingS2: STATE_CROSSING_S2,
        stageStateCrossingS2: STAGE_STATE_CROSSINGS[2],
        tealOnWhite: TEAL_ON_WHITE_RATIO,
        tealMeasured: contrastRatio(TEAL, WHITE),
        snowOnGranite: SNOW_ON_GRANITE_RATIO,
        snowMeasured: contrastRatio(S2.snow, S2.granite),
        stage1OutlineFloor: ROAD_OBJECT_CONTRAST.stage1Outline,
        stage2OutlineFloor: ROAD_OBJECT_CONTRAST.stage2Outline,
        padS2: ROAD_OBJECT_CONTRAST.padS2,
        outlineMeets1: outlineMeetsRoadRule(1),
        outlineMeets2: outlineMeetsRoadRule(2),
      };
    },

    runD1() {
      const labelTopY1 = Math.ceil(12 + LANDMARK_LABEL_FONT_PX * 0.8 + 4);
      const labelFrame = drawFrameOffPlayer(0, 0, []);
      const skyFrame = drawBackgroundOnly(0, 0);
      const labelMask = labelInkMask(
        labelFrame.data,
        skyFrame,
        VIEW_W,
        VIEW_H,
        0,
        labelTopY1,
      );
      const labelBbox = maskBbox(labelMask, VIEW_W, VIEW_H, 0, labelTopY1);
      const hudInkCssHeight = measureHudInkCssHeight();
      const canvas = getCanvas();
      const rect = canvas.getBoundingClientRect();
      const scale = rect.width / VIEW_W;
      const labelInkCssHeight = labelBbox ? Number((labelBbox.height * scale).toFixed(2)) : 0;
      const hudBox = document.querySelector(".hud-box") as HTMLElement | null;
      const hudRect = hudBox?.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      const labelScreen = labelBbox
        ? {
            left: canvasRect.left + labelBbox.minX * scale,
            top: canvasRect.top + labelBbox.minY * scale,
            right: canvasRect.left + (labelBbox.maxX + 1) * scale,
            bottom: canvasRect.top + (labelBbox.maxY + 1) * scale,
          }
        : null;
      let hudOverlap = false;
      if (labelScreen && hudRect) {
        hudOverlap = !(
          labelScreen.bottom <= hudRect.top + 1 ||
          labelScreen.top >= hudRect.bottom - 1 ||
          labelScreen.right <= hudRect.left + 1 ||
          labelScreen.left >= hudRect.right - 1
        );
      }
      let minAlpha = 255;
      if (labelBbox) {
        for (let y = labelBbox.minY; y <= labelBbox.maxY; y += 1) {
          for (let x = labelBbox.minX; x <= labelBbox.maxX; x += 1) {
            if (!labelMask[y * VIEW_W + x]) continue;
            minAlpha = Math.min(minAlpha, labelFrame.data[(y * VIEW_W + x) * 4 + 3]!);
          }
        }
      }
      return {
        labelBbox,
        labelInkCssHeight,
        hudInkCssHeight,
        canvasCssWidth: rect.width,
        scale,
        hudOverlap,
        minAlpha,
        insideCanvas: labelBbox
          ? labelBbox.minX >= 1 &&
            labelBbox.minY >= 1 &&
            labelBbox.maxX < VIEW_W - 1 &&
            labelBbox.maxY < VIEW_H - 1
          : false,
        labelCount: labelBbox?.count ?? 0,
      };
    },

    runD2() {
      return {
        blinkWarningHz: measureDrawBlinkHz("warning"),
        blinkInvulnHz: measureDrawBlinkHz("invuln"),
      };
    },

    runD3() {
      const audio = new SoundEngine();
      const hud = mockHud();
      const session = createSession(audio, hud);
      session.game.mode = "stageClear";
      session.game.stageIndex = 0;
      session.game.dissolveFromIndex = 0;
      const dt = 1 / 60;
      const dur = dissolveDurationS();
      const mid = dur / 2;
      const drawSession = () => {
        drawToCanvas({
          game: { ...session.game },
          player: { ...session.player, x: -500, y: -500 },
          entities: session.entities,
          warnings: session.warnings,
          particles: session.particles,
          popups: session.popups,
        });
      };
      drawSession();
      const preDissolveFrame = getImageFull().slice();
      advanceFromStageClear(session);
      drawSession();
      const firstDissolveFrame = getImageFull().slice();
      const labelAtStart = landmarkTextOnCanvas(firstDissolveFrame) ?? "";
      const frames: Uint8ClampedArray[] = [firstDissolveFrame.slice()];
      let labelAtMid = "";
      let steps = 0;
      let midCaptured = false;
      let peakDissolveTime = session.game.dissolveTime;
      const dissolveMaxLayerWeightStep = maxDissolveLayerWeightStep(dt);
      while (session.game.mode === "dissolve" && session.game.dissolveTime < dur + dt * 0.5) {
        update(session, dt);
        peakDissolveTime = Math.max(peakDissolveTime, session.game.dissolveTime);
        drawSession();
        if (!midCaptured && session.game.dissolveTime >= mid) {
          labelAtMid = landmarkTextOnCanvas(getImageFull()) ?? "";
          midCaptured = true;
        }
        frames.push(getImageFull().slice());
        steps += 1;
        if (steps > dur * 60 + 5) break;
      }
      if (!midCaptured) {
        labelAtMid = landmarkTextOnCanvas(getImageFull()) ?? "";
      }
      const lastDissolveFrame = frames[frames.length - 1]!.slice();
      let finishSteps = 0;
      while (session.game.mode === "dissolve" && finishSteps < dur * 60 + 8) {
        update(session, dt);
        finishSteps += 1;
      }
      drawSession();
      const firstNextStageFrame = getImageFull().slice();
      let dissolveMaxFrameDelta = 0;
      for (let i = 1; i < frames.length; i += 1) {
        const frac = backgroundDeltaFrac(frames[i - 1]!, frames[i]!, ROAD_TOP);
        dissolveMaxFrameDelta = Math.max(dissolveMaxFrameDelta, frac);
      }
      const boundaryStageToDissolve = backgroundDeltaFrac(
        preDissolveFrame,
        firstDissolveFrame,
        ROAD_TOP,
      );
      const boundaryDissolveToNext = backgroundDeltaFrac(
        lastDissolveFrame,
        firstNextStageFrame,
        ROAD_TOP,
      );
      dissolveMaxFrameDelta = Math.max(
        dissolveMaxFrameDelta,
        boundaryStageToDissolve,
        boundaryDissolveToNext,
      );
      const dissolveStartEnd = backgroundDeltaFrac(frames[0]!, lastDissolveFrame, ROAD_TOP);
      return {
        dissolveMaxFrameDelta,
        dissolveStartEnd,
        boundaryStageToDissolve,
        boundaryDissolveToNext,
        dissolveMaxLayerWeightStep,
        labelAtStart,
        labelAtMid,
        finalMode: session.game.mode,
        finalDissolveTime: peakDissolveTime,
        frameCount: frames.length,
        expectedDuration: dur,
      };
    },

    runD4() {
      const perLayer: Record<string, number> = {};
      let wrapSeamS1 = 0;
      let wrapSeamS2 = 0;
      let wrapPeriodS1 = 0;
      let wrapPeriodS2 = 0;
      let propsOutS1 = 0;
      let propsOutS2 = 0;
      for (const p of SEAM_P) {
        for (const layer of WRAP_LAYERS_S1) {
          const parts = measureLayerWrapSeamPartsPreSeal(1, layer, p, 0);
          const v = Math.max(parts.seam, parts.period);
          perLayer[`s1-${p}-${layer}`] = v;
          perLayer[`s1-${p}-${layer}-seam`] = parts.seam;
          perLayer[`s1-${p}-${layer}-period`] = parts.period;
          wrapSeamS1 = Math.max(wrapSeamS1, parts.seam);
          wrapPeriodS1 = Math.max(wrapPeriodS1, parts.period);
        }
        for (const layer of WRAP_LAYERS_S2) {
          const parts = measureLayerWrapSeamPartsPreSeal(2, layer, p, 0);
          const v = Math.max(parts.seam, parts.period);
          perLayer[`s2-${p}-${layer}`] = v;
          perLayer[`s2-${p}-${layer}-seam`] = parts.seam;
          perLayer[`s2-${p}-${layer}-period`] = parts.period;
          wrapSeamS2 = Math.max(wrapSeamS2, parts.seam);
          wrapPeriodS2 = Math.max(wrapPeriodS2, parts.period);
        }
        propsOutS1 = Math.max(propsOutS1, measurePropsWrapOutOfRange(1, p));
        propsOutS2 = Math.max(propsOutS2, measurePropsWrapOutOfRange(2, p));
      }
      return {
        wrapSeamS1,
        wrapSeamS2,
        wrapPeriodS1,
        wrapPeriodS2,
        propsOutS1,
        propsOutS2,
        aggregateS1: measureWrapSeamMismatch(1),
        aggregateS2: measureWrapSeamMismatch(2),
        perLayerWorst: perLayer,
      };
    },

    runD5() {
      const rm = reducedMotion();
      const dur = dissolveDurationS();
      const shakeState = makeDrawState(0, 0, []);
      shakeState.game.shakeTime = 1;
      shakeState.game.shakeMag = 8;
      shakeState.player.x = -500;
      shakeState.player.y = -500;
      const shakeCanvas = document.createElement("canvas");
      shakeCanvas.width = VIEW_W;
      shakeCanvas.height = VIEW_H;
      const shakeCtx = shakeCanvas.getContext("2d")!;
      draw(shakeCtx, shakeState);
      const shakeA = shakeCtx.getImageData(0, 0, VIEW_W, ROAD_TOP).data.slice();
      shakeCtx.setTransform(1, 0, 0, 1, 0, 0);
      draw(shakeCtx, shakeState);
      const shakeB = shakeCtx.getImageData(0, 0, VIEW_W, ROAD_TOP).data;
      const shakeFullFrameDelta = backgroundDeltaFrac(shakeA, shakeB, ROAD_TOP);
      const warnY = ROAD_TOP + LANE_H * 2;
      const warnState = makeDrawState(0, 0, []);
      warnState.warnings = [
        {
          lane: 2,
          y: warnY,
          isMoto: false,
          variant: "muscle",
          color: PINK,
          timer: 2,
        },
      ];
      warnState.player.x = -500;
      warnState.player.y = -500;
      warnState.game.time = 0;
      const w1 = document.createElement("canvas");
      w1.width = VIEW_W;
      w1.height = VIEW_H;
      draw(w1.getContext("2d")!, warnState);
      warnState.game.time = 1 / (BLINK_HZ * 2);
      const w2 = document.createElement("canvas");
      w2.width = VIEW_W;
      w2.height = VIEW_H;
      draw(w2.getContext("2d")!, warnState);
      const blinkSteady =
        warningFaceOn(w1.getContext("2d")!.getImageData(0, 0, VIEW_W, VIEW_H).data, warnY) ===
        warningFaceOn(w2.getContext("2d")!.getImageData(0, 0, VIEW_W, VIEW_H).data, warnY);
      const invulnPx = Math.round(210);
      const invulnPy = Math.round(ROAD_TOP + LANE_H * 2.2 - 30);
      let invulnMinVisible = Infinity;
      for (const t of [0.12, 0.25, 0.38, 0.5]) {
        const inv = makeDrawState(0, 0, []);
        inv.player.x = 210;
        inv.player.y = ROAD_TOP + LANE_H * 2.2;
        inv.player.invulnTimer = 2;
        inv.game.time = t;
        const hidden = makeDrawState(0, 0, []);
        hidden.player.x = -500;
        hidden.player.y = -500;
        hidden.game.time = t;
        const invCanvas = document.createElement("canvas");
        invCanvas.width = VIEW_W;
        invCanvas.height = VIEW_H;
        const hiddenCanvas = document.createElement("canvas");
        hiddenCanvas.width = VIEW_W;
        hiddenCanvas.height = VIEW_H;
        draw(hiddenCanvas.getContext("2d")!, hidden);
        draw(invCanvas.getContext("2d")!, inv);
        invulnMinVisible = Math.min(
          invulnMinVisible,
          playerInkDelta(
            invCanvas.getContext("2d")!.getImageData(0, 0, VIEW_W, VIEW_H).data,
            hiddenCanvas.getContext("2d")!.getImageData(0, 0, VIEW_W, VIEW_H).data,
            invulnPx,
            invulnPy,
          ),
        );
      }
      const invulnSteady = invulnMinVisible > 80;
      const sampleT = dur > 4 ? 3 : dur * 0.45;
      const linearBlendFrac = dissolveLinearBlendFrac(sampleT);
      const ditherNoiseFrac = 1 - linearBlendFrac;
      const audio = new SoundEngine();
      const hud = mockHud();
      const rmSession = createSession(audio, hud);
      rmSession.game.mode = "stageClear";
      rmSession.game.stageIndex = 0;
      rmSession.game.dissolveFromIndex = 0;
      advanceFromStageClear(rmSession);
      if (rmSession.game.mode !== "dissolve") {
        rmSession.game.mode = "dissolve";
        rmSession.game.dissolveTime = 0;
        rmSession.game.dissolveFromIndex = 0;
      }
      const dt = 1 / 60;
      let rmSteps = 0;
      let peakDissolveTime = rmSession.game.dissolveTime;
      while (rmSession.game.mode === "dissolve" && rmSteps < dur * 60 + 8) {
        update(rmSession, dt);
        peakDissolveTime = Math.max(peakDissolveTime, rmSession.game.dissolveTime);
        rmSteps += 1;
        if (rmSession.game.dissolveTime >= dur - 1e-6) break;
      }
      const measuredDissolveDuration = peakDissolveTime;
      const farParallaxDelta = measureParallaxLayerDelta(1, "clouds", 0.5, 0, 480);
      const midParallaxDelta = measureParallaxLayerDelta(1, "mid", 0.5, 0, 480);
      return {
        reducedMotion: rm,
        dissolveDurationS: dur,
        measuredDissolveDuration,
        shakeFullFrameDelta,
        blinkSteady,
        invulnSteady,
        linearBlendFrac,
        ditherNoiseFrac,
        farParallaxDelta,
        midParallaxDelta,
      };
    },

    runOutlinesGasBillboard() {
      const entityTypes: Entity["type"][] = [
        "ramp",
        "pothole",
        "oil",
        "trash",
        "pick",
        "gas",
        "soda",
        "wrench",
        "sheep",
        "deer",
        "rival",
        "slugger",
      ];
      const outlineMins: {
        stage1: Record<string, number | null>;
        stage2: Record<string, number | null>;
      } = { stage1: { pad: null }, stage2: {} };
      const outlineDeltas: {
        stage1: Record<string, number>;
        stage2: Record<string, number>;
      } = { stage1: {}, stage2: {} };
      for (const type of entityTypes) {
        const m1 = assertOutlineStroke(0, type);
        const m2 = assertOutlineStroke(1, type);
        outlineMins.stage1[type] = m1.measured;
        outlineMins.stage2[type] = m2.measured;
        outlineDeltas.stage1[type] = m1.delta;
        outlineDeltas.stage2[type] = m2.delta;
      }
      const stage = stageAt(1);
      const dist = stage.distanceUnits * 0.5;
      const gasFrame = drawFrameOffPlayer(1, dist, []);
      const expected = roadOutlineColor(2).toLowerCase();
      const padPixels = countColor(gasFrame.data, VIEW_W, VIEW_H, expected, ROAD_TOP, ROAD_TOP + 40);
      const signTop = ROAD_TOP - 70;
      const signBottom = signTop + 28;
      let minX = Infinity;
      let maxX = -1;
      let whiteN = 0;
      for (let y = signTop; y < signBottom; y += 1) {
        for (let x = 0; x < VIEW_W; x += 1) {
          const i = (y * VIEW_W + x) * 4;
          if (!pixelMatches(gasFrame.data, i, WHITE, 220)) continue;
          whiteN += 1;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
        }
      }
      const signCenterX = Math.round((minX + maxX) / 2);
      const postCols = [signCenterX - 18, signCenterX + 14];
      let postsOk = true;
      for (const col of postCols) {
        for (let y = signBottom; y < ROAD_TOP; y += 1) {
          let columnInk = false;
          for (let x = col; x < col + 4; x += 1) {
            const i = (y * VIEW_W + x) * 4;
            if (pixelMatches(gasFrame.data, i, INK, 200)) columnInk = true;
          }
          if (!columnInk) postsOk = false;
        }
      }
      const padRatio = contrastRatio(LIGHT_OUTLINE, stage.colors.road);
      outlineMins.stage2.pad = Number(padRatio.toFixed(2));
      const bb = billboard();
      const bbCtx = bb.getContext("2d")!;
      const bbData = bbCtx.getImageData(0, 0, bb.width, bb.height).data;
      const bbYellow = countColor(bbData, bb.width, bb.height, YELLOW);
      const bbPink = countColor(bbData, bb.width, bb.height, PINK);
      const s1Off = document.createElement("canvas");
      s1Off.width = VIEW_W;
      s1Off.height = VIEW_H;
      drawStageBackground(s1Off.getContext("2d")!, 1, 0.5, 0);
      const s1Data = s1Off.getContext("2d")!.getImageData(0, 0, VIEW_W, VIEW_H).data;
      const s1Bb = {
        yellow: countColor(s1Data, VIEW_W, VIEW_H, YELLOW, 120, 280),
        pink: countColor(s1Data, VIEW_W, VIEW_H, PINK, 120, 280),
      };
      const s2Off = document.createElement("canvas");
      s2Off.width = VIEW_W;
      s2Off.height = VIEW_H;
      drawStageBackground(s2Off.getContext("2d")!, 2, 0.5, 0);
      const s2Data = s2Off.getContext("2d")!.getImageData(0, 0, VIEW_W, VIEW_H).data;
      const s2Bb = {
        yellow: countColor(s2Data, VIEW_W, VIEW_H, YELLOW, 120, 280),
        pink: countColor(s2Data, VIEW_W, VIEW_H, PINK, 120, 280),
      };
      const framePropsOk =
        propListHasBb(FRAME_PROPS.s1) &&
        propListHasBb(FRAME_PROPS.s2.p85) &&
        Object.values(FRAME_PROPS.s2).every((list) => propListHasBb(list));
      return {
        outlineMins,
        outlineDeltas,
        padPixels,
        postsOk,
        whiteN,
        padRatio,
        bbYellow,
        bbPink,
        billboardS1: s1Bb,
        billboardS2: s2Bb,
        framePropsOk,
        stage1StationCount: stageAt(0).stationFractions.length,
      };
    },

    runRenoGg() {
      return {
        renoYellowMin: measureRenoYellowVisibilityMin(),
        ggPropOverlapMax: measureGoldenGatePropOcclusionMax(),
        placedPropsExcludeOverlapMax: measurePlacedPropsExcludeOverlapMax(),
      };
    },
  };
}

(window as unknown as { __phase2: Phase2Api }).__phase2 = buildApi();