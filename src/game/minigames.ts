import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rr, rgba, star, strokeAt } from './art';
import { CharacterView, type Actor } from './character-view';
import { splashRingTexture } from './actions';
import { EAST_POND, POND, isWalkable, moveWithCollision } from './world';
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
    return this.dash !== null || this.seek !== null;
  }

  /** True when the session locks the visitor's legs (milking, countdowns). */
  isMovementLocked(): boolean {
    return this.dash?.stage === 'countdown';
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
    if (this.swimPond && target === this.swimPond.id) {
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
    /* no free-swim action */
  }

  /** Esc/✕ on the game panel. True when a session was ended. */
  quitGame(): boolean {
    if (this.seek) {
      this.endSeekCleanup();
      this.host.toast('Hide & Seek ended — hiders coming out!');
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

  // -------------------------------------------------------------- swimming ---

  /** Steps off the bank into a pond: sunken pose, tint, splash, broadcast. */
  protected enterSwim(pond: PondDef): void {
    const p = this.host.selfPos();
    const a = pondAngle(pond, p.x, p.y);
    const spot = pondPoint(pond, a, 0.72);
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

  // ----------------------------------------------------------------- loop ---

  update(dt: number, time: number): void {
    this.updateSwim(dt, time);
    this.updateDash(dt, time);
    this.updateSeek(dt, time);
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
