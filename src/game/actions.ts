import { canvasOf, ellipse, fillAt, rgba, rr, shade, strokeAt, type Ctx } from './art';
import { POND } from './world';
import { HARVEST, type HarvestKind } from '../shared/harvest';
import { ITEM_ICONS, type Item, type ItemKind } from '../shared/protocol';

/**
 * The park's hands-on layer: you can sit on benches (and the picnic blankets),
 * cast a line into the pond, and pick whatever the orchard is bearing — apples,
 * oranges, cherries, berries, flowers and the seasonal tree's crop. Everything
 * is drawn procedurally, so a new prop costs a few dozen lines of canvas code.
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
  // Far East Gardens benches: cross lane, high street and the lake banks.
  { x: 6250, y: 2320, flip: false },
  { x: 7450, y: 2320, flip: true },
  { x: 7900, y: 2320, flip: false },
  { x: 8800, y: 2320, flip: true },
  { x: 7000, y: 1620, flip: true },
  { x: 8300, y: 1620, flip: false },
  { x: 7100, y: 3550, flip: false },
  { x: 8200, y: 3550, flip: true },
  { x: 7100, y: 4050, flip: true },
  { x: 8200, y: 4050, flip: false },
  // Deep South Gardens benches: promenade seats and lane corners.
  { x: 1080, y: 4100, flip: true },
  { x: 1520, y: 4100, flip: false },
  { x: 1080, y: 5000, flip: true },
  { x: 1520, y: 5000, flip: false },
  { x: 900, y: 3920, flip: false },
  { x: 2150, y: 4820, flip: true },
  { x: 2900, y: 3920, flip: false },
  // East & South Gardens benches (appended later; ids continue bench-25…).
  { x: 3300, y: 1305, flip: true },
  { x: 3750, y: 1305, flip: false },
  { x: 3050, y: 1620, flip: false },
  { x: 4200, y: 1620, flip: true },
  { x: 3850, y: 880, flip: false },
  { x: 1080, y: 2480, flip: true },
  { x: 1520, y: 2480, flip: false },
  { x: 1080, y: 2820, flip: true },
  { x: 1520, y: 2820, flip: false },
  { x: 2280, y: 2620, flip: true },
  { x: 3550, y: 2320, flip: false },
  { x: 4150, y: 2320, flip: true },
  { x: 3550, y: 2720, flip: false },
];

const PICNICS: { x: number; y: number; flip: boolean }[] = [
  { x: 880, y: 1330, flip: false },
  { x: 2160, y: 1710, flip: false },
  { x: 960, y: 1660, flip: false },
  // Far East lake banks and Deep South lawns.
  { x: 7000, y: 3650, flip: false },
  { x: 8300, y: 3650, flip: false },
  { x: 7000, y: 3950, flip: false },
  { x: 8300, y: 3950, flip: false },
  { x: 950, y: 4350, flip: false },
  { x: 1900, y: 5200, flip: false },
  { x: 2900, y: 4350, flip: false },
  // East & South Gardens blankets (appended later; ids continue picnic-10…).
  { x: 3050, y: 1750, flip: false },
  { x: 4000, y: 1700, flip: false },
  { x: 900, y: 2580, flip: false },
  { x: 1900, y: 2820, flip: false },
  { x: 3950, y: 2650, flip: false },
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

export type { HarvestKind, HarvestSpot } from '../shared/harvest';

/** Primary / shine / shade colours for a crop variety, used across all textures. */
export function fruitColors(kind: HarvestKind, variant: string): [string, string, string] {
  const table: Record<HarvestKind, Record<string, [string, string, string]>> = {
    apple: { red: ['#ff6b6b', '#ffb3b3', '#d94f4f'], golden: ['#ffd54a', '#fff3c4', '#e0aa2e'] },
    orange: { navel: ['#ff9f2e', '#ffc478', '#e07f1a'], blood: ['#e05a2b', '#ff9d7a', '#b93e1c'] },
    pear: { green: ['#b5d94e', '#dcf2a0', '#93b83a'], russet: ['#c98a4b', '#eec084', '#a56a32'] },
    cherry: { red: ['#e63950', '#ff8fa3', '#b01e33'], dark: ['#9b2242', '#c94f6d', '#6d1430'] },
    lemon: { meyer: ['#ffc93c', '#ffe08a', '#e6a81f'], eureka: ['#ffd94a', '#fff0a3', '#eab616'] },
    peach: { blush: ['#ffab91', '#ffd3b8', '#f07f67'], gold: ['#ffc46b', '#ffe3a3', '#eda83e'] },
    persimmon: { ripe: ['#f2762e', '#ffa25e', '#cf5a17'], firm: ['#ef8a3a', '#ffb871', '#d66c1e'] },
    strawberry: { garden: ['#ff4d6d', '#ff8fa8', '#d92b4f'], wild: ['#e63950', '#ff7d94', '#b81e38'] },
    blueberry: { blue: ['#5b7fd9', '#9db8f2', '#3e5db0'], wild: ['#6b8fe0', '#a9c2f5', '#4a6cc0'] },
    flower: { daisy: ['#ffffff', '#ffe9a8', '#f0d48a'], tulip: ['#ff7eb6', '#ffb3d1', '#e0508f'], sunflower: ['#ffd23e', '#ffe98a', '#e8a81c'] },
    blossom: { cherry: ['#ffc2d9', '#ffe3ef', '#ff8fb8'], plum: ['#ffd9e8', '#fff0f6', '#f5a8c8'] },
    winterberry: { red: ['#e63946', '#ff8a8a', '#b81e2e'], coral: ['#ff7a59', '#ffa68a', '#d94f30'] },
  };
  return table[kind]?.[variant] ?? table[kind]?.[Object.keys(table[kind])[0]] ?? ['#ff6b6b', '#ffb3b3', '#d94f4f'];
}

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

/** The little dropped thing itself: a pear, a lemon, a sprig of blossom… */
export function harvestItemTexture(kind: HarvestKind, variant: string): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(34, 34);
  const [body, shine, dark] = fruitColors(kind, variant);
  const leaf = (): void => fillAt(ctx, '#5aa870', () => ellipse(ctx, 21, 5, 4.6, 2.4, -0.6));
  const stem = (): void => strokeAt(ctx, '#6d5139', 2, () => { ctx.moveTo(16, 9); ctx.lineTo(16, 3); });
  const dot = (x: number, y: number, r: number, c: string): void => fillAt(ctx, c, () => ellipse(ctx, x, y, r, r));
  const gloss = (x: number, y: number): void => fillAt(ctx, rgba(shine, 0.8), () => ellipse(ctx, x, y, 2.4, 3.2, -0.4));
  switch (kind) {
    case 'orange':
      stem(); leaf();
      dot(17, 19, 10, body); gloss(12, 15);
      fillAt(ctx, dark, () => ellipse(ctx, 17, 21, 3.4, 2.4));
      break;
    case 'pear':
      stem(); leaf();
      fillAt(ctx, body, () => { ellipse(ctx, 17, 23, 9.5, 9); ellipse(ctx, 17, 12, 6, 6.5); });
      gloss(12.5, 19);
      break;
    case 'cherry':
      strokeAt(ctx, '#6d5139', 1.8, () => {
        ctx.moveTo(11, 21); ctx.quadraticCurveTo(14, 10, 22, 5);
        ctx.moveTo(23, 18); ctx.quadraticCurveTo(23, 10, 22, 5);
      });
      leaf();
      dot(11, 24, 6.6, body); dot(23, 21, 6.2, dark); gloss(8.6, 21); gloss(20.8, 18.6);
      break;
    case 'lemon':
      fillAt(ctx, body, () => ellipse(ctx, 17, 18, 11, 7, -0.5));
      fillAt(ctx, dark, () => { ellipse(ctx, 7.5, 22.5, 2.4, 2); ellipse(ctx, 26.5, 13.5, 2.4, 2); });
      gloss(13, 14.5);
      leaf();
      break;
    case 'peach':
      stem(); leaf();
      fillAt(ctx, body, () => { ellipse(ctx, 17, 19, 10, 9.5); ellipse(ctx, 12, 16, 5, 4.5); });
      fillAt(ctx, dark, () => ellipse(ctx, 21, 22, 5.5, 5));
      strokeAt(ctx, dark, 1.6, () => { ctx.moveTo(17, 11); ctx.quadraticCurveTo(14, 19, 17, 27); });
      gloss(12, 15);
      break;
    case 'persimmon':
      fillAt(ctx, body, () => ellipse(ctx, 17, 20, 10.5, 9));
      fillAt(ctx, '#7a8b3d', () => ellipse(ctx, 17, 11.5, 6.5, 3));
      fillAt(ctx, '#94a854', () => ellipse(ctx, 17, 10, 4, 2));
      gloss(12, 18);
      break;
    case 'strawberry':
      fillAt(ctx, body, () => {
        ellipse(ctx, 17, 15, 9.5, 8);
        ctx.moveTo(9, 18); ctx.lineTo(17, 31); ctx.lineTo(25, 18); ctx.closePath();
      });
      fillAt(ctx, '#5aa870', () => {
        for (let i = 0; i < 5; i += 1) ellipse(ctx, 10.5 + i * 3.4, 8.6 - Math.abs(i - 2) * 0.7, 2.4, 3.4, (i - 2) * 0.35);
      });
      fillAt(ctx, 'rgba(255,240,170,0.9)', () => {
        for (const [x, y] of [[13, 14], [20, 13], [16, 19], [12, 20], [21, 20], [17, 24]] as const) ellipse(ctx, x, y, 1, 1.5);
      });
      gloss(12.5, 13.5);
      break;
    case 'blueberry':
      dot(17, 19, 10, body); gloss(13, 15);
      fillAt(ctx, dark, () => ellipse(ctx, 17, 12.5, 3.6, 2.8));
      fillAt(ctx, shine, () => ellipse(ctx, 17, 12.5, 1.6, 1.2));
      break;
    case 'flower':
      strokeAt(ctx, '#4f9c5c', 2.2, () => { ctx.moveTo(17, 32); ctx.quadraticCurveTo(15, 22, 17, 14); });
      fillAt(ctx, '#5aa870', () => ellipse(ctx, 12.5, 24, 3.6, 1.9, -0.6));
      if (variant === 'sunflower') {
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2;
          fillAt(ctx, body, () => ellipse(ctx, 17 + Math.cos(a) * 7, 11 + Math.sin(a) * 7, 3.6, 2.4, a));
        }
        dot(17, 11, 4.6, '#8a5a33');
      } else if (variant === 'tulip') {
        fillAt(ctx, body, () => {
          ellipse(ctx, 17, 11, 6, 7);
          ctx.moveTo(12, 6); ctx.lineTo(14.5, 10); ctx.lineTo(17, 5.5); ctx.lineTo(19.5, 10); ctx.lineTo(22, 6);
          ctx.lineTo(22, 12); ctx.lineTo(12, 12); ctx.closePath();
        });
        gloss(14.5, 10);
      } else {
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2;
          fillAt(ctx, '#ffffff', () => ellipse(ctx, 17 + Math.cos(a) * 5, 11 + Math.sin(a) * 5, 3.8, 2.6, a));
        }
        dot(17, 11, 3.4, '#ffc93c');
      }
      break;
    case 'blossom':
      strokeAt(ctx, '#6d5139', 2.4, () => { ctx.moveTo(4, 30); ctx.quadraticCurveTo(14, 18, 27, 8); });
      for (const [x, y] of [[12, 20], [20, 13], [26, 8]] as const) {
        for (let i = 0; i < 5; i += 1) {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          fillAt(ctx, body, () => ellipse(ctx, x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4, 3, 2.2, a));
        }
        dot(x, y, 1.9, dark);
      }
      break;
    case 'winterberry':
      strokeAt(ctx, '#7a6350', 2, () => { ctx.moveTo(10, 32); ctx.quadraticCurveTo(16, 20, 24, 10); });
      dot(13, 22, 5.4, body); dot(21, 16, 5, dark); dot(17, 26, 4.4, body);
      gloss(11.4, 20); gloss(19.6, 14.4);
      break;
    default: // apple
      stem(); leaf();
      fillAt(ctx, body, () => { ellipse(ctx, 17, 19, 9.5, 10); ellipse(ctx, 11.5, 15.5, 4.6, 3.4); ellipse(ctx, 22.5, 15.5, 4.6, 3.4); });
      gloss(12.4, 15);
      fillAt(ctx, rgba(dark, 0.5), () => ellipse(ctx, 20, 23, 4.6, 3.2, 0.3));
      break;
  }
  return canvas;
}

/** Back-compatible name for the original apple drop. */
export function appleTexture(variant: string): HTMLCanvasElement {
  return harvestItemTexture('apple', variant);
}

const CANOPY: Record<HarvestKind, [string, string, string]> = {
  apple: ['#6fbe72', 'rgba(255,255,255,0.14)', '#4f9c5c'],
  orange: ['#4e9a52', 'rgba(255,255,255,0.13)', '#35753d'],
  pear: ['#74c06f', 'rgba(255,255,255,0.14)', '#549e52'],
  cherry: ['#57a75e', 'rgba(255,255,255,0.14)', '#3d8546'],
  lemon: ['#5aa870', 'rgba(255,255,255,0.14)', '#40855a'],
  peach: ['#6fbe72', 'rgba(255,255,255,0.16)', '#4f9c5c'],
  persimmon: ['#e08a3c', 'rgba(255,236,200,0.20)', '#b85c28'],
  strawberry: ['#5da864', 'rgba(255,255,255,0.14)', '#44824e'],
  blueberry: ['#55855f', 'rgba(255,255,255,0.13)', '#3c6647'],
  flower: ['#6fbe72', 'rgba(255,255,255,0.14)', '#4f9c5c'],
  blossom: ['#f2b8d0', 'rgba(255,255,255,0.22)', '#7fae6d'],
  winterberry: ['#5f8f7b', 'rgba(255,255,255,0.10)', '#40695a'],
};

/** Fruit dots scattered through a tree canopy, sized/shaped per crop. */
function drawCanopyFruit(ctx: Ctx, kind: HarvestKind, variant: string): void {
  const [body, shine] = fruitColors(kind, variant);
  const spots: [number, number][] = kind === 'winterberry'
    ? [[62, 74], [98, 62], [126, 96], [68, 104], [92, 104], [112, 88], [80, 122], [118, 70]]
    : [[62, 74], [108, 62], [130, 96], [64, 104], [84, 104], [98, 88]];
  for (const [x, y] of spots) {
    if (kind === 'lemon') fillAt(ctx, body, () => ellipse(ctx, x, y, 11, 7, -0.5));
    else if (kind === 'cherry' || kind === 'blossom' || kind === 'winterberry') fillAt(ctx, body, () => ellipse(ctx, x, y, 7, 7));
    else if (kind === 'peach') fillAt(ctx, body, () => ellipse(ctx, x, y, 11, 10.5));
    else fillAt(ctx, body, () => ellipse(ctx, x, y, 10, 11));
    fillAt(ctx, rgba(shine, 0.75), () => ellipse(ctx, x - 3.2, y - 3.6, 2.8, 3.2, -0.4));
    if (kind === 'apple' || kind === 'pear' || kind === 'peach') fillAt(ctx, '#5aa870', () => ellipse(ctx, x + 3, y - 9.5, 4.2, 2.2, -0.5));
  }
}

/** A bearing tree: trunk, foliage in the crop's palette, and countable fruit. */
export function harvestTreeTexture(kind: HarvestKind, variant: string, picked: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(180, 216);
  const cx = 90;
  const base = 210;
  const [canopy, canopyHi, canopyLo] = CANOPY[kind];
  fillAt(ctx, 'rgba(52, 38, 63, 0.14)', () => ellipse(ctx, cx, base, 46, 12));
  fillAt(ctx, '#8a6748', () => rr(ctx, cx - 9, 128, 18, 82, 6));
  fillAt(ctx, '#a97c51', () => rr(ctx, cx - 9, 128, 7, 82, 3));
  strokeAt(ctx, '#8a6748', 5, () => {
    ctx.moveTo(cx, 150); ctx.lineTo(cx - 30, 118);
    ctx.moveTo(cx, 158); ctx.lineTo(cx + 28, 128);
  });
  const blobs: [number, number, number][] = [
    [cx, 80, 62], [cx - 44, 104, 42], [cx + 44, 100, 44], [cx - 20, 56, 40], [cx + 24, 60, 38],
  ];
  for (const [x, y, r] of blobs) fillAt(ctx, canopy, () => ellipse(ctx, x, y, r, r * 0.9));
  for (const [x, y, r] of blobs) fillAt(ctx, canopyHi, () => ellipse(ctx, x - r * 0.25, y - r * 0.3, r * 0.6, r * 0.5));
  fillAt(ctx, canopyLo, () => { ellipse(ctx, cx - 40, 120, 34, 22); ellipse(ctx, cx + 40, 118, 30, 20); });
  if (kind === 'blossom') {
    fillAt(ctx, '#7fae6d', () => { ellipse(ctx, cx - 40, 126, 30, 16); ellipse(ctx, cx + 42, 124, 26, 14); });
  }
  if (!picked) drawCanopyFruit(ctx, kind, variant);
  return canvas;
}

/** Back-compatible name for the original apple tree. */
export function appleTreeTexture(variant: string, picked: boolean): HTMLCanvasElement {
  return harvestTreeTexture('apple', variant, picked);
}

/** A low berry bush: leafy mounds with berries you can count, or bare leaves. */
export function harvestBushTexture(kind: HarvestKind, variant: string, picked: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(150, 104);
  const base = 98;
  const [canopy, canopyHi, canopyLo] = CANOPY[kind];
  fillAt(ctx, 'rgba(52, 38, 63, 0.13)', () => ellipse(ctx, 75, base, 58, 11));
  const blobs: [number, number, number][] = [[75, 58, 46], [42, 74, 32], [108, 72, 34], [60, 44, 28], [94, 46, 26]];
  for (const [x, y, r] of blobs) fillAt(ctx, canopy, () => ellipse(ctx, x, y, r, r * 0.78));
  for (const [x, y, r] of blobs) fillAt(ctx, canopyHi, () => ellipse(ctx, x - r * 0.25, y - r * 0.3, r * 0.55, r * 0.42));
  fillAt(ctx, canopyLo, () => { ellipse(ctx, 48, 86, 30, 14); ellipse(ctx, 104, 84, 28, 13); });
  if (!picked) {
    const [body, shine] = fruitColors(kind, variant);
    const r = kind === 'strawberry' ? 7.5 : 4.6;
    const berries: [number, number][] = [[52, 52], [82, 42], [104, 58], [66, 70], [94, 76], [42, 72], [114, 78], [76, 60]];
    for (const [x, y] of berries) {
      if (kind === 'strawberry') {
        fillAt(ctx, body, () => { ellipse(ctx, x, y, r, r * 0.9); ctx.moveTo(x - r, y + 2); ctx.lineTo(x, y + r + 5); ctx.lineTo(x + r, y + 2); ctx.closePath(); });
        fillAt(ctx, '#5aa870', () => ellipse(ctx, x, y - r + 1, 4.6, 2.6));
      } else {
        fillAt(ctx, body, () => ellipse(ctx, x, y, r, r));
      }
      fillAt(ctx, rgba(shine, 0.8), () => ellipse(ctx, x - 1.6, y - 1.8, 1.5, 1.8, -0.4));
    }
  }
  return canvas;
}

/** A flat flower patch (or fruiting ground patch): stems, heads, grass tufts. */
export function harvestPatchTexture(kind: HarvestKind, variant: string, picked: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(170, 92);
  const base = 84;
  fillAt(ctx, 'rgba(52, 38, 63, 0.12)', () => ellipse(ctx, 85, base, 66, 12));
  fillAt(ctx, '#8fce7e', () => ellipse(ctx, 85, base - 6, 62, 17));
  fillAt(ctx, '#a9dd97', () => ellipse(ctx, 85, base - 10, 48, 12));
  // Grass tufts survive picking; the heads don't.
  strokeAt(ctx, '#5da864', 2.4, () => {
    for (const x of [28, 48, 70, 102, 124, 144]) {
      ctx.moveTo(x, base - 8); ctx.lineTo(x - 5, base - 22);
      ctx.moveTo(x + 3, base - 8); ctx.lineTo(x + 4, base - 24);
      ctx.moveTo(x + 6, base - 8); ctx.lineTo(x + 11, base - 20);
    }
  });
  if (picked) return canvas;
  const [body, shine, dark] = fruitColors(kind, variant);
  const heads = [36, 58, 80, 104, 126, 146];
  heads.forEach((x, i) => {
    const h = 34 + ((i * 13) % 16);
    const topY = base - 10 - h;
    strokeAt(ctx, '#4f9c5c', 2.4, () => { ctx.moveTo(x, base - 8); ctx.quadraticCurveTo(x + 3, topY + 14, x, topY); });
    fillAt(ctx, '#5aa870', () => ellipse(ctx, x - 6, topY + h * 0.55, 5, 2.4, -0.6));
    if (variant === 'sunflower') {
      for (let p = 0; p < 8; p += 1) {
        const a = (p / 8) * Math.PI * 2;
        fillAt(ctx, body, () => ellipse(ctx, x + Math.cos(a) * 8, topY + Math.sin(a) * 8, 4.4, 2.8, a));
      }
      fillAt(ctx, '#8a5a33', () => ellipse(ctx, x, topY, 5.4, 5.4));
    } else if (variant === 'tulip') {
      fillAt(ctx, body, () => { ellipse(ctx, x, topY + 2, 6.5, 8); ctx.moveTo(x - 6, topY - 4); ctx.lineTo(x - 2, topY + 1); ctx.lineTo(x, topY - 5); ctx.lineTo(x + 2, topY + 1); ctx.lineTo(x + 6, topY - 4); ctx.lineTo(x + 6, topY + 3); ctx.lineTo(x - 6, topY + 3); ctx.closePath(); });
      fillAt(ctx, rgba(shine, 0.8), () => ellipse(ctx, x - 2.4, topY, 1.8, 2.6, -0.3));
    } else if (kind === 'flower') {
      for (let p = 0; p < 6; p += 1) {
        const a = (p / 6) * Math.PI * 2;
        fillAt(ctx, '#ffffff', () => ellipse(ctx, x + Math.cos(a) * 5.5, topY + Math.sin(a) * 5.5, 4.2, 2.8, a));
      }
      fillAt(ctx, dark, () => ellipse(ctx, x, topY, 3.8, 3.8));
    } else {
      fillAt(ctx, body, () => ellipse(ctx, x, topY, 6, 6));
      fillAt(ctx, rgba(shine, 0.85), () => ellipse(ctx, x - 2, topY - 2, 1.8, 2.2, -0.4));
    }
  });
  return canvas;
}

/** The right full-size texture for a bearing spot of this shape. */
export function harvestSpotTexture(shape: 'tree' | 'bush' | 'patch', kind: HarvestKind, variant: string, picked: boolean): HTMLCanvasElement {
  if (shape === 'tree') return harvestTreeTexture(kind, variant, picked);
  if (shape === 'bush') return harvestBushTexture(kind, variant, picked);
  return harvestPatchTexture(kind, variant, picked);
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
  const pool: readonly string[] =
    kind === 'fish' ? FISH_VARIANTS : kind in HARVEST ? HARVEST[kind as HarvestKind].variants : ['prize'];
  const variant = pool[Math.floor(Math.random() * pool.length)];
  return { id: 'item-' + seq + '-' + Math.random().toString(36).slice(2, 6), kind, variant };
}

/** Small dropped prop: picked things tumble down, fish flop on the jetty. */
export function dropItemTexture(item: Item): HTMLCanvasElement {
  if (item.kind === 'fish') return fishTexture(item.variant);
  if (item.kind === 'icecream' || item.kind === 'popcorn' || item.kind === 'lemonade') {
    const { canvas, ctx } = canvasOf(48, 48);
    ctx.font = '36px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ITEM_ICONS[item.kind], 24, 26);
    return canvas;
  }
  if (!(item.kind in HARVEST)) return harvestItemTexture('apple', 'red');
  return harvestItemTexture(item.kind as HarvestKind, item.variant);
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

