import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));

function fail(message: string): never {
  throw new Error(message);
}

function ruleValue(file: string, heading: string, property: string, which: "first" | "last"): number {
  const lines = readFileSync(path.join(root, file), "utf8").split("\n");
  const start = lines.findIndex((line) => line.trim() === heading || line.trim().startsWith(heading));
  if (start < 0) fail(`missing ${heading} in ${file}`);
  for (let index = start; index < lines.length; index += 1) {
    const line = lines[index];
    if (index > start && line.includes("}")) break;
    const matched = line.match(new RegExp(`(?:^|[\\s{;])${property}\\s*:\\s*([^;]+)`));
    if (!matched) continue;
    const numbers = [...matched[1].matchAll(/([\d.]+)px/g)].map((item) => Number(item[1]));
    if (numbers.length === 0) fail(`missing ${property} px in ${file} ${heading}`);
    return which === "first" ? numbers[0] : numbers[numbers.length - 1];
  }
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

const cssFile = "src/styles/toast.css";
const renderFile = "src/toast/render.ts";
const pillRule = ".scene[data-scene='feedback-loop'] .html-node";
const pillPadding = ruleValue(cssFile, pillRule, "padding", "first");
const pillMinHeight = ruleValue(cssFile, pillRule, "min-height", "first");
const pillMinWidth = ruleValue(cssFile, pillRule, "min-width", "first");
const strokeWidth = attrValue(renderFile, "marker-end=\"url(#mk)\"", "stroke-width");
const typeFloor = ruleValue(cssFile, ".t-label {", "font-size", "first");
const typeCap = ruleValue(cssFile, ".t-display {", "font-size", "last");
const timerFloor = ruleValue(cssFile, ".timer-readout", "font-size", "first");
const edge = ruleValue(cssFile, ".term-pill {", "border", "first");
const sides = 2;
const halfEdge = edge / sides;

export const toasterThresholds = {
  nodeDrift: strokeWidth * sides,
  parallel: strokeWidth * sides + pillPadding / sides,
  chipGap: pillMinHeight - pillPadding * sides,
  clearance: pillPadding,
  centering: pillPadding,
  edge,
  markerCovered: strokeWidth - edge,
  diagonal: edge + halfEdge,
  segmentInset: halfEdge,
  padMin: pillPadding - halfEdge,
  overlap: strokeWidth - edge,
  flat: pillPadding - pillPadding,
  pillMinWidth,
  pillMinHeight,
  typeFloor,
  typeCap,
  typeCapSlack: typeCap + halfEdge,
  timerFloor,
  tokenReach: typeFloor,
} as const;
