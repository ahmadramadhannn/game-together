// Booth windows show the game itself: each painter draws the same sprites the
// room uses (cow, flags, buoys, stars, pitch, props), scaled into a
// PREVIEW_W x PREVIEW_H box and dressed with a little bunting. A new game only
// needs one entry in PREVIEWS.

import { canvasOf, ellipse, fillAt, rr, strokeAt, type Ctx } from '../art';
import type { GameId } from './booths';
import { bucketTexture, cowTexture } from '../rooms/milk';
import { flagTexture, groundRingTexture } from '../rooms/flagdash';
import { buoyTexture } from '../rooms/splash';
import { landingRingTexture, starTexture } from '../rooms/starcatch';
import { footballTexture, paintPitch } from '../rooms/football';
import { propTexture } from '../rooms/hideseek';

export const PREVIEW_W = 176;
export const PREVIEW_H = 96;

type Painter = (ctx: Ctx, accent: string) => void;

/** Draws a sprite so its bottom edge sits on `bottom`, scaled to `h` tall. */
function standOn(ctx: Ctx, src: HTMLCanvasElement, cx: number, bottom: number, h: number): void {
  const w = (src.width * h) / src.height;
  ctx.drawImage(src, cx - w / 2, bottom - h, w, h);
}

/** Point on the bunting string: a gentle sag across the window top. */
function buntingY(t: number): number {
  return (1 - t) * (1 - t) * 4 + 2 * (1 - t) * t * 14 + t * t * 4;
}

function bunting(ctx: Ctx, accent: string): void {
  strokeAt(ctx, 'rgba(60, 40, 30, 0.45)', 1.5, () => {
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(PREVIEW_W / 2, 14, PREVIEW_W, 4);
  });
  const colours = [accent, '#ffd65e', '#8dd5c7', '#f4a7b9'];
  const count = 9;
  for (let i = 0; i < count; i += 1) {
    const t = (i + 0.5) / count;
    const x = t * PREVIEW_W;
    const y = buntingY(t);
    fillAt(ctx, colours[i % colours.length], () => {
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 8);
      ctx.closePath();
    });
  }
}

function petals(ctx: Ctx, points: Array<[number, number]>, colour: string): void {
  for (const [x, y] of points) {
    fillAt(ctx, colour, () => ellipse(ctx, x, y, 2.4, 2.4));
    fillAt(ctx, '#fff3b0', () => ellipse(ctx, x, y, 1, 1));
  }
}

const PREVIEWS: Record<GameId, Painter> = {
  'game-flag-dash': (ctx, accent) => {
    ctx.fillStyle = '#b8e6ff';
    ctx.fillRect(0, 0, PREVIEW_W, 28);
    ctx.fillStyle = '#9bd674';
    ctx.fillRect(0, 28, PREVIEW_W, PREVIEW_H - 28);
    // The winding track, sampled along its curve for the flags.
    const track = (t: number): [number, number] => [
      (1 - t) * (1 - t) * 8 + 2 * (1 - t) * t * 96 + t * t * 168,
      (1 - t) * (1 - t) * 84 + 2 * (1 - t) * t * 14 + t * t * 84,
    ];
    ctx.save();
    ctx.setLineDash([6, 5]);
    strokeAt(ctx, '#f4e3b5', 6, () => {
      ctx.moveTo(8, 84);
      ctx.quadraticCurveTo(96, 14, 168, 84);
    });
    ctx.restore();
    standOn(ctx, groundRingTexture(), 88, 92, 34);
    bunting(ctx, accent);
    // Five numbered flags along the track, the chequered finish last.
    for (let i = 0; i < 5; i += 1) {
      const [x, y] = track(0.12 + i * 0.19);
      const flag = flagTexture(i, i === 4);
      const h = 58;
      const top = y - (h * 142) / 150;
      ctx.drawImage(flag, x - (flag.width * h) / flag.height / 2, top, (flag.width * h) / flag.height, h);
    }
  },

  'game-hide-seek': (ctx) => {
    ctx.fillStyle = '#b7e4a0';
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
    bunting(ctx, '#f4a7b9');
    // Hedge and bush to hide behind, the barrel in the middle.
    standOn(ctx, propTexture('hedge'), 26, 86, 46);
    standOn(ctx, propTexture('barrel'), 84, 88, 48);
    standOn(ctx, propTexture('bush'), 146, 86, 46);
    // A hider peeks over the bush.
    fillAt(ctx, '#fffdf5', () => ellipse(ctx, 140, 50, 4.5, 5.5));
    fillAt(ctx, '#fffdf5', () => ellipse(ctx, 152, 50, 4.5, 5.5));
    fillAt(ctx, '#3a2a40', () => ellipse(ctx, 141, 51, 2.2, 2.6));
    fillAt(ctx, '#3a2a40', () => ellipse(ctx, 153, 51, 2.2, 2.6));
    petals(ctx, [[14, 74], [40, 80], [120, 82], [168, 76]], '#ff8fa3');
  },

  'game-cow': (ctx, accent) => {
    ctx.fillStyle = '#dff3ff';
    ctx.fillRect(0, 0, PREVIEW_W, 30);
    ctx.fillStyle = '#a9dc8a';
    ctx.fillRect(0, 30, PREVIEW_W, PREVIEW_H - 30);
    petals(ctx, [[14, 40], [28, 70], [160, 44], [18, 88], [164, 84]], '#ffb3c7');
    fillAt(ctx, 'rgba(40, 60, 30, 0.22)', () => ellipse(ctx, 76, 93, 60, 5));
    standOn(ctx, cowTexture(false), 76, 95, 84);
    standOn(ctx, bucketTexture(), 152, 95, 30);
    bunting(ctx, accent);
  },

  'game-splash': (ctx, accent) => {
    const water = ctx.createLinearGradient(0, 0, 0, PREVIEW_H);
    water.addColorStop(0, '#8fe6f5');
    water.addColorStop(1, '#2a9ccf');
    ctx.fillStyle = water;
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
    // Tiled pool edge.
    strokeAt(ctx, '#f1e2bd', 6, () => rr(ctx, 3, 3, PREVIEW_W - 6, PREVIEW_H - 6, 8));
    // Wave ripples.
    for (const [x, y] of [[30, 20], [120, 60], [150, 22], [60, 78]] as const) {
      strokeAt(ctx, 'rgba(255, 255, 255, 0.7)', 2, () => {
        ctx.moveTo(x - 10, y);
        ctx.quadraticCurveTo(x, y - 4, x + 10, y);
      });
    }
    bunting(ctx, accent);
    const buoy = buoyTexture(false);
    const doneBuoy = buoyTexture(true);
    standOn(ctx, buoy, 34, 60, 36);
    standOn(ctx, doneBuoy, 88, 46, 34);
    standOn(ctx, buoy, 142, 74, 36);
    standOn(ctx, buoy, 66, 90, 30);
  },

  'game-stars': (ctx, accent) => {
    const sky = ctx.createLinearGradient(0, 0, 0, PREVIEW_H);
    sky.addColorStop(0, '#2b2358');
    sky.addColorStop(1, '#6b5a9c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
    bunting(ctx, accent);
    // Plaza the stars land on.
    fillAt(ctx, '#8c7aa8', () => ellipse(ctx, 88, 84, 72, 14));
    standOn(ctx, landingRingTexture(), 88, 90, 38);
    const star = starTexture();
    for (const [x, y, h] of [[24, 34, 22], [82, 24, 26], [140, 40, 22], [60, 60, 18], [118, 62, 20]] as const) {
      standOn(ctx, star, x, y + h, h);
    }
  },

  'game-football': (ctx, accent) => {
    // The pitch is 1600x980; cover the window and centre the spot.
    const scale = Math.max(PREVIEW_W / 1600, PREVIEW_H / 980);
    ctx.save();
    ctx.translate((PREVIEW_W - 1600 * scale) / 2, (PREVIEW_H - 980 * scale) / 2);
    ctx.scale(scale, scale);
    paintPitch(ctx);
    ctx.restore();
    bunting(ctx, accent);
    fillAt(ctx, 'rgba(40, 60, 30, 0.25)', () => ellipse(ctx, 88, 58, 9, 3));
    standOn(ctx, footballTexture(), 88, 60, 20);
  },
};

/** Paints the game's window, clipped to its own box. */
export function paintBoothPreview(ctx: Ctx, id: GameId, accent: string): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, PREVIEW_W, PREVIEW_H);
  ctx.clip();
  PREVIEWS[id](ctx, accent);
  ctx.restore();
}

/** A larger, crisp copy of a booth's window for the guide card. */
export function boothPreviewCanvas(id: GameId, accent: string, scale = 3): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(PREVIEW_W * scale, PREVIEW_H * scale);
  ctx.scale(scale, scale);
  paintBoothPreview(ctx, id, accent);
  return canvas;
}
