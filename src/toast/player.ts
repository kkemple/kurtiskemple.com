import { BEATS, CHAPTERS, TOTAL_DURATION } from "./storyboard";
import { renderBeat } from "./render";

let started = false;

function requireElement(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Missing #${id}`);
  }
  return element;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function formatTime(sec: number): string {
  const seconds = Math.max(0, Math.floor(sec));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder < 10 ? "0" : ""}${remainder}`;
}

function audioContextConstructor(): (new () => AudioContext) | null {
  if (typeof window.AudioContext === "function") return window.AudioContext;
  const legacy = (
    window as Window & { webkitAudioContext?: new () => AudioContext }
  ).webkitAudioContext;
  return legacy ?? null;
}

export function startToastPlayer(): void {
  if (started) return;

  const canvas = requireElement("beat-canvas");
  const vo = requireElement("vo-text");
  const hudChapter = requireElement("hud-chapter");
  const hudBeat = requireElement("hud-beat");
  const timeCurrent = requireElement("time-current");
  const timeTotal = requireElement("time-total");
  const timelineFill = requireElement("timeline-fill");
  const timelineBar = requireElement("timeline-bar");
  const timelineMarkers = requireElement("timeline-markers");
  const playButton = requireElement("btn-play");
  const chapterBar = requireElement("chapter-bar");
  const stageFrame = requireElement("stage-frame");
  const audioButton = requireElement("btn-audio");
  const voButton = requireElement("btn-vo");
  const crtButton = requireElement("btn-crt");
  const defsButton = requireElement("btn-defs");
  const closeDefsButton = requireElement("btn-close-defs");
  const defsModal = requireElement("defs-modal");

  started = true;

  const punkRiff = [
    82.41, 82.41, 98.0, 82.41, 110.0, 110.0, 123.47, 98.0, 130.81, 130.81,
    146.83, 123.47, 110.0, 98.0, 82.41, 73.42,
  ];

  let audioCtx: AudioContext | null = null;
  let synthEnabled = false;
  let synthTimer: ReturnType<typeof setInterval> | null = null;
  let synthStep = 0;
  let voEnabled = false;
  let currentBeatIdx = 0;
  let elapsedInBeat = 0;
  let isPlaying = false;
  let playbackSpeed = 1;
  let lastTimestamp: number | null = null;
  let lastChapterId = -1;

  function ensureAudioCtx(): void {
    if (audioCtx == null) {
      const Ctor = audioContextConstructor();
      if (Ctor != null) audioCtx = new Ctor();
    }
    if (audioCtx != null && audioCtx.state === "suspended") {
      void audioCtx.resume();
    }
  }

  function playNote(
    freq: number,
    duration = 0.14,
    type: OscillatorType = "sawtooth",
    vol = 0.04,
  ): void {
    if (audioCtx == null || !synthEnabled) return;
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

  function playChapterSFX(): void {
    if (!synthEnabled) return;
    ensureAudioCtx();
    playNote(523.25, 0.08, "square", 0.05);
    window.setTimeout(() => playNote(659.25, 0.12, "square", 0.05), 70);
  }

  function stopSynthLoop(): void {
    if (synthTimer != null) {
      clearInterval(synthTimer);
      synthTimer = null;
    }
  }

  function startSynthLoop(): void {
    stopSynthLoop();
    if (!synthEnabled) return;
    ensureAudioCtx();
    synthTimer = setInterval(() => {
      if (!isPlaying || !synthEnabled) return;
      const freq = punkRiff[synthStep % punkRiff.length] ?? punkRiff[0];
      if (freq == null) return;
      playNote(freq, 0.16, "sawtooth", 0.035);
      if (synthStep % 2 === 0) playNote(freq * 2, 0.08, "square", 0.015);
      synthStep += 1;
    }, 210);
  }

  function cancelSpeech(): void {
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      return;
    }
  }

  function speakBeat(text: string): void {
    if (!("speechSynthesis" in window)) return;
    cancelSpeech();
    if (!voEnabled || !isPlaying) return;
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = Math.min(1.35, Math.max(0.85, playbackSpeed * 1.02));
      utter.pitch = 1;
      window.speechSynthesis.speak(utter);
    } catch {
      return;
    }
  }

  function setChapterActive(button: HTMLButtonElement, active: boolean): void {
    button.classList.toggle("border-zinc-700", !active);
    button.classList.toggle("text-zinc-400", !active);
    button.classList.toggle("bg-[#181b28]", !active);
    button.classList.toggle("border-[#14f1d9]", active);
    button.classList.toggle("text-[#14f1d9]", active);
    button.classList.toggle("bg-[#14f1d9]/15", active);
  }

  function updateProgressUI(): void {
    const beat = BEATS[currentBeatIdx];
    if (beat == null || TOTAL_DURATION <= 0) return;
    const globalTime = Math.min(TOTAL_DURATION, beat.start + elapsedInBeat);
    timeCurrent.textContent = formatTime(globalTime);
    timelineFill.style.width = `${(globalTime / TOTAL_DURATION) * 100}%`;
  }

  function syncPlayBtn(): void {
    playButton.textContent = isPlaying ? "❚❚ PAUSE" : "▶ PLAY";
    if (isPlaying) {
      if (synthEnabled) startSynthLoop();
    } else {
      stopSynthLoop();
      cancelSpeech();
    }
  }

  function updateUIForBeat(): void {
    const beat = BEATS[currentBeatIdx];
    if (beat == null) return;
    const chapter = CHAPTERS[beat.ch];
    if (chapter == null) return;

    hudChapter.textContent = chapter.code;
    hudBeat.textContent = `BEAT ${String(beat.id).padStart(2, "0")}/47`;
    vo.textContent = `"${beat.vo}"`;
    canvas.innerHTML = renderBeat(beat.id);

    for (const button of chapterBar.querySelectorAll<HTMLButtonElement>(
      ".ch-btn",
    )) {
      setChapterActive(button, Number(button.dataset.ch) === beat.ch);
    }

    if (lastChapterId !== -1 && lastChapterId !== beat.ch) {
      playChapterSFX();
    }
    lastChapterId = beat.ch;
    speakBeat(beat.vo);
    updateProgressUI();
  }

  function jumpToBeat(idx: number, keepPlaying = false): void {
    currentBeatIdx = Math.max(0, Math.min(BEATS.length - 1, idx));
    elapsedInBeat = 0;
    isPlaying = keepPlaying;
    syncPlayBtn();
    updateUIForBeat();
  }

  function togglePlay(): void {
    const beat = BEATS[currentBeatIdx];
    if (
      beat != null &&
      currentBeatIdx === BEATS.length - 1 &&
      elapsedInBeat >= beat.dur
    ) {
      currentBeatIdx = 0;
      elapsedInBeat = 0;
    }
    isPlaying = !isPlaying;
    syncPlayBtn();
    if (isPlaying) {
      const current = BEATS[currentBeatIdx];
      if (current != null) speakBeat(current.vo);
    }
  }

  function openDefsModal(): void {
    isPlaying = false;
    syncPlayBtn();
    defsModal.classList.remove("hidden");
    defsModal.classList.add("flex");
  }

  function closeDefsModal(): void {
    defsModal.classList.add("hidden");
    defsModal.classList.remove("flex");
  }

  function buildChapterBar(): void {
    chapterBar.innerHTML = CHAPTERS.map(
      (chapter) =>
        `<button type="button" data-ch="${chapter.id}" class="ch-btn shrink-0 px-2.5 py-1.5 rounded-lg border border-zinc-700 bg-[#181b28] text-[9px] font-arcade text-zinc-400 hover:border-[#14f1d9] hover:text-white transition">${escapeHtml(chapter.label)}</button>`,
    ).join("");

    for (const button of chapterBar.querySelectorAll<HTMLButtonElement>(
      ".ch-btn",
    )) {
      button.addEventListener("click", () => {
        const chapter = CHAPTERS[Number(button.dataset.ch)];
        if (chapter == null) return;
        jumpToBeat(chapter.startBeat, isPlaying);
      });
    }

    timelineMarkers.innerHTML = BEATS.map((beat) => {
      const left =
        TOTAL_DURATION <= 0 ? 0 : (beat.start / TOTAL_DURATION) * 100;
      return `<div class="absolute top-0 bottom-0 w-px bg-white/15" style="left:${left}%"></div>`;
    }).join("");
  }

  function tick(timestamp: number): void {
    if (lastTimestamp === null) lastTimestamp = timestamp;
    const dt = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;

    if (isPlaying) {
      elapsedInBeat += dt * playbackSpeed;
      const beat = BEATS[currentBeatIdx];
      if (beat != null && elapsedInBeat >= beat.dur) {
        if (currentBeatIdx < BEATS.length - 1) {
          currentBeatIdx += 1;
          elapsedInBeat = 0;
          updateUIForBeat();
        } else {
          elapsedInBeat = beat.dur;
          isPlaying = false;
          syncPlayBtn();
        }
      }
      updateProgressUI();
    }

    requestAnimationFrame(tick);
  }

  playButton.addEventListener("click", togglePlay);
  requireElement("btn-prev").addEventListener("click", () => {
    jumpToBeat(currentBeatIdx - 1, isPlaying);
  });
  requireElement("btn-next").addEventListener("click", () => {
    jumpToBeat(currentBeatIdx + 1, isPlaying);
  });

  timelineBar.addEventListener("click", (event) => {
    if (!(event.currentTarget instanceof HTMLElement)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || TOTAL_DURATION <= 0) return;
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const targetTime = ratio * TOTAL_DURATION;
    const idx = BEATS.findIndex(
      (beat) => targetTime >= beat.start && targetTime < beat.end,
    );
    if (idx !== -1) {
      currentBeatIdx = idx;
      const beat = BEATS[idx];
      if (beat == null) return;
      elapsedInBeat = targetTime - beat.start;
      updateUIForBeat();
    }
  });

  for (const button of document.querySelectorAll<HTMLButtonElement>(
    ".speed-btn",
  )) {
    button.addEventListener("click", () => {
      const speed = Number(button.dataset.speed);
      if (!Number.isFinite(speed)) return;
      playbackSpeed = speed;
      for (const other of document.querySelectorAll(".speed-btn")) {
        other.classList.remove("active-teal");
      }
      button.classList.add("active-teal");
    });
  }

  audioButton.addEventListener("click", () => {
    synthEnabled = !synthEnabled;
    audioButton.textContent = synthEnabled ? "SYNTH: ON" : "SYNTH: OFF";
    audioButton.classList.toggle("active-orange", synthEnabled);
    if (synthEnabled && isPlaying) startSynthLoop();
    else stopSynthLoop();
  });

  voButton.addEventListener("click", () => {
    voEnabled = !voEnabled;
    voButton.textContent = voEnabled ? "VO: ON" : "VO: OFF";
    voButton.classList.toggle("active-teal", voEnabled);
    if (voEnabled && isPlaying) {
      const beat = BEATS[currentBeatIdx];
      if (beat != null) speakBeat(beat.vo);
    } else {
      cancelSpeech();
    }
  });

  crtButton.addEventListener("click", () => {
    const off = stageFrame.classList.toggle("crt-off");
    crtButton.textContent = off ? "CRT: OFF" : "CRT: ON";
    crtButton.classList.toggle("active-teal", !off);
  });

  defsButton.addEventListener("click", openDefsModal);
  closeDefsButton.addEventListener("click", closeDefsModal);
  defsModal.addEventListener("click", (event) => {
    if (event.target === defsModal) closeDefsModal();
  });

  canvas.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const action = target
      .closest("[data-toast-action]")
      ?.getAttribute("data-toast-action");
    if (action === "defs") openDefsModal();
    if (action === "replay") jumpToBeat(0, true);
  });

  window.addEventListener("keydown", (event) => {
    if (event.code === "Space") {
      event.preventDefault();
      togglePlay();
    } else if (event.code === "ArrowRight") {
      event.preventDefault();
      jumpToBeat(currentBeatIdx + 1, isPlaying);
    } else if (event.code === "ArrowLeft") {
      event.preventDefault();
      jumpToBeat(currentBeatIdx - 1, isPlaying);
    } else if (event.code === "Escape") {
      closeDefsModal();
    }
  });

  timeTotal.textContent = formatTime(TOTAL_DURATION);
  buildChapterBar();
  updateUIForBeat();
  requestAnimationFrame(tick);
}
