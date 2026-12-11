import { SoundEngine } from "./audio";
import {
  createSession,
  renderHealthBar,
  startGame,
  togglePause,
  update,
  updateHud,
} from "./game";
import { draw } from "./render";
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
    titleOverlay: requireElement("titleOverlay"),
    pauseOverlay: requireElement("pauseOverlay"),
    gameOverOverlay: requireElement("gameOverOverlay"),
    goScore: requireElement("goScore"),
    goDist: requireElement("goDist"),
    goCombo: requireElement("goCombo"),
    newHiBadge: requireElement("newHiBadge"),
  };
}

export function startChopper(): void {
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
    if (code === "KeyP") togglePause(session);
    if (code === "KeyM") toggleMute();
    if (
      code === "Enter" &&
      (session.game.mode === "title" || session.game.mode === "gameover")
    ) {
      startGame(session);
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
    if (document.visibilityState === "hidden" && session.game.mode === "playing") {
      togglePause(session);
    }
  });

  renderHealthBar(session);
  updateHud(session);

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
}
