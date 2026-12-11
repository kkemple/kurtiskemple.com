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
  "id=\"stageClearOverlay\"",
  "id=\"stageFailedOverlay\"",
  "id=\"outOfGasOverlay\"",
  "id=\"fuelGauge\"",
  "id=\"goalList\"",
  "id=\"progressFill\"",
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
if (!startSource.includes("applyDevJump")) {
  fail("start.ts must support ?stage=&p= jump");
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
  return {
    textContent: "",
    style: {},
    classList: {
      add() {},
      remove() {},
      toggle() {},
    },
    replaceChildren() {},
    appendChild() {},
  };
}

if (typeof globalThis.document === "undefined") {
  globalThis.document = {
    createElement() {
      return stubElement();
    },
  };
}
if (typeof globalThis.window === "undefined") {
  globalThis.window = globalThis;
}
if (typeof globalThis.localStorage === "undefined") {
  globalThis.localStorage = memoryStorage();
}

let createSession;
let startGame;
let update;
let autoPauseIfPlaying;
let applyDevJump;
let advanceFromStageClear;
let rerideStage;
let returnFromOutOfGas;
let STAGES;
let fuelStopsForLeg;
let fuelDrainGallons;
let addGasCan;
let applyOutOfGasScorePenalty;
let createGoalProgress;
let requiredGoalsMet;
let noteWheelieHop;
let noteBigAir;
let notePickup;
let MPG;
let FUEL_BOOST_MULT;
let FUEL_WHEELIE_MULT;
let GAS_CAN_GAL;
let TANK_GALLONS;
let MILES_TO_UNITS;
try {
  ({
    createSession,
    startGame,
    update,
    autoPauseIfPlaying,
    applyDevJump,
    advanceFromStageClear,
    rerideStage,
    returnFromOutOfGas,
  } = await import(new URL("../src/chopper-or-die/game.ts", import.meta.url).href));
  ({
    STAGES,
    fuelStopsForLeg,
    MPG,
    FUEL_BOOST_MULT,
    FUEL_WHEELIE_MULT,
    GAS_CAN_GAL,
    TANK_GALLONS,
    MILES_TO_UNITS,
  } = await import(new URL("../src/chopper-or-die/route.ts", import.meta.url).href));
  ({ fuelDrainGallons, addGasCan, applyOutOfGasScorePenalty } = await import(
    new URL("../src/chopper-or-die/fuel.ts", import.meta.url).href
  ));
  ({ createGoalProgress, requiredGoalsMet, noteWheelieHop, noteBigAir, notePickup } =
    await import(new URL("../src/chopper-or-die/goals.ts", import.meta.url).href));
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
  const stations = fuelStopsForLeg(stage.miles);
  if (stage.stationFractions.length !== stations) {
    fail(
      `Stage ${index + 1} has ${stage.stationFractions.length} stations, formula gives ${stations}`,
    );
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

const baseDrain = fuelDrainGallons(MILES_TO_UNITS * MPG, false, false);
if (Math.abs(baseDrain - 1) > 1e-9) {
  fail(`Base drain over ${MPG} mi should be 1 gal, got ${baseDrain}`);
}
const boostDrain = fuelDrainGallons(MILES_TO_UNITS, true, false);
const wheelieDrain = fuelDrainGallons(MILES_TO_UNITS, false, true);
if (Math.abs(boostDrain - (1 / MPG) * FUEL_BOOST_MULT) > 1e-9) {
  fail(`Boost drain mismatch: ${boostDrain}`);
}
if (Math.abs(wheelieDrain - (1 / MPG) * FUEL_WHEELIE_MULT) > 1e-9) {
  fail(`Wheelie drain mismatch: ${wheelieDrain}`);
}
if (addGasCan(3) !== 3 + GAS_CAN_GAL) fail("Gas can must add 1 gal");
if (addGasCan(TANK_GALLONS) !== TANK_GALLONS) fail("Gas can must cap at tank size");
if (applyOutOfGasScorePenalty(10000) !== 9000) {
  fail("Out of gas must lose 10% of score");
}

const gateStage = STAGES[1];
let goals = createGoalProgress(gateStage, null);
if (requiredGoalsMet(goals, gateStage)) fail("Fresh goals must not clear the gate");
for (const goal of gateStage.goals.filter((item) => item.required)) {
  const row = goals.find((item) => item.id === goal.id);
  row.count = goal.target;
  row.done = true;
}
if (!requiredGoalsMet(goals, gateStage)) fail("All required goals must clear the gate");
const kept = createGoalProgress(gateStage, goals);
if (!kept.every((row, index) => row.done === goals[index].done)) {
  fail("Re-ride must keep completed goals");
}
const partial = createGoalProgress(gateStage, null);
noteWheelieHop(partial, gateStage);
noteWheelieHop(partial, gateStage);
const hop = partial.find((row) => row.id === "chain");
if (hop.count !== 2) fail("Wheelie hop goal must count");
noteBigAir(partial, gateStage);
notePickup(partial, gateStage);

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

{
  const session = createSession(stubAudio(), stubHud());
  startGame(session);
  session.audio.unlock();
  if (!session.audio.isMusicRunning()) fail("Music should run while playing after unlock");
  const beforeDistance = session.game.distance;
  const beforeScore = session.game.score;
  const beforeStageDistance = session.game.stageDistance;
  autoPauseIfPlaying(session);
  if (session.game.mode !== "paused") fail("autoPauseIfPlaying must pause while playing");
  if (session.audio.isMusicRunning()) {
    fail("Hidden-tab / blur pause must stop the music interval");
  }
  for (let step = 0; step < 120; step += 1) update(session, 1 / 60);
  if (session.game.distance !== beforeDistance) {
    fail("Nothing may advance distance while paused/hidden");
  }
  if (session.game.score !== beforeScore) {
    fail("Nothing may advance score while paused/hidden");
  }
  if (session.game.stageDistance !== beforeStageDistance) {
    fail("Nothing may advance stageDistance while paused/hidden");
  }
  console.log("pause music+freeze ok");
}

{
  const session = createSession(stubAudio(), stubHud());
  applyDevJump(session, 7, 0.5);
  if (session.game.stageIndex !== 6) fail("Dev jump stage 7 must land on index 6");
  const stage = STAGES[6];
  if (Math.abs(session.game.stageDistance - stage.distanceUnits * 0.5) > 1e-6) {
    fail("Dev jump p=0.5 must set half stage distance");
  }
  if (session.game.mode !== "playing") fail("Dev jump must enter playing");
  console.log("dev jump ok");
}

{
  const session = createSession(stubAudio(), stubHud());
  startGame(session);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  const stage = STAGES[0];
  session.game.stageDistance = stage.distanceUnits - 1;
  session.game.fuelGal = 5;
  for (const goal of stage.goals.filter((item) => item.required)) {
    const row = session.goals.find((item) => item.id === goal.id);
    row.count = goal.target;
    row.done = true;
  }
  update(session, 1 / 60);
  if (session.game.mode !== "stageClear") {
    fail(`Stage end with goals met should clear, got ${session.game.mode}`);
  }
  advanceFromStageClear(session);
  if (session.game.stageIndex !== 1) fail("NEXT STAGE must advance to stage 2");
  console.log("gate clear ok");
}

{
  const session = createSession(stubAudio(), stubHud());
  startGame(session);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  const stage = STAGES[0];
  const first = stage.goals.find((goal) => goal.required);
  const row = session.goals.find((item) => item.id === first.id);
  row.count = first.target;
  row.done = true;
  session.game.stageDistance = stage.distanceUnits - 1;
  update(session, 1 / 60);
  if (session.game.mode !== "stageFailed") {
    fail(`Stage end with missing goals should fail, got ${session.game.mode}`);
  }
  rerideStage(session);
  const keptRow = session.goals.find((item) => item.id === first.id);
  if (!keptRow.done) fail("Re-ride must keep completed goals");
  if (session.game.ridesTaken !== 2) fail("Re-ride must increment ridesTaken");
  console.log("gate fail+reride ok");
}

{
  const session = createSession(stubAudio(), stubHud());
  startGame(session);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  session.game.score = 10000;
  session.game.fuelGal = 0;
  session.game.outOfGasPending = true;
  session.game.sputterTimer = 1.9;
  let steps = 0;
  while (session.game.mode === "playing" && steps < 600) {
    update(session, 1 / 60);
    steps += 1;
  }
  if (session.game.mode !== "outOfGas") {
    fail(`Running dry should show outOfGas, got ${session.game.mode}`);
  }
  const beforePenalty = session.game.score;
  const expected = applyOutOfGasScorePenalty(beforePenalty);
  returnFromOutOfGas(session);
  if (session.game.score !== expected) {
    fail(
      `Out of gas checkpoint return must apply 10% penalty, got ${session.game.score}, expected ${expected} from ${beforePenalty}`,
    );
  }
  if (expected !== Math.floor(beforePenalty * 0.9)) {
    fail(`Penalty helper must drop 10%, got ${expected} from ${beforePenalty}`);
  }
  if (session.game.fuelGal !== TANK_GALLONS) {
    fail("Checkpoint return must refill tank");
  }
  if (session.game.mode !== "playing") fail("Checkpoint return must resume playing");
  console.log("out of gas ok");
}

{
  const session = createSession(stubAudio(), stubHud());
  startGame(session);
  session.game.spawnTimer = 1e9;
  session.game.trafficTimer = 1e9;
  const stage = STAGES[0];
  let steps = 0;
  const dt = 1 / 60;
  while (session.game.stageDistance < stage.distanceUnits && steps < 60 * 60 * 20) {
    update(session, dt);
    steps += 1;
    if (session.game.mode !== "playing" && session.game.mode !== "outOfGas") break;
    if (session.game.mode === "outOfGas") {
      returnFromOutOfGas(session);
      session.game.spawnTimer = 1e9;
      session.game.trafficTimer = 1e9;
    }
  }
  if (session.game.stageDistance < stage.distanceUnits && session.game.mode === "playing") {
    fail("Stage should end only by reaching leg miles");
  }
  if (
    session.game.mode !== "stageClear" &&
    session.game.mode !== "stageFailed" &&
    session.game.mode !== "playing"
  ) {
    fail(`Unexpected mode after stage 1 ride: ${session.game.mode}`);
  }
  console.log("stage ends at leg miles ok");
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
