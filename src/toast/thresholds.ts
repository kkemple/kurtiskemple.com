import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));

export type Threshold = {
  readonly px: number;
  readonly derivation: string;
  readonly token: string;
  readonly file: string;
  readonly line: number;
};

function fail(message: string): never {
  throw new Error(message);
}

function ruleBlock(file: string, heading: string, property: string): { value: number; line: number } {
  const lines = readFileSync(path.join(root, file), "utf8").split("\n");
  const start = lines.findIndex((line) => line.includes(heading));
  if (start < 0) fail(`missing ${heading} in ${file}`);
  for (let index = start; index < lines.length; index += 1) {
    const line = lines[index];
    if (index > start && line.includes("}")) break;
    const matched = line.match(new RegExp(`${property}:\\s*([\\d.]+)px`));
    if (matched) return { value: Number(matched[1]), line: index + 1 };
  }
  fail(`missing ${property} in ${file} ${heading}`);
}

function attrToken(file: string, needle: string, name: string): { value: number; line: number } {
  const lines = readFileSync(path.join(root, file), "utf8").split("\n");
  const pattern = new RegExp(`${name}="([\\d.]+)"`);
  for (let index = 0; index < lines.length; index += 1) {
    if (!lines[index].includes(needle)) continue;
    const matched = lines[index].match(pattern);
    if (matched) return { value: Number(matched[1]), line: index + 1 };
  }
  fail(`missing ${name} in ${file}`);
}

const cssFile = "src/styles/toast.css";
const renderFile = "src/toast/render.ts";
const pillRule = ".scene[data-scene='feedback-loop'] .html-node";
const spacing = ruleBlock(cssFile, pillRule, "padding");
const pillMin = ruleBlock(cssFile, pillRule, "min-height");
const stroke = attrToken(renderFile, "marker-end=\"url(#mk)\"", "stroke-width");
const sides = 2;

export const toasterThresholds = {
  nodeDrift: {
    px: stroke.value * sides,
    derivation: "strokeWidth * 2",
    token: "stroke-width",
    file: renderFile,
    line: stroke.line,
  },
  parallel: {
    px: stroke.value * sides + spacing.value / sides,
    derivation: "strokeWidth * 2 + pillPadding / 2",
    token: "stroke-width",
    file: renderFile,
    line: stroke.line,
  },
  chipGap: {
    px: pillMin.value - spacing.value * sides,
    derivation: "pillMinHeight - pillPadding * 2",
    token: "min-height",
    file: cssFile,
    line: pillMin.line,
  },
  clearance: {
    px: spacing.value,
    derivation: "pillPadding",
    token: "padding",
    file: cssFile,
    line: spacing.line,
  },
  centering: {
    px: spacing.value,
    derivation: "pillPadding",
    token: "padding",
    file: cssFile,
    line: spacing.line,
  },
} as const satisfies Record<string, Threshold>;
