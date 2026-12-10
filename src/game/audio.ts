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

export type Sfx = 'chat' | 'emote' | 'join' | 'hop' | 'sit' | 'cast' | 'catch' | 'oops' | 'pluck' | 'splash' | 'beep' | 'go' | 'win' | 'coin' | 'pop' | 'tick';

class ParkAudio {
  private ctx?: AudioContext;
  private master?: GainNode;
  private musicGain?: GainNode;
  private enabled = true;
  private playing = false;
  private timer?: number;
  private nextBeat = 0;
  private step = 0;

  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.9 : 0;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.5;
      this.musicGain.connect(this.master);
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
    if (!this.ctx || this.timer) return;
    this.nextBeat = this.ctx.currentTime + 0.12;
    this.step = 0;
    const tick = (): void => {
      if (!this.ctx || !this.enabled) return;
      const horizon = this.ctx.currentTime + 0.8;
      while (this.nextBeat < horizon) {
        this.scheduleBeat(this.nextBeat, this.step);
        this.nextBeat += BEAT;
        this.step = (this.step + 1) % STEPS;
      }
    };
    tick();
    this.timer = window.setInterval(tick, 260);
  }

  private stopScheduler(): void {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = undefined;
  }

  private note(freq: number, at: number, duration: number, type: OscillatorType, gain: number, dest: AudioNode): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(gain, at + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(env);
    env.connect(dest);
    osc.start(at);
    osc.stop(at + duration + 0.03);
  }

  private scheduleBeat(at: number, step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const music = this.musicGain;
    const bar = Math.floor(step / 3) % 8;
    const beat = step % 3;

    if (beat === 0) {
      this.note(BASS[bar], at, 1.35, 'triangle', 0.055, music);
      const chord = CHORDS[bar];
      chord.forEach((freq, i) => this.note(freq, at + i * 0.025, 1.5, 'sine', 0.022, music));
    }

    const melody = MELODY[step];
    if (melody > 0) {
      this.note(melody, at, 0.48, 'triangle', 0.038, music);
      this.note(melody * 2, at + 0.01, 0.3, 'sine', 0.012, music);
    }

    if (beat === 2 && bar % 2 === 0) {
      const twinkle = CHORDS[bar][2] * 2;
      this.note(twinkle, at + BEAT * 0.55, 0.6, 'sine', 0.012, music);
    }
  }

  sfx(kind: Sfx): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime + 0.005;
    const master = this.master;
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
