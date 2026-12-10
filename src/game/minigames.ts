import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rr, rgba, star, strokeAt } from './art';
import { CharacterView, type Actor } from './character-view';
import { splashRingTexture } from './actions';
import { EAST_POND, POND, isWalkable } from './world';
import { ITEM_NAMES, type Dir, type EmoteKind, type ItemKind } from '../shared/protocol';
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

  /** Game-specific scenery goes here in subclasses via buildBoards(). */
  protected buildBoards(): void {
    /* pond-only base class */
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
    return false;
  }

  /** True when the session locks the visitor's legs (milking, countdowns). */
  isMovementLocked(): boolean {
    return false;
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

  /** Handles an E/tap whose target belongs to a mini-game. True when eaten. */
  handlePlayTarget(target: string): boolean {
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
    return false;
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
