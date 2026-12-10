import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rr, rgba, star, strokeAt } from './art';
import { CharacterView, type Actor } from './character-view';
import { splashRingTexture } from './actions';
import { COW_PEN, EAST_POND, PLAZA, POND, isWalkable, moveWithCollision } from './world';
import { ITEM_NAMES, type Dir, type EmoteKind, type ItemKind, type Look } from '../shared/protocol';
import { STAFF } from '../shared/staff';
import { parkAudio } from './audio';
import { closeModal, openModal } from '../ui/modal';
import type { ActionPrompt, GameHudState } from './park';

/**
 * The park's mini-game booths. Each game is a little state machine owned by
 * this class; the park scene lends it the visitor (position, input, wallet,
 * net) through MiniGameHost and asks it for prompts and movement each frame.
 * Games are either ticket games (1 🎟️ for a prize + coins) or free play —
 * the same deal at every booth, settled by `offerGame`.
 */

export interface MiniGameHost {
  scene: Phaser.Scene;
  selfPos(): { x: number; y: number };
  setSelfPos(x: number, y: number): void;
  selfDir(): Dir;
  setSelfDir(dir: Dir): void;
  selfMoving(): boolean;
  setSelfMoving(moving: boolean): void;
  setSelfSeated(seated: boolean, facing?: Dir): void;
  setSelfSwimming(swimming: boolean): void;
  hopSelf(): void;
  /** Tweens the visitor walking to a point (approach paths, exits). */
  walkSelfTo(x: number, y: number, ms: number, onDone: () => void): void;
  emoteSelf(kind: EmoteKind): void;
  saySelf(text: string): void;
  toast(text: string): void;
  setGame(state: GameHudState | null): void;
  /** Spends one ticket for a prize run; toasts and returns false when broke. */
  trySpendTicket(): boolean;
  /** Prize item + win record + coins for winning a ticket game. */
  awardWin(kind: ItemKind, coins: number): void;
  awardCoins(coins: number): void;
  bumpPlayTally(): void;
  broadcastPlay(target: string): void;
  broadcastStand(target: string): void;
  broadcastSwim(active: boolean, pondId: string): void;
  scatterDucks(x: number, y: number): void;
  walkableNear(x: number, y: number, prefX: number, prefY: number): { x: number; y: number };
  refreshPrompt(): void;
  input(): { vx: number; vy: number; len: number; sprint: boolean };
}

export interface MiniPrompt {
  prompt: ActionPrompt;
  /** Sort distance against the park's other prompts (lower wins). */
  d: number;
  /** Priority prompts (e.g. climbing out of the water) pre-empt everything. */
  priority: boolean;
}

export interface PondDef {
  id: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export const PONDS: PondDef[] = [
  { id: 'pond-west', x: POND.x, y: POND.y, rx: POND.rx, ry: POND.ry },
  { id: 'pond-east', x: EAST_POND.x, y: EAST_POND.y, rx: EAST_POND.rx, ry: EAST_POND.ry },
];

/** Normalised ellipse distance: 1 at the water's edge, 0 at the centre. */
export function pondNorm(pond: PondDef, x: number, y: number): number {
  const nx = (x - pond.x) / pond.rx;
  const ny = (y - pond.y) / pond.ry;
  return Math.hypot(nx, ny);
}

/** A pond point at normalised radius `r` in direction `angle`. */
export function pondPoint(pond: PondDef, angle: number, r: number): { x: number; y: number } {
  return { x: pond.x + Math.cos(angle) * pond.rx * r, y: pond.y + Math.sin(angle) * pond.ry * r };
}

/** Angle (ellipse parameter) of a point around a pond's centre. */
export function pondAngle(pond: PondDef, x: number, y: number): number {
  return Math.atan2((y - pond.y) / pond.ry, (x - pond.x) / pond.rx);
}

// ------------------------------------------------------------- textures ---

/** A little boarding board that marks where a mini-game starts. */
export function gameBoardTexture(name: string, icon: string, sub: string): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(240, 96);
  const base = 92;
  fillAt(ctx, 'rgba(52, 38, 63, 0.14)', () => ellipse(ctx, 120, base, 84, 10));
  fillAt(ctx, '#8a6748', () => {
    ctx.fillRect(40, base - 46, 10, 44);
    ctx.fillRect(190, base - 46, 10, 44);
  });
  fillAt(ctx, '#fff6e6', () => {
    ctx.beginPath();
    ctx.roundRect(14, 6, 212, 54, 14);
    ctx.fill();
  });
  strokeAt(ctx, 'rgba(52, 38, 63, 0.22)', 3, () => {
    ctx.beginPath();
    ctx.roundRect(14, 6, 212, 54, 14);
    ctx.stroke();
  });
  fillAt(ctx, '#ffc857', () => ctx.fillRect(14, 40, 212, 9));
  ctx.fillStyle = '#34263f';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 19px "Baloo 2", system-ui, sans-serif';
  ctx.fillText(icon + ' ' + name.toUpperCase(), 120, 25);
  ctx.font = '800 12px "Nunito", system-ui, sans-serif';
  ctx.fillStyle = '#6c5b7b';
  ctx.fillText(sub, 120, 58);
  return canvas;
}

/** A chunky arrow that points (texture-right) at the next objective. */
export function guideArrowTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(64, 40);
  fillAt(ctx, 'rgba(52,38,63,0.18)', () => ellipse(ctx, 32, 34, 22, 4));
  fillAt(ctx, '#ffc857', () => {
    ctx.beginPath();
    ctx.moveTo(6, 12);
    ctx.lineTo(38, 12);
    ctx.lineTo(38, 4);
    ctx.lineTo(58, 20);
    ctx.lineTo(38, 36);
    ctx.lineTo(38, 28);
    ctx.lineTo(6, 28);
    ctx.closePath();
    ctx.fill();
  });
  strokeAt(ctx, 'rgba(52,38,63,0.35)', 2.5, () => {
    ctx.beginPath();
    ctx.moveTo(6, 12);
    ctx.lineTo(38, 12);
    ctx.lineTo(38, 4);
    ctx.lineTo(58, 20);
    ctx.lineTo(38, 36);
    ctx.lineTo(38, 28);
    ctx.lineTo(6, 28);
    ctx.closePath();
  });
  fillAt(ctx, 'rgba(255,255,255,0.55)', () => ellipse(ctx, 18, 17, 12, 3, -0.2));
  return canvas;
}

/** A course flag: pole, triangular pennant and (for checkpoints) a number. */
export function flagTexture(color: string, label: string, done = false): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(96, 150);
  const base = 144;
  fillAt(ctx, 'rgba(52,38,63,0.18)', () => ellipse(ctx, 30, base, 26, 6));
  fillAt(ctx, '#8a6748', () => rr(ctx, 24, 18, 8, base - 16, 3));
  fillAt(ctx, '#6d5139', () => rr(ctx, 28, 18, 3, base - 16, 1.5));
  fillAt(ctx, done ? '#5fd3ad' : color, () => {
    ctx.moveTo(32, 22);
    ctx.lineTo(88, 40);
    ctx.lineTo(32, 60);
    ctx.closePath();
  });
  fillAt(ctx, 'rgba(255,255,255,0.35)', () => ellipse(ctx, 46, 34, 14, 5, 0.5));
  // Base mound of turf so the pole is planted.
  fillAt(ctx, '#7fb069', () => ellipse(ctx, 28, base - 2, 24, 7));
  ctx.fillStyle = '#fff6e6';
  ctx.strokeStyle = 'rgba(52,38,63,0.4)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(30, base - 14, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#34263f';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 17px "Baloo 2", system-ui, sans-serif';
  ctx.fillText(done ? '✓' : label, 30, base - 13);
  return canvas;
}

/** A squelchy mud puddle on the Flag Dash course: slows you right down. */
export function mudTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(230, 120);
  fillAt(ctx, '#8a6a4a', () => {
    ellipse(ctx, 115, 62, 108, 50);
    ellipse(ctx, 60, 48, 52, 30);
    ellipse(ctx, 172, 50, 56, 32);
    ellipse(ctx, 96, 82, 70, 30);
  });
  fillAt(ctx, '#75573c', () => {
    ellipse(ctx, 84, 56, 34, 16, 0.4);
    ellipse(ctx, 150, 70, 40, 17, -0.3);
    ellipse(ctx, 118, 40, 24, 10, 0.2);
  });
  fillAt(ctx, 'rgba(255,255,255,0.28)', () => {
    ellipse(ctx, 78, 46, 26, 7, -0.4);
    ellipse(ctx, 152, 60, 18, 5, -0.3);
  });
  fillAt(ctx, '#5d4630', () => {
    ellipse(ctx, 64, 74, 10, 5, 0.5);
    ellipse(ctx, 168, 44, 9, 4, -0.4);
    ellipse(ctx, 126, 84, 12, 5, 0.3);
  });
  // Splashy ripple arcs on the surface.
  strokeAt(ctx, 'rgba(255,246,230,0.5)', 2.4, () => {
    ctx.moveTo(56, 66);
    ctx.quadraticCurveTo(90, 52, 124, 66);
    ctx.moveTo(128, 84);
    ctx.quadraticCurveTo(156, 74, 184, 84);
  });
  return canvas;
}

/** Milly the cow, side-on: patches, pink udder, bell. `bliss` = eyes shut in contentment. */
export function cowTexture(bliss: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(340, 240);
  const base = 234;
  fillAt(ctx, 'rgba(52,38,63,0.16)', () => ellipse(ctx, 185, base, 128, 12));
  // Legs (far pair darker).
  fillAt(ctx, '#e8dcc8', () => {
    rr(ctx, 112, 150, 17, 80, 7);
    rr(ctx, 226, 150, 17, 80, 7);
  });
  fillAt(ctx, '#fff6e6', () => {
    rr(ctx, 96, 152, 18, 78, 7);
    rr(ctx, 244, 152, 18, 78, 7);
  });
  fillAt(ctx, '#8a6748', () => {
    rr(ctx, 94, 220, 21, 12, 4);
    rr(ctx, 114, 220, 19, 12, 4);
    rr(ctx, 228, 220, 19, 12, 4);
    rr(ctx, 246, 220, 21, 12, 4);
  });
  // Body with clipped patches.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(192, 118, 108, 64, 0, 0, Math.PI * 2);
  ctx.clip();
  fillAt(ctx, '#fff6e6', () => ctx.fillRect(70, 40, 240, 160));
  fillAt(ctx, '#b07a4f', () => {
    ellipse(ctx, 150, 96, 44, 30, 0.4);
    ellipse(ctx, 232, 132, 38, 26, -0.3);
    ellipse(ctx, 196, 72, 30, 20, 0.2);
    ellipse(ctx, 120, 140, 26, 18, -0.4);
  });
  fillAt(ctx, 'rgba(176,122,79,0.55)', () => ellipse(ctx, 264, 96, 26, 20, 0.3));
  fillAt(ctx, 'rgba(255,255,255,0.5)', () => ellipse(ctx, 150, 74, 62, 22, -0.15));
  ctx.restore();
  strokeAt(ctx, 'rgba(52,38,63,0.14)', 3, () => ellipse(ctx, 192, 118, 108, 64));
  // Udder with teats, under the rear.
  fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 252, 172, 27, 21));
  fillAt(ctx, '#e88aa0', () => {
    ellipse(ctx, 238, 190, 7, 10, 0.2);
    ellipse(ctx, 252, 194, 7, 11, 0);
    ellipse(ctx, 266, 190, 7, 10, -0.2);
  });
  // Neck + head (facing left).
  fillAt(ctx, '#fff6e6', () => ellipse(ctx, 98, 108, 34, 40, 0.3));
  fillAt(ctx, '#f7ead2', () => {
    ctx.moveTo(44, 58);
    ctx.quadraticCurveTo(30, 74, 38, 92);
    ctx.lineTo(58, 108);
    ctx.lineTo(66, 84);
    ctx.closePath();
  });
  fillAt(ctx, '#fdf3df', () => ellipse(ctx, 62, 96, 40, 32, -0.18));
  fillAt(ctx, '#fff6e6', () => ellipse(ctx, 56, 84, 34, 24, -0.15));
  // Ears.
  fillAt(ctx, '#f7ead2', () => ellipse(ctx, 96, 78, 17, 9, -0.5));
  fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 97, 79, 10, 5, -0.5));
  fillAt(ctx, '#fff6e6', () => ellipse(ctx, 30, 84, 14, 8, 0.5));
  fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 31, 85, 8, 4, 0.5));
  // Muzzle + nostrils + smile.
  fillAt(ctx, '#f6b8c6', () => ellipse(ctx, 34, 108, 24, 17, -0.1));
  fillAt(ctx, '#d97e96', () => {
    ellipse(ctx, 26, 106, 3.4, 4.6, 0.3);
    ellipse(ctx, 42, 108, 3.4, 4.6, -0.3);
  });
  strokeAt(ctx, '#b85c74', 2.4, () => {
    ctx.moveTo(26, 116);
    ctx.quadraticCurveTo(34, 121, 42, 116);
  });
  // Eyes: open dot, or a blissful closed curve.
  if (bliss) {
    strokeAt(ctx, '#34263f', 3.2, () => {
      ctx.moveTo(48, 86);
      ctx.quadraticCurveTo(56, 93, 64, 86);
    });
  } else {
    fillAt(ctx, '#34263f', () => ellipse(ctx, 56, 86, 4.4, 5.6));
    fillAt(ctx, '#ffffff', () => ellipse(ctx, 57.6, 84, 1.5, 1.8));
  }
  // Forehead tuft in a patch colour.
  fillAt(ctx, '#b07a4f', () => {
    ellipse(ctx, 52, 66, 12, 9, -0.4);
    ellipse(ctx, 64, 62, 10, 8, 0.2);
  });
  // Collar + bell.
  strokeAt(ctx, '#e05a4e', 9, () => {
    ctx.moveTo(84, 118);
    ctx.quadraticCurveTo(94, 140, 110, 148);
  });
  fillAt(ctx, '#ffc93c', () => ellipse(ctx, 102, 152, 10, 11));
  fillAt(ctx, '#e0aa2e', () => ellipse(ctx, 102, 156, 6, 3));
  return canvas;
}

/** Milly's tail, hung from its top edge so it can sway as one piece. */
export function cowTailTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(44, 130);
  strokeAt(ctx, '#f0e2cc', 7, () => {
    ctx.moveTo(22, 2);
    ctx.quadraticCurveTo(34, 44, 26, 84);
  });
  fillAt(ctx, '#8a6748', () => {
    ellipse(ctx, 26, 96, 10, 17, 0.25);
    ellipse(ctx, 21, 108, 7, 12, -0.2);
  });
  return canvas;
}

/** A galvanised milk bucket (the white surface is a separate, rising layer). */
export function bucketTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(72, 60);
  fillAt(ctx, '#9fb2bd', () => {
    ctx.moveTo(8, 14);
    ctx.lineTo(64, 14);
    ctx.lineTo(58, 54);
    ctx.quadraticCurveTo(56, 58, 50, 58);
    ctx.lineTo(22, 58);
    ctx.quadraticCurveTo(16, 58, 14, 54);
    ctx.closePath();
  });
  fillAt(ctx, '#b9c9d4', () => {
    ctx.moveTo(18, 14);
    ctx.lineTo(34, 14);
    ctx.lineTo(31, 58);
    ctx.lineTo(22, 58);
    ctx.closePath();
  });
  fillAt(ctx, '#8496a3', () => {
    ctx.moveTo(8, 14);
    ctx.lineTo(15, 14);
    ctx.lineTo(19, 58);
    ctx.lineTo(14, 54);
    ctx.closePath();
  });
  strokeAt(ctx, '#8496a3', 3.4, () => {
    ctx.moveTo(10, 12);
    ctx.quadraticCurveTo(36, -8, 62, 12);
  });
  fillAt(ctx, '#c3d3de', () => ellipse(ctx, 36, 14, 28, 6));
  fillAt(ctx, '#7d909d', () => ellipse(ctx, 36, 15, 24, 4.4));
  return canvas;
}

/** One run of ranch fencing (posts + two rails); rotate for side fences. */
export function penFenceTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(336, 62);
  fillAt(ctx, 'rgba(52,38,63,0.14)', () => ellipse(ctx, 168, 56, 160, 7));
  fillAt(ctx, '#a97c51', () => {
    rr(ctx, 0, 16, 336, 9, 4);
    rr(ctx, 0, 38, 336, 9, 4);
  });
  fillAt(ctx, '#c79a6a', () => {
    rr(ctx, 0, 16, 336, 4, 2);
    rr(ctx, 0, 38, 336, 4, 2);
  });
  for (let x = 6; x < 336; x += 56) {
    fillAt(ctx, '#8a6748', () => rr(ctx, x, 4, 13, 56, 4));
    fillAt(ctx, '#b0855a', () => rr(ctx, x + 2, 6, 5, 52, 2));
    fillAt(ctx, '#6d5139', () => rr(ctx, x + 1, 4, 11, 7, 3));
  }
  return canvas;
}

/** A golden hay bale for the pen corner. */
export function hayTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(120, 92);
  fillAt(ctx, 'rgba(52,38,63,0.16)', () => ellipse(ctx, 60, 84, 50, 9));
  fillAt(ctx, '#e8c96a', () => rr(ctx, 14, 26, 92, 56, 16));
  fillAt(ctx, '#f2da8e', () => rr(ctx, 14, 26, 92, 20, 10));
  strokeAt(ctx, '#c9a44e', 3, () => {
    ctx.moveTo(24, 30);
    ctx.lineTo(96, 30);
    ctx.moveTo(24, 52);
    ctx.lineTo(96, 52);
    ctx.moveTo(24, 74);
    ctx.lineTo(96, 74);
  });
  fillAt(ctx, '#d9b45e', () => rr(ctx, 52, 24, 16, 60, 6));
  return canvas;
}

/** One chunky gate post with a ball cap. */
export function gatePostTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(36, 84);
  fillAt(ctx, 'rgba(52,38,63,0.16)', () => ellipse(ctx, 18, 78, 14, 4));
  fillAt(ctx, '#8a6748', () => rr(ctx, 9, 12, 18, 68, 5));
  fillAt(ctx, '#b0855a', () => rr(ctx, 12, 14, 6, 64, 3));
  fillAt(ctx, '#6d5139', () => rr(ctx, 7, 20, 22, 6, 3));
  fillAt(ctx, '#ffc857', () => ellipse(ctx, 18, 11, 10, 9));
  fillAt(ctx, 'rgba(255,255,255,0.5)', () => ellipse(ctx, 14, 8, 3.4, 2.6, -0.4));
  return canvas;
}

/** A floating swim ring buoy: red/white segments (green once collected). */
export function ringBuoyTexture(done: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(100, 100);
  const main = done ? '#3fbf8f' : '#ff6b6b';
  for (let i = 0; i < 12; i += 1) {
    const a0 = (i / 12) * Math.PI * 2;
    const a1 = ((i + 1) / 12) * Math.PI * 2;
    strokeAt(ctx, i % 2 === 0 ? main : '#fff6e6', 15, () => {
      ctx.beginPath();
      ctx.arc(50, 50, 33, a0, a1);
      ctx.stroke();
    });
  }
  strokeAt(ctx, 'rgba(52,38,63,0.18)', 2.5, () => ellipse(ctx, 50, 50, 40, 40));
  strokeAt(ctx, 'rgba(255,255,255,0.65)', 3.5, () => {
    ctx.beginPath();
    ctx.arc(50, 50, 38, -2.4, -1.5);
    ctx.stroke();
  });
  if (done) {
    ctx.fillStyle = '#fff6e6';
    ctx.strokeStyle = '#2f8f6a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(50, 50, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    strokeAt(ctx, '#2f8f6a', 5, () => {
      ctx.moveTo(42, 50);
      ctx.lineTo(48, 57);
      ctx.lineTo(59, 43);
    });
  }
  return canvas;
}

// --------------------------------------------------------------- helpers ---

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

interface GameOffer {
  title: string;
  icon: string;
  body: string;
  /** Prize flavour for the ticket button copy. */
  prizeLabel: string;
  onStart(mode: 'paid' | 'free'): void;
}

// -------------------------------------------------------------- Flag Dash --

/** The South Gardens running course: start gate, five flags, home again. */
const FLAG_DASH_START = { x: 470, y: 2320 } as const;
const FLAG_DASH_BOARD = { x: 470, y: 2280 } as const;
const FLAG_DASH_FLAGS: { x: number; y: number }[] = [
  { x: 980, y: 2380 },
  { x: 1620, y: 2660 },
  { x: 1180, y: 2790 },
  { x: 620, y: 2720 },
  { x: 480, y: 2480 },
];
const FLAG_DASH_TARGETS: { x: number; y: number }[] = [...FLAG_DASH_FLAGS, { ...FLAG_DASH_START }];
const FLAG_DASH_TIME_LIMIT = 35;
const FLAG_DASH_WIN_TIME = 22;
const FLAG_DASH_MUD: { x: number; y: number; rx: number; ry: number }[] = [
  { x: 750, y: 2470, rx: 100, ry: 46 },
  { x: 1360, y: 2690, rx: 115, ry: 50 },
  { x: 880, y: 2830, rx: 100, ry: 44 },
  { x: 560, y: 2590, rx: 85, ry: 40 },
];

// ------------------------------------------------------------ Hide & Seek --

/** Where the seeker starts: a board at the plaza's south-east edge. */
const SEEK_BOARD = { x: 1650, y: 1280 } as const;
const SEEK_TIME = 90;
const SEEK_FOUND_DIST = 74;
/** Hiding spots tucked behind (or beside) chunky park props, park-wide. */
const SEEK_SPOTS: { x: number; y: number }[] = [
  { x: 170, y: 1172 },
  { x: 1100, y: 1422 },
  { x: 2290, y: 1328 },
  { x: 1608, y: 1872 },
  { x: 3880, y: 932 },
  { x: 2150, y: 2465 },
  { x: 900, y: 2202 },
  { x: 3620, y: 1328 },
];

interface HiderDef {
  name: string;
  look: Look;
}

interface Hider {
  actor: Actor;
  baseX: number;
  baseY: number;
  phase: number;
  found: boolean;
  giggleAt: number;
}

/** The children who hide (park-staff looks, smaller names). */
const HIDER_DEFS: HiderDef[] = ['Pip', 'Nora', 'Theo', 'Ada', 'Juno', 'Remy'].map((name, i) => ({
  name,
  look: { ...STAFF[i % STAFF.length].look },
}));

// ------------------------------------------------------------ Milk a Cow ---

const COW_BOARD = { x: 2780, y: 2630 } as const;
const MILK_SPOT = { x: 2780, y: 2560 } as const;
const MILK_GATE_OUT = { x: 2780, y: 2624 } as const;
const BUCKET_POS = { x: 2860, y: 2562 } as const;
const UDDER_POS = { x: 2860, y: 2510 } as const;
const MILK_TIME = 30;
const MILK_WIN_FILL = 75;

// ------------------------------------------------------------- Splash Dash --

/** Jetty-side board on the west pond's south bank. */
const SPLASH_BOARD = { x: 620, y: 1760 } as const;
/** Angle of the jetty from the pond centre (the swim-in point). */
const SPLASH_ENTRY_ANGLE = 1.44;
const SPLASH_BUOYS: { angle: number; r: number }[] = [
  { angle: 0.72, r: 0.78 },
  { angle: 0.02, r: 0.5 },
  { angle: -0.85, r: 0.78 },
  { angle: -1.95, r: 0.5 },
  { angle: 2.65, r: 0.78 },
];
const SPLASH_TARGETS: { x: number; y: number }[] = [
  ...SPLASH_BUOYS.map((b) => pondPoint(PONDS[0], b.angle, b.r)),
  pondPoint(PONDS[0], SPLASH_ENTRY_ANGLE, 0.72),
];
const SPLASH_TIME_LIMIT = 35;
const SPLASH_WIN_TIME = 20;

// -------------------------------------------------------------- Star Catch --

/** Board on the promenade just south of the fountain plaza. */
const STAR_BOARD = { x: 1300, y: 1370 } as const;
const STAR_TIME_LIMIT = 30;
const STAR_WIN_COUNT = 12;
const STAR_MAX_ACTIVE = 4;
const STAR_FALL_MS = 1650;
const STAR_CATCH_H = 95;
const STAR_CATCH_R = 50;

/** A glowing five-pointed falling star. */
export function starTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(72, 72);
  const glow = ctx.createRadialGradient(36, 36, 4, 36, 36, 34);
  glow.addColorStop(0, 'rgba(255,240,170,0.85)');
  glow.addColorStop(0.45, 'rgba(255,214,110,0.35)');
  glow.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 72, 72);
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 24 : 10.5;
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const x = 36 + Math.cos(a) * r;
    const y = 36 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffd65e';
  ctx.fill();
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(31, 31, 6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fill();
  return canvas;
}

/** Soft dusk pool over the plaza: clear in the middle, dusky at the rim. */
export function duskTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(640, 640);
  const g = ctx.createRadialGradient(320, 320, 120, 320, 320, 320);
  g.addColorStop(0, 'rgba(26,22,64,0)');
  g.addColorStop(0.62, 'rgba(26,22,64,0.16)');
  g.addColorStop(1, 'rgba(26,22,64,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 640, 640);
  return canvas;
}

// ----------------------------------------------------------------- class ---

export class MiniGames {
  protected readonly host: MiniGameHost;
  protected readonly scene: Phaser.Scene;
  /** The pond the visitor is swimming in, or null on dry land. */
  protected swimPond: PondDef | null = null;
  private rippleAt = 0;
  /** Where the guide arrow points right now; null hides it. */
  protected guideTarget: { x: number; y: number } | null = null;
  private guideArrow?: Phaser.GameObjects.Image;
  // Flag Dash state
  private dash: {
    stage: 'countdown' | 'run' | 'done';
    mode: 'paid' | 'free';
    step: number;
    elapsed: number;
    countdown: number;
    lastBeep: number;
    stamina: number;
    exhausted: boolean;
    inMud: boolean;
    doneAt: number;
  } | null = null;
  private dashFlagImgs: Phaser.GameObjects.Image[] = [];
  private dashRings: Phaser.GameObjects.Image[] = [];
  private dashFlagKeys: string[] = [];
  // Hide & Seek state
  private seek: {
    stage: 'run' | 'done';
    mode: 'paid' | 'free';
    hiders: Hider[];
    remain: number;
    doneAt: number;
  } | null = null;
  private hiderSeq = 0;
  // Milk-a-Cow state + scenery
  private milk: {
    stage: 'approach' | 'squeeze' | 'done';
    mode: 'paid' | 'free';
    remain: number;
    fill: number;
    combo: number;
    needle: number;
    needleT: number;
    center: number;
    stunUntil: number;
    streamUntil: number;
    blissUntil: number;
    flash: string;
    flashUntil: number;
    doneAt: number;
  } | null = null;
  private cowImg?: Phaser.GameObjects.Image;
  private bucketImg?: Phaser.GameObjects.Image;
  private milkSurface?: Phaser.GameObjects.Image;
  private streamGfx?: Phaser.GameObjects.Graphics;
  private cowBlissUntil = 0;
  // Splash Dash state + buoys
  private splash: {
    stage: 'run' | 'done';
    mode: 'paid' | 'free';
    step: number;
    elapsed: number;
    doneAt: number;
  } | null = null;
  private buoyImgs: Phaser.GameObjects.Image[] = [];
  // Star Catch state + falling stars
  private starCatch: {
    stage: 'run' | 'done';
    mode: 'paid' | 'free';
    remain: number;
    caught: number;
    streak: number;
    spawnAt: number;
    doneAt: number;
  } | null = null;
  private stars: {
    img: Phaser.GameObjects.Image;
    ring: Phaser.GameObjects.Image;
    gx: number;
    gy: number;
    t: number;
    phase: 'fall' | 'rest';
    restAt: number;
    spin: number;
  }[] = [];
  private duskImg?: Phaser.GameObjects.Image;

  constructor(host: MiniGameHost) {
    this.host = host;
    this.scene = host.scene;
  }

  /** Builds the always-on scenery (boards, props). Called once by the park. */
  build(): void {
    this.ensureRing();
    if (!this.scene.textures.exists('game-arrow')) this.scene.textures.addCanvas('game-arrow', guideArrowTexture());
    this.guideArrow = this.scene.add.image(0, 0, 'game-arrow').setDepth(91000).setVisible(false);
    this.buildBoards();
  }

  /** Game-specific scenery: booth boards and their courses. */
  protected buildBoards(): void {
    this.addBoard('flag-dash', 'Flag Dash', '🏃', 'E · 🎟️ OR FREE', FLAG_DASH_BOARD.x, FLAG_DASH_BOARD.y);
    // Course flags (hidden until a race starts) + finish flag at the gate.
    const cols = ['#ff6b6b', '#ff9f2e', '#ffc93c', '#5fd3ad', '#80bfff', '#ffc857'];
    FLAG_DASH_TARGETS.forEach((t, i) => {
      const isFinish = i === FLAG_DASH_TARGETS.length - 1;
      const key = 'flag-dash-' + i;
      const doneKey = key + '-done';
      if (!this.scene.textures.exists(key)) {
        this.scene.textures.addCanvas(key, flagTexture(cols[i % cols.length], isFinish ? '★' : String(i + 1)));
      }
      if (!this.scene.textures.exists(doneKey)) {
        this.scene.textures.addCanvas(doneKey, flagTexture(cols[i % cols.length], isFinish ? '★' : String(i + 1), true));
      }
      this.dashFlagKeys.push(key);
      const img = this.scene.add.image(t.x, t.y + 8, key).setOrigin(0.5, 1).setDepth(t.y).setVisible(false);
      this.dashFlagImgs.push(img);
      const ring = this.scene.add.image(t.x, t.y + 6, 'pond-ring').setDepth(t.y + 2).setVisible(false).setScale(0.5);
      this.dashRings.push(ring);
    });
    // Mud puddles are permanent meadow hazards, race or no race.
    if (!this.scene.textures.exists('game-mud')) this.scene.textures.addCanvas('game-mud', mudTexture());
    for (const m of FLAG_DASH_MUD) {
      this.scene.add.image(m.x, m.y, 'game-mud').setDepth(m.y - 3).setAlpha(0.92);
    }
    this.addBoard('hide-seek', 'Hide & Seek', '🙈', 'E · 🎟️ OR FREE', SEEK_BOARD.x, SEEK_BOARD.y);
    this.buildCowPen();
    this.addBoard('cow', "Milly's Milk Bar", '🐄', 'E · 🎟️ OR FREE', COW_BOARD.x, COW_BOARD.y);
    // Splash Dash buoys (hidden until a race starts).
    if (!this.scene.textures.exists('buoy')) this.scene.textures.addCanvas('buoy', ringBuoyTexture(false));
    if (!this.scene.textures.exists('buoy-done')) this.scene.textures.addCanvas('buoy-done', ringBuoyTexture(true));
    this.buoyImgs = SPLASH_TARGETS.map((t) =>
      this.scene.add.image(t.x, t.y, 'buoy').setDepth(t.y).setVisible(false),
    );
    this.addBoard('splash', 'Splash Dash', '🏊', 'E · 🎟️ OR FREE', SPLASH_BOARD.x, SPLASH_BOARD.y);
    // Star Catch: star + dusk textures, falling-star pool (hidden until played).
    if (!this.scene.textures.exists('game-star')) this.scene.textures.addCanvas('game-star', starTexture());
    if (!this.scene.textures.exists('game-dusk')) this.scene.textures.addCanvas('game-dusk', duskTexture());
    this.duskImg = this.scene.add.image(PLAZA.x, PLAZA.y, 'game-dusk').setDepth(PLAZA.y - 40).setVisible(false);
  }

  protected ensureRing(): void {
    if (!this.scene.textures.exists('pond-ring')) this.scene.textures.addCanvas('pond-ring', splashRingTexture());
  }

  /** Places a game boarding board (sign texture + image) in the world. */
  protected addBoard(id: string, name: string, icon: string, sub: string, x: number, y: number): void {
    const key = 'game-board-' + id;
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, gameBoardTexture(name, icon, sub));
    this.scene.add.image(x, y + 22, key).setOrigin(0.5, 1).setDepth(y - 2).setAlpha(0.96);
  }

  /** One expanding splash ring at a water point. */
  protected splashAt(x: number, y: number, scale = 1): void {
    this.ensureRing();
    const ring = this.scene.add.image(x, y, 'pond-ring').setDepth(y + 4).setScale(0.25 * scale).setAlpha(0.95);
    this.scene.tweens.add({
      targets: ring,
      scale: 1.05 * scale,
      alpha: 0,
      duration: 750,
      ease: 'Quad.out',
      onComplete: () => ring.destroy(),
    });
  }

  /** A little burst of golden sparkles (finishes, catches, finds). */
  protected sparkleBurst(x: number, y: number, n = 8): void {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const d = 26 + Math.random() * 30;
      const key = 'game-spark-' + (i % 3);
      if (!this.scene.textures.exists(key)) {
        const { canvas, ctx } = canvasOf(28, 28);
        fillAt(ctx, ['#ffc857', '#ff9b8b', '#80bfff'][i % 3], () => star(ctx, 14, 14, 12));
        this.scene.textures.addCanvas(key, canvas);
      }
      const img = this.scene.add.image(x, y, key).setDepth(92000).setScale(0.5 + Math.random() * 0.5);
      this.scene.tweens.add({
        targets: img,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d - 18,
        angle: Math.random() * 180 - 90,
        alpha: 0,
        scale: 0.15,
        duration: 650 + Math.random() * 300,
        ease: 'Quad.out',
        onComplete: () => img.destroy(),
      });
    }
  }

  /** The ticket/free chooser every booth shares. */
  protected offerGame(offer: GameOffer): void {
    this.host.setSelfMoving(false);
    openModal({
      title: offer.icon + ' ' + offer.title,
      body:
        '<p>' + offer.body + '</p>' +
        '<p><strong>Ticket game · 1 🎟️</strong> — ' + offer.prizeLabel + '<br>' +
        '<strong>Free play</strong> — no ticket, no prize, just for fun.</p>',
      actions: [
        {
          label: '🎟️ Play with 1 ticket',
          primary: true,
          onClick: () => {
            if (this.host.trySpendTicket()) {
              closeModal();
              offer.onStart('paid');
            }
          },
        },
        {
          label: '🆓 Play for free',
          onClick: () => {
            closeModal();
            offer.onStart('free');
          },
        },
      ],
    });
  }

  // ------------------------------------------------------------- prompts ---

  /** True while a scored mini-game session is running (free swim excluded). */
  isGameActive(): boolean {
    return this.dash !== null || this.seek !== null || this.milk !== null || this.splash !== null || this.starCatch !== null;
  }

  /** True when the session locks the visitor's legs (milking, countdowns). */
  isMovementLocked(): boolean {
    return this.dash?.stage === 'countdown' || this.milk?.stage === 'approach' || this.milk?.stage === 'squeeze';
  }

  isSwimming(): boolean {
    return this.swimPond !== null;
  }

  promptFor(x: number, y: number): MiniPrompt | null {
    if (this.swimPond) {
      return {
        d: 0,
        priority: true,
        prompt: { kind: 'swim', label: 'Climb out', target: this.swimPond.id, icon: '🏊' },
      };
    }
    const board = this.boardPrompt(x, y);
    if (board) return board;
    for (const pond of PONDS) {
      const n = pondNorm(pond, x, y);
      if (n > 0.92 && n < 1.45 && isWalkable(x, y, 13)) {
        return {
          d: Math.abs(n - 1.12) * 220,
          priority: false,
          prompt: { kind: 'swim', label: 'Go swimming', target: pond.id, icon: '🏊' },
        };
      }
    }
    return null;
  }

  /** Board prompts for the booths (Flag Dash for now; more join below). */
  protected boardPrompt(x: number, y: number): MiniPrompt | null {
    if (!this.milk && y > 2555) {
      const d = Math.hypot(COW_BOARD.x - x, COW_BOARD.y - y);
      if (d < 132) {
        return {
          d: d - 40,
          priority: false,
          prompt: { kind: 'play', label: 'Milk Milly the cow', target: 'game-cow', icon: '🐄' },
        };
      }
    }
    if (!this.seek) {
      const d = Math.hypot(SEEK_BOARD.x - x, SEEK_BOARD.y - y);
      if (d < 132) {
        return {
          d: d - 40,
          priority: false,
          prompt: { kind: 'play', label: 'Play Hide & Seek', target: 'game-hide-seek', icon: '🙈' },
        };
      }
    }
    if (!this.splash && !this.swimPond) {
      const d = Math.hypot(SPLASH_BOARD.x - x, SPLASH_BOARD.y - y);
      if (d < 132) {
        return {
          d: d - 40,
          priority: false,
          prompt: { kind: 'play', label: 'Splash Dash race', target: 'game-splash', icon: '🏊' },
        };
      }
    }
    if (!this.starCatch && !this.swimPond) {
      const d = Math.hypot(STAR_BOARD.x - x, STAR_BOARD.y - y);
      if (d < 132) {
        return {
          d: d - 40,
          priority: false,
          prompt: { kind: 'play', label: 'Catch falling stars', target: 'game-stars', icon: '⭐' },
        };
      }
    }
    if (!this.dash) {
      const d = Math.hypot(FLAG_DASH_BOARD.x - x, FLAG_DASH_BOARD.y - y);
      if (d < 132) {
        return {
          d: d - 40,
          priority: false,
          prompt: { kind: 'play', label: 'Play Flag Dash', target: 'game-flag-dash', icon: '🏃' },
        };
      }
    }
    return null;
  }

  /** Handles an E/tap whose target belongs to a mini-game. True when eaten. */
  handlePlayTarget(target: string): boolean {
    if (target === 'game-cow' && !this.milk) {
      this.offerGame({
        title: "Milly's Milk Bar",
        icon: '🐄',
        body:
          '<p>Milly the cow is feeling full and generous. Kneel by her udder and <strong>squeeze</strong> (Space, E or the Squeeze button) when the needle sweeps through the <strong>gold band</strong>.</p>' +
          '<p>Centre hits build a combo and pour faster. Miss the band entirely and Milly will let you know — boots first. Fill the bucket before time runs out!</p>',
        prizeLabel: 'fill at least <strong>' + MILK_WIN_FILL + '%</strong> of the bucket for a plush prize and coins.',
        onStart: (mode) => this.startMilk(mode),
      });
      return true;
    }
    if (target === 'game-hide-seek' && !this.seek) {
      this.offerGame({
        title: 'Hide & Seek',
        icon: '🙈',
        body:
          '<p>Three friends are hiding behind the park\'s chunky props — trees, topiary, stalls, even the bandstand stage.</p>' +
          '<p>Walk right up to a hiding spot to find whoever\'s tucked behind it. Listen for giggles, and follow the HUD\'s <strong>freezing → burning</strong> hints.</p>',
        prizeLabel: 'find all three hiders before time runs out for a kite and 10 coins.',
        onStart: (mode) => this.startSeek(mode),
      });
      return true;
    }
    if (target === 'game-flag-dash' && !this.dash) {
      this.offerGame({
        title: 'Flag Dash',
        icon: '🏃',
        body:
          '<p>Sprint the South Gardens course: chase the flags in order — <strong>1 · 2 · 3 · 4 · 5 · ★ home</strong> — and beat the clock.</p>' +
          '<p>Hold <kbd>Shift</kbd> to sprint, but watch your <strong>stamina</strong>. The mud puddles will grab your ankles — run around them if you can!</p>',
        prizeLabel: 'finish in <strong>' + FLAG_DASH_WIN_TIME + 's</strong> or less for a medal and coins (faster finishes earn more).',
        onStart: (mode) => this.startDash(mode),
      });
      return true;
    }
    if (target === 'game-stars' && !this.starCatch) {
      this.offerGame({
        title: 'Star Catch',
        icon: '⭐',
        body:
          '<p>As the lanterns come on, stars slip out of the dusk sky over the fountain plaza. Chase their <strong>shadow rings</strong> and be standing right there as each star lands.</p>' +
          '<p>Catch them low, just before they touch down, to keep your <strong>streak</strong> alive. Let one land and the streak breaks — but the next star is already falling…</p>',
        prizeLabel: 'catch at least <strong>' + STAR_WIN_COUNT + ' stars</strong> for a star trophy and coins (more stars, more coins).',
        onStart: (mode) => this.startStars(mode),
      });
      return true;
    }
    if (target === 'game-splash' && !this.splash) {
      this.offerGame({
        title: 'Splash Dash',
        icon: '🏊',
        body:
          '<p>Leap into the west pond and swim the buoy circuit: chase the rings in order and splash home to the jetty buoy.</p>' +
          '<p>Hold <kbd>Shift</kbd> to swim faster. After the race you can just keep paddling — press the swim prompt to climb out.</p>',
        prizeLabel: 'finish in <strong>' + SPLASH_WIN_TIME + 's</strong> or less for a duck prize and coins (faster finishes earn more).',
        onStart: (mode) => this.startSplash(mode),
      });
      return true;
    }
    if (this.swimPond && target === this.swimPond.id) {
      if (this.splash) this.endSplashCleanup();
      this.exitSwim();
      return true;
    }
    const pond = PONDS.find((p) => p.id === target);
    if (pond && !this.swimPond) {
      this.enterSwim(pond);
      return true;
    }
    return false;
  }

  /** Space/E/Stopped-button while a game panel is up (milk squeezes). */
  pressAction(): void {
    if (this.milk) this.squeezeMilk();
  }

  /** Esc/✕ on the game panel. True when a session was ended. */
  quitGame(): boolean {
    if (this.milk) {
      this.leaveMilkSpot();
      this.endMilkCleanup();
      this.host.toast("'Milly' — you have let go of the udder. 🐄");
      return true;
    }
    if (this.seek) {
      this.endSeekCleanup();
      this.host.toast('Hide & Seek ended — hiders coming out!');
      return true;
    }
    if (this.starCatch) {
      this.endStarsCleanup();
      this.host.toast('Star Catch ended — the stars keep theirs. ⭐');
      return true;
    }
    if (this.splash) {
      this.endSplashCleanup();
      this.host.toast('Splash Dash ended — paddle away! 🏊');
      return true;
    }
    if (this.dash) {
      this.endDashCleanup();
      this.host.toast('Flag Dash ended — the flags are having a lie-down.');
      return true;
    }
    return false;
  }

  // -------------------------------------------------------------- Flag Dash --

  private startDash(mode: 'paid' | 'free'): void {
    this.host.setSelfPos(FLAG_DASH_START.x, FLAG_DASH_START.y);
    this.host.setSelfDir('right');
    this.host.setSelfMoving(false);
    this.dash = {
      stage: 'countdown', mode, step: 0, elapsed: 0, countdown: 3.2, lastBeep: 4,
      stamina: 100, exhausted: false, inMud: false, doneAt: 0,
    };
    this.dashFlagImgs.forEach((img, i) => {
      img.setTexture(this.dashFlagKeys[i]).setVisible(true);
      this.dashRings[i].setVisible(false);
    });
    this.guideTarget = FLAG_DASH_TARGETS[0];
    this.publishDash();
    this.host.refreshPrompt();
  }

  private endDashCleanup(): void {
    this.dash = null;
    this.dashFlagImgs.forEach((img) => img.setVisible(false));
    this.dashRings.forEach((r) => r.setVisible(false));
    this.guideTarget = null;
    this.host.setGame(null);
    this.host.refreshPrompt();
  }

  private publishDash(): void {
    const d = this.dash;
    if (!d) return;
    if (d.stage === 'countdown') {
      this.host.setGame({
        title: '🏃 Flag Dash',
        big: String(Math.max(1, Math.ceil(d.countdown))),
        sub: 'On your marks… flags in order!',
        pct: 0,
        canStop: false,
      });
      return;
    }
    if (d.stage !== 'run') return;
    const p = this.host.selfPos();
    const t = FLAG_DASH_TARGETS[Math.min(d.step, FLAG_DASH_TARGETS.length - 1)];
    const distM = Math.round(Math.hypot(t.x - p.x, t.y - p.y) / 10);
    const remain = Math.max(0, FLAG_DASH_TIME_LIMIT - d.elapsed);
    this.host.setGame({
      title: '🏃 Flag Dash',
      big: remain.toFixed(1) + 's',
      sub:
        'Flag ' + Math.min(d.step + 1, FLAG_DASH_TARGETS.length) + '/' + FLAG_DASH_TARGETS.length +
        ' · ' + distM + 'm · stamina ' + Math.round(d.stamina) + '%' +
        (d.inMud ? ' · 🟤 mud!' : '') + (d.exhausted ? ' · puffed!' : ''),
      pct: d.step / FLAG_DASH_TARGETS.length,
      canStop: false,
    });
  }

  private finishDash(completed: boolean): void {
    const d = this.dash;
    if (!d || d.stage === 'done') return;
    d.stage = 'done';
    d.doneAt = this.scene.time.now;
    this.guideTarget = null;
    this.dashRings.forEach((r) => r.setVisible(false));
    const secs = d.elapsed.toFixed(1);
    let big: string;
    let result: string;
    if (!completed) {
      parkAudio.sfx('oops');
      big = '⏰ Out of time!';
      result = 'You reached flag ' + Math.min(d.step + 1, FLAG_DASH_TARGETS.length) + ' of ' + FLAG_DASH_TARGETS.length + '. The mud wins this round!';
    } else if (d.mode === 'paid' && d.elapsed <= FLAG_DASH_WIN_TIME) {
      const coins = d.elapsed <= 14 ? 15 : d.elapsed <= 18 ? 12 : 10;
      const tier = d.elapsed <= 14 ? 'Gold run! 🏆' : d.elapsed <= 18 ? 'Silver run! 🥈' : 'Bronze run! 🥉';
      this.host.awardWin('medal', coins);
      this.host.emoteSelf('jump');
      big = '🏁 ' + secs + 's';
      result = tier + ' You won a medal and ' + coins + ' coins!';
    } else if (d.mode === 'paid') {
      this.host.awardCoins(3);
      parkAudio.sfx('pop');
      big = '🏁 ' + secs + 's';
      result = 'Finished! A medal needs ' + FLAG_DASH_WIN_TIME + 's or less — 3 coins for the run. Dodge the mud next time!';
    } else {
      parkAudio.sfx(d.elapsed <= FLAG_DASH_WIN_TIME ? 'win' : 'pop');
      big = '🏁 ' + secs + 's';
      result = d.elapsed <= FLAG_DASH_WIN_TIME ? 'Lovely running! (Free run — no prize, but lovely legs.)' : 'Finished! Free runs never win prizes — try a ticket run!';
    }
    if (completed) {
      const p = this.host.selfPos();
      this.sparkleBurst(p.x, p.y - 60, 12);
    }
    this.host.setGame({ title: '🏃 Flag Dash', big, sub: result, pct: 1, canStop: false });
    this.host.toast(result);
  }

  /** Sprint movement with stamina and mud, used only while racing. */
  private dashMovement(dt: number): boolean {
    const d = this.dash;
    if (!d) return false;
    if (d.stage !== 'run') {
      this.host.setSelfMoving(false);
      return true;
    }
    const inp = this.host.input();
    const p = this.host.selfPos();
    if (inp.len <= 0.08) {
      this.host.setSelfMoving(false);
      d.stamina = Math.min(100, d.stamina + 24 * dt);
      if (d.exhausted && d.stamina >= 35) d.exhausted = false;
      return true;
    }
    let vx = inp.vx;
    let vy = inp.vy;
    const len = Math.hypot(vx, vy);
    if (len > 1) {
      vx /= len;
      vy /= len;
    }
    const inMud = FLAG_DASH_MUD.some((m) => ((p.x - m.x) / m.rx) ** 2 + ((p.y - m.y) / m.ry) ** 2 <= 1);
    d.inMud = inMud;
    const wantSprint = inp.sprint && !d.exhausted && d.stamina > 0;
    if (wantSprint) {
      d.stamina = Math.max(0, d.stamina - 30 * dt);
      if (d.stamina <= 0) d.exhausted = true;
    } else {
      d.stamina = Math.min(100, d.stamina + 20 * dt);
      if (d.exhausted && d.stamina >= 35) d.exhausted = false;
    }
    let speed = (wantSprint ? 330 : 224) * Math.min(1, len);
    if (inMud) speed *= 0.42;
    const moved = moveWithCollision(p.x, p.y, vx * speed * dt, vy * speed * dt, 13);
    const dist = Math.hypot(moved.x - p.x, moved.y - p.y);
    this.host.setSelfPos(moved.x, moved.y);
    this.host.setSelfMoving(dist > 0.05);
    if (dist > 0.05) {
      const dir: Dir = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'up' : 'down';
      this.host.setSelfDir(dir);
      if (inMud && Math.random() < dt * 6) this.splashAt(moved.x, moved.y + 4, 0.45);
    }
    return true;
  }

  private updateDash(dt: number, time: number): void {
    const d = this.dash;
    if (!d) return;
    // Pulse the ring under the next flag.
    this.dashRings.forEach((ring, i) => {
      const active = (d.stage === 'countdown' || d.stage === 'run') && i === d.step;
      ring.setVisible(active);
      if (active) ring.setScale(0.55 + Math.sin(time * 0.009) * 0.16);
    });
    if (d.stage === 'countdown') {
      d.countdown -= dt;
      const n = Math.ceil(d.countdown);
      if (n >= 1 && n !== d.lastBeep) {
        d.lastBeep = n;
        parkAudio.sfx('beep');
      }
      if (d.countdown <= 0) {
        d.stage = 'run';
        parkAudio.sfx('go');
        this.host.toast('Go! 🏃');
      }
      this.publishDash();
      return;
    }
    if (d.stage === 'done') {
      if (time - d.doneAt > 2800) this.endDashCleanup();
      return;
    }
    d.elapsed += dt;
    if (FLAG_DASH_TIME_LIMIT - d.elapsed <= 0) {
      this.finishDash(false);
      return;
    }
    const target = FLAG_DASH_TARGETS[d.step];
    const p = this.host.selfPos();
    if (Math.hypot(target.x - p.x, target.y - p.y) < 64) {
      const idx = d.step;
      this.dashFlagImgs[idx].setTexture(this.dashFlagKeys[idx] + '-done');
      this.sparkleBurst(target.x, target.y - 70, 7);
      parkAudio.sfx('coin');
      d.step += 1;
      if (d.step >= FLAG_DASH_TARGETS.length) {
        this.finishDash(true);
        return;
      }
      this.guideTarget = FLAG_DASH_TARGETS[d.step];
    }
    this.publishDash();
  }

  // ------------------------------------------------------------ Hide & Seek --

  private startSeek(mode: 'paid' | 'free'): void {
    const spots = shuffle(SEEK_SPOTS).slice(0, 3);
    const defs = shuffle(HIDER_DEFS).slice(0, 3);
    const hiders: Hider[] = spots.map((spot, i) => {
      const def = defs[i];
      const actor: Actor = {
        id: 'hider-' + ++this.hiderSeq,
        name: def.name,
        look: def.look,
        npc: true,
        self: false,
        x: spot.x,
        y: spot.y,
        dir: 'down',
        moving: false,
        speed: 0,
        waitUntil: 0,
        view: null as unknown as CharacterView,
      };
      actor.view = new CharacterView(this.scene, actor);
      actor.view.setTagVisible(false);
      return { actor, baseX: spot.x, baseY: spot.y, phase: Math.random() * Math.PI * 2, found: false, giggleAt: 0 };
    });
    this.seek = { stage: 'run', mode, hiders, remain: SEEK_TIME, doneAt: 0 };
    this.publishSeek();
    this.host.toast('Three friends are hiding somewhere in the park… ready or not, seek! 🙈');
    parkAudio.sfx('beep');
    this.host.refreshPrompt();
  }

  private endSeekCleanup(): void {
    if (this.seek) {
      for (const h of this.seek.hiders) h.actor.view.destroy();
    }
    this.seek = null;
    this.host.setGame(null);
    this.host.refreshPrompt();
  }

  private seekHint(dist: number): string {
    if (dist < 160) return '🔥 Burning hot — really close!';
    if (dist < 350) return '🌞 Warmer…';
    if (dist < 700) return '🌤️ A little chilly…';
    if (dist < 1300) return '🥶 Freezing…';
    return '🧊 Ice cold — very far away!';
  }

  private publishSeek(): void {
    const s = this.seek;
    if (!s || s.stage !== 'run') return;
    const p = this.host.selfPos();
    const open = s.hiders.filter((h) => !h.found);
    const nearestD = open.length ? Math.min(...open.map((h) => Math.hypot(h.baseX - p.x, h.baseY - p.y))) : 0;
    const foundN = s.hiders.length - open.length;
    this.host.setGame({
      title: '🙈 Hide & Seek',
      big: Math.ceil(s.remain) + 's',
      sub: 'Found ' + foundN + '/3 · ' + this.seekHint(nearestD),
      pct: foundN / 3,
      canStop: false,
    });
  }

  /** Pops a hider out from behind their prop, tag and all. */
  private revealHider(h: Hider, foundBySeeker: boolean): void {
    h.found = true;
    h.actor.view.setTagVisible(true);
    h.actor.view.emote('heart');
    h.actor.view.say(foundBySeeker ? 'You found me!' : 'Here I am!');
    this.scene.tweens.add({
      targets: h.actor,
      x: h.baseX,
      y: h.baseY + 58,
      duration: 850,
      ease: 'Quad.out',
    });
  }

  private finishSeek(won: boolean): void {
    const s = this.seek;
    if (!s || s.stage === 'done') return;
    s.stage = 'done';
    s.doneAt = this.scene.time.now;
    const foundN = s.hiders.filter((h) => h.found).length;
    for (const h of s.hiders) if (!h.found) this.revealHider(h, false);
    let big: string;
    let result: string;
    if (won && s.mode === 'paid') {
      this.host.awardWin('kite', 10);
      this.host.emoteSelf('jump');
      big = '🪁 Found them all!';
      result = 'All three hiders found! You won a kite and 10 coins!';
    } else if (won) {
      parkAudio.sfx('win');
      big = '🪁 Found them all!';
      result = 'All three hiders found! (Free game — no prize, just glory.)';
    } else {
      parkAudio.sfx('oops');
      big = '⏰ Time\'s up!';
      result = 'You found ' + foundN + ' of 3 hiders. They have giggled their way out.';
    }
    this.host.setGame({ title: '🙈 Hide & Seek', big, sub: result, pct: 1, canStop: false });
    this.host.toast(result);
  }

  private updateSeek(dt: number, time: number): void {
    const s = this.seek;
    if (!s) return;
    const p = this.host.selfPos();
    if (s.stage === 'done') {
      for (const h of s.hiders) {
        h.actor.view.setFocus(p.x, p.y);
        h.actor.view.update(time, dt * 1000);
      }
      if (time - s.doneAt > 3200) this.endSeekCleanup();
      return;
    }
    s.remain -= dt;
    if (s.remain <= 0) {
      this.finishSeek(false);
      return;
    }
    let allFound = true;
    for (const h of s.hiders) {
      // Peek side to side from behind the prop.
      if (!h.found) {
        h.actor.x = h.baseX + Math.sin(time * 0.0011 + h.phase) * 11;
        h.actor.y = h.baseY + Math.sin(time * 0.0017 + h.phase) * 3;
      }
      h.actor.view.setFocus(p.x, p.y);
      h.actor.view.update(time, dt * 1000);
      if (h.found) continue;
      allFound = false;
      const dist = Math.hypot(h.baseX - p.x, h.baseY - p.y);
      if (dist < SEEK_FOUND_DIST) {
        this.revealHider(h, true);
        this.sparkleBurst(h.baseX, h.baseY - 70, 9);
        parkAudio.sfx('coin');
        this.host.emoteSelf('jump');
        const foundN = s.hiders.filter((x) => x.found).length;
        this.host.toast('Found ' + h.actor.name + '! 🎉 (' + foundN + '/3)');
        if (foundN >= 3) this.finishSeek(true);
      } else if (dist < 330 && time > h.giggleAt) {
        h.giggleAt = time + 3800 + Math.random() * 2600;
        h.actor.view.say('hehe…');
        parkAudio.sfx('pluck');
      }
    }
    void allFound;
    this.publishSeek();
  }

  // ------------------------------------------------------------ Milk a Cow ---

  private buildCowPen(): void {
    const fenceKey = 'cow-fence';
    if (!this.scene.textures.exists(fenceKey)) this.scene.textures.addCanvas(fenceKey, penFenceTexture());
    const { x: px, y: py, w: pw, h: ph } = COW_PEN;
    // North fence behind the cow; side fences mid-depth; south pair in front
    // (with the gate gap between them).
    this.scene.add.image(px, py - ph / 2 - 4, fenceKey).setOrigin(0.5, 1).setDepth(py - ph / 2);
    for (const sx of [px - pw / 2, px + pw / 2]) {
      const side = this.scene.add.image(sx, py, fenceKey).setOrigin(0.5, 0.5).setDepth(py);
      side.setScale(ph / 336).setRotation(Math.PI / 2);
    }
    for (const sx of [px - 92, px + 92]) {
      const seg = this.scene.add.image(sx, py + ph / 2 + 6, fenceKey).setOrigin(0.5, 1).setDepth(py + ph / 2 + 8);
      seg.setScale(0.46, 1);
    }
    // Gate posts flanking the gap.
    if (!this.scene.textures.exists('cow-post')) this.scene.textures.addCanvas('cow-post', gatePostTexture());
    for (const gx of [px - 24, px + 24]) {
      this.scene.add.image(gx, py + ph / 2 + 10, 'cow-post').setOrigin(0.5, 1).setDepth(py + ph / 2 + 10);
    }
    if (!this.scene.textures.exists('cow-hay')) this.scene.textures.addCanvas('cow-hay', hayTexture());
    this.scene.add.image(px - 104, py - 26, 'cow-hay').setOrigin(0.5, 1).setDepth(py - 30);
    // Milly herself (plus bliss variant) and her swishing tail.
    if (!this.scene.textures.exists('cow-body')) this.scene.textures.addCanvas('cow-body', cowTexture(false));
    if (!this.scene.textures.exists('cow-body-bliss')) this.scene.textures.addCanvas('cow-body-bliss', cowTexture(true));
    this.cowImg = this.scene.add.image(COW_PEN.cowX, COW_PEN.cowY, 'cow-body').setOrigin(0.5, 1).setDepth(COW_PEN.cowY);
    if (!this.scene.textures.exists('cow-tail')) this.scene.textures.addCanvas('cow-tail', cowTailTexture());
    const tail = this.scene.add.image(COW_PEN.cowX + 126, COW_PEN.cowY - 142, 'cow-tail').setOrigin(0.5, 0).setDepth(COW_PEN.cowY - 6);
    this.scene.tweens.add({ targets: tail, angle: { from: -8, to: 8 }, duration: 1350, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // Bucket + rising milk surface (hidden until a milking session starts).
    if (!this.scene.textures.exists('cow-bucket')) this.scene.textures.addCanvas('cow-bucket', bucketTexture());
    this.bucketImg = this.scene.add.image(BUCKET_POS.x, BUCKET_POS.y, 'cow-bucket').setOrigin(0.5, 1).setDepth(BUCKET_POS.y - 14).setVisible(false);
    if (!this.scene.textures.exists('cow-milk-top')) {
      const { canvas, ctx } = canvasOf(64, 24);
      fillAt(ctx, '#ffffff', () => ellipse(ctx, 32, 12, 30, 10));
      fillAt(ctx, 'rgba(255,255,255,0.7)', () => ellipse(ctx, 24, 9, 14, 4, -0.2));
      this.scene.textures.addCanvas('cow-milk-top', canvas);
    }
    this.milkSurface = this.scene.add.image(BUCKET_POS.x, BUCKET_POS.y - 52, 'cow-milk-top').setOrigin(0.5, 0.5).setDepth(BUCKET_POS.y - 10).setVisible(false).setScale(0.1, 0.4);
    this.streamGfx = this.scene.add.graphics().setDepth(BUCKET_POS.y + 30);
  }

  private startMilk(mode: 'paid' | 'free'): void {
    this.milk = {
      stage: 'approach', mode, remain: MILK_TIME, fill: 0, combo: 0, needle: 0, needleT: 0,
      center: 0.5, stunUntil: 0, streamUntil: 0, blissUntil: 0, flash: '', flashUntil: 0, doneAt: 0,
    };
    this.cowBlissUntil = 0;
    this.bucketImg?.setVisible(true);
    this.milkSurface?.setVisible(true).setScale(0.12, 0.4).setAlpha(0);
    this.host.setGame({
      title: '🐄 Milly\'s Milk Bar',
      big: '🐄',
      sub: 'Waddling through the gate to Milly…',
      pct: 0,
      canStop: false,
    });
    parkAudio.sfx('go');
    this.host.walkSelfTo(MILK_GATE_OUT.x, MILK_GATE_OUT.y, 650, () => {
      if (!this.milk) return;
      this.host.walkSelfTo(MILK_SPOT.x, MILK_SPOT.y, 750, () => {
        if (!this.milk) return;
        this.milk.stage = 'squeeze';
        this.host.setSelfDir('up');
        this.host.setSelfSeated(true, 'up');
        this.host.broadcastPlay('game-cow');
        this.publishMilk();
        this.host.toast('Squeeze when the needle hits the gold! 🥛');
      });
    });
    this.host.refreshPrompt();
  }

  private leaveMilkSpot(): void {
    this.host.setSelfSeated(false);
    this.host.broadcastStand('game-cow');
    this.host.walkSelfTo(MILK_GATE_OUT.x, MILK_GATE_OUT.y, 700, () => this.host.refreshPrompt());
  }

  private endMilkCleanup(): void {
    this.milk = null;
    this.cowBlissUntil = 0;
    this.cowImg?.setTexture('cow-body');
    this.bucketImg?.setVisible(false);
    this.milkSurface?.setVisible(false);
    this.streamGfx?.clear();
    this.host.setGame(null);
    this.host.refreshPrompt();
  }

  private drawMilkStream(): void {
    const g = this.streamGfx;
    if (!g) return;
    g.clear();
    // Stream as a short polyline approximating a gentle pour curve.
    const curve = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): { x: number; y: number }[] => {
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i <= 8; i += 1) {
        const t = i / 8;
        const u = 1 - t;
        pts.push({ x: u * u * x0 + 2 * u * t * cx + t * t * x1, y: u * u * y0 + 2 * u * t * cy + t * t * y1 });
      }
      return pts;
    };
    g.lineStyle(5.5, 0xffffff, 0.95);
    g.beginPath();
    curve(UDDER_POS.x, UDDER_POS.y, UDDER_POS.x + 3, UDDER_POS.y + 22, BUCKET_POS.x, BUCKET_POS.y - 18).forEach((p, i) => {
      if (i === 0) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    });
    g.strokePath();
    g.lineStyle(2, 0xeaf6ff, 0.9);
    g.beginPath();
    curve(UDDER_POS.x - 2, UDDER_POS.y + 2, UDDER_POS.x + 1, UDDER_POS.y + 22, BUCKET_POS.x - 2, BUCKET_POS.y - 18).forEach((p, i) => {
      if (i === 0) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    });
    g.strokePath();
  }

  private publishMilk(): void {
    const m = this.milk;
    if (!m || m.stage !== 'squeeze') return;
    const now = this.scene.time.now;
    const stunned = now < m.stunUntil;
    this.host.setGame({
      title: '🐄 Milly\'s Milk Bar',
      big: Math.ceil(m.remain) + 's',
      sub:
        'Bucket ' + Math.round(m.fill) + '% · combo ×' + m.combo +
        (now < m.flashUntil ? ' · ' + m.flash : stunned ? ' · Milly is cross! 🥾' : ' · squeeze in the gold!'),
      pct: m.fill / 100,
      meter: { marker: m.needle, start: m.center - 0.2, width: 0.4 },
      canStop: !stunned,
      stopLabel: '🥛 Squeeze!',
    });
  }

  private squeezeMilk(): void {
    const m = this.milk;
    if (!m || m.stage !== 'squeeze') return;
    const now = this.scene.time.now;
    if (now < m.stunUntil) return;
    const dist = Math.abs(m.needle - m.center);
    let gain = 0;
    if (dist <= 0.08) {
      m.combo += 1;
      gain = 10 + Math.min(6, m.combo);
      m.flash = 'Perfect! +' + gain;
      m.streamUntil = now + 400;
      m.blissUntil = now + 600;
      this.cowBlissUntil = m.blissUntil;
      this.sparkleBurst(BUCKET_POS.x, BUCKET_POS.y - 60, 7);
      parkAudio.sfx('coin');
    } else if (dist <= 0.2) {
      m.combo += 1;
      gain = 6 + Math.min(4, Math.floor(m.combo * 0.75));
      m.flash = 'Lovely! +' + gain;
      m.streamUntil = now + 320;
      m.blissUntil = now + 450;
      this.cowBlissUntil = m.blissUntil;
      parkAudio.sfx('pluck');
    } else if (dist <= 0.34) {
      gain = 3;
      m.combo = 0;
      m.flash = 'A dribble… +3';
      m.streamUntil = now + 200;
      parkAudio.sfx('tick');
    } else {
      m.combo = 0;
      m.fill = Math.max(0, m.fill - 4);
      m.stunUntil = now + 900;
      m.flash = 'Milly kicked! 🥾';
      parkAudio.sfx('oops');
      this.splashAt(BUCKET_POS.x, BUCKET_POS.y - 20, 0.8);
      this.host.saySelf('Whoa!');
      if (this.cowImg) {
        this.scene.tweens.add({ targets: this.cowImg, angle: { from: -3, to: 3 }, duration: 70, yoyo: true, repeat: 3, onComplete: () => this.cowImg?.setAngle(0) });
      }
    }
    m.flashUntil = now + 1100;
    if (gain > 0) m.fill = Math.min(100, m.fill + gain);
    m.center = Math.max(0.28, Math.min(0.72, 0.5 + (Math.random() - 0.5) * 0.44));
    if (m.fill >= 100) {
      this.finishMilk(true);
      return;
    }
    this.publishMilk();
  }

  private finishMilk(full: boolean): void {
    const m = this.milk;
    if (!m || m.stage === 'done') return;
    m.stage = 'done';
    m.doneAt = this.scene.time.now;
    this.streamGfx?.clear();
    this.leaveMilkSpot();
    const pct = Math.round(m.fill);
    let big: string;
    let result: string;
    if (m.fill >= MILK_WIN_FILL) {
      big = full ? '🥛 Bucket full!' : '🥛 Bucket brimming!';
      if (m.mode === 'paid') {
        const coins = full ? 12 : 10;
        this.host.awardWin('plush', coins);
        result = 'You milked ' + pct + '% of a bucket! You won a plush prize and ' + coins + ' coins. Milly is light as a feather.';
      } else {
        parkAudio.sfx('win');
        result = 'You milked ' + pct + '% of a bucket! (Free game — no prize, but lovely milk.)';
      }
    } else if (m.fill >= 50) {
      parkAudio.sfx('pop');
      this.host.awardCoins(4);
      big = '🥛 Half a bucket';
      result = pct + '% milked — a glug for your trouble (4 coins). ' + MILK_WIN_FILL + '% wins the plush!';
    } else {
      parkAudio.sfx('oops');
      big = '🐄 Moo.';
      result = 'Only ' + pct + '% milked. Milly keeps the rest — squeeze in the gold centre!';
    }
    this.sparkleBurst(BUCKET_POS.x, BUCKET_POS.y - 56, 10);
    this.host.setGame({ title: '🐄 Milly\'s Milk Bar', big, sub: result, pct: m.fill / 100, canStop: false });
    this.host.toast(result);
  }

  private updateMilk(dt: number, time: number): void {
    // Milly breathes gently whether or not anyone is milking her.
    if (this.cowImg) {
      this.cowImg.y = COW_PEN.cowY + Math.sin(time * 0.0016) * 2;
      const wantBliss = time < this.cowBlissUntil;
      const key = wantBliss ? 'cow-body-bliss' : 'cow-body';
      if (this.cowImg.texture.key !== key) this.cowImg.setTexture(key);
    }
    const m = this.milk;
    if (!m) return;
    if (m.stage === 'done') {
      if (time - m.doneAt > 3400) this.endMilkCleanup();
      return;
    }
    if (m.stage !== 'squeeze') return;
    m.remain -= dt;
    if (m.remain <= 0) {
      m.remain = 0;
      this.finishMilk(false);
      return;
    }
    m.needleT += dt * (3.4 + m.fill * 0.025);
    m.needle = (Math.sin(m.needleT) + 1) / 2;
    if (time < m.streamUntil) this.drawMilkStream();
    else this.streamGfx?.clear();
    if (this.milkSurface) {
      const f = m.fill / 100;
      this.milkSurface.setScale(0.15 + f * 0.85, 0.4 + f * 0.5).setAlpha(f > 0.02 ? 0.95 : 0);
      this.milkSurface.y = BUCKET_POS.y - 52 + f * 7;
    }
    this.publishMilk();
  }

  // -------------------------------------------------------------- swimming ---

  /** Steps off the bank into a pond: sunken pose, tint, splash, broadcast. */
  protected enterSwim(pond: PondDef, entry?: { angle: number; r: number }): void {
    const p = this.host.selfPos();
    const a = entry?.angle ?? pondAngle(pond, p.x, p.y);
    const spot = pondPoint(pond, a, entry?.r ?? 0.72);
    this.swimPond = pond;
    this.host.setSelfPos(spot.x, spot.y);
    this.host.setSelfDir(Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? (Math.cos(a) < 0 ? 'left' : 'right') : Math.sin(a) < 0 ? 'up' : 'down');
    this.host.setSelfSwimming(true);
    this.host.hopSelf();
    this.host.broadcastSwim(true, pond.id);
    this.splashAt(spot.x, spot.y, 1.2);
    this.splashAt(spot.x + 18, spot.y + 6, 0.8);
    this.host.scatterDucks(spot.x, spot.y);
    parkAudio.sfx('splash');
    this.host.refreshPrompt();
  }

  /** Climbs out at the nearest dry bank point, facing away from the centre. */
  protected exitSwim(): void {
    const pond = this.swimPond;
    if (!pond) return;
    const p = this.host.selfPos();
    const a = pondAngle(pond, p.x, p.y);
    const edge = pondPoint(pond, a, 1.08);
    const out = this.host.walkableNear(edge.x, edge.y, Math.cos(a), Math.sin(a));
    this.swimPond = null;
    this.guideTarget = null;
    this.host.setSelfPos(out.x, out.y);
    this.host.setSelfSwimming(false);
    this.host.broadcastStand(pond.id);
    this.splashAt(p.x, p.y, 1.1);
    parkAudio.sfx('splash');
    this.host.refreshPrompt();
  }

  /**
   * Visitor movement while the mini-game layer owns the legs (swimming).
   * Returns true when it moved (or froze) the visitor this frame.
   */
  handleMovement(dt: number): boolean {
    if (this.dash) return this.dashMovement(dt);
    if (!this.swimPond) return false;
    const inp = this.host.input();
    const pond = this.swimPond;
    if (inp.len <= 0.08) {
      this.host.setSelfMoving(false);
      return true;
    }
    let vx = inp.vx;
    let vy = inp.vy;
    const len = Math.hypot(vx, vy);
    if (len > 1) {
      vx /= len;
      vy /= len;
    }
    const intensity = Math.min(1, Math.hypot(inp.vx, inp.vy));
    const speed = (inp.sprint ? 208 : 152) * intensity;
    const p = this.host.selfPos();
    let nx = p.x;
    let ny = p.y;
    if (pondNorm(pond, p.x + vx * speed * dt, p.y) <= 0.88) nx = p.x + vx * speed * dt;
    if (pondNorm(pond, nx, p.y + vy * speed * dt) <= 0.88) ny = p.y + vy * speed * dt;
    const dist = Math.hypot(nx - p.x, ny - p.y);
    this.host.setSelfPos(nx, ny);
    this.host.setSelfMoving(dist > 0.05);
    if (dist > 0.05) {
      const dir: Dir = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'up' : 'down';
      this.host.setSelfDir(dir);
      this.host.scatterDucks(nx, ny);
    }
    return true;
  }

  // ------------------------------------------------------------- Splash Dash --

  private startSplash(mode: 'paid' | 'free'): void {
    this.enterSwim(PONDS[0], { angle: SPLASH_ENTRY_ANGLE, r: 0.72 });
    this.splash = { stage: 'run', mode, step: 0, elapsed: 0, doneAt: 0 };
    this.buoyImgs.forEach((img) => img.setTexture('buoy').setVisible(true));
    this.guideTarget = SPLASH_TARGETS[0];
    this.publishSplash();
    this.host.refreshPrompt();
  }

  private endSplashCleanup(): void {
    this.splash = null;
    this.buoyImgs.forEach((img) => img.setVisible(false));
    this.guideTarget = null;
    this.host.setGame(null);
    this.host.refreshPrompt();
  }

  private publishSplash(): void {
    const s = this.splash;
    if (!s || s.stage !== 'run') return;
    const p = this.host.selfPos();
    const t = SPLASH_TARGETS[Math.min(s.step, SPLASH_TARGETS.length - 1)];
    const distM = Math.round(Math.hypot(t.x - p.x, t.y - p.y) / 10);
    const remain = Math.max(0, SPLASH_TIME_LIMIT - s.elapsed);
    this.host.setGame({
      title: '🏊 Splash Dash',
      big: remain.toFixed(1) + 's',
      sub:
        'Buoy ' + Math.min(s.step + 1, SPLASH_TARGETS.length) + '/' + SPLASH_TARGETS.length +
        ' · ' + distM + 'm · ' + s.elapsed.toFixed(1) + 's — swim for the gold ring!',
      pct: s.step / SPLASH_TARGETS.length,
      canStop: true,
    });
  }

  private finishSplash(completed: boolean): void {
    const s = this.splash;
    if (!s || s.stage === 'done') return;
    s.stage = 'done';
    s.doneAt = this.scene.time.now;
    this.guideTarget = null;
    const secs = s.elapsed.toFixed(1);
    let big: string;
    let result: string;
    if (!completed) {
      parkAudio.sfx('oops');
      big = '⏰ Out of time!';
      result =
        'You reached buoy ' + Math.min(s.step + 1, SPLASH_TARGETS.length) + ' of ' + SPLASH_TARGETS.length +
        '. Keep paddling — the pond is yours.';
    } else if (s.mode === 'paid' && s.elapsed <= SPLASH_WIN_TIME) {
      const coins = s.elapsed <= 12 ? 15 : s.elapsed <= 16 ? 12 : 10;
      const tier = s.elapsed <= 12 ? 'Gold swim! 🏆' : s.elapsed <= 16 ? 'Silver swim! 🥈' : 'Bronze swim! 🥉';
      this.host.awardWin('duck', coins);
      this.host.emoteSelf('jump');
      big = '🏊 ' + secs + 's';
      result = tier + ' You won a toy duck and ' + coins + ' coins!';
    } else if (s.mode === 'paid') {
      this.host.awardCoins(3);
      parkAudio.sfx('pop');
      big = '🏊 ' + secs + 's';
      result = 'Finished! A duck needs ' + SPLASH_WIN_TIME + 's or less — 3 coins for the swim. Fewer paddle wobbles next time!';
    } else {
      parkAudio.sfx(s.elapsed <= SPLASH_WIN_TIME ? 'win' : 'pop');
      big = '🏊 ' + secs + 's';
      result =
        s.elapsed <= SPLASH_WIN_TIME
          ? 'Lovely swimming! (Free race — no prize, but lovely splashes.)'
          : 'Finished! Free races never win prizes — try a ticket run!';
    }
    if (completed) {
      const p = this.host.selfPos();
      this.sparkleBurst(p.x, p.y - 40, 12);
    }
    this.host.setGame({ title: '🏊 Splash Dash', big, sub: result, pct: 1, canStop: false });
    this.host.toast(result);
  }

  private updateSplash(dt: number, time: number): void {
    const s = this.splash;
    if (!s) return;
    // Buoys bob on the water; the next one pulses invitingly.
    this.buoyImgs.forEach((img, i) => {
      const base = SPLASH_TARGETS[i];
      img.setY(base.y + Math.sin(time * 0.004 + i * 1.7) * 3);
      img.setRotation(Math.sin(time * 0.003 + i) * 0.08);
      const active = s.stage === 'run' && i === s.step;
      img.setScale(active ? 1 + Math.sin(time * 0.01) * 0.12 : 1);
    });
    if (s.stage === 'done') {
      if (time - s.doneAt > 2800) this.endSplashCleanup();
      return;
    }
    s.elapsed += dt;
    if (s.elapsed >= SPLASH_TIME_LIMIT) {
      this.finishSplash(false);
      return;
    }
    const p = this.host.selfPos();
    const t = SPLASH_TARGETS[s.step];
    if (t && Math.hypot(t.x - p.x, t.y - p.y) < 62) {
      const last = s.step === SPLASH_TARGETS.length - 1;
      this.buoyImgs[s.step].setTexture('buoy-done');
      this.splashAt(t.x, t.y + 6, 1.2);
      if (!last) {
        this.sparkleBurst(t.x, t.y - 24, 8);
        parkAudio.sfx('coin');
      }
      s.step += 1;
      if (s.step >= SPLASH_TARGETS.length) {
        this.finishSplash(true);
        return;
      }
      this.guideTarget = SPLASH_TARGETS[s.step];
    }
    this.publishSplash();
  }

  // -------------------------------------------------------------- Star Catch --

  private startStars(mode: 'paid' | 'free'): void {
    this.starCatch = {
      stage: 'run', mode, remain: STAR_TIME_LIMIT, caught: 0, streak: 0,
      spawnAt: 0, doneAt: 0,
    };
    this.duskImg?.setVisible(true);
    this.guideTarget = null;
    this.publishStars();
    this.host.refreshPrompt();
  }

  private clearStars(): void {
    for (const s of this.stars) {
      s.img.destroy();
      s.ring.destroy();
    }
    this.stars = [];
  }

  private endStarsCleanup(): void {
    this.starCatch = null;
    this.clearStars();
    this.duskImg?.setVisible(false);
    this.host.setGame(null);
    this.host.refreshPrompt();
  }

  private publishStars(): void {
    const s = this.starCatch;
    if (!s || s.stage !== 'run') return;
    this.host.setGame({
      title: '⭐ Star Catch',
      big: Math.max(0, s.remain).toFixed(0) + 's',
      sub:
        'Caught ' + s.caught + (s.streak >= 2 ? ' · 🔥 streak ×' + s.streak : '') +
        ' · need ' + STAR_WIN_COUNT + ' — stand in the ring as it lands!',
      pct: Math.min(1, s.caught / STAR_WIN_COUNT),
      canStop: true,
    });
  }

  private finishStars(): void {
    const s = this.starCatch;
    if (!s || s.stage === 'done') return;
    s.stage = 'done';
    s.doneAt = this.scene.time.now;
    const won = s.caught >= STAR_WIN_COUNT;
    let big: string;
    let result: string;
    if (s.mode === 'paid' && won) {
      const coins = s.caught >= 18 ? 15 : s.caught >= 15 ? 12 : 10;
      this.host.awardWin('trophy', coins);
      this.host.emoteSelf('jump');
      big = '⭐ ' + s.caught + ' caught!';
      result = 'You caught ' + s.caught + ' stars! A star trophy and ' + coins + ' coins are yours. 🌠';
    } else if (s.mode === 'paid' && s.caught >= 8) {
      this.host.awardCoins(4);
      parkAudio.sfx('pop');
      big = '⭐ ' + s.caught + ' caught!';
      result = 'You caught ' + s.caught + ' stars — ' + (STAR_WIN_COUNT - s.caught) + ' short of a trophy. 4 coins for the chasing!';
    } else if (s.mode === 'paid') {
      parkAudio.sfx('oops');
      big = '⭐ ' + s.caught + ' caught!';
      result = 'Only ' + s.caught + ' stars caught. The dusk is full of them — chase the rings and stand <em>in</em> them!';
    } else {
      parkAudio.sfx(won ? 'win' : 'pop');
      big = '⭐ ' + s.caught + ' caught!';
      result = won
        ? 'You caught ' + s.caught + ' stars! (Free play — no trophy, but the sky noticed.)'
        : 'You caught ' + s.caught + ' stars. (Free play — try a ticket run for a trophy!)';
    }
    const p = this.host.selfPos();
    this.sparkleBurst(p.x, p.y - 50, 12);
    this.host.setGame({ title: '⭐ Star Catch', big, sub: result, pct: 1, canStop: false });
    this.host.toast(result);
  }

  /** Picks a walkable landing spot in the plaza annulus near the visitor. */
  private starSpot(): { x: number; y: number } | null {
    const p = this.host.selfPos();
    for (let tries = 0; tries < 10; tries += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = PLAZA.r * (0.3 + Math.random() * 0.62);
      const x = PLAZA.x + Math.cos(a) * r;
      const y = PLAZA.y + Math.sin(a) * r * 0.82;
      const dSelf = Math.hypot(x - p.x, y - p.y);
      if (dSelf < 80 || dSelf > 460) continue;
      const spot = this.host.walkableNear(x, y, Math.cos(a), Math.sin(a));
      if (Math.hypot(spot.x - x, spot.y - y) < 26) return spot;
    }
    return null;
  }

  private updateStars(dt: number, time: number): void {
    const s = this.starCatch;
    if (!s) return;
    if (s.stage === 'done') {
      // Let resting stars twinkle out, then tidy up.
      for (const st of this.stars) st.img.setAlpha(Math.max(0, st.img.alpha - dt * 1.4));
      if (time - s.doneAt > 2600) this.endStarsCleanup();
      return;
    }
    s.remain -= dt;
    if (s.remain <= 0) {
      this.finishStars();
      return;
    }
    // Spawn the next falling star.
    if (time >= s.spawnAt && this.stars.length < STAR_MAX_ACTIVE) {
      const spot = this.starSpot();
      if (spot) {
        const img = this.scene.add.image(spot.x, spot.y - 260, 'game-star').setDepth(spot.y + 30).setScale(0.8);
        const ring = this.scene.add
          .image(spot.x, spot.y + 4, 'pond-ring')
          .setDepth(spot.y - 2)
          .setScale(0.55, 0.26)
          .setAlpha(0.85);
        this.stars.push({
          img, ring, gx: spot.x, gy: spot.y, t: 0, phase: 'fall', restAt: 0,
          spin: (Math.random() - 0.5) * 1.4,
        });
      }
      s.spawnAt = time + 850;
    }
    const p = this.host.selfPos();
    for (let i = this.stars.length - 1; i >= 0; i -= 1) {
      const st = this.stars[i];
      if (st.phase === 'fall') {
        st.t += dt * 1000;
        const k = Math.min(1, st.t / STAR_FALL_MS);
        const h = 260 * (1 - k * k * (3 - 2 * k));
        st.img.setPosition(st.gx, st.gy - h);
        st.img.setScale(0.8 + k * 0.4 + Math.sin(time * 0.012 + st.gx) * 0.06);
        st.img.setRotation(st.spin * k);
        st.ring.setScale(0.55 + k * 0.5, 0.26 + k * 0.22);
        st.ring.setAlpha(0.5 + k * 0.5);
        const dist = Math.hypot(st.gx - p.x, st.gy - p.y);
        if (h <= STAR_CATCH_H && dist <= STAR_CATCH_R) {
          s.caught += 1;
          s.streak += 1;
          this.sparkleBurst(st.gx, st.gy - 30, 10);
          parkAudio.sfx(s.streak % 3 === 0 ? 'win' : 'coin');
          st.img.destroy();
          st.ring.destroy();
          this.stars.splice(i, 1);
          continue;
        }
        if (k >= 1) {
          st.phase = 'rest';
          st.restAt = time;
          st.img.setPosition(st.gx, st.gy - 8);
          s.streak = 0;
          parkAudio.sfx('pop');
        }
      } else {
        const age = time - st.restAt;
        st.img.setAlpha(Math.max(0, 1 - age / 1100));
        st.ring.setAlpha(Math.max(0, 0.9 - age / 1100));
        if (age > 1100) {
          st.img.destroy();
          st.ring.destroy();
          this.stars.splice(i, 1);
        }
      }
    }
    this.publishStars();
  }

  // ----------------------------------------------------------------- loop ---

  update(dt: number, time: number): void {
    this.updateSwim(dt, time);
    this.updateDash(dt, time);
    this.updateSeek(dt, time);
    this.updateMilk(dt, time);
    this.updateSplash(dt, time);
    this.updateStars(dt, time);
    this.updateGuide(time);
  }

  protected updateSwim(dt: number, time: number): void {
    void dt;
    if (!this.swimPond) return;
    const p = this.host.selfPos();
    const every = this.host.selfMoving() ? 190 : 650;
    if (time - this.rippleAt > every) {
      this.rippleAt = time;
      this.splashAt(p.x + (Math.random() * 16 - 8), p.y + 10, this.host.selfMoving() ? 0.85 : 0.55);
    }
  }

  /** The guide arrow bobs over the visitor's head, pointing at the target. */
  protected updateGuide(time: number): void {
    if (!this.guideArrow) return;
    if (!this.guideTarget) {
      this.guideArrow.setVisible(false);
      return;
    }
    const p = this.host.selfPos();
    const dx = this.guideTarget.x - p.x;
    const dy = this.guideTarget.y - p.y;
    if (Math.hypot(dx, dy) < 30) {
      this.guideArrow.setVisible(false);
      return;
    }
    this.guideArrow.setVisible(true);
    this.guideArrow.setPosition(p.x + Math.cos(Math.atan2(dy, dx)) * 74, p.y - 92 + Math.sin(time * 0.006) * 5);
    this.guideArrow.setRotation(Math.atan2(dy, dx));
    this.guideArrow.setDepth(91000);
  }

  /** Ends any session (used when the scene shuts down). */
  destroy(): void {
    this.guideTarget = null;
    this.swimPond = null;
  }
}

export { shuffle, ITEM_NAMES };
export type { Actor, CharacterView };
