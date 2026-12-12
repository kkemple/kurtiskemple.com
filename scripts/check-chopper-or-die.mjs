import fs from "node:fs";
import { register } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const chopperResolveLoader = `
export async function resolve(specifier, context, nextResolve) {
  if (
    (specifier.startsWith(".") || specifier.startsWith("/")) &&
    !/\\.[cm]?[jt]sx?$/.test(specifier)
  ) {
    try {
      return await nextResolve(specifier + ".ts", context);
    } catch {
      return nextResolve(specifier, context);
    }
  }
  return nextResolve(specifier, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(chopperResolveLoader)}`);

const root = fileURLToPath(new URL("..", import.meta.url));

function fail(message) {
  console.error(message);
  process.exit(1);
}

function read(rel) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) fail(`Missing ${rel}`);
  return fs.readFileSync(full, "utf8");
}

function numberConst(source, name) {
  const seen = new Set();
  let current = name;
  while (!seen.has(current)) {
    seen.add(current);
    const literal = source.match(
      new RegExp(`export const ${current} = (\\d+(?:\\.\\d+)?);`),
    );
    if (literal != null) {
      const value = Number(literal[1]);
      if (!Number.isFinite(value)) fail(`${current} is not a finite number`);
      return value;
    }
    const alias = source.match(new RegExp(`export const ${current} = ([A-Z0-9_]+);`));
    if (alias == null) {
      fail(`Could not read ${name} from src/chopper-or-die/constants.ts`);
    }
    current = alias[1];
  }
  fail(`Cycle while reading ${name} from src/chopper-or-die/constants.ts`);
}

function expectResult(label, fn, expected) {
  let actual;
  try {
    actual = fn();
  } catch (error) {
    const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    fail(`${label} threw ${detail}`);
  }
  if (actual !== expected) {
    fail(`${label} returned ${String(actual)}, expected ${String(expected)}`);
  }
}

function approxEqual(actual, expected, eps, label) {
  if (!(Math.abs(actual - expected) <= eps)) {
    fail(`${label}: got ${actual}, expected ${expected} ± ${eps}`);
  }
}

const storageUrl = new URL("../src/chopper-or-die/storage.ts", import.meta.url);
const constantsUrl = new URL("../src/chopper-or-die/constants.ts", import.meta.url);
let readHiScore;
let saveHiScore;
let hiScoreKey;
try {
  ({ readHiScore, saveHiScore } = await import(storageUrl));
  ({ HI_SCORE_KEY: hiScoreKey } = await import(constantsUrl));
} catch (error) {
  const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  fail(`Could not load high score storage: ${detail}`);
}

function memoryStorage(initial = null) {
  const saved = new Map();
  if (initial != null) saved.set(hiScoreKey, initial);
  return {
    saved,
    getItem(key) {
      return saved.has(key) ? saved.get(key) : null;
    },
    setItem(key, value) {
      saved.set(key, String(value));
    },
  };
}

expectResult("read SecurityError from getItem", () => {
  return readHiScore({
    getItem() {
      throw new DOMException("blocked", "SecurityError");
    },
    setItem() {
      throw new DOMException("blocked", "SecurityError");
    },
  });
}, 0);

const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  get() {
    throw new DOMException("blocked", "SecurityError");
  },
});
let getterResult;
let getterError;
try {
  getterResult = readHiScore();
} catch (error) {
  getterError = error;
} finally {
  if (previousStorage) {
    Object.defineProperty(globalThis, "localStorage", previousStorage);
  } else {
    delete globalThis.localStorage;
  }
}
if (getterError) {
  const detail =
    getterError instanceof Error
      ? `${getterError.name}: ${getterError.message}`
      : String(getterError);
  fail(`read when localStorage access throws SecurityError threw ${detail}`);
}
if (getterResult !== 0) {
  fail(
    `read when localStorage access throws SecurityError returned ${String(getterResult)}, expected 0`,
  );
}

for (const raw of ["abc", "", "-5", "12.5"]) {
  expectResult(`read malformed ${JSON.stringify(raw)}`, () => {
    return readHiScore(memoryStorage(raw));
  }, 0);
}

expectResult("read stored 420", () => readHiScore(memoryStorage("420")), 420);

for (const name of ["SecurityError", "QuotaExceededError"]) {
  expectResult(`save ${name}`, () => {
    return saveHiScore(420, {
      getItem() {
        return null;
      },
      setItem() {
        throw new DOMException("blocked", name);
      },
    });
  }, false);
}

const working = memoryStorage();
expectResult("save 420", () => saveHiScore(420, working), true);
if (working.saved.get(hiScoreKey) !== "420") {
  fail(`save 420 stored ${String(working.saved.get(hiScoreKey))} under ${hiScoreKey}`);
}

const constants = read("src/chopper-or-die/constants.ts");
const page = read("src/pages/chopper-or-die.astro");
const startSource = read("src/chopper-or-die/start.ts");
const gameSource = read("src/chopper-or-die/game.ts");
const fuelSource = read("src/chopper-or-die/fuel.ts");

if (page.includes("global.css")) {
  fail("src/pages/chopper-or-die.astro must not import global.css");
}
if (!page.includes("preloadSiteFonts={false}")) {
  fail("src/pages/chopper-or-die.astro must set preloadSiteFonts={false}");
}
if (!page.includes("width={VIEW_W}") || !page.includes("height={VIEW_H}")) {
  fail("The canvas size must come from VIEW_W and VIEW_H");
}
if (constants.includes("ZONES") || gameSource.includes("nextZone") || gameSource.includes("ZONES")) {
  fail("ZONES / nextZone paths must be removed");
}
if (fuelSource.includes("outOfGasPenaltyAmount")) {
  fail("fuel.ts must not export unused outOfGasPenaltyAmount");
}
if (page.includes("FINALE COMING IN PHASE")) {
  fail("Finale copy must not mention later phases");
}
if (!page.includes(">END OF THE ROAD.<") && !page.includes(">END OF THE ROAD.</")) {
  fail("Finale copy must be END OF THE ROAD.");
}
if (!startSource.includes("env?.DEV") && !startSource.includes("env.DEV")) {
  fail("start.ts must gate ?stage=&p= behind import.meta.env.DEV");
}
for (const token of [
  "formatScore(INITIAL_SCORE)",
  "formatScore(INITIAL_HI_SCORE)",
  "formatSpeed(INITIAL_SPEED)",
  "formatCombo(INITIAL_COMBO)",
  "INITIAL_STAGE_LABEL",
  "healthPipClass(index, INITIAL_HEALTH)",
  "formatFinalScore(INITIAL_SCORE)",
  "formatDistance(INITIAL_DISTANCE)",
  "formatFuel(INITIAL_FUEL)",
  'id="stageClearOverlay"',
  'id="stageFailedOverlay"',
  'id="outOfGasOverlay"',
  'id="fuelGauge"',
  'id="goalList"',
  'id="progressFill"',
]) {
  if (!page.includes(token)) {
    fail(`src/pages/chopper-or-die.astro is missing ${token}`);
  }
}
if (!startSource.includes("autoPauseIfPlaying")) {
  fail("start.ts must use autoPauseIfPlaying");
}
if (!startSource.includes('addEventListener("blur"') && !startSource.includes("addEventListener('blur'")) {
  fail("start.ts must auto-pause on window blur");
}
if (!startSource.includes("visibilitychange")) {
  fail("start.ts must auto-pause on visibilitychange");
}

const initialScore = numberConst(constants, "INITIAL_SCORE");
const initialHi = numberConst(constants, "INITIAL_HI_SCORE");
const initialSpeed = numberConst(constants, "INITIAL_SPEED");
const speedToMph = numberConst(constants, "SPEED_TO_MPH");
const initialCombo = numberConst(constants, "INITIAL_COMBO");
const initialDistance = numberConst(constants, "INITIAL_DISTANCE");
const initialHealth = numberConst(constants, "INITIAL_HEALTH");
const maxHealth = numberConst(constants, "MAX_HEALTH");
const viewW = numberConst(constants, "VIEW_W");
const viewH = numberConst(constants, "VIEW_H");

const htmlPath = path.join(root, "dist/chopper-or-die/index.html");
if (!fs.existsSync(htmlPath)) {
  fail("dist/chopper-or-die/index.html is missing. Build the site before checking Chopper or Die.");
}
const html = fs.readFileSync(htmlPath, "utf8");

function textById(id) {
  const match = html.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`));
  if (match == null) fail(`dist/chopper-or-die/index.html is missing #${id}`);
  return match[1].trim();
}

function expectText(id, expected) {
  const actual = textById(id);
  if (actual !== expected) {
    fail(`#${id} is "${actual}", expected "${expected}"`);
  }
}

const formatScore = (score) => String(score).padStart(6, "0");
const formatSpeed = (speed) =>
  `${String(Math.round(speed * speedToMph)).padStart(2, "0")} MPH`;
const formatCombo = (combo) => `x${combo}`;
const formatDistance = (distance) => `${(distance / 1000).toFixed(1)} MI`;
const formatFuel = (gallons) => `${gallons.toFixed(1)} GAL`;

expectText("hudScore", formatScore(initialScore));
expectText("hudHiScore", formatScore(initialHi));
expectText("hudSpeed", formatSpeed(initialSpeed));
expectText("hudCombo", formatCombo(initialCombo));
expectText("hudZone", "1/12");
expectText("fuelValue", formatFuel(5));
expectText("goScore", initialScore.toLocaleString());
expectText("goDist", formatDistance(initialDistance));
expectText("goCombo", formatCombo(initialCombo));

const health = html.match(/id="hudHealth"[^>]*>([\s\S]*?)<\/div>/);
if (health == null) fail("dist/chopper-or-die/index.html is missing #hudHealth");
const pips = [
  ...health[1].matchAll(/class="(health-pip(?: empty)?)"/g),
].map((match) => match[1]);
const filled = pips.filter((name) => name === "health-pip").length;
const empty = pips.filter((name) => name === "health-pip empty").length;
if (filled !== initialHealth || empty !== maxHealth - initialHealth || pips.length !== maxHealth) {
  fail(
    `#hudHealth has ${filled} filled and ${empty} empty pips, expected ${initialHealth} filled of ${maxHealth}`,
  );
}

const canvas = html.match(/<canvas\b[^>]*>/);
if (
  canvas == null ||
  !canvas[0].includes('id="gameCanvas"') ||
  !canvas[0].includes(`width="${viewW}"`) ||
  !canvas[0].includes(`height="${viewH}"`)
) {
  fail(`Canvas must be ${viewW} by ${viewH}`);
}

const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
if (title !== "Chopper or Die | Kurtis Kemple") {
  fail(`Unexpected title: ${title ?? ""}`);
}
if (!html.includes('rel="canonical"') || !html.includes("/chopper-or-die")) {
  fail("Canonical URL must point at /chopper-or-die");
}
if (html.includes('as="font"') || html.includes("open-sans") || html.includes("abril-fatface")) {
  fail("Chopper or Die must not preload the site fonts");
}

const stylesheets = [...html.matchAll(/href="([^"]+\.css)"/g)].map((match) => match[1]);
if (stylesheets.length !== 1 || stylesheets[0]?.includes("chopper-or-die") !== true) {
  fail(
    `Chopper or Die must load only its own stylesheet, found ${stylesheets.join(", ") || "none"}`,
  );
}
const href = stylesheets[0];
const file = href.startsWith("/")
  ? path.join(root, "dist", href)
  : path.join(path.dirname(htmlPath), href);
if (!fs.existsSync(file)) fail(`Missing stylesheet ${href}`);
const css = fs.readFileSync(file, "utf8");
if (
  css.includes("naval-night") ||
  css.includes("--font-open-sans") ||
  css.includes("Abril Fatface") ||
  css.includes("@tailwind")
) {
  fail("Chopper or Die is picking up site-wide styles");
}

const imagePath = "/images/og/chopper-or-die.png";
const ogImage = html.match(/<meta property="og:image" content="([^"]*)"/);
const twitterImage = html.match(/<meta name="twitter:image" content="([^"]*)"/);
if (ogImage == null || !ogImage[1].includes(imagePath)) {
  fail(`og:image must include ${imagePath}`);
}
if (twitterImage == null || !twitterImage[1].includes(imagePath)) {
  fail(`twitter:image must include ${imagePath}`);
}
if (!fs.existsSync(path.join(root, "dist/images/og/chopper-or-die.png"))) {
  fail("dist/images/og/chopper-or-die.png is missing.");
}

function stubElement() {
  const children = [];
  const classes = new Set();
  const listeners = new Map();
  const el = {
    textContent: "",
    style: {},
    className: "",
    classList: {
      add(...names) {
        for (const name of names) classes.add(name);
      },
      remove(...names) {
        for (const name of names) classes.delete(name);
      },
      toggle(name, force) {
        if (force === true) classes.add(name);
        else if (force === false) classes.delete(name);
        else if (classes.has(name)) classes.delete(name);
        else classes.add(name);
        return classes.has(name);
      },
      contains(name) {
        return classes.has(name);
      },
    },
    children,
    replaceChildren(...nodes) {
      children.length = 0;
      for (const node of nodes) children.push(node);
    },
    append(...nodes) {
      for (const node of nodes) children.push(node);
    },
    appendChild(node) {
      children.push(node);
      return node;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(event) {
      for (const fn of listeners.get(event.type) ?? []) fn(event);
      return true;
    },
    click() {
      el.dispatchEvent(new Event("click"));
    },
    setAttribute() {},
    getAttribute() {
      return null;
    },
  };
  return el;
}

function makeFakeAudioContext() {
  class FakeNode {
    connect() {
      return this;
    }
    start() {}
    stop() {}
  }
  class FakeAudioContext {
    constructor() {
      this.state = "running";
      this.currentTime = 0;
      this.sampleRate = 44100;
      this.destination = new FakeNode();
    }
    resume() {
      this.state = "running";
      return Promise.resolve();
    }
    createOscillator() {
      const node = new FakeNode();
      node.type = "square";
      node.frequency = {
        value: 0,
        setValueAtTime() {},
        setTargetAtTime() {},
        exponentialRampToValueAtTime() {},
      };
      return node;
    }
    createGain() {
      const node = new FakeNode();
      node.gain = {
        value: 0,
        setValueAtTime() {},
        setTargetAtTime() {},
        exponentialRampToValueAtTime() {},
      };
      return node;
    }
    createBiquadFilter() {
      const node = new FakeNode();
      node.type = "lowpass";
      node.frequency = { value: 0 };
      return node;
    }
    createBuffer(_channels, length, _rate) {
      return {
        getChannelData() {
          return new Float32Array(length);
        },
      };
    }
    createBufferSource() {
      const node = new FakeNode();
      node.buffer = null;
      return node;
    }
  }
  return FakeAudioContext;
}

function installDom() {
  class FakeHTMLElement {}
  class FakeHTMLButtonElement extends FakeHTMLElement {}
  class FakeHTMLCanvasElement extends FakeHTMLElement {}
  class FakeCanvasRenderingContext2D {}

  globalThis.HTMLElement = FakeHTMLElement;
  globalThis.HTMLButtonElement = FakeHTMLButtonElement;
  globalThis.HTMLCanvasElement = FakeHTMLCanvasElement;
  globalThis.CanvasRenderingContext2D = FakeCanvasRenderingContext2D;
  if (typeof globalThis.ImageData !== "function") {
    globalThis.ImageData = class ImageData {
      constructor(dataOrW, heightOrH, maybeH) {
        if (typeof dataOrW === "number") {
          this.width = dataOrW;
          this.height = heightOrH;
          this.data = new Uint8ClampedArray(dataOrW * heightOrH * 4);
        } else {
          this.data = dataOrW;
          this.width = heightOrH;
          this.height = maybeH;
        }
      }
    };
  }
  globalThis.Event = class Event {
    constructor(type) {
      this.type = type;
    }
  };
  globalThis.PointerEvent = class PointerEvent extends globalThis.Event {
    preventDefault() {}
  };

  const elements = new Map();
  const ensure = (id) => {
    if (!elements.has(id)) {
      const el = stubElement();
      el.id = id;
      if (id === "gameCanvas") {
        el.getContext = () => {
          const ctx = {
            canvas: el,
            fillStyle: "",
            strokeStyle: "",
            font: "",
            lineWidth: 1,
            globalAlpha: 1,
            textAlign: "left",
            save() {},
            restore() {},
            translate() {},
            rotate() {},
            beginPath() {},
            closePath() {},
            moveTo() {},
            lineTo() {},
            quadraticCurveTo() {},
            arc() {},
            ellipse() {},
            fill() {},
            stroke() {},
            fillRect() {},
            strokeRect() {},
            fillText() {},
            strokeText() {},
            createLinearGradient() {
              return { addColorStop() {} };
            },
          };
          Object.setPrototypeOf(ctx, FakeCanvasRenderingContext2D.prototype);
          return ctx;
        };
        el.width = viewW;
        el.height = viewH;
      }
      elements.set(id, el);
    }
    return elements.get(id);
  };

  const padKeys = ["up", "down", "left", "right", "space", "whip"];
  const pads = padKeys.map((key) => {
    const el = stubElement();
    el.getAttribute = (name) => (name === "data-key" ? key : null);
    Object.setPrototypeOf(el, FakeHTMLButtonElement.prototype);
    return el;
  });

  const listeners = new Map();
  const docListeners = new Map();

  for (const id of [
    "hudScore",
    "hudHiScore",
    "hudSpeed",
    "hudCombo",
    "hudZone",
    "hudHealth",
    "fuelSegments",
    "fuelValue",
    "fuelGauge",
    "stationAhead",
    "goalList",
    "progressFill",
    "progressLabel",
    "progressTicks",
    "pauseGoals",
    "titleOverlay",
    "pauseOverlay",
    "gameOverOverlay",
    "stageClearOverlay",
    "stageFailedOverlay",
    "outOfGasOverlay",
    "finaleOverlay",
    "clearTitle",
    "clearSubtitle",
    "clearGoals",
    "clearScore",
    "clearBonus",
    "clearRides",
    "clearFuel",
    "clearMiles",
    "failedTitle",
    "failedGoals",
    "failedRide",
    "oogLine",
    "oogScore",
    "goScore",
    "goDist",
    "goCombo",
    "newHiBadge",
    "playBtn",
    "resumeBtn",
    "restartBtn",
    "muteBtn",
    "pauseBtn",
    "nextStageBtn",
    "rerideBtn",
    "oogBtn",
    "clearTitleBtn",
    "failedTitleBtn",
    "oogTitleBtn",
    "finaleBtn",
    "gameCanvas",
  ]) {
    const el = ensure(id);
    if (id.endsWith("Btn") || id === "muteBtn" || id === "pauseBtn") {
      Object.setPrototypeOf(el, FakeHTMLButtonElement.prototype);
    } else if (id === "gameCanvas") {
      Object.setPrototypeOf(el, FakeHTMLCanvasElement.prototype);
    } else {
      Object.setPrototypeOf(el, FakeHTMLElement.prototype);
    }
  }

  function makePixelCanvas() {
    const el = stubElement();
    Object.setPrototypeOf(el, FakeHTMLCanvasElement.prototype);
    el.width = 0;
    el.height = 0;
    el.getContext = () => {
      const buf = { data: null, w: 0, h: 0 };
      const sync = () => {
        if (!buf.data || buf.w !== el.width || buf.h !== el.height) {
          buf.w = el.width;
          buf.h = el.height;
          buf.data = new Uint8ClampedArray(Math.max(0, el.width * el.height * 4));
        }
      };
      const ctx = {
        canvas: el,
        fillStyle: "#000000",
        strokeStyle: "#000000",
        font: "",
        lineWidth: 1,
        globalAlpha: 1,
        textAlign: "left",
        textBaseline: "alphabetic",
        lineJoin: "miter",
        imageSmoothingEnabled: false,
        save() {},
        restore() {},
        translate() {},
        rotate() {},
        setTransform() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        arc() {},
        ellipse() {},
        fill() {},
        stroke() {},
        fillRect() {
          sync();
        },
        strokeRect() {},
        fillText() {},
        strokeText() {},
        drawImage() {
          sync();
        },
        createLinearGradient() {
          return { addColorStop() {} };
        },
        createImageData(w, h) {
          return new ImageData(w, h);
        },
        getImageData(x, y, w, h) {
          sync();
          const out = new ImageData(w, h);
          for (let row = 0; row < h; row += 1) {
            for (let col = 0; col < w; col += 1) {
              const sx = x + col;
              const sy = y + row;
              if (sx < 0 || sy < 0 || sx >= el.width || sy >= el.height) continue;
              const si = (sy * el.width + sx) * 4;
              const di = (row * w + col) * 4;
              out.data[di] = buf.data[si];
              out.data[di + 1] = buf.data[si + 1];
              out.data[di + 2] = buf.data[si + 2];
              out.data[di + 3] = buf.data[si + 3];
            }
          }
          return out;
        },
        putImageData(image, dx, dy) {
          sync();
          for (let row = 0; row < image.height; row += 1) {
            for (let col = 0; col < image.width; col += 1) {
              const sx = dx + col;
              const sy = dy + row;
              if (sx < 0 || sy < 0 || sx >= el.width || sy >= el.height) continue;
              const si = (row * image.width + col) * 4;
              const di = (sy * el.width + sx) * 4;
              buf.data[di] = image.data[si];
              buf.data[di + 1] = image.data[si + 1];
              buf.data[di + 2] = image.data[si + 2];
              buf.data[di + 3] = image.data[si + 3];
            }
          }
        },
      };
      Object.setPrototypeOf(ctx, FakeCanvasRenderingContext2D.prototype);
      return ctx;
    };
    return el;
  }

  let visibilityState = "visible";
  globalThis.document = {
    visibilityState,
    getElementById(id) {
      return ensure(id);
    },
    createElement(tag) {
      if (tag === "canvas") return makePixelCanvas();
      return stubElement();
    },
    createTextNode(text) {
      return { nodeType: 3, textContent: String(text), data: String(text) };
    },
    querySelectorAll(selector) {
      if (selector === ".pad-btn[data-key]") return pads;
      return [];
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
  };
  Object.defineProperty(globalThis.document, "visibilityState", {
    configurable: true,
    get() {
      return visibilityState;
    },
    set(value) {
      visibilityState = value;
    },
  });

  globalThis.window = globalThis;
  globalThis.window.AudioContext = makeFakeAudioContext();
  globalThis.window.webkitAudioContext = undefined;
  globalThis.window.addEventListener = (type, fn) => {
    if (!listeners.has(type)) listeners.set(type, []);
    listeners.get(type).push(fn);
  };
  globalThis.window.requestAnimationFrame = () => 1;
  globalThis.window.setTimeout = (fn) => {
    fn();
    return 1;
  };
  globalThis.window.setInterval = setInterval;
  globalThis.window.clearInterval = clearInterval;
  globalThis.localStorage = memoryStorage();

  return {
    elements,
    fire(type) {
      for (const fn of listeners.get(type) ?? []) fn(new Event(type));
      for (const fn of docListeners.get(type) ?? []) fn(new Event(type));
    },
    setHidden() {
      visibilityState = "hidden";
      for (const fn of docListeners.get("visibilitychange") ?? []) {
        fn(new Event("visibilitychange"));
      }
    },
  };
}

function stubHud() {
  return {
    score: stubElement(),
    hiScore: stubElement(),
    speed: stubElement(),
    combo: stubElement(),
    zone: stubElement(),
    health: stubElement(),
    fuelSegments: stubElement(),
    fuelValue: stubElement(),
    fuelGauge: stubElement(),
    stationAhead: stubElement(),
    goalList: stubElement(),
    progressFill: stubElement(),
    progressLabel: stubElement(),
    progressTicks: stubElement(),
    pauseGoals: stubElement(),
    titleOverlay: stubElement(),
    pauseOverlay: stubElement(),
    gameOverOverlay: stubElement(),
    stageClearOverlay: stubElement(),
    stageFailedOverlay: stubElement(),
    outOfGasOverlay: stubElement(),
    finaleOverlay: stubElement(),
    clearTitle: stubElement(),
    clearSubtitle: stubElement(),
    clearGoals: stubElement(),
    clearScore: stubElement(),
    clearBonus: stubElement(),
    clearRides: stubElement(),
    clearFuel: stubElement(),
    clearMiles: stubElement(),
    failedTitle: stubElement(),
    failedGoals: stubElement(),
    failedRide: stubElement(),
    oogLine: stubElement(),
    oogScore: stubElement(),
    goScore: stubElement(),
    goDist: stubElement(),
    goCombo: stubElement(),
    newHiBadge: stubElement(),
  };
}

function stubAudio() {
  let music = false;
  return {
    unlock() {
      music = true;
    },
    updateEngine() {},
    stopMusic() {
      music = false;
    },
    resumeMusic() {
      music = true;
    },
    isMusicRunning() {
      return music;
    },
    sfxJump() {},
    sfxTrick() {},
    sfxWhip() {},
    sfxPickup() {},
    sfxCrash() {},
    sfxLand() {},
    sfxHorn() {},
    sfxRev() {},
    sfxWhoosh() {},
  };
}

function spreadRatio(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (!(min > 0) || !Number.isFinite(min) || !Number.isFinite(max)) {
    return Number.POSITIVE_INFINITY;
  }
  return (max - min) / min;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let next = state;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function withSeededRandom(seed, fn) {
  const original = Math.random;
  Math.random = mulberry32(seed);
  try {
    return fn();
  } finally {
    Math.random = original;
  }
}

if (typeof globalThis.ImageData !== "function") {
  globalThis.ImageData = class ImageData {
    constructor(dataOrW, heightOrH, maybeH) {
      if (typeof dataOrW === "number") {
        this.width = dataOrW;
        this.height = heightOrH;
        this.data = new Uint8ClampedArray(dataOrW * heightOrH * 4);
      } else {
        this.data = dataOrW;
        this.width = heightOrH;
        this.height = maybeH;
      }
    }
  };
}
if (typeof globalThis.document === "undefined") {
  globalThis.document = {
    createElement(tag) {
      const el = stubElement();
      if (tag === "canvas") {
        el.width = 0;
        el.height = 0;
        el.getContext = () => ({
          canvas: el,
          fillStyle: "#000000",
          strokeStyle: "#000000",
          font: "",
          lineWidth: 1,
          globalAlpha: 1,
          textAlign: "left",
          textBaseline: "alphabetic",
          lineJoin: "miter",
          imageSmoothingEnabled: false,
          save() {},
          restore() {},
          translate() {},
          rotate() {},
          setTransform() {},
          beginPath() {},
          closePath() {},
          moveTo() {},
          lineTo() {},
          quadraticCurveTo() {},
          arc() {},
          ellipse() {},
          fill() {},
          stroke() {},
          fillRect() {},
          strokeRect() {},
          fillText() {},
          strokeText() {},
          drawImage() {},
          createLinearGradient() {
            return { addColorStop() {} };
          },
          createImageData(w, h) {
            return new ImageData(w, h);
          },
          getImageData(_x, _y, w, h) {
            return new ImageData(w, h);
          },
          putImageData() {},
        });
      }
      return el;
    },
    createTextNode(text) {
      return { nodeType: 3, textContent: String(text), data: String(text) };
    },
  };
}
if (typeof globalThis.window === "undefined") {
  globalThis.window = globalThis;
}
if (typeof globalThis.localStorage === "undefined") {
  globalThis.localStorage = memoryStorage();
}
globalThis.window.setTimeout =
  globalThis.window.setTimeout ??
  ((fn) => {
    fn();
    return 1;
  });

let createSession;
let startGame;
let update;
let applyDevJump;
let returnFromOutOfGas;
let rerideStage;
let spawnAheadEntity;
let outOfGasPushLine;
let STAGES;
let MPG;
let FUEL_BOOST_MULT;
let FUEL_WHEELIE_MULT;
let GAS_CAN_GAL;
let TANK_GALLONS;
let MILES_TO_UNITS;
let OUT_OF_GAS_SCORE_FRACTION;
let applyOutOfGasScorePenalty;
let startChopper;
let draw;
let formatGasAheadSign;
let laneCenterY;
let VIEW_W;

try {
  ({
    createSession,
    startGame,
    update,
    applyDevJump,
    returnFromOutOfGas,
    rerideStage,
    spawnAheadEntity,
    outOfGasPushLine,
  } = await import(new URL("../src/chopper-or-die/game.ts", import.meta.url).href));
  ({
    STAGES,
    MPG,
    FUEL_BOOST_MULT,
    FUEL_WHEELIE_MULT,
    GAS_CAN_GAL,
    TANK_GALLONS,
    MILES_TO_UNITS,
    OUT_OF_GAS_SCORE_FRACTION,
  } = await import(new URL("../src/chopper-or-die/route.ts", import.meta.url).href));
  ({ applyOutOfGasScorePenalty } = await import(
    new URL("../src/chopper-or-die/fuel.ts", import.meta.url).href
  ));
  ({ draw, formatGasAheadSign } = await import(
    new URL("../src/chopper-or-die/render.ts", import.meta.url).href
  ));
  ({ laneCenterY, VIEW_W } = await import(
    new URL("../src/chopper-or-die/constants.ts", import.meta.url).href
  ));
} catch (error) {
  const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  fail(`Could not load Chopper or Die modules: ${detail}`);
}

if (STAGES.length !== 12) fail(`Expected 12 stages, found ${STAGES.length}`);
const expectedMiles = [30, 218, 398, 121, 237, 354, 341, 267, 248, 260, 358, 314];
const expectedCities = [
  "San Francisco",
  "Reno",
  "West Wendover",
  "Salt Lake City",
  "Moab",
  "Denver",
  "Hays",
  "Kansas City",
  "St. Louis",
  "Louisville",
  "Lewisburg",
  "Virginia Beach",
];
for (let index = 0; index < 12; index += 1) {
  const stage = STAGES[index];
  if (stage.miles !== expectedMiles[index]) {
    fail(`Stage ${index + 1} miles ${stage.miles}, expected ${expectedMiles[index]}`);
  }
  if (stage.distanceUnits !== stage.miles * MILES_TO_UNITS) {
    fail(`Stage ${index + 1} distanceUnits must be miles * ${MILES_TO_UNITS}`);
  }
  if (stage.toCity !== expectedCities[index]) {
    fail(`Stage ${index + 1} ends at ${stage.toCity}, expected ${expectedCities[index]}`);
  }
  if (stage.stationStates.length !== stage.stationFractions.length) {
    fail(
      `Stage ${index + 1} stationStates length ${stage.stationStates.length} != fractions`,
    );
  }
  for (const state of stage.stationStates) {
    if (!state || state !== state.toUpperCase()) {
      fail(`Stage ${index + 1} station state must be uppercase, got ${state}`);
    }
  }
}
if (STAGES[1].distanceUnits !== 218000) {
  fail(`Stage 2 must be 218000 units, got ${STAGES[1].distanceUnits}`);
}
if (STAGES[0].stationFractions.length !== 0) fail("Stage 1 must have 0 stations");
if (STAGES[2].stationFractions.length !== 2) fail("Stage 3 must have 2 stations");
if (STAGES[3].stationFractions.length !== 0) fail("Stage 4 must have 0 stations");
for (const index of [1, 4, 5, 6, 7, 8, 9, 10, 11]) {
  if (STAGES[index].stationFractions.length !== 1) {
    fail(`Stage ${index + 1} must have 1 station`);
  }
}

{
  const session = createSession(stubAudio(), stubHud());
  startGame(session);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  session.player.boostTimer = 0;
  session.player.wheelie = false;
  session.keys.left = false;
  session.keys.right = false;
  const startFuel = session.game.fuelGal;
  const targetUnits = MILES_TO_UNITS * 10;
  let steps = 0;
  while (session.game.stageDistance < targetUnits && steps < 200000) {
    update(session, 1 / 60);
    steps += 1;
  }
  const burned = startFuel - session.game.fuelGal;
  const expected = (session.game.stageDistance / MILES_TO_UNITS) * (1 / 47);
  approxEqual(burned, expected, 0.02, "base fuel drain over update()");
  if (MPG !== 47) fail(`MPG must be 47, got ${MPG}`);
  console.log(`update fuel base ok burned=${burned.toFixed(4)}`);
}

{
  const session = createSession(stubAudio(), stubHud());
  startGame(session);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  session.player.boostTimer = 1e9;
  session.player.wheelie = false;
  const startFuel = session.game.fuelGal;
  const targetUnits = MILES_TO_UNITS * 5;
  let steps = 0;
  while (session.game.stageDistance < targetUnits && steps < 200000) {
    update(session, 1 / 60);
    steps += 1;
  }
  const burned = startFuel - session.game.fuelGal;
  const expected =
    (session.game.stageDistance / MILES_TO_UNITS) * (1 / 47) * 1.5;
  approxEqual(burned, expected, 0.03, "boost fuel drain over update()");
  if (Math.abs(FUEL_BOOST_MULT - 1.5) > 1e-9) {
    fail(`FUEL_BOOST_MULT must be 1.5, got ${FUEL_BOOST_MULT}`);
  }
  console.log(`update fuel boost ok burned=${burned.toFixed(4)}`);
}

{
  const session = createSession(stubAudio(), stubHud());
  startGame(session);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  session.player.boostTimer = 0;
  session.keys.space = true;
  const startFuel = session.game.fuelGal;
  const targetUnits = MILES_TO_UNITS * 5;
  let steps = 0;
  while (session.game.stageDistance < targetUnits && steps < 200000) {
    session.keys.space = true;
    update(session, 1 / 60);
    steps += 1;
  }
  if (!session.player.wheelie && session.player.z === 0) {
    fail("Wheelie must engage for wheelie drain assert");
  }
  const burned = startFuel - session.game.fuelGal;
  const expected =
    (session.game.stageDistance / MILES_TO_UNITS) * (1 / 47) * 1.25;
  approxEqual(burned, expected, 0.02, "wheelie fuel drain over update()");
  if (Math.abs(FUEL_WHEELIE_MULT - 1.25) > 1e-9) {
    fail(`FUEL_WHEELIE_MULT must be 1.25, got ${FUEL_WHEELIE_MULT}`);
  }
  console.log(`update fuel wheelie ok burned=${burned.toFixed(4)}`);
}

{
  const session = createSession(stubAudio(), stubHud());
  startGame(session);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  session.game.fuelGal = 3;
  session.player.x = 210;
  session.entities.push({
    type: "gas",
    x: session.player.x,
    y: session.player.y,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    rot: 0,
    passing: false,
    bashed: false,
    hit: false,
  });
  update(session, 1 / 60);
  if (Math.abs(session.game.fuelGal - 4) > 0.01) {
    fail(`Gas can entity hit must add 1 gal, got ${session.game.fuelGal}`);
  }
  if (GAS_CAN_GAL !== 1) fail(`GAS_CAN_GAL must be 1, got ${GAS_CAN_GAL}`);
  if (session.entities.some((entity) => entity.type === "gas")) {
    fail("Gas can entity must be consumed on hit");
  }
  console.log("update gas can ok");
}

{
  const session = createSession(stubAudio(), stubHud());
  applyDevJump(session, 2, 0.49);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  session.game.fuelGal = 2;
  const stage = STAGES[1];
  const before = session.game.stageDistance;
  session.checkpoint = null;
  session.game.stationsVisited = [];
  session.game.stageDistance = stage.distanceUnits * 0.5;
  update(session, 1 / 60);
  if (session.game.fuelGal !== TANK_GALLONS) {
    fail(`Crossing a station must refill to ${TANK_GALLONS}, got ${session.game.fuelGal}`);
  }
  if (session.checkpoint == null) {
    fail("Crossing a station must save a checkpoint");
  }
  if (session.checkpoint.stationIndex !== 0) {
    fail(`Station checkpoint index must be 0, got ${session.checkpoint.stationIndex}`);
  }
  if (session.checkpoint.stageDistance < before) {
    fail("Station checkpoint must store stageDistance");
  }
  console.log("update station refill+checkpoint ok");
}

{
  const session = createSession(stubAudio(), stubHud());
  startGame(session);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  const stage = STAGES[0];
  session.game.stageDistance = stage.distanceUnits * 0.9;
  session.game.fuelGal = 5;
  update(session, 1 / 60);
  if (session.game.mode !== "playing") {
    fail(`Stage must not end at 90% progress, got ${session.game.mode}`);
  }
  for (const goal of session.goals) {
    goal.done = false;
    goal.count = 0;
  }
  session.game.stageDistance = stage.distanceUnits - 1;
  update(session, 1 / 60);
  if (session.game.mode !== "stageFailed") {
    fail(`Missing required goals at stage end must fail, got ${session.game.mode}`);
  }
  if (session.hud.failedGoals.children.length !== session.goals.length) {
    fail(
      `Failed overlay must list every goal, got ${session.hud.failedGoals.children.length}`,
    );
  }
  const keptId = stage.goals.find((goal) => goal.required).id;
  const keptRow = session.goals.find((item) => item.id === keptId);
  keptRow.count = stage.goals.find((goal) => goal.id === keptId).target;
  keptRow.done = true;
  rerideStage(session);
  const after = session.goals.find((item) => item.id === keptId);
  if (!after.done || after.count !== stage.goals.find((goal) => goal.id === keptId).target) {
    fail("Re-ride must keep completed goals");
  }
  if (session.game.ridesTaken !== 2) fail("Re-ride must increment ridesTaken");
  console.log("gate fail+reride keep goals ok");
}

{
  const session = createSession(stubAudio(), stubHud());
  startGame(session);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  const stage = STAGES[0];
  for (const goal of stage.goals.filter((item) => item.required)) {
    const row = session.goals.find((item) => item.id === goal.id);
    row.count = goal.target;
    row.done = true;
  }
  session.game.fuelGal = 3.4;
  session.game.stageDistance = stage.distanceUnits - 1;
  update(session, 1 / 60);
  if (session.game.mode !== "stageClear") {
    fail(`All required goals at stage end must clear, got ${session.game.mode}`);
  }
  if (session.game.stageDistance !== stage.distanceUnits) {
    fail(`Stage end must clamp to distanceUnits, got ${session.game.stageDistance}`);
  }
  if (session.hud.clearGoals.children.length !== session.goals.length) {
    fail(
      `Clear overlay must list every goal, got ${session.hud.clearGoals.children.length}`,
    );
  }
  const expectedFuel = `${session.game.fuelGal.toFixed(1)} GAL`;
  if (session.hud.clearFuel.textContent !== expectedFuel) {
    fail(`Clear fuel left must be ${expectedFuel}, got ${session.hud.clearFuel.textContent}`);
  }
  if (session.hud.clearMiles.textContent !== `${Math.floor(stage.miles)} MI`) {
    fail(`Clear miles must match stage miles, got ${session.hud.clearMiles.textContent}`);
  }
  if (!session.hud.clearScore.textContent || !session.hud.clearBonus.textContent) {
    fail("Clear overlay must show stage score and clear bonus");
  }
  if (session.hud.clearRides.textContent !== String(session.game.ridesTaken)) {
    fail(`Clear rides must match ridesTaken, got ${session.hud.clearRides.textContent}`);
  }
  console.log("gate clear ok");
}

{
  const css = read("src/styles/chopper-or-die.css");
  const page = read("src/pages/chopper-or-die.astro");
  if (/#stageClearOverlay\s+\.goal-list\s*\{[^}]*display\s*:\s*none/s.test(css)) {
    fail("Clear overlay must not hide the goal list on mobile");
  }
  if (
    /\.overlay\s+\.clear-stats\s+\.stat-item:nth-child\(n\s*\+\s*4\)\s*\{[^}]*display\s*:\s*none/s.test(
      css,
    )
  ) {
    fail("Clear overlay must show all five stats on mobile");
  }
  if (!/\.overlay\s+\.poster-body\s*\{[^}]*overflow-y\s*:\s*auto/s.test(css)) {
    fail("Mobile overlay poster body must scroll");
  }
  if (!/@media\s*\(max-width:\s*720px\),\s*\(max-height:\s*520px\)/.test(css)) {
    fail("Overlay compact rules must apply on short viewports");
  }
  if (!/min-height\s*:\s*44px/.test(css)) {
    fail("Mobile overlay primary buttons must be at least 44px");
  }
  if (!/\.overlay\s+\.goal-row\s*\{[^}]*font-size\s*:\s*10px/s.test(css)) {
    fail("Mobile overlay goal rows must be at least 10px");
  }
  const overlayIds = ["stageClearOverlay", "stageFailedOverlay", "outOfGasOverlay"];
  for (let index = 0; index < overlayIds.length; index += 1) {
    const id = overlayIds[index];
    const start = page.indexOf(`id="${id}"`);
    if (start < 0) fail(`Missing ${id} markup`);
    const nextId = overlayIds[index + 1];
    const end =
      nextId != null
        ? page.indexOf(`id="${nextId}"`, start + 1)
        : page.indexOf('id="finaleOverlay"', start + 1);
    const block = page.slice(start, end < 0 ? undefined : end);
    const bodyAt = block.indexOf('class="poster-body"');
    const actionsAt = block.indexOf('class="poster-actions"');
    const buttonAt = block.indexOf('class="btn-primary"');
    if (bodyAt < 0) fail(`${id} must wrap scrollable content in poster-body`);
    if (actionsAt < 0) fail(`${id} must wrap actions in poster-actions`);
    if (buttonAt < 0 || buttonAt < actionsAt || actionsAt < bodyAt) {
      fail(`${id} must keep the primary button outside poster-body`);
    }
    if (!/btn-secondary[^>]*TITLE|TITLE[^<]*btn-secondary/.test(block) && !block.includes(">TITLE</button>")) {
      fail(`${id} must include a TITLE secondary button`);
    }
    const between = block.slice(block.indexOf(">", bodyAt) + 1, actionsAt);
    let depth = 1;
    for (const tag of between.match(/<\/?div\b[^>]*>/g) ?? []) {
      depth += tag.startsWith("</") ? -1 : 1;
    }
    if (depth !== 0) {
      fail(`${id} must keep poster-actions outside poster-body`);
    }
  }
  console.log("mobile clear overlay css ok");
}

{
  const session = createSession(stubAudio(), stubHud());
  applyDevJump(session, 2, 0.4);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  session.game.stationsVisited = [];
  session.game.fuelGal = 2;
  session.game.stageDistance = STAGES[1].distanceUnits * 0.5;
  update(session, 1 / 60);
  if (session.checkpoint == null || session.checkpoint.stationIndex !== 0) {
    fail("Need a station checkpoint before dry run");
  }
  const savedDistance = session.checkpoint.stageDistance;
  session.goals[0].done = true;
  session.goals[0].count = STAGES[1].goals[0].target;
  session.game.health = 2;
  session.game.score = 10000;
  session.game.stageDistance = savedDistance + MILES_TO_UNITS * 20;
  session.game.fuelGal = 0.00001;
  session.game.outOfGasPending = false;
  session.game.sputterTimer = 0;
  let steps = 0;
  while (session.game.mode === "playing" && steps < 600) {
    update(session, 1 / 60);
    steps += 1;
  }
  if (session.game.mode !== "outOfGas") {
    fail(`Running dry must reach outOfGas, got ${session.game.mode}`);
  }
  if (
    session.hud.oogLine.textContent !==
    "PUSHED BACK TO: GAS STATION, CALIFORNIA, STAGE 2."
  ) {
    fail(`Out of gas station label wrong: ${session.hud.oogLine.textContent}`);
  }
  const expectedStationStates = {
    2: ["CALIFORNIA"],
    3: ["NEVADA", "NEVADA"],
    5: ["UTAH"],
    6: ["COLORADO"],
    7: ["KANSAS"],
    8: ["KANSAS"],
    9: ["MISSOURI"],
    10: ["ILLINOIS"],
    11: ["KENTUCKY"],
    12: ["VIRGINIA"],
  };
  for (let index = 0; index < STAGES.length; index += 1) {
    const stage = STAGES[index];
    const startLine = outOfGasPushLine(stage, null);
    const expectedStart = `PUSHED BACK TO: STAGE START, ${stage.fromCity.toUpperCase()}.`;
    if (startLine !== expectedStart) {
      fail(`Stage ${stage.id} start OOG line wrong: ${startLine}`);
    }
    const expectedStates = expectedStationStates[stage.id] ?? [];
    if (stage.stationStates.length !== expectedStates.length) {
      fail(
        `Stage ${stage.id} must have ${expectedStates.length} station states, got ${stage.stationStates.length}`,
      );
    }
    for (let station = 0; station < expectedStates.length; station += 1) {
      const stationLine = outOfGasPushLine(stage, station);
      const expectedStation = `PUSHED BACK TO: GAS STATION, ${expectedStates[station]}, STAGE ${stage.id}.`;
      if (stationLine !== expectedStation) {
        fail(`Stage ${stage.id} station ${station} OOG line wrong: ${stationLine}`);
      }
      if (stage.stationStates[station] !== expectedStates[station]) {
        fail(
          `Stage ${stage.id} station ${station} state must be ${expectedStates[station]}, got ${stage.stationStates[station]}`,
        );
      }
    }
  }
  if (outOfGasPushLine(STAGES[2], 0) !== "PUSHED BACK TO: GAS STATION, NEVADA, STAGE 3.") {
    fail("Stage 3 station 0 OOG line must be GAS STATION, NEVADA, STAGE 3.");
  }
  if (outOfGasPushLine(STAGES[2], 1) !== "PUSHED BACK TO: GAS STATION, NEVADA, STAGE 3.") {
    fail("Stage 3 station 1 OOG line must be GAS STATION, NEVADA, STAGE 3.");
  }
  if (outOfGasPushLine(STAGES[1], null) !== "PUSHED BACK TO: STAGE START, SAN FRANCISCO.") {
    fail("Stage 2 start OOG line must use the start city");
  }
  if (outOfGasPushLine(STAGES[2], null) !== "PUSHED BACK TO: STAGE START, RENO.") {
    fail("Stage 3 start OOG line must be STAGE START, RENO");
  }
  if ("state" in STAGES[0]) {
    fail("Stages must not keep a stage-level state field for OOG stations");
  }
  const healthBefore = session.game.health;
  const goalsBefore = session.goals.map((goal) => ({ ...goal }));
  session.game.score = 10000;
  if (OUT_OF_GAS_SCORE_FRACTION !== 0.1) {
    fail(`OUT_OF_GAS_SCORE_FRACTION must be 0.1, got ${OUT_OF_GAS_SCORE_FRACTION}`);
  }
  if (applyOutOfGasScorePenalty(10000) !== 9000) {
    fail(`10% of 10000 must be 9000, got ${applyOutOfGasScorePenalty(10000)}`);
  }
  returnFromOutOfGas(session);
  if (session.game.mode !== "playing") fail("Return must resume playing");
  if (session.game.fuelGal !== TANK_GALLONS) {
    fail(`Return must refill fuel, got ${session.game.fuelGal}`);
  }
  if (session.game.stageDistance !== savedDistance) {
    fail(
      `Return must restore checkpoint stageDistance ${savedDistance}, got ${session.game.stageDistance}`,
    );
  }
  if (session.game.score !== 9000) {
    fail(`Return must apply 10% penalty to 10000 -> 9000, got ${session.game.score}`);
  }
  if (session.game.health !== healthBefore) {
    fail(`Return must keep current health ${healthBefore}, got ${session.game.health}`);
  }
  if (!session.goals[0].done || session.goals[0].count !== goalsBefore[0].count) {
    fail("Return must keep current goals, not checkpoint snapshot");
  }
  console.log("update out-of-gas + return ok");
}

{
  const blank = createSession(stubAudio(), stubHud());
  applyDevJump(blank, 0, 0.5);
  if (blank.game.mode !== "title") fail("stage=0 must be ignored");
  applyDevJump(blank, 13, 0.5);
  if (blank.game.mode !== "title") fail("stage=13 must be ignored");
  applyDevJump(blank, 7, 0.5);
  if (blank.game.stageIndex !== 6 || blank.game.mode !== "playing") {
    fail("Valid jump must still work");
  }
  if (blank.game.stageDistance !== 170500) {
    fail(`applyDevJump must honor p=0.5 on stage 7 (170500), got ${blank.game.stageDistance}`);
  }
  console.log("dev jump ignore invalid + honor p ok");
}

{
  if (formatGasAheadSign(0.04, 218) !== "GAS 9 MI") {
    fail(`formatGasAheadSign(0.04, 218) must be GAS 9 MI, got ${formatGasAheadSign(0.04, 218)}`);
  }
  const session = createSession(stubAudio(), stubHud());
  applyDevJump(session, 2, 0.46);
  const texts = [];
  const ctx = {
    canvas: {},
    fillStyle: "",
    strokeStyle: "",
    font: "",
    lineWidth: 1,
    globalAlpha: 1,
    textAlign: "left",
    textBaseline: "alphabetic",
    lineJoin: "miter",
    imageSmoothingEnabled: false,
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arc() {},
    ellipse() {},
    fill() {},
    stroke() {},
    fillRect() {},
    strokeRect() {},
    drawImage() {},
    fillText(text) {
      texts.push(String(text));
    },
    strokeText() {},
    createLinearGradient() {
      return { addColorStop() {} };
    },
  };
  draw(ctx, session);
  if (!texts.includes("GAS 9 MI")) {
    fail(`Gas sign must show computed miles GAS 9 MI, got ${texts.filter((t) => t.startsWith("GAS")).join(",") || "none"}`);
  }
  console.log("gas ahead sign ok");
}

{
  function countWildlife(stageNumber, kind, seed) {
    return withSeededRandom(seed, () => {
      const session = createSession(stubAudio(), stubHud());
      applyDevJump(session, stageNumber, 0.55);
      session.game.spawnTimer = 1e9;
      session.game.trafficTimer = 1e9;
      let hits = 0;
      for (let step = 0; step < 400; step += 1) {
        session.entities = session.entities.filter((entity) => entity.x > -50);
        spawnAheadEntity(session);
        if (session.entities.some((entity) => entity.type === kind)) hits += 1;
        for (const entity of session.entities) {
          if (!entity.passing) entity.x -= 40;
        }
      }
      return hits;
    });
  }
  const sheep6 = countWildlife(6, "sheep", 0x51ee06);
  const deer9 = countWildlife(9, "deer", 0xde0009);
  const deer11 = countWildlife(11, "deer", 0xde0011);
  if (sheep6 < 5) fail(`Stage 6 must spawn sheep via spawnAheadEntity, hits=${sheep6}`);
  if (deer9 < 5) fail(`Stage 9 must spawn deer via spawnAheadEntity, hits=${deer9}`);
  if (deer11 < 5) fail(`Stage 11 must spawn deer via spawnAheadEntity, hits=${deer11}`);
  for (const stageNumber of [1, 2, 3, 4, 5, 7, 8, 10, 12]) {
    const sheep = countWildlife(stageNumber, "sheep", 0xbad000 + stageNumber);
    const deer = countWildlife(stageNumber, "deer", 0xbad100 + stageNumber);
    if (sheep > 0) fail(`Stage ${stageNumber} must not spawn sheep, hits=${sheep}`);
    if (deer > 0) fail(`Stage ${stageNumber} must not spawn deer, hits=${deer}`);
  }
  console.log("sheep/deer spawn stages ok");
}

{
  const session = createSession(stubAudio(), stubHud());
  applyDevJump(session, 10, 0.9);
  session.entities = [];
  for (let lane = 0; lane < 4; lane += 1) {
    session.entities.push({
      type: "trash",
      x: VIEW_W + 90,
      y: laneCenterY(lane),
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      rot: 0,
      passing: false,
      bashed: false,
      hit: false,
    });
  }
  spawnAheadEntity(session);
  if (session.game.sluggerSpawned) {
    fail("Crowded lanes must not consume the slugger spawn");
  }
  if (session.entities.some((entity) => entity.type === "slugger")) {
    fail("Crowded lanes must not place a slugger");
  }
  session.entities = [];
  spawnAheadEntity(session);
  if (!session.entities.some((entity) => entity.type === "slugger")) {
    fail("Stage 10 must spawn the slugger after the lane clears");
  }
  if (!session.game.sluggerSpawned) {
    fail("sluggerSpawned must be set after the slugger actually spawns");
  }
  session.entities = [];
  let extra = 0;
  for (let step = 0; step < 40; step += 1) {
    spawnAheadEntity(session);
    extra += session.entities.filter((entity) => entity.type === "slugger").length;
    session.entities = [];
  }
  if (extra > 0) fail(`Slugger must spawn only once, got ${extra} extras`);
  console.log("slugger crowded-lane spawn ok");
}

const dom = installDom();
try {
  ({ startChopper } = await import(
    new URL("../src/chopper-or-die/start.ts", import.meta.url).href
  ));
} catch (error) {
  const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  fail(`Could not load start.ts: ${detail}`);
}

{
  const session = startChopper();
  startGame(session);
  session.audio.unlock();
  if (!session.audio.isMusicRunning()) {
    fail("Real SoundEngine music interval must run after unlock while playing");
  }
  const beforeDistance = session.game.distance;
  const beforeScore = session.game.score;
  const beforeStage = session.game.stageDistance;
  dom.setHidden();
  if (session.game.mode !== "paused") {
    fail("visibilitychange hidden must pause via start.ts");
  }
  if (session.audio.isMusicRunning()) {
    fail("visibilitychange pause must clear the real SoundEngine music interval");
  }
  for (let step = 0; step < 120; step += 1) update(session, 1 / 60);
  if (
    session.game.distance !== beforeDistance ||
    session.game.score !== beforeScore ||
    session.game.stageDistance !== beforeStage
  ) {
    fail("Nothing may advance while paused after visibilitychange");
  }

  session.game.mode = "playing";
  session.audio.resumeMusic();
  if (!session.audio.isMusicRunning()) fail("resumeMusic must restart interval");
  const d2 = session.game.distance;
  dom.fire("blur");
  if (session.game.mode !== "paused") fail("window blur must pause via start.ts");
  if (session.audio.isMusicRunning()) {
    fail("blur pause must clear the real SoundEngine music interval");
  }
  for (let step = 0; step < 60; step += 1) update(session, 1 / 60);
  if (session.game.distance !== d2) fail("Nothing may advance while paused after blur");

  startGame(session);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  const clearStage = STAGES[0];
  for (const goal of clearStage.goals.filter((item) => item.required)) {
    const row = session.goals.find((item) => item.id === goal.id);
    row.count = goal.target;
    row.done = true;
  }
  session.game.stageDistance = clearStage.distanceUnits - 1;
  update(session, 1 / 60);
  if (session.game.mode !== "stageClear") {
    fail(`TITLE clear setup must reach stageClear, got ${session.game.mode}`);
  }
  document.getElementById("clearTitleBtn").click();
  if (session.game.mode !== "title") {
    fail(`Clear TITLE must return to title, got ${session.game.mode}`);
  }
  if (!session.hud.stageClearOverlay.classList.contains("hidden")) {
    fail("Clear TITLE must hide the clear overlay");
  }
  if (session.hud.titleOverlay.classList.contains("hidden")) {
    fail("Clear TITLE must show the title overlay");
  }

  startGame(session);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  for (const goal of session.goals) {
    goal.done = false;
    goal.count = 0;
  }
  session.game.stageDistance = STAGES[0].distanceUnits - 1;
  update(session, 1 / 60);
  if (session.game.mode !== "stageFailed") {
    fail(`TITLE failed setup must reach stageFailed, got ${session.game.mode}`);
  }
  document.getElementById("failedTitleBtn").click();
  if (session.game.mode !== "title") {
    fail(`Failed TITLE must return to title, got ${session.game.mode}`);
  }
  if (!session.hud.stageFailedOverlay.classList.contains("hidden")) {
    fail("Failed TITLE must hide the failed overlay");
  }
  if (session.hud.titleOverlay.classList.contains("hidden")) {
    fail("Failed TITLE must show the title overlay");
  }

  startGame(session);
  applyDevJump(session, 2, 0.4);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  session.game.stationsVisited = [];
  session.game.fuelGal = 2;
  session.game.stageDistance = STAGES[1].distanceUnits * 0.5;
  update(session, 1 / 60);
  if (session.checkpoint == null || session.checkpoint.stationIndex !== 0) {
    fail("TITLE oog setup needs a station checkpoint");
  }
  session.game.fuelGal = 0.00001;
  session.game.outOfGasPending = false;
  session.game.sputterTimer = 0;
  let oogSteps = 0;
  while (session.game.mode === "playing" && oogSteps < 600) {
    update(session, 1 / 60);
    oogSteps += 1;
  }
  if (session.game.mode !== "outOfGas") {
    fail(`TITLE oog setup must reach outOfGas, got ${session.game.mode}`);
  }
  document.getElementById("oogTitleBtn").click();
  if (session.game.mode !== "title") {
    fail(`Out-of-gas TITLE must return to title, got ${session.game.mode}`);
  }
  if (!session.hud.outOfGasOverlay.classList.contains("hidden")) {
    fail("Out-of-gas TITLE must hide the out-of-gas overlay");
  }
  if (session.hud.titleOverlay.classList.contains("hidden")) {
    fail("Out-of-gas TITLE must show the title overlay");
  }
  console.log("start.ts blur+visibility pause + TITLE overlays ok");
}

function simulateToDistance(hz, targetDistance, seed) {
  return withSeededRandom(seed, () => {
    const session = createSession(stubAudio(), stubHud());
    startGame(session);
    session.game.spawnTimer = 1e9;
    session.game.trafficTimer = 1e9;
    session.game.time = 0;
    let particleSpawns = 0;
    const push = session.particles.push.bind(session.particles);
    session.particles.push = (...items) => {
      particleSpawns += items.length;
      return push(...items);
    };
    const dt = 1 / hz;
    let simulated = 0;
    let steps = 0;
    const limit = Math.ceil(hz * 120);
    while (session.game.distance < targetDistance && steps < limit) {
      update(session, dt);
      simulated += dt;
      steps += 1;
    }
    if (session.game.distance < targetDistance) {
      fail(
        `Frame clock at ${hz}Hz did not reach distance ${targetDistance} after ${steps} steps (distance ${session.game.distance})`,
      );
    }
    if (session.game.mode !== "playing") {
      fail(`Frame clock at ${hz}Hz left mode ${session.game.mode}`);
    }
    return {
      seconds: simulated,
      score: session.game.score,
      particleRate: particleSpawns / simulated,
    };
  });
}

function simulateParticleRate(hz, seconds, seed) {
  return withSeededRandom(seed, () => {
    const session = createSession(stubAudio(), stubHud());
    startGame(session);
    session.game.spawnTimer = 1e9;
    session.game.trafficTimer = 1e9;
    session.game.time = 0;
    let particleSpawns = 0;
    const push = session.particles.push.bind(session.particles);
    session.particles.push = (...items) => {
      particleSpawns += items.length;
      return push(...items);
    };
    const dt = 1 / hz;
    const steps = Math.round(seconds * hz);
    for (let step = 0; step < steps; step += 1) {
      update(session, dt);
    }
    if (session.game.mode !== "playing") {
      fail(`Particle rate at ${hz}Hz left mode ${session.game.mode}`);
    }
    return particleSpawns / (steps * dt);
  });
}

const zoneDistance = 1350;
const rates = [60, 120, 144];
const runs = Object.fromEntries(
  rates.map((hz) => [hz, simulateToDistance(hz, zoneDistance, 0xc0ffee ^ hz)]),
);

const clockTimes = Object.fromEntries(
  rates.map((hz) => [hz, runs[hz].seconds]),
);
const clockSpread = spreadRatio(Object.values(clockTimes));
if (clockSpread > 0.03) {
  fail(
    `Frame clock times diverge by ${(clockSpread * 100).toFixed(2)}% (60=${clockTimes[60]}, 120=${clockTimes[120]}, 144=${clockTimes[144]}), expected within 3%`,
  );
}
console.log(
  `frame clock 60Hz=${clockTimes[60].toFixed(6)}s 120Hz=${clockTimes[120].toFixed(6)}s 144Hz=${clockTimes[144].toFixed(6)}s spread=${(clockSpread * 100).toFixed(3)}%`,
);

const scores = Object.fromEntries(rates.map((hz) => [hz, runs[hz].score]));
const baseScore = scores[60];
const scoreSpread = spreadRatio(Object.values(scores));
if (scoreSpread > 0.03) {
  fail(
    `Scores at ${zoneDistance} diverge by ${(scoreSpread * 100).toFixed(2)}% (60=${scores[60]}, 120=${scores[120]}, 144=${scores[144]}), expected within 3%`,
  );
}
for (const hz of rates) {
  if (baseScore <= 0 || Math.abs(scores[hz] - baseScore) / baseScore > 0.03) {
    fail(
      `Score at ${hz}Hz is ${scores[hz]}, expected within 3% of 60Hz base ${baseScore}`,
    );
  }
}
console.log(
  `score 60Hz=${scores[60]} 120Hz=${scores[120]} 144Hz=${scores[144]} base=${baseScore} spread=${(scoreSpread * 100).toFixed(3)}%`,
);

const particleSeconds = 60;
const particleSeeds = [0x5eed0001, 0x5eed0002, 0x5eed0003, 0x5eed0004, 0x5eed0005];
const particleRates = Object.fromEntries(
  rates.map((hz) => {
    const total = particleSeeds.reduce(
      (sum, seed) => sum + simulateParticleRate(hz, particleSeconds, seed ^ hz),
      0,
    );
    return [hz, total / particleSeeds.length];
  }),
);
const particleSpread = spreadRatio(Object.values(particleRates));
if (particleSpread > 0.03) {
  fail(
    `Particle spawn rates diverge by ${(particleSpread * 100).toFixed(2)}% (60=${particleRates[60]}, 120=${particleRates[120]}, 144=${particleRates[144]}), expected within 3%`,
  );
}
console.log(
  `particles/s 60Hz=${particleRates[60].toFixed(3)} 120Hz=${particleRates[120].toFixed(3)} 144Hz=${particleRates[144].toFixed(3)} spread=${(particleSpread * 100).toFixed(3)}%`,
);

console.log("ok");
