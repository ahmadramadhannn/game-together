import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rgba, rr, strokeAt } from '../art';
import type { GameHudState } from '../park';
import type { GameId } from '../games/booths';
import { t } from '../../i18n';
import { RoomGame, type RoomBlock } from './room-base';
import { addBackdrop, stoneTile, treeBlob, vignette } from './paint';

const W = 1440;
const H = 920;
const POOL = { x0: 120, y0: 130, x1: 1320, y1: 810 };
const TIME = 45;
const WIN_TIME = 30;
const START = { x: 720, y: 720 };
const BUOYS = [
  { x: 1040, y: 640 },
  { x: 1120, y: 360 },
  { x: 720, y: 250 },
  { x: 320, y: 360 },
  { x: 400, y: 640 },
];

export function buoyTexture(done: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(110, 96);
  const ring = done ? '#3fbf8f' : '#ff6b6b';
  fillAt(ctx, 'rgba(30, 80, 100, 0.22)', () => ellipse(ctx, 55, 82, 40, 9));
  for (let i = 0; i < 12; i += 1) {
    const a0 = (i / 12) * Math.PI * 2;
    const a1 = ((i + 1) / 12) * Math.PI * 2;
    strokeAt(ctx, i % 2 === 0 ? ring : '#fff8e8', 15, () => {
      ctx.beginPath();
      ctx.arc(55, 46, 32, a0, a1);
      ctx.stroke();
    });
  }
  strokeAt(ctx, 'rgba(30, 80, 100, 0.35)', 2.5, () => ellipse(ctx, 55, 46, 40, 40));
  fillAt(ctx, 'rgba(255,255,255,0.3)', () => ellipse(ctx, 55, 47, 21, 21));
  if (done) {
    fillAt(ctx, '#fff8e8', () => {
      ctx.beginPath();
      ctx.moveTo(45, 48);
      ctx.lineTo(53, 56);
      ctx.lineTo(68, 38);
      ctx.lineTo(73, 43);
      ctx.lineTo(53, 65);
      ctx.lineTo(40, 53);
      ctx.closePath();
      ctx.fill();
    });
  }
  return canvas;
}

export class SplashRoom extends RoomGame {
  readonly id: GameId = 'game-splash';
  readonly title = '💦 Splash Dash';
  readonly width = W;
  readonly height = H;
  override readonly fitCamera = true;
  override readonly start = { ...START };

  private readonly buoys: Phaser.GameObjects.Image[] = [];
  private target?: Phaser.GameObjects.Image;
  private startFloat?: Phaser.GameObjects.Image;
  private stage: 'countdown' | 'run' | 'done' = 'countdown';
  private countdownEnds = 0;
  private startedAt = 0;
  private next = 0;
  private remain = TIME;
  private success = false;
  private coins = 0;
  private lastHud = -1;
  private nextWake = 0;

  create(): void {
    const scene = this.shell.gameScene;
    addBackdrop(scene, 'splash', W, H, (ctx) => {
      stoneTile(ctx, W, H, 84, '#f0dfc2');
      // Pool shell and water.
      fillAt(ctx, '#c8b48f', () => rr(ctx, POOL.x0 - 24, POOL.y0 - 24, POOL.x1 - POOL.x0 + 48, POOL.y1 - POOL.y0 + 48, 58));
      const water = ctx.createLinearGradient(0, POOL.y0, 0, POOL.y1);
      water.addColorStop(0, '#7fd4ef');
      water.addColorStop(1, '#3aa9d6');
      fillAt(ctx, water, () => rr(ctx, POOL.x0, POOL.y0, POOL.x1 - POOL.x0, POOL.y1 - POOL.y0, 48));
      // Caustics.
      for (let i = 0; i < 46; i += 1) {
        const x = POOL.x0 + 40 + ((i * 173) % (POOL.x1 - POOL.x0 - 80));
        const y = POOL.y0 + 30 + ((i * 97) % (POOL.y1 - POOL.y0 - 60));
        strokeAt(ctx, 'rgba(255, 255, 255, 0.22)', 3, () => {
          ctx.beginPath();
          ctx.arc(x, y, 14 + (i % 5) * 6, 0.4, 2.5);
          ctx.stroke();
        });
      }
      // Lane ropes.
      for (const y of [330, 620]) {
        for (let x = POOL.x0 + 30; x < POOL.x1 - 20; x += 34) {
          fillAt(ctx, (x / 34) % 2 < 1 ? '#ff8f8a' : '#fff6e6', () => ellipse(ctx, x, y, 12, 9));
        }
        strokeAt(ctx, 'rgba(255,255,255,0.6)', 2, () => {
          ctx.moveTo(POOL.x0 + 20, y);
          ctx.lineTo(POOL.x1 - 20, y);
        });
      }
      // Pool edge highlight and coping stones.
      strokeAt(ctx, 'rgba(255,255,255,0.75)', 5, () => rr(ctx, POOL.x0, POOL.y0, POOL.x1 - POOL.x0, POOL.y1 - POOL.y0, 48));
      ctx.save();
      ctx.setLineDash([34, 18]);
      strokeAt(ctx, 'rgba(255, 246, 230, 0.55)', 12, () => rr(ctx, POOL.x0 + 18, POOL.y0 + 18, POOL.x1 - POOL.x0 - 36, POOL.y1 - POOL.y0 - 36, 40));
      ctx.restore();
      // Depth markers along the south coping.
      ctx.fillStyle = 'rgba(120, 96, 70, 0.75)';
      ctx.font = '800 20px "Baloo 2", "Nunito", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('1.2 m', 360, 846);
      ctx.fillText('2.4 m', 720, 846);
      ctx.fillText('1.2 m', 1080, 846);
      // Pool ladder at the east end.
      strokeAt(ctx, '#dfe8ec', 5, () => {
        ctx.moveTo(1226, 356);
        ctx.lineTo(1226, 476);
        ctx.moveTo(1252, 356);
        ctx.lineTo(1252, 476);
      });
      for (let i = 0; i < 4; i += 1) {
        strokeAt(ctx, '#eef4f6', 4, () => {
          ctx.moveTo(1226, 388 + i * 26);
          ctx.lineTo(1252, 388 + i * 26);
        });
      }
      // A life ring on a post.
      fillAt(ctx, '#8a6748', () => rr(ctx, 1330, 380, 12, 120, 4));
      fillAt(ctx, '#ff6b6b', () => ellipse(ctx, 1336, 420, 38, 38));
      fillAt(ctx, '#fff8e8', () => ellipse(ctx, 1336, 420, 24, 24));
      fillAt(ctx, '#3aa9d6', () => ellipse(ctx, 1336, 420, 16, 16));
      // Deck umbrellas and loungers in the corners.
      const umbrella = (x: number, y: number, tone: string) => {
        strokeAt(ctx, '#a98b6a', 4, () => {
          ctx.moveTo(x, y);
          ctx.lineTo(x, y - 96);
        });
        fillAt(ctx, tone, () => {
          ctx.beginPath();
          ctx.moveTo(x - 62, y - 88);
          ctx.quadraticCurveTo(x, y - 156, x + 62, y - 88);
          ctx.closePath();
          ctx.fill();
        });
        fillAt(ctx, 'rgba(255, 255, 255, 0.55)', () => {
          ctx.beginPath();
          ctx.moveTo(x, y - 146);
          ctx.lineTo(x + 30, y - 88);
          ctx.lineTo(x + 2, y - 88);
          ctx.closePath();
          ctx.fill();
        });
        fillAt(ctx, '#fff8e8', () => rr(ctx, x - 44, y - 18, 88, 18, 8));
        fillAt(ctx, '#e8dcc4', () => rr(ctx, x - 44, y - 34, 88, 20, 9));
      };
      umbrella(228, 250, '#ff8f8a');
      umbrella(1212, 250, '#ffd166');
      umbrella(236, 720, '#8dd5c7');
      umbrella(1204, 720, '#a78bfa');
      // Pool toys floating near the edges.
      fillAt(ctx, 'rgba(255, 122, 111, 0.9)', () => ellipse(ctx, 470, 520, 54, 16));
      fillAt(ctx, 'rgba(255, 255, 255, 0.7)', () => ellipse(ctx, 470, 516, 36, 8));
      fillAt(ctx, 'rgba(255, 200, 87, 0.9)', () => ellipse(ctx, 960, 470, 44, 14));
      fillAt(ctx, 'rgba(88, 199, 232, 0.85)', () => ellipse(ctx, 900, 690, 40, 13));
      treeBlob(ctx, 60, 70, 42, 3);
      treeBlob(ctx, 1380, 70, 44, 8);
      treeBlob(ctx, 60, 880, 40, 5);
      treeBlob(ctx, 1380, 880, 44, 6);
      vignette(ctx, W, H, 0.28);
    });

    if (!scene.textures.exists('splash-buoy')) scene.textures.addCanvas('splash-buoy', buoyTexture(false));
    if (!scene.textures.exists('splash-buoy-done')) scene.textures.addCanvas('splash-buoy-done', buoyTexture(true));
    if (!scene.textures.exists('splash-float')) {
      const { canvas, ctx } = canvasOf(190, 120);
      fillAt(ctx, '#ffd166', () => rr(ctx, 12, 20, 166, 70, 34));
      fillAt(ctx, '#fff6e6', () => rr(ctx, 12, 20, 166, 24, 16));
      strokeAt(ctx, 'rgba(80, 60, 30, 0.3)', 3, () => rr(ctx, 12, 20, 166, 70, 34));
      fillAt(ctx, '#3aa9d6', () => ellipse(ctx, 95, 60, 40, 14));
      ctx.fillStyle = '#8a5a32';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 20px "Baloo 2", "Nunito", system-ui, sans-serif';
      ctx.fillText(t('START'), 95, 92);
      scene.textures.addCanvas('splash-float', canvas);
    }
    if (!scene.textures.exists('splash-ring')) {
      const { canvas, ctx } = canvasOf(130, 78);
      fillAt(ctx, 'rgba(255, 214, 94, 0.22)', () => ellipse(ctx, 65, 40, 54, 22));
      strokeAt(ctx, '#ffd166', 5, () => ellipse(ctx, 65, 40, 44, 17));
      scene.textures.addCanvas('splash-ring', canvas);
    }

    this.startFloat = scene.add.image(START.x, START.y + 6, 'splash-float').setOrigin(0.5, 0.5).setDepth(START.y - 4).setAlpha(0.95);
    for (const [i, b] of BUOYS.entries()) {
      const img = scene.add.image(b.x, b.y, 'splash-buoy').setOrigin(0.5, 0.5).setDepth(b.y);
      this.buoys.push(img);
      scene.tweens.add({ targets: img, y: b.y - 6, duration: 900 + i * 80, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    this.target = scene.add.image(BUOYS[0].x, BUOYS[0].y, 'splash-ring').setOrigin(0.5).setDepth(BUOYS[0].y - 2);
    scene.tweens.add({ targets: this.target, scaleX: 1.15, scaleY: 1.15, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // Poolside deck chairs and a lifeguard post, painted as simple props.
    const chair = scene.add.graphics().setDepth(120);
    chair.fillStyle(0xff8f8a, 1);
    chair.fillRoundedRect(560, 64, 120, 36, 12);
    chair.fillStyle(0xffb4a2, 1);
    chair.fillRoundedRect(570, 60, 100, 14, 8);
    const post = scene.add.graphics().setDepth(820);
    post.fillStyle(0xffffff, 1);
    post.fillRect(1260, 700, 10, 90);
    post.fillStyle(0xff6b6b, 1);
    post.fillRect(1240, 676, 50, 26);

    // Countdown armed on first update() — see Flag Dash.
    scene.cameras.main.fadeIn(300, 12, 30, 40);
    this.hud();
  }

  blockers(): RoomBlock[] {
    return [
      { kind: 'rect', x: POOL.x0 - 30, y: H / 2, w: 60, h: H },
      { kind: 'rect', x: POOL.x1 + 30, y: H / 2, w: 60, h: H },
      { kind: 'rect', x: W / 2, y: POOL.y0 - 30, w: W, h: 60 },
      { kind: 'rect', x: W / 2, y: POOL.y1 + 30, w: W, h: 60 },
    ];
  }

  override swimming(): boolean {
    return true;
  }

  update(_dt: number, time: number): void {
    if (this.stage === 'countdown') {
      if (this.countdownEnds === 0) this.countdownEnds = time + 2200;
      if (time >= this.countdownEnds) {
        this.stage = 'run';
        this.startedAt = time;
        this.remain = TIME;
        this.shell.player.view.hop();
        this.shell.toast(t('Swim! Touch the five buoys in order, then come back to the float.'));
      }
      if (time - this.lastHud > 90) {
        this.lastHud = time;
        this.hud();
      }
      return;
    }
    if (this.stage !== 'run') return;
    this.remain = Math.max(0, TIME - (time - this.startedAt) / 1000);
    const p = this.shell.player;
    const scene = this.shell.gameScene;
    if (p.moving && time > this.nextWake) {
      this.nextWake = time + 110;
      const ring = scene.add.ellipse(p.x, p.y + 4, 30, 14).setStrokeStyle(2, 0xffffff, 0.5).setDepth(p.y - 2);
      scene.tweens.add({ targets: ring, scaleX: 2.4, scaleY: 2.4, alpha: 0, duration: 720, onComplete: () => ring.destroy() });
    }
    const target = this.next < BUOYS.length ? BUOYS[this.next] : START;
    if (Math.hypot(p.x - target.x, p.y - target.y) < 66) {
      if (this.next >= BUOYS.length) {
        this.finishRun(time);
        return;
      }
      this.buoys[this.next].setTexture('splash-buoy-done');
      this.next += 1;
      const nt = this.next < BUOYS.length ? BUOYS[this.next] : START;
      this.target?.setPosition(nt.x, nt.y).setDepth(nt.y - 2);
      this.shell.player.view.hop();
      this.shell.toast(this.next >= BUOYS.length ? t('All five! Back to the float!') : t('Buoy {n}/5!', { n: this.next }));
    }
    if (this.remain <= 0) {
      this.finishRun(time);
      return;
    }
    if (time - this.lastHud > 110) {
      this.lastHud = time;
      this.hud();
    }
  }

  private finishRun(time: number): void {
    this.stage = 'done';
    const used = (time - this.startedAt) / 1000;
    this.success = this.remain > 0 && used <= WIN_TIME;
    this.coins = this.success ? 30 : 8;
    this.target?.setVisible(false);
    this.startFloat?.setVisible(true);
    this.shell.player.view.emote(this.success ? 'jump' : 'laugh');
    this.shell.finish(
      {
        coins: this.coins,
        prize: this.success ? 'duck' : undefined,
        timeMs: Math.round(used * 1000),
        message: this.success
          ? t('💦 Splash Dash in {time}s — a rubber duck and 30 coins!', { time: used.toFixed(1) })
          : this.remain <= 0
            ? t('💦 Finished in {time}s — the buoys got away. 8 coins for the swim.', { time: used.toFixed(1) })
            : t('💦 Finished in {time}s — 8 coins for the swim.', { time: used.toFixed(1) }),
      },
      this.success ? t('ASHORE!') : this.remain <= 0 ? t('TIME!') : t('FINISHED'),
      this.success
        ? t('{time}s · medal swim!', { time: used.toFixed(1) })
        : t('{time}s · medal time is {limit}s', { time: used.toFixed(1), limit: WIN_TIME }),
    );
  }

  hud(): void {
    this.shell.hud(this.hudState());
  }

  hudState(): GameHudState {
    if (this.stage === 'countdown') {
      return { title: t(this.title), big: t('READY'), sub: t('Swim the five buoys in order, then return to the float.'), pct: 0, canStop: false };
    }
    if (this.stage === 'done') {
      return { title: t(this.title), big: this.success ? t('ASHORE!') : t('TIME!'), sub: t('Back to the park…'), pct: 1, canStop: false };
    }
    return {
      title: t(this.title),
      big: this.remain.toFixed(1) + 's',
      sub: t('{n}/5 buoys · {hint} · Shift to sprint', {
        n: this.next,
        hint: this.next >= BUOYS.length ? t('return to the float') : t('next buoy is ringed'),
      }),
      pct: this.next / (BUOYS.length + 1),
      canStop: false,
    };
  }

  override speed(): number {
    return 236;
  }
}
