/**
 * A tiny procedural soundtrack for the park: a music-box waltz plus a few
 * soft chimes. No audio files, no autoplay — the context only wakes up on a
 * real click, which is also where the sound toggle lives.
 */

const BEAT = 0.56; // a gentle 107 bpm waltz
const STEPS = 24; // eight bars of three beats

const BASS = [130.81, 110.0, 87.31, 98.0, 130.81, 110.0, 98.0, 87.31];
const CHORDS: number[][] = [
  [261.63, 329.63, 392.0],
  [220.0, 261.63, 329.63],
  [174.61, 220.0, 261.63],
  [196.0, 246.94, 293.66],
  [261.63, 329.63, 392.0],
  [220.0, 261.63, 329.63],
  [196.0, 246.94, 293.66],
  [174.61, 220.0, 261.63],
];
const MELODY = [
  523.25, 0, 659.25, 587.33, 0, 523.25,
  440.0, 0, 523.25, 659.25, 0, 587.33,
  523.25, 0, 440.0, 392.0, 0, 440.0,
  493.88, 0, 587.33, 523.25, 0, 493.88,
];

export type Sfx = 'chat' | 'emote' | 'join' | 'hop' | 'sit' | 'cast' | 'catch' | 'oops' | 'pluck' | 'splash' | 'beep' | 'go' | 'win' | 'coin' | 'pop' | 'tick' | 'shutter';

export type ZoneMood = 'calm' | 'bright' | 'lively';

class ParkAudio {
  private ctx?: AudioContext;
  private master?: GainNode;
  private musicGain?: GainNode;
  private sfxGain?: GainNode;
  private musicVol = ((): number => { const v = localStorage.getItem('togetherland-vol-music'); return v === null ? 0.5 : Math.min(1, Math.max(0, Number.parseFloat(v) || 0)); })();
  private sfxVol = ((): number => { const v = localStorage.getItem('togetherland-vol-sfx'); return v === null ? 1 : Math.min(1, Math.max(0, Number.parseFloat(v) || 0)); })();
  private enabled = true;
  private playing = false;
  private timer?: number;
  private nextBeat = 0;
  private step = 0;
  private mood: ZoneMood = 'bright';

  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.9 : 0;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVol;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol;
      this.sfxGain.connect(this.master);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) {
      this.stopScheduler();
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    } else {
      this.unlock();
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.08);
      if (this.playing) this.startScheduler();
    }
  }

  startMusic(): void {
    this.playing = true;
    if (this.enabled) this.startScheduler();
  }

  stopMusic(): void {
    this.playing = false;
    this.stopScheduler();
  }

  private startScheduler(): void {
    if (!this.ctx || this.timer !== undefined) return;
    this.nextBeat = this.ctx.currentTime + 0.12;
    this.step = 0;
    const tick = (): void => {
      if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      // After tab throttling, OS sleep, or audio-context resume, jump ahead
      // instead of synchronously scheduling hundreds of overdue beats.
      if (this.nextBeat < now - 0.5 || this.nextBeat > now + 2) {
        this.nextBeat = now + 0.05;
      }
      const horizon = now + 0.8;
      let guard = 0;
      while (this.nextBeat < horizon && guard < 4) {
        this.scheduleBeat(this.nextBeat, this.step);
        this.nextBeat += this.beatLen();
        this.step = (this.step + 1) % STEPS;
        guard += 1;
      }
    };
    tick();
    this.timer = window.setInterval(tick, 260);
  }

  private stopScheduler(): void {
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
  }

  private note(freq: number, at: number, duration: number, type: OscillatorType, gain: number, dest: AudioNode): void {
    if (!this.ctx || this.ctx.state !== 'running' || !Number.isFinite(at)) return;
    const startAt = Math.max(at, this.ctx.currentTime);
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);
    env.gain.setValueAtTime(0.0001, startAt);
    env.gain.exponentialRampToValueAtTime(gain, startAt + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    osc.connect(env);
    env.connect(dest);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
    osc.start(startAt);
    osc.stop(startAt + duration + 0.03);
  }

  private scheduleBeat(at: number, step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const music = this.musicGain;
    const bar = Math.floor(step / 3) % 8;
    const beat = step % 3;

    const k = this.mood === 'calm' ? 0.891 : this.mood === 'lively' ? 1.122 : 1;
    if (beat === 0) {
      this.note(BASS[bar] * k, at, 1.35, 'triangle', 0.055, music);
      const chord = CHORDS[bar];
      chord.forEach((freq, i) => this.note(freq * k, at + i * 0.025, 1.5, 'sine', 0.022, music));
    }

    const melody = MELODY[step];
    if (melody > 0 && !(this.mood === 'calm' && step % 2 === 1)) {
      this.note(melody * k, at, 0.48, 'triangle', 0.038, music);
      this.note(melody * 2 * k, at + 0.01, 0.3, 'sine', 0.012, music);
    }

    if (beat === 2 && bar % 2 === 0) {
      const twinkle = CHORDS[bar][2] * 2 * k;
      this.note(twinkle, at + this.beatLen() * 0.55, 0.6, 'sine', 0.012, music);
    }
  }

  private beatLen(): number {
    return BEAT * (this.mood === 'calm' ? 1.16 : this.mood === 'lively' ? 0.93 : 1);
  }

  /** Zone flavour for the music (feedback 11): the gardens slow and
   *  soften the waltz, the Far East hurries it along. */
  setZoneMood(mood: ZoneMood): void {
    this.mood = mood;
  }

  get musicVolume(): number { return this.musicVol; }
  get sfxVolume(): number { return this.sfxVol; }

  setMusicVolume(v: number): void {
    this.musicVol = Math.min(1, Math.max(0, v));
    localStorage.setItem('togetherland-vol-music', String(this.musicVol));
    if (this.musicGain && this.ctx) this.musicGain.gain.setTargetAtTime(this.musicVol, this.ctx.currentTime, 0.05);
  }

  setSfxVolume(v: number): void {
    this.sfxVol = Math.min(1, Math.max(0, v));
    localStorage.setItem('togetherland-vol-sfx', String(this.sfxVol));
    if (this.sfxGain && this.ctx) this.sfxGain.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.05);
  }

  /** A tiny gibberish voice — a few quick notes around a pitch, like an
   *  Animal-Crossing murmur when a resident speaks nearby. */
  blip(pitch = 1): void {
    if (!this.enabled || !this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    const now = this.ctx.currentTime + 0.005;
    const dest = this.sfxGain;
    const n = 2 + Math.floor(Math.random() * 3);
    let f = 340 * pitch * (0.9 + Math.random() * 0.25);
    for (let i = 0; i < n; i += 1) {
      this.note(f, now + i * 0.065, 0.07, 'sine', 0.03, dest);
      f *= 0.8 + Math.random() * 0.45;
    }
  }

  sfx(kind: Sfx): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime + 0.005;
    const master = this.sfxGain ?? this.master;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (kind === 'chat') {
      this.note(659.25, now, 0.12, 'sine', 0.05, master);
      this.note(880.0, now + 0.07, 0.16, 'sine', 0.04, master);
    } else if (kind === 'emote') {
      [523.25, 659.25, 880.0].forEach((f, i) => this.note(f, now + i * 0.055, 0.22, 'triangle', 0.035, master));
    } else if (kind === 'join') {
      [392.0, 523.25, 659.25].forEach((f, i) => this.note(f, now + i * 0.09, 0.4, 'sine', 0.03, master));
    } else if (kind === 'sit') {
      this.note(392.0, now, 0.16, 'triangle', 0.045, master);
      this.note(293.66, now + 0.05, 0.22, 'sine', 0.03, master);
    } else if (kind === 'cast') {
      this.note(880.0, now, 0.08, 'sine', 0.03, master);
      this.note(587.33, now + 0.06, 0.2, 'sine', 0.025, master);
    } else if (kind === 'catch') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.note(f, now + i * 0.07, 0.26, 'triangle', 0.038, master));
    } else if (kind === 'oops') {
      this.note(233.08, now, 0.24, 'square', 0.018, master);
      this.note(196.0, now + 0.12, 0.3, 'square', 0.016, master);
    } else if (kind === 'pluck') {
      this.note(1174.66, now, 0.09, 'triangle', 0.03, master);
      this.note(1567.98, now + 0.05, 0.12, 'sine', 0.022, master);
    } else if (kind === 'splash') {
      this.note(330.0, now, 0.2, 'sine', 0.03, master);
      this.note(494.0, now + 0.06, 0.24, 'sine', 0.022, master);
    } else if (kind === 'beep') {
      this.note(440.0, now, 0.14, 'square', 0.022, master);
    } else if (kind === 'coin') {
      this.note(987.77, now, 0.09, 'square', 0.02, master);
      this.note(1318.5, now + 0.07, 0.18, 'square', 0.02, master);
    } else if (kind === 'pop') {
      this.note(220.0, now, 0.07, 'square', 0.028, master);
      this.note(880.0, now + 0.02, 0.06, 'sine', 0.03, master);
    } else if (kind === 'tick') {
      this.note(1174.66, now, 0.05, 'square', 0.016, master);
    } else if (kind === 'go') {
      this.note(880.0, now, 0.34, 'square', 0.028, master);
      this.note(1318.5, now + 0.02, 0.3, 'triangle', 0.03, master);
    } else if (kind === 'win') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.note(f, now + i * 0.09, 0.4, 'triangle', 0.04, master));
    } else if (kind === 'shutter') {
      this.note(1480, now, 0.035, 'square', 0.03, master);
      this.note(420, now + 0.025, 0.06, 'triangle', 0.045, master);
      this.note(1760, now + 0.08, 0.08, 'sine', 0.022, master);
    } else {
      this.note(740.0, now, 0.1, 'sine', 0.04, master);
      this.note(988.0, now + 0.06, 0.12, 'sine', 0.03, master);
    }
  }
}

export const parkAudio = new ParkAudio();

// Browsers park audio contexts while a tab is hidden; wake the park back up.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) parkAudio.unlock();
  });
}
