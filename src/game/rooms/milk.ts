import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rgba, rr, strokeAt } from '../art';
import type { GameHudState } from '../park';
import type { GameId } from '../games/booths';
import { t } from '../../i18n';
import { RoomGame, type RoomBlock, type RoomShellView } from './room-base';
import { addBackdrop, vignette } from './paint';

const W = 1040;
const H = 780;
const TIME = 30;
const TARGET = 75;
const MILK_SPOT = { x: 698, y: 512 };
const BUCKET = { x: 762, y: 514 };
const UDDER = { x: 752, y: 392 };

export function cowTexture(bliss: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(380, 272);
  const base = 264;
  fillAt(ctx, 'rgba(40, 30, 20, 0.22)', () => ellipse(ctx, 196, base - 2, 122, 12));

  // Tail, swishing behind her.
  strokeAt(ctx, '#e6d7c0', 8, () => {
    ctx.moveTo(298, 102);
    ctx.quadraticCurveTo(332, 132, 326, 176);
  });
  fillAt(ctx, '#8a5a32', () => ellipse(ctx, 325, 186, 9, 14));

  // Legs and hooves.
  for (const x of [118, 142, 252, 276]) {
    fillAt(ctx, '#f7ecd9', () => rr(ctx, x - 9, 158, 18, 76, 8));
    fillAt(ctx, '#8a5a32', () => rr(ctx, x - 10, base - 22, 20, 12, 4));
  }

  // Body.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(200, 130, 104, 62, 0, 0, Math.PI * 2);
  ctx.clip();
  fillAt(ctx, '#fff8ea', () => ctx.fillRect(90, 60, 220, 150));
  fillAt(ctx, '#b0713f', () => {
    ellipse(ctx, 156, 112, 46, 34, 0.5);
    ellipse(ctx, 250, 148, 42, 28, -0.35);
    ellipse(ctx, 214, 80, 30, 20, 0.15);
    ellipse(ctx, 110, 150, 24, 18, -0.4);
  });
  fillAt(ctx, 'rgba(255, 255, 255, 0.45)', () => ellipse(ctx, 190, 96, 78, 22, -0.2));
  ctx.restore();
  strokeAt(ctx, 'rgba(80, 56, 38, 0.22)', 3, () => ellipse(ctx, 200, 130, 104, 62));

  // Udder, tucked low and forward.
  fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 172, 183, 27, 19));
  fillAt(ctx, '#e88aa0', () => {
    ellipse(ctx, 160, 196, 6, 10, 0.25);
    ellipse(ctx, 174, 200, 6, 11, 0);
    ellipse(ctx, 188, 195, 6, 10, -0.25);
  });

  // Rose collar with a brass bell.
  strokeAt(ctx, '#e0574f', 10, () => {
    ctx.moveTo(126, 104);
    ctx.quadraticCurveTo(118, 134, 132, 154);
  });
  fillAt(ctx, '#ffc93c', () => ellipse(ctx, 120, 160, 10, 11));
  fillAt(ctx, '#e0aa2e', () => ellipse(ctx, 120, 164, 6, 3));

  // Head, muzzle and ears.
  fillAt(ctx, '#fff8ea', () => ellipse(ctx, 92, 108, 48, 40));
  fillAt(ctx, '#b0713f', () => ellipse(ctx, 74, 92, 24, 17, -0.35));
  fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 52, 136, 32, 23));
  fillAt(ctx, '#e88aa0', () => {
    ellipse(ctx, 34, 130, 3.6, 5, 0.3);
    ellipse(ctx, 58, 132, 3.6, 5, -0.3);
  });
  strokeAt(ctx, '#b85c74', 2.6, () => {
    ctx.moveTo(34, 146);
    ctx.quadraticCurveTo(47, 152, 60, 146);
  });
  fillAt(ctx, '#fff8ea', () => ellipse(ctx, 52, 112, 34, 26));
  fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 50, 113, 26, 19));
  fillAt(ctx, '#e88aa0', () => {
    ellipse(ctx, 34, 110, 3.4, 4.6, 0.3);
    ellipse(ctx, 52, 112, 3.4, 4.6, -0.2);
  });
  fillAt(ctx, '#34263f', () => {
    if (bliss) {
      strokeAt(ctx, '#34263f', 3.4, () => {
        ctx.moveTo(80, 86);
        ctx.quadraticCurveTo(92, 96, 104, 86);
      });
    } else {
      ellipse(ctx, 92, 88, 5, 6.4);
    }
  });
  if (!bliss) fillAt(ctx, '#ffffff', () => ellipse(ctx, 93.6, 86, 1.7, 2));
  strokeAt(ctx, '#c9a06a', 3, () => {
    ctx.moveTo(70, 74);
    ctx.quadraticCurveTo(58, 63, 44, 70);
  });
  strokeAt(ctx, '#c9a06a', 3, () => {
    ctx.moveTo(112, 72);
    ctx.quadraticCurveTo(124, 62, 136, 72);
  });
  fillAt(ctx, '#b0713f', () => {
    ellipse(ctx, 60, 74, 13, 9, -0.4);
    ellipse(ctx, 76, 66, 10, 8, 0.2);
  });
  fillAt(ctx, '#34263f', () => ellipse(ctx, 84, 100, 4, 5));

  return canvas;
}

export function bucketTexture(): HTMLCanvasElement {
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
  override readonly fitCamera = true;
  override readonly bgColor = '#2b1d14';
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
      fillAt(ctx, '#5a3e2c', () => rr(ctx, 158, 214, 196, 154, 12));
      const win = ctx.createLinearGradient(168, 224, 344, 360);
      win.addColorStop(0, '#cdeaf7');
      win.addColorStop(1, '#9ed6b4');
      fillAt(ctx, win, () => rr(ctx, 170, 226, 172, 130, 8));
      // A peep of meadow outside.
      fillAt(ctx, '#a9dca8', () => ctx.fillRect(170, 314, 172, 42));
      fillAt(ctx, '#7ec4e8', () => ctx.fillRect(170, 226, 172, 88));
      fillAt(ctx, '#fffdf2', () => {
        ellipse(ctx, 236, 262, 26, 13);
        ellipse(ctx, 268, 256, 20, 11);
      });
      fillAt(ctx, 'rgba(120, 84, 52, 0.9)', () => {
        ctx.fillRect(252, 226, 9, 130);
        ctx.fillRect(170, 286, 172, 9);
      });
      fillAt(ctx, 'rgba(255, 246, 200, 0.3)', () => {
        ctx.beginPath();
        ctx.moveTo(170, 368);
        ctx.lineTo(342, 368);
        ctx.lineTo(400, 430);
        ctx.lineTo(120, 430);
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
      hay(150, 566);
      hay(232, 524);
      // A barn door with daylight under it.
      fillAt(ctx, '#6b4a37', () => rr(ctx, 34, 236, 108, 194, 8));
      fillAt(ctx, '#8a5a32', () => rr(ctx, 44, 246, 88, 184, 5));
      fillAt(ctx, '#b0713f', () => {
        ctx.fillRect(52, 258, 72, 8);
        ctx.fillRect(52, 300, 72, 8);
        ctx.fillRect(52, 342, 72, 8);
        ctx.fillRect(52, 384, 72, 8);
      });
      fillAt(ctx, '#f6e6b8', () => ctx.fillRect(44, 424, 88, 6));
      strokeAt(ctx, '#c9a06a', 4, () => {
        ctx.moveTo(122, 250);
        ctx.lineTo(122, 416);
      });
      fillAt(ctx, '#ffc93c', () => ellipse(ctx, 126, 330, 5, 5));
      // Milk churns by the wall.
      for (const [cx, cy, sc] of [[906, 424, 1], [952, 432, 0.86]] as const) {
        fillAt(ctx, 'rgba(40,30,20,0.16)', () => ellipse(ctx, cx, cy + 4, 30 * sc, 7 * sc));
        fillAt(ctx, '#b9c9d4', () => rr(ctx, cx - 22 * sc, cy - 62 * sc, 44 * sc, 62 * sc, 10 * sc));
        fillAt(ctx, '#cfdde6', () => rr(ctx, cx - 22 * sc, cy - 62 * sc, 18 * sc, 62 * sc, 8 * sc));
        fillAt(ctx, '#9fb2bd', () => rr(ctx, cx - 12 * sc, cy - 74 * sc, 24 * sc, 14 * sc, 5 * sc));
        fillAt(ctx, '#f0d9a0', () => ellipse(ctx, cx, cy - 46 * sc, 17 * sc, 5 * sc));
        strokeAt(ctx, 'rgba(120, 140, 150, 0.6)', 2.5 * sc, () => {
          ctx.moveTo(cx - 18 * sc, cy - 34 * sc);
          ctx.lineTo(cx + 18 * sc, cy - 34 * sc);
        });
      }
      // A snoozing barn cat on the hay.
      fillAt(ctx, '#6f5744', () => ellipse(ctx, 236, 506, 24, 13));
      fillAt(ctx, '#7d6350', () => ellipse(ctx, 214, 500, 11, 10));
      fillAt(ctx, '#6f5744', () => {
        ctx.moveTo(206, 492);
        ctx.lineTo(208, 480);
        ctx.lineTo(216, 488);
        ctx.closePath();
        ctx.fill();
        ctx.moveTo(218, 488);
        ctx.lineTo(226, 480);
        ctx.lineTo(226, 492);
        ctx.closePath();
        ctx.fill();
      });
      strokeAt(ctx, '#5c4739', 3, () => {
        ctx.moveTo(258, 506);
        ctx.quadraticCurveTo(272, 498, 276, 510);
      });
      ctx.strokeStyle = 'rgba(92, 71, 57, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(210, 500);
      ctx.lineTo(206, 504);
      ctx.moveTo(222, 498);
      ctx.lineTo(226, 502);
      ctx.stroke();
      // Pitchfork against the wall.
      strokeAt(ctx, '#8a6748', 5, () => {
        ctx.moveTo(404, 214);
        ctx.lineTo(392, 424);
      });
      strokeAt(ctx, '#a7b6bd', 4, () => {
        ctx.moveTo(396, 236);
        ctx.lineTo(378, 226);
        ctx.moveTo(396, 236);
        ctx.lineTo(394, 214);
        ctx.moveTo(396, 236);
        ctx.lineTo(412, 224);
      });
      // Loose straw piles on the floor.
      for (const [sx, sy] of [[380, 620], [520, 700], [840, 640], [300, 700]] as const) {
        for (let i = 0; i < 9; i += 1) {
          ctx.strokeStyle = i % 2 ? 'rgba(232, 201, 106, 0.85)' : 'rgba(201, 164, 78, 0.8)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx + i * 4, sy);
          ctx.lineTo(sx + 10 + i * 4, sy - 5 - (i % 3) * 3);
          ctx.stroke();
        }
      }
      // Feed trough at the right wall.
      fillAt(ctx, '#8a6748', () => rr(ctx, 690, 402, 300, 26, 6));
      fillAt(ctx, '#a97c51', () => rr(ctx, 698, 400, 284, 12, 5));
      fillAt(ctx, '#d9b874', () => {
        ellipse(ctx, 760, 400, 26, 6);
        ellipse(ctx, 900, 400, 24, 5);
      });
      // A painted "MILK" sign on the far wall.
      strokeAt(ctx, '#6b4a37', 2, () => {
        ctx.moveTo(830, 96);
        ctx.lineTo(830, 122);
        ctx.moveTo(1004, 96);
        ctx.lineTo(1004, 122);
      });
      fillAt(ctx, '#fff6e2', () => rr(ctx, 806, 120, 222, 62, 12));
      strokeAt(ctx, '#8a6748', 4, () => rr(ctx, 806, 120, 222, 62, 12));
      fillAt(ctx, '#e8b45a', () => ellipse(ctx, 838, 151, 14, 16));
      ctx.fillStyle = '#5a3e2c';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 26px "Baloo 2", "Nunito", system-ui, sans-serif';
      ctx.fillText(t('MILK BAR'), 926, 149);
      ctx.font = '700 12px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = '#96715a';
      ctx.fillText(t('FRESH · WARM · MOO'), 926, 169);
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

    this.cow = scene.add.image(770, 470, 'room-cow').setOrigin(0.5, 1).setDepth(470);
    this.bucket = scene.add.image(BUCKET.x, BUCKET.y, 'room-bucket').setOrigin(0.5, 1).setDepth(BUCKET.y + 6);
    this.milk = scene.add.image(BUCKET.x, BUCKET.y - 58, 'room-milk-top').setOrigin(0.5, 0.5).setDepth(BUCKET.y + 8).setScale(0.14, 0.4).setAlpha(0.95);
    this.stool = scene.add.image(MILK_SPOT.x - 6, MILK_SPOT.y + 40, 'room-stool').setOrigin(0.5, 1).setDepth(MILK_SPOT.y - 6).setScale(0.9);
    this.stream = scene.add.graphics().setDepth(BUCKET.y + 10);

    scene.tweens.add({ targets: this.cow, y: 472, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.cameras.main.fadeIn(320, 24, 18, 12);
    this.hud();
    this.shell.toast(t('Walk up beside Milly, then squeeze when the needle crosses the gold band.'));
  }

  private stool!: Phaser.GameObjects.Image;

  blockers(): RoomBlock[] {
    return [
      { kind: 'rect', x: 770, y: 425, w: 220, h: 90 },
      { kind: 'rect', x: 180, y: 520, w: 220, h: 90 },
      { kind: 'rect', x: BUCKET.x, y: BUCKET.y - 18, w: 54, h: 28 },
    ];
  }

  update(_dt: number, time: number): void {
    const p = this.shell.player;
    if (this.stage === 'walk') {
      this.ready = Math.hypot(p.x - MILK_SPOT.x, p.y - MILK_SPOT.y) < 86;
      if (this.ready) this.shell.player.view.setDir('right');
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
        this.stream.lineTo(BUCKET.x - 2 + i * 2, BUCKET.y - 62);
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
        this.shell.toast(t('Walk up beside the bucket first!'));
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
      this.splash(8);
      this.shell.toast(
        this.combo > 1
          ? t('Perfect squeeze! +{gain}% · combo ×{combo}', { gain: gain.toFixed(0), combo: this.combo })
          : t('Perfect squeeze! +{gain}%', { gain: gain.toFixed(0) }),
      );
    } else if (d <= this.band / 2 + 0.08) {
      this.combo = 0;
      this.fill = Math.min(100, this.fill + 5);
      this.streamUntil = time + 320;
      this.splash(3);
      this.shell.toast(t('A dribble… +5%. Aim for the middle of the band.'));
    } else {
      this.combo = 0;
      this.staggerUntil = time + 480;
      this.cow.setTexture('room-cow');
      this.shell.gameScene.cameras.main.shake(120, 0.0022);
      this.shell.toast(t('Milly nudges you — missed the band!'));
    }
    this.center = 0.26 + Math.random() * 0.48;
    this.needleT += 0.6 + Math.random();
    this.milk.setScale(0.14 + (this.fill / 100) * 0.84, 0.4);
    if (this.fill >= 100) this.finishRun();
    this.hud();
  }

  private splash(count: number): void {
    const scene = this.shell.gameScene;
    for (let i = 0; i < count; i += 1) {
      const dot = scene.add.ellipse(BUCKET.x + (Math.random() - 0.5) * 40, BUCKET.y - 66, 6, 6, 0xfffdf4).setDepth(BUCKET.y + 12);
      scene.tweens.add({
        targets: dot,
        x: dot.x + (Math.random() - 0.5) * 60,
        y: BUCKET.y - 100 - Math.random() * 30,
        alpha: 0,
        scale: 0.2,
        duration: 460 + Math.random() * 200,
        onComplete: () => dot.destroy(),
      });
    }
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
        score: Math.round(this.fill),
        message: this.won
          ? t('🥛 {fill}% milked — a plush cow and {coins} coins!', { fill: Math.round(this.fill), coins: this.coins })
          : t('🥛 {fill}% — Milly keeps her prize. {coins} coins for the try.', { fill: Math.round(this.fill), coins: this.coins }),
      },
      `${Math.round(this.fill)}%`,
      this.won
        ? t('Bucket filled — plush prize unlocked!')
        : t('{target}% fills the bucket for the plush.', { target: TARGET }),
    );
  }

  hud(): void {
    this.shell.hud(this.hudState());
  }

  hudState(): GameHudState {
    if (this.stage === 'done') {
      return { title: t(this.title), big: `${Math.round(this.fill)}%`, sub: t('Back to the park…'), pct: this.fill / 100, canStop: false };
    }
    if (this.stage === 'walk') {
      return {
        title: t(this.title),
        big: '30s',
        sub: this.ready ? t('Press Squeeze (Space / E) to start milking!') : t('Walk up beside Milly’s bucket.'),
        pct: 0,
        canStop: false,
      };
    }
    return {
      title: t(this.title),
      big: Math.floor(this.fill) + '%',
      sub: t('{time}s · {mid} · {target}% to win', {
        time: Math.ceil(this.remain),
        mid: this.combo > 1 ? t('combo ×{combo}', { combo: this.combo }) : t('squeeze in the gold band'),
        target: TARGET,
      }),
      pct: this.fill / 100,
      meter: { marker: this.needle, start: Math.max(0, this.center - this.band / 2), width: this.band },
      canStop: true,
      stopLabel: t('Squeeze!'),
    };
  }

  override movementLocked(): boolean {
    return false;
  }

  override speed(): number {
    return 230;
  }
}
