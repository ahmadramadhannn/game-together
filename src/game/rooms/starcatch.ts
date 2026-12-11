import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rgba, rr, star, strokeAt } from '../art';
import type { GameHudState } from '../park';
import type { GameId } from '../games/booths';
import { t } from '../../i18n';
import { RoomGame, type RoomBlock } from './room-base';
import { difficultyFor } from '../bests';
import { addBackdrop, lanternString, nightSky, stoneTile, starDecor, vignette } from './paint';

const W = 1440;
const H = 920;
const TIME = 30;
const TARGET = 12;
const SPAWN_EVERY = 560;
const FALL_MIN = 1100;
const FALL_MAX = 1700;
const AREA = { x0: 240, y0: 300, x1: 1200, y1: 800 };

interface Falling {
  x: number;
  groundY: number;
  born: number;
  fall: number;
  image: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Image;
  done: boolean;
}

export function starTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(96, 96);
  const glow = ctx.createRadialGradient(48, 48, 6, 48, 48, 46);
  glow.addColorStop(0, 'rgba(255, 238, 160, 0.8)');
  glow.addColorStop(0.5, 'rgba(255, 214, 94, 0.3)');
  glow.addColorStop(1, 'rgba(255, 214, 94, 0)');
  fillAt(ctx, glow, () => ellipse(ctx, 48, 48, 46, 46));
  fillAt(ctx, '#ffd65e', () => star(ctx, 48, 48, 27, 5, 0.46));
  strokeAt(ctx, '#fff7d0', 3, () => star(ctx, 48, 48, 27, 5, 0.46));
  fillAt(ctx, '#fffdf0', () => star(ctx, 45, 43, 11, 5, 0.44));
  return canvas;
}

export function landingRingTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(136, 76);
  fillAt(ctx, 'rgba(255, 236, 160, 0.34)', () => ellipse(ctx, 68, 38, 58, 24));
  ctx.save();
  ctx.setLineDash([9, 8]);
  strokeAt(ctx, 'rgba(255, 236, 160, 0.95)', 3, () => ellipse(ctx, 68, 38, 50, 18));
  ctx.restore();
  strokeAt(ctx, 'rgba(255, 246, 200, 0.8)', 3, () => ellipse(ctx, 68, 38, 56, 22));
  return canvas;
}

export class StarCatchRoom extends RoomGame {
  readonly id: GameId = 'game-stars';
  readonly title = '⭐ Star Catch';
  readonly width = W;
  readonly height = H;
  override readonly fitCamera = true;
  override readonly start = { x: W / 2, y: 780 };

  private readonly stars: Falling[] = [];
  private stage: 'run' | 'done' = 'run';
  private startedAt = 0;
  private nextSpawn = 0;
  private remain = TIME;
  private caught = 0;
  private streak = 0;
  private best = 0;
  private wins = false;
  private coins = 0;
  private lastHud = -1;

  create(): void {
    const scene = this.shell.gameScene;
    addBackdrop(scene, 'stars', W, H, (ctx) => {
      nightSky(ctx, W, H);
      // Terrace platform fills everything below the balustrade.
      ctx.save();
      ctx.translate(0, 300);
      stoneTile(ctx, W, H - 300, 58, '#d9cdb4');
      // Cool moonlight wash over the stone.
      ctx.fillStyle = 'rgba(64, 56, 118, 0.22)';
      ctx.fillRect(0, 0, W, H - 300);
      ctx.restore();
      const edge = ctx.createLinearGradient(0, 300, 0, 372);
      edge.addColorStop(0, 'rgba(12, 9, 24, 0.72)');
      edge.addColorStop(1, 'rgba(12, 9, 24, 0)');
      ctx.fillStyle = edge;
      ctx.fillRect(0, 300, W, 72);
      // Balustrade across the top of the terrace.
      for (let x = 0; x < W; x += 34) {
        fillAt(ctx, '#d8ccb0', () => rr(ctx, x + 8, 250, 16, 46, 6));
      }
      fillAt(ctx, '#e6dcc2', () => rr(ctx, 0, 238, W, 16, 8));
      fillAt(ctx, 'rgba(255,255,255,0.25)', () => ctx.fillRect(0, 240, W, 4));
      // Planters and benches on the terrace.
      for (const x of [170, 1270]) {
        fillAt(ctx, '#9c8c6f', () => rr(ctx, x - 46, 470, 92, 70, 10));
        fillAt(ctx, '#4f8b58', () => ellipse(ctx, x, 452, 50, 34));
        fillAt(ctx, '#6fb06c', () => ellipse(ctx, x - 14, 440, 26, 20));
      }
      for (const x of [520, 920]) {
        fillAt(ctx, 'rgba(30, 22, 40, 0.25)', () => ellipse(ctx, x, 578, 84, 12));
        fillAt(ctx, '#6f5236', () => {
          rr(ctx, x - 74, 552, 12, 26, 4);
          rr(ctx, x + 62, 552, 12, 26, 4);
          rr(ctx, x - 74, 462, 10, 96, 4);
          rr(ctx, x + 64, 462, 10, 96, 4);
        });
        fillAt(ctx, '#b57c4c', () => {
          rr(ctx, x - 80, 530, 160, 14, 6);
          rr(ctx, x - 80, 548, 160, 13, 6);
        });
        fillAt(ctx, '#c98f5a', () => {
          rr(ctx, x - 78, 466, 156, 10, 5);
          rr(ctx, x - 78, 482, 156, 10, 5);
          rr(ctx, x - 78, 498, 156, 10, 5);
        });
        fillAt(ctx, 'rgba(255, 236, 196, 0.22)', () => rr(ctx, x - 80, 530, 160, 4, 2));
      }
      // Terrace border inlay.
      strokeAt(ctx, 'rgba(214, 198, 164, 0.7)', 3, () => rr(ctx, 70, 360, W - 140, H - 430, 18));
      strokeAt(ctx, 'rgba(214, 198, 164, 0.4)', 2, () => rr(ctx, 86, 376, W - 172, H - 462, 14));
      // Scattered rose petals and lantern light pools.
      for (let i = 0; i < 40; i += 1) {
        const x = 120 + ((i * 271) % (W - 240));
        const y = 380 + ((i * 173) % 470);
        fillAt(ctx, 'rgba(255, 226, 170, 0.16)', () => ellipse(ctx, x, y, 18, 7));
      }
      // Lantern strings over the terrace.
      lanternString(ctx, -20, 150, 740, 190, 70, 6);
      lanternString(ctx, 700, 190, 1460, 150, 70, 6);
      starDecor(ctx, 180, 110, 9);
      starDecor(ctx, 1260, 96, 11);
      starDecor(ctx, 960, 150, 8);
      vignette(ctx, W, H, 0.45);
    });

    const fountain = scene.add.graphics().setDepth(640);
    // Lower basin: stone rim, then water.
    fountain.fillStyle(0x9c8f74, 1);
    fountain.fillEllipse(720, 650, 248, 108);
    fountain.fillStyle(0xd6c9ab, 1);
    fountain.fillEllipse(720, 642, 248, 108);
    fountain.fillStyle(0x8fd4e8, 1);
    fountain.fillEllipse(720, 638, 206, 84);
    fountain.fillStyle(0xbdeaf4, 0.55);
    fountain.fillEllipse(720, 632, 160, 60);
    // Pedestal and upper bowl.
    fountain.fillStyle(0xa8997c, 1);
    fountain.fillRect(706, 566, 28, 76);
    fountain.fillStyle(0xd6c9ab, 1);
    fountain.fillEllipse(720, 560, 150, 40);
    fountain.fillStyle(0x9c8f74, 1);
    fountain.fillEllipse(720, 566, 150, 30);
    fountain.fillStyle(0x8fd4e8, 1);
    fountain.fillEllipse(720, 562, 126, 24);
    fountain.fillStyle(0xc9bda1, 1);
    fountain.fillEllipse(720, 548, 26, 12);
    // Water arcs from the bowl into the basin.
    fountain.lineStyle(3, 0xbfeaf5, 0.85);
    for (const side of [-1, 1]) {
      fountain.beginPath();
      fountain.moveTo(720 + side * 62, 560);
      fountain.lineTo(720 + side * 96, 600);
      fountain.lineTo(720 + side * 88, 634);
      fountain.strokePath();
    }
    fountain.fillStyle(0xe8faff, 0.9);
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      fountain.fillCircle(720 + Math.cos(a) * 74, 616 + Math.sin(a) * 22, 2.4);
    }
    this.blockersList.push({ kind: 'rect', x: 720, y: 620, w: 250, h: 110 });
    for (const x of [520, 920]) this.blockersList.push({ kind: 'rect', x, y: 530, w: 170, h: 46 });
    for (const x of [170, 1270]) this.blockersList.push({ kind: 'circle', x, y: 470, r: 56 });

    if (!scene.textures.exists('room-star')) scene.textures.addCanvas('room-star', starTexture());
    if (!scene.textures.exists('room-landing')) scene.textures.addCanvas('room-landing', landingRingTexture());
    // The clock is armed on the first update() (see update()): a stopped
    // room scene's clock can still read its boot-time value in create().
    scene.cameras.main.fadeIn(360, 8, 6, 20);
    this.shell.toast(t('Lantern-stars drift down over the terrace — stand in a dashed ring as one lands.'));
    this.hud();
  }

  private readonly blockersList: RoomBlock[] = [];

  blockers(): RoomBlock[] {
    return this.blockersList;
  }

  update(_dt: number, time: number): void {
    if (this.stage !== 'run') return;
    if (this.startedAt === 0) {
      this.startedAt = time;
      this.nextSpawn = time + 500;
    }
    this.remain = Math.max(0, TIME - (time - this.startedAt) / 1000);
    if (time >= this.nextSpawn && this.stars.filter((s) => !s.done).length < 5) {
      this.nextSpawn = time + SPAWN_EVERY;
      this.spawn(time);
    }
    const p = this.shell.player;
    for (const s of this.stars) {
      if (s.done) continue;
      const t = Math.min(1, (time - s.born) / s.fall);
      const y = s.groundY - 420 * (1 - t);
      s.image.setPosition(s.x, y).setDepth(y + 40);
      s.glow.setPosition(s.x, y).setDepth(y + 39);
      s.shadow.setAlpha(0.12 + t * 0.3).setScale(0.55 + t * 0.45);
      const d = Math.hypot(s.x - p.x, s.groundY - p.y);
      if (d < 70 && y > s.groundY - 150) {
        this.catchStar(s, time);
        continue;
      }
      if (t >= 1 && time - s.born >= s.fall + 420) this.missStar(s);
    }
    if (this.caught >= TARGET) {
      this.finishRun(true);
      return;
    }
    if (this.remain <= 0) {
      this.finishRun(false);
      return;
    }
    if (time - this.lastHud > 100) {
      this.lastHud = time;
      this.hud();
    }
  }

  private canStand(x: number, y: number): boolean {
    for (const b of this.blockersList) {
      if (b.kind === 'rect') {
        if (Math.abs(x - b.x) < b.w / 2 + 46 && Math.abs(y - b.y) < b.h / 2 + 46) return false;
      } else if (Math.hypot(x - b.x, y - b.y) < b.r + 52) return false;
    }
    return x > AREA.x0 && x < AREA.x1 && y > AREA.y0 && y < AREA.y1;
  }

  private spawn(time: number): void {
    const scene = this.shell.gameScene;
    let x = W / 2;
    let y = 700;
    for (let i = 0; i < 30; i += 1) {
      const tx = AREA.x0 + Math.random() * (AREA.x1 - AREA.x0);
      const ty = AREA.y0 + 80 + Math.random() * (AREA.y1 - AREA.y0 - 80);
      if (this.canStand(tx, ty)) {
        x = tx;
        y = ty;
        break;
      }
    }
    const ring = scene.add.image(x, y, 'room-landing').setOrigin(0.5).setDepth(y - 3);
    scene.tweens.add({ targets: ring, alpha: 0.5, scaleX: 0.92, scaleY: 0.92, duration: 520, yoyo: true, repeat: -1 });
    const shadow = scene.add.image(x, y, 'room-landing').setTint(0x1a1430).setAlpha(0.25).setScale(0.5).setDepth(y - 2);
    const glow = scene.add.image(x, y - 420, 'room-star').setScale(1.2).setAlpha(0.6).setDepth(y - 420 + 39);
    const image = scene.add.image(x, y - 420, 'room-star').setDepth(y - 420 + 40);
    scene.tweens.add({ targets: glow, alpha: 0.3, scaleX: 1.5, scaleY: 1.5, duration: 480, yoyo: true, repeat: -1 });
    // Streak-based difficulty (feedback 6.3): repeated losses slow the
    // stars, repeated wins hurry them up.
    this.stars.push({ x, groundY: y, born: time, fall: (FALL_MIN + Math.random() * (FALL_MAX - FALL_MIN)) * difficultyFor('game-stars'), image, glow, shadow, ring, done: false });
  }

  private catchStar(s: Falling, time: number): void {
    s.done = true;
    this.caught += 1;
    this.streak += 1;
    this.best = Math.max(this.best, this.streak);
    s.image.destroy();
    s.glow.destroy();
    s.shadow.destroy();
    s.ring.destroy();
    const scene = this.shell.gameScene;
    for (let i = 0; i < 9; i += 1) {
      const dot = scene.add.circle(s.x, s.groundY - 30, 3, 0xffd65e).setDepth(s.groundY + 50);
      const a = Math.random() * Math.PI * 2;
      scene.tweens.add({
        targets: dot,
        x: s.x + Math.cos(a) * 80,
        y: s.groundY - 30 + Math.sin(a) * 60,
        alpha: 0,
        scale: 0.3,
        duration: 420,
        onComplete: () => dot.destroy(),
      });
    }
    const label = scene.add
      .text(s.x, s.groundY - 60, this.streak > 1 ? t('+1 ×{streak}', { streak: this.streak }) : '+1', {
        fontFamily: '"Baloo 2", "Nunito", system-ui, sans-serif',
        fontSize: '22px',
        fontStyle: '800',
        color: '#ffe9a8',
        stroke: '#3a2a5a',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(90000);
    scene.tweens.add({ targets: label, y: label.y - 42, alpha: 0, duration: 800, onComplete: () => label.destroy() });
    this.shell.player.view.hop();
    if (this.streak > 0 && this.streak % 4 === 0) this.shell.toast(t('{streak} in a row! A bonus coin.', { streak: this.streak }));
    this.hud();
  }

  private missStar(s: Falling): void {
    s.done = true;
    this.streak = 0;
    const scene = this.shell.gameScene;
    scene.tweens.add({
      targets: [s.image, s.glow, s.shadow, s.ring],
      alpha: 0,
      duration: 260,
      onComplete: () => {
        s.image.destroy();
        s.glow.destroy();
        s.shadow.destroy();
        s.ring.destroy();
      },
    });
  }

  private finishRun(won: boolean): void {
    this.stage = 'done';
    this.wins = won;
    for (const s of this.stars) {
      if (s.done) continue;
      s.done = true;
      s.image.destroy();
      s.glow.destroy();
      s.shadow.destroy();
      s.ring.destroy();
    }
    this.stars.length = 0;
    this.coins = (won ? 30 : 6) + Math.floor(this.caught / 4) * 2;
    this.shell.player.view.emote(won ? 'jump' : 'laugh');
    this.shell.finish(
      {
        coins: this.coins,
        prize: won ? 'kite' : undefined,
        score: this.caught,
        message: won
          ? t('⭐ {caught} stars caught — a kite and {coins} coins!', { caught: this.caught, coins: this.coins })
          : t('⭐ {caught}/{target} stars — {coins} coins for the night sky.', { caught: this.caught, target: TARGET, coins: this.coins }),
      },
      won ? t('TWELVE!') : t('TIME!'),
      won
        ? t('Best streak ×{best} · a pocketful of lantern light.', { best: this.best })
        : t('{caught}/{target} caught · best streak ×{best}', { caught: this.caught, target: TARGET, best: this.best }),
    );
  }

  hud(): void {
    this.shell.hud(this.hudState());
  }

  hudState(): GameHudState {
    if (this.stage === 'done') {
      return { title: t(this.title), big: this.wins ? t('TWELVE!') : t('TIME!'), sub: t('Back to the park…'), pct: this.caught / TARGET, canStop: false };
    }
    return {
      title: t(this.title),
      big: String(this.caught),
      sub: t('of {target} · {time}s left · streak ×{streak}', { target: TARGET, time: Math.ceil(this.remain), streak: this.streak }),
      pct: this.caught / TARGET,
      canStop: false,
    };
  }

  override speed(): number {
    return 292;
  }
}
