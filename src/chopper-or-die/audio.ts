import { STAGE_SEMITONE_OFFSETS } from "./route";

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

const BASS: readonly number[] = [
  130.8, 130.8, 130.8, 146.8, 196.0, 196.0, 196.0, 174.6, 220.0, 220.0,
  220.0, 196.0, 174.6, 174.6, 196.0, 146.8,
];

const LEAD: readonly number[] = [
  523.2, 659.2, 523.2, 784.0, 784.0, 659.2, 587.3, 523.2, 440.0, 523.2,
  659.2, 523.2, 698.5, 659.2, 587.3, 0,
];

if (BASS.length !== LEAD.length || BASS.length === 0) {
  throw new Error("Punk riff bass and lead must be the same non-empty length");
}

function audioContextConstructor(): typeof AudioContext | null {
  if (typeof window.AudioContext === "function") return window.AudioContext;
  if (typeof window.webkitAudioContext === "function") {
    return window.webkitAudioContext;
  }
  return null;
}

export class SoundEngine {
  muted = false;
  private stageIndex = 0;
  private ctx: AudioContext | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineLfo: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private musicInterval: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private isPlaying: (() => boolean) | null = null;

  bindPlaying(isPlaying: () => boolean): void {
    this.isPlaying = isPlaying;
  }

  setStageIndex(index: number): void {
    this.stageIndex = index;
  }

  unlock(): void {
    if (this.ctx == null) {
      const Ctor = audioContextConstructor();
      if (Ctor == null) return;
      const ctx = new Ctor();
      this.ctx = ctx;
      this.setupEngine(ctx);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    this.startMusicLoop();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    const ctx = this.ctx;
    const gain = this.engineGain;
    if (ctx == null || gain == null) return;
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
  }

  updateEngine(speedRatio: number, active: boolean, revving: boolean): void {
    const ctx = this.ctx;
    const gain = this.engineGain;
    const osc1 = this.engineOsc1;
    const osc2 = this.engineOsc2;
    const lfo = this.engineLfo;
    if (ctx == null || gain == null || osc1 == null || osc2 == null || lfo == null) {
      return;
    }
    const now = ctx.currentTime;
    if (this.muted || !active) {
      gain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    const base = 42 + speedRatio * 48 + (revving ? 18 : 0);
    osc1.frequency.setTargetAtTime(base, now, 0.04);
    osc2.frequency.setTargetAtTime(base * 1.48, now, 0.04);
    lfo.frequency.setTargetAtTime(
      10 + speedRatio * 14 + (revving ? 4 : 0),
      now,
      0.04,
    );
    gain.gain.setTargetAtTime(0.048 + speedRatio * 0.022, now, 0.05);
  }

  tone(
    f1: number,
    f2: number,
    dur: number,
    type: OscillatorType = "square",
    vol = 0.07,
  ): void {
    const ctx = this.ctx;
    if (this.muted || ctx == null) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  noise(dur: number, vol = 0.08): void {
    const ctx = this.ctx;
    if (this.muted || ctx == null) return;
    const now = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      channel[index] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
  }

  sfxJump(): void {
    this.tone(220, 640, 0.18, "square", 0.07);
  }

  sfxTrick(): void {
    this.tone(587, 880, 0.08, "square", 0.07);
    window.setTimeout(() => this.tone(880, 1174, 0.11, "square", 0.07), 65);
  }

  sfxWhip(): void {
    this.noise(0.07, 0.12);
    this.tone(280, 85, 0.1, "triangle", 0.1);
  }

  sfxPickup(): void {
    this.tone(660, 990, 0.07, "square", 0.065);
    window.setTimeout(() => this.tone(990, 1320, 0.09, "square", 0.065), 60);
  }

  sfxCrash(): void {
    this.noise(0.28, 0.16);
    this.tone(170, 40, 0.3, "sawtooth", 0.11);
  }

  sfxLand(): void {
    this.noise(0.06, 0.08);
    this.tone(120, 48, 0.1, "triangle", 0.09);
  }

  sfxHorn(): void {
    this.tone(392, 392, 0.13, "sawtooth", 0.048);
    this.tone(494, 494, 0.13, "sawtooth", 0.048);
    window.setTimeout(() => {
      this.tone(392, 392, 0.15, "sawtooth", 0.048);
      this.tone(494, 494, 0.15, "sawtooth", 0.048);
    }, 160);
  }

  sfxRev(): void {
    this.tone(110, 320, 0.22, "sawtooth", 0.055);
    window.setTimeout(() => this.tone(320, 175, 0.16, "sawtooth", 0.045), 210);
  }

  sfxWhoosh(): void {
    this.noise(0.2, 0.07);
    this.tone(260, 85, 0.22, "triangle", 0.045);
  }

  sfxStateCrossing(): void {
    this.tone(523, 659, 0.09, "square", 0.065);
    window.setTimeout(() => this.tone(659, 784, 0.11, "square", 0.065), 72);
  }

  /** Two falling beeps: fuel is low. (It used to reuse the car horn.) */
  sfxLowFuel(): void {
    this.tone(988, 740, 0.12, "triangle", 0.08);
    window.setTimeout(() => this.tone(988, 740, 0.12, "triangle", 0.08), 180);
    window.setTimeout(() => this.tone(740, 494, 0.2, "triangle", 0.08), 360);
  }

  sfxGas(): void {
    this.tone(196, 294, 0.09, "triangle", 0.09);
    window.setTimeout(() => this.tone(262, 392, 0.12, "triangle", 0.09), 80);
  }

  sfxBoost(): void {
    this.tone(220, 1320, 0.35, "sawtooth", 0.06);
    this.noise(0.25, 0.05);
  }

  sfxRepair(): void {
    this.tone(1320, 1320, 0.05, "square", 0.05);
    window.setTimeout(() => this.tone(1568, 1568, 0.05, "square", 0.05), 70);
    window.setTimeout(() => this.tone(1976, 1976, 0.08, "square", 0.05), 140);
  }

  sfxGoal(): void {
    [523, 659, 784, 1047].forEach((freq, index) => {
      window.setTimeout(() => this.tone(freq, freq, 0.1, "square", 0.065), index * 70);
    });
  }

  sfxBail(): void {
    this.noise(0.18, 0.1);
    this.tone(330, 110, 0.32, "sawtooth", 0.07);
  }

  sfxFanfare(): void {
    const notes: readonly (readonly [number, number])[] = [
      [392, 0],
      [523, 120],
      [659, 240],
      [784, 360],
      [659, 520],
      [784, 640],
    ];
    for (const [freq, at] of notes) {
      window.setTimeout(() => this.tone(freq, freq, at === 640 ? 0.4 : 0.12, "square", 0.07), at);
    }
  }

  sfxChime(): void {
    this.tone(1047, 1047, 0.5, "triangle", 0.06);
    window.setTimeout(() => this.tone(1568, 1568, 0.6, "triangle", 0.05), 150);
  }

  private playing(): boolean {
    const isPlaying = this.isPlaying;
    if (isPlaying == null) {
      throw new Error("Audio engine has no gameplay state");
    }
    return isPlaying();
  }

  private setupEngine(ctx: AudioContext): void {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 260;

    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;

    const engineOsc1 = ctx.createOscillator();
    engineOsc1.type = "sawtooth";
    engineOsc1.frequency.value = 46;

    const engineOsc2 = ctx.createOscillator();
    engineOsc2.type = "triangle";
    engineOsc2.frequency.value = 69;

    const engineLfo = ctx.createOscillator();
    engineLfo.type = "square";
    engineLfo.frequency.value = 11;

    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 14;

    engineLfo.connect(lfoGain);
    lfoGain.connect(engineOsc1.frequency);
    engineOsc1.connect(filter);
    engineOsc2.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);

    engineOsc1.start();
    engineOsc2.start();
    engineLfo.start();

    this.engineGain = engineGain;
    this.engineOsc1 = engineOsc1;
    this.engineOsc2 = engineOsc2;
    this.engineLfo = engineLfo;
  }

  stopMusic(): void {
    if (this.musicInterval == null) return;
    clearInterval(this.musicInterval);
    this.musicInterval = null;
  }

  resumeMusic(): void {
    this.startMusicLoop();
  }

  isMusicRunning(): boolean {
    return this.musicInterval != null;
  }

  private startMusicLoop(): void {
    if (this.musicInterval != null) return;
    this.musicInterval = setInterval(() => {
      this.playMusicStep();
    }, 115);
  }

  private playMusicStep(): void {
    const ctx = this.ctx;
    if (this.muted || ctx == null || !this.playing()) return;
    const index = this.step % BASS.length;
    const now = ctx.currentTime;
    const pitch = 2 ** (semitoneOffset(this.stageIndex) / 12);
    const bassFreq = atFreq(BASS, index) * pitch;
    const leadFreq = atFreq(LEAD, index) * pitch;

    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = "square";
    bass.frequency.setValueAtTime(bassFreq, now);
    bassGain.gain.setValueAtTime(0.036, now);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    bass.connect(bassGain);
    bassGain.connect(ctx.destination);
    bass.start(now);
    bass.stop(now + 0.105);

    if (leadFreq > 0) {
      const lead = ctx.createOscillator();
      const leadGain = ctx.createGain();
      lead.type = "square";
      lead.frequency.setValueAtTime(leadFreq, now);
      leadGain.gain.setValueAtTime(0.024, now);
      leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      lead.connect(leadGain);
      leadGain.connect(ctx.destination);
      lead.start(now);
      lead.stop(now + 0.095);
    }

    if (index % 4 === 2) this.noise(0.055, 0.05);
    else if (index % 2 === 1) this.noise(0.022, 0.018);

    this.step += 1;
  }
}

function semitoneOffset(stageIndex: number): number {
  const offset = STAGE_SEMITONE_OFFSETS[stageIndex];
  if (offset === undefined) {
    throw new Error(`Missing semitone offset for stage index ${stageIndex}`);
  }
  return offset;
}

function atFreq(notes: readonly number[], index: number): number {
  const note = notes[index];
  if (note === undefined) {
    throw new Error(`Missing riff note at index ${index}`);
  }
  return note;
}
