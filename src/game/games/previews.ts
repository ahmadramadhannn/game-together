// Painted "what you'll play" windows for the game booths. Each painter draws
// into a PREVIEW_W x PREVIEW_H box, so a booth shows the game itself instead of
// describing it in words. A new game only needs one entry in PREVIEWS.

import { canvasOf, ellipse, fillAt, rr, star, strokeAt, type Ctx } from '../art';
import type { GameId } from './booths';

export const PREVIEW_W = 156;
export const PREVIEW_H = 70;

type Painter = (ctx: Ctx, accent: string) => void;

const PREVIEWS: Record<GameId, Painter> = {
  'game-flag-dash': (ctx, accent) => {
    ctx.fillStyle = '#b8e6ff';
    ctx.fillRect(0, 0, PREVIEW_W, 30);
    ctx.fillStyle = '#9bd674';
    ctx.fillRect(0, 30, PREVIEW_W, PREVIEW_H - 30);
    // The winding track.
    ctx.save();
    ctx.setLineDash([6, 5]);
    strokeAt(ctx, '#f4e3b5', 7, () => {
      ctx.moveTo(8, 60);
      ctx.quadraticCurveTo(70, 6, 148, 46);
    });
    ctx.restore();
    // Five flags in order along the track.
    const flags: Array<[number, number]> = [
      [21, 50],
      [46, 36],
      [74, 30],
      [103, 30],
      [133, 39],
    ];
    const colors = [accent, '#ffd65e', accent, '#8dd5c7', '#ffd65e'];
    flags.forEach(([x, y], i) => {
      strokeAt(ctx, '#5a4030', 2, () => {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - 18);
      });
      fillAt(ctx, colors[i], () => {
        ctx.moveTo(x, y - 18);
        ctx.lineTo(x + 11, y - 14);
        ctx.lineTo(x, y - 10);
        ctx.closePath();
      });
    });
    // A runner mid-lap.
    fillAt(ctx, accent, () => rr(ctx, 56, 36, 9, 10, 3));
    fillAt(ctx, '#ffd7b5', () => ellipse(ctx, 60.5, 32, 4, 4));
  },

  'game-hide-seek': (ctx) => {
    ctx.fillStyle = '#b7e4a0';
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
    // Barrel with iron bands.
    fillAt(ctx, '#b07a4a', () => rr(ctx, 48, 30, 26, 40, 6));
    fillAt(ctx, '#6f4a2c', () => {
      ctx.rect(48, 39, 26, 3);
      ctx.rect(48, 57, 26, 3);
    });
    // Two hedges to hide behind.
    bush(ctx, 22, 50, 20);
    bush(ctx, 128, 56, 16);
    // A bush with two eyes peeking over the top.
    bush(ctx, 100, 50, 19);
    fillAt(ctx, '#fffdf5', () => ellipse(ctx, 94, 32, 5, 6));
    fillAt(ctx, '#fffdf5', () => ellipse(ctx, 106, 32, 5, 6));
    fillAt(ctx, '#3a2a40', () => ellipse(ctx, 95, 33, 2.4, 2.8));
    fillAt(ctx, '#3a2a40', () => ellipse(ctx, 107, 33, 2.4, 2.8));
  },

  'game-cow': (ctx) => {
    ctx.fillStyle = '#dff3ff';
    ctx.fillRect(0, 0, PREVIEW_W, 26);
    ctx.fillStyle = '#a9dc8a';
    ctx.fillRect(0, 26, PREVIEW_W, PREVIEW_H - 26);
    fillAt(ctx, 'rgba(40, 60, 30, 0.2)', () => ellipse(ctx, 68, 63, 40, 4));
    // Tail.
    strokeAt(ctx, '#e6d7c0', 3, () => {
      ctx.moveTo(38, 34);
      ctx.quadraticCurveTo(28, 40, 32, 52);
    });
    // Legs and hooves.
    for (const x of [48, 58, 76, 86]) {
      fillAt(ctx, '#f7ecd9', () => rr(ctx, x - 3, 44, 6, 16, 2));
      fillAt(ctx, '#8a5a32', () => rr(ctx, x - 3.5, 58, 7, 4, 2));
    }
    // Body with brown patches.
    fillAt(ctx, '#fff8ea', () => ellipse(ctx, 64, 38, 30, 16));
    fillAt(ctx, '#b0713f', () => {
      ellipse(ctx, 56, 34, 9, 7);
      ellipse(ctx, 74, 42, 8, 5);
      ellipse(ctx, 66, 29, 5, 3);
    });
    fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 66, 52, 6, 4));
    // Head, patch, snout and eye.
    fillAt(ctx, '#fff8ea', () => ellipse(ctx, 92, 30, 12, 10));
    fillAt(ctx, '#b0713f', () => ellipse(ctx, 88, 24, 4, 3));
    fillAt(ctx, '#f2a7b8', () => ellipse(ctx, 100, 35, 5, 3.5));
    fillAt(ctx, '#3a2a20', () => ellipse(ctx, 95, 26, 1.6, 1.8));
    // Rose collar.
    strokeAt(ctx, '#e0574f', 3, () => {
      ctx.moveTo(84, 36);
      ctx.quadraticCurveTo(88, 42, 92, 38);
    });
    // Milk stream into the bucket, then the bucket itself.
    strokeAt(ctx, '#ffffff', 2.5, () => {
      ctx.moveTo(70, 56);
      ctx.quadraticCurveTo(100, 62, 122, 46);
    });
    fillAt(ctx, '#cfd9e0', () => {
      ctx.moveTo(120, 44);
      ctx.lineTo(146, 44);
      ctx.lineTo(142, 64);
      ctx.lineTo(124, 64);
      ctx.closePath();
    });
    fillAt(ctx, '#f6fbff', () => ellipse(ctx, 133, 44, 13, 4));
    strokeAt(ctx, '#9aa8b3', 2, () => {
      ctx.moveTo(120, 44);
      ctx.lineTo(146, 44);
    });
  },

  'game-splash': (ctx) => {
    ctx.fillStyle = '#f3dfb0';
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
    fillAt(ctx, '#5cc8ea', () => rr(ctx, 6, 6, 144, 58, 10));
    strokeAt(ctx, 'rgba(255, 255, 255, 0.5)', 2, () => {
      ctx.moveTo(18, 18);
      ctx.quadraticCurveTo(24, 14, 30, 18);
      ctx.moveTo(110, 40);
      ctx.quadraticCurveTo(116, 36, 122, 40);
      ctx.moveTo(40, 58);
      ctx.quadraticCurveTo(46, 54, 52, 58);
    });
    // The buoy course, drawn as a dashed lane.
    const buoys: Array<[number, number]> = [
      [26, 46],
      [52, 24],
      [84, 46],
      [114, 26],
      [136, 48],
    ];
    ctx.save();
    ctx.setLineDash([3, 4]);
    strokeAt(ctx, 'rgba(255, 255, 255, 0.8)', 2, () => {
      buoys.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    });
    ctx.restore();
    buoys.forEach(([x, y], i) => {
      fillAt(ctx, i % 2 === 0 ? '#ff6b5e' : '#ffffff', () => ellipse(ctx, x, y, 6, 6));
      strokeAt(ctx, '#2f9ec2', 1.5, () => ellipse(ctx, x, y, 6, 6));
    });
    // A rubber duck to splash through.
    fillAt(ctx, '#ffd166', () => ellipse(ctx, 100, 56, 9, 5));
    fillAt(ctx, '#ffd166', () => ellipse(ctx, 107, 50, 4.5, 4.5));
    fillAt(ctx, '#ff9f43', () => ellipse(ctx, 111, 51, 2.2, 1.4));
  },

  'game-football': (ctx, accent) => {
    ctx.fillStyle = '#8fd08a';
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
    // Mown stripes.
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = i % 2 ? 'rgba(58, 150, 88, 0.2)' : 'rgba(196, 238, 176, 0.18)';
      ctx.fillRect(6 + i * 18, 8, 18, 54);
    }
    // Pitch lines.
    strokeAt(ctx, 'rgba(255, 252, 238, 0.95)', 2, () => {
      ctx.rect(8, 10, PREVIEW_W - 16, 50);
      ctx.moveTo(PREVIEW_W / 2, 10);
      ctx.lineTo(PREVIEW_W / 2, 60);
    });
    fillAt(ctx, 'rgba(255, 252, 238, 0.95)', () => ellipse(ctx, PREVIEW_W / 2, 35, 11, 8));
    strokeAt(ctx, 'rgba(255, 252, 238, 0.95)', 2, () => ellipse(ctx, PREVIEW_W / 2, 35, 11, 8));
    // Goal nets at both ends.
    strokeAt(ctx, '#fff6e6', 2.5, () => {
      ctx.rect(10, 24, 10, 24);
      ctx.rect(PREVIEW_W - 20, 24, 10, 24);
    });
    strokeAt(ctx, 'rgba(70, 90, 70, 0.45)', 1, () => {
      for (let i = 0; i < 4; i += 1) {
        ctx.moveTo(10, 27 + i * 6);
        ctx.lineTo(20, 27 + i * 6);
        ctx.moveTo(PREVIEW_W - 20, 27 + i * 6);
        ctx.lineTo(PREVIEW_W - 10, 27 + i * 6);
      }
    });
    // Corner flags.
    for (const [x, y] of [[8, 10], [PREVIEW_W - 8, 10], [8, 60], [PREVIEW_W - 8, 60]] as const) {
      strokeAt(ctx, '#8a6748', 1.5, () => {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - 7);
      });
      fillAt(ctx, accent, () => {
        ctx.moveTo(x, y - 7);
        ctx.lineTo(x + 5, y - 5);
        ctx.lineTo(x, y - 3);
        ctx.closePath();
      });
    }
    // A ball mid-pass, with two tiny players.
    fillAt(ctx, '#fffdf5', () => ellipse(ctx, 92, 42, 6, 6));
    fillAt(ctx, '#3a2a40', () => ellipse(ctx, 92, 42, 2.4, 2.4));
    fillAt(ctx, accent, () => rr(ctx, 66, 30, 8, 12, 3));
    fillAt(ctx, '#ffd7b5', () => ellipse(ctx, 70, 26, 3.4, 3.4));
    fillAt(ctx, '#ff9b8b', () => rr(ctx, 116, 38, 8, 12, 3));
    fillAt(ctx, '#ffd7b5', () => ellipse(ctx, 120, 34, 3.4, 3.4));
  },

  'game-stars': (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, PREVIEW_H);
    sky.addColorStop(0, '#2b2a5e');
    sky.addColorStop(1, '#4a3b86');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
    // Ground strip of the terrace.
    fillAt(ctx, '#6b5a9c', () => ctx.rect(0, 62, PREVIEW_W, 8));
    // Background twinkles.
    for (const [x, y] of [
      [14, 12],
      [58, 8],
      [92, 20],
      [146, 24],
      [70, 40],
      [142, 62],
    ]) {
      fillAt(ctx, 'rgba(255, 255, 255, 0.75)', () => ellipse(ctx, x, y, 1.2, 1.2));
    }
    // Falling stars with glowing trails.
    const falling: Array<[number, number, number]> = [
      [28, 30, 8],
      [76, 18, 6],
      [110, 40, 9],
      [136, 14, 6],
    ];
    for (const [x, y, r] of falling) {
      strokeAt(ctx, 'rgba(255, 236, 160, 0.45)', 2, () => {
        ctx.moveTo(x + 8, y - 12);
        ctx.lineTo(x, y - r);
      });
      fillAt(ctx, 'rgba(255, 214, 94, 0.28)', () => ellipse(ctx, x, y, r * 1.9, r * 1.9));
      fillAt(ctx, '#ffd65e', () => star(ctx, x, y, r));
    }
  },
};

function bush(ctx: Ctx, x: number, y: number, r: number): void {
  fillAt(ctx, '#4f9a58', () => ellipse(ctx, x, y, r, r * 0.8));
  fillAt(ctx, '#6fbf6a', () => ellipse(ctx, x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.4));
}

/** Paints the game's window; the caller clips to the window's rounded frame. */
export function paintBoothPreview(ctx: Ctx, id: GameId, accent: string): void {
  PREVIEWS[id](ctx, accent);
}

/** A larger, crisp copy of a booth's window for the guide card. */
export function boothPreviewCanvas(id: GameId, accent: string, scale = 3): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(PREVIEW_W * scale, PREVIEW_H * scale);
  ctx.scale(scale, scale);
  paintBoothPreview(ctx, id, accent);
  return canvas;
}
