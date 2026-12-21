/**
 * The transport every live experiment shares: it draws an Instrument onto a
 * canvas, plays its sound, and keeps the picture on the audio clock through
 * seeks and rate changes. React reads its state (./components/stage.tsx).
 */
import { download, type Pen } from "./draw";

export interface Instrument {
  /** Measured in octaves, seconds, turns or brush strokes. */
  position: number;
  end: number;
  rate: number;
  loop: boolean;
  volume?: number;
  sound?: (sampleRate: number) => Float32Array;
  seekText?: () => string;
  /** Draws the current position and returns the line under the picture. */
  draw: (ctx: Pen, moving: boolean) => string;
}

export interface StageState {
  /** False on the server and until the canvas has its first frame. */
  ready: boolean;
  playing: boolean;
  /** A one-shot instrument stopped at its end: the button offers a replay. */
  replay: boolean;
  meter: string;
  position: number;
  end: number;
  seekText: string;
  error: string;
}

export const idle: StageState = {
  ready: false,
  playing: false,
  replay: false,
  meter: "",
  position: 0,
  end: 1,
  seekText: "",
  error: "",
};

export class Player {
  private state = idle;
  private listeners = new Set<() => void>();
  private ctx: Pen;
  private playing = false;
  private replay = false;
  private error = "";
  private disposed = false;
  private frame = 0;
  private lastDraw = 0;
  private started = 0;
  private origin = 0;
  private token = 0;
  private audio?: AudioContext;
  private voice?: AudioBufferSourceNode;
  private level?: GainNode;
  private unwatch: () => void;

  constructor(
    private canvas: HTMLCanvasElement,
    private model: Instrument,
    private fps = 60,
  ) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.unwatch = watchVisibility(canvas, () => this.pause());
    this.render();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  getState = () => this.state;

  private render() {
    const m = this.model;
    const meter = m.draw(this.ctx, this.playing);
    this.state = {
      ready: true,
      playing: this.playing,
      replay: this.replay,
      meter,
      position: m.position,
      end: m.end,
      seekText: m.seekText?.() ?? "",
      error: this.error,
    };
    this.listeners.forEach((l) => l());
  }

  private now() {
    return this.audio?.currentTime ?? performance.now() / 1000;
  }

  private tick = (ms: number) => {
    if (!this.playing) return;
    const m = this.model;
    const pos = this.origin + (this.now() - this.started) * m.rate;
    m.position = m.loop ? pos % m.end : Math.min(pos, m.end);
    if (!m.loop && m.position >= m.end) return this.pause();
    if (ms - this.lastDraw >= 1000 / this.fps - 1) {
      this.render();
      this.lastDraw = ms;
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  private silence() {
    const { voice, audio, level } = this;
    if (!voice || !audio || !level) return;
    level.gain.cancelScheduledValues(audio.currentTime);
    level.gain.setTargetAtTime(0, audio.currentTime, 0.005);
    voice.stop(audio.currentTime + 0.04);
    this.voice = this.level = undefined;
  }

  // The animation follows the audio clock, including after seeks and rate changes.
  private startAtPosition() {
    this.silence();
    const { audio, model: m } = this;
    if (audio && m.sound) {
      const pcm = m.sound(audio.sampleRate);
      const buffer = audio.createBuffer(1, pcm.length, audio.sampleRate);
      buffer.getChannelData(0).set(pcm);
      const voice = (this.voice = audio.createBufferSource());
      voice.buffer = buffer;
      voice.loop = true;
      const level = (this.level = audio.createGain());
      level.gain.value = 0;
      voice.connect(level).connect(audio.destination);
      level.gain.setTargetAtTime(m.volume ?? 1, audio.currentTime, 0.009);
      voice.start(0, (m.position / m.rate) % buffer.duration);
    }
    this.origin = m.position;
    this.started = this.now();
  }

  /** Redraw after the instrument changed. resync restarts the sound where the picture is. */
  change(resync = false) {
    if (this.disposed) return;
    if (!this.playing) this.replay = false;
    if (this.playing && resync) this.startAtPosition();
    if (this.audio && this.level) this.level.gain.setTargetAtTime(this.model.volume ?? 1, this.audio.currentTime, 0.01);
    this.render();
  }

  pause() {
    this.token++;
    const was = this.playing;
    this.playing = false;
    cancelAnimationFrame(this.frame);
    this.silence();
    const m = this.model;
    this.replay = !m.loop && m.position === m.end;
    if (!this.disposed && (was || this.state.playing !== this.playing)) this.render();
  }

  async toggle() {
    if (this.playing) return this.pause();
    const attempt = ++this.token;
    const m = this.model;
    this.error = "";
    try {
      if (m.sound) {
        this.audio ??= new AudioContext();
        await this.audio.resume();
      }
      if (attempt !== this.token || this.disposed || document.hidden) return;
      if (m.position >= m.end) m.position = 0;
      this.startAtPosition();
      this.playing = true;
      this.render();
      this.frame = requestAnimationFrame(this.tick);
    } catch {
      this.pause();
      this.error = m.sound
        ? "Audio couldn’t start. Check your browser’s sound permissions and try again."
        : "Animation couldn’t start. Reload the page to try again.";
      this.render();
    }
  }

  seek(position: number) {
    if (this.playing) this.pause();
    this.model.position = position;
    this.change();
  }

  /** Stop, put the instrument back as it started, and redraw. */
  reset(apply: () => void) {
    this.pause();
    apply();
    this.change();
  }

  /** Save the picture. A full-density print, even mid-animation. */
  save(name: string) {
    if (this.playing) this.model.draw(this.ctx, false);
    download(this.canvas.toDataURL("image/png"), name + ".png");
  }

  dispose() {
    this.pause();
    this.disposed = true;
    this.unwatch();
    void this.audio?.close();
  }
}

/**
 * Stop when the experiment can no longer be seen: the tab is hidden, its
 * window is closed or behind another, or the desktop moved another view into
 * the window. A view the desktop keeps for later stays mounted, so React's
 * own unmount never comes.
 */
function watchVisibility(el: HTMLElement, stop: () => void) {
  const win = el.closest(".win");
  const content = el.closest(".content");
  const check = () => {
    if (document.hidden || !el.isConnected || win?.hasAttribute("hidden") || (win && !win.classList.contains("active"))) stop();
  };
  const observer = new MutationObserver(check);
  if (win) observer.observe(win, { attributes: true, attributeFilter: ["hidden", "class"] });
  if (content) observer.observe(content, { childList: true });
  document.addEventListener("visibilitychange", check);
  addEventListener("pagehide", stop);
  return () => {
    observer.disconnect();
    document.removeEventListener("visibilitychange", check);
    removeEventListener("pagehide", stop);
  };
}
