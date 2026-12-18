import { TOTAL_ROUTE_MILES } from "./constants";
import { STAGE_COUNT, STAGES, stageAt } from "./route";
import type { ChopperSave } from "./storage";

// [longitude, latitude] for each stage's destination, stage 1 first.
const STAGE_STOPS: readonly (readonly [number, number])[] = [
  [-122.42, 37.77], // San Francisco
  [-119.81, 39.53], // Reno
  [-114.04, 40.74], // West Wendover
  [-111.89, 40.76], // Salt Lake City
  [-109.55, 38.57], // Moab
  [-104.99, 39.74], // Denver
  [-99.33, 38.88], // Hays
  [-94.58, 39.1], // Kansas City
  [-90.2, 38.63], // St. Louis
  [-85.76, 38.25], // Louisville
  [-80.45, 37.8], // Lewisburg
  [-75.98, 36.85], // Virginia Beach
];

// A coarse outline of the lower 48, clockwise from Cape Flattery.
const US_OUTLINE: readonly (readonly [number, number])[] = [
  [-124.7, 48.4], [-124.1, 46.2], [-124.5, 42.8], [-124.2, 40.4],
  [-122.5, 37.8], [-121.9, 36.6], [-120.6, 34.6], [-118.4, 33.9],
  [-117.1, 32.5], [-114.7, 32.7], [-111.1, 31.3], [-108.2, 31.3],
  [-106.5, 31.8], [-104.5, 29.6], [-103.1, 29.0], [-101.4, 29.8],
  [-99.5, 27.5], [-97.1, 25.9], [-97.4, 27.8], [-94.8, 29.3],
  [-91.0, 29.2], [-89.2, 29.0], [-89.6, 30.2], [-88.0, 30.7],
  [-85.4, 29.7], [-84.0, 30.1], [-82.8, 27.9], [-81.8, 26.1],
  [-81.0, 25.1], [-80.1, 25.8], [-80.6, 28.4], [-81.4, 30.4],
  [-80.9, 32.0], [-79.0, 33.5], [-77.9, 34.0], [-75.5, 35.2],
  [-76.0, 36.9], [-75.2, 38.5], [-74.9, 38.9], [-74.0, 40.5],
  [-71.9, 41.3], [-70.0, 41.7], [-70.6, 42.6], [-70.2, 43.7],
  [-67.0, 44.8], [-67.8, 47.1], [-69.2, 47.4], [-70.9, 45.3],
  [-74.7, 45.0], [-76.3, 44.2], [-79.0, 43.3], [-79.8, 42.3],
  [-82.5, 41.7], [-83.2, 42.0], [-82.4, 43.0], [-82.5, 45.3],
  [-84.4, 46.5], [-89.6, 48.0], [-95.2, 49.0], [-123.3, 49.0],
];

// Where each stop's name sits relative to its dot. Placed by hand so names
// clear neighbouring dots and labels.
const LABEL_SPOTS: readonly { dx: number; dy: number; align: CanvasTextAlign }[] = [
  { dx: 0, dy: 20, align: "center" }, // San Francisco
  { dx: 0, dy: -20, align: "center" }, // Reno
  { dx: -10, dy: 20, align: "center" }, // West Wendover
  { dx: 0, dy: -20, align: "center" }, // Salt Lake City
  { dx: 0, dy: 20, align: "center" }, // Moab
  { dx: 0, dy: -20, align: "center" }, // Denver
  { dx: 0, dy: 20, align: "center" }, // Hays
  { dx: 0, dy: -20, align: "center" }, // Kansas City
  { dx: 0, dy: 20, align: "center" }, // St. Louis
  { dx: 0, dy: -20, align: "center" }, // Louisville
  { dx: 0, dy: 20, align: "center" }, // Lewisburg
  { dx: 13, dy: 0, align: "left" }, // Virginia Beach
];

const LON_MIN = -124.8;
const LON_MAX = -66.9;
const LAT_MIN = 24.9;
const LAT_MAX = 49.4;
const PAD_X = 16;
const PAD_Y = 14;
// Tap radius in CSS pixels, so stops stay easy to hit on a small screen.
const HIT_RADIUS_CSS = 22;

interface Point {
  x: number;
  y: number;
}

// The map is stretched to fill the canvas: the route runs east-west, so a
// wider map spaces the stops (and their labels) out.
function project(lon: number, lat: number, w: number, h: number): Point {
  return {
    x: PAD_X + ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * (w - PAD_X * 2),
    y: PAD_Y + ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * (h - PAD_Y * 2),
  };
}

function stopPoints(w: number, h: number): Point[] {
  return STAGE_STOPS.map(([lon, lat]) => project(lon, lat, w, h));
}

export function milesRidden(save: ChopperSave): number {
  let miles = 0;
  for (const stageNumber of save.cleared) {
    miles += stageAt(stageNumber - 1).miles;
  }
  if (save.checkpoint != null && !save.cleared.includes(save.checkpoint.stage)) {
    miles += stageAt(save.checkpoint.stage - 1).miles * save.checkpoint.progress;
  }
  return Math.min(TOTAL_ROUTE_MILES, Math.floor(miles));
}

export function stageUnlocked(save: ChopperSave, stageNumber: number): boolean {
  if (stageNumber <= 1) return true;
  return save.cleared.includes(stageNumber - 1);
}

function drawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: CanvasTextAlign,
  bold: boolean,
): void {
  ctx.font = `${bold ? "bold " : ""}11px Courier New`;
  const width = ctx.measureText(text).width;
  const left = align === "center" ? x - width / 2 : x;
  // Keep the name inside the canvas.
  const clamped = Math.min(ctx.canvas.width - 3 - width, Math.max(3, left));
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#ffffff";
  ctx.strokeText(text, clamped, y);
  ctx.fillStyle = "#121212";
  ctx.fillText(text, clamped, y);
}

export function drawRouteMap(
  canvas: HTMLCanvasElement,
  save: ChopperSave,
  selected: number,
): void {
  const ctx = canvas.getContext("2d");
  if (ctx == null) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#7eb6e8";
  ctx.fillRect(0, 0, w, h);

  ctx.beginPath();
  US_OUTLINE.forEach(([lon, lat], index) => {
    const p = project(lon, lat, w, h);
    if (index === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fillStyle = "#cfe3b0";
  ctx.fill();
  ctx.strokeStyle = "#5d7f4a";
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.stroke();

  const points = stopPoints(w, h);

  ctx.strokeStyle = "#121212";
  ctx.lineWidth = 3;
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();

  const current =
    save.checkpoint != null ? save.checkpoint.stage : save.furthestStage;

  for (let index = 0; index < STAGE_COUNT; index += 1) {
    const point = points[index];
    if (point === undefined) continue;
    const stageNumber = index + 1;
    const cleared = save.cleared.includes(stageNumber);
    const unlocked = stageUnlocked(save, stageNumber);
    const isCurrent = stageNumber === current && !cleared;
    const isSelected = stageNumber === selected;
    const radius = isSelected ? 10 : 8;

    if (isSelected) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius + 4, 0, Math.PI * 2);
      ctx.strokeStyle = "#ff2a85";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#121212";
    let glyph = "";
    let glyphColor = "#121212";
    if (cleared) {
      ctx.fillStyle = STAGES[index]?.colors.accent ?? "#ffd400";
      glyph = "✓";
      glyphColor = "#ffffff";
    } else if (!unlocked) {
      ctx.fillStyle = "#ffffff";
      glyph = "?";
    } else if (isCurrent) {
      ctx.fillStyle = "#ff2a85";
      glyph = "B";
      glyphColor = "#ffffff";
    } else {
      ctx.fillStyle = "#ffffff";
    }
    ctx.fill();
    ctx.stroke();
    if (glyph !== "") {
      ctx.fillStyle = glyphColor;
      ctx.font = "bold 10px Courier New";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(glyph, point.x, point.y + 0.5);
    }

    const name = STAGES[index]?.toCity ?? "";
    const spot = LABEL_SPOTS[index] ?? { dx: 0, dy: 20, align: "center" };
    drawLabel(ctx, name, point.x + spot.dx, point.y + spot.dy, spot.align, isSelected);
  }
}

export function hitTestMapStage(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): number | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  // The canvas is drawn with object-fit: contain, so the bitmap may be
  // letterboxed inside the element box.
  const scale = Math.min(rect.width / canvas.width, rect.height / canvas.height);
  const offsetX = (rect.width - canvas.width * scale) / 2;
  const offsetY = (rect.height - canvas.height * scale) / 2;
  const x = (clientX - rect.left - offsetX) / scale;
  const y = (clientY - rect.top - offsetY) / scale;
  const radius = Math.max(14, HIT_RADIUS_CSS / scale);
  let best: number | null = null;
  let bestDistance = radius * radius;
  stopPoints(canvas.width, canvas.height).forEach((point, index) => {
    const dx = x - point.x;
    const dy = y - point.y;
    const distance = dx * dx + dy * dy;
    if (distance <= bestDistance) {
      best = index + 1;
      bestDistance = distance;
    }
  });
  return best;
}
