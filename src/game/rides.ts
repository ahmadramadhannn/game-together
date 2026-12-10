import Phaser from 'phaser';
import { canvasOf, dropShadow, ellipse, fillAt, mulberry32, rgba, rr, shade, star, strokeAt, type Ctx } from './art';
import { t } from '../i18n';

const INK = '#34263f';
const CREAM = '#fff6e6';
const CORAL = '#ff6b6b';
const SUN = '#ffc857';
const MINT = '#5fd3ad';
const SKY = '#80bfff';
const GRAPE = '#a78bfa';
const STEEL = '#f4ede0';

export const FERRIS = { x: 620, hubY: 700, baseY: 1010, radius: 212 } as const;
export const CAROUSEL = { x: 1960, deckY: 1040, baseY: 1140, rx: 128, ry: 52 } as const;
export const FOUNTAIN = { x: 1300, y: 1000 } as const;

function addCanvas(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, canvas);
}

// ------------------------------------------------------------- ferris ---

function ferrisBaseTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(470, 400);
  const baseY = 390;
  const hubX = 235;
  const hubY = 80;
  dropShadow(ctx, hubX, baseY - 4, 160, 24, 0.2);

  // Boarding deck.
  fillAt(ctx, '#d9b483', () => ellipse(ctx, hubX, baseY - 26, 178, 40));
  fillAt(ctx, '#f2d6a9', () => ellipse(ctx, hubX, baseY - 32, 170, 35));
  fillAt(ctx, '#e6c394', () => rr(ctx, hubX - 170, baseY - 34, 340, 18, 9));
  fillAt(ctx, '#c39a6c', () => rr(ctx, hubX - 182, baseY - 22, 364, 12, 6));
  fillAt(ctx, 'rgba(255,255,255,0.25)', () => rr(ctx, hubX - 160, baseY - 30, 320, 4, 2));
  for (let i = 0; i < 9; i += 1) {
    ctx.fillStyle = 'rgba(120, 82, 52, 0.22)';
    ctx.fillRect(hubX - 170 + i * 40, baseY - 32, 2, 14);
  }

  // A-frame legs.
  for (const side of [-1, 1]) {
    const footX = hubX + side * 110;
    fillAt(ctx, STEEL, () => {
      ctx.moveTo(footX - 15, baseY - 30);
      ctx.lineTo(footX + 15, baseY - 30);
      ctx.lineTo(hubX + 8, hubY + 14);
      ctx.lineTo(hubX - 8, hubY + 14);
      ctx.closePath();
    });
    fillAt(ctx, '#d8cdbb', () => {
      ctx.moveTo(footX + 4, baseY - 30);
      ctx.lineTo(footX + 15, baseY - 30);
      ctx.lineTo(hubX + 8, hubY + 14);
      ctx.lineTo(hubX + 2, hubY + 14);
      ctx.closePath();
    });
    // Cross braces.
    for (let i = 1; i <= 3; i += 1) {
      const t = i / 4;
      const x1 = footX + (hubX - footX) * t;
      const y1 = baseY - 30 + (hubY - baseY + 44) * t;
      const x2 = x1 + side * 18;
      fillAt(ctx, 'rgba(255,255,255,0.5)', () => rr(ctx, Math.min(x1, x2) - 3, y1 - 3, 24, 6, 3));
    }
  }

  // Hub and counterweight.
  fillAt(ctx, '#ffe1a8', () => ellipse(ctx, hubX, hubY, 30, 30));
  fillAt(ctx, '#ffb84d', () => ellipse(ctx, hubX, hubY, 22, 22));
  fillAt(ctx, '#fff3c4', () => ellipse(ctx, hubX - 6, hubY - 7, 9, 8));

  // Little queue garden.
  fillAt(ctx, '#8fcf7e', () => {
    ellipse(ctx, 40, baseY - 10, 26, 9);
    ellipse(ctx, 430, baseY - 10, 26, 9);
  });
  for (const [x, y] of [[30, baseY - 18], [46, baseY - 14], [424, baseY - 14], [440, baseY - 18]] as [number, number][]) {
    fillAt(ctx, '#5aa870', () => ellipse(ctx, x, y, 13, 10));
    fillAt(ctx, '#ff8fa3', () => ellipse(ctx, x - 3, y - 2, 2.4, 2.4));
  }
  return canvas;
}

function ferrisWheelTexture(withLights: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(480, 480);
  const cx = 240;
  const cy = 240;
  const r = FERRIS.radius;

  if (withLights) {
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      const g = ctx.createRadialGradient(x, y, 1, x, y, 16);
      g.addColorStop(0, 'rgba(255, 249, 214, 1)');
      g.addColorStop(0.35, 'rgba(255, 214, 108, 0.75)');
      g.addColorStop(1, 'rgba(255, 200, 90, 0)');
      fillAt(ctx, g, () => ellipse(ctx, x, y, 16, 16));
      fillAt(ctx, '#fff8d6', () => ellipse(ctx, x, y, 3.4, 3.4));
    }
    return canvas;
  }

  strokeAt(ctx, 'rgba(90, 70, 50, 0.2)', 15, () => ellipse(ctx, cx, cy + 6, r, r));
  strokeAt(ctx, STEEL, 13, () => ellipse(ctx, cx, cy, r, r));
  strokeAt(ctx, '#e6d9c3', 5, () => ellipse(ctx, cx, cy, r - 4, r - 4));
  strokeAt(ctx, CORAL, 3, () => ellipse(ctx, cx, cy, r - 12, r - 12));

  // Inner stiffening rings.
  strokeAt(ctx, 'rgba(244, 237, 224, 0.85)', 5, () => ellipse(ctx, cx, cy, r * 0.62, r * 0.62));
  strokeAt(ctx, 'rgba(244, 237, 224, 0.55)', 3, () => ellipse(ctx, cx, cy, r * 0.32, r * 0.32));

  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    strokeAt(ctx, STEEL, 4, () => {
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
    });
    strokeAt(ctx, 'rgba(255,255,255,0.3)', 1.4, () => {
      ctx.moveTo(cx + 3, cy + 3);
      ctx.lineTo(x + 3, y + 3);
    });
    // Zig-zag bracing between spokes.
    const a2 = a + Math.PI / 16;
    const x2 = cx + Math.cos(a2) * r * 0.62;
    const y2 = cy + Math.sin(a2) * r * 0.62;
    strokeAt(ctx, 'rgba(230, 217, 195, 0.65)', 2, () => {
      ctx.moveTo(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62);
      ctx.lineTo(x2, y2);
    });
  }

  fillAt(ctx, '#e9dfcb', () => ellipse(ctx, cx, cy, 38, 38));
  fillAt(ctx, SUN, () => star(ctx, cx, cy, 26, 8, 0.55));
  fillAt(ctx, '#fff3c4', () => ellipse(ctx, cx - 6, cy - 6, 10, 10));
  return canvas;
}

function gondolaTexture(variant: number): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(58, 74);
  const cols = [CORAL, SUN, MINT, SKY, GRAPE, '#ff9fb4'];
  const c = cols[variant % cols.length];
  // Hanger.
  strokeAt(ctx, '#6d5a4a', 3, () => {
    ctx.moveTo(29, 0);
    ctx.lineTo(29, 14);
  });
  fillAt(ctx, '#6d5a4a', () => rr(ctx, 15, 12, 28, 4, 2));
  // Roof.
  fillAt(ctx, c, () => {
    ctx.moveTo(6, 24);
    ctx.quadraticCurveTo(29, 8, 52, 24);
    ctx.lineTo(49, 30);
    ctx.quadraticCurveTo(29, 18, 9, 30);
    ctx.closePath();
  });
  fillAt(ctx, shade(c, -30), () => {
    ctx.moveTo(9, 30);
    ctx.quadraticCurveTo(29, 18, 49, 30);
    ctx.lineTo(49, 34);
    ctx.quadraticCurveTo(29, 24, 9, 34);
    ctx.closePath();
  });
  // Cabin.
  fillAt(ctx, '#fff6e6', () => rr(ctx, 10, 28, 38, 34, 8));
  fillAt(ctx, c, () => rr(ctx, 12, 30, 34, 10, 5));
  fillAt(ctx, '#7ec7e8', () => rr(ctx, 15, 40, 28, 15, 5));
  fillAt(ctx, rgba('#ffffff', 0.45), () => rr(ctx, 17, 42, 10, 5, 2.5));
  fillAt(ctx, '#e8cfae', () => rr(ctx, 10, 58, 38, 7, 3));
  // Passengers.
  fillAt(ctx, '#ffd2b3', () => {
    ellipse(ctx, 22, 52, 5, 5);
    ellipse(ctx, 36, 52, 5, 5);
  });
  fillAt(ctx, '#5b4a63', () => {
    ellipse(ctx, 22, 48.5, 5, 3.4);
    ellipse(ctx, 36, 48.5, 5, 3.4);
  });
  fillAt(ctx, '#ff9fb4', () => ellipse(ctx, 36, 51, 1.6, 1.2));
  return canvas;
}

/**
 * The front panel of a gondola cabin, drawn on its own layer so a rider can
 * be tucked *behind* it: cabin back and roof below the visitor, this panel
 * over their legs — the visitor reads as sitting inside, not on top of.
 * Transparent above the window line, in the exact gondola frame.
 */
function gondolaFrontTexture(variant: number): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(58, 74);
  const cols = [CORAL, SUN, MINT, SKY, GRAPE, '#ff9fb4'];
  const c = cols[variant % cols.length];
  // Lower cabin front (below the window the rider sits behind).
  fillAt(ctx, '#fff6e6', () => rr(ctx, 10, 46, 38, 17, 6));
  fillAt(ctx, shade(c, -12), () => rr(ctx, 10, 46, 38, 5, 2.5));
  fillAt(ctx, 'rgba(255,255,255,0.35)', () => rr(ctx, 14, 52, 30, 3, 1.5));
  // Floor strip, matching the base gondola texture.
  fillAt(ctx, '#e8cfae', () => rr(ctx, 10, 58, 38, 7, 3));
  return canvas;
}

// ----------------------------------------------------------- carousel ---

function carouselBaseTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(470, 250);
  const cx = 235;
  const baseY = 238;
  dropShadow(ctx, cx, baseY - 6, 190, 22, 0.2);

  fillAt(ctx, '#c39a6c', () => ellipse(ctx, cx, baseY - 20, 200, 30));
  fillAt(ctx, '#f0d3a5', () => ellipse(ctx, cx, baseY - 28, 194, 27));
  fillAt(ctx, '#e3c094', () => rr(ctx, cx - 196, baseY - 36, 392, 18, 9));

  fillAt(ctx, '#c9e4d0', () => rr(ctx, cx - 176, baseY - 108, 352, 80, 10));
  fillAt(ctx, '#a8d9bd', () => rr(ctx, cx - 176, baseY - 40, 352, 14, 7));
  for (let i = 0; i < 10; i += 1) {
    fillAt(ctx, i % 2 === 0 ? '#fff6e6' : '#ff9b8b', () => {
      const x = cx - 176 + i * 35.2;
      ctx.moveTo(x, baseY - 108);
      ctx.lineTo(x + 35.2, baseY - 108);
      ctx.lineTo(x + 35.2, baseY - 34);
      ctx.lineTo(x, baseY - 34);
      ctx.closePath();
    });
  }
  fillAt(ctx, 'rgba(255,255,255,0.3)', () => rr(ctx, cx - 176, baseY - 104, 352, 8, 4));

  // Deck.
  fillAt(ctx, '#f6dfb8', () => ellipse(ctx, cx, baseY - 108, 178, 34));
  fillAt(ctx, '#e8c99a', () => ellipse(ctx, cx, baseY - 105, 166, 28));
  fillAt(ctx, 'rgba(180, 135, 93, 0.25)', () => ellipse(ctx, cx, baseY - 104, 120, 19));
  // Center pole.
  fillAt(ctx, '#ffd98a', () => rr(ctx, cx - 8, baseY - 200, 16, 96, 6));
  fillAt(ctx, '#f0b95b', () => rr(ctx, cx + 2, baseY - 198, 5, 92, 2));
  // Queued friends waiting at the front rail.
  for (let i = 0; i < 12; i += 1) {
    const x = cx - 186 + i * 34;
    ctx.fillStyle = '#fff6e6';
    ctx.beginPath();
    ctx.arc(x, baseY - 24, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(52,38,63,0.25)';
    ctx.beginPath();
    ctx.arc(x, baseY - 24, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

function carouselCanopyTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(440, 210);
  const cx = 220;
  const apex = 20;
  const brim = 150;
  const rx = 202;
  const ry = 44;

  fillAt(ctx, '#ff9b8b', () => {
    ctx.moveTo(cx, apex);
    ctx.quadraticCurveTo(cx + rx * 0.6, brim - 40, cx + rx, brim);
    ctx.quadraticCurveTo(cx, brim + ry, cx - rx, brim);
    ctx.quadraticCurveTo(cx - rx * 0.6, brim - 40, cx, apex);
    ctx.closePath();
  });
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, apex);
  ctx.quadraticCurveTo(cx + rx * 0.6, brim - 40, cx + rx, brim);
  ctx.quadraticCurveTo(cx, brim + ry, cx - rx, brim);
  ctx.quadraticCurveTo(cx - rx * 0.6, brim - 40, cx, apex);
  ctx.closePath();
  ctx.clip();
  const cols = [CREAM, CORAL, SUN, MINT, SKY, GRAPE];
  for (let i = 0; i < 16; i += 1) {
    ctx.fillStyle = cols[i % cols.length];
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(cx, apex - 4);
    ctx.lineTo(cx + (i - 8) * 32, brim + ry + 8);
    ctx.lineTo(cx + (i - 7) * 32, brim + ry + 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Shade under the canopy.
  const shadeGrad = ctx.createLinearGradient(0, brim - 30, 0, brim + 30);
  shadeGrad.addColorStop(0, 'rgba(90, 50, 70, 0)');
  shadeGrad.addColorStop(1, 'rgba(90, 50, 70, 0.25)');
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(0, brim - 30, 440, 70);
  ctx.restore();

  // Scalloped fringe.
  for (let i = 0; i < 18; i += 1) {
    const a = Math.PI - (i / 17) * Math.PI;
    const x = cx + Math.cos(a) * rx;
    const y = brim + Math.sin(a) * ry * 0.55;
    fillAt(ctx, i % 2 ? CREAM : '#ffd3a1', () => ellipse(ctx, x, y, 12, 9));
    fillAt(ctx, i % 2 ? CORAL : SUN, () => ellipse(ctx, x, y + 4, 3, 3));
  }

  // Finial flag.
  fillAt(ctx, '#f0b95b', () => ellipse(ctx, cx, apex - 4, 11, 11));
  fillAt(ctx, '#ffd98a', () => star(ctx, cx, apex - 4, 9, 6, 0.5));
  strokeAt(ctx, '#8a6748', 3, () => {
    ctx.moveTo(cx, apex - 14);
    ctx.lineTo(cx, apex - 48);
  });
  fillAt(ctx, CORAL, () => {
    ctx.moveTo(cx + 1, apex - 48);
    ctx.quadraticCurveTo(cx + 34, apex - 44, cx + 40, apex - 32);
    ctx.quadraticCurveTo(cx + 26, apex - 26, cx + 1, apex - 26);
    ctx.closePath();
  });
  fillAt(ctx, '#ffffff', () => star(ctx, cx + 20, apex - 36, 5, 5, 0.5));
  return canvas;
}

function horseTexture(variant: number): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(70, 96);
  const cols = [CREAM, '#ffe4ee', '#e8dcff', '#dcf3e8'];
  const body = cols[variant % cols.length];
  const mane = [CORAL, SUN, GRAPE, MINT][variant % 4];
  // Pole.
  fillAt(ctx, '#f0b95b', () => rr(ctx, 32, 0, 6, 96, 3));
  fillAt(ctx, '#ffe3a3', () => rr(ctx, 33.5, 2, 2, 90, 1));
  // Legs.
  fillAt(ctx, shade(body, -26), () => {
    rr(ctx, 18, 70, 7, 18, 3);
    rr(ctx, 40, 70, 7, 18, 3);
    rr(ctx, 24, 66, 7, 16, 3);
    rr(ctx, 46, 66, 7, 16, 3);
  });
  fillAt(ctx, '#d9a066', () => {
    rr(ctx, 16, 84, 11, 5, 2);
    rr(ctx, 38, 84, 11, 5, 2);
  });
  // Body and neck.
  fillAt(ctx, body, () => {
    ellipse(ctx, 35, 54, 25, 19);
    ctx.moveTo(45, 42);
    ctx.quadraticCurveTo(56, 28, 54, 18);
    ctx.lineTo(44, 16);
    ctx.quadraticCurveTo(42, 32, 32, 40);
    ctx.closePath();
  });
  fillAt(ctx, shade(body, -18), () => ellipse(ctx, 38, 60, 15, 10));
  // Head.
  fillAt(ctx, body, () => {
    ellipse(ctx, 51, 17, 12, 9, -0.3);
  });
  fillAt(ctx, shade(body, -14), () => ellipse(ctx, 55, 20, 8, 4, -0.2));
  fillAt(ctx, INK, () => ellipse(ctx, 55, 16, 1.8, 2.2));
  fillAt(ctx, '#fff6e6', () => ellipse(ctx, 47, 14, 1.4, 1.4));
  // Ears.
  fillAt(ctx, body, () => {
    ctx.moveTo(44, 10);
    ctx.lineTo(48, 1);
    ctx.lineTo(50, 11);
    ctx.closePath();
  });
  // Mane.
  fillAt(ctx, mane, () => {
    ctx.moveTo(44, 15);
    ctx.quadraticCurveTo(36, 28, 34, 40);
    ctx.quadraticCurveTo(40, 30, 46, 22);
    ctx.closePath();
  });
  fillAt(ctx, '#d9a066', () => {
    ctx.beginPath();
    ctx.arc(35, 88, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(57, 88, 2.6, 0, Math.PI * 2);
    ctx.fill();
  });
  // Saddle.
  fillAt(ctx, mane, () => ellipse(ctx, 34, 44, 18, 6));
  fillAt(ctx, '#ffe3a3', () => ellipse(ctx, 34, 42, 5, 2));
  return canvas;
}

// ------------------------------------------------------------ coaster ---

const TRACK_POINTS: [number, number][] = [
  [40, 300], [180, 180], [330, 120], [480, 220], [600, 330], [780, 360],
  [920, 260], [1060, 150], [1210, 130], [1360, 230], [1500, 320],
  [1660, 300], [1800, 210], [1960, 140], [2120, 180],
];

export const COASTER_ORIGIN = { x: 200, y: 180 } as const;
/** Where the front car rests when the train is stopped at the station. */
export const COASTER_STATION = { x: 1860, y: 480 } as const;

function coasterTrackTexture(spline: Phaser.Curves.Spline): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(2200, 440);
  const pts = spline.getPoints(260);
  // Supports.
  for (let i = 0; i < pts.length; i += 14) {
    const p = pts[i];
    const h = 440 - 12 - p.y;
    if (h < 20) continue;
    fillAt(ctx, 'rgba(120, 95, 75, 0.35)', () => rr(ctx, p.x - 2, p.y + 6, 4, h, 2));
    fillAt(ctx, 'rgba(200, 180, 155, 0.8)', () => rr(ctx, p.x - 3, p.y + 6, 3, h, 1.5));
    if (i % 28 === 0) {
      fillAt(ctx, '#b8a690', () => rr(ctx, p.x - 10, 428, 20, 8, 3));
    }
  }
  // Ties.
  for (let i = 0; i < pts.length; i += 3) {
    const p = pts[i];
    const q = pts[Math.min(i + 1, pts.length - 1)];
    const ang = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(232, 216, 186, 0.9)';
    ctx.fillRect(-7, -2, 14, 4);
    ctx.restore();
  }
  // Track.
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.strokeStyle = '#f6ead3';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = CORAL;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Station building front, tucked under the track where it dips low:
  // platform deck just under the rails, striped awning, and the name board
  // on the facade (never in the cars' path).
  fillAt(ctx, '#e8d3ae', () => rr(ctx, 1540, 306, 360, 14, 6));
  fillAt(ctx, '#c9a97a', () => rr(ctx, 1540, 320, 360, 12, 5));
  fillAt(ctx, '#fff3da', () => rr(ctx, 1560, 332, 320, 94, 8));
  for (let i = 0; i < 14; i += 1) {
    fillAt(ctx, i % 2 ? CREAM : '#ff9b8b', () => {
      const x = 1566 + i * 22;
      ctx.moveTo(x, 396);
      ctx.lineTo(x + 22, 396);
      ctx.lineTo(x + 17, 366);
      ctx.lineTo(x + 5, 366);
      ctx.closePath();
    });
  }
  fillAt(ctx, '#ff9b8b', () => rr(ctx, 1560, 362, 320, 6, 3));
  fillAt(ctx, '#fff6e6', () => rr(ctx, 1636, 400, 168, 26, 10));
  ctx.fillStyle = INK;
  ctx.font = '800 16px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t('SKYLINE RUN'), 1720, 414);
  return canvas;
}

/**
 * The boarding stairs: a plank ramp in park (top-down) space running from
 * the ride gate south of the fence up through the fence gap to the elevated
 * station platform. Drawn flat like a path, so visitors walking up it read
 * as climbing to the platform.
 */
function coasterRampTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(130, 250);
  // Planked steps.
  for (let y = 6; y < 244; y += 13) {
    fillAt(ctx, (y / 13) % 2 === 0 ? '#dcb98a' : '#cda771', () => rr(ctx, 16, y, 98, 12, 3));
    fillAt(ctx, 'rgba(120,82,52,0.28)', () => rr(ctx, 16, y + 10, 98, 2.5, 1));
  }
  // Stringers and handrails.
  fillAt(ctx, '#a87f52', () => {
    rr(ctx, 6, 2, 10, 246, 4);
    rr(ctx, 114, 2, 10, 246, 4);
  });
  fillAt(ctx, '#8a6748', () => {
    rr(ctx, 20, 2, 4, 246, 2);
    rr(ctx, 106, 2, 4, 246, 2);
  });
  fillAt(ctx, 'rgba(255,255,255,0.35)', () => {
    rr(ctx, 8, 4, 3, 242, 1.5);
    rr(ctx, 116, 4, 3, 242, 1.5);
  });
  // Newel posts top and bottom.
  for (const y of [2, 238]) {
    fillAt(ctx, '#8a6748', () => {
      rr(ctx, 2, y, 14, 12, 3);
      rr(ctx, 114, y, 14, 12, 3);
    });
    fillAt(ctx, '#ffc857', () => {
      ellipse(ctx, 9, y + 6, 4, 4);
      ellipse(ctx, 121, y + 6, 4, 4);
    });
  }
  return canvas;
}

function cartTexture(variant: number): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(56, 40);
  const cols = [CORAL, SUN, MINT, SKY, GRAPE];
  const c = cols[variant % cols.length];
  fillAt(ctx, '#3f2f4c', () => {
    ellipse(ctx, 15, 34, 7, 5);
    ellipse(ctx, 41, 34, 7, 5);
  });
  fillAt(ctx, '#8a7695', () => {
    ellipse(ctx, 15, 33, 4, 3);
    ellipse(ctx, 41, 33, 4, 3);
  });
  fillAt(ctx, c, () => rr(ctx, 5, 12, 46, 20, 8));
  fillAt(ctx, shade(c, 26), () => rr(ctx, 8, 14, 40, 6, 4));
  fillAt(ctx, '#5b4a63', () => rr(ctx, 10, 6, 36, 12, 5));
  fillAt(ctx, '#fff6e6', () => rr(ctx, 12, 8, 32, 4, 2));
  fillAt(ctx, '#ffd2b3', () => {
    ellipse(ctx, 20, 12, 4.2, 4.2);
    ellipse(ctx, 33, 12, 4.2, 4.2);
  });
  fillAt(ctx, '#5b4a63', () => {
    ellipse(ctx, 20, 9.4, 4.4, 2.6);
    ellipse(ctx, 33, 9.4, 4.4, 2.6);
  });
  fillAt(ctx, '#ffffff', () => {
    ctx.beginPath();
    ctx.arc(20, 12.4, 1, 0, Math.PI * 2);
    ctx.arc(33, 12.4, 1, 0, Math.PI * 2);
    ctx.fill();
  });
  fillAt(ctx, INK, () => rr(ctx, 49, 16, 4, 10, 2));
  return canvas;
}

// ----------------------------------------------------------- fountain ---

function fountainTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(380, 230);
  const cx = 190;
  const baseY = 218;
  dropShadow(ctx, cx, baseY - 10, 168, 24, 0.2);

  // Basin.
  fillAt(ctx, '#d9c4a2', () => ellipse(ctx, cx, baseY - 64, 168, 54));
  fillAt(ctx, '#efe0c4', () => ellipse(ctx, cx, baseY - 72, 168, 50));
  fillAt(ctx, 'rgba(255,255,255,0.4)', () => ellipse(ctx, cx, baseY - 82, 154, 38));
  fillAt(ctx, '#6fc0dc', () => ellipse(ctx, cx, baseY - 80, 148, 34));
  fillAt(ctx, '#8ed7ea', () => ellipse(ctx, cx - 24, baseY - 86, 70, 20));
  fillAt(ctx, 'rgba(255,255,255,0.5)', () => ellipse(ctx, cx - 55, baseY - 92, 30, 7, -0.2));
  fillAt(ctx, 'rgba(255,255,255,0.35)', () => ellipse(ctx, cx + 52, baseY - 96, 22, 5, 0.2));

  // Stone rim.
  strokeAt(ctx, '#c9b28d', 6, () => ellipse(ctx, cx, baseY - 72, 162, 46));

  // Pedestal.
  fillAt(ctx, '#efe0c4', () => rr(ctx, cx - 20, baseY - 118, 40, 44, 8));
  fillAt(ctx, '#d9c4a2', () => rr(ctx, cx + 3, baseY - 116, 14, 40, 6));
  fillAt(ctx, '#fff6e6', () => ellipse(ctx, cx, baseY - 120, 48, 12));
  fillAt(ctx, '#e8d3ae', () => ellipse(ctx, cx, baseY - 123, 40, 9));

  // Upper bowl.
  fillAt(ctx, '#f4e6cc', () => {
    ctx.moveTo(cx - 66, baseY - 132);
    ctx.quadraticCurveTo(cx, baseY - 106, cx + 66, baseY - 132);
    ctx.lineTo(cx + 52, baseY - 152);
    ctx.quadraticCurveTo(cx, baseY - 168, cx - 52, baseY - 152);
    ctx.closePath();
  });
  fillAt(ctx, '#d9c4a2', () => ellipse(ctx, cx, baseY - 140, 58, 12));
  fillAt(ctx, '#8ed7ea', () => ellipse(ctx, cx, baseY - 143, 50, 9));
  fillAt(ctx, 'rgba(255,255,255,0.55)', () => ellipse(ctx, cx - 16, baseY - 145, 22, 4));
  fillAt(ctx, '#fff6e6', () => rr(ctx, cx - 9, baseY - 176, 18, 34, 6));

  // Duck statue on top.
  fillAt(ctx, SUN, () => {
    ellipse(ctx, cx, baseY - 186, 20, 14);
    ellipse(ctx, cx + 14, baseY - 198, 11, 10);
  });
  fillAt(ctx, '#ff9b3d', () => ellipse(ctx, cx + 26, baseY - 197, 6, 3));
  fillAt(ctx, INK, () => ellipse(ctx, cx + 17, baseY - 201, 1.8, 2));
  fillAt(ctx, CORAL, () => {
    ctx.moveTo(cx + 12, baseY - 208);
    ctx.lineTo(cx + 18, baseY - 216);
    ctx.lineTo(cx + 22, baseY - 208);
    ctx.closePath();
  });
  fillAt(ctx, '#ffffff', () => {
    ellipse(ctx, cx - 4, baseY - 190, 6, 4, -0.4);
    ellipse(ctx, cx + 2, baseY - 188, 4, 3, -0.2);
  });
  return canvas;
}

// ------------------------------------------------------------- classes ---

export class FerrisWheel {
  /** Gentle perpetual crawl: a gondola reaches the deck every few seconds. */
  private static readonly IDLE_VEL = 0.085;
  /** Speed while carrying a rider (one revolution in ~20 s). */
  private static readonly CRUISE_VEL = 0.32;
  /** Bottom of the wheel, where gondolas meet the boarding deck. */
  private static readonly BOTTOM = Math.PI / 2;

  private readonly scene: Phaser.Scene;
  private wheel: Phaser.GameObjects.Image;
  private lights: Phaser.GameObjects.Image;
  private gondolas: Phaser.GameObjects.Image[] = [];
  /** Front panel worn by the gondola carrying the visitor, if any. */
  private playerPanel: Phaser.GameObjects.Image | null = null;
  private playerGondola = -1;
  private angle = 0;
  /** Current sway (pendulum lag + idle drift) per gondola, in radians. */
  private sways: number[] = [];
  /** Angular velocity in rad/s; eased toward the mode's target each frame. */
  private vel = FerrisWheel.IDLE_VEL;
  private mode: 'idle' | 'align' | 'cruise' | 'stopped' = 'idle';
  /** Gondola being aligned to the bottom (boarding) by requestAlign/Return. */
  private alignGondola = 0;
  /** Fastest approach speed while aligning (-1 = derive from current mode). */
  private alignMaxVel = 0.16;
  private readonly cx = FERRIS.x;
  private readonly cy = FERRIS.hubY;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    addCanvas(scene, 'ferris-base', ferrisBaseTexture());
    addCanvas(scene, 'ferris-wheel', ferrisWheelTexture(false));
    addCanvas(scene, 'ferris-lights', ferrisWheelTexture(true));
    for (let i = 0; i < 6; i += 1) {
      addCanvas(scene, 'ferris-gondola-' + i, gondolaTexture(i));
      addCanvas(scene, 'ferris-gondola-front-' + i, gondolaFrontTexture(i));
    }

    const base = scene.add.image(FERRIS.x, FERRIS.baseY, 'ferris-base').setOrigin(0.5, 390 / 400);
    base.setDepth(FERRIS.baseY);

    this.wheel = scene.add.image(this.cx, this.cy, 'ferris-wheel').setDepth(FERRIS.baseY - 1);
    this.lights = scene.add.image(this.cx, this.cy, 'ferris-lights').setDepth(FERRIS.baseY - 0.5).setAlpha(0.55);

    for (let i = 0; i < 12; i += 1) {
      const g = scene.add.image(0, 0, 'ferris-gondola-' + (i % 6)).setOrigin(0.5, 0.08);
      g.setDepth(FERRIS.baseY + 0.5);
      this.gondolas.push(g);
      this.sways.push(0);
    }
    this.placeGondolas(0);

    scene.tweens.add({
      targets: this.lights,
      alpha: { from: 0.4, to: 1 },
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
  }

  /** Forward (direction-of-travel) angle from gondola i to the bottom. */
  private angleToBottom(i: number): number {
    const a = this.angle + (i / 12) * Math.PI * 2;
    let d = (FerrisWheel.BOTTOM - a) % (Math.PI * 2);
    if (d < 0) d += Math.PI * 2;
    return d;
  }

  /**
   * Roll the wheel to a stop with the next gondola at the boarding deck.
   * Returns that gondola's index — the one the visitor will climb into.
   */
  requestAlign(): number {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < 12; i += 1) {
      const d = this.angleToBottom(i);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    this.alignGondola = best;
    this.alignMaxVel = 0.16;
    this.mode = 'align';
    return best;
  }

  /** Bring gondola i back to the deck and stop there (end of a ride). */
  requestReturn(gondola: number): void {
    this.alignGondola = gondola;
    this.alignMaxVel = FerrisWheel.CRUISE_VEL;
    this.mode = 'align';
  }

  /** Send the wheel around with a rider aboard. */
  depart(): void {
    this.mode = 'cruise';
  }

  /** Back to the gentle perpetual crawl (no rider). */
  resumeIdle(): void {
    this.playerGondola = -1;
    this.playerPanel?.destroy();
    this.playerPanel = null;
    this.mode = 'idle';
  }

  /** True once an align/return has rolled to a stop at the deck. */
  isStoppedAtDeck(): boolean {
    return this.mode === 'stopped';
  }

  /** World position (the rim hanger point) and depth of gondola i. */
  gondolaPos(i: number): { x: number; y: number; depth: number } {
    const g = this.gondolas[i];
    return { x: g.x, y: g.y, depth: g.depth };
  }

  gondolaSway(i: number): number {
    return this.sways[i] ?? 0;
  }

  /**
   * Give gondola i its front panel, so a rider can sit behind it. The panel
   * follows the gondola (position, sway, depth) in `update`.
   */
  setPlayerGondola(i: number): void {
    this.playerGondola = i;
    this.playerPanel?.destroy();
    this.playerPanel = this.scene.add
      .image(0, 0, 'ferris-gondola-front-' + (i % 6))
      .setOrigin(0.5, 0.08)
      .setVisible(false);
  }

  clearPlayerGondola(): void {
    this.playerGondola = -1;
    this.playerPanel?.destroy();
    this.playerPanel = null;
  }

  private placeGondolas(time: number): void {
    const r = FERRIS.radius;
    this.gondolas.forEach((g, i) => {
      const a = this.angle + (i / 12) * Math.PI * 2;
      // Pendulum sway: cabins trail the wheel's motion and drift idly.
      const sway = Math.sin(time * 0.0011 + i * 1.7) * 0.035 - this.vel * 0.3;
      this.sways[i] = sway;
      g.setPosition(this.cx + Math.cos(a) * r, this.cy + Math.sin(a) * r);
      g.setRotation(sway);
      g.setDepth(FERRIS.baseY + (Math.sin(a) > 0 ? 0.4 : 0.6));
    });
    if (this.playerPanel && this.playerGondola >= 0) {
      const g = this.gondolas[this.playerGondola];
      if (g) {
        this.playerPanel.setVisible(true);
        this.playerPanel.setPosition(g.x, g.y);
        this.playerPanel.setRotation(g.rotation);
        this.playerPanel.setDepth(g.depth + 0.3);
      }
    }
  }

  update(delta: number, time: number): void {
    const dt = Math.min(delta, 50) / 1000;
    let targetVel: number;
    if (this.mode === 'cruise') targetVel = FerrisWheel.CRUISE_VEL;
    else if (this.mode === 'stopped') targetVel = 0;
    else if (this.mode === 'align') {
      const remaining = this.angleToBottom(this.alignGondola);
      // Ease in, but keep a minimum crawl speed near the deck so the
      // approach never tails off exponentially just short of the stop.
      targetVel = remaining > 0.09 ? Math.min(this.alignMaxVel, remaining * 0.6) : Math.min(this.alignMaxVel, 0.1);
    } else targetVel = FerrisWheel.IDLE_VEL;

    // Ease the velocity (brake harder than we accelerate when aligning).
    const rate = this.mode === 'align' && targetVel < this.vel ? 2.2 : 1.1;
    this.vel += (targetVel - this.vel) * Math.min(1, dt * rate);
    this.angle += this.vel * dt;

    if (this.mode === 'align') {
      const remaining = this.angleToBottom(this.alignGondola);
      if (remaining < 0.014 || remaining > Math.PI * 2 - 0.014) {
        // Snap the last fraction of a degree onto the deck stop.
        this.angle = FerrisWheel.BOTTOM - (this.alignGondola / 12) * Math.PI * 2;
        this.vel = 0;
        this.mode = 'stopped';
      }
    }

    this.wheel.setRotation(this.angle);
    this.lights.setRotation(this.angle);
    this.placeGondolas(time);
  }
}

export class Carousel {
  private canopy: Phaser.GameObjects.Image;
  private horses: Phaser.GameObjects.Image[] = [];
  private readonly cx = CAROUSEL.x;
  private readonly cy = CAROUSEL.deckY;
  private angle = 0;

  constructor(scene: Phaser.Scene) {
    addCanvas(scene, 'carousel-base', carouselBaseTexture());
    addCanvas(scene, 'carousel-canopy', carouselCanopyTexture());
    for (let i = 0; i < 4; i += 1) addCanvas(scene, 'carousel-horse-' + i, horseTexture(i));

    const base = scene.add.image(CAROUSEL.x, CAROUSEL.baseY, 'carousel-base').setOrigin(0.5, 238 / 250);
    base.setDepth(CAROUSEL.baseY);
    this.canopy = scene.add.image(this.cx, 878, 'carousel-canopy').setOrigin(0.5, 0.94);
    this.canopy.setDepth(CAROUSEL.baseY + 0.2);
    // Connect the deck pole to the canopy brim.
    scene.add.rectangle(this.cx, 831, 15, 116, 0xf0b95b).setOrigin(0.5, 0).setDepth(CAROUSEL.baseY + 0.05);
    scene.add.rectangle(this.cx + 4, 831, 4, 112, 0xffd98a).setOrigin(0.5, 0).setDepth(CAROUSEL.baseY + 0.06);

    for (let i = 0; i < 8; i += 1) {
      const horse = scene.add.image(0, 0, 'carousel-horse-' + (i % 4)).setOrigin(0.5, 0.94);
      horse.setDepth(CAROUSEL.baseY + 0.1);
      this.horses.push(horse);
    }
    this.placeHorses(0);
  }

  private placeHorses(time: number): void {
    this.horses.forEach((horse, i) => {
      const a = this.angle + (i / 8) * Math.PI * 2;
      const x = this.cx + Math.cos(a) * CAROUSEL.rx;
      const bob = Math.sin(time * 0.004 + i * 1.3) * 5;
      const y = this.cy + Math.sin(a) * CAROUSEL.ry + bob;
      horse.setPosition(x, y);
      horse.setDepth(CAROUSEL.baseY + 0.1 + Math.sin(a) * 0.15);
      horse.setFlipX(Math.cos(a) > 0);
    });
  }

  update(delta: number, time: number): void {
    this.angle += delta * 0.00018;
    this.canopy.setRotation(Math.sin(time * 0.0002) * 0.01);
    this.placeHorses(time);
  }
}

export class Coaster {
  private readonly scene: Phaser.Scene;
  private readonly spline: Phaser.Curves.Spline;
  private carts: Phaser.GameObjects.Image[] = [];
  /** Arc-length position of the front car, 0..1 around the circuit. */
  private progress = 0.35;
  /** Front-car speed in arc-length fraction per second. */
  private vel = 0;
  private mode: 'loop' | 'brake' | 'cruise' | 'stopped' = 'loop';
  private brakeMax = 0;
  private readonly length: number;
  private readonly idleSpeed: number;
  private readonly cruiseSpeed: number;
  /** Arc position where the front car stops at the station platform. */
  private readonly stationT: number;
  private readonly tmpPoint = new Phaser.Math.Vector2();
  private readonly tmpTangent = new Phaser.Math.Vector2();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const local = new Phaser.Curves.Spline(TRACK_POINTS.map(([x, y]) => new Phaser.Math.Vector2(x, y)));
    addCanvas(scene, 'coaster-track', coasterTrackTexture(local));
    addCanvas(scene, 'coaster-ramp', coasterRampTexture());

    const track = scene.add.image(COASTER_ORIGIN.x, COASTER_ORIGIN.y, 'coaster-track').setOrigin(0, 0);
    track.setDepth(360);

    // Boarding stairs from the ride gate up to the station platform.
    scene.add.image(1900, 592, 'coaster-ramp').setDepth(340);

    const worldPoints = TRACK_POINTS.map(([x, y]) => new Phaser.Math.Vector2(x + COASTER_ORIGIN.x, y + COASTER_ORIGIN.y));
    this.spline = new Phaser.Curves.Spline(worldPoints);
    this.length = this.spline.getLength();
    this.idleSpeed = 132 / this.length;
    this.cruiseSpeed = 188 / this.length;
    this.vel = this.idleSpeed;

    // Find where the front car rests beside the station platform.
    let bestT = 0;
    let bestD = Infinity;
    for (let i = 0; i < 800; i += 1) {
      const t = i / 800;
      const p = this.spline.getPointAt(t, this.tmpPoint);
      const d = Math.hypot(p.x - COASTER_STATION.x, p.y - COASTER_STATION.y);
      if (d < bestD) {
        bestD = d;
        bestT = t;
      }
    }
    this.stationT = bestT;

    for (let i = 0; i < 5; i += 1) addCanvas(scene, 'coaster-cart-' + i, cartTexture(i));
    for (let i = 0; i < 4; i += 1) {
      const cart = scene.add.image(0, 0, 'coaster-cart-' + i).setOrigin(0.5, 0.85).setDepth(365);
      this.carts.push(cart);
    }

    scene.tweens.add({
      targets: track,
      alpha: { from: 0.96, to: 1 },
      duration: 4000,
      yoyo: true,
      repeat: -1,
    });
    this.placeCarts();
  }

  /** Roll the train to a stop with the front car at the station. */
  requestStopAtStation(fromSpeed: 'idle' | 'cruise'): void {
    this.brakeMax = fromSpeed === 'cruise' ? this.cruiseSpeed * 0.95 : this.idleSpeed * 1.15;
    this.mode = 'brake';
  }

  /** Launch the train around the circuit with a rider aboard. */
  depart(): void {
    this.mode = 'cruise';
  }

  /** Back to the perpetual idle loop (no rider). */
  resumeLoop(): void {
    this.mode = 'loop';
  }

  isStoppedAtStation(): boolean {
    return this.mode === 'stopped';
  }

  /** World position of the front car (its track point). */
  frontCartPos(): { x: number; y: number } {
    const p = this.spline.getPointAt(this.progress, this.tmpPoint);
    return { x: p.x, y: p.y };
  }

  private placeCarts(): void {
    this.carts.forEach((cart, i) => {
      const t = (this.progress - i * 0.011 + 1) % 1;
      const p = this.spline.getPointAt(t, this.tmpPoint);
      const tangent = this.spline.getTangentAt(t, this.tmpTangent);
      cart.setPosition(p.x, p.y);
      cart.setRotation(Math.atan2(tangent.y, tangent.x) * 0.55);
    });
  }

  update(delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    let targetVel: number;
    if (this.mode === 'cruise') targetVel = this.cruiseSpeed;
    else if (this.mode === 'stopped') targetVel = 0;
    else if (this.mode === 'brake') {
      let remaining = (this.stationT - this.progress) % 1;
      if (remaining < 0) remaining += 1;
      // Same minimum crawl as the wheel: brake in, then settle onto the
      // station mark instead of creeping asymptotically toward it.
      targetVel = remaining > 0.02 ? Math.min(this.brakeMax, remaining * 1.5) : Math.min(this.brakeMax, 0.045);
    } else targetVel = this.idleSpeed;

    const rate = targetVel < this.vel ? 1.9 : 1.1;
    this.vel += (targetVel - this.vel) * Math.min(1, dt * rate);
    this.progress = (this.progress + this.vel * dt) % 1;
    if (this.progress < 0) this.progress += 1;

    if (this.mode === 'brake') {
      let remaining = (this.stationT - this.progress) % 1;
      if (remaining < 0) remaining += 1;
      if (remaining < 0.0012 || remaining > 0.9988) {
        this.progress = this.stationT;
        this.vel = 0;
        this.mode = 'stopped';
      }
    }
    this.placeCarts();
  }
}

export class Fountain {
  private readonly scene: Phaser.Scene;
  private water: Phaser.GameObjects.Graphics;
  private t = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    addCanvas(scene, 'fountain', fountainTexture());
    const img = scene.add.image(FOUNTAIN.x, 1160, 'fountain').setOrigin(0.5, 218 / 230);
    img.setDepth(1158);
    this.water = scene.add.graphics().setDepth(1162);
  }

  update(delta: number): void {
    this.t += delta;
    const g = this.water;
    g.clear();

    const cx = FOUNTAIN.x;
    const topY = 998;

    // Central jet.
    const wobble = Math.sin(this.t * 0.006) * 2;
    g.fillStyle(0xffffff, 0.55);
    g.fillEllipse(cx + wobble, topY - 34, 8, 48);
    g.fillStyle(0xd9f5ff, 0.8);
    g.fillEllipse(cx + wobble, topY - 34, 3, 40);

    // Arcing droplets.
    for (let i = 0; i < 18; i += 1) {
      const phase = ((this.t * 0.00055 + i * 0.055) % 1);
      const dir = i % 2 === 0 ? 1 : -1;
      const spread = 30 + (i % 5) * 9;
      const x = cx + dir * spread * phase + Math.sin(i * 2.1) * 4;
      const y = topY - 30 - Math.sin(phase * Math.PI) * (34 + (i % 3) * 10) + phase * 46;
      g.fillStyle(0xffffff, Math.sin(phase * Math.PI) * 0.75);
      g.fillCircle(x, y, 1.8 + (i % 3) * 0.5);
    }

    // Surface ripples.
    for (let i = 0; i < 3; i += 1) {
      const p = ((this.t * 0.0004 + i / 3) % 1);
      g.lineStyle(1.5, 0xffffff, (1 - p) * 0.4);
      g.strokeEllipse(cx, 1012, 30 + p * 120, 10 + p * 34);
    }
  }
}
