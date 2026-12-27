/**
 * The table: every photograph is a loose print with a position, an angle and
 * a place in the pile. Prints drag, swing from the corner they are held by,
 * slide when let go, and are pushed along by a hand on the bare table.
 */
import { ignoreClick } from "./windows";

interface Spot {
  x: number;
  y: number;
  angle: number;
  scale: number;
}

interface Print extends Spot {
  link: HTMLAnchorElement;
  /** Width over height of the photograph. */
  ratio: number;
  width: number;
  height: number;
  z: number;
  vx: number;
  vy: number;
  spin: number;
  /** Where it is on its way to, and when it sets off. */
  to: (Spot & { at: number }) | null;
}

export interface Table {
  enter(): void;
  leave(): void;
  toss(): void;
  stack(): void;
  /** Turn the red light on or off, and say which. */
  light(): boolean;
  turn(link: HTMLElement): { angle: number; scale: number };
}

const STORE = "kk-prints";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));
const between = (low: number, high: number) => low + Math.random() * (high - low);
const spotOf = ({ x, y, angle, scale }: Spot): Spot => ({ x, y, angle, scale });

function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function createTable(stage: HTMLElement, links: HTMLAnchorElement[], onPoint: (link: HTMLElement | null) => void): Table {
  const root = stage.parentElement!;
  const prints: Print[] = links.map((link, i) => {
    const img = link.querySelector("img")!;
    const ratio = Number(img.getAttribute("width")) / Number(img.getAttribute("height"));
    return { link, ratio, x: 0, y: 0, angle: 0, scale: 1, width: 1, height: 1, z: i + 1, vx: 0, vy: 0, spin: 0, to: null };
  });
  const byLink = new Map<Element, Print>(prints.map((print) => [print.link, print]));
  const printAt = (target: EventTarget | null) => byLink.get((target as Element).closest?.(".frameLink") as Element);

  let W = 0;
  let H = 0;
  let top = prints.length;
  let laid = false;
  let frame = 0;
  let last = 0;
  let held: Print | null = null;
  let red = false;
  /** Prints the red light moved, and where they were. */
  let moved = new Map<Print, Spot>();

  function draw(p: Print) {
    p.link.style.transform = `translate(${p.x - p.width / 2}px, ${p.y - p.height / 2}px) rotate(${p.angle}deg) scale(${p.scale})`;
    p.link.style.zIndex = String(p.z);
  }

  /** Every print has the same area, so tall and wide ones feel the same size. */
  function size() {
    const area = clamp((W * H * 1.35) / prints.length, 6600, 46000);
    const border = Math.max(4, Math.sqrt(area) * 0.045);
    stage.style.setProperty("--printBorder", border + "px");
    for (const p of prints) {
      const width = Math.sqrt(area * p.ratio);
      p.width = width + border * 2;
      p.height = width / p.ratio + border * 2;
      p.link.style.width = p.width + "px";
      draw(p);
    }
  }

  function measure() {
    const [w, h] = [W, H];
    W = stage.clientWidth;
    H = stage.clientHeight;
    if (!w || (w === W && h === H)) return;
    const spots = prints.flatMap((p) => (p.to ? [p, p.to] : [p]));
    for (const spot of [...spots, ...moved.values()]) {
      spot.x *= W / w;
      spot.y *= H / h;
    }
  }

  function keepOnTable(p: Print) {
    const x = clamp(p.x, 12, W - 12);
    const y = clamp(p.y, 12, H - 12);
    if (x !== p.x) p.vx = 0;
    if (y !== p.y) p.vy = 0;
    p.x = x;
    p.y = y;
  }

  function step(now: number) {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
    last = now;
    let busy = false;
    for (const p of prints) {
      if (p === held) {
        p.angle += p.spin * dt;
        p.spin *= Math.exp(-dt * 9);
      } else if (p.to) {
        if (now >= p.to.at) {
          const { to } = p;
          const k = reducedMotion.matches ? 1 : 1 - Math.exp(-dt / 0.1);
          p.x += (to.x - p.x) * k;
          p.y += (to.y - p.y) * k;
          p.angle += (to.angle - p.angle) * k;
          p.scale += (to.scale - p.scale) * k;
          const left = Math.abs(p.x - to.x) + Math.abs(p.y - to.y) + Math.abs(p.angle - to.angle) + Math.abs(p.scale - to.scale) * 99;
          if (left < 0.3) {
            Object.assign(p, spotOf(to));
            p.to = null;
          }
        }
      } else if (p.vx || p.vy || p.spin) {
        const friction = Math.exp(-dt * 6);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        p.vx *= friction;
        p.vy *= friction;
        p.spin *= friction;
        keepOnTable(p);
        if (Math.hypot(p.vx, p.vy) < 6 && Math.abs(p.spin) < 2) p.vx = p.vy = p.spin = 0;
      } else continue;
      draw(p);
      busy = true;
    }
    frame = busy ? requestAnimationFrame(step) : 0;
    if (!busy) save();
  }
  function wake() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  }

  function raise(p: Print) {
    p.z = ++top;
    p.link.style.zIndex = String(p.z);
  }
  function stop(p: Print) {
    p.to = null;
    p.vx = p.vy = p.spin = 0;
  }
  function send(p: Print, spot: Spot, wait = 0) {
    stop(p);
    p.to = { ...spot, at: performance.now() + (reducedMotion.matches ? 0 : wait) };
  }

  // This visit's arrangement survives a reload; a new visit finds a fresh scatter.
  function save() {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(prints.map((p) => [p.x / W, p.y / H, p.angle, p.scale, p.z])));
    } catch {}
  }
  function restore(): boolean {
    try {
      const saved: number[][] = JSON.parse(sessionStorage.getItem(STORE) ?? "null");
      if (saved?.length !== prints.length || !saved.flat().every(Number.isFinite)) return false;
      prints.forEach((p, i) => {
        const [x, y, angle, scale, z] = saved[i];
        Object.assign(p, { x: x * W, y: y * H, angle, scale, z });
      });
      top = Math.max(...prints.map((p) => p.z));
      return true;
    } catch {
      return false;
    }
  }

  /** A loose scatter: one print near each spot of an uneven grid, so the whole table is covered. */
  function scatter(): [Print, Spot][] {
    const count = prints.length;
    const columns = Math.ceil(Math.sqrt((count * W) / H));
    const rows = Math.ceil(count / columns);
    return shuffled(prints).map((p, i) => {
      const row = Math.floor(i / columns);
      const inRow = row === rows - 1 ? count - columns * (rows - 1) : columns;
      const x = ((i % columns) + 0.5 + between(-0.42, 0.42)) * (W / inRow);
      const y = (row + 0.5 + between(-0.36, 0.36)) * (H / rows);
      return [p, { x: clamp(x, W * 0.05, W * 0.95), y: clamp(y, H * 0.09, H * 0.91), angle: between(-15, 15), scale: 1 }];
    });
  }

  /* Red light: the same table as a darkroom, with a line to hang prints on.
     The line sags as the curve in Gallery.astro does. */
  const lineAt = (x: number) => H * (0.05 + 0.1 * (x / W) * (1 - x / W));
  function hang(p: Print, x: number) {
    raise(p);
    p.link.classList.add("hung");
    send(p, { x, y: lineAt(x) + (p.height * p.scale) / 2 - 5, angle: between(-1.5, 1.5), scale: p.scale });
  }
  function takeDown() {
    for (const p of prints) p.link.classList.remove("hung");
    moved.clear();
  }

  /* Pointer */
  function dragPrint(p: Print, down: PointerEvent) {
    const box = stage.getBoundingClientRect();
    const grip = { x: down.clientX - box.x - p.x, y: down.clientY - box.y - p.y };
    let [x, y, time] = [down.clientX, down.clientY, performance.now()];
    let [vx, vy] = [0, 0];
    raise(p);
    stop(p);
    onPoint(p.link);
    return {
      move(e: PointerEvent) {
        if (held !== p) {
          if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 5) return;
          held = p;
          stage.setPointerCapture(e.pointerId);
          p.link.classList.remove("hung");
          p.link.classList.add("held");
          moved.delete(p);
          wake();
        }
        const now = performance.now();
        const dt = Math.max(0.004, (now - time) / 1000);
        const dx = e.clientX - x;
        const dy = e.clientY - y;
        // Held by a corner, it swings round behind the hand.
        p.spin += clamp((grip.x * dy - grip.y * dx) * 0.012, -60, 60);
        p.x += dx;
        p.y += dy;
        const k = Math.min(1, dt / 0.05);
        vx += (dx / dt - vx) * k;
        vy += (dy / dt - vy) * k;
        [x, y, time] = [e.clientX, e.clientY, now];
      },
      end() {
        p.link.classList.remove("held");
        if (held !== p) return;
        held = null;
        ignoreClick(stage);
        const speed = performance.now() - time > 70 ? 0 : Math.hypot(vx, vy);
        const most = speed ? Math.min(1, 1800 / speed) : 0;
        p.vx = vx * most;
        p.vy = vy * most;
        keepOnTable(p);
        if (red && p.y < H * 0.2 && speed < 500) hang(p, p.x);
        wake();
      },
    };
  }

  /** A flat hand on the bare table carries what it runs into. */
  function sweep(down: PointerEvent) {
    const box = stage.getBoundingClientRect();
    const reach = Math.min(W, H) * 0.06;
    let [x, y] = [down.clientX - box.x, down.clientY - box.y];
    stage.setPointerCapture(down.pointerId);
    return {
      move(e: PointerEvent) {
        const dx = e.clientX - box.x - x;
        const dy = e.clientY - box.y - y;
        x += dx;
        y += dy;
        for (const p of prints) {
          const turn = (-p.angle * Math.PI) / 180;
          const [ux, uy] = [x - p.x, y - p.y];
          const inX = Math.abs(ux * Math.cos(turn) - uy * Math.sin(turn)) < (p.width * p.scale) / 2 + reach;
          const inY = Math.abs(ux * Math.sin(turn) + uy * Math.cos(turn)) < (p.height * p.scale) / 2 + reach;
          if (!inX || !inY) continue;
          stop(p);
          p.angle += clamp((uy * dx - ux * dy) * 0.0016, -3, 3);
          p.x += dx;
          p.y += dy;
          keepOnTable(p);
          draw(p);
        }
      },
      end: save,
    };
  }

  stage.addEventListener("pointerdown", (down) => {
    if (!laid || down.button || !down.isPrimary || down.ctrlKey || down.metaKey || down.shiftKey) return;
    const print = printAt(down.target);
    const { move, end } = print ? dragPrint(print, down) : sweep(down);
    const release = new AbortController();
    const { signal } = release;
    const mine = (then: (e: PointerEvent) => void) => (e: PointerEvent) => {
      if (e.pointerId === down.pointerId) then(e);
    };
    const finish = mine(() => {
      release.abort();
      end();
    });
    addEventListener("pointermove", mine(move), { signal });
    addEventListener("pointerup", finish, { signal });
    addEventListener("pointercancel", finish, { signal });
  });
  stage.addEventListener("pointerover", (e) => {
    if (laid && !held && e.pointerType === "mouse" && !e.buttons) onPoint(printAt(e.target)?.link ?? null);
  });

  /* Keyboard: a print is a link, so Enter opens it; the arrows move it. */
  stage.addEventListener("keydown", (e) => {
    const p = laid ? printAt(e.target) : undefined;
    const by = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] }[e.key];
    if (!p || !by || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const { x, y, angle, scale } = p.to ?? p;
    raise(p);
    p.link.classList.remove("hung");
    moved.delete(p);
    send(p, { x: clamp(x + by[0], 12, W - 12), y: clamp(y + by[1], 12, H - 12), angle, scale });
    wake();
  });
  stage.addEventListener("focusin", (e) => {
    const p = laid ? printAt(e.target) : undefined;
    if (!p?.link.matches(":focus-visible")) return;
    raise(p);
    onPoint(p.link);
  });

  new ResizeObserver(() => {
    if (!laid || !stage.clientWidth || !stage.clientHeight || (stage.clientWidth === W && stage.clientHeight === H)) return;
    measure();
    size();
    wake();
  }).observe(stage);

  return {
    enter() {
      laid = true;
      root.classList.add("laid");
      const first = !W;
      measure();
      if (first && !restore()) for (const [p, spot] of scatter()) Object.assign(p, spot);
      size();
      save();
    },
    leave() {
      if (!laid) return;
      laid = false;
      cancelAnimationFrame(frame);
      frame = 0;
      for (const p of prints) {
        if (p.to) Object.assign(p, spotOf(p.to));
        stop(p);
        p.link.removeAttribute("style");
      }
      save();
      root.classList.remove("laid");
      onPoint(null);
    },
    toss() {
      takeDown();
      scatter().forEach(([p, spot], i) => {
        p.z = ++top;
        send(p, spot, i * 7);
      });
      wake();
    },
    stack() {
      takeDown();
      const widest = Math.max(...prints.map((p) => p.width));
      const tallest = Math.max(...prints.map((p) => p.height));
      const scale = clamp(Math.min((W * 0.7) / widest, (H * 0.7) / tallest), 1, 2.4);
      shuffled(prints).forEach((p, i, { length }) => {
        p.z = ++top;
        send(p, { x: W / 2 + between(-9, 9), y: H / 2 + between(-7, 7), angle: between(-5, 5), scale }, i * 9);
        // The ones on top are seen large; let the browser fetch a sharper copy.
        if (i > length - 8) p.link.querySelector("img")!.sizes = Math.round(p.width * scale) + "px";
      });
      wake();
    },
    light() {
      red = !red;
      root.classList.toggle("darkroom", red);
      if (red) {
        const count = clamp(Math.floor(W / 210), 3, 6);
        const upper = [...prints].sort((a, b) => b.z - a.z).slice(0, 24);
        const chosen = shuffled(upper).slice(0, count);
        chosen.forEach((p, i) => {
          moved.set(p, spotOf(p.to ?? p));
          p.scale = Math.min(p.scale, 1);
          hang(p, (W * (i + 0.5)) / count);
        });
        // Clear the space under the line, so the hung prints can be seen.
        const line = H * 0.05 + Math.max(...prints.map((p) => p.height));
        for (const p of prints) {
          const at = p.to ?? p;
          if (moved.has(p) || at.y - p.height * p.scale * 0.4 > line) continue;
          moved.set(p, spotOf(at));
          send(p, { ...spotOf(at), y: line + between(0.35, 1) * p.height * p.scale });
        }
      } else {
        for (const [p, spot] of moved) send(p, spot);
        takeDown();
      }
      wake();
      return red;
    },
    turn: (link) => byLink.get(link)!,
  };
}
