import { SoundEngine } from "./audio";
import {
  advanceFromRest,
  advanceFromStageClear,
  applyDevJump,
  autoPauseIfPlaying,
  createSession,
  renderHealthBar,
  returnFromOutOfGas,
  returnToTitle,
  rerideStage,
  startGame,
  togglePause,
  update,
  updateHud,
} from "./game";
import { draw } from "./render";
import { STAGE_COUNT } from "./route";
import type { ControlKey, HudNodes } from "./types";

let started = false;

function requireElement(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Missing #${id}`);
  }
  return element;
}

function requireButton(id: string): HTMLButtonElement {
  const element = requireElement(id);
  if (!(element instanceof HTMLButtonElement)) {
    throw new Error(`#${id} is not a button`);
  }
  return element;
}

function requireCanvas(id: string): HTMLCanvasElement {
  const element = requireElement(id);
  if (!(element instanceof HTMLCanvasElement)) {
    throw new Error(`#${id} is not a canvas`);
  }
  return element;
}

function requireContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext("2d");
  if (!(context instanceof CanvasRenderingContext2D)) {
    throw new Error("Missing 2d canvas context");
  }
  return context;
}

function requireControlKey(value: string | null): ControlKey {
  if (
    value === "up" ||
    value === "down" ||
    value === "left" ||
    value === "right" ||
    value === "space" ||
    value === "whip"
  ) {
    return value;
  }
  throw new Error("Touch control is missing a known data-key");
}

function readHud(): HudNodes {
  return {
    score: requireElement("hudScore"),
    hiScore: requireElement("hudHiScore"),
    speed: requireElement("hudSpeed"),
    combo: requireElement("hudCombo"),
    zone: requireElement("hudZone"),
    health: requireElement("hudHealth"),
    fuelSegments: requireElement("fuelSegments"),
    fuelValue: requireElement("fuelValue"),
    fuelGauge: requireElement("fuelGauge"),
    stationAhead: requireElement("stationAhead"),
    goalList: requireElement("goalList"),
    progressFill: requireElement("progressFill"),
    progressLabel: requireElement("progressLabel"),
    progressTicks: requireElement("progressTicks"),
    pauseGoals: requireElement("pauseGoals"),
    titleOverlay: requireElement("titleOverlay"),
    pauseOverlay: requireElement("pauseOverlay"),
    gameOverOverlay: requireElement("gameOverOverlay"),
    stageClearOverlay: requireElement("stageClearOverlay"),
    stageFailedOverlay: requireElement("stageFailedOverlay"),
    outOfGasOverlay: requireElement("outOfGasOverlay"),
    finaleOverlay: requireElement("finaleOverlay"),
    restOverlay: requireElement("restOverlay"),
    restBanner: requireElement("restBanner"),
    restCity: requireElement("restCity"),
    liveRegion: requireElement("chopperLive"),
    clearTitle: requireElement("clearTitle"),
    clearSubtitle: requireElement("clearSubtitle"),
    clearGoals: requireElement("clearGoals"),
    clearScore: requireElement("clearScore"),
    clearBonus: requireElement("clearBonus"),
    clearRides: requireElement("clearRides"),
    clearFuel: requireElement("clearFuel"),
    clearMiles: requireElement("clearMiles"),
    failedTitle: requireElement("failedTitle"),
    failedGoals: requireElement("failedGoals"),
    failedRide: requireElement("failedRide"),
    oogLine: requireElement("oogLine"),
    oogScore: requireElement("oogScore"),
    goScore: requireElement("goScore"),
    goDist: requireElement("goDist"),
    goCombo: requireElement("goCombo"),
    newHiBadge: requireElement("newHiBadge"),
  };
}

function readDevJump(): { stage: number; p: number } | null {
  const env = (import.meta as { env?: { DEV?: boolean } }).env;
  if (env?.DEV !== true) return null;
  const params = new URLSearchParams(window.location.search);
  const stageRaw = params.get("stage");
  const pRaw = params.get("p");
  if (stageRaw == null) return null;
  const stage = Number(stageRaw);
  const p = pRaw == null ? 0 : Number(pRaw);
  if (
    !Number.isInteger(stage) ||
    stage < 1 ||
    stage > STAGE_COUNT ||
    !(p >= 0) ||
    !(p <= 1) ||
    !Number.isFinite(p)
  ) {
    return null;
  }
  return { stage, p };
}

export function startChopper(): ReturnType<typeof createSession> {
  if (started) {
    throw new Error("Chopper or Die is already running");
  }

  const canvas = requireCanvas("gameCanvas");
  const ctx = requireContext(canvas);
  const hud = readHud();
  const playButton = requireButton("playBtn");
  const resumeButton = requireButton("resumeBtn");
  const restartButton = requireButton("restartBtn");
  const muteButton = requireButton("muteBtn");
  const pauseButton = requireButton("pauseBtn");
  const nextStageButton = requireButton("nextStageBtn");
  const rerideButton = requireButton("rerideBtn");
  const oogButton = requireButton("oogBtn");
  const clearTitleButton = requireButton("clearTitleBtn");
  const failedTitleButton = requireButton("failedTitleBtn");
  const oogTitleButton = requireButton("oogTitleBtn");
  const finaleButton = requireButton("finaleBtn");
  const restButton = requireButton("restBtn");
  const pads = document.querySelectorAll(".pad-btn[data-key]");
  if (pads.length !== 6) {
    throw new Error(`Expected 6 touch controls, found ${pads.length}`);
  }

  started = true;

  const audio = new SoundEngine();
  const session = createSession(audio, hud);
  audio.bindPlaying(() => session.game.mode === "playing");

  const toggleMute = (): void => {
    audio.unlock();
    const next = !audio.muted;
    audio.setMuted(next);
    muteButton.textContent = next ? "AUDIO: OFF" : "AUDIO: ON";
    muteButton.classList.toggle("on", !next);
  };

  playButton.addEventListener("click", () => {
    startGame(session);
  });
  resumeButton.addEventListener("click", () => {
    togglePause(session);
  });
  restartButton.addEventListener("click", () => {
    startGame(session);
  });
  finaleButton.addEventListener("click", () => {
    startGame(session);
  });
  nextStageButton.addEventListener("click", () => {
    advanceFromStageClear(session);
  });
  restButton.addEventListener("click", () => {
    advanceFromRest(session);
  });
  rerideButton.addEventListener("click", () => {
    rerideStage(session);
  });
  oogButton.addEventListener("click", () => {
    returnFromOutOfGas(session);
  });
  clearTitleButton.addEventListener("click", () => {
    returnToTitle(session);
  });
  failedTitleButton.addEventListener("click", () => {
    returnToTitle(session);
  });
  oogTitleButton.addEventListener("click", () => {
    returnToTitle(session);
  });
  muteButton.addEventListener("click", toggleMute);
  pauseButton.addEventListener("click", () => {
    togglePause(session);
  });

  window.addEventListener("keydown", (event) => {
    const code = event.code;
    if (
      code === "ArrowUp" ||
      code === "ArrowDown" ||
      code === "ArrowLeft" ||
      code === "ArrowRight" ||
      code === "Space"
    ) {
      event.preventDefault();
    }
    if (code === "ArrowUp" || code === "KeyW") {
      if (!session.keys.up && session.player.z > 0) session.dirPressedInAir = true;
      session.keys.up = true;
    }
    if (code === "ArrowDown" || code === "KeyS") {
      if (!session.keys.down && session.player.z > 0) session.dirPressedInAir = true;
      session.keys.down = true;
    }
    if (code === "ArrowLeft" || code === "KeyA") {
      if (!session.keys.left && session.player.z > 0) session.dirPressedInAir = true;
      session.keys.left = true;
    }
    if (code === "ArrowRight" || code === "KeyD") {
      if (!session.keys.right && session.player.z > 0) {
        session.dirPressedInAir = true;
      }
      session.keys.right = true;
    }
    if (code === "Space") {
      if (!session.keys.space) session.spacePressed = true;
      session.keys.space = true;
    }
    if (code === "KeyX" || code === "ShiftLeft" || code === "ShiftRight") {
      if (!session.keys.whip) session.whipPressed = true;
      session.keys.whip = true;
    }
    if (code === "KeyP" || code === "Escape") togglePause(session);
    if (code === "KeyM") toggleMute();
    if (code === "Enter") {
      if (session.game.mode === "title" || session.game.mode === "gameover" || session.game.mode === "finale") {
        startGame(session);
      } else if (session.game.mode === "stageClear") {
        advanceFromStageClear(session);
      } else if (session.game.mode === "rest") {
        advanceFromRest(session);
      } else if (session.game.mode === "stageFailed") {
        rerideStage(session);
      } else if (session.game.mode === "outOfGas") {
        returnFromOutOfGas(session);
      } else if (session.game.mode === "paused") {
        togglePause(session);
      }
    }
  });

  window.addEventListener("keyup", (event) => {
    const code = event.code;
    if (code === "ArrowUp" || code === "KeyW") session.keys.up = false;
    if (code === "ArrowDown" || code === "KeyS") session.keys.down = false;
    if (code === "ArrowLeft" || code === "KeyA") session.keys.left = false;
    if (code === "ArrowRight" || code === "KeyD") session.keys.right = false;
    if (code === "Space") session.keys.space = false;
    if (code === "KeyX" || code === "ShiftLeft" || code === "ShiftRight") {
      session.keys.whip = false;
    }
  });

  for (const node of pads) {
    if (!(node instanceof HTMLButtonElement)) {
      throw new Error("Touch control is not a button");
    }
    const key = requireControlKey(node.getAttribute("data-key"));
    const down = (event: PointerEvent): void => {
      event.preventDefault();
      node.classList.add("pressed");
      if (key === "space" && !session.keys.space) session.spacePressed = true;
      if (key === "whip" && !session.keys.whip) session.whipPressed = true;
      if (
        (key === "up" || key === "down" || key === "left" || key === "right") &&
        session.player.z > 0
      ) {
        session.dirPressedInAir = true;
      }
      session.keys[key] = true;
    };
    const up = (event: PointerEvent): void => {
      event.preventDefault();
      node.classList.remove("pressed");
      session.keys[key] = false;
    };
    node.addEventListener("pointerdown", down, { passive: false });
    node.addEventListener("pointerup", up, { passive: false });
    node.addEventListener("pointerleave", up, { passive: false });
    node.addEventListener("pointercancel", up, { passive: false });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      autoPauseIfPlaying(session);
    }
  });

  window.addEventListener("blur", () => {
    autoPauseIfPlaying(session);
  });

  const jump = readDevJump();
  if (jump != null) {
    applyDevJump(session, jump.stage, jump.p);
  } else {
    renderHealthBar(session);
    updateHud(session);
  }

  let lastTs = 0;
  const loop = (timestamp: number): void => {
    if (!lastTs) lastTs = timestamp;
    const dt = Math.min(0.05, Math.max(0, (timestamp - lastTs) / 1000));
    lastTs = timestamp;
    update(session, dt);
    draw(ctx, session);
    window.requestAnimationFrame(loop);
  };
  window.requestAnimationFrame(loop);
  return session;
}
