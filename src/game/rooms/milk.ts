import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rr, strokeAt } from '../art';
import { CharacterView, type Actor } from '../character-view';
import { parkAudio } from '../audio';
import { STAFF } from '../../shared/staff';
import type { Look } from '../../shared/protocol';
import type { GameHudState } from '../park';
import type { GameId } from '../games/booths';
import { t } from '../../i18n';
import { RoomGame, type RoomBlock, type RoomShellView } from './room-base';
import { addBackdrop, vignette } from './paint';

const W = 1040;
const H = 780;
const TIME = 30;
const RIVAL = 'Bram';
/** The two stalls: Milly on the left (the visitor), Mabel on the right (Bram). */
const COW1 = { x: 395, y: 468 };
const COW2 = { x: 815, y: 468 };
/** Udder/teat world spots (cow texture local 172,183–207 at origin 0.5,1). */
const UDDER1 = { x: 377, y: 392 };
const UDDER2 = { x: 797, y: 392 };
const BUCKET1 = { x: 377, y: 512 };
const BUCKET2 = { x: 797, y: 512 };
/** Where the milkers sit (actor feet on the stool seat). */
const SEAT1 = { x: 318, y: 472 };
const SEAT2 = { x: 758, y: 472 };
const STOOL_Y = 548;
/** The barn door in the west wall (painted x34–142, its base on the floor
 * line y430) and the mat in front of it where the visitor steps out. */
const DOOR = { x: 88, baseY: 430, halfW: 44, matBottom: 478 };
/** Feet on the straw floor start at the wall/floor line: everything painted
 * on the plank wall above it (shelves, sign, window, stall rails) is
 * scenery standing behind the floor, never ground to walk on. */
const WALL_BOTTOM = 430;
/** Squeeze timing: a pulse ring shrinks onto Milly's udder once per
 *  beat — squeeze the moment it lands. Perfect ±90ms, good ±210ms. */
const PERFECT_BEAT = 0.09;
const GOOD_BEAT = 0.21;

export function cowTexture(bliss: boolean, patch = '#b0713f'): HTMLCanvasElement {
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
  fillAt(ctx, patch, () => {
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
  fillAt(ctx, patch, () => ellipse(ctx, 74, 92, 24, 17, -0.35));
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
  fillAt(ctx, patch, () => {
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

/** A bottle of the good stuff, for the post-race drink. */
function bottleTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(44, 84);
  // Bent straw.
  strokeAt(ctx, '#e0574f', 6, () => {
    ctx.moveTo(22, 14);
    ctx.lineTo(22, -4);
    ctx.lineTo(34, -4);
    ctx.stroke();
  });
  strokeAt(ctx, '#fff6e2', 6, () => {
    ctx.moveTo(22, 14);
    ctx.lineTo(22, 2);
  });
  // Foil cap.
  fillAt(ctx, '#e8b45a', () => rr(ctx, 14, 12, 16, 10, 3));
  // Neck and body of milk.
  fillAt(ctx, '#fdfdf8', () => {
    rr(ctx, 15, 20, 14, 14, 4);
    rr(ctx, 6, 32, 32, 48, 9);
  });
  fillAt(ctx, 'rgba(163, 196, 214, 0.55)', () => rr(ctx, 6, 32, 8, 48, 4));
  // Label with a cow spot.
  fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 22, 56, 11, 9));
  fillAt(ctx, '#b0713f', () => ellipse(ctx, 19, 53, 5, 4, 0.4));
  // Glass shine.
  strokeAt(ctx, 'rgba(255,255,255,0.85)', 3, () => {
    ctx.moveTo(12, 40);
    ctx.lineTo(12, 68);
  });
  return canvas;
}

/** The classic milk moustache, for after a good drink. */
function moustacheTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(56, 22);
  fillAt(ctx, '#ffffff', () => {
    ellipse(ctx, 28, 9, 26, 7);
    ellipse(ctx, 12, 12, 7, 5);
    ellipse(ctx, 44, 12, 7, 5);
    ellipse(ctx, 20, 14, 3.5, 5);
    ellipse(ctx, 36, 14, 3.5, 6);
  });
  return canvas;
}

function lookOf(name: string): Look {
  const member = STAFF.find((s) => s.name === name);
  return member ? { ...member.look, vehicle: 'none' } : STAFF[0].look;
}

export class MilkRoom extends RoomGame {
  readonly id: GameId = 'game-cow';
  readonly title = "🐄 Milly's Milk Bar";
  readonly width = W;
  readonly height = H;
  override readonly fitCamera = true;
  override readonly bgColor = '#2b1d14';
  override readonly start = { x: 150, y: 650 };

  private cow1!: Phaser.GameObjects.Image;
  private cow2!: Phaser.GameObjects.Image;
  private milkTop1!: Phaser.GameObjects.Image;
  private milkTop2!: Phaser.GameObjects.Image;
  private stream!: Phaser.GameObjects.Graphics;
  private ring!: Phaser.GameObjects.Graphics;
  private doorCue!: Phaser.GameObjects.Graphics;
  private bram!: Actor;
  private label1!: Phaser.GameObjects.Text;
  private label2!: Phaser.GameObjects.Text;
  private stage: 'walk' | 'milk' | 'drink' | 'done' = 'walk';
  private startedAt = 0;
  private drinkAt = 0;
  private remain = TIME;
  private fill1 = 0;
  private fill2 = 0;
  private combo = 0;
  private beatPhase = 0;
  private beatIndex = 0;
  /** One scoring squeeze per beat (no spam-farming). */
  private spentBeat = -1;
  private lastPressAt = 0;
  private ready = false;
  private atDoorNow = false;
  private stream1Until = 0;
  private stream2Until = 0;
  private nextRivalAt = 0;
  private winner: 'you' | 'bram' | 'draw' = 'draw';
  private lastHud = -1;
  private lastLabel1 = -1;
  private lastLabel2 = -1;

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
      // A woven rug under the milking stools.
      fillAt(ctx, 'rgba(184, 92, 79, 0.85)', () => rr(ctx, 235, 502, 640, 92, 18));
      fillAt(ctx, 'rgba(255, 246, 226, 0.5)', () => rr(ctx, 253, 516, 604, 64, 12));
      fillAt(ctx, 'rgba(184, 92, 79, 0.55)', () => rr(ctx, 271, 530, 568, 36, 9));

      // Bunting swags across the top of the barn.
      const bunting = (x0: number, x1: number) => {
        const cols = ['#e0574f', '#ffc93c', '#7ec8e3', '#95e06c', '#f2a7b8'];
        ctx.strokeStyle = 'rgba(90, 64, 48, 0.8)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x0, 30);
        ctx.quadraticCurveTo((x0 + x1) / 2, 78, x1, 30);
        ctx.stroke();
        const n = 9;
        for (let i = 0; i < n; i += 1) {
          const u = (i + 0.5) / n;
          const px = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * ((x0 + x1) / 2) + u * u * x1;
          const py = (1 - u) * (1 - u) * 30 + 2 * (1 - u) * u * 78 + u * u * 30;
          fillAt(ctx, cols[i % cols.length], () => {
            ctx.beginPath();
            ctx.moveTo(px - 13, py);
            ctx.lineTo(px + 13, py);
            ctx.lineTo(px, py + 24);
            ctx.closePath();
            ctx.fill();
          });
        }
      };
      bunting(16, 520);
      bunting(520, 1024);

      // String lights sagging under the bunting.
      ctx.strokeStyle = 'rgba(90, 64, 48, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 76);
      ctx.quadraticCurveTo(W / 2, 128, W, 76);
      ctx.stroke();
      for (let i = 0; i <= 20; i += 1) {
        const u = i / 20;
        const px = (1 - u) * (1 - u) * 0 + 2 * (1 - u) * u * (W / 2) + u * u * W;
        const py = (1 - u) * (1 - u) * 76 + 2 * (1 - u) * u * 128 + u * u * 76;
        const gl = ctx.createRadialGradient(px, py + 6, 1, px, py + 6, 15);
        gl.addColorStop(0, 'rgba(255, 220, 140, 0.75)');
        gl.addColorStop(1, 'rgba(255, 220, 140, 0)');
        fillAt(ctx, gl, () => ellipse(ctx, px, py + 6, 15, 15));
        fillAt(ctx, '#ffcf7a', () => ellipse(ctx, px, py + 6, 3.6, 5));
      }

      // Hanging lanterns over the two stalls.
      for (const lx of [300, 740]) {
        strokeAt(ctx, '#6b4a37', 3, () => {
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, 58);
        });
        const gl = ctx.createRadialGradient(lx, 82, 6, lx, 82, 120);
        gl.addColorStop(0, 'rgba(255, 220, 140, 0.55)');
        gl.addColorStop(1, 'rgba(255, 220, 140, 0)');
        fillAt(ctx, gl, () => ellipse(ctx, lx, 82, 120, 120));
        fillAt(ctx, '#ffcf7a', () => rr(ctx, lx - 14, 58, 28, 44, 10));
        fillAt(ctx, '#fff2c4', () => ellipse(ctx, lx, 80, 8, 13));
      }

      // Window with daylight and a flower box.
      fillAt(ctx, '#5a3e2c', () => rr(ctx, 158, 214, 196, 154, 12));
      const win = ctx.createLinearGradient(168, 224, 344, 360);
      win.addColorStop(0, '#cdeaf7');
      win.addColorStop(1, '#9ed6b4');
      fillAt(ctx, win, () => rr(ctx, 170, 226, 172, 130, 8));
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
      fillAt(ctx, '#e0574f', () => rr(ctx, 182, 356, 148, 18, 6));
      for (const [fx, fc] of [[200, '#ff8fa3'], [238, '#ffd166'], [276, '#fff6e2'], [312, '#ff8fa3']] as const) {
        fillAt(ctx, '#5da85f', () => ellipse(ctx, fx, 352, 8, 5));
        fillAt(ctx, fc, () => ellipse(ctx, fx, 346, 6, 6));
      }
      fillAt(ctx, 'rgba(255, 246, 200, 0.3)', () => {
        ctx.beginPath();
        ctx.moveTo(170, 368);
        ctx.lineTo(342, 368);
        ctx.lineTo(400, 430);
        ctx.lineTo(120, 430);
        ctx.closePath();
        ctx.fill();
      });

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

      // A worn mat and daylight spill in front of the door — the way out.
      fillAt(ctx, 'rgba(255, 246, 200, 0.35)', () => {
        ctx.beginPath();
        ctx.moveTo(44, 430);
        ctx.lineTo(132, 430);
        ctx.lineTo(152, 474);
        ctx.lineTo(24, 474);
        ctx.closePath();
        ctx.fill();
      });
      fillAt(ctx, 'rgba(184, 92, 79, 0.85)', () => rr(ctx, 40, 436, 96, 36, 10));
      fillAt(ctx, 'rgba(255, 246, 226, 0.5)', () => rr(ctx, 50, 444, 76, 20, 7));

      // Chalkboard of best milkers, by the door.
      fillAt(ctx, '#3d4a42', () => rr(ctx, 28, 84, 168, 108, 10));
      strokeAt(ctx, '#8a6748', 6, () => rr(ctx, 28, 84, 168, 108, 10));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff8ea';
      ctx.font = '800 16px "Baloo 2", "Nunito", system-ui, sans-serif';
      ctx.fillText(t('BEST MILKERS'), 112, 108);
      ctx.font = '700 14px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = '#cfe8d8';
      ctx.fillText(t('{name} · {n}%', { name: RIVAL, n: 75 }), 112, 134);
      // A chalk cow doodle.
      strokeAt(ctx, '#fff8ea', 2.4, () => {
        ellipse(ctx, 96, 164, 20, 12);
        ellipse(ctx, 72, 158, 10, 8);
        ctx.moveTo(84, 154);
        ctx.lineTo(82, 146);
        ctx.moveTo(108, 154);
        ctx.lineTo(110, 146);
      });
      fillAt(ctx, '#fff8ea', () => {
        ellipse(ctx, 90, 162, 6, 4, 0.5);
        ellipse(ctx, 104, 166, 5, 3.5, -0.4);
      });

      // The painted MILK BAR sign, centre top.
      fillAt(ctx, '#fff6e2', () => rr(ctx, 405, 86, 230, 60, 12));
      strokeAt(ctx, '#8a6748', 4, () => rr(ctx, 405, 86, 230, 60, 12));
      fillAt(ctx, '#fdfdf8', () => {
        rr(ctx, 424, 102, 10, 12, 3);
        rr(ctx, 420, 112, 18, 24, 6);
      });
      fillAt(ctx, '#e8b45a', () => rr(ctx, 425, 100, 8, 6, 2));
      fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 429, 126, 5, 4));
      ctx.fillStyle = '#5a3e2c';
      ctx.font = '800 25px "Baloo 2", "Nunito", system-ui, sans-serif';
      ctx.fillText(t('MILK BAR'), 540, 110);
      ctx.font = '700 11px "Nunito", system-ui, sans-serif';
      ctx.fillStyle = '#96715a';
      ctx.fillText(t('FRESH · WARM · MOO'), 540, 132);

      // Shelves of bottled milk above the right stall.
      const shelf = (sy: number) => {
        fillAt(ctx, '#8a6748', () => rr(ctx, 648, sy, 356, 12, 5));
        fillAt(ctx, '#6b4a37', () => {
          rr(ctx, 660, sy + 12, 10, 18, 3);
          rr(ctx, 986, sy + 12, 10, 18, 3);
        });
      };
      shelf(120);
      shelf(178);
      const bottle = (bx: number, by: number, h: number, col: string) => {
        fillAt(ctx, col, () => rr(ctx, bx - 8, by - h + 12, 16, h - 12, 5));
        fillAt(ctx, '#ffffff', () => rr(ctx, bx - 8, by - 14, 16, 14, 4));
        fillAt(ctx, '#e8b45a', () => rr(ctx, bx - 4, by - h, 8, 8, 2));
      };
      const jarCols = ['#dfeef5', '#fff3d6', '#fdeef2'];
      for (let i = 0; i < 7; i += 1) bottle(672 + i * 48, 120, 42, jarCols[i % 3]);
      for (let i = 0; i < 5; i += 1) bottle(696 + i * 56, 178, 36, jarCols[(i + 1) % 3]);
      for (const [jx, jy] of [[560, 120], [592, 120]] as const) {
        fillAt(ctx, '#cfe0ea', () => rr(ctx, jx, jy - 30, 24, 30, 6));
        fillAt(ctx, '#ffffff', () => rr(ctx, jx + 3, jy - 18, 18, 18, 4));
        fillAt(ctx, '#e8b45a', () => rr(ctx, jx - 2, jy - 36, 28, 8, 3));
      }

      // Two stall pens, one per cow.
      for (const px of [200, 620]) {
        fillAt(ctx, '#8a6748', () => {
          rr(ctx, px, 150, 16, 296, 6);
          rr(ctx, px + 374, 150, 16, 296, 6);
        });
        fillAt(ctx, '#a97c51', () => {
          rr(ctx, px, 206, 390, 12, 5);
          rr(ctx, px, 332, 390, 12, 5);
        });
      }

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
      for (const [sx, sy] of [[380, 620], [520, 700], [840, 640], [300, 700], [620, 600]] as const) {
        for (let i = 0; i < 9; i += 1) {
          ctx.strokeStyle = i % 2 ? 'rgba(232, 201, 106, 0.85)' : 'rgba(201, 164, 78, 0.8)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx + i * 4, sy);
          ctx.lineTo(sx + 10 + i * 4, sy - 5 - (i % 3) * 3);
          ctx.stroke();
        }
      }
      // Milk churns by the door.
      for (const [cx, cy, sc] of [[62, 520, 1], [106, 528, 0.86]] as const) {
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
      // A crate of fresh bottles, bottom right.
      fillAt(ctx, 'rgba(40,30,20,0.16)', () => ellipse(ctx, 956, 606, 56, 8));
      for (let i = 0; i < 3; i += 1) {
        fillAt(ctx, '#fdfdf8', () => rr(ctx, 922 + i * 30, 520, 18, 36, 6));
        fillAt(ctx, '#e8b45a', () => rr(ctx, 927 + i * 30, 512, 8, 10, 2));
      }
      fillAt(ctx, '#a97c51', () => rr(ctx, 906, 552, 104, 52, 8));
      strokeAt(ctx, '#8a6748', 4, () => {
        ctx.moveTo(906, 569);
        ctx.lineTo(1010, 569);
        ctx.moveTo(906, 586);
        ctx.lineTo(1010, 586);
      });
      vignette(ctx, W, H, 0.34);
    });

    if (!scene.textures.exists('room-cow')) scene.textures.addCanvas('room-cow', cowTexture(false));
    if (!scene.textures.exists('room-cow-bliss')) scene.textures.addCanvas('room-cow-bliss', cowTexture(true));
    if (!scene.textures.exists('room-mabel')) scene.textures.addCanvas('room-mabel', cowTexture(false, '#7c4a26'));
    if (!scene.textures.exists('room-mabel-bliss')) scene.textures.addCanvas('room-mabel-bliss', cowTexture(true, '#7c4a26'));
    if (!scene.textures.exists('room-bucket')) scene.textures.addCanvas('room-bucket', bucketTexture());
    if (!scene.textures.exists('room-bottle')) scene.textures.addCanvas('room-bottle', bottleTexture());
    if (!scene.textures.exists('room-moustache')) scene.textures.addCanvas('room-moustache', moustacheTexture());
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

    this.cow1 = scene.add.image(COW1.x, COW1.y, 'room-cow').setOrigin(0.5, 1).setDepth(468);
    this.cow2 = scene.add.image(COW2.x, COW2.y, 'room-mabel').setOrigin(0.5, 1).setDepth(468);
    scene.tweens.add({ targets: this.cow1, y: COW1.y + 2, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: this.cow2, y: COW2.y + 2, duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 600 });
    scene.add.image(BUCKET1.x, BUCKET1.y, 'room-bucket').setOrigin(0.5, 1).setDepth(BUCKET1.y + 6);
    scene.add.image(BUCKET2.x, BUCKET2.y, 'room-bucket').setOrigin(0.5, 1).setDepth(BUCKET2.y + 6);
    this.milkTop1 = scene.add.image(BUCKET1.x, BUCKET1.y - 58, 'room-milk-top').setOrigin(0.5, 0.5).setDepth(BUCKET1.y + 8).setScale(0.14, 0.4).setAlpha(0.95);
    this.milkTop2 = scene.add.image(BUCKET2.x, BUCKET2.y - 58, 'room-milk-top').setOrigin(0.5, 0.5).setDepth(BUCKET2.y + 8).setScale(0.14, 0.4).setAlpha(0.95);
    scene.add.image(SEAT1.x, STOOL_Y, 'room-stool').setOrigin(0.5, 1).setDepth(STOOL_Y - 40);
    scene.add.image(SEAT2.x, STOOL_Y, 'room-stool').setOrigin(0.5, 1).setDepth(STOOL_Y - 40);
    this.stream = scene.add.graphics().setDepth(560);
    this.ring = scene.add.graphics().setDepth(545);
    this.doorCue = scene.add.graphics().setDepth(460);

    // The % above each bucket, so the race reads at a glance.
    const labelStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: '"Baloo 2", "Nunito", system-ui, sans-serif',
      fontSize: '26px',
      fontStyle: '800',
      color: '#fff8ea',
      stroke: '#5a3e2c',
      strokeThickness: 5,
    };
    this.label1 = scene.add.text(BUCKET1.x, BUCKET1.y - 104, '0%', labelStyle).setOrigin(0.5, 1).setDepth(580);
    this.label2 = scene.add.text(BUCKET2.x, BUCKET2.y - 104, '0%', labelStyle).setOrigin(0.5, 1).setDepth(580);

    // Bram, already seated at Mabel's stool, raring to race.
    const bramActor: Actor = {
      id: 'milk-bram',
      name: RIVAL,
      look: lookOf(RIVAL),
      npc: true,
      self: false,
      x: SEAT2.x,
      y: SEAT2.y,
      dir: 'right',
      moving: false,
      speed: 200,
      waitUntil: 0,
      mounted: false,
      seated: true,
      view: null as unknown as CharacterView,
    };
    bramActor.view = new CharacterView(scene, bramActor);
    this.bram = bramActor;

    scene.cameras.main.fadeIn(320, 24, 18, 12);
    this.hud();
    this.shell.toast(
      t('Bram reckons he can milk faster than you. Walk to Milly’s stool and race him — or slip out the barn door on the left any time.'),
    );
  }

  blockers(): RoomBlock[] {
    return [
      // The whole plank wall, floor line up: the shelves, painted sign,
      // window, chalkboard and stall rails up there are scenery behind
      // the straw floor, so feet stop at the wall instead of climbing it.
      { kind: 'rect', x: W / 2, y: WALL_BOTTOM / 2, w: W, h: WALL_BOTTOM },
      { kind: 'rect', x: COW1.x, y: 425, w: 230, h: 90 },
      { kind: 'rect', x: COW2.x, y: 425, w: 230, h: 90 },
      { kind: 'rect', x: 190, y: 540, w: 200, h: 70 },
      { kind: 'rect', x: BUCKET1.x, y: BUCKET1.y - 18, w: 54, h: 28 },
      { kind: 'rect', x: BUCKET2.x, y: BUCKET2.y - 18, w: 54, h: 28 },
      // The crate of fresh bottles in the south-east corner.
      { kind: 'rect', x: 958, y: 578, w: 104, h: 52 },
    ];
  }

  /** Standing on the mat in front of the barn door, ready to step outside. */
  private atDoor(p: { x: number; y: number }): boolean {
    return Math.abs(p.x - DOOR.x) <= DOOR.halfW && p.y >= DOOR.baseY && p.y <= DOOR.matBottom;
  }

  update(dt: number, time: number): void {
    const p = this.shell.player;
    if (this.stage === 'walk') {
      this.ready = Math.hypot(p.x - SEAT1.x, p.y - (STOOL_Y - 8)) < 68;
      this.atDoorNow = this.atDoor(p);
      if (this.ready) {
        p.view.setDir('right');
        p.dir = 'right';
      }
    }
    if (this.stage === 'milk') {
      this.remain = Math.max(0, TIME - (time - this.startedAt) / 1000);
      // Pulse-ring beat: one ring shrinks onto the udder per beat and
      // the tempo quickens a little as the race goes on.
      this.beatPhase += dt / this.beatInterval();
      const idx = Math.floor(this.beatPhase);
      if (idx !== this.beatIndex) {
        this.beatIndex = idx;
        const scene = this.shell.gameScene;
        scene.tweens.add({ targets: this.cow1, scaleY: 0.985, duration: 90, yoyo: true, ease: 'Sine.out' });
      }
      this.rivalSqueeze(time);
      if (this.fill1 >= 100 || this.fill2 >= 100 || this.remain <= 0) this.endRace(time);
    }
    if (this.stage === 'drink' && time >= this.drinkAt + 2800) this.finishRun();

    // Milk streams from both udders while a squeeze is flowing.
    this.stream.clear();
    if (time < this.stream1Until) this.drawStream(UDDER1, BUCKET1, this.stream1Until - time);
    if (time < this.stream2Until) this.drawStream(UDDER2, BUCKET2, this.stream2Until - time);

    // In-world timing ring around Milly's udder: it shrinks from wide
    // onto the target circle — squeeze when the two rings meet.
    this.ring.clear();
    if (this.stage === 'milk') {
      const frac = this.beatPhase % 1;
      const onBeat = Math.min(frac, 1 - frac) * this.beatInterval() <= PERFECT_BEAT;
      const col = onBeat ? 0xffd166 : 0xffffff;
      const r = 96 - frac * 62;
      // Soft dark halo first so the ring reads against the pale floor.
      this.ring.lineStyle(9, 0x5a3e2c, 0.16);
      this.ring.strokeCircle(UDDER1.x, UDDER1.y + 12, r);
      this.ring.lineStyle(4, col, 0.35 + frac * 0.55);
      this.ring.strokeCircle(UDDER1.x, UDDER1.y + 12, r);
      this.ring.lineStyle(3, 0xffd166, onBeat ? 1 : 0.5);
      this.ring.strokeCircle(UDDER1.x, UDDER1.y + 12, 34);
    }

    // Bobbing chevron over the barn door: the way back out to the park.
    this.doorCue.clear();
    if (this.stage === 'walk') {
      const bob = Math.sin(time / 280) * 6;
      this.doorCue.lineStyle(9, 0x5a3e2c, 0.16);
      this.doorCue.beginPath();
      this.doorCue.moveTo(DOOR.x - 16, 224 + bob);
      this.doorCue.lineTo(DOOR.x, 212 + bob);
      this.doorCue.lineTo(DOOR.x + 16, 224 + bob);
      this.doorCue.strokePath();
      this.doorCue.lineStyle(5, 0xffd166, this.atDoorNow ? 1 : 0.75);
      this.doorCue.beginPath();
      this.doorCue.moveTo(DOOR.x - 16, 224 + bob);
      this.doorCue.lineTo(DOOR.x, 212 + bob);
      this.doorCue.lineTo(DOOR.x + 16, 224 + bob);
      this.doorCue.strokePath();
    }

    // Bucket percentages.
    const l1 = Math.round(this.fill1);
    const l2 = Math.round(this.fill2);
    if (l1 !== this.lastLabel1) {
      this.lastLabel1 = l1;
      this.label1.setText(l1 + '%');
    }
    if (l2 !== this.lastLabel2) {
      this.lastLabel2 = l2;
      this.label2.setText(l2 + '%');
    }
    this.bram.view.update(time, dt * 1000);
    if (time - this.lastHud > 40) {
      this.lastHud = time;
      this.hud();
    }
  }

  private drawStream(udder: { x: number; y: number }, bucket: { x: number; y: number }, leftMs: number): void {
    const a = Math.min(1, leftMs / 160);
    for (let i = 0; i < 3; i += 1) {
      this.stream.lineStyle(3.6 - i * 0.6, 0xfffdf4, a * (0.95 - i * 0.2));
      this.stream.beginPath();
      this.stream.moveTo(udder.x - 6 + i * 5, udder.y + 6);
      this.stream.lineTo(bucket.x - 2 + i * 2, bucket.y - 62);
      this.stream.strokePath();
    }
  }

  press(): void {
    const time = this.shell.gameScene.time.now;
    if (this.stage === 'drink' || this.stage === 'done') return;
    const p = this.shell.player;
    if (this.stage === 'walk') {
      // At the barn door, Squeeze means "head outside" instead of racing.
      if (this.atDoor(p)) {
        this.shell.leaveToPark();
        return;
      }
      if (!this.ready) {
        this.shell.toast(t('Walk to the stool beside Milly first!'));
        return;
      }
      this.startRace(time);
      return;
    }
    if (time < this.lastPressAt + 320) return;
    this.lastPressAt = time;
    const frac = this.beatPhase % 1;
    const d = Math.min(frac, 1 - frac) * this.beatInterval();
    if (d > GOOD_BEAT) {
      this.combo = 0;
      this.cow1.setTexture('room-cow');
      this.floatText(BUCKET1, t('miss'), '#d8c9b8');
      this.shell.toast(t('Milly flicks her tail — squeeze as the ring closes on her udder.'));
      this.hud();
      return;
    }
    if (this.spentBeat === this.beatIndex) return;
    this.spentBeat = this.beatIndex;
    this.combo += 1;
    const perfect = d <= PERFECT_BEAT;
    const gain = perfect
      ? Math.round(10 - (d / PERFECT_BEAT) * 3 + Math.min(3, this.combo * 0.5))
      : Math.round(4 + (1 - d / GOOD_BEAT) * 2);
    this.fill1 = Math.min(100, this.fill1 + gain);
    this.stream1Until = time + 420;
    this.cow1.setTexture('room-cow-bliss');
    this.udderSquash(this.cow1);
    p.view.hop();
    this.splash(BUCKET1, perfect ? 9 : 5);
    this.floatText(BUCKET1, `+${gain}%`, perfect ? '#ffd166' : '#ffffff');
    parkAudio.sfx(perfect ? 'tick' : 'pop');
    this.milkTop1.setScale(0.14 + (this.fill1 / 100) * 0.84, 0.4);
    if (perfect && this.combo > 1) {
      this.shell.toast(t('Perfect squeeze! combo ×{combo}', { combo: this.combo }));
    }
    this.hud();
  }

  /** Beat length in seconds: starts leisurely, quickens as the race runs. */
  private beatInterval(): number {
    return 1.3 - (1 - this.remain / TIME) * 0.25;
  }

  /** Sit down on Milly's stool and start the 30-second race against Bram. */
  private startRace(time: number): void {
    const p = this.shell.player;
    this.stage = 'milk';
    this.startedAt = time;
    this.remain = TIME;
    p.x = SEAT1.x;
    p.y = SEAT1.y;
    p.seated = true;
    p.moving = false;
    p.dir = 'right';
    p.view.setDir('right');
    p.view.hop();
    this.cow1.setTexture('room-cow-bliss');
    this.cow2.setTexture('room-mabel-bliss');
    this.nextRivalAt = time + 900;
    this.beatPhase = 0;
    this.beatIndex = 0;
    this.spentBeat = -1;
    parkAudio.sfx('go');
    this.shell.toast(t('Race Bram! Squeeze as the ring closes on the udder — first full bucket wins.')); 
    this.hud();
  }

  /** Bram squeezes on his own rhythm: brisk, fallible, beatable. */
  private rivalSqueeze(time: number): void {
    if (time < this.nextRivalAt || this.stage !== 'milk') return;
    const progressed = 1 - this.remain / TIME;
    this.nextRivalAt = time + 1500 - progressed * 250 + Math.random() * 350;
    const roll = Math.random();
    let gain = 0;
    if (roll < 0.42) gain = Math.round(6 + Math.random() * 3);
    else if (roll < 0.85) gain = Math.round(3 + Math.random() * 2);
    if (gain > 0) {
      this.fill2 = Math.min(100, this.fill2 + gain);
      this.stream2Until = time + 380;
      this.cow2.setTexture('room-mabel-bliss');
      this.udderSquash(this.cow2);
      this.splash(BUCKET2, 4);
      this.milkTop2.setScale(0.14 + (this.fill2 / 100) * 0.84, 0.4);
    } else {
      this.cow2.setTexture('room-mabel');
    }
    this.bram.view.hop();
  }

  private udderSquash(cow: Phaser.GameObjects.Image): void {
    const scene = this.shell.gameScene;
    cow.setScale(1, 1);
    scene.tweens.add({ targets: cow, scaleX: 1.03, scaleY: 0.92, duration: 110, yoyo: true, ease: 'Sine.out' });
  }

  private splash(bucket: { x: number; y: number }, count: number): void {
    const scene = this.shell.gameScene;
    for (let i = 0; i < count; i += 1) {
      const dot = scene.add.ellipse(bucket.x + (Math.random() - 0.5) * 40, bucket.y - 66, 6, 6, 0xfffdf4).setDepth(bucket.y + 12);
      scene.tweens.add({
        targets: dot,
        x: dot.x + (Math.random() - 0.5) * 60,
        y: bucket.y - 100 - Math.random() * 30,
        alpha: 0,
        scale: 0.2,
        duration: 460 + Math.random() * 200,
        onComplete: () => dot.destroy(),
      });
    }
  }

  private floatText(bucket: { x: number; y: number }, text: string, color: string): void {
    const scene = this.shell.gameScene;
    const label = scene.add
      .text(bucket.x + 42, bucket.y - 92, text, {
        fontFamily: '"Baloo 2", "Nunito", system-ui, sans-serif',
        fontSize: '24px',
        fontStyle: '800',
        color,
        stroke: '#5a3e2c',
        strokeThickness: 5,
      })
      .setOrigin(0.5, 1)
      .setDepth(590);
    scene.tweens.add({
      targets: label,
      y: label.y - 38,
      alpha: 0,
      duration: 750,
      ease: 'Sine.out',
      onComplete: () => label.destroy(),
    });
  }

  /** The whistle: both milkers stop, pull out a bottle and drink up. */
  private endRace(time: number): void {
    this.stage = 'drink';
    this.drinkAt = time;
    this.winner = this.fill1 > this.fill2 ? 'you' : this.fill2 > this.fill1 ? 'bram' : 'draw';
    this.cow1.setTexture('room-cow-bliss');
    this.cow2.setTexture('room-mabel-bliss');
    parkAudio.sfx('go');
    this.drinkSequence(SEAT1, 0);
    this.drinkSequence(SEAT2, 180);
    this.shell.toast(
      this.winner === 'you'
        ? t('Full bucket for you — time for a celebratory drink!')
        : this.winner === 'bram'
          ? t('Bram’s bucket wins — but the milk’s for drinking, not winning.')
          : t('Dead heat! Both buckets, both bottles out.'),
    );
    this.hud();
  }

  /** Raise a milk bottle, tilt it back for a few gulps, grow the moustache. */
  private drinkSequence(seat: { x: number; y: number }, delay: number): void {
    const scene = this.shell.gameScene;
    const bottle = scene.add.image(seat.x + 44, seat.y - 24, 'room-bottle').setOrigin(0.5, 0.72).setDepth(seat.y + 34).setAlpha(0);
    const moustache = scene.add
      .image(seat.x + 12, seat.y - 86, 'room-moustache')
      .setOrigin(0.5, 0.5)
      .setDepth(seat.y + 36)
      .setAlpha(0)
      .setScale(0.5);
    scene.tweens.add({ targets: bottle, alpha: 1, duration: 200, delay });
    scene.tweens.add({
      targets: bottle,
      x: seat.x + 24,
      y: seat.y - 88,
      angle: -62,
      duration: 480,
      delay: delay + 150,
      ease: 'Sine.out',
    });
    // Three happy gulps while the bottle is up.
    scene.tweens.add({
      targets: bottle,
      y: seat.y - 94,
      duration: 170,
      yoyo: true,
      repeat: 5,
      delay: delay + 700,
      ease: 'Sine.inOut',
    });
    scene.tweens.add({ targets: moustache, alpha: 1, scaleX: 1, scaleY: 1, duration: 300, delay: delay + 950 });
    scene.tweens.add({
      targets: bottle,
      x: seat.x + 44,
      y: seat.y - 24,
      angle: 0,
      duration: 420,
      delay: delay + 2150,
      ease: 'Sine.inOut',
    });
    scene.tweens.add({ targets: [bottle, moustache], alpha: 0, duration: 300, delay: delay + 2400 });
  }

  private finishRun(): void {
    this.stage = 'done';
    const you = Math.round(this.fill1);
    const bram = Math.round(this.fill2);
    const won = this.winner === 'you';
    const draw = this.winner === 'draw';
    const coins = won ? 30 : draw ? 15 : 6;
    this.shell.player.view.emote(won ? 'jump' : 'laugh');
    if (this.winner === 'bram') this.bram.view.emote('jump');
    this.shell.finish(
      {
        coins,
        prize: won ? 'plush' : undefined,
        score: you,
        message: won
          ? t('🥛 {you}% – {bram}% — you out-milked Bram! A plush cow and {coins} coins.', { you, bram, coins })
          : draw
            ? t('🥛 {you}% – {bram}% — dead heat with Bram. {coins} coins and a fine drink.', { you, bram, coins })
            : t('🥛 {you}% – {bram}% — Bram’s bucket takes it. {coins} coins for the try.', { you, bram, coins }),
      },
      `${you}% – ${bram}%`,
      won
        ? t('Bucket champion — the plush is yours!')
        : draw
          ? t('Dead heat at the milk bar.')
          : t('Bram milked {n}% — squeeze dead centre to beat him.', { n: bram }),
    );
  }

  hud(): void {
    this.shell.hud(this.hudState());
  }

  hudState(): GameHudState {
    const you = Math.round(this.fill1);
    const bram = Math.round(this.fill2);
    if (this.stage === 'done') {
      return { title: t(this.title), big: `${you}% – ${bram}%`, sub: t('Back to the park…'), pct: this.fill1 / 100, canStop: false };
    }
    if (this.stage === 'walk') {
      const atDoor = this.atDoorNow;
      return {
        title: t(this.title),
        big: '30s',
        sub: atDoor
          ? t('Press Squeeze to head outside through the barn door.')
          : this.ready
            ? t('Press Squeeze to sit down and race Bram!')
            : t('Walk to the stool beside Milly.'),
        pct: 0,
        canStop: atDoor || this.ready,
        stopLabel: atDoor ? t('Head outside') : t('Squeeze!'),
      };
    }
    if (this.stage === 'drink') {
      return {
        title: t(this.title),
        big: `${you}% – ${bram}%`,
        sub:
          this.winner === 'you'
            ? t('You win! Drink up, champion.')
            : this.winner === 'bram'
              ? t('Bram wins the bucket — drink up anyway!')
              : t('Dead heat — drink up, both of you!'),
        pct: this.fill1 / 100,
        canStop: false,
      };
    }
    return {
      title: t(this.title),
      big: `${you}% – ${bram}%`,
      sub: t('{time}s · vs Bram {bram}% · {status}', {
        time: Math.ceil(this.remain),
        bram,
        status: this.combo > 1 ? t('combo ×{combo}', { combo: this.combo }) : t('squeeze as the ring closes'),
      }),
      pct: this.fill1 / 100,
      canStop: true,
      stopLabel: t('Squeeze!'),
    };
  }

  override movementLocked(): boolean {
    return this.stage === 'milk' || this.stage === 'drink';
  }

  override speed(): number {
    return 230;
  }
}
