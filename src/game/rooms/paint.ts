import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rgba, rr, star, strokeAt, type Ctx } from '../art';
import { mulberry32 } from '../art';

/** Paints a full-room backdrop canvas and parks it behind everything. */
export function addBackdrop(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  paint: (ctx: Ctx) => void,
): Phaser.GameObjects.Image {
  const { canvas, ctx } = canvasOf(w, h);
  paint(ctx);
  const texKey = 'roombg-' + key;
  if (scene.textures.exists(texKey)) scene.textures.remove(texKey);
  scene.textures.addCanvas(texKey, canvas);
  return scene.add.image(0, 0, texKey).setOrigin(0, 0).setDepth(-10000);
}

export function grassBase(ctx: Ctx, w: number, h: number, seed = 7, tone = '#8ecb86'): void {
  const rand = mulberry32(seed);
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < Math.floor((w * h) / 5200); i += 1) {
    ctx.fillStyle = i % 2 ? 'rgba(104, 170, 108, 0.30)' : 'rgba(214, 240, 190, 0.30)';
    ctx.beginPath();
    ctx.arc(rand() * w, rand() * h, 6 + rand() * 22, 0, Math.PI * 2);
    ctx.fill();
  }
  // Blades of grass.
  ctx.strokeStyle = 'rgba(80, 140, 92, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < Math.floor(w / 4); i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rand() * 4 - 2, y - 6 - rand() * 6);
    ctx.stroke();
  }
}

export function vignette(ctx: Ctx, w: number, h: number, alpha = 0.32): void {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.78);
  g.addColorStop(0, 'rgba(30, 22, 40, 0)');
  g.addColorStop(1, 'rgba(30, 22, 40, ' + alpha + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** A treeline / hedge border around the whole room. */
export function hedgeBorder(ctx: Ctx, w: number, h: number, band = 74, color = '#4f8b58'): void {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, band);
  ctx.fillRect(0, h - band, w, band);
  ctx.fillRect(0, 0, band, h);
  ctx.fillRect(w - band, 0, band, h);
  const rand = mulberry32(31);
  for (let i = 0; i < Math.floor((w + h) / 26); i += 1) {
    const edge = Math.floor(rand() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) {
      x = rand() * w;
      y = band - 6 + rand() * 16;
    } else if (edge === 1) {
      x = rand() * w;
      y = h - band - rand() * 16;
    } else if (edge === 2) {
      x = band - 6 + rand() * 14;
      y = rand() * h;
    } else {
      x = w - band - rand() * 14;
      y = rand() * h;
    }
    ctx.fillStyle = rand() > 0.5 ? 'rgba(110, 170, 110, 0.55)' : 'rgba(58, 110, 70, 0.6)';
    ctx.beginPath();
    ctx.arc(x, y, 12 + rand() * 18, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function treeBlob(ctx: Ctx, x: number, y: number, r: number, seed = 1): void {
  const rand = mulberry32(seed * 97);
  fillAt(ctx, 'rgba(46, 62, 40, 0.22)', () => ellipse(ctx, x, y + 4, r * 0.9, r * 0.32));
  fillAt(ctx, '#7a5339', () => rr(ctx, x - r * 0.09, y - r * 0.55, r * 0.18, r * 0.6, 4));
  const colours = ['#5fa062', '#4f8b58', '#6fb06c', '#447a4d'];
  for (let i = 0; i < 7; i += 1) {
    const a = rand() * Math.PI * 2;
    const d = rand() * r * 0.55;
    ctx.fillStyle = colours[i % colours.length];
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y - r * 0.85 + Math.sin(a) * d * 0.7, r * (0.36 + rand() * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 255, 230, 0.16)';
  ctx.beginPath();
  ctx.arc(x - r * 0.18, y - r * 1.02, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

export function flowerPatch(ctx: Ctx, x: number, y: number, r: number, seed = 3): void {
  const rand = mulberry32(seed * 13);
  const colours = ['#ff8fa3', '#ffd166', '#c3a6ff', '#fff3f0', '#ffb4a2'];
  for (let i = 0; i < 12; i += 1) {
    const a = rand() * Math.PI * 2;
    const d = rand() * r;
    const fx = x + Math.cos(a) * d;
    const fy = y + Math.sin(a) * d * 0.55;
    ctx.strokeStyle = 'rgba(80, 130, 82, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - 8);
    ctx.stroke();
    ctx.fillStyle = colours[i % colours.length];
    ctx.beginPath();
    ctx.arc(fx, fy - 10, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6c9';
    ctx.beginPath();
    ctx.arc(fx, fy - 10, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function ropeFence(ctx: Ctx, x0: number, y0: number, x1: number, y1: number): void {
  strokeAt(ctx, '#b98a5c', 7, () => {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
  });
  strokeAt(ctx, 'rgba(255, 240, 214, 0.5)', 2, () => {
    ctx.moveTo(x0, y0 - 2);
    ctx.lineTo(x1, y1 - 2);
  });
}

export function stoneTile(ctx: Ctx, w: number, h: number, tile = 96, base = '#d9c9a8'): void {
  const rand = mulberry32(5);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += tile) {
    for (let x = 0; x < w; x += tile) {
      const t = 0.5 + rand() * 0.5;
      ctx.fillStyle = 'rgba(' + Math.floor(210 * t) + ', ' + Math.floor(196 * t) + ', ' + Math.floor(166 * t) + ', 1)';
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      ctx.strokeStyle = 'rgba(120, 100, 78, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2, y + 2, tile - 4, tile - 4);
    }
  }
}

export function nightSky(ctx: Ctx, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1c1840');
  g.addColorStop(0.45, '#2b2358');
  g.addColorStop(1, '#463a6b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const rand = mulberry32(19);
  for (let i = 0; i < 220; i += 1) {
    const x = rand() * w;
    const y = rand() * h * 0.8;
    ctx.fillStyle = 'rgba(255, 248, 214, ' + (0.25 + rand() * 0.65) + ')';
    ctx.beginPath();
    ctx.arc(x, y, rand() > 0.92 ? 2.2 : 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // A soft moon.
  const mg = ctx.createRadialGradient(w * 0.8, h * 0.16, 10, w * 0.8, h * 0.16, 150);
  mg.addColorStop(0, 'rgba(255, 246, 200, 0.5)');
  mg.addColorStop(1, 'rgba(255, 246, 200, 0)');
  ctx.fillStyle = mg;
  ctx.fillRect(0, 0, w, h);
  fillAt(ctx, '#fff6cf', () => ellipse(ctx, w * 0.8, h * 0.16, 46, 46));
  fillAt(ctx, 'rgba(226, 214, 170, 0.55)', () => {
    ellipse(ctx, w * 0.8 - 14, h * 0.16 - 8, 9, 9);
    ellipse(ctx, w * 0.8 + 12, h * 0.16 + 12, 6, 6);
    ellipse(ctx, w * 0.8 + 4, h * 0.16 - 16, 4, 4);
  });
}

export function lanternString(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, sag: number, count = 7): void {
  strokeAt(ctx, 'rgba(40, 32, 24, 0.6)', 2, () => {
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1);
  });
  for (let i = 1; i <= count; i += 1) {
    const t = i / (count + 1);
    const cx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1;
    const cy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * ((y0 + y1) / 2 + sag) + t * t * y1;
    const glow = ctx.createRadialGradient(cx, cy + 16, 2, cx, cy + 16, 42);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
    glow.addColorStop(1, 'rgba(255, 214, 120, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy + 16, 42, 0, Math.PI * 2);
    ctx.fill();
    fillAt(ctx, i % 2 ? '#ffb867' : '#ff8f6b', () => ellipse(ctx, cx, cy + 18, 11, 14));
    fillAt(ctx, 'rgba(255, 246, 200, 0.85)', () => ellipse(ctx, cx, cy + 18, 6, 8));
    ctx.fillStyle = 'rgba(60, 42, 30, 0.7)';
    ctx.fillRect(cx - 2, cy + 3, 4, 4);
  }
}

export function starDecor(ctx: Ctx, x: number, y: number, r: number, color = '#ffe9a8'): void {
  fillAt(ctx, rgba(color, 0.35), () => star(ctx, x, y, r * 1.6));
  fillAt(ctx, color, () => star(ctx, x, y, r));
}
