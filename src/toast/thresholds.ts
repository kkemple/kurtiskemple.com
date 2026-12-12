import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));

function fail(message: string): never {
  throw new Error(message);
}

function ruleValue(file: string, heading: string, property: string, which: "first" | "last"): number {
  const lines = readFileSync(path.join(root, file), "utf8").split("\n");
  const pattern = new RegExp(`(?:^|[\\s{;])${property}\\s*:\\s*([^;]+)`);
  let sawHeading = false;
  for (let start = 0; start < lines.length; start += 1) {
    if (!(lines[start].trim() === heading || lines[start].trim().startsWith(heading))) continue;
    sawHeading = true;
    for (let index = start; index < lines.length; index += 1) {
      const line = lines[index];
      if (index > start && line.includes("}")) break;
      const matched = line.match(pattern);
      if (!matched) continue;
      const numbers = [...matched[1].matchAll(/([\d.]+)px/g)].map((item) => Number(item[1]));
      if (numbers.length === 0) fail(`missing ${property} px in ${file} ${heading}`);
      return which === "first" ? numbers[0] : numbers[numbers.length - 1];
    }
  }
  if (!sawHeading) fail(`missing ${heading} in ${file}`);
  fail(`missing ${property} in ${file} ${heading}`);
}

function attrValue(file: string, needle: string, name: string): number {
  const lines = readFileSync(path.join(root, file), "utf8").split("\n");
  const pattern = new RegExp(`${name}="([\\d.]+)"`);
  for (const line of lines) {
    if (!line.includes(needle)) continue;
    const matched = line.match(pattern);
    if (matched) return Number(matched[1]);
  }
  fail(`missing ${name} in ${file}`);
}

function sceneNumber(needle: string): number {
  const text = readFileSync(path.join(root, "src/toast/scenes.ts"), "utf8");
  const at = text.indexOf(needle);
  if (at < 0) fail(`missing ${needle} in src/toast/scenes.ts`);
  const matched = text.slice(at + needle.length, at + needle.length + 40).match(/[\d.]+/);
  if (!matched) fail(`missing number after ${needle}`);
  return Number(matched[0]);
}

function markerColor(file: string): { r: number; g: number; b: number } {
  const text = readFileSync(path.join(root, file), "utf8");
  const at = text.indexOf('id="mk"');
  if (at < 0) fail(`missing marker in ${file}`);
  const hex = text.slice(at, at + 240).match(/#([0-9a-fA-F]{6})/);
  if (!hex) fail(`missing marker color in ${file}`);
  const value = Number.parseInt(hex[1], 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

const cssFile = "src/styles/toast.css";
const renderFile = "src/toast/render.ts";
const pillRule = ".scene[data-scene='feedback-loop'] .html-node";
const pillPadding = ruleValue(cssFile, pillRule, "padding", "first");
const pillMinHeight = ruleValue(cssFile, pillRule, "min-height", "first");
const pillMinWidth = ruleValue(cssFile, pillRule, "min-width", "first");
const strokeWidth = attrValue(renderFile, "data-route=", "stroke-width");
const typeFloor = ruleValue(cssFile, ".t-label {", "font-size", "first");
const typeCap = ruleValue(cssFile, ".t-display {", "font-size", "last");
const timerFloor = ruleValue(cssFile, ".timer-readout", "font-size", "first");
const edge = ruleValue(cssFile, ".term-pill {", "border", "first");
const frame = ruleValue(cssFile, "html[data-layout='stacked'] #stage-frame", "border", "first");
const bezel = ruleValue(cssFile, "html[data-layout='desktop'] #stage-frame", "border", "first");
const halfEdge = edge / frame;
const teal = markerColor(renderFile);
const cueHide = edge / (typeFloor + frame * bezel);
const cueShow = edge - cueHide * frame;
const rowDim = sceneNumber("row2 ? ");

export const toasterThresholds = {
  nodeDrift: strokeWidth * frame,
  parallel: strokeWidth * frame + pillPadding / frame,
  chipGap: pillMinHeight - pillPadding * frame,
  clearance: pillPadding,
  centering: pillPadding,
  edge,
  frame,
  bezel,
  stroke: strokeWidth,
  markerCovered: strokeWidth - edge,
  diagonal: edge + halfEdge,
  segmentInset: halfEdge,
  padMin: pillPadding - halfEdge,
  overlap: strokeWidth - edge,
  flat: 0,
  reportWide: typeFloor / frame,
  cueHide,
  cueShow,
  cueLow: rowDim - cueHide,
  cueHigh: rowDim + cueHide,
  tealRed: teal.r * (bezel + halfEdge),
  tealGreen: teal.g - teal.r * bezel - edge,
  tealBlue: teal.b - teal.r * bezel + frame + edge,
  tealAlpha: typeCap + pillMinHeight,
  diagramFloor: 0.55,
  textFloor: 0.35,
  pillMinWidth,
  pillMinHeight,
  typeFloor,
  typeCap,
  typeCapSlack: typeCap + halfEdge,
  timerFloor,
  tokenReach: typeFloor,
} as const;
