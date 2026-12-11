// Booth set pieces. Each game stands in the park as a little raised diorama of
// the game itself: the room's real sprites at full size on a round island,
// dressed with fences, bunting and flowers. There is no counter, awning or
// window; the bottom centre of the canvas sits on the booth's (x, y).

import { canvasOf, dropShadow, ellipse, fillAt, mulberry32, rr, strokeAt, type Ctx } from '../art';
import { BOOTH_H, BOOTH_W, type GameBoothDef, type GameId } from './booths';
import { bucketTexture, cowTexture } from '../rooms/milk';
import { flagTexture, groundRingTexture } from '../rooms/flagdash';
import { buoyTexture } from '../rooms/splash';
import { landingRingTexture, starTexture } from '../rooms/starcatch';
import { footballTexture } from '../rooms/football';
import { propTexture } from '../rooms/hideseek';

const CX = BOOTH_W / 2;
/** Centre and radii of the round island the set piece stands on. */
const CY = 200;
const RX = 124;
const RY = 46;

/** Draws a sprite so its bottom edge sits on `bottom`, scaled to `h` tall. */
function standOn(ctx: Ctx, src: HTMLCanvasElement, cx: number, bottom: number, h: number, shadow = true): void {
  const w = (src.width * h) / src.height;
  if (shadow) dropShadow(ctx, cx, bottom - 1, w * 0.4, h * 0.07, 0.2);
  ctx.drawImage(src, cx - w / 2, bottom - h, w, h);
}

/** A raised round island: soft shadow, the plinth edge, then the top. */
function island(ctx: Ctx, top: string | CanvasGradient, edge: string, rx = RX, ry = RY): void {
  fillAt(ctx, 'rgba(40, 30, 50, 0.22)', () => ellipse(ctx, CX + 6, CY + 22, rx + 6, ry + 2));
  fillAt(ctx, edge, () => ellipse(ctx, CX, CY + 12, rx, ry));
  fillAt(ctx, top, () => ellipse(ctx, CX, CY, rx, ry));
}

function petals(ctx: Ctx, points: Array<[number, number]>, colours: string[]): void {
  points.forEach(([x, y], i) => {
    fillAt(ctx, colours[i % colours.length], () => ellipse(ctx, x, y, 3.2, 3.2));
    fillAt(ctx, '#fff3b0', () => ellipse(ctx, x, y, 1.2, 1.2));
  });
}

/** Bunting strung from (x0, y0) to (x1, y0), sagging by `sag`. */
function bunting(ctx: Ctx, x0: number, x1: number, y0: number, sag: number, accent: string, count = 9): void {
  strokeAt(ctx, 'rgba(60, 40, 30, 0.5)', 1.5, () => {
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, y0 + sag * 2, x1, y0);
  });
  const colours = [accent, '#ffd65e', '#8dd5c7', '#f4a7b9'];
  for (let i = 0; i < count; i += 1) {
    const t = (i + 0.5) / count;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + sag * 4 * t * (1 - t);
    fillAt(ctx, colours[i % colours.length], () => {
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x + 6, y);
      ctx.lineTo(x, y + 11);
      ctx.closePath();
    });
  }
}

/** Point on the island's ellipse at angle `t` (in units of pi), inset by `inset`. */
function onRing(t: number, rx = RX, ry = RY): [number, number] {
  return [CX + rx * Math.cos(t * Math.PI), CY + ry * Math.sin(t * Math.PI)];
}

function paintCow(ctx: Ctx, accent: string): void {
  island(ctx, '#a9dc8a', '#6f9e5c');
  // A wooden rail fence along the back of the pen.
  for (const x of [44, 92, 140, 188, 236]) {
    fillAt(ctx, '#c99a68', () => rr(ctx, x - 4, 128, 8, 46, 3));
  }
  strokeAt(ctx, '#d7aa76', 6, () => {
    ctx.moveTo(40, 144);
    ctx.lineTo(240, 144);
    ctx.moveTo(40, 160);
    ctx.lineTo(240, 160);
  });
  bunting(ctx, 40, 240, 128, 8, accent, 11);
  petals(ctx, [[34, 196], [58, 214], [250, 200], [240, 222], [84, 236], [196, 240], [26, 232]], ['#ffb3c7', '#ffd65e', '#fff3b0']);
  // Hay bale and the bucket beside Milly.
  standOn(ctx, bucketTexture(), 222, 238, 50);
  fillAt(ctx, '#e6c26a', () => rr(ctx, 16, 222, 38, 26, 6));
  strokeAt(ctx, '#b8913f', 2, () => {
    ctx.moveTo(22, 228);
    ctx.lineTo(48, 228);
    ctx.moveTo(22, 240);
    ctx.lineTo(48, 240);
  });
  standOn(ctx, cowTexture(false), 128, 236, 112);
}

function paintFlagDash(ctx: Ctx, accent: string): void {
  // The running track: a dirt ring around a grass infield, chalked lane.
  island(ctx, '#e3b97f', '#a77d4f');
  fillAt(ctx, '#9bd674', () => ellipse(ctx, CX, CY, 84, 26));
  strokeAt(ctx, 'rgba(255, 255, 255, 0.9)', 2.5, () => {
    ctx.save();
    ctx.setLineDash([8, 6]);
    ellipse(ctx, CX, CY, 104, 38);
    ctx.stroke();
    ctx.restore();
  });
  // Grandstand at the back of the track.
  fillAt(ctx, '#8a6a52', () => rr(ctx, 66, 104, 148, 46, 6));
  const rand = mulberry32(7);
  const crowd = ['#ffd65e', '#8dd5c7', '#f4a7b9', '#fff6e2', accent];
  for (let row = 0; row < 3; row += 1) {
    for (let x = 76; x < 206; x += 9) {
      fillAt(ctx, crowd[Math.floor(rand() * crowd.length)], () => ellipse(ctx, x + rand() * 3, 116 + row * 12, 3.4, 3.4));
    }
  }
  fillAt(ctx, accent, () => rr(ctx, 58, 92, 164, 14, 4));

  // Five flags around the track; the chequered finish is the last one.
  const spots: Array<[number, number]> = [
    onRing(0.12, 104, 38),
    onRing(0.4, 104, 38),
    onRing(0.8, 104, 38),
    onRing(1.2, 104, 38),
    onRing(1.5, 104, 38),
  ];
  // Glowing ring on the next flag.
  standOn(ctx, groundRingTexture(), spots[0][0], spots[0][1] + 6, 34, false);
  spots.forEach(([x, y], i) => {
    const flag = flagTexture(i, i === 4);
    const h = 78;
    standOn(ctx, flag, x, y + 4, h);
  });
}

function paintHideSeek(ctx: Ctx): void {
  island(ctx, '#b7e4a0', '#7aa86c');
  // A peeking friend behind the middle hedge: the hair and face show above it.
  fillAt(ctx, '#7c5cd6', () => ellipse(ctx, 140, 80, 14, 9));
  fillAt(ctx, '#f6c9a0', () => ellipse(ctx, 140, 88, 12, 9));
  standOn(ctx, propTexture('hedge'), 44, 170, 80);
  standOn(ctx, propTexture('hedge'), 140, 170, 80);
  fillAt(ctx, '#fffdf5', () => ellipse(ctx, 135, 84, 4, 5));
  fillAt(ctx, '#fffdf5', () => ellipse(ctx, 146, 84, 4, 5));
  fillAt(ctx, '#3a2a40', () => ellipse(ctx, 136, 85, 2, 2.5));
  fillAt(ctx, '#3a2a40', () => ellipse(ctx, 147, 85, 2, 2.5));
  standOn(ctx, propTexture('hedge'), 236, 170, 80);
  standOn(ctx, propTexture('bush'), 64, 232, 44);
  standOn(ctx, propTexture('well'), 140, 236, 70);
  standOn(ctx, propTexture('barrel'), 210, 232, 52);
  petals(ctx, [[30, 206], [248, 206], [96, 252], [186, 252]], ['#ff8fa3', '#fff3b0']);
}

function paintSplash(ctx: Ctx): void {
  // Pool water, tiled rim, ripples and lane line.
  const water = ctx.createLinearGradient(0, CY - RY, 0, CY + RY);
  water.addColorStop(0, '#8fe6f5');
  water.addColorStop(1, '#2a9ccf');
  island(ctx, water, '#e8d29e');
  strokeAt(ctx, '#f1e2bd', 7, () => ellipse(ctx, CX, CY, RX - 6, RY - 4));
  for (const [x, y] of [[62, 180], [206, 186], [150, 212], [102, 224]] as const) {
    strokeAt(ctx, 'rgba(255, 255, 255, 0.75)', 2, () => {
      ctx.moveTo(x - 12, y);
      ctx.quadraticCurveTo(x, y - 5, x + 12, y);
    });
  }
  strokeAt(ctx, 'rgba(255, 255, 255, 0.55)', 2, () => {
    ctx.save();
    ctx.setLineDash([10, 8]);
    ellipse(ctx, CX, CY, 78, 26);
    ctx.stroke();
    ctx.restore();
  });
  // Buoys ring the course; the finished one is green.
  const buoys: Array<[number, number, boolean]> = [
    [62, 186, false],
    [110, 166, true],
    [196, 170, false],
    [232, 204, false],
    [146, 232, false],
  ];
  for (const [x, y, done] of buoys) standOn(ctx, buoyTexture(done), x, y, 44);
}

function paintStars(ctx: Ctx): void {
  // Moonlit plaza, paved in a few lines.
  island(ctx, '#4b3f7a', '#2b2358');
  strokeAt(ctx, 'rgba(120, 104, 170, 0.5)', 2, () => {
    ctx.moveTo(CX - RX + 20, CY - 4);
    ctx.lineTo(CX + RX - 20, CY - 4);
    ctx.moveTo(CX - 40, CY - RY + 12);
    ctx.lineTo(CX - 52, CY + RY - 12);
    ctx.moveTo(CX + 40, CY - RY + 12);
    ctx.lineTo(CX + 52, CY + RY - 12);
  });
  // Lamp posts with a warm glow.
  for (const x of [36, 244]) {
    const glow = ctx.createRadialGradient(x, 112, 4, x, 112, 46);
    glow.addColorStop(0, 'rgba(255, 233, 168, 0.55)');
    glow.addColorStop(1, 'rgba(255, 233, 168, 0)');
    fillAt(ctx, glow, () => ellipse(ctx, x, 112, 46, 46));
    fillAt(ctx, '#3a3350', () => rr(ctx, x - 2.5, 112, 5, 104, 2));
    fillAt(ctx, '#fff3b0', () => ellipse(ctx, x, 112, 6, 6));
  }
  // Stars falling towards the ring, each with its shadow on the ground.
  const star = starTexture();
  for (const [x, shadowY, h] of [[76, 178, 36], [144, 152, 32], [204, 190, 34]] as const) {
    fillAt(ctx, 'rgba(20, 12, 40, 0.3)', () => ellipse(ctx, x, shadowY, 12, 4));
    standOn(ctx, star, x, shadowY - 26, h, false);
  }
  standOn(ctx, landingRingTexture(), CX, 238, 56, false);
}

function paintFootball(ctx: Ctx, accent: string): void {
  // The pitch: chalk border, halfway line and centre circle.
  island(ctx, '#8fd17f', '#5f9a5a');
  strokeAt(ctx, 'rgba(255, 252, 238, 0.9)', 2, () => ellipse(ctx, CX, CY, RX - 14, RY - 6));
  strokeAt(ctx, 'rgba(255, 252, 238, 0.9)', 2, () => {
    ctx.moveTo(CX, CY - RY + 6);
    ctx.lineTo(CX, CY + RY - 6);
  });
  strokeAt(ctx, 'rgba(255, 252, 238, 0.9)', 2, () => ellipse(ctx, CX, CY, 22, 8));
  // The goal at the back, with a net.
  fillAt(ctx, 'rgba(255, 255, 255, 0.18)', () => ctx.fillRect(116, 124, 48, 36));
  strokeAt(ctx, 'rgba(255, 255, 255, 0.45)', 1, () => {
    for (let x = 124; x < 164; x += 8) {
      ctx.moveTo(x, 124);
      ctx.lineTo(x, 160);
    }
    for (let y = 132; y < 160; y += 8) {
      ctx.moveTo(116, y);
      ctx.lineTo(164, y);
    }
  });
  strokeAt(ctx, '#fffdf5', 4, () => {
    ctx.moveTo(116, 160);
    ctx.lineTo(116, 124);
    ctx.lineTo(164, 124);
    ctx.lineTo(164, 160);
  });
  // Scoreboard on two posts behind the touchline.
  fillAt(ctx, '#2e3553', () => rr(ctx, 196, 104, 60, 26, 4));
  strokeAt(ctx, '#ffd65e', 2, () => rr(ctx, 196, 104, 60, 26, 4));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd65e';
  ctx.font = '800 15px "Baloo 2", "Nunito", system-ui, sans-serif';
  ctx.fillText('0 : 0', 226, 118);
  strokeAt(ctx, '#6b5a4a', 3, () => {
    ctx.moveTo(204, 130);
    ctx.lineTo(204, 150);
    ctx.moveTo(248, 130);
    ctx.lineTo(248, 150);
  });
  // Corner flags at the front corners.
  for (const [x, y] of [[26, 204], [254, 204]] as const) {
    strokeAt(ctx, '#fffdf5', 2.5, () => {
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 40);
    });
    fillAt(ctx, accent, () => {
      ctx.moveTo(x, y - 40);
      ctx.lineTo(x + 14, y - 34);
      ctx.lineTo(x, y - 28);
      ctx.closePath();
    });
  }
  standOn(ctx, footballTexture(), 176, 236, 30);
  petals(ctx, [[60, 226], [96, 240]], ['#fff3b0', '#ffb3c7']);
}

const SCENES: Record<GameId, (ctx: Ctx, accent: string) => void> = {
  'game-cow': paintCow,
  'game-flag-dash': paintFlagDash,
  'game-hide-seek': paintHideSeek,
  'game-splash': paintSplash,
  'game-stars': paintStars,
  'game-football': paintFootball,
};

/** Paints a booth's free-standing game set piece; the bottom centre is its base. */
export function boothTexture(def: GameBoothDef): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(BOOTH_W, BOOTH_H);
  SCENES[def.id](ctx, def.accent);
  return canvas;
}
