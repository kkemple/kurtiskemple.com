import { TOTAL_ROUTE_MILES } from "./constants";
import { STAGE_COUNT, STAGES, stageAt } from "./route";
import type { ChopperSave } from "./storage";

export interface MapCity {
  name: string;
  x: number;
  y: number;
}

export const MAP_CITIES: readonly MapCity[] = [
  { name: "San Francisco", x: 54.5, y: 169.7 },
  { name: "Reno", x: 86.5, y: 153.9 },
  { name: "Wendover", x: 146.8, y: 150.8 },
  { name: "Salt Lake City", x: 168, y: 154.3 },
  { name: "Moab", x: 186.9, y: 187 },
  { name: "Denver", x: 235, y: 177 },
  { name: "Hays", x: 291.9, y: 192.2 },
  { name: "Kansas City", x: 340.5, y: 189.7 },
  { name: "St. Louis", x: 385.7, y: 194.4 },
  { name: "Louisville", x: 431.7, y: 195.5 },
  { name: "Lewisburg", x: 487.2, y: 194.1 },
  { name: "Virginia Beach", x: 535.5, y: 197.9 },
];

const SRC_W = 640;
const SRC_H = 400;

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
  ctx.fillStyle = "#cfe3b0";
  ctx.beginPath();
  ctx.moveTo(w * 0.05, h * 0.55);
  ctx.lineTo(w * 0.12, h * 0.28);
  ctx.lineTo(w * 0.35, h * 0.18);
  ctx.lineTo(w * 0.62, h * 0.22);
  ctx.lineTo(w * 0.88, h * 0.3);
  ctx.lineTo(w * 0.95, h * 0.55);
  ctx.lineTo(w * 0.82, h * 0.78);
  ctx.lineTo(w * 0.4, h * 0.82);
  ctx.lineTo(w * 0.12, h * 0.72);
  ctx.closePath();
  ctx.fill();

  const scaleX = w / SRC_W;
  const scaleY = h / SRC_H;
  const points = MAP_CITIES.map((city) => ({
    x: city.x * scaleX,
    y: (city.y - 120) * scaleY,
  }));

  ctx.strokeStyle = "#121212";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    if (point === undefined) continue;
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  }
  ctx.stroke();

  const current =
    save.checkpoint != null ? save.checkpoint.stage : save.furthestStage;

  for (let index = 0; index < STAGE_COUNT; index += 1) {
    const point = points[index];
    if (point === undefined) continue;
    const stageNumber = index + 1;
    const cleared = save.cleared.includes(stageNumber);
    const unlocked = stageUnlocked(save, stageNumber);
    const isCurrent = stageNumber === current;
    const isSelected = stageNumber === selected;

    ctx.beginPath();
    ctx.arc(point.x, point.y, isSelected ? 10 : 8, 0, Math.PI * 2);
    if (cleared) {
      ctx.fillStyle = STAGES[index]?.colors.accent ?? "#ffd400";
      ctx.fill();
      ctx.fillStyle = "#121212";
      ctx.font = "bold 10px Courier New";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✓", point.x, point.y + 0.5);
    } else if (!unlocked) {
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#121212";
      ctx.stroke();
      ctx.fillStyle = "#121212";
      ctx.font = "bold 10px Courier New";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("?", point.x, point.y + 0.5);
    } else {
      ctx.fillStyle = isCurrent ? "#ff2a85" : "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#121212";
      ctx.stroke();
      if (isCurrent) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 9px Courier New";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("B", point.x, point.y + 0.5);
      }
    }
  }
}

export function hitTestMapStage(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): number | null {
  const rect = canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * canvas.width;
  const y = ((clientY - rect.top) / rect.height) * canvas.height;
  const scaleX = canvas.width / SRC_W;
  const scaleY = canvas.height / SRC_H;
  for (let index = 0; index < MAP_CITIES.length; index += 1) {
    const city = MAP_CITIES[index];
    if (city === undefined) continue;
    const px = city.x * scaleX;
    const py = (city.y - 120) * scaleY;
    const dx = x - px;
    const dy = y - py;
    if (dx * dx + dy * dy <= 14 * 14) return index + 1;
  }
  return null;
}
