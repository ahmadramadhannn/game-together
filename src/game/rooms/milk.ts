import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rgba, rr, strokeAt } from '../art';
import type { GameHudState } from '../park';
import type { GameId } from '../games/booths';
import { RoomGame, type RoomBlock, type RoomShellView } from './room-base';
import { addBackdrop, vignette } from './paint';

const W = 1040;
const H = 780;
const TIME = 30;
const TARGET = 75;
const MILK_SPOT = { x: 596, y: 540 };
const BUCKET = { x: 680, y: 566 };
const UDDER = { x: 682, y: 436 };

function cowTexture(bliss: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(340, 240);
  const base = 234;
  fillAt(ctx, 'rgba(40, 30, 20, 0.2)', () => ellipse(ctx, 185, base, 126, 12));
  fillAt(ctx, '#e3d5bf', () => {
    rr(ctx, 112, 150, 17, 80, 7);
    rr(ctx, 226, 150, 17, 80, 7);
  });
  fillAt(ctx, '#fff8ea', () => {
    rr(ctx, 96, 152, 18, 78, 7);
    rr(ctx, 244, 152, 18, 78, 7);
  });
  fillAt(ctx, '#7c593d', () => {
    rr(ctx, 94, 220, 21, 12, 4);
    rr(ctx, 114, 220, 19, 12, 4);
    rr(ctx, 228, 220, 19, 12, 4);
    rr(ctx, 246, 220, 21, 12, 4);
  });
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(192, 118, 108, 64, 0, 0, Math.PI * 2);
  ctx.clip();
  fillAt(ctx, '#fff8ea', () => ctx.fillRect(70, 40, 240, 160));
  fillAt(ctx, '#a96f45', () => {
    ellipse(ctx, 150, 96, 44, 30, 0.4);
    ellipse(ctx, 232, 132, 38, 26, -0.3);
    ellipse(ctx, 196, 72, 30, 20, 0.2);
    ellipse(ctx, 120, 140, 26, 18, -0.4);
  });
  fillAt(ctx, 'rgba(169,111,69,0.55)', () => ellipse(ctx, 264, 96, 26, 20, 0.3));
  fillAt(ctx, 'rgba(255,255,255,0.55)', () => ellipse(ctx, 150, 74, 62, 22, -0.15));
  ctx.restore();
  strokeAt(ctx, 'rgba(52,38,63,0.16)', 3, () => ellipse(ctx, 192, 118, 108, 64));
  fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 252, 172, 27, 21));
  fillAt(ctx, '#e88aa0', () => {
    ellipse(ctx, 238, 190, 7, 10, 0.2);
    ellipse(ctx, 252, 194, 7, 11, 0);
    ellipse(ctx, 266, 190, 7, 10, -0.2);
  });
  fillAt(ctx, '#fff8ea', () => ellipse(ctx, 98, 108, 34, 40, 0.3));
  fillAt(ctx, '#f5e8d0', () => {
    ctx.moveTo(44, 58);
    ctx.quadraticCurveTo(30, 74, 38, 92);
    ctx.lineTo(58, 108);
    ctx.lineTo(66, 84);
    ctx.closePath();
  });
  fillAt(ctx, '#fdf5e5', () => ellipse(ctx, 62, 96, 40, 32, -0.18));
  fillAt(ctx, '#fff8ea', () => ellipse(ctx, 56, 84, 34, 24, -0.15));
  fillAt(ctx, '#f5e8d0', () => ellipse(ctx, 96, 78, 17, 9, -0.5));
  fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 97, 79, 10, 5, -0.5));
  fillAt(ctx, '#fff8ea', () => ellipse(ctx, 30, 84, 14, 8, 0.5));
  fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 31, 85, 8, 4, 0.5));
  fillAt(ctx, '#f6b8c6', () => ellipse(ctx, 34, 108, 24, 17, -0.1));
  fillAt(ctx, '#d97e96', () => {
    ellipse(ctx, 26, 106, 3.4, 4.6, 0.3);
    ellipse(ctx, 42, 108, 3.4, 4.6, -0.3);
  });
  strokeAt(ctx, '#b85c74', 2.4, () => {
    ctx.moveTo(26, 116);
    ctx.quadraticCurveTo(34, 121, 42, 116);
  });
  if (bliss) {
    strokeAt(ctx, '#34263f', 3.2, () => {
      ctx.moveTo(48, 86);
      ctx.quadraticCurveTo(56, 93, 64, 86);
    });
  } else {
    fillAt(ctx, '#34263f', () => ellipse(ctx, 56, 86, 4.4, 5.6));
    fillAt(ctx, '#ffffff', () => ellipse(ctx, 57.6, 84, 1.5, 1.8));
  }
  fillAt(ctx, '#a96f45', () => {
    ellipse(ctx, 52, 66, 12, 9, -0.4);
    ellipse(ctx, 64, 62, 10, 8, 0.2);
  });
  strokeAt(ctx, '#e05a4e', 9, () => {
    ctx.moveTo(84, 118);
    ctx.quadraticCurveTo(94, 140, 110, 148);
  });
  fillAt(ctx, '#ffc93c', () => ellipse(ctx, 102, 152, 10, 11));
  fillAt(ctx, '#e0aa2e', () => ellipse(ctx, 102, 156, 6, 3));
  return canvas;
}

function bucketTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(88, 74);
  fillAt(ctx, 'rgba(40,30,20,0.18)', () => ellipse(ctx, 44, 70, 30, 5));
  fillAt(ctx, '#9fb2bd', () => {
    ctx.moveTo(10, 16);
    ctx.lineTo(78, 16);
    ctx.lineTo(70, 66);
    ctx.quadraticCurveTo(68, 70, 60, 70);
    ctx.lineTo(28, 70);
    ctx.quadraticCurveTo(20, 70, 18, 66);
    ctx.closePath();
  });
  fillAt(ctx, '#b9c9d4', () => {
    ctx.moveTo(22, 16);
    ctx.lineTo(42, 16);
    ctx.lineTo(38, 70);
    ctx.lineTo(28, 70);
    ctx.closePath();
  });
  strokeAt(ctx, '#8496a3', 4, () => {
    ctx.moveTo(12, 14);
    ctx.quadraticCurveTo(44, -8, 76, 14);
  });
  fillAt(ctx, '#c3d3de', () => ellipse(ctx, 44, 16, 34, 7));
  fillAt(ctx, '#7d909d', () => ellipse(ctx, 44, 17, 29, 5));
  strokeAt(ctx, 'rgba(255,255,255,0.5)', 3, () => {
    ctx.moveTo(26, 26);
    ctx.lineTo(30, 60);
  });
  return canvas;
}

export class MilkRoom extends RoomGame {
  readonly id: GameId = 'game-cow';
  readonly title = "🐄 Milly's Milk Bar";
  readonly width = W;
  readonly height = H;
  override readonly start = { x: 330, y: 640 };

  private cow!: Phaser.GameObjects.Image;
  private bucket!: Phaser.GameObjects.Image;
  private milk!: Phaser.GameObjects.Image;
  private stream!: Phaser.GameObjects.Graphics;
  private stage: 'walk' | 'milk' | 'done' = 'walk';
  private startedAt = 0;
  private remain = TIME;
  private fill = 0;
  private combo = 0;
  private needle = 0.5;
  private needleT = 0;
  private center = 0.5;
  private readonly band = 0.2;
  private ready = false;
  private streamUntil = 0;
  private staggerUntil = 0;
  private coins = 0;
  private won = false;
  private lastHud = -1;

  create(): void {
    const scene = this.shell.gameScene;
    addBackdrop(scene, 'milkbarn', W, H, (ctx) => {
      // Plank wall.
      ctx.fillStyle = '#c89a68';
      ctx.fillRect(0, 0, W, 430);
      for (let y = 0; y < 430; y += 54) {
        ctx.fillStyle = y % 108 === 0 ? '#c0905f' : '#cfa169';
        ctx.fillRect(0, y, W, 50);
        ctx.fillStyle = 'rgba(120, 84, 52, 0.35)';
        ctx.fillRect(0, y + 50, W, 4);
      }
      for (let x = 0; x < W; x += 180) {
        ctx.fillStyle = 'rgba(140, 100, 62, 0.18)';
        ctx.fillRect(x, 0, 3, 430);
      }
      // Window with daylight.
      fillAt(ctx, '#5a3e2c', () => rr(ctx, 120, 90, 190, 150, 12));
      const win = ctx.createLinearGradient(130, 100, 300, 240);
      win.addColorStop(0, '#bfe6f5');
      win.addColorStop(1, '#8fcfae');
      fillAt(ctx, win, () => rr(ctx, 132, 102, 166, 126, 8));
      fillAt(ctx, 'rgba(120, 84, 52, 0.85)', () => {
        ctx.fillRect(210, 102, 8, 126);
        ctx.fillRect(132, 160, 166, 8);
      });
      fillAt(ctx, 'rgba(255, 246, 200, 0.35)', () => {
        ctx.beginPath();
        ctx.moveTo(132, 228);
        ctx.lineTo(298, 228);
        ctx.lineTo(360, 430);
        ctx.lineTo(70, 430);
        ctx.closePath();
        ctx.fill();
      });
      // Straw floor.
      ctx.fillStyle = '#d9b874';
      ctx.fillRect(0, 430, W, H - 430);
      for (let i = 0; i < 900; i += 1) {
        const x = (i * 137.5) % W;
        const y = 436 + ((i * 91.7) % (H - 440));
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(190, 152, 86, 0.8)' : 'rgba(247, 226, 168, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 10 + (i % 7), y - 3 + (i % 5));
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(120, 84, 52, 0.1)';
      ctx.fillRect(0, 424, W, 12);
      // Stall rail behind Milly.
      fillAt(ctx, '#8a6748', () => {
        rr(ctx, 470, 120, 16, 300, 6);
        rr(ctx, 980, 120, 16, 300, 6);
      });
      fillAt(ctx, '#a97c51', () => {
        rr(ctx, 470, 180, 526, 12, 5);
        rr(ctx, 470, 300, 526, 12, 5);
      });
      // Hanging lantern.
      strokeAt(ctx, '#6b4a37', 3, () => {
        ctx.moveTo(860, 0);
        ctx.lineTo(860, 60);
      });
      const gl = ctx.createRadialGradient(860, 84, 6, 860, 84, 120);
      gl.addColorStop(0, 'rgba(255, 220, 140, 0.55)');
      gl.addColorStop(1, 'rgba(255, 220, 140, 0)');
      fillAt(ctx, gl, () => ellipse(ctx, 860, 84, 120, 120));
      fillAt(ctx, '#ffcf7a', () => rr(ctx, 846, 60, 28, 44, 10));
      fillAt(ctx, '#fff2c4', () => ellipse(ctx, 860, 82, 8, 13));
      // Hay bales in the corner.
      const hay = (x: number, y: number) => {
        fillAt(ctx, '#e8c96a', () => rr(ctx, x - 60, y - 60, 120, 60, 14));
        fillAt(ctx, '#f2da8e', () => rr(ctx, x - 60, y - 60, 120, 18, 9));
        strokeAt(ctx, '#c9a44e', 2.5, () => {
          ctx.moveTo(x - 52, y - 40);
          ctx.lineTo(x + 52, y - 40);
          ctx.moveTo(x - 52, y - 20);
          ctx.lineTo(x + 52, y - 20);
        });
      };
      hay(140, 560);
      hay(220, 520);
      // A painted "MILK" sign.
      fillAt(ctx, '#fff6e2', () => rr(ctx, 560, 60, 220, 58, 12));
      strokeAt(ctx, '#8a6748', 4, () => rr(ctx, 560, 60, 220, 58, 12));
      ctx.fillStyle = '#5a3e2c';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 30px "Baloo 2", "Nunito", system-ui, sans-serif';
      ctx.fillText('MILK BAR', 670, 90);
      vignette(ctx, W, H, 0.34);
    });

    if (!scene.textures.exists('room-cow')) scene.textures.addCanvas('room-cow', cowTexture(false));
    if (!scene.textures.exists('room-cow-bliss')) scene.textures.addCanvas('room-cow-bliss', cowTexture(true));
    if (!scene.textures.exists('room-bucket')) scene.textures.addCanvas('room-bucket', bucketTexture());
    if (!scene.textures.exists('room-milk-top')) {
      const { canvas, ctx } = canvasOf(64, 24);
      fillAt(ctx, '#ffffff', () => ellipse(ctx, 32, 12, 30, 10));
      fillAt(ctx, 'rgba(255,255,255,0.8)', () => ellipse(ctx, 24, 9, 14, 4, -0.2));
      scene.textures.addCanvas('room-milk-top', canvas);
    }
    if (!scene.textures.exists('room-stool')) {
      const { canvas, ctx } = canvasOf(90, 90);
      fillAt(ctx, 'rgba(40,30,20,0.18)', () => ellipse(ctx, 45, 84, 30, 6));
      fillAt(ctx, '#8a6748', () => {
        rr(ctx, 12, 34, 9, 50, 4);
        rr(ctx, 69, 34, 9, 50, 4);
        rr(ctx, 26, 64, 7, 22, 3);
        rr(ctx, 57, 64, 7, 22, 3);
      });
      fillAt(ctx, '#c98f5a', () => rr(ctx, 8, 24, 74, 16, 8));
      fillAt(ctx, '#e0b183', () => rr(ctx, 8, 22, 74, 6, 3));
      scene.textures.addCanvas('room-stool', canvas);
    }

    this.cow = scene.add.image(760, 500, 'room-cow').setOrigin(0.5, 1).setDepth(500).setScale(0.95).setFlipX(true);
    this.bucket = scene.add.image(BUCKET.x, BUCKET.y, 'room-bucket').setOrigin(0.5, 1).setDepth(BUCKET.y + 6);
    this.milk = scene.add.image(BUCKET.x, BUCKET.y - 54, 'room-milk-top').setOrigin(0.5, 0.5).setDepth(BUCKET.y + 8).setScale(0.14, 0.4).setAlpha(0.95);
    this.stool = scene.add.image(MILK_SPOT.x + 46, MILK_SPOT.y + 16, 'room-stool').setOrigin(0.5, 1).setDepth(MILK_SPOT.y + 16);
    this.stream = scene.add.graphics().setDepth(BUCKET.y + 10);

    scene.tweens.add({ targets: this.cow, y: 502, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.cameras.main.fadeIn(320, 24, 18, 12);
    this.hud();
    this.shell.toast('Walk up beside Milly, then squeeze when the needle crosses the gold band.');
  }

  private stool!: Phaser.GameObjects.Image;

  blockers(): RoomBlock[] {
    return [
      { kind: 'rect', x: 760, y: 430, w: 250, h: 110 },
      { kind: 'rect', x: 180, y: 520, w: 220, h: 90 },
      { kind: 'rect', x: BUCKET.x, y: BUCKET.y - 18, w: 62, h: 32 },
    ];
  }

  update(_dt: number, time: number): void {
    const p = this.shell.player;
    if (this.stage === 'walk') {
      this.ready = Math.hypot(p.x - MILK_SPOT.x, p.y - MILK_SPOT.y) < 86;
      p.seated = this.ready;
      if (this.ready) this.shell.player.view.setDir('up');
    }
    if (this.stage === 'milk') {
      this.remain = Math.max(0, TIME - (time - this.startedAt) / 1000);
      this.needleT += 0.016;
      this.needle = 0.5 + 0.5 * Math.sin(this.needleT * 3.1);
      if (this.remain <= 0) this.finishRun();
    } else if (this.stage === 'walk') {
      this.needle = 0.5 + 0.5 * Math.sin(time * 0.0022);
    }
    // Milk stream and bucket surface.
    this.stream.clear();
    if (time < this.streamUntil) {
      const a = Math.min(1, (this.streamUntil - time) / 160);
      for (let i = 0; i < 3; i += 1) {
        this.stream.lineStyle(3.6 - i * 0.6, 0xfffdf4, a * (0.95 - i * 0.2));
        this.stream.beginPath();
        this.stream.moveTo(UDDER.x - 6 + i * 5, UDDER.y + 6);
        this.stream.lineTo(BUCKET.x - 2 + i * 2, BUCKET.y - 52);
        this.stream.strokePath();
      }
    }
    if (time - this.lastHud > 45) {
      this.lastHud = time;
      this.hud();
    }
  }

  press(): void {
    const time = this.shell.gameScene.time.now;
    if (this.stage === 'done') return;
    if (this.stage === 'walk') {
      if (!this.ready) {
        this.shell.toast('Walk up beside the bucket first!');
        return;
      }
      this.stage = 'milk';
      this.startedAt = this.shell.gameScene.time.now;
      this.cow.setTexture('room-cow-bliss');
      this.shell.player.view.hop();
      return;
    }
    if (time < this.staggerUntil) return;
    const d = Math.abs(this.needle - this.center);
    if (d <= this.band / 6) {
      this.combo += 1;
      const gain = 9 + Math.min(7, this.combo * 1.2);
      this.fill = Math.min(100, this.fill + gain);
      this.streamUntil = time + 420;
      this.cow.setTexture('room-cow-bliss');
      this.shell.player.view.hop();
      this.shell.toast(`Perfect squeeze! +${gain.toFixed(0)}%${this.combo > 1 ? ` · combo ×${this.combo}` : ''}`);
    } else if (d <= this.band / 2 + 0.08) {
      this.combo = 0;
      this.fill = Math.min(100, this.fill + 5);
      this.streamUntil = time + 320;
      this.shell.toast('A dribble… +5%. Aim for the middle of the band.');
    } else {
      this.combo = 0;
      this.staggerUntil = time + 480;
      this.cow.setTexture('room-cow');
      this.shell.gameScene.cameras.main.shake(120, 0.0022);
      this.shell.toast('Milly nudges you — missed the band!');
    }
    this.center = 0.26 + Math.random() * 0.48;
    this.needleT += 0.6 + Math.random();
    this.milk.setScale(0.14 + (this.fill / 100) * 0.84, 0.4);
    if (this.fill >= 100) this.finishRun();
    this.hud();
  }

  private finishRun(): void {
    this.stage = 'done';
    this.won = this.fill >= TARGET;
    this.coins = this.won ? 30 : 6;
    this.cow.setTexture(this.won ? 'room-cow-bliss' : 'room-cow');
    this.shell.player.view.emote(this.won ? 'jump' : 'laugh');
    this.shell.finish(
      {
        coins: this.coins,
        prize: this.won ? 'plush' : undefined,
        message: this.won
          ? `🥛 ${Math.round(this.fill)}% milked — a plush cow and ${this.coins} coins!`
          : `🥛 ${Math.round(this.fill)}% — Milly keeps her prize. ${this.coins} coins for the try.`,
      },
      `${Math.round(this.fill)}%`,
      this.won ? 'Bucket filled — plush prize unlocked!' : `${TARGET}% fills the bucket for the plush.`,
    );
  }

  hud(): void {
    this.shell.hud(this.hudState());
  }

  hudState(): GameHudState {
    if (this.stage === 'done') {
      return { title: this.title, big: `${Math.round(this.fill)}%`, sub: 'Back to the park…', pct: this.fill / 100, canStop: false };
    }
    if (this.stage === 'walk') {
      return {
        title: this.title,
        big: '30s',
        sub: this.ready ? 'Press Squeeze (Space / E) to start milking!' : 'Walk up beside Milly’s bucket.',
        pct: 0,
        canStop: false,
      };
    }
    return {
      title: this.title,
      big: Math.floor(this.fill) + '%',
      sub: `${Math.ceil(this.remain)}s · ${this.combo > 1 ? 'combo ×' + this.combo : 'squeeze in the gold band'} · ${TARGET}% to win`,
      pct: this.fill / 100,
      meter: { marker: this.needle, start: Math.max(0, this.center - this.band / 2), width: this.band },
      canStop: true,
      stopLabel: 'Squeeze!',
    };
  }

  override movementLocked(): boolean {
    return false;
  }

  override speed(): number {
    return 230;
  }
}
