import type { Beat } from "./storyboard";

export interface SceneOpts {
  layout: "wide" | "tall";
  reduced: boolean;
}

export type SceneUpdater = (root: HTMLElement, t: number, opts: SceneOpts) => void;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function easeOutCubic(value: number): number {
  const t = clamp01(value);
  return 1 - (1 - t) ** 3;
}

function q(root: HTMLElement, name: string): HTMLElement | null {
  const node = root.querySelector(`[data-el="${name}"]`);
  return node instanceof HTMLElement ? node : null;
}

function svg(root: HTMLElement, name: string): SVGElement | null {
  const node = root.querySelector(`[data-el="${name}"]`);
  return node instanceof SVGElement ? node : null;
}

function pathOf(root: HTMLElement, id: string): SVGPathElement | null {
  const node = root.querySelector(`#${id}`);
  return node instanceof SVGPathElement ? node : null;
}

function setText(root: HTMLElement, name: string, text: string): void {
  const node = q(root, name);
  if (node) node.textContent = text;
}

function setHidden(node: Element | null, hidden: boolean): void {
  if (node) node.toggleAttribute("hidden", hidden);
}

function placeOnPath(path: SVGPathElement, dot: SVGElement, progress: number): void {
  const length = path.getTotalLength();
  const point = path.getPointAtLength(length * clamp01(progress));
  dot.setAttribute("cx", point.x.toFixed(2));
  dot.setAttribute("cy", point.y.toFixed(2));
}

function mmss(totalSeconds: number): string {
  const seconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder < 10 ? "0" : ""}${remainder}`;
}

function paintToaster(root: HTMLElement, t: number, opts: SceneOpts): void {
  const shown = opts.reduced ? 1 : clamp01(t);
  const left = Math.ceil(120 * (1 - shown));
  setText(root, "timer", mmss(left));
  setText(root, "input", "INPUT: FROZEN BREAD");
  const fill = q(root, "meter-fill");
  if (fill) fill.style.width = `${shown * 100}%`;
  const zone = shown < 0.45 ? "teal" : shown < 0.7 ? "orange" : "red";
  const meter = q(root, "meter");
  if (meter) meter.dataset.zone = zone;
  const label =
    shown < 0.45 ? "TOASTING" : shown < 0.7 ? "DONE" : shown < 0.85 ? "CHAR" : "ON FIRE";
  setText(root, "meter-label", label);
  const labelNode = q(root, "meter-label");
  if (labelNode) labelNode.dataset.zone = zone;
  const smokeOpacity = clamp01((shown - 0.7) / 0.15);
  const smoke = q(root, "smoke");
  if (smoke) {
    smoke.style.opacity = String(smokeOpacity);
    setHidden(smoke, smokeOpacity <= 0);
    const rise = opts.layout === "tall" || smokeOpacity <= 0 ? 0 : -(shown - 0.7) * 120;
    const puffs = smoke.querySelectorAll<HTMLElement>("[data-puff]");
    puffs.forEach((puff) => {
      puff.style.transform = `translateY(${rise}px)`;
    });
  }
  const flame = q(root, "flame");
  if (flame) {
    const on = shown >= 0.85;
    setHidden(flame, !on);
    const scale = opts.layout === "tall" || !on ? 1 : 1 + (shown - 0.85) * 1.5;
    flame.style.transform = `scale(${scale})`;
  }
  const heat = q(root, "heat");
  if (heat) heat.style.setProperty("--heat", String(clamp01((shown - 0.45) / 0.55)));
}

function paintThermo(root: HTMLElement, t: number, opts: SceneOpts): void {
  const shown = opts.reduced ? 1 : clamp01(t);
  const s = Math.min(shown / 0.75, 1);
  const ambient = 18.5 + 2.5 * easeOutCubic(s);
  const error = 21 - ambient;
  const heaterOn = ambient < 21 - 0.3;
  const needleDeg = -120 + ((ambient - 16) / 10) * 240;
  const step =
    shown < 0.25 ? "MEASURE" : shown < 0.5 ? "COMPARE" : shown < 0.75 ? "ADJUST" : "HOLD";
  setText(root, "ambient", `${ambient.toFixed(1)}°`);
  setText(root, "target", "TARGET 21.0°");
  setText(root, "error", `ERROR ${error.toFixed(1)}°`);
  const needle = svg(root, "needle");
  if (needle) needle.setAttribute("transform", `rotate(${needleDeg.toFixed(2)} 60 60)`);
  const ghost = svg(root, "ghost-needle");
  if (ghost) ghost.setAttribute("transform", "rotate(-60 60 60)");
  const heater = q(root, "heater");
  if (heater) {
    heater.textContent = heaterOn ? "HEATER ON" : "HEATER OFF";
    heater.dataset.state = heaterOn ? "on" : "off";
  }
  for (const name of ["MEASURE", "COMPARE", "ADJUST"]) {
    const chip = q(root, `step-${name.toLowerCase()}`);
    if (!chip) continue;
    if (step === "HOLD") {
      chip.dataset.done = "true";
      delete chip.dataset.active;
    } else {
      delete chip.dataset.done;
      if (step === name) chip.dataset.active = "true";
      else delete chip.dataset.active;
    }
  }
  const holding = q(root, "holding");
  setHidden(holding, step !== "HOLD");
  const readout = q(root, "step-readout");
  if (readout) readout.textContent = step;
  const wire = pathOf(root, "p-wire");
  const dot = svg(root, "wire-dot");
  if (wire && dot) {
    const progress = shown < 0.75 ? (shown * 3) % 1 : 1;
    placeOnPath(wire, dot, progress);
  }
}

function dim(root: HTMLElement, name: string, on: boolean): void {
  const node = q(root, name);
  if (node) node.classList.toggle("is-dim", on);
}

const updateIntro: SceneUpdater = (root, t, opts) => {
  dim(root, "toaster-card", false);
  dim(root, "thermo-card", false);
  paintToaster(root, 0, { ...opts, reduced: false });
  paintThermo(root, 0, { ...opts, reduced: false });
  setHidden(q(root, "emphasis"), true);
  setHidden(q(root, "badge"), true);
  const fade = 0.3 / 5.5;
  const first = opts.reduced ? 1 : 0.35 + 0.65 * clamp01(t / fade);
  const second = opts.reduced ? 1 : 0.35 + 0.65 * clamp01((t - fade) / fade);
  const toaster = q(root, "toaster-card");
  const thermo = q(root, "thermo-card");
  if (toaster) toaster.style.opacity = String(first);
  if (thermo) thermo.style.opacity = String(second);
};

const updateToaster: SceneUpdater = (root, t, opts) => {
  dim(root, "toaster-card", false);
  dim(root, "thermo-card", true);
  const toaster = q(root, "toaster-card");
  const thermo = q(root, "thermo-card");
  if (toaster) toaster.style.opacity = "1";
  if (thermo) thermo.style.opacity = "0.8";
  paintToaster(root, t, opts);
  paintThermo(root, 0, { ...opts, reduced: false });
  setHidden(q(root, "emphasis"), true);
  const badge = q(root, "badge");
  setHidden(badge, false);
  if (badge) {
    badge.textContent = "OPEN LOOP: NO SENSOR";
    badge.dataset.tone = "orange";
  }
  setText(root, "loop-toaster", "");
  setText(root, "loop-thermo", "");
};

const updateThermo: SceneUpdater = (root, t, opts) => {
  dim(root, "toaster-card", true);
  dim(root, "thermo-card", false);
  const toaster = q(root, "toaster-card");
  const thermo = q(root, "thermo-card");
  if (toaster) toaster.style.opacity = "0.8";
  if (thermo) thermo.style.opacity = "1";
  paintToaster(root, 1, { ...opts, reduced: true });
  paintThermo(root, t, opts);
  setHidden(q(root, "emphasis"), true);
  setHidden(q(root, "badge"), true);
};

const updateStill: SceneUpdater = (root, _t, opts) => {
  dim(root, "toaster-card", false);
  dim(root, "thermo-card", true);
  const toaster = q(root, "toaster-card");
  const thermo = q(root, "thermo-card");
  if (toaster) toaster.style.opacity = "1";
  if (thermo) thermo.style.opacity = "0.8";
  paintToaster(root, 1, { ...opts, reduced: true });
  paintThermo(root, 1, { ...opts, reduced: true });
  setHidden(q(root, "emphasis"), false);
  const emphasis = q(root, "emphasis");
  if (emphasis) emphasis.classList.toggle("is-static", opts.reduced);
  setHidden(q(root, "badge"), true);
  setText(root, "loop-toaster", "OPEN LOOP");
  setText(root, "loop-thermo", "CLOSED LOOP");
};

function setRow(root: HTMLElement, name: string, opacity: number, shift: number): void {
  const row = q(root, name);
  if (!row) return;
  row.style.opacity = String(opacity);
  row.style.transform = `translateY(${shift}px)`;
}

const updateMiss: SceneUpdater = (root, t, opts) => {
  const shown = opts.reduced ? 1 : t;
  setRow(root, "row-headline", 1, 0);
  const row1 = shown >= 0.35 ? 1 : 0;
  setRow(root, "row-1", row1, row1 ? 0 : 8);
  setRow(root, "row-2", 0, 8);
  setHidden(q(root, "row-2"), true);
};

const updateImpl: SceneUpdater = (root, t, opts) => {
  const shown = opts.reduced ? 1 : t;
  setRow(root, "row-headline", 1, 0);
  setHidden(q(root, "row-2"), false);
  const row2 = shown >= 0.15 ? 1 : 0;
  setRow(root, "row-1", row2 ? 0.45 : 1, 0);
  setRow(root, "row-2", row2, row2 ? 0 : 8);
};

const updateRemove: SceneUpdater = (root, t) => {
  const pillar = q(root, "pillar-verify");
  if (pillar) pillar.dataset.out = t >= 0.4 ? "true" : "false";
  setHidden(q(root, "stamp"), t < 0.6);
};

const updateShips: SceneUpdater = (root, t, opts) => {
  const shown = opts.reduced ? 1 : clamp01(t);
  const token = q(root, "token");
  if (token) token.style.left = `${shown * 100}%`;
  const stops = ["WRITE", "TEST", "PUSH", "PRODUCTION"];
  const index = Math.min(stops.length - 1, Math.floor(shown * stops.length));
  stops.forEach((name, i) => {
    const node = q(root, `stop-${name.toLowerCase()}`);
    if (node) node.dataset.on = i <= index ? "true" : "false";
  });
  setHidden(q(root, "fail-badge"), true);
  setHidden(q(root, "patch"), true);
  for (const name of ["err-0", "err-1", "err-2", "err-3"]) setHidden(q(root, name), true);
};

const updateBreaks: SceneUpdater = (root, t, opts) => {
  const shown = opts.reduced ? 1 : clamp01(t);
  const token = q(root, "token");
  if (token) token.style.left = "100%";
  const prod = q(root, "stop-production");
  if (prod) {
    prod.dataset.on = "true";
    prod.dataset.fail = shown >= 0.15 ? "true" : "false";
    prod.textContent = shown >= 0.15 ? "FAILURE" : "PRODUCTION";
  }
  const cues = [0.15, 0.25, 0.35, 0.45];
  cues.forEach((cue, index) => {
    setHidden(q(root, `err-${index}`), shown < cue);
  });
  setHidden(q(root, "scramble"), shown < 0.15);
  setHidden(q(root, "patch"), shown < 0.5);
};

function setArcStroke(root: HTMLElement, color: string): void {
  for (const id of ["p-forward-a", "p-forward-b", "p-return-a", "p-return-b", "p-return-c"]) {
    const path = pathOf(root, id);
    if (path) path.setAttribute("stroke", color);
  }
}

function routeEnd(route: string): { x: number; y: number } | null {
  const tokens = route.match(/[MHV]|[-+]?\d*\.?\d+/g);
  if (!tokens) return null;
  let x = 0;
  let y = 0;
  let seen = false;
  let index = 0;
  while (index < tokens.length) {
    const cmd = tokens[index];
    index += 1;
    if (cmd === "M") {
      x = Number(tokens[index]);
      y = Number(tokens[index + 1]);
      index += 2;
      seen = true;
    } else if (cmd === "H") {
      x = Number(tokens[index]);
      index += 1;
      seen = true;
    } else if (cmd === "V") {
      y = Number(tokens[index]);
      index += 1;
      seen = true;
    }
  }
  return seen ? { x, y } : null;
}

function snapArrow(root: HTMLElement, path: SVGPathElement): void {
  const route = path.getAttribute("data-route");
  const targetId = path.getAttribute("data-target");
  const edge = path.getAttribute("data-edge");
  const target = targetId ? q(root, targetId) : null;
  const end = route ? routeEnd(route) : null;
  const ctm = path.getScreenCTM();
  if (!route || !edge || !target || !end || !ctm) return;
  const box = target.getBoundingClientRect();
  const screen = new DOMPoint(end.x, end.y).matrixTransform(ctm);
  const horizontal = edge === "left" || edge === "right";
  const sx = edge === "left" ? box.left : edge === "right" ? box.right : screen.x;
  const sy = edge === "top" ? box.top : edge === "bottom" ? box.bottom : screen.y;
  const user = new DOMPoint(sx, sy).matrixTransform(ctm.inverse());
  const next = horizontal ? `${route} H ${user.x.toFixed(2)}` : `${route} V ${user.y.toFixed(2)}`;
  if (path.getAttribute("d") !== next) path.setAttribute("d", next);
}

function snapLoop(root: HTMLElement): void {
  for (const node of root.querySelectorAll("path[data-route]")) {
    if (node instanceof SVGPathElement) snapArrow(root, node);
  }
}

function placeForward(root: HTMLElement, dot: SVGElement, progress: number): void {
  const first = pathOf(root, "p-forward-a");
  const second = pathOf(root, "p-forward-b");
  if (!first || !second) return;
  const lenA = first.getTotalLength();
  const lenB = second.getTotalLength();
  const dist = clamp01(progress) * (lenA + lenB);
  if (dist <= lenA) placeOnPath(first, dot, lenA ? dist / lenA : 0);
  else placeOnPath(second, dot, lenB ? (dist - lenA) / lenB : 0);
}

function mixHex(from: string, to: string, amount: number): string {
  const parse = (hex: string): [number, number, number] => {
    const value = hex.replace("#", "");
    return [
      Number.parseInt(value.slice(0, 2), 16),
      Number.parseInt(value.slice(2, 4), 16),
      Number.parseInt(value.slice(4, 6), 16),
    ];
  };
  const a = parse(from);
  const b = parse(to);
  const u = clamp01(amount);
  const channel = (index: number): string =>
    Math.round(a[index] + (b[index] - a[index]) * u)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

function loopClearance(root: HTMLElement): number {
  const pill = q(root, "node-pipe");
  if (!pill) return 0;
  const pad = Number.parseFloat(getComputedStyle(pill).paddingTop);
  return Number.isFinite(pad) ? pad : 0;
}

function gapToRect(cx: number, cy: number, radius: number, rect: DOMRect): number {
  const dx = cx < rect.left ? rect.left - cx : cx > rect.right ? cx - rect.right : 0;
  const dy = cy < rect.top ? rect.top - cy : cy > rect.bottom ? cy - rect.bottom : 0;
  if (dx === 0 && dy === 0) {
    const inset = Math.min(cx - rect.left, rect.right - cx, cy - rect.top, rect.bottom - cy);
    return -(inset + radius);
  }
  return Math.hypot(dx, dy) - radius;
}

function circleBox(dot: SVGElement): { cx: number; cy: number; radius: number } | null {
  if (!(dot instanceof SVGGraphicsElement)) return null;
  const ctm = dot.getScreenCTM();
  const radiusUser = Number(dot.getAttribute("r"));
  const cx = Number(dot.getAttribute("cx"));
  const cy = Number(dot.getAttribute("cy"));
  if (!ctm || !Number.isFinite(radiusUser) || !Number.isFinite(cx) || !Number.isFinite(cy)) return null;
  const center = new DOMPoint(cx, cy).matrixTransform(ctm);
  const scale = Math.hypot(ctm.a, ctm.b) || 1;
  return { cx: center.x, cy: center.y, radius: radiusUser * scale };
}

function arrowheadRect(path: SVGPathElement): DOMRect | null {
  const length = path.getTotalLength();
  const ctm = path.getScreenCTM();
  const marker = path.ownerSVGElement?.querySelector("marker");
  if (!ctm || !marker || length < 1) return null;
  const markerWidth = Number(marker.getAttribute("markerWidth"));
  const markerHeight = Number(marker.getAttribute("markerHeight"));
  const end = path.getPointAtLength(length);
  const before = path.getPointAtLength(Math.max(0, length - 1));
  const span = Math.hypot(end.x - before.x, end.y - before.y) || 1;
  const unitX = (end.x - before.x) / span;
  const unitY = (end.y - before.y) / span;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [along, across] of [
    [0, 0],
    [-markerWidth, markerHeight / 2],
    [-markerWidth, -markerHeight / 2],
  ]) {
    const point = new DOMPoint(end.x + unitX * along - unitY * across, end.y + unitY * along + unitX * across).matrixTransform(ctm);
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  return new DOMRect(minX, minY, maxX - minX, maxY - minY);
}

function pulseClears(root: HTMLElement, dot: SVGElement, clearance: number): boolean {
  const circle = circleBox(dot);
  if (!circle) return false;
  for (const pill of root.querySelectorAll(".html-node, .float-chip")) {
    if (!(pill instanceof HTMLElement) || pill.hidden) continue;
    const rect = pill.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    if (gapToRect(circle.cx, circle.cy, circle.radius, rect) < clearance) return false;
  }
  const svgRoot = dot.ownerSVGElement;
  if (!svgRoot) return false;
  for (const path of svgRoot.querySelectorAll("path[data-route]")) {
    if (!(path instanceof SVGPathElement)) continue;
    const head = arrowheadRect(path);
    if (!head || gapToRect(circle.cx, circle.cy, circle.radius, head) < clearance) return false;
  }
  return true;
}

function parkedFraction(root: HTMLElement, path: SVGPathElement, dot: SVGElement, names: string[]): number {
  const extras = names.flatMap((name) => {
    const node = q(root, name);
    return node ? [node] : [];
  });
  const wasHidden = extras.map((node) => node.hidden);
  for (const node of extras) node.hidden = false;
  const restore = () => {
    extras.forEach((node, index) => {
      node.hidden = wasHidden[index];
    });
  };
  const length = path.getTotalLength();
  const ctm = path.getScreenCTM();
  if (length < 1 || !ctm) {
    restore();
    return 0;
  }
  const scale = Math.hypot(ctm.a, ctm.b) || 1;
  const step = Math.max(1, 4 / scale);
  const clearance = loopClearance(root);
  for (let dist = length; dist >= 0; dist -= step) {
    placeOnPath(path, dot, dist / length);
    if (pulseClears(root, dot, clearance)) {
      restore();
      return dist / length;
    }
  }
  placeOnPath(path, dot, 0);
  restore();
  return 0;
}

function firstClearFraction(root: HTMLElement, path: SVGPathElement, dot: SVGElement, names: string[], end: number): number {
  const extras = names.flatMap((name) => {
    const node = q(root, name);
    return node ? [node] : [];
  });
  const wasHidden = extras.map((node) => node.hidden);
  for (const node of extras) node.hidden = false;
  const restore = () => {
    extras.forEach((node, index) => {
      node.hidden = wasHidden[index];
    });
  };
  const length = path.getTotalLength();
  const ctm = path.getScreenCTM();
  if (length < 1 || !ctm) {
    restore();
    return 0;
  }
  const scale = Math.hypot(ctm.a, ctm.b) || 1;
  const step = Math.max(1, 4 / scale);
  const loose = loopClearance(root);
  const strict = loose + Number(dot.getAttribute("r")) * scale;
  let first = -1;
  for (let dist = 0; dist <= end * length; dist += step) {
    placeOnPath(path, dot, dist / length);
    if (first < 0 && pulseClears(root, dot, loose)) first = dist;
    if (pulseClears(root, dot, strict)) {
      restore();
      return dist / length;
    }
  }
  restore();
  return first < 0 ? end : first / length;
}

function samplePath(path: SVGPathElement, from: number, to: number): DOMPoint[] {
  const length = path.getTotalLength();
  const points: DOMPoint[] = [];
  const steps = Math.max(1, Math.ceil(Math.abs(to - from) * length / 2));
  for (let step = 0; step <= steps; step += 1) {
    points.push(path.getPointAtLength(length * (from + (to - from) * (step / steps))));
  }
  return points;
}

function placeAlong(dot: SVGElement, points: DOMPoint[], progress: number): void {
  if (points.length === 0) return;
  const spans: number[] = [];
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const span = Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y);
    spans.push(span);
    total += span;
  }
  let remain = clamp01(progress) * total;
  for (let index = 0; index < spans.length; index += 1) {
    if (remain <= spans[index] || index === spans.length - 1) {
      const blend = spans[index] === 0 ? 0 : Math.min(1, remain / spans[index]);
      const from = points[index];
      const to = points[index + 1];
      dot.setAttribute("cx", (from.x + (to.x - from.x) * blend).toFixed(2));
      dot.setAttribute("cy", (from.y + (to.y - from.y) * blend).toFixed(2));
      return;
    }
    remain -= spans[index];
  }
}

function liftClear(root: HTMLElement, dot: SVGElement, points: DOMPoint[], clearance: number): DOMPoint[] {
  const guide = root.querySelector("path[data-route]");
  const ctm = guide instanceof SVGGraphicsElement ? guide.getScreenCTM() : null;
  const scale = ctm ? Math.hypot(ctm.a, ctm.b) || 1 : 1;
  const radius = Number(dot.getAttribute("r")) * scale;
  return points.map((point) => {
    let x = point.x;
    let y = point.y;
    for (let pass = 0; pass < 4; pass += 1) {
      if (!ctm) break;
      const center = new DOMPoint(x, y).matrixTransform(ctm);
      const circle = { cx: center.x, cy: center.y, radius };
      let worst = clearance;
      let rect: DOMRect | null = null;
      const consider = (box: DOMRect) => {
        const gap = gapToRect(circle.cx, circle.cy, circle.radius, box);
        if (gap < worst) {
          worst = gap;
          rect = box;
        }
      };
      for (const pill of root.querySelectorAll(".html-node, .float-chip")) {
        if (!(pill instanceof HTMLElement) || pill.hidden) continue;
        const box = pill.getBoundingClientRect();
        if (box.width < 1 || box.height < 1) continue;
        consider(box);
      }
      const svgRoot = dot.ownerSVGElement;
      if (svgRoot) {
        for (const path of svgRoot.querySelectorAll("path[data-route]")) {
          if (!(path instanceof SVGPathElement)) continue;
          const head = arrowheadRect(path);
          if (head) consider(head);
        }
      }
      if (!rect || worst >= clearance) break;
      const box = rect as DOMRect;
      let dx = circle.cx - Math.min(Math.max(circle.cx, box.left), box.right);
      let dy = circle.cy - Math.min(Math.max(circle.cy, box.top), box.bottom);
      if (dx === 0 && dy === 0) {
        const left = circle.cx - box.left;
        const right = box.right - circle.cx;
        const top = circle.cy - box.top;
        const bottom = box.bottom - circle.cy;
        const min = Math.min(left, right, top, bottom);
        if (min === left) dx = -1;
        else if (min === right) dx = 1;
        else if (min === top) dy = -1;
        else dy = 1;
      }
      const dist = Math.hypot(dx, dy) || 1;
      const push = (clearance - worst) / scale;
      x += (dx / dist) * push;
      y += (dy / dist) * push;
    }
    return new DOMPoint(x, y);
  });
}

function projectBox(left: number, top: number, right: number, bottom: number, point: DOMPoint): DOMPoint {
  const x = Math.min(Math.max(point.x, left), right);
  const y = Math.min(Math.max(point.y, top), bottom);
  const outside = point.x <= left || point.x >= right || point.y <= top || point.y >= bottom;
  if (outside) return new DOMPoint(x, y);
  const edges = [new DOMPoint(x, top), new DOMPoint(x, bottom), new DOMPoint(left, y), new DOMPoint(right, y)];
  let best = edges[0];
  let bestDist = Infinity;
  for (const edge of edges) {
    const dist = Math.hypot(edge.x - point.x, edge.y - point.y);
    if (dist < bestDist) {
      best = edge;
      bestDist = dist;
    }
  }
  return best;
}

function loopAt(left: number, top: number, width: number, height: number, distance: number): DOMPoint {
  const span = width + height;
  const loop = span * 2;
  const along = ((distance % loop) + loop) % loop;
  if (along <= width) return new DOMPoint(left + along, top);
  if (along <= span) return new DOMPoint(left + width, top + (along - width));
  if (along <= span + width) return new DOMPoint(left + width - (along - span), top + height);
  return new DOMPoint(left, top + height - (along - span - width));
}

function loopOf(left: number, top: number, width: number, height: number, point: DOMPoint): number {
  if (point.y <= top) return point.x - left;
  if (point.x >= left + width) return width + (point.y - top);
  if (point.y >= top + height) return width + height + (left + width - point.x);
  return width + height + width + (top + height - point.y);
}

function skirt(
  root: HTMLElement,
  fromPath: SVGPathElement,
  from: number,
  toPath: SVGPathElement,
  to: number,
  dot: SVGElement,
): DOMPoint[] {
  const pill = q(root, "node-ver");
  const fromCtm = fromPath.getScreenCTM();
  const toCtm = toPath.getScreenCTM();
  if (!pill || !fromCtm || !toCtm) return [];
  const fromLength = fromPath.getTotalLength();
  const toLength = toPath.getTotalLength();
  const fromUser = fromPath.getPointAtLength(fromLength * clamp01(from));
  const toUser = toPath.getPointAtLength(toLength * clamp01(to));
  const fromScreen = new DOMPoint(fromUser.x, fromUser.y).matrixTransform(fromCtm);
  const toScreen = new DOMPoint(toUser.x, toUser.y).matrixTransform(toCtm);
  const rect = pill.getBoundingClientRect();
  const scale = Math.hypot(fromCtm.a, fromCtm.b) || 1;
  const radius = Number(dot.getAttribute("r")) * scale;
  const reach = radius + loopClearance(root);
  let leftEdge = rect.left;
  let topEdge = rect.top;
  let rightEdge = rect.right;
  let bottomEdge = rect.bottom;
  const svgRoot = dot.ownerSVGElement;
  if (svgRoot) {
    for (const path of svgRoot.querySelectorAll("path[data-route]")) {
      if (!(path instanceof SVGPathElement)) continue;
      const head = arrowheadRect(path);
      if (!head) continue;
      const gapX = Math.max(head.left - rect.right, rect.left - head.right, 0);
      const gapY = Math.max(head.top - rect.bottom, rect.top - head.bottom, 0);
      if (Math.hypot(gapX, gapY) > reach) continue;
      leftEdge = Math.min(leftEdge, head.left);
      topEdge = Math.min(topEdge, head.top);
      rightEdge = Math.max(rightEdge, head.right);
      bottomEdge = Math.max(bottomEdge, head.bottom);
    }
  }
  const pad = reach + scale * 2;
  const left = leftEdge - pad;
  const top = topEdge - pad;
  const width = rightEdge - leftEdge + pad * 2;
  const height = bottomEdge - topEdge + pad * 2;
  const loop = (width + height) * 2;
  const fromHit = projectBox(left, top, left + width, top + height, fromScreen);
  const toHit = projectBox(left, top, left + width, top + height, toScreen);
  const fromAt = loopOf(left, top, width, height, fromHit);
  const toAt = loopOf(left, top, width, height, toHit);
  const forward = (toAt - fromAt + loop) % loop;
  const back = (fromAt - toAt + loop) % loop;
  const clockwise = forward <= back;
  const travel = clockwise ? forward : back;
  const inverse = fromCtm.inverse();
  const points: DOMPoint[] = [];
  const count = Math.max(1, Math.ceil(travel / Math.max(scale, 1)));
  for (let index = 0; index <= count; index += 1) {
    const along = clockwise ? fromAt + (travel * index) / count : fromAt - (travel * index) / count;
    const screen = loopAt(left, top, width, height, along);
    const user = new DOMPoint(screen.x, screen.y).matrixTransform(inverse);
    points.push(new DOMPoint(user.x, user.y));
  }
  return points;
}

function ring(root: HTMLElement, name: string, color: string | null): void {
  const node = q(root, name);
  if (!node) return;
  if (color === null) node.style.boxShadow = "none";
  else node.style.boxShadow = `0 0 0 3px ${color}`;
}

const updateRegulates: SceneUpdater = (root, t, opts) => {
  snapLoop(root);
  const shown = opts.reduced ? 1 : clamp01(t);
  const token = svg(root, "token");
  const pulse = svg(root, "pulse");
  const pulseC = svg(root, "pulse-c");
  const returnA = pathOf(root, "p-return-a");
  const returnB = pathOf(root, "p-return-b");
  const returnC = pathOf(root, "p-return-c");
  const prod = q(root, "prod-label");
  if (shown < 0.85) {
    if (prod) {
      prod.textContent = shown < 0.25 ? "PRODUCTION" : "FAILURE";
      prod.dataset.state = shown < 0.25 ? "idle" : "fail";
    }
  } else if (prod) {
    prod.textContent = "OK";
    prod.dataset.state = "ok";
  }
  const node = q(root, "node-prod");
  if (node) node.dataset.shake = !opts.reduced && shown >= 0.25 && shown < 0.35 ? "true" : "false";
  const tokenHidden = !(shown < 0.25 || shown >= 0.85);
  setHidden(token, tokenHidden);
  if (token && tokenHidden) {
    token.setAttribute("cx", "0");
    token.setAttribute("cy", "0");
  } else if (token) {
    if (shown < 0.25) placeForward(root, token, shown / 0.25);
    else if (shown >= 0.85) placeForward(root, token, (shown - 0.85) / 0.15);
  }
  const traveling = shown >= 0.35 && shown < 0.55;
  setHidden(pulse, !traveling && shown < 0.55);
  setHidden(pulseC, !traveling);
  if (traveling && pulse && pulseC && returnA && returnB && returnC) {
    const names = ["badge-tighten", "badge-harden"];
    const endA = parkedFraction(root, returnA, pulse, names);
    const startA = firstClearFraction(root, returnA, pulse, names, endA);
    const endB = parkedFraction(root, returnB, pulse, names);
    const startB = firstClearFraction(root, returnB, pulse, names, endB);
    const u = (shown - 0.35) / 0.2;
    const points = [
      ...samplePath(returnA, startA, endA),
      ...skirt(root, returnA, endA, returnB, startB, pulse),
      ...samplePath(returnB, startB, endB),
    ];
    placeAlong(pulse, points, u);
    placeOnPath(returnC, pulseC, u);
  } else if (shown >= 0.55 && pulse && returnB) {
    setHidden(pulse, false);
    placeOnPath(returnB, pulse, parkedFraction(root, returnB, pulse, ["badge-tighten", "badge-harden"]));
    setHidden(pulseC, true);
  }
  const ringOn = shown >= 0.55 && shown < 0.85;
  const ringColor = ringOn ? mixHex("#ff8fa0", "#14f1d9", (shown - 0.55) / 0.2) : null;
  ring(root, "node-spec", shown >= 0.85 ? "#14f1d9" : ringColor);
  ring(root, "node-pipe", shown >= 0.85 ? "#14f1d9" : ringColor);
  setHidden(q(root, "badge-tighten"), shown < 0.75);
  setHidden(q(root, "badge-harden"), shown < 0.75);
  setArcStroke(root, shown >= 0.85 ? "#14f1d9" : "#6b7094");
  if (shown >= 0.85) setArcStroke(root, "#14f1d9");
};

const updateEvidence: SceneUpdater = (root, t, opts) => {
  snapLoop(root);
  const shown = opts.reduced ? 1 : clamp01(t);
  const prod = q(root, "prod-label");
  if (prod) {
    prod.textContent = "OK";
    prod.dataset.state = "ok";
  }
  const pulse = svg(root, "pulse");
  const returnC = pathOf(root, "p-return-c");
  if (pulse && returnC) {
    setHidden(pulse, false);
    const names = ["chip-trigger", "chip-tighten", "chip-harden"];
    const end = parkedFraction(root, returnC, pulse, names);
    const start = firstClearFraction(root, returnC, pulse, names, end);
    if (shown >= 0.75) placeOnPath(returnC, pulse, end);
    else {
      const points = liftClear(root, pulse, samplePath(returnC, start, end), loopClearance(root) + 2);
      placeAlong(pulse, points, shown / 0.75);
    }
  }
  setHidden(q(root, "chip-trigger"), shown < 0.3);
  setHidden(q(root, "chip-tighten"), shown < 0.55);
  setHidden(q(root, "chip-harden"), shown < 0.8);
  setHidden(q(root, "badge-tighten"), true);
  setHidden(q(root, "badge-harden"), true);
  setArcStroke(root, shown >= 0.8 ? "#14f1d9" : "#ff8fa0");
  setHidden(svg(root, "token"), true);
  setHidden(svg(root, "pulse-c"), true);
};

const updateHalf: SceneUpdater = (root, t, opts) => {
  const shown = opts.reduced ? 1 : clamp01(t);
  const question = q(root, "question");
  const half = q(root, "half-panel");
  if (opts.reduced) {
    setHidden(question, true);
    setHidden(half, false);
    return;
  }
  setHidden(question, shown >= 0.7);
  setHidden(half, shown < 0.7);
};

const updateTools: SceneUpdater = (root, t, opts) => {
  const shown = opts.reduced ? 1 : clamp01(t);
  const names = ["llm", "compiler", "analyzer", "workflow"];
  const index = Math.min(names.length - 1, Math.floor(shown * names.length));
  names.forEach((name, i) => {
    const node = q(root, `tool-${name}`);
    if (node) node.dataset.on = i === index ? "true" : "false";
  });
};

const updateDetect: SceneUpdater = (root, t, opts) => {
  const shown = opts.reduced ? 1 : clamp01(t);
  const counters = [
    ["count-latency", 80 + Math.round(shown * 740)],
    ["count-errors", Math.round(shown * 1280)],
    ["count-cost", Math.round(shown * 64)],
  ] as const;
  for (const [name, value] of counters) setText(root, name, String(value));
  const breach = q(root, "breach");
  if (breach) breach.dataset.on = shown >= 0.35 ? "true" : "false";
};

const updateChart: SceneUpdater = (root, t, opts) => {
  const shown = opts.reduced ? 1 : clamp01(t);
  const path = pathOf(root, "p-throughput");
  if (!path) return;
  const length = path.getTotalLength();
  path.style.strokeDasharray = `${length}`;
  path.style.strokeDashoffset = `${(1 - shown) * length}`;
};

const updateCards: SceneUpdater = (root, t, opts) => {
  const shown = opts.reduced ? 1 : t;
  const cues: Array<[string, number]> = [
    ["card-humans", 0.3],
    ["card-pipes", 0.55],
    ["card-verify", 0.8],
  ];
  for (const [name, cue] of cues) {
    const card = q(root, name);
    if (!card) continue;
    const on = shown >= cue;
    card.style.opacity = on ? "1" : "0";
    card.style.transform = on ? "translateY(0)" : "translateY(8px)";
  }
};

export const SCENES: Record<string, SceneUpdater | undefined> = {
  "miss-point:miss-point": updateMiss,
  "miss-point:impl-arch": updateImpl,
  "thesis:remove-one": updateRemove,
  "toaster-thermo:toaster-intro": updateIntro,
  "toaster-thermo:toaster": updateToaster,
  "toaster-thermo:thermostat": updateThermo,
  "toaster-thermo:still-a-toaster": updateStill,
  "delivery-breaks:ships-it": updateShips,
  "delivery-breaks:breaks-prod": updateBreaks,
  "feedback-loop:regulates": updateRegulates,
  "feedback-loop:feeds-back": updateEvidence,
  "verify-half:half-the-job": updateHalf,
  "any-tool:any-stage-any-tool": updateTools,
  "detect:detect": updateDetect,
  "scale-chart:throughput": updateChart,
  "factory-cards:closing-definition": updateCards,
};

export function updateScene(root: HTMLElement, beat: Beat, t: number, opts: SceneOpts): void {
  const specific = SCENES[`${beat.scene}:${beat.slug}`];
  const general = SCENES[beat.scene];
  const updater = specific ?? general;
  if (updater) updater(root, clamp01(t), opts);
}

export function reducedFrameT(slug: string): number {
  if (slug === "toaster-intro") return 0;
  return 1;
}
