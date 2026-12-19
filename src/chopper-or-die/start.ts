import { SoundEngine } from "./audio";
import { SAVE_KEY, TOTAL_ROUTE_MILES } from "./constants";
import {
  advanceFromRest,
  advanceFromStageClear,
  applyDevJump,
  autoPauseIfPlaying,
  confirmNewTrip,
  continueGame,
  createSession,
  persistSession,
  refreshSaveFromStorage,
  releaseAllInput,
  renderHealthBar,
  restartCurrentStage,
  returnFromOutOfGas,
  returnFromWipeout,
  returnToTitle,
  rerideStage,
  rideStageFromMap,
  startCheatRide,
  startGame,
  togglePause,
  undoNewTrip,
  update,
  updateHud,
  type Session,
} from "./game";
import { tripFinished } from "./persist";
import { draw } from "./render";
import { STAGE_COUNT, stageAt } from "./route";
import {
  drawRouteMap,
  hitTestMapStage,
  milesRidden,
  stageUnlocked,
} from "./route-map";
import {
  CHEAT_CODE,
  CHEAT_UNLOCK_KEY,
  LOGO_TAPS,
  LOGO_TAP_WINDOW_MS,
  createCodeMatcher,
  startPoints,
} from "./stage-select";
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
  const element = document.getElementById(id);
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

function prefersReducedMotion(session: Session): boolean {
  if (session.save.settings.reducedMotion === "on") return true;
  if (session.save.settings.reducedMotion === "off") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function readHud(): HudNodes {
  return {
    score: requireElement("hudScore"),
    hiScore: requireElement("hudHiScore"),
    speed: requireElement("hudSpeed"),
    combo: requireElement("hudCombo"),
    comboMeter: requireElement("hudComboMeter"),
    boostMeter: requireElement("hudBoostMeter"),
    zone: requireElement("hudZone"),
    cheatTag: requireElement("hudCheat"),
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
    stageClearOverlay: requireElement("stageClearOverlay"),
    stageFailedOverlay: requireElement("stageFailedOverlay"),
    outOfGasOverlay: requireElement("outOfGasOverlay"),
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
    nextStageBtn: requireButton("nextStageBtn"),
    failedTitle: requireElement("failedTitle"),
    failedGoals: requireElement("failedGoals"),
    failedRide: requireElement("failedRide"),
    oogLine: requireElement("oogLine"),
    oogScore: requireElement("oogScore"),
    goScore: requireElement("goScore"),
    goDist: requireElement("goDist"),
    goCombo: requireElement("goCombo"),
    continueSubtitle: requireElement("continueSubtitle"),
    titleNote: requireElement("titleNote"),
    newTripBtn: requireButton("newTripBtn"),
    titleMapBtn: requireButton("titleMapBtn"),
    titleUndoToast: requireElement("titleUndoToast"),
    titleUndoBtn: requireButton("titleUndoBtn"),
    newTripOverlay: requireElement("newTripOverlay"),
    holdNewTripBtn: requireButton("holdNewTripBtn"),
    holdNewTripFill: requireElement("holdNewTripFill"),
    holdNewTripLabel: requireElement("holdNewTripLabel"),
    cancelNewTripBtn: requireButton("cancelNewTripBtn"),
    mapOverlay: requireElement("mapOverlay"),
    mapCanvas: requireCanvas("mapCanvas"),
    mapMilesHeader: requireElement("mapMilesHeader"),
    mapClearedHeader: requireElement("mapClearedHeader"),
    mapCardTitle: requireElement("mapCardTitle"),
    mapCardGoals: requireElement("mapCardGoals"),
    mapRideBtn: requireButton("mapRideBtn"),
    mapCloseBtn: requireButton("mapCloseBtn"),
    restartStageBtn: requireButton("restartStageBtn"),
    pauseMapBtn: requireButton("pauseMapBtn"),
    pauseMuteBtn: requireButton("pauseMuteBtn"),
    pauseTitleBtn: requireButton("pauseTitleBtn"),
    rideUndoToast: requireElement("rideUndoToast"),
    rideUndoBtn: requireButton("rideUndoBtn"),
    tabChangedOverlay: requireElement("tabChangedOverlay"),
    tabChangedBtn: requireButton("tabChangedBtn"),
    controlsPanel: requireElement("controlsPanel"),
    victoryOverlay: requireElement("victoryOverlay"),
    victoryScore: requireElement("victoryScore"),
    victoryHi: requireElement("victoryHi"),
    victoryMiles: requireElement("victoryMiles"),
    victoryStages: requireElement("victoryStages"),
    victoryBonus: requireElement("victoryBonus"),
    victoryWipeouts: requireElement("victoryWipeouts"),
    victoryOog: requireElement("victoryOog"),
    victoryCombo: requireElement("victoryCombo"),
    victoryNewHi: requireElement("victoryNewHi"),
    wipeoutOverlay: requireElement("wipeoutOverlay"),
    wipeoutLine: requireElement("wipeoutLine"),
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

function readCheatUnlock(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get("cheats") === "1") return true;
    return globalThis.localStorage?.getItem(CHEAT_UNLOCK_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberCheatUnlock(): void {
  try {
    globalThis.localStorage?.setItem(CHEAT_UNLOCK_KEY, "1");
  } catch {
    // Storage blocked: the unlock lasts for this visit only.
  }
}

interface StageSelectNodes {
  button: HTMLButtonElement;
  overlay: HTMLElement;
  stages: HTMLElement;
  points: HTMLElement;
  rideBtn: HTMLButtonElement;
  closeBtn: HTMLButtonElement;
  logo: HTMLElement;
}

function stageSelectNodes(): StageSelectNodes {
  return {
    button: requireButton("stageSelectBtn"),
    overlay: requireElement("stageSelectOverlay"),
    stages: requireElement("stageSelectStages"),
    points: requireElement("stageSelectPoints"),
    rideBtn: requireButton("stageSelectRideBtn"),
    closeBtn: requireButton("stageSelectCloseBtn"),
    logo: requireElement("titleLogo"),
  };
}

function choiceButton(label: string, pressed: boolean, onPick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn-mini select-choice";
  button.textContent = label;
  button.setAttribute("aria-pressed", String(pressed));
  if (pressed) button.classList.add("on");
  button.addEventListener("click", onPick);
  return button;
}

function syncTitle(session: Session, playButton: HTMLButtonElement): void {
  const { hud, save, saveStatus, storageBlocked } = session;
  const finished = tripFinished(save);
  const valid = saveStatus === "ok";
  hud.newTripBtn.classList.add("hidden");
  hud.continueSubtitle.classList.add("hidden");
  hud.titleNote.classList.add("hidden");
  playButton.classList.remove("hidden");

  if (storageBlocked || saveStatus === "blocked") {
    playButton.textContent = "START TRIP";
    hud.titleNote.textContent = "PROGRESS WON'T BE SAVED IN THIS BROWSER";
    hud.titleNote.classList.remove("hidden");
  } else if (saveStatus === "corrupt") {
    playButton.classList.add("hidden");
    hud.newTripBtn.classList.remove("hidden");
    hud.newTripBtn.classList.add("btn-primary");
    hud.newTripBtn.classList.remove("btn-secondary");
    hud.titleNote.textContent = "SAVE COULDN'T BE READ";
    hud.titleNote.classList.remove("hidden");
  } else if (saveStatus === "newer") {
    playButton.classList.add("hidden");
    hud.newTripBtn.classList.remove("hidden");
    hud.newTripBtn.classList.add("btn-primary");
    hud.newTripBtn.classList.remove("btn-secondary");
    hud.titleNote.textContent = "SAVE IS FROM A NEWER VERSION";
    hud.titleNote.classList.remove("hidden");
  } else if (valid && finished) {
    playButton.textContent = "RIDE IT AGAIN";
    hud.newTripBtn.classList.remove("hidden");
    hud.newTripBtn.classList.add("btn-secondary");
    hud.newTripBtn.classList.remove("btn-primary");
  } else if (valid && (save.cleared.length > 0 || save.checkpoint != null)) {
    const stageNumber = save.checkpoint?.stage ?? save.furthestStage;
    const stage = stageAt(stageNumber - 1);
    playButton.textContent = "CONTINUE";
    hud.continueSubtitle.textContent = `STAGE ${stageNumber} OF 12. ${stage.fromCity.toUpperCase()} TO ${stage.toCity.toUpperCase()}.`;
    hud.continueSubtitle.classList.remove("hidden");
    hud.newTripBtn.classList.remove("hidden");
    hud.newTripBtn.classList.add("btn-secondary");
    hud.newTripBtn.classList.remove("btn-primary");
  } else {
    playButton.textContent = "START TRIP";
    hud.newTripBtn.classList.add("btn-secondary");
    hud.newTripBtn.classList.remove("btn-primary");
  }

  if (session.saveFailing && hud.titleNote.classList.contains("hidden")) {
    hud.titleNote.textContent = "PROGRESS ISN'T SAVING IN THIS BROWSER";
    hud.titleNote.classList.remove("hidden");
  }

  const undo = save.undo.available;
  hud.titleUndoToast.classList.toggle("hidden", !undo);
  refreshRideUndo(session);
}

function refreshRideUndo(session: Session): void {
  const riding =
    session.game.mode === "playing" || session.game.mode === "paused";
  const show = session.save.undo.available && riding;
  session.hud.rideUndoToast.classList.toggle("hidden", !show);
}

function openMap(session: Session, selected: number): void {
  session.hud.mapOverlay.classList.remove("hidden");
  session.hud.mapMilesHeader.textContent = `MILES RIDDEN ${milesRidden(session.save).toLocaleString()} / ${TOTAL_ROUTE_MILES.toLocaleString()}`;
  session.hud.mapClearedHeader.textContent = `CLEARED ${session.save.cleared.length} / ${STAGE_COUNT}`;
  drawRouteMap(session.hud.mapCanvas, session.save, selected);
  updateMapCard(session, selected);
}

function updateMapCard(session: Session, selected: number): void {
  const stage = stageAt(selected - 1);
  const unlocked = stageUnlocked(session.save, selected);
  const cleared = session.save.cleared.includes(selected);
  session.hud.mapCardTitle.textContent = unlocked
    ? `STAGE ${selected}. ${stage.fromCity.toUpperCase()} TO ${stage.toCity.toUpperCase()}. ${stage.miles} MI.`
    : `STAGE ${selected}. LOCKED.`;
  session.hud.mapCardGoals.replaceChildren();
  if (unlocked) {
    const entry = session.save.goals[String(selected)];
    for (let index = 0; index < stage.goals.length; index += 1) {
      const goal = stage.goals[index];
      if (goal === undefined) continue;
      const row = document.createElement("li");
      row.className = "goal-row";
      const done = entry?.done[index] === true;
      if (done) row.classList.add("done");
      if (!goal.required) row.classList.add("bonus");
      const count = entry?.counts[index] ?? 0;
      row.textContent = `${done ? "✓" : "•"} ${goal.label} ${Math.min(count, goal.target)}/${goal.target}`;
      session.hud.mapCardGoals.appendChild(row);
    }
  }
  session.hud.mapRideBtn.classList.toggle("hidden", !unlocked);
  session.hud.mapRideBtn.textContent = cleared ? "RIDE AGAIN" : "RIDE";
  session.hud.mapRideBtn.dataset.stage = String(selected);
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
  const muteButton = requireButton("muteBtn");
  const pauseButton = requireButton("pauseBtn");
  const nextStageButton = hud.nextStageBtn;
  const rerideButton = requireButton("rerideBtn");
  const oogButton = requireButton("oogBtn");
  const clearTitleButton = requireButton("clearTitleBtn");
  const failedTitleButton = requireButton("failedTitleBtn");
  const oogTitleButton = requireButton("oogTitleBtn");
  const victoryAgainBtn = requireButton("victoryAgainBtn");
  const victoryMapBtn = requireButton("victoryMapBtn");
  const victoryTitleBtn = requireButton("victoryTitleBtn");
  const wipeoutBtn = requireButton("wipeoutBtn");
  const wipeoutTitleBtn = requireButton("wipeoutTitleBtn");
  const restButton = requireButton("restBtn");
  const pads = document.querySelectorAll(".pad-btn[data-key]");
  if (pads.length !== 6) {
    throw new Error(`Expected 6 touch controls, found ${pads.length}`);
  }

  started = true;

  const audio = new SoundEngine();
  const session = createSession(audio, hud);
  audio.bindPlaying(() => session.game.mode === "playing");
  audio.setMuted(session.save.settings.muted);
  muteButton.textContent = audio.muted ? "AUDIO: OFF" : "AUDIO: ON";
  muteButton.classList.toggle("on", !audio.muted);
  hud.pauseMuteBtn.textContent = audio.muted ? "UNMUTE" : "MUTE";

  let mapSelected = session.save.checkpoint?.stage ?? 1;
  let restartArmedUntil = 0;
  let holdStart: number | null = null;
  let holdRaf = 0;
  let holdKeyDown = false;

  const toggleMute = (): void => {
    audio.unlock();
    const next = !audio.muted;
    audio.setMuted(next);
    muteButton.textContent = next ? "AUDIO: OFF" : "AUDIO: ON";
    muteButton.classList.toggle("on", !next);
    hud.pauseMuteBtn.textContent = next ? "UNMUTE" : "MUTE";
    session.save = {
      ...session.save,
      settings: { ...session.save.settings, muted: next },
    };
    persistSession(session);
  };

  const goTitle = (): void => {
    returnToTitle(session);
    syncTitle(session, playButton);
    refreshRideUndo(session);
  };

  const beginPrimary = (): void => {
    if (session.saveStatus === "corrupt" || session.saveStatus === "newer") {
      return;
    }
    if (
      session.saveStatus === "ok" &&
      (session.save.cleared.length > 0 || session.save.checkpoint != null) &&
      !tripFinished(session.save)
    ) {
      continueGame(session);
    } else if (tripFinished(session.save)) {
      startGame(session);
    } else {
      startGame(session);
    }
    refreshRideUndo(session);
  };

  const cancelHold = (drain = true): void => {
    holdStart = null;
    holdKeyDown = false;
    if (holdRaf !== 0) {
      window.cancelAnimationFrame(holdRaf);
      holdRaf = 0;
    }
    if (!drain) {
      hud.holdNewTripFill.style.width = "0%";
      hud.holdNewTripLabel.textContent = "HOLD";
      return;
    }
    const from = Number.parseFloat(hud.holdNewTripFill.style.width || "0");
    const startedAt = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, (now - startedAt) / 150);
      hud.holdNewTripFill.style.width = `${from * (1 - t)}%`;
      if (t < 1) holdRaf = window.requestAnimationFrame(step);
      else {
        hud.holdNewTripFill.style.width = "0%";
        hud.holdNewTripLabel.textContent = "HOLD";
        holdRaf = 0;
      }
    };
    holdRaf = window.requestAnimationFrame(step);
  };

  const completeHold = (): void => {
    cancelHold(false);
    const result = confirmNewTrip(session);
    if (!result.ok) {
      hud.titleNote.textContent = result.message ?? "COULDN'T RESET. YOUR SAVE IS UNCHANGED.";
      hud.titleNote.classList.remove("hidden");
      hud.newTripOverlay.classList.add("hidden");
      return;
    }
    hud.holdNewTripLabel.textContent = "NEW TRIP STARTED";
    hud.holdNewTripFill.style.width = "100%";
    hud.newTripOverlay.classList.add("hidden");
    announce(session, "New trip started. Undo is available.");
    goTitle();
  };

  const tickHold = (now: number): void => {
    if (holdStart == null) return;
    const elapsed = now - holdStart;
    const reduced = prefersReducedMotion(session);
    if (reduced) {
      const blocks = Math.min(4, Math.floor(elapsed / 250) + 1);
      hud.holdNewTripFill.style.width = `${(blocks / 4) * 100}%`;
      hud.holdNewTripLabel.textContent = String(5 - blocks);
      if (elapsed >= 1000) {
        completeHold();
        return;
      }
    } else {
      const steps = Math.min(8, Math.floor((elapsed / 1000) * 8));
      hud.holdNewTripFill.style.width = `${(steps / 8) * 100}%`;
      if (elapsed >= 1000) {
        completeHold();
        return;
      }
    }
    holdRaf = window.requestAnimationFrame(tickHold);
  };

  const startHold = (): void => {
    if (holdStart != null) return;
    cancelHold(false);
    holdStart = performance.now();
    holdRaf = window.requestAnimationFrame(tickHold);
  };

  const announce = (target: Session, text: string): void => {
    target.hud.liveRegion.textContent = text;
  };

  const openNewTrip = (): void => {
    if (session.storageBlocked) return;
    hud.newTripOverlay.classList.remove("hidden");
    cancelHold(false);
    announce(session, "Hold to start a new trip. This erases your trip progress. Your hi-score is kept.");
    hud.holdNewTripBtn.focus();
  };

  const performUndo = (): void => {
    if (!undoNewTrip(session)) return;
    announce(session, "Previous trip restored.");
    goTitle();
  };

  syncTitle(session, playButton);

  const select = stageSelectNodes();
  let selectStage = 1;
  let selectPoint = 0;
  let cheatsUnlocked = readCheatUnlock();
  select.button.classList.toggle("hidden", !cheatsUnlocked);

  const renderStageSelect = (): void => {
    select.stages.replaceChildren();
    for (let number = 1; number <= STAGE_COUNT; number += 1) {
      const stage = stageAt(number - 1);
      const button = choiceButton(
        `${number} · ${stage.landmark.toUpperCase()}`,
        number === selectStage,
        () => {
          selectStage = number;
          selectPoint = 0;
          renderStageSelect();
          select.stages.querySelector<HTMLButtonElement>(`[data-stage="${number}"]`)?.focus();
        },
      );
      button.dataset.stage = String(number);
      select.stages.appendChild(button);
    }
    select.points.replaceChildren();
    startPoints(selectStage).forEach((point, index) => {
      const button = choiceButton(point.label, index === selectPoint, () => {
        selectPoint = index;
        renderStageSelect();
        select.points.querySelector<HTMLButtonElement>(`[data-point="${index}"]`)?.focus();
      });
      button.dataset.point = String(index);
      button.dataset.p = String(point.p);
      select.points.appendChild(button);
    });
  };

  const openStageSelect = (): void => {
    renderStageSelect();
    select.overlay.classList.remove("hidden");
    select.rideBtn.focus();
  };

  const closeStageSelect = (): void => {
    select.overlay.classList.add("hidden");
    select.button.focus();
  };

  const unlockCheats = (): void => {
    if (!cheatsUnlocked) {
      cheatsUnlocked = true;
      rememberCheatUnlock();
      select.button.classList.remove("hidden");
      announce(session, "Stage select unlocked.");
    }
    openStageSelect();
  };

  const cheatCode = createCodeMatcher(CHEAT_CODE);
  let logoTaps: number[] = [];
  select.logo.addEventListener("pointerdown", (event) => {
    if (session.game.mode !== "title") return;
    const now = event.timeStamp;
    logoTaps = [...logoTaps.filter((at) => now - at < LOGO_TAP_WINDOW_MS), now];
    if (logoTaps.length >= LOGO_TAPS) {
      logoTaps = [];
      unlockCheats();
    }
  });
  select.button.addEventListener("click", openStageSelect);
  select.closeBtn.addEventListener("click", closeStageSelect);
  select.rideBtn.addEventListener("click", () => {
    const point = startPoints(selectStage)[selectPoint];
    if (point === undefined) return;
    select.overlay.classList.add("hidden");
    startCheatRide(session, selectStage, point.p);
    refreshRideUndo(session);
  });

  playButton.addEventListener("click", beginPrimary);
  hud.newTripBtn.addEventListener("click", openNewTrip);
  hud.cancelNewTripBtn.addEventListener("click", () => {
    cancelHold(false);
    hud.newTripOverlay.classList.add("hidden");
  });
  hud.holdNewTripBtn.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    startHold();
  });
  hud.holdNewTripBtn.addEventListener("pointerup", () => cancelHold(true));
  hud.holdNewTripBtn.addEventListener("pointerleave", () => cancelHold(true));
  hud.holdNewTripBtn.addEventListener("pointercancel", () => cancelHold(true));
  hud.titleUndoBtn.addEventListener("click", performUndo);
  hud.rideUndoBtn.addEventListener("click", performUndo);

  hud.titleMapBtn.addEventListener("click", () => {
    mapSelected = session.save.checkpoint?.stage ?? 1;
    openMap(session, mapSelected);
  });
  hud.pauseMapBtn.addEventListener("click", () => {
    mapSelected = session.game.stageIndex + 1;
    openMap(session, mapSelected);
  });
  hud.mapCloseBtn.addEventListener("click", () => {
    hud.mapOverlay.classList.add("hidden");
  });
  hud.mapCanvas.addEventListener("pointerdown", (event) => {
    const hit = hitTestMapStage(hud.mapCanvas, event.clientX, event.clientY);
    if (hit == null) return;
    mapSelected = hit;
    openMap(session, mapSelected);
  });
  hud.mapRideBtn.addEventListener("click", () => {
    const stageNumber = Number(hud.mapRideBtn.dataset.stage ?? "1");
    if (!stageUnlocked(session.save, stageNumber)) return;
    hud.mapOverlay.classList.add("hidden");
    rideStageFromMap(session, stageNumber);
    refreshRideUndo(session);
  });

  resumeButton.addEventListener("click", () => {
    restartArmedUntil = 0;
    hud.restartStageBtn.textContent = "RESTART STAGE";
    togglePause(session);
    refreshRideUndo(session);
  });
  hud.restartStageBtn.addEventListener("click", () => {
    const now = performance.now();
    if (now <= restartArmedUntil) {
      restartArmedUntil = 0;
      hud.restartStageBtn.textContent = "RESTART STAGE";
      restartCurrentStage(session);
      refreshRideUndo(session);
      return;
    }
    restartArmedUntil = now + 4000;
    hud.restartStageBtn.textContent = "PRESS AGAIN TO RESTART STAGE";
  });
  hud.pauseMuteBtn.addEventListener("click", toggleMute);
  hud.pauseTitleBtn.addEventListener("click", () => {
    restartArmedUntil = 0;
    hud.restartStageBtn.textContent = "RESTART STAGE";
    goTitle();
  });
  victoryAgainBtn.addEventListener("click", () => {
    startGame(session);
  });
  victoryMapBtn.addEventListener("click", () => {
    mapSelected = STAGE_COUNT;
    openMap(session, mapSelected);
  });
  victoryTitleBtn.addEventListener("click", goTitle);
  wipeoutBtn.addEventListener("click", () => {
    returnFromWipeout(session);
    refreshRideUndo(session);
  });
  wipeoutTitleBtn.addEventListener("click", goTitle);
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
  clearTitleButton.addEventListener("click", goTitle);
  failedTitleButton.addEventListener("click", goTitle);
  oogTitleButton.addEventListener("click", goTitle);
  muteButton.addEventListener("click", toggleMute);
  pauseButton.addEventListener("click", () => {
    togglePause(session);
    refreshRideUndo(session);
  });
  hud.tabChangedBtn.addEventListener("click", () => {
    refreshSaveFromStorage(session);
    goTitle();
  });

  window.addEventListener("keydown", (event) => {
    const code = event.code;
    session.touchInput = false;
    if (select.overlay.classList.contains("hidden") === false) {
      if (code === "Escape") closeStageSelect();
      // Buttons in the panel take Enter and Space themselves; nothing reaches
      // the game underneath.
      return;
    }
    if (
      session.game.mode === "title" &&
      hud.newTripOverlay.classList.contains("hidden") &&
      hud.mapOverlay.classList.contains("hidden") &&
      !event.repeat &&
      cheatCode(code)
    ) {
      unlockCheats();
      return;
    }
    if (code === "Enter") {
      const target = event.target;
      // The hold button has no click action; its Enter hold is handled below.
      if (target instanceof HTMLButtonElement && target !== hud.holdNewTripBtn) {
        // A visible focused button handles Enter itself (its click). Running
        // the global Enter action too would fire the same step twice.
        if (target.closest(".hidden") == null) return;
        // A hidden button that kept focus must not also activate.
        event.preventDefault();
      }
    }
    if (hud.newTripOverlay.classList.contains("hidden") === false) {
      if (code === "Escape") {
        cancelHold(false);
        hud.newTripOverlay.classList.add("hidden");
        return;
      }
      if ((code === "Enter" || code === "Space") && !event.repeat) {
        event.preventDefault();
        holdKeyDown = true;
        startHold();
        return;
      }
    }
    if (hud.mapOverlay.classList.contains("hidden") === false) {
      if (code === "Escape") {
        hud.mapOverlay.classList.add("hidden");
        return;
      }
      if (code === "ArrowLeft" || code === "ArrowUp") {
        event.preventDefault();
        mapSelected = Math.max(1, mapSelected - 1);
        openMap(session, mapSelected);
        return;
      }
      if (code === "ArrowRight" || code === "ArrowDown") {
        event.preventDefault();
        mapSelected = Math.min(STAGE_COUNT, mapSelected + 1);
        openMap(session, mapSelected);
        return;
      }
      if (code === "Enter") {
        event.preventDefault();
        hud.mapRideBtn.click();
        return;
      }
      // Nothing else reaches the game while the map is up: P here used to
      // resume the ride underneath it.
      if (code !== "KeyM") return;
    }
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
      session.keys.up = true;
    }
    if (code === "ArrowDown" || code === "KeyS") {
      session.keys.down = true;
    }
    if (code === "ArrowLeft" || code === "KeyA") {
      session.keys.left = true;
    }
    if (code === "ArrowRight" || code === "KeyD") {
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
    if (code === "KeyP" || code === "Escape") {
      if (session.game.mode === "paused" && restartArmedUntil > 0) {
        restartArmedUntil = 0;
        hud.restartStageBtn.textContent = "RESTART STAGE";
      }
      togglePause(session);
      refreshRideUndo(session);
    }
    if (code === "KeyM") toggleMute();
    if (code === "Enter") {
      if (session.game.mode === "title") {
        beginPrimary();
      } else if (session.game.mode === "victory") {
        startGame(session);
      } else if (session.game.mode === "gameover") {
        returnFromWipeout(session);
        refreshRideUndo(session);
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
        refreshRideUndo(session);
      }
    }
  });

  window.addEventListener("keyup", (event) => {
    const code = event.code;
    if ((code === "Enter" || code === "Space") && holdKeyDown) {
      holdKeyDown = false;
      cancelHold(true);
    }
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
      // Touch pointers are captured by the button they start on, which stops
      // a thumb sliding onto the next pad from switching to it.
      if (node.hasPointerCapture(event.pointerId)) {
        node.releasePointerCapture(event.pointerId);
      }
      node.classList.add("pressed");
      session.touchInput = true;
      if (key === "space" && !session.keys.space) session.spacePressed = true;
      if (key === "whip" && !session.keys.whip) session.whipPressed = true;
      session.keys[key] = true;
    };
    const up = (event: PointerEvent): void => {
      event.preventDefault();
      node.classList.remove("pressed");
      session.keys[key] = false;
    };
    node.addEventListener("pointerdown", down, { passive: false });
    node.addEventListener(
      "pointerenter",
      (event: PointerEvent) => {
        if (event.buttons !== 0) down(event);
      },
      { passive: false },
    );
    node.addEventListener("pointerup", up, { passive: false });
    node.addEventListener("pointerleave", up, { passive: false });
    node.addEventListener("pointercancel", up, { passive: false });
  }

  // Keys released while the page is in the background never send a keyup.
  const releaseHeld = (): void => {
    releaseAllInput(session);
    for (const node of pads) node.classList.remove("pressed");
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      releaseHeld();
      autoPauseIfPlaying(session);
      cancelHold(true);
      persistSession(session);
    } else {
      refreshSaveFromStorage(session);
      if (session.game.mode === "title") syncTitle(session, playButton);
    }
  });

  window.addEventListener("blur", () => {
    releaseHeld();
    autoPauseIfPlaying(session);
    cancelHold(true);
  });

  window.addEventListener("pagehide", () => {
    persistSession(session);
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== SAVE_KEY) return;
    const previousTrip = session.tripId;
    refreshSaveFromStorage(session);
    if (session.tripId !== previousTrip) {
      if (session.game.mode === "playing" || session.game.mode === "paused") {
        if (session.game.mode === "playing") togglePause(session);
        hud.tabChangedOverlay.classList.remove("hidden");
      } else if (session.game.mode === "title") {
        syncTitle(session, playButton);
      }
    }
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
    if (restartArmedUntil > 0 && performance.now() > restartArmedUntil) {
      restartArmedUntil = 0;
      hud.restartStageBtn.textContent = "RESTART STAGE";
    }
    update(session, dt);
    draw(ctx, session);
    window.requestAnimationFrame(loop);
  };
  window.requestAnimationFrame(loop);
  return session;
}
