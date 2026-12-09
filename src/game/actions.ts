import { canvasOf, ellipse, fillAt, rgba, rr, shade, strokeAt, type Ctx } from './art';
import { POND } from './world';
import type { Item, ItemKind } from '../shared/protocol';

/**
 * The park's hands-on layer: you can sit on benches (and the picnic blankets),
 * cast a line into the pond, and shake apples out of the trees. Everything is
 * drawn procedurally, so a new prop costs a few dozen lines of canvas code.
 */

export interface Spot {
  id: string;
  kind: 'bench' | 'picnic';
  x: number;
  y: number;
  /** Where the visitor's feet land when they sit down. */
  sitX: number;
  sitY: number;
  flip: boolean;
}

const BENCHES: { x: number; y: number; flip: boolean }[] = [
  { x: 1080, y: 1240, flip: true },
  { x: 1520, y: 1240, flip: false },
  { x: 900, y: 800, flip: false },
  { x: 1500, y: 800, flip: true },
  { x: 760, y: 1390, flip: false },
  { x: 1660, y: 1560, flip: false },
  { x: 1860, y: 1560, flip: true },
  { x: 2230, y: 1560, flip: false },
];

const PICNICS: { x: number; y: number; flip: boolean }[] = [
  { x: 880, y: 1330, flip: false },
  { x: 2160, y: 1710, flip: false },
  { x: 960, y: 1660, flip: false },
];

export const BENCH_SPOTS: Spot[] = BENCHES.map((b, i) => ({
  id: 'bench-' + i,
  kind: 'bench',
  x: b.x,
  y: b.y,
  sitX: b.x,
  sitY: b.y + 2,
  flip: b.flip,
}));

export const PICNIC_SPOTS: Spot[] = PICNICS.map((p, i) => ({
  id: 'picnic-' + i,
  kind: 'picnic',
  x: p.x,
  y: p.y,
  sitX: p.x,
  sitY: p.y + 4,
  flip: p.flip,
}));

export const SIT_SPOTS: Spot[] = [...BENCH_SPOTS, ...PICNIC_SPOTS];

/** Foot of the fishing jetty: solid bank, with the deck reaching over the water. */
export const DOCK = { x: POND.x + 6, y: POND.y + POND.ry + 22 } as const;

/** Where the float lands: a few metres out into the pond. */
export const CAST_SPOT = { x: DOCK.x + 10, y: DOCK.y - 120 } as const;

export interface AppleTree {
  id: string;
  x: number;
  y: number;
  lean: number;
  /** Filled in by the scene once the sprite exists. */
  variant?: string;
  treeNode?: unknown;
  swayId?: unknown;
}

/** Apple trees ring the north fence and the gardens, close to the paths. */
export const APPLE_TREES: AppleTree[] = [
  { id: 'apple-0', x: 1120, y: 690, lean: -1 },
  { id: 'apple-1', x: 1500, y: 900, lean: 1 },
  { id: 'apple-2', x: 880, y: 980, lean: -1 },
  { id: 'apple-3', x: 1700, y: 1600, lean: 1 },
  { id: 'apple-4', x: 1980, y: 1690, lean: 1 },
];

const APPLE_VARIANTS = ['red', 'golden', 'red', 'golden', 'red'] as const;

export const FISH_VARIANTS = ['kipper', 'goldie', 'blueboy', 'stripey', 'boot'] as const;

// ------------------------------------------------------------- textures ---

export function benchEyesTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(100, 64);
  const base = 56;
  const eye = (x: number): void => {
    fillAt(ctx, '#fffaf0', () => ellipse(ctx, x, base - 35, 5.2, 5.6));
    fillAt(ctx, '#34263f', () => ellipse(ctx, x + 1.2, base - 34, 2.6, 3.1));
    fillAt(ctx, '#ffffff', () => ellipse(ctx, x + 2.2, base - 35.4, 1, 1.1));
  };
  eye(38);
  eye(62);
  strokeAt(ctx, 'rgba(52, 38, 63, 0.32)', 1.2, () => {
    ctx.moveTo(44, base - 47);
    ctx.quadraticCurveTo(50, base - 51, 56, base - 47);
  });
  return canvas;
}

export function jettyTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(150, 84);
  const base = 76;
  // Posts into the water.
  fillAt(ctx, '#8a6748', () => {
    rr(ctx, 26, base - 34, 9, 40, 3);
    rr(ctx, 114, base - 34, 9, 40, 3);
  });
  fillAt(ctx, 'rgba(52, 38, 63, 0.18)', () => {
    rr(ctx, 33, base - 26, 4, 30, 2);
    rr(ctx, 121, base - 26, 4, 30, 2);
  });
  // Planks.
  fillAt(ctx, '#c79a6a', () => rr(ctx, 10, base - 26, 130, 12, 4));
  fillAt(ctx, '#b0855a', () => rr(ctx, 10, base - 17, 130, 7, 4));
  fillAt(ctx, 'rgba(255,255,255,0.22)', () => rr(ctx, 14, base - 24, 122, 3, 2));
  for (let i = 1; i < 8; i += 1) {
    strokeAt(ctx, 'rgba(94, 60, 32, 0.24)', 1, () => {
      const x = 10 + i * 16.25;
      ctx.moveTo(x, base - 26);
      ctx.lineTo(x, base - 10);
    });
  }
  // Rope coil and a little bait bucket.
  fillAt(ctx, '#e8d7b0', () => ellipse(ctx, 118, base - 30, 8, 5));
  strokeAt(ctx, 'rgba(52, 38, 63, 0.2)', 1.2, () => ellipse(ctx, 118, base - 30, 8, 5));
  fillAt(ctx, '#7ea88c', () => rr(ctx, 20, base - 42, 14, 16, 4));
  fillAt(ctx, '#9cc4a7', () => rr(ctx, 20, base - 42, 14, 5, 2));
  return canvas;
}

export function boatTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(140, 64);
  fillAt(ctx, 'rgba(52, 38, 63, 0.16)', () => ellipse(ctx, 70, 40, 58, 14));
  fillAt(ctx, '#c79a6a', () => ellipse(ctx, 70, 30, 58, 16));
  fillAt(ctx, '#a97c51', () => ellipse(ctx, 70, 35, 44, 10));
  fillAt(ctx, '#e8c99a', () => rr(ctx, 18, 14, 96, 12, 3));
  fillAt(ctx, 'rgba(255,255,255,0.24)', () => rr(ctx, 22, 16, 88, 3, 1.5));
  fillAt(ctx, '#8a6748', () => rr(ctx, 66, 0, 6, 34, 3));
  fillAt(ctx, '#fff6e6', () => {
    ctx.moveTo(74, 2);
    ctx.lineTo(116, 26);
    ctx.lineTo(74, 26);
    ctx.closePath();
  });
  fillAt(ctx, '#ff6b6b', () => {
    ctx.moveTo(74, 8);
    ctx.lineTo(98, 18);
    ctx.lineTo(74, 19);
    ctx.closePath();
  });
  fillAt(ctx, '#ffd98a', () => ellipse(ctx, 26, 18, 5, 3.6));
  return canvas;
}

export function fishTexture(variant: string): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(34, 22);
  const palettes: Record<string, [string, string]> = {
    kipper: ['#8fb7d6', '#c6dcf0'],
    goldie: ['#ffc857', '#ffe4a3'],
    blueboy: ['#80bfff', '#cfe6ff'],
    stripey: ['#ff9b8b', '#ffd6c9'],
    boot: ['#6b5a72', '#8d7a96'],
  };
  const [body, belly] = palettes[variant] ?? palettes.kipper;
  fillAt(ctx, body, () => {
    ellipse(ctx, 16, 11, 12, 7.4);
    ctx.moveTo(3, 11);
    ctx.lineTo(-5, 4);
    ctx.lineTo(-5, 18);
    ctx.closePath();
  });
  fillAt(ctx, belly, () => ellipse(ctx, 18, 13.5, 8, 3.6));
  fillAt(ctx, 'rgba(255,255,255,0.4)', () => ellipse(ctx, 17, 8, 6, 2));
  fillAt(ctx, '#34263f', () => ellipse(ctx, 24, 9.4, 1.5, 1.6));
  if (variant === 'stripey') {
    strokeAt(ctx, 'rgba(52, 38, 63, 0.22)', 1.4, () => {
      for (let i = 0; i < 3; i += 1) {
        ctx.moveTo(10 + i * 4, 5);
        ctx.quadraticCurveTo(11 + i * 4, 11, 10 + i * 4, 17);
      }
    });
  }
  return canvas;
}

export function appleTexture(variant: string): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(26, 26);
  const body = variant === 'golden' ? '#ffd54a' : '#ff6b6b';
  const shine = variant === 'golden' ? '#fff3c4' : '#ffb3b3';
  strokeAt(ctx, '#6d5139', 2, () => {
    ctx.moveTo(13, 6);
    ctx.lineTo(13, 2);
  });
  fillAt(ctx, '#5aa870', () => ellipse(ctx, 17, 4, 4, 2.2, -0.6));
  fillAt(ctx, body, () => {
    ellipse(ctx, 13, 14, 8.4, 9);
    ellipse(ctx, 8, 11, 4, 3);
    ellipse(ctx, 18, 11, 4, 3);
  });
  fillAt(ctx, rgba(shine, 0.75), () => ellipse(ctx, 9.4, 10.4, 2.6, 3.4, -0.4));
  fillAt(ctx, 'rgba(52,38,63,0.16)', () => ellipse(ctx, 16, 18, 5, 3.4, 0.3));
  return canvas;
}

/** A fruit tree with a clear silhouette: round canopy, apples you can count. */
export function appleTreeTexture(variant: string, picked: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(180, 216);
  const cx = 90;
  const base = 210;
  fillAt(ctx, 'rgba(52, 38, 63, 0.14)', () => ellipse(ctx, cx, base, 46, 12));
  fillAt(ctx, '#8a6748', () => rr(ctx, cx - 9, 128, 18, 82, 6));
  fillAt(ctx, '#a97c51', () => rr(ctx, cx - 9, 128, 7, 82, 3));
  strokeAt(ctx, '#8a6748', 5, () => {
    ctx.moveTo(cx, 150);
    ctx.lineTo(cx - 30, 118);
    ctx.moveTo(cx, 158);
    ctx.lineTo(cx + 28, 128);
  });
  const blobs: [number, number, number][] = [
    [cx, 80, 62],
    [cx - 44, 104, 42],
    [cx + 44, 100, 44],
    [cx - 20, 56, 40],
    [cx + 24, 60, 38],
  ];
  for (const [x, y, r] of blobs) fillAt(ctx, '#6fbe72', () => ellipse(ctx, x, y, r, r * 0.9));
  for (const [x, y, r] of blobs) fillAt(ctx, 'rgba(255,255,255,0.14)', () => ellipse(ctx, x - r * 0.25, y - r * 0.3, r * 0.6, r * 0.5));
  fillAt(ctx, '#4f9c5c', () => {
    ellipse(ctx, cx - 40, 120, 34, 22);
    ellipse(ctx, cx + 40, 118, 30, 20);
  });
  if (!picked) {
    const apples: [number, number][] = [
      [cx - 28, 74],
      [cx + 18, 62],
      [cx + 40, 96],
      [cx - 46, 104],
      [cx - 6, 104],
      [cx + 8, 88],
    ];
    for (const [x, y] of apples) {
      fillAt(ctx, '#ff6b6b', () => ellipse(ctx, x, y, 10, 11));
      fillAt(ctx, 'rgba(255,255,255,0.55)', () => ellipse(ctx, x - 3.4, y - 4, 3, 3.4, -0.4));
      fillAt(ctx, '#5aa870', () => ellipse(ctx, x + 3, y - 10, 4.6, 2.4, -0.5));
    }
  }
  return canvas;
}

export function splashRingTexture(): HTMLCanvasElement {
  const size = 96;
  const { canvas, ctx } = canvasOf(size, size);
  for (let i = 0; i < 2; i += 1) {
    strokeAt(ctx, 'rgba(255, 255, 255, ' + (0.7 - i * 0.22) + ')', 3 - i, () =>
      ellipse(ctx, size / 2, size / 2, 30 + i * 12, 11 + i * 4),
    );
  }
  return canvas;
}

export function heartBubbleTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(44, 40);
  fillAt(ctx, 'rgba(255, 250, 240, 0.96)', () => ellipse(ctx, 22, 19, 20, 16));
  fillAt(ctx, '#ff6b6b', () => {
    ctx.moveTo(22, 30);
    ctx.quadraticCurveTo(6, 18, 12, 11);
    ctx.quadraticCurveTo(18, 5, 22, 12);
    ctx.quadraticCurveTo(26, 5, 32, 11);
    ctx.quadraticCurveTo(38, 18, 22, 30);
  });
  fillAt(ctx, rgba('#ffffff', 0.5), () => ellipse(ctx, 17, 12, 3, 2.2, -0.5));
  return canvas;
}

export function tinyFishIcon(variant: string): HTMLCanvasElement {
  return fishTexture(variant);
}

// ------------------------------------------------------------- helpers ---

export function nearest<T>(spots: T[], x: number, y: number, place: (s: T) => { x: number; y: number }, max: number): T | null {
  let best: T | null = null;
  let bestD = max;
  for (const s of spots) {
    const p = place(s);
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function dockDistance(x: number, y: number): number {
  return Math.hypot(x - DOCK.x, y - DOCK.y);
}

export function makeItem(kind: ItemKind, seq: number): Item {
  const pool = kind === 'fish' ? FISH_VARIANTS : APPLE_VARIANTS;
  const variant = pool[Math.floor(Math.random() * pool.length)];
  return { id: 'item-' + seq + '-' + Math.random().toString(36).slice(2, 6), kind, variant };
}

/** Small dropped prop: apples fall from the canopy, fish flop on the jetty. */
export function dropItemTexture(item: Item): HTMLCanvasElement {
  return item.kind === 'fish' ? fishTexture(item.variant) : appleTexture(item.variant);
}

export function drawAppleLitter(ctx: Ctx, trees: AppleTree[], rng: () => number): void {
  for (const t of trees) {
    for (let i = 0; i < 7; i += 1) {
      const a = rng() * Math.PI * 2;
      const d = 12 + rng() * 46;
      const x = t.x + Math.cos(a) * d;
      const y = t.y + Math.sin(a) * d * 0.5 + 12 + rng() * 18;
      ctx.globalAlpha = 0.9;
      fillAt(ctx, rng() > 0.45 ? '#ff6b6b' : '#8fbf6f', () => ellipse(ctx, x, y, 4 + rng() * 2, 3 + rng() * 1.4));
      ctx.globalAlpha = 0.35;
      fillAt(ctx, '#ffffff', () => ellipse(ctx, x - 1, y - 1, 1.4, 1));
    }
  }
  ctx.globalAlpha = 1;
}

export function fishShadowTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(140, 90);
  const g = ctx.createRadialGradient(70, 45, 4, 70, 45, 46);
  g.addColorStop(0, 'rgba(52, 38, 63, 0.34)');
  g.addColorStop(1, 'rgba(52, 38, 63, 0)');
  fillAt(ctx, g, () => ellipse(ctx, 70, 45, 46, 26));
  return canvas;
}

/** Bank spots where the ducks come to be fed, with the water point in front. */
export const FEED_SPOTS = [
  { id: 'feed-west', x: 236, y: 1560, wx: 320, wy: 1560 },
  { id: 'feed-north', x: 470, y: 1372, wx: 470, wy: 1442 },
  { id: 'feed-east', x: 726, y: 1660, wx: 660, wy: 1640 },
];

/** The balloon cart by the gate. */
export const BALLOON_SPOT = { id: 'balloon-cart', x: 1520, y: 1700 };

/** A scatter of bread crumbs for the ducks. */
export function crumbTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(14, 14);
  fillAt(ctx, '#f4d9a8', () => {
    ellipse(ctx, 5, 6, 3.4, 2.6, 0.4);
    ellipse(ctx, 9.5, 8.5, 3, 2.2, -0.5);
    ellipse(ctx, 8, 4, 2.4, 1.8, 0.9);
  });
  fillAt(ctx, 'rgba(255,255,255,0.6)', () => ellipse(ctx, 4.4, 5, 1.2, 0.9, 0.3));
  return canvas;
}

/** A balloon on a string, coloured to match the cart. */
export function balloonTexture(color: string): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(46, 74);
  strokeAt(ctx, 'rgba(80,64,92,0.5)', 1.4, () => {
    ctx.moveTo(23, 44);
    ctx.bezierCurveTo(20, 54, 27, 60, 23, 72);
  });
  fillAt(ctx, color, () => ellipse(ctx, 23, 26, 15, 18));
  fillAt(ctx, 'rgba(255,255,255,0.55)', () => ellipse(ctx, 17, 18, 4.6, 6, -0.4));
  fillAt(ctx, shade(color, -0.14), () => ellipse(ctx, 23, 43, 4.2, 3));
  return canvas;
}

