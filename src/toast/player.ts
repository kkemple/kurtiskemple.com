import { applyLayout, watchLayout } from "./layout";
import { renderBeat } from "./render";
import { reducedFrameT, updateScene } from "./scenes";
import {
  at,
  BEATS,
  beatById,
  buildTimeline,
  CHAPTERS,
  formatTime,
  SKIM_BEAT_IDS,
  type Beat,
} from "./storyboard";
import {
  closeTrickBook,
  initTrickBook,
  openTrickBook,
  renderCaption,
  trickBookOpen,
} from "./trickBook";
import { canonicalPath, parseLocation, type Mode } from "./urlState";

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

let started = false;

function byId(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Missing #${id}`);
  }
  return element;
}

function audioCtor(): typeof AudioContext | null {
  if (typeof window.AudioContext === "function") return window.AudioContext;
  if (typeof window.webkitAudioContext === "function") return window.webkitAudioContext;
  return null;
}

export function startToastPlayer(): void {
  if (started) return;
  started = true;

  const canvas = byId("beat-canvas");
  const vo = byId("vo-text");
  const hudChapter = byId("hud-chapter");
  const hudBeat = byId("hud-beat");
  const timeCurrent = byId("time-current");
  const timeTotal = byId("time-total");
  const timelineFill = byId("timeline-fill");
  const slider = byId("timeline-bar");
  const timelineMarkers = byId("timeline-markers");
  const playButton = byId("btn-play");
  const chapterBar = byId("chapter-bar");
  const stageFrame = byId("stage-frame");
  const audioButton = byId("btn-audio");
  const voButton = byId("btn-vo");
  const crtButton = byId("btn-crt");
  const settingsButton = byId("btn-settings");
  const popover = byId("settings-popover");
  const holdBadge = byId("hold-badge");
  const caption = byId("caption-panel");

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = (): boolean => motion.matches;
  const punkRiff = [82.41, 82.41, 98, 82.41, 110, 110, 123.47, 98, 130.81, 130.81, 146.83, 123.47, 110, 98, 82.41, 73.42];

  let audioCtx: AudioContext | null = null;
  let synthOn = false;
  let synthTimer: ReturnType<typeof setInterval> | null = null;
  let synthStep = 0;
  let voOn = false;
  let mode: Mode = "full";
  let playlist: Beat[] = buildTimeline(BEATS.map((beat) => beat.id));
  let index = 0;
  let clockT = 0;
  let anchorWall = 0;
  let anchorT = 0;
  let isPlaying = false;
  let speed = 1;
  let boundaryHold = false;
  let holdUntil = 0;
  let hoverHold = false;
  let pointerInside = false;
  let hoverTimer = 0;
  let scrubbing = false;
  let wasPlaying = false;
  let variant: "wide" | "tall" = "wide";
  let loopHandle = 0;
  let lastWrite = 0;
  let pendingTimer = 0;
  let pendingUrl = "";
  let shareTimer = 0;
  let lastAriaBeat = -1;
  let lastAriaAt = 0;
  let lastChapter = -1;
  let marked: Beat[] | null = null;
  let sliderDirty = false;
  let userScrolling = false;

  function syncReduced(): void {
    if (reduced()) document.documentElement.dataset.reduced = "1";
    else delete document.documentElement.dataset.reduced;
  }

  function current(): Beat {
    return at(playlist, index);
  }

  function playlistEnd(): number {
    return playlist.length === 0 ? 0 : at(playlist, playlist.length - 1).end;
  }

  function readClock(now: number): number {
    const beat = current();
    const durMs = (beat.dur * 1000) / Math.max(speed, 0.01);
    if (durMs <= 0) return 1;
    return Math.min(1, anchorT + (now - anchorWall) / durMs);
  }

  function anchorClock(now: number): void {
    anchorWall = now;
    anchorT = clockT;
  }

  function sceneLayout(): "wide" | "tall" {
    return variant;
  }

  function sceneTime(): number {
    return reduced() ? reducedFrameT(current().slug) : clockT;
  }

  function paintScene(): void {
    const beat = current();
    const root = canvas.querySelector(".scene");
    if (!(root instanceof HTMLElement)) return;
    updateScene(root, beat, sceneTime(), { layout: sceneLayout(), reduced: reduced() });
    if (reduced()) {
      canvas.querySelectorAll("svg").forEach((node) => {
        if (node instanceof SVGSVGElement) node.pauseAnimations();
      });
    }
  }

  function ensureMarkers(): void {
    if (marked === playlist) return;
    marked = playlist;
    const total = playlistEnd();
    timelineMarkers.innerHTML = playlist
      .map((beat, beatIndex) => {
        const left = total === 0 ? 0 : (beat.start / total) * 100;
        const chapterStart = beatIndex === 0 || at(playlist, beatIndex - 1).ch !== beat.ch;
        return `<span class="${chapterStart ? "tick tick-chapter" : "tick"}" style="left:${left}%"></span>`;
      })
      .join("");
  }

  function updateAria(force: boolean): void {
    const now = performance.now();
    const beat = current();
    if (!force && beat.id === lastAriaBeat && now - lastAriaAt < 500) return;
    lastAriaBeat = beat.id;
    lastAriaAt = now;
    const total = playlistEnd();
    const elapsed = beat.start + clockT * beat.dur;
    slider.setAttribute("aria-valuemax", String(Math.floor(total)));
    slider.setAttribute("aria-valuenow", String(Math.floor(elapsed)));
    const chapter = at(CHAPTERS, beat.ch);
    const clock = `${formatTime(elapsed)} of ${formatTime(total)}`;
    const text =
      mode === "skim"
        ? `Skim beat ${index + 1} of ${playlist.length}, ${chapter.phrase}, ${clock}`
        : `Beat ${beat.id} of ${BEATS.length}, ${chapter.phrase}, ${clock}`;
    slider.setAttribute("aria-valuetext", text);
  }

  function updateTimeline(forceAria: boolean): void {
    const beat = current();
    const elapsed = Math.min(playlistEnd(), beat.start + clockT * beat.dur);
    timeCurrent.textContent = formatTime(elapsed);
    timeTotal.textContent = formatTime(playlistEnd());
    const total = playlistEnd();
    timelineFill.style.width = `${total === 0 ? 0 : (elapsed / total) * 100}%`;
    ensureMarkers();
    updateAria(forceAria);
  }

  function playName(): string {
    const beat = current();
    if (mode === "skim") return `Play from skim beat ${index + 1} of ${playlist.length}`;
    return `Play from beat ${beat.id} of ${BEATS.length}`;
  }

  function syncPlayLabel(): void {
    const atEnd = !isPlaying && index === playlist.length - 1 && clockT >= 0.999;
    if (atEnd) {
      playButton.textContent = "REPLAY";
      playButton.setAttribute("aria-label", mode === "skim" ? "Replay from the first skim beat" : "Replay from beat 1");
      return;
    }
    if (isPlaying) {
      playButton.textContent = "PAUSE";
      playButton.setAttribute("aria-label", "Pause");
      return;
    }
    playButton.textContent = clockT > 0.001 ? "RESUME" : "PLAY";
    playButton.setAttribute("aria-label", playName());
  }

  function chapterHasSkim(chapterId: number): boolean {
    return SKIM_BEAT_IDS.some((id) => beatById(id).ch === chapterId);
  }

  function updateFades(): void {
    const max = chapterBar.scrollWidth - chapterBar.clientWidth;
    chapterBar.style.setProperty("--fade-l", chapterBar.scrollLeft > 2 ? "24px" : "0px");
    chapterBar.style.setProperty("--fade-r", max > 2 && chapterBar.scrollLeft < max - 2 ? "24px" : "0px");
  }

  function scrollChip(): void {
    if (userScrolling) return;
    const chip = chapterBar.querySelector<HTMLElement>('[aria-current="step"]');
    if (!chip) return;
    const left = chip.offsetLeft - (chapterBar.clientWidth - chip.offsetWidth) / 2;
    chapterBar.scrollTo({
      left: Math.max(0, left),
      behavior: reduced() ? "auto" : "smooth",
    });
  }

  function syncChapters(): void {
    const beat = current();
    for (const button of chapterBar.querySelectorAll<HTMLButtonElement>(".ch-btn")) {
      const chapterId = Number(button.dataset.ch);
      const chapter = at(CHAPTERS, chapterId);
      const base = chapterId === 0 ? "Title" : `Chapter ${chapterId} of 9: ${chapter.name}`;
      const skipped = mode === "skim" && !chapterHasSkim(chapterId);
      button.classList.toggle("is-past", chapterId < beat.ch);
      if (chapterId === beat.ch) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      if (skipped) button.dataset.skipped = "true";
      else delete button.dataset.skipped;
      button.setAttribute("aria-label", skipped ? `${base}, not in skim` : base);
      button.title = base;
    }
    if (beat.ch !== lastChapter) {
      lastChapter = beat.ch;
      scrollChip();
    }
    updateFades();
  }

  function syncHud(): void {
    const beat = current();
    hudChapter.textContent = at(CHAPTERS, beat.ch).code;
    if (mode === "skim") {
      hudBeat.textContent = `SKIM ${String(index + 1).padStart(2, "0")}/${playlist.length} · BEAT ${beat.id}`;
    } else {
      hudBeat.textContent = `BEAT ${beat.id}/${BEATS.length}`;
    }
  }

  function syncRadios(): void {
    for (const button of byId("mode-group").querySelectorAll<HTMLButtonElement>('[role="radio"]')) {
      const on = button.dataset.mode === mode;
      button.setAttribute("aria-checked", on ? "true" : "false");
      button.tabIndex = on ? 0 : -1;
    }
    for (const button of byId("speed-group").querySelectorAll<HTMLButtonElement>('[role="radio"]')) {
      const on = Number(button.dataset.speed) === speed;
      button.setAttribute("aria-checked", on ? "true" : "false");
      button.tabIndex = on ? 0 : -1;
    }
  }

  function mountBeat(speakNow: boolean): void {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.classList.contains("term-pill")) playButton.focus();
    const beat = current();
    canvas.innerHTML = renderBeat(beat.id, { layout: variant, reduced: reduced() });
    if (beat.vo) vo.innerHTML = renderCaption(beat.vo, beat.pills);
    else vo.replaceChildren();
    vo.setAttribute("aria-live", voOn ? "off" : "polite");
    paintScene();
    syncHud();
    syncChapters();
    syncPlayLabel();
    updateTimeline(true);
    if (speakNow && isPlaying && voOn && beat.vo) speak(beat.vo);
  }

  function writeUrl(kind: "push" | "replace", force = false): void {
    const url = canonicalPath(mode, current().id, location);
    if (kind === "push" || force) {
      if (pendingTimer) {
        window.clearTimeout(pendingTimer);
        pendingTimer = 0;
      }
      if (kind === "push") history.pushState(null, "", url);
      else history.replaceState(null, "", url);
      lastWrite = performance.now();
      return;
    }
    pendingUrl = url;
    const wait = 250 - (performance.now() - lastWrite);
    if (wait <= 0) {
      history.replaceState(null, "", url);
      lastWrite = performance.now();
      return;
    }
    if (pendingTimer) return;
    pendingTimer = window.setTimeout(() => {
      pendingTimer = 0;
      history.replaceState(null, "", pendingUrl);
      lastWrite = performance.now();
    }, wait);
  }

  function stopLoop(): void {
    if (loopHandle) {
      cancelAnimationFrame(loopHandle);
      loopHandle = 0;
    }
  }

  function schedule(): void {
    if (loopHandle) return;
    loopHandle = requestAnimationFrame(frame);
  }

  function looping(): boolean {
    return isPlaying || scrubbing || hoverHold || boundaryHold;
  }

  function frame(now: number): void {
    loopHandle = 0;
    if (!looping()) return;
    if (boundaryHold) {
      if (now >= holdUntil) {
        boundaryHold = false;
        anchorClock(now);
      } else {
        schedule();
        return;
      }
    }
    if (hoverHold || scrubbing || !isPlaying) {
      schedule();
      return;
    }
    const next = readClock(now);
    if (next >= 1) {
      clockT = 1;
      completeBeat(now);
      if (looping()) schedule();
      return;
    }
    clockT = next;
    paintScene();
    updateTimeline(false);
    syncPlayLabel();
    schedule();
  }

  function completeBeat(now: number): void {
    if (index >= playlist.length - 1) {
      isPlaying = false;
      clockT = 1;
      boundaryHold = false;
      stopSynth();
      cancelSpeech();
      syncPlayLabel();
      updateTimeline(true);
      return;
    }
    const previous = current();
    index += 1;
    const next = current();
    clockT = 0;
    const boundary = next.ch !== previous.ch || (mode === "skim" && next.id !== previous.id + 1);
    mountBeat(true);
    writeUrl("replace");
    if (boundary) {
      boundaryHold = true;
      holdUntil = now + 500;
      anchorT = 0;
      anchorWall = now;
    } else {
      anchorClock(now);
    }
  }

  function hardPause(): void {
    if (isPlaying) clockT = Math.min(clockT, readClock(performance.now()));
    isPlaying = false;
    boundaryHold = false;
    hoverHold = false;
    holdBadge.hidden = true;
    cancelSpeech();
    stopSynth();
    stopLoop();
    syncPlayLabel();
  }

  function goIndex(next: number, history: "push" | "replace" | "none", keepPlaying = isPlaying): void {
    index = Math.max(0, Math.min(playlist.length - 1, next));
    clockT = 0;
    boundaryHold = false;
    hoverHold = false;
    holdBadge.hidden = true;
    isPlaying = keepPlaying;
    mountBeat(keepPlaying);
    if (isPlaying) {
      anchorClock(performance.now());
      if (synthOn) startSynth();
      schedule();
    } else {
      cancelSpeech();
      stopSynth();
      stopLoop();
    }
    if (history !== "none") writeUrl(history);
  }

  function replay(): void {
    hardPause();
    const id = mode === "skim" ? SKIM_BEAT_IDS[0] : BEATS[0].id;
    index = Math.max(0, playlist.findIndex((beat) => beat.id === id));
    clockT = 0;
    mountBeat(false);
    writeUrl("push");
    playButton.focus();
  }

  function togglePlay(): void {
    const atEnd = !isPlaying && index === playlist.length - 1 && clockT >= 0.999;
    if (atEnd) {
      replay();
      return;
    }
    if (isPlaying) {
      clockT = readClock(performance.now());
      hardPause();
      return;
    }
    isPlaying = true;
    hoverHold = false;
    holdBadge.hidden = true;
    anchorClock(performance.now());
    if (synthOn) startSynth();
    const beat = current();
    if (voOn && beat.vo) speak(beat.vo);
    syncPlayLabel();
    schedule();
  }

  function setMode(next: Mode): void {
    if (next === mode) return;
    const currentId = current().id;
    hardPause();
    let target = currentId;
    if (next === "skim" && !(SKIM_BEAT_IDS as readonly number[]).includes(currentId)) {
      target = SKIM_BEAT_IDS.find((id) => id >= currentId) ?? at(SKIM_BEAT_IDS, SKIM_BEAT_IDS.length - 1);
    }
    mode = next;
    playlist = buildTimeline(next === "skim" ? SKIM_BEAT_IDS : BEATS.map((beat) => beat.id));
    marked = null;
    index = Math.max(0, playlist.findIndex((beat) => beat.id === target));
    clockT = 0;
    mountBeat(false);
    syncRadios();
    writeUrl("push");
  }

  function jumpChapter(chapterId: number): void {
    const chapter = at(CHAPTERS, chapterId);
    const wasPlaying = isPlaying;
    hardPause();
    if (mode === "skim" && !chapterHasSkim(chapterId)) {
      mode = "full";
      playlist = buildTimeline(BEATS.map((beat) => beat.id));
      marked = null;
      index = chapter.startBeat;
    } else if (mode === "skim") {
      const id = SKIM_BEAT_IDS.find((beatId) => beatById(beatId).ch === chapterId);
      index = Math.max(0, playlist.findIndex((beat) => beat.id === id));
    } else {
      index = chapter.startBeat;
    }
    clockT = 0;
    isPlaying = false;
    mountBeat(false);
    syncRadios();
    writeUrl("push");
    if (wasPlaying) syncPlayLabel();
  }

  function adjacentChapter(dir: number): void {
    const chapter = current().ch;
    if (dir > 0) {
      const found = playlist.findIndex((beat, beatIndex) => beatIndex > index && beat.ch !== chapter);
      if (found >= 0) goIndex(found, "none");
      return;
    }
    let found = 0;
    for (let beatIndex = index; beatIndex >= 0; beatIndex -= 1) {
      if (at(playlist, beatIndex).ch !== chapter) {
        const id = at(playlist, beatIndex).ch;
        let cursor = beatIndex;
        while (cursor > 0 && at(playlist, cursor - 1).ch === id) cursor -= 1;
        found = cursor;
        break;
      }
    }
    goIndex(found, "none");
  }

  function seekTime(time: number): void {
    const total = playlistEnd();
    const clamped = Math.min(Math.max(time, 0), Math.max(total - 0.001, 0));
    let cursor = 0;
    for (let beatIndex = 0; beatIndex < playlist.length; beatIndex += 1) {
      const beat = at(playlist, beatIndex);
      if (clamped < cursor + beat.dur || beatIndex === playlist.length - 1) {
        const local = Math.min(Math.max(clamped - cursor, 0), beat.dur);
        const ratio = beat.dur === 0 || beat.dur - local <= 0.2 ? 1 : local / beat.dur;
        const changed = beatIndex !== index;
        index = beatIndex;
        clockT = ratio;
        if (changed) mountBeat(false);
        else paintScene();
        updateTimeline(changed);
        syncPlayLabel();
        return;
      }
      cursor += beat.dur;
    }
  }

  function timeFromPointer(clientX: number): number {
    const rect = slider.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return ratio * playlistEnd();
  }

  function rebuildPlaylist(next: Mode, beatId: number): void {
    mode = next;
    playlist = buildTimeline(next === "skim" ? SKIM_BEAT_IDS : BEATS.map((beat) => beat.id));
    marked = null;
    index = Math.max(0, playlist.findIndex((beat) => beat.id === beatId));
    clockT = 0;
  }

  function applyNav(beatId: number, next: Mode): void {
    hardPause();
    rebuildPlaylist(next, beatId);
    mountBeat(false);
    syncRadios();
  }

  function readNav(): void {
    const nav = parseLocation(location, BEATS, SKIM_BEAT_IDS, CHAPTERS);
    const rawSkim = new URLSearchParams(location.search).get("mode") === "skim";
    applyNav(nav.beatId, nav.mode);
    if (nav.invalid) {
      history.replaceState(null, "", `${location.pathname}${location.search}`);
    } else if (rawSkim && nav.mode === "full") {
      history.replaceState(null, "", canonicalPath(nav.mode, nav.beatId, location));
    }
  }

  function ensureAudio(): void {
    if (audioCtx == null) {
      const Ctor = audioCtor();
      if (Ctor != null) audioCtx = new Ctor();
    }
    if (audioCtx != null && audioCtx.state === "suspended") void audioCtx.resume();
  }

  function playNote(freq: number, duration = 0.14, type: OscillatorType = "sawtooth", vol = 0.04): void {
    if (audioCtx == null || !synthOn) return;
    const ctx = audioCtx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  function stopSynth(): void {
    if (synthTimer != null) {
      clearInterval(synthTimer);
      synthTimer = null;
    }
  }

  function startSynth(): void {
    stopSynth();
    if (!synthOn || !isPlaying) return;
    ensureAudio();
    synthTimer = setInterval(() => {
      if (!isPlaying || !synthOn || hoverHold || boundaryHold) return;
      const freq = at(punkRiff, synthStep % punkRiff.length);
      playNote(freq, 0.16, "sawtooth", 0.035);
      if (synthStep % 2 === 0) playNote(freq * 2, 0.08, "square", 0.015);
      synthStep += 1;
    }, 210);
  }

  function cancelSpeech(): void {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
  }

  function speak(text: string): void {
    if (!("speechSynthesis" in window) || !voOn || !isPlaying) return;
    cancelSpeech();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = Math.min(1.35, Math.max(0.85, speed * 1.02));
    utter.pitch = 1;
    window.speechSynthesis.speak(utter);
  }

  function setPressed(button: HTMLElement, on: boolean): void {
    button.setAttribute("aria-pressed", on ? "true" : "false");
    const state = button.querySelector(".ctrl-state");
    if (state) state.textContent = on ? "ON" : "OFF";
  }

  function defaultCrt(): boolean {
    let stored = "";
    try {
      stored = sessionStorage.getItem("toaster:crt") ?? "";
    } catch {
      stored = "";
    }
    if (stored === "on") return true;
    if (stored === "off") return false;
    if (window.matchMedia("(max-width: 767px)").matches) return false;
    if (reduced()) return false;
    return true;
  }

  function applyCrt(on: boolean, persist: boolean): void {
    stageFrame.classList.toggle("crt-off", !on);
    document.documentElement.dataset.crt = on ? "on" : "off";
    setPressed(crtButton, on);
    if (!persist) return;
    try {
      sessionStorage.setItem("toaster:crt", on ? "on" : "off");
    } catch {
      return;
    }
  }

  function settingsOpen(): boolean {
    return !popover.hidden;
  }

  function closeSettings(restore: boolean): void {
    if (popover.hidden) return;
    popover.hidden = true;
    settingsButton.setAttribute("aria-expanded", "false");
    if (restore) settingsButton.focus();
  }

  function openSettings(): void {
    popover.hidden = false;
    settingsButton.setAttribute("aria-expanded", "true");
    const first = popover.querySelector<HTMLElement>("button, [role='radio']");
    first?.focus();
  }

  function measureVariant(): "wide" | "tall" {
    const rect = canvas.getBoundingClientRect();
    const ratio = rect.height > 1 ? rect.width / rect.height : window.innerWidth / Math.max(window.innerHeight, 1);
    return ratio >= 1.2 ? "wide" : "tall";
  }

  function releaseHold(): void {
    window.clearTimeout(hoverTimer);
    hoverTimer = window.setTimeout(() => {
      const active = document.activeElement;
      const pillFocused = active instanceof HTMLElement && active.classList.contains("term-pill") && vo.contains(active);
      if (pointerInside || pillFocused) return;
      hoverHold = false;
      holdBadge.hidden = true;
      if (isPlaying) anchorClock(performance.now());
    }, 300);
  }

  function showHold(): void {
    if (!isPlaying) return;
    window.clearTimeout(hoverTimer);
    clockT = readClock(performance.now());
    hoverHold = true;
    holdBadge.hidden = false;
    schedule();
  }

  async function doShare(): Promise<void> {
    const url = new URL(location.href);
    if (mode === "skim") url.searchParams.set("mode", "skim");
    else url.searchParams.delete("mode");
    url.hash = `beat=${current().id}`;
    const text = url.toString();
    const status = canvas.querySelector("#share-status");
    const input = canvas.querySelector("#share-url");
    window.clearTimeout(shareTimer);
    try {
      await navigator.clipboard.writeText(text);
      if (status instanceof HTMLElement) {
        status.textContent = "Copied link";
        status.classList.add("is-on");
        shareTimer = window.setTimeout(() => {
          status.textContent = "";
          status.classList.remove("is-on");
        }, 2000);
      }
    } catch {
      if (input instanceof HTMLInputElement) {
        input.hidden = false;
        input.value = text;
        input.focus();
        input.select();
      }
      if (status instanceof HTMLElement) {
        status.textContent = "Select and copy";
        status.classList.add("is-on");
      }
    }
  }

  function bindRadios(group: HTMLElement, onSelect: (button: HTMLButtonElement) => void): void {
    const buttons = (): HTMLButtonElement[] => [...group.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    group.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest('[role="radio"]');
      if (!(button instanceof HTMLButtonElement) || !group.contains(button)) return;
      for (const item of buttons()) {
        const on = item === button;
        item.setAttribute("aria-checked", on ? "true" : "false");
        item.tabIndex = on ? 0 : -1;
      }
      onSelect(button);
    });
    group.addEventListener("keydown", (event) => {
      const items = buttons();
      const currentIndex = items.findIndex((item) => item.getAttribute("aria-checked") === "true");
      const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
      const back = event.key === "ArrowLeft" || event.key === "ArrowUp";
      if (!forward && !back) return;
      event.preventDefault();
      event.stopPropagation();
      const dir = forward ? 1 : -1;
      const next = items[(currentIndex + dir + items.length) % items.length];
      if (!next) return;
      next.focus();
      next.click();
    });
  }

  syncReduced();
  applyLayout();
  variant = measureVariant();
  applyCrt(defaultCrt(), false);

  initTrickBook({
    beforeOpen: () => {
      hardPause();
    },
    reduced,
  });

  playButton.addEventListener("click", togglePlay);
  byId("btn-prev").addEventListener("click", () => {
    goIndex(index - 1, "replace");
  });
  byId("btn-next").addEventListener("click", () => {
    goIndex(index + 1, "replace");
  });

  for (const button of chapterBar.querySelectorAll<HTMLButtonElement>(".ch-btn")) {
    button.addEventListener("click", () => {
      jumpChapter(Number(button.dataset.ch));
    });
  }

  bindRadios(byId("mode-group"), (button) => {
    setMode(button.dataset.mode === "skim" ? "skim" : "full");
  });
  bindRadios(byId("speed-group"), (button) => {
    const next = Number(button.dataset.speed);
    if (!Number.isFinite(next)) return;
    speed = next;
    if (isPlaying) anchorClock(performance.now());
  });

  audioButton.addEventListener("click", () => {
    synthOn = !synthOn;
    setPressed(audioButton, synthOn);
    if (synthOn && isPlaying) startSynth();
    else stopSynth();
  });
  voButton.addEventListener("click", () => {
    voOn = !voOn;
    setPressed(voButton, voOn);
    vo.setAttribute("aria-live", voOn ? "off" : "polite");
    if (voOn && isPlaying && current().vo) speak(current().vo ?? "");
    else cancelSpeech();
  });
  crtButton.addEventListener("click", () => {
    const on = crtButton.getAttribute("aria-pressed") !== "true";
    applyCrt(on, true);
  });

  settingsButton.addEventListener("click", () => {
    if (popover.hidden) openSettings();
    else closeSettings(true);
  });
  document.addEventListener("pointerdown", (event) => {
    if (popover.hidden) return;
    const target = event.target;
    if (!(target instanceof Node)) return;
    if (popover.contains(target) || settingsButton.contains(target)) return;
    closeSettings(false);
  });
  popover.addEventListener("focusout", (event) => {
    const next = event.relatedTarget;
    if (next instanceof Node && (popover.contains(next) || next === settingsButton)) return;
    window.setTimeout(() => {
      const active = document.activeElement;
      if (active instanceof Node && (popover.contains(active) || active === settingsButton)) return;
      closeSettings(false);
    }, 0);
  });

  slider.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    scrubbing = true;
    wasPlaying = isPlaying;
    if (isPlaying) clockT = readClock(performance.now());
    isPlaying = false;
    boundaryHold = false;
    cancelSpeech();
    stopSynth();
    slider.setPointerCapture(event.pointerId);
    seekTime(timeFromPointer(event.clientX));
    schedule();
  });
  slider.addEventListener("pointermove", (event) => {
    if (!scrubbing) return;
    seekTime(timeFromPointer(event.clientX));
  });
  const endScrub = (event: PointerEvent): void => {
    if (!scrubbing) return;
    scrubbing = false;
    seekTime(timeFromPointer(event.clientX));
    writeUrl("replace");
    if (wasPlaying) {
      isPlaying = true;
      anchorClock(performance.now());
      if (synthOn) startSynth();
      if (voOn && current().vo) speak(current().vo ?? "");
      schedule();
    } else {
      stopLoop();
    }
    syncPlayLabel();
  };
  slider.addEventListener("pointerup", endScrub);
  slider.addEventListener("pointercancel", endScrub);

  const sliderKeys = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"]);
  slider.addEventListener("keydown", (event) => {
    if (!sliderKeys.has(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Home") goIndex(0, "none");
    else if (event.key === "End") goIndex(playlist.length - 1, "none");
    else if (event.key === "ArrowRight" || event.key === "ArrowUp") goIndex(index + 1, "none");
    else if (event.key === "ArrowLeft" || event.key === "ArrowDown") goIndex(index - 1, "none");
    else if (event.key === "PageDown") adjacentChapter(1);
    else if (event.key === "PageUp") adjacentChapter(-1);
    sliderDirty = true;
  });
  slider.addEventListener("keyup", (event) => {
    if (!sliderKeys.has(event.key) || !sliderDirty) return;
    sliderDirty = false;
    writeUrl("replace");
  });

  canvas.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest("#btn-share")) {
      void doShare();
      return;
    }
    const actionHost = target.closest("[data-toast-action]");
    const action = actionHost?.getAttribute("data-toast-action");
    if (action === "replay") replay();
    if (action === "defs" && actionHost instanceof HTMLElement) {
      hardPause();
      openTrickBook({ trigger: actionHost });
    }
  });

  caption.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    pointerInside = true;
    showHold();
  });
  caption.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse") return;
    pointerInside = false;
    if (hoverHold) releaseHold();
  });
  vo.addEventListener("focusin", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.classList.contains("term-pill")) return;
    showHold();
  });
  vo.addEventListener("focusout", () => {
    if (hoverHold) releaseHold();
  });

  chapterBar.addEventListener("pointerdown", () => {
    userScrolling = true;
  });
  chapterBar.addEventListener("pointerup", () => {
    window.setTimeout(() => {
      userScrolling = false;
    }, 150);
  });
  chapterBar.addEventListener("pointercancel", () => {
    window.setTimeout(() => {
      userScrolling = false;
    }, 150);
  });
  chapterBar.addEventListener(
    "scroll",
    () => {
      requestAnimationFrame(updateFades);
    },
    { passive: true },
  );

  window.addEventListener("keyup", (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft" || event.key === "Home" || event.key === "End") {
      if (trickBookOpen() || settingsOpen()) return;
      writeUrl("replace", true);
    }
  });

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (trickBookOpen()) {
      if (event.key === "Escape") {
        event.stopPropagation();
        closeTrickBook();
      }
      return;
    }
    if (event.key === "Escape" && settingsOpen()) {
      closeSettings(true);
      return;
    }
    if (settingsOpen() && popover.contains(target)) return;
    const inInteractive = target.closest(
      'button, a[href], input, select, textarea, summary, [role="slider"], [role="radio"], [role="tab"], [role="dialog"], [contenteditable="true"]',
    );
    const inArrowScope = target.closest(
      '[role="slider"], [role="radiogroup"], [role="dialog"], input, select, textarea, [contenteditable="true"]',
    );
    if (event.key === " " || event.key === "Spacebar") {
      if (inInteractive) return;
      event.preventDefault();
      togglePlay();
      return;
    }
    if (event.key === "ArrowRight") {
      if (inArrowScope) return;
      event.preventDefault();
      goIndex(index + 1, "replace");
      return;
    }
    if (event.key === "ArrowLeft") {
      if (inArrowScope) return;
      event.preventDefault();
      goIndex(index - 1, "replace");
      return;
    }
    if (event.key === "Home") {
      if (inArrowScope) return;
      event.preventDefault();
      goIndex(0, "replace");
      return;
    }
    if (event.key === "End") {
      if (inArrowScope) return;
      event.preventDefault();
      goIndex(playlist.length - 1, "replace");
    }
  });

  window.addEventListener("popstate", () => {
    readNav();
  });
  window.addEventListener("hashchange", () => {
    readNav();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return;
    if (isPlaying) clockT = readClock(performance.now());
    hardPause();
  });
  motion.addEventListener("change", () => {
    syncReduced();
    let stored = "";
    try {
      stored = sessionStorage.getItem("toaster:crt") ?? "";
    } catch {
      stored = "";
    }
    if (stored !== "on" && stored !== "off") applyCrt(defaultCrt(), false);
    mountBeat(false);
  });

  watchLayout(() => {
    if (settingsOpen() && document.documentElement.dataset.compact !== "1") closeSettings(false);
    let stored = "";
    try {
      stored = sessionStorage.getItem("toaster:crt") ?? "";
    } catch {
      stored = "";
    }
    if (stored !== "on" && stored !== "off") applyCrt(defaultCrt(), false);
    const next = measureVariant();
    if (next !== variant) {
      variant = next;
      mountBeat(false);
    }
    updateFades();
  });

  const observer = new ResizeObserver(() => {
    const next = measureVariant();
    if (canvas.getBoundingClientRect().width <= 0 || next === variant) return;
    variant = next;
    mountBeat(false);
  });
  observer.observe(canvas);

  readNav();
  updateFades();
}
