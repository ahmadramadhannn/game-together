import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rgba, rr, strokeAt } from '../art';
import type { GameHudState } from '../park';
import type { GameId } from '../games/booths';
import { t } from '../../i18n';
import { RoomGame, type RoomBlock, type RoomShellView } from './room-base';
import { addBackdrop, flowerPatch, grassBase, hedgeBorder, ropeFence, treeBlob, vignette } from './paint';

const W = 2000;
const H = 1400;
const CENTER = { x: 1000, y: 700 };
const RX = 700;
const RY = 430;
const TIME = 45;
const WIN_TIME = 30;
/** Touch devices get touch wording in the HUD hint (no Shift key). */
const TOUCH = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

/** Flags: the last one is the chequered finish banner. */
const ANGLES = [90, 22, -38, -90, -142, 158];
const FLAG_POINTS = ANGLES.map((deg) => {
  const a = (deg * Math.PI) / 180;
  return { x: CENTER.x + Math.cos(a) * RX, y: CENTER.y + Math.sin(a) * RY };
});
const START = FLAG_POINTS[0];

export function flagTexture(index: number, finish: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(96, 150);
  const base = 142;
  const colours = ['#ff7a6f', '#ffc857', '#58c7e8', '#a78bfa', '#8dd5c7'];
  const colour = finish ? '#fff9e8' : colours[index % colours.length];
  fillAt(ctx, 'rgba(40, 30, 20, 0.2)', () => ellipse(ctx, 48, base, 34, 8));
  fillAt(ctx, '#7a5339', () => rr(ctx, 42, 18, 7, base - 18, 3));
  fillAt(ctx, '#f5d36a', () => ellipse(ctx, 45, 16, 7, 7));
  if (!finish) {
    fillAt(ctx, colour, () => {
      ctx.beginPath();
      ctx.moveTo(49, 24);
      ctx.quadraticCurveTo(72, 26, 88, 40);
      ctx.quadraticCurveTo(72, 56, 49, 64);
      ctx.closePath();
      ctx.fill();
    });
    fillAt(ctx, 'rgba(255,255,255,0.4)', () => {
      ctx.beginPath();
      ctx.moveTo(51, 27);
      ctx.lineTo(78, 35);
      ctx.lineTo(51, 40);
      ctx.closePath();
      ctx.fill();
    });
    fillAt(ctx, '#fffaf0', () => ellipse(ctx, 63, 44, 11, 11));
    ctx.fillStyle = '#453126';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 14px "Baloo 2", "Nunito", system-ui, sans-serif';
    ctx.fillText(String(index + 1), 63, 45);
  } else {
    // Chequered finish pennant.
    const cell = 9;
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#fff9e8' : '#3f3545';
        ctx.fillRect(50 + col * cell, 26 + row * cell, cell, cell);
      }
    }
    ctx.fillStyle = '#fff9e8';
    ctx.textAlign = 'center';
    ctx.font = '800 13px "Baloo 2", "Nunito", system-ui, sans-serif';
    ctx.fillText(t('FINISH'), 48, 96);
  }
  return canvas;
}

export function groundRingTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(150, 90);
  fillAt(ctx, 'rgba(255, 214, 94, 0.22)', () => ellipse(ctx, 75, 46, 62, 26));
  strokeAt(ctx, '#ffc857', 5, () => ellipse(ctx, 75, 46, 54, 21));
  ctx.save();
  ctx.setLineDash([9, 8]);
  strokeAt(ctx, 'rgba(255, 255, 255, 0.9)', 2, () => ellipse(ctx, 75, 46, 62, 26));
  ctx.restore();
  fillAt(ctx, '#fff7df', () => {
    ctx.beginPath();
    ctx.moveTo(75, 30);
    ctx.lineTo(84, 42);
    ctx.lineTo(66, 42);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(75, 44);
    ctx.lineTo(84, 56);
    ctx.lineTo(66, 56);
    ctx.closePath();
    ctx.fill();
  });
  return canvas;
}

export class FlagDashRoom extends RoomGame {
  readonly id: GameId = 'game-flag-dash';
  readonly title = '🚩 Flag Dash';
  readonly width = W;
  readonly height = H;
  override readonly start = { x: START.x, y: START.y + 54 };

  private readonly flags: Phaser.GameObjects.Image[] = [];
  private ring?: Phaser.GameObjects.Image;
  private arrow?: Phaser.GameObjects.Triangle;
  private stage: 'countdown' | 'run' | 'done' = 'countdown';
  private countdownEnds = 0;
  private startedAt = 0;
  private next = 1;
  private remain = TIME;
  private doneAt = 0;
  private success = false;
  private coins = 0;
  private lastHud = -1;

  create(): void {
    const scene = this.shell.gameScene;
    addBackdrop(scene, 'flagdash', W, H, (ctx) => {
      grassBase(ctx, W, H, 11, '#8fd08a');
      // A packed-dirt running lane with a chalked centre line.
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(CENTER.x, CENTER.y, RX, RY, 0, 0, Math.PI * 2);
      ctx.lineWidth = 200;
      ctx.strokeStyle = '#e7cfa0';
      ctx.stroke();
      ctx.lineWidth = 186;
      ctx.strokeStyle = '#efdcb2';
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#fff8e8';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(CENTER.x, CENTER.y, RX + 100, RY + 100, 0, 0, Math.PI * 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255, 250, 234, 0.8)';
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(CENTER.x, CENTER.y, RX - 100, RY - 100, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([30, 26]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255, 251, 236, 0.65)';
      ctx.beginPath();
      ctx.ellipse(CENTER.x, CENTER.y, RX, RY, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // Hoof-worn patches on the lane.
      for (let i = 0; i < 30; i += 1) {
        const a = (i / 30) * Math.PI * 2;
        const cx = CENTER.x + Math.cos(a) * (RX + (i % 3 - 1) * 42);
        const cy = CENTER.y + Math.sin(a) * (RY + (i % 3 - 1) * 34);
        fillAt(ctx, 'rgba(196, 160, 104, 0.28)', () => ellipse(ctx, cx, cy, 26, 12));
      }
      // Infield daisies and a picnic blanket.
      for (let i = 0; i < 18; i += 1) {
        const a = (i / 18) * Math.PI * 2;
        const cx = CENTER.x + Math.cos(a) * (RX * 0.42);
        const cy = CENTER.y + Math.sin(a) * (RY * 0.42);
        fillAt(ctx, '#fffbe6', () => ellipse(ctx, cx, cy, 4, 4));
      }
      fillAt(ctx, '#ff9f8f', () => rr(ctx, 930, 640, 128, 92, 10));
      fillAt(ctx, '#ffe0d6', () => {
        for (let i = 0; i < 4; i += 1) ctx.fillRect(930 + i * 32, 640, 16, 92);
        for (let i = 0; i < 3; i += 1) ctx.fillRect(930, 640 + i * 31, 128, 14);
      });
      fillAt(ctx, '#8a6748', () => rr(ctx, 900, 690, 34, 34, 5));
      fillAt(ctx, '#ffd166', () => ellipse(ctx, 1130, 706, 18, 12));
      // Hay bales and a water trough outside the loop.
      const bale = (x: number, y: number) => {
        fillAt(ctx, '#e8c96a', () => rr(ctx, x - 52, y - 44, 104, 44, 12));
        fillAt(ctx, '#f4de95', () => rr(ctx, x - 52, y - 44, 104, 14, 8));
        strokeAt(ctx, '#c9a44e', 2, () => {
          ctx.moveTo(x - 44, y - 26);
          ctx.lineTo(x + 44, y - 26);
          ctx.moveTo(x - 44, y - 12);
          ctx.lineTo(x + 44, y - 12);
        });
      };
      bale(250, 560);
      bale(330, 540);
      bale(1640, 620);
      // Spectator fence along the south straight.
      for (let x = 520; x <= 1480; x += 96) {
        fillAt(ctx, '#b98a5c', () => rr(ctx, x, 1244, 10, 44, 3));
      }
      strokeAt(ctx, '#d8b184', 6, () => {
        ctx.moveTo(516, 1252);
        ctx.lineTo(1484, 1252);
        ctx.moveTo(516, 1276);
        ctx.lineTo(1484, 1276);
      });
      // Pennant bunting along the north treeline.
      strokeAt(ctx, 'rgba(90, 70, 50, 0.5)', 2, () => {
        ctx.moveTo(280, 150);
        ctx.quadraticCurveTo(1000, 220, 1720, 150);
      });
      for (let i = 0; i < 14; i += 1) {
        const t = i / 13;
        const x = 280 + (1720 - 280) * t;
        const y = 150 + Math.sin(Math.PI * t) * 62;
        const colours = ['#ff7a6f', '#ffc857', '#58c7e8', '#a78bfa', '#8dd5c7'];
        fillAt(ctx, colours[i % colours.length], () => {
          ctx.beginPath();
          ctx.moveTo(x - 9, y);
          ctx.lineTo(x + 9, y);
          ctx.lineTo(x, y + 24);
          ctx.closePath();
          ctx.fill();
        });
      }
      hedgeBorder(ctx, W, H, 66, '#4c855a');
      const trees = [
        [180, 300, 54],
        [420, 200, 46],
        [1720, 240, 58],
        [1880, 520, 48],
        [240, 1180, 52],
        [1780, 1180, 56],
      ] as const;
      trees.forEach(([x, y, r], i) => treeBlob(ctx, x, y, r, i + 3));
      flowerPatch(ctx, 300, 760, 90, 2);
      flowerPatch(ctx, 1660, 880, 96, 7);
      flowerPatch(ctx, 1040, 220, 80, 5);
      ropeFence(ctx, 120, 1200, 520, 1240);
      ropeFence(ctx, 1480, 1240, 1880, 1200);
      vignette(ctx, W, H, 0.26);
    });

    // Grandstand on the north side of the loop.
    const stand = scene.add.graphics().setDepth(CENTER.y - RY - 130);
    stand.fillStyle(0xe9d7b4, 1);
    stand.fillRoundedRect(760, CENTER.y - RY - 180, 480, 78, 14);
    stand.fillStyle(0xd2b98d, 1);
    stand.fillRect(780, CENTER.y - RY - 118, 440, 16);
    for (let i = 0; i < 6; i += 1) {
      stand.fillStyle(0xff8f8a, 1);
      stand.fillCircle(800 + i * 78, CENTER.y - RY - 148, 13);
    }
    const sign = scene.add
      .text(1000, CENTER.y - RY - 210, t('MEADOW SPRINT'), {
        fontFamily: '"Baloo 2", "Nunito", system-ui, sans-serif',
        fontSize: '34px',
        fontStyle: '800',
        color: '#fff7e2',
        stroke: '#4a3a26',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(CENTER.y - RY - 210);

    for (let i = 0; i < FLAG_POINTS.length; i += 1) {
      const key = 'dash-flag-' + i;
      if (scene.textures.exists(key)) scene.textures.remove(key);
      scene.textures.addCanvas(key, flagTexture(i, i === FLAG_POINTS.length - 1));
      const p = FLAG_POINTS[i];
      const flag = scene.add.image(p.x, p.y, key).setOrigin(0.5, 1).setDepth(p.y).setScale(1.18);
      this.flags.push(flag);
      if (i === 0) {
        scene.add
          .text(p.x, p.y + 26, t('START'), {
            fontFamily: '"Baloo 2", "Nunito", system-ui, sans-serif',
            fontSize: '22px',
            fontStyle: '800',
            color: '#3f3545',
          })
          .setOrigin(0.5)
          .setDepth(p.y - 2);
      }
    }

    if (!scene.textures.exists('dash-ground-ring')) scene.textures.addCanvas('dash-ground-ring', groundRingTexture());
    this.ring = scene.add.image(FLAG_POINTS[1].x, FLAG_POINTS[1].y - 4, 'dash-ground-ring').setOrigin(0.5).setDepth(FLAG_POINTS[1].y - 6);
    scene.tweens.add({ targets: this.ring, scaleX: 1.12, scaleY: 1.12, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.arrow = scene.add
      .triangle(0, 0, 0, -16, 20, 12, -20, 12, 0xffc857)
      .setScrollFactor(0)
      .setDepth(9000)
      .setVisible(false)
      .setStrokeStyle(3, 0x3f3545);
    void sign;

    // Countdown armed on first update() — a stopped scene's clock can read
    // its boot-time value in create(), which would skip the countdown.
    this.hud();
    scene.cameras.main.fadeIn(300, 18, 26, 16);
  }

  blockers(): RoomBlock[] {
    return [{ kind: 'rect', x: CENTER.x, y: CENTER.y - RY - 140, w: 520, h: 100 }];
  }

  update(_dt: number, time: number): void {
    if (this.stage === 'countdown') {
      if (this.countdownEnds === 0) this.countdownEnds = time + 2400;
      if (time >= this.countdownEnds) {
        this.stage = 'run';
        this.startedAt = time;
        this.remain = TIME;
        this.shell.player.view.hop();
        this.shell.toast(t('Go! Chase the numbered flags around the loop.'));
      }
      this.hudIfDirty(time, 100);
      return;
    }
    if (this.stage !== 'run') return;
    this.remain = Math.max(0, TIME - (time - this.startedAt) / 1000);
    const p = this.shell.player;
    const target = FLAG_POINTS[this.next];
    this.aimAt(target.x, target.y);
    if (Math.hypot(p.x - target.x, p.y - target.y) < 74) {
      const flag = this.flags[this.next];
      flag.setAlpha(0.55);
      this.shell.gameScene.tweens.add({ targets: flag, y: flag.y - 16, duration: 170, yoyo: true });
      this.shell.player.view.hop();
      this.next += 1;
      if (this.next >= FLAG_POINTS.length) {
        this.finishRun(time);
        return;
      }
      const nt = FLAG_POINTS[this.next];
      this.ring?.setPosition(nt.x, nt.y - 4).setDepth(nt.y - 6);
      this.shell.toast(this.next === FLAG_POINTS.length - 1 ? t('Last flag — back to the finish!') : t('Flag {n} done!', { n: this.next }));
    }
    if (this.remain <= 0) {
      this.finishRun(time);
      return;
    }
    this.hudIfDirty(time, 110);
  }

  /** Points a little compass arrow at the next flag when it is off-screen. */
  private aimAt(x: number, y: number): void {
    if (!this.arrow) return;
    const cam = this.shell.gameScene.cameras.main;
    const view = cam.worldView;
    if (view.contains(x, y)) {
      this.arrow.setVisible(false);
      return;
    }
    const cx = cam.width / 2;
    const cy = cam.height / 2;
    const angle = Math.atan2(y - (cam.scrollY + cy), x - (cam.scrollX + cx));
    const radius = Math.min(cam.width, cam.height) * 0.34;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    this.arrow.setVisible(true).setPosition(px, py).setRotation(angle + Math.PI / 2).setAlpha(0.9);
  }

  private finishRun(time: number): void {
    this.stage = 'done';
    this.doneAt = time;
    this.ring?.setVisible(false);
    this.arrow?.setVisible(false);
    const used = (time - this.startedAt) / 1000;
    this.success = this.remain > 0 && used <= WIN_TIME;
    this.coins = this.success ? 30 : 8;
    this.shell.player.view.emote(this.success ? 'jump' : 'laugh');
    this.shell.finish(
      {
        coins: this.coins,
        prize: this.success ? 'medal' : undefined,
        timeMs: Math.round(used * 1000),
        message: this.success
          ? t('🏁 Meadow Sprint cleared in {time}s — a medal and 30 coins!', { time: used.toFixed(1) })
          : this.remain <= 0
            ? t('🏁 Finished in {time}s — out of time. 8 coins for the run.', { time: used.toFixed(1) })
            : t('🏁 Finished in {time}s — 8 coins for the run.', { time: used.toFixed(1) }),
      },
      this.success ? t('FINISH!') : this.remain <= 0 ? t('TIME!') : t('FINISHED'),
      this.success
        ? t('{time}s · medal run!', { time: used.toFixed(1) })
        : t('{time}s · medal time is {limit}s', { time: used.toFixed(1), limit: WIN_TIME }),
    );
  }

  private hudIfDirty(time: number, ms: number): void {
    if (time - this.lastHud < ms) return;
    this.lastHud = time;
    this.hud();
  }

  hud(): void {
    this.shell.hud(this.hudState());
  }

  hudState(): GameHudState {
    if (this.stage === 'countdown') {
      return { title: t(this.title), big: t('READY'), sub: t('Chase the flags in order: 1 · 2 · 3 · 4 · 5 · finish.'), pct: 0, canStop: false };
    }
    if (this.stage === 'done') {
      return { title: t(this.title), big: this.success ? t('FINISH!') : t('TIME!'), sub: t('Back to the park…'), pct: 1, canStop: false };
    }
    const p = this.shell.player;
    const goal = FLAG_POINTS[this.next];
    const d = Math.round(Math.hypot(goal.x - p.x, goal.y - p.y) / 10);
    return {
      title: t(this.title),
      big: this.remain.toFixed(1) + 's',
      sub: TOUCH
        ? t('Flag {n}/{total} · {d} m away · push the stick to sprint', { n: this.next + 1, total: FLAG_POINTS.length, d })
        : t('Flag {n}/{total} · {d} m away · hold Shift to sprint', { n: this.next + 1, total: FLAG_POINTS.length, d }),
      pct: this.next / FLAG_POINTS.length,
      canStop: false,
    };
  }

  leave(): void {
    if (this.stage === 'done') return;
    this.shell.toast(t('You jog back to the park gate.'));
  }

  override speed(): number {
    return 268;
  }
}
