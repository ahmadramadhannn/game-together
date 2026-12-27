import { canvasOf, dropShadow, ellipse, fillAt, mulberry32, rgba, rr, shade, star, strokeAt, type Ctx } from './art';
import { t } from '../i18n';
import { kioskByLabel } from '../shared/kiosks';

const INK = '#34263f';
const CREAM = '#fff6e6';
const CORAL = '#ff6b6b';
const SUN = '#ffc857';
const MINT = '#5fd3ad';
const SKY = '#80bfff';
const GRAPE = '#a78bfa';

export interface PropTexture {
  canvas: HTMLCanvasElement;
  baseY: number;
}

type Drawer = (ctx: Ctx, w: number, h: number, variant?: number, label?: string) => void;

function shadow(ctx: Ctx, w: number, h: number, rx: number, ry: number): void {
  dropShadow(ctx, w / 2, h - 8, rx, ry, 0.18);
}

function tree(ctx: Ctx, w: number, h: number, variant: number): void {
  shadow(ctx, w, h, 40, 12);
  const base = h - 10;
  const trunk = variant === 1 ? '#8b5e3c' : '#a8744f';
  fillAt(ctx, trunk, () => {
    ctx.moveTo(w / 2 - 9, base);
    ctx.lineTo(w / 2 - 5, base - 66);
    ctx.lineTo(w / 2 + 5, base - 66);
    ctx.lineTo(w / 2 + 10, base);
    ctx.closePath();
  });
  fillAt(ctx, shade(trunk, -24), () => {
    ctx.moveTo(w / 2 + 1, base);
    ctx.lineTo(w / 2 + 3, base - 64);
    ctx.lineTo(w / 2 + 5, base - 64);
    ctx.lineTo(w / 2 + 10, base);
    ctx.closePath();
  });

  if (variant === 1) {
    const layers = [
      [h - 92, 58, 60],
      [h - 132, 48, 52],
      [h - 168, 34, 42],
    ];
    layers.forEach(([y, rx, ry], i) => {
      fillAt(ctx, i % 2 === 0 ? '#4fae7d' : '#5cbc88', () => {
        ctx.moveTo(w / 2, y - ry);
        ctx.quadraticCurveTo(w / 2 + rx * 0.5, y - ry * 0.2, w / 2 + rx, y + 12);
        ctx.quadraticCurveTo(w / 2, y + 24, w / 2 - rx, y + 12);
        ctx.quadraticCurveTo(w / 2 - rx * 0.5, y - ry * 0.2, w / 2, y - ry);
        ctx.closePath();
      });
    });
    fillAt(ctx, 'rgba(255,255,255,0.22)', () => ellipse(ctx, w / 2 - 12, h - 176, 16, 8, -0.5));
    return;
  }

  const pink = variant === 2;
  const dark = pink ? '#e58aa8' : '#3f9a6c';
  const mid = pink ? '#f6a6bd' : '#54b47c';
  const light = pink ? '#ffc4d4' : '#77cc94';

  fillAt(ctx, dark, () => {
    ellipse(ctx, w / 2, h - 118, 50, 42);
    ellipse(ctx, w / 2 - 34, h - 96, 32, 26);
    ellipse(ctx, w / 2 + 36, h - 98, 33, 27);
    ellipse(ctx, w / 2 + 6, h - 146, 30, 26);
  });
  fillAt(ctx, mid, () => {
    ellipse(ctx, w / 2 - 12, h - 128, 36, 31);
    ellipse(ctx, w / 2 + 26, h - 122, 30, 25);
    ellipse(ctx, w / 2 - 30, h - 100, 24, 19);
  });
  fillAt(ctx, light, () => {
    ellipse(ctx, w / 2 - 22, h - 142, 18, 13, -0.5);
    ellipse(ctx, w / 2 + 8, h - 112, 10, 7, -0.3);
  });

  const rng = mulberry32(7 + variant * 11);
  for (let i = 0; i < 12; i += 1) {
    const a = rng() * Math.PI * 2;
    const d = rng() * 40;
    ctx.fillStyle = pink ? '#fff0f4' : i % 3 === 0 ? '#ffd6a1' : '#2f8459';
    ctx.beginPath();
    ctx.arc(w / 2 + Math.cos(a) * d, h - 122 + Math.sin(a) * d * 0.7, pink ? 3.2 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function lamp(ctx: Ctx, w: number, h: number): void {
  shadow(ctx, w, h, 12, 5);
  const base = h - 8;
  fillAt(ctx, '#4a3b52', () => rr(ctx, w / 2 - 8, base - 8, 16, 8, 3));
  fillAt(ctx, '#5b4a63', () => rr(ctx, w / 2 - 3, base - 76, 6, 70, 3));
  fillAt(ctx, '#8a7695', () => rr(ctx, w / 2 - 2, base - 72, 2, 62, 1));
  fillAt(ctx, '#4a3b52', () => rr(ctx, w / 2 - 9, base - 82, 18, 8, 3));
  const g = ctx.createRadialGradient(w / 2 - 3, base - 96, 1, w / 2, base - 94, 14);
  g.addColorStop(0, '#fffdf0');
  g.addColorStop(0.45, '#ffe9a8');
  g.addColorStop(1, 'rgba(255, 214, 120, 0)');
  fillAt(ctx, g, () => ellipse(ctx, w / 2, base - 94, 15, 15));
  fillAt(ctx, '#fff3c4', () => ellipse(ctx, w / 2, base - 94, 6.5, 7));
  fillAt(ctx, rgba(SUN, 0.35), () => ellipse(ctx, w / 2, base - 94, 10, 10));
  fillAt(ctx, '#4a3b52', () => rr(ctx, w / 2 - 6, base - 104, 12, 4, 2));
  fillAt(ctx, '#4a3b52', () => rr(ctx, w / 2 - 5, base - 89, 10, 3, 1.5));
}

function bench(ctx: Ctx, w: number, h: number): void {
  shadow(ctx, w, h, 36, 9);
  const base = h - 8;
  fillAt(ctx, '#8a6748', () => {
    [0, 1, 2].forEach((i) => rr(ctx, 8, base - 46 + i * 9, w - 16, 7, 3));
  });
  fillAt(ctx, '#b4875d', () => rr(ctx, 4, base - 24, w - 8, 9, 4));
  fillAt(ctx, '#c99a6c', () => rr(ctx, 8, base - 27, w - 16, 6, 3));
  fillAt(ctx, '#6d5139', () => {
    rr(ctx, 13, base - 16, 7, 15, 2);
    rr(ctx, w - 20, base - 16, 7, 15, 2);
  });
  fillAt(ctx, '#7a5b3f', () => {
    rr(ctx, 8, base - 49, 5, 30, 2);
    rr(ctx, w - 13, base - 49, 5, 30, 2);
  });
}

function stall(ctx: Ctx, w: number, h: number, variant: number, label = ''): void {
  shadow(ctx, w, h, 88, 14);
  const base = h - 12;
  const schemes = [
    { a: CORAL, b: CREAM, item: 'pop' },
    { a: SUN, b: '#fff3cf', item: 'lemon' },
    { a: MINT, b: '#ffe1e7', item: 'ice' },
    { a: GRAPE, b: '#f1e6ff', item: 'balloon' },
  ];
  // Each named venue keeps its own awning colours and counter treats.
  const byLabel: Record<string, { a: string; b: string; item: string }> = {
    Popcorn: { a: CORAL, b: CREAM, item: 'pop' },
    Lemonade: { a: SUN, b: '#fff3cf', item: 'lemon' },
    'Ice cream': { a: MINT, b: '#ffe1e7', item: 'ice' },
    Cafe: { a: '#b9774a', b: '#fff3df', item: 'coffee' },
    Restaurant: { a: '#e2574c', b: '#fff0d9', item: 'dish' },
    'Candy floss': { a: '#ff8fb3', b: '#fff0f8', item: 'floss' },
    'Toffee apples': { a: '#d63d4f', b: '#fff1e0', item: 'toffee' },
    Pretzels: { a: '#c98a3e', b: '#fff6df', item: 'pretzel' },
    Balloons: { a: GRAPE, b: '#f1e6ff', item: 'balloon' },
  };
  const s = (label && byLabel[label]) || schemes[variant % schemes.length];
  const top = base - 178;
  const icon = kioskByLabel(label)?.icon ?? (s.item === 'balloon' ? '🎈' : '🍿');

  // Corner posts run the full height so the banner can hang between them.
  fillAt(ctx, '#8a6748', () => {
    rr(ctx, 16, top - 12, 8, 190, 3);
    rr(ctx, w - 24, top - 12, 8, 190, 3);
  });
  fillAt(ctx, '#a97c51', () => {
    rr(ctx, 17, top - 12, 3, 190, 2);
    rr(ctx, w - 23, top - 12, 3, 190, 2);
  });

  // The venue banner: a saturated fabric board with a scalloped hem, the
  // stall's own icon and its name — the thing you read from across the lane.
  const bx = 22;
  const bw = w - 44;
  const by = top - 6;
  const bh = 40;
  strokeAt(ctx, 'rgba(52,38,63,0.4)', 1.6, () => {
    ctx.moveTo(20, top - 12);
    ctx.lineTo(bx + 6, by + 2);
    ctx.moveTo(w - 20, top - 12);
    ctx.lineTo(bx + bw - 6, by + 2);
  });
  fillAt(ctx, shade(s.a, -28), () => rr(ctx, bx - 2, by - 2, bw + 4, bh + 6, 8));
  fillAt(ctx, s.a, () => rr(ctx, bx, by, bw, bh, 6));
  fillAt(ctx, 'rgba(255,255,255,0.18)', () => rr(ctx, bx, by, bw, 12, 6));
  fillAt(ctx, s.a, () => {
    const n = 6;
    for (let i = 0; i < n; i += 1) {
      const cx = bx + (bw / n) * (i + 0.5);
      ellipse(ctx, cx, by + bh, bw / n / 2 - 1, 6);
    }
  });
  fillAt(ctx, shade(s.a, -28), () => {
    const n = 6;
    for (let i = 0; i < n; i += 1) {
      const cx = bx + (bw / n) * (i + 0.5);
      ellipse(ctx, cx, by + bh + 3, bw / n / 2 - 2, 3);
    }
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '22px "Noto Color Emoji", "Segoe UI Emoji", system-ui, sans-serif';
  ctx.fillText(icon, bx + 22, by + bh / 2 + 1);
  const signText = t(label || 'FRESH & TASTY').toUpperCase();
  ctx.fillStyle = CREAM;
  let signSize = 16;
  const setSignFont = (): void => {
    ctx.font = `800 ${signSize}px "Baloo 2", system-ui, sans-serif`;
  };
  setSignFont();
  const maxW = bw - 52;
  while (ctx.measureText(signText).width > maxW && signSize > 8) {
    signSize -= 0.5;
    setSignFont();
  }
  ctx.fillText(signText, bx + 34 + maxW / 2, by + bh / 2 + 1);

  // Striped awning, raised high so there is an open serving window beneath
  // it where the stall's vendor actually stands.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(8, top + 40);
  ctx.lineTo(w - 8, top + 40);
  ctx.lineTo(w - 22, top + 68);
  ctx.lineTo(22, top + 68);
  ctx.closePath();
  ctx.clip();
  const stripe = (w - 8) / 8;
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? s.a : s.b;
    ctx.fillRect(8 + i * stripe, top + 36, stripe + 1, 36);
  }
  ctx.restore();
  fillAt(ctx, s.a, () => {
    for (let i = 0; i < 8; i += 1) {
      const x = 8 + stripe * (i + 0.5);
      ellipse(ctx, x, top + 68, stripe / 2 - 1, 7);
    }
  });
  fillAt(ctx, rgba('#34263f', 0.16), () => rr(ctx, 22, top + 64, w - 44, 4, 2));

  // Counter: a thick top board and a panelled front dressed with bunting and
  // a little chalk menu, so no stall reads as an empty box.
  fillAt(ctx, '#c89a6a', () => rr(ctx, 14, top + 112, w - 28, 14, 5));
  fillAt(ctx, 'rgba(255,255,255,0.35)', () => rr(ctx, 14, top + 112, w - 28, 4, 2));
  fillAt(ctx, '#a97c51', () => rr(ctx, 20, top + 126, w - 40, 50, 6));
  fillAt(ctx, s.b, () => rr(ctx, 28, top + 132, w - 56, 38, 5));
  strokeAt(ctx, rgba('#34263f', 0.08), 1.4, () => {
    for (let x = 46; x < w - 30; x += 18) {
      ctx.moveTo(x, top + 134);
      ctx.lineTo(x, top + 168);
    }
  });
  // Bunting sagging across the counter front.
  strokeAt(ctx, 'rgba(52,38,63,0.35)', 1.2, () => {
    ctx.moveTo(30, top + 136);
    ctx.quadraticCurveTo(w / 2, top + 146, w - 30, top + 136);
  });
  const flagCols = [s.a, CORAL, SUN, MINT, SKY, GRAPE];
  for (let i = 0; i < 7; i += 1) {
    const ft = (i + 0.5) / 7;
    const fx = 30 + (w - 60) * ft;
    const fy = top + 136 + Math.sin(Math.PI * ft) * 9;
    fillAt(ctx, flagCols[i % flagCols.length], () => {
      ctx.moveTo(fx - 5, fy);
      ctx.lineTo(fx + 5, fy);
      ctx.lineTo(fx, fy + 9);
      ctx.closePath();
    });
  }
  // Chalk menu board on the counter front.
  fillAt(ctx, '#3b2e44', () => rr(ctx, w / 2 - 34, top + 148, 68, 20, 4));
  strokeAt(ctx, 'rgba(255,246,230,0.8)', 1.4, () => {
    ctx.moveTo(w / 2 - 26, top + 155);
    ctx.lineTo(w / 2 + 12, top + 155);
    ctx.moveTo(w / 2 - 26, top + 161);
    ctx.lineTo(w / 2 + 4, top + 161);
  });
  ctx.font = '11px "Noto Color Emoji", "Segoe UI Emoji", system-ui, sans-serif';
  ctx.fillText(icon, w / 2 + 22, top + 158);

  // Counter treats cluster to the left and right, leaving the middle of the
  // serving window clear for the vendor.
  const ty = top + 44;
  if (s.item === 'pop') {
    for (const [i, x] of [40, 64, 150].entries()) {
      fillAt(ctx, i % 2 ? CREAM : CORAL, () => {
        ctx.moveTo(x - 10, ty + 78);
        ctx.lineTo(x + 10, ty + 78);
        ctx.lineTo(x + 6, ty + 56);
        ctx.lineTo(x - 6, ty + 56);
        ctx.closePath();
      });
      fillAt(ctx, '#fff0b8', () => ellipse(ctx, x, ty + 56, 8, 5));
    }
  } else if (s.item === 'lemon') {
    fillAt(ctx, 'rgba(255,255,255,0.55)', () => rr(ctx, 38, ty + 44, 24, 36, 6));
    fillAt(ctx, '#ffd94a', () => {
      ellipse(ctx, 50, ty + 66, 9, 6);
      ellipse(ctx, 56, ty + 72, 7, 5, 0.5);
      ellipse(ctx, 43, ty + 73, 6, 4.5, -0.4);
    });
    fillAt(ctx, '#6fbf7e', () => ellipse(ctx, 56, ty + 44, 4, 2, -0.6));
    fillAt(ctx, 'rgba(255,255,255,0.55)', () => rr(ctx, 138, ty + 56, 16, 24, 4));
    fillAt(ctx, '#ffd94a', () => ellipse(ctx, 146, ty + 72, 6, 4));
  } else if (s.item === 'ice') {
    for (const [i, x] of [40, 64, 150].entries()) {
      fillAt(ctx, '#d9a066', () => {
        ctx.moveTo(x - 6, ty + 58);
        ctx.lineTo(x + 6, ty + 58);
        ctx.lineTo(x, ty + 78);
        ctx.closePath();
      });
      fillAt(ctx, ['#ffb3c1', '#a8e6cf', '#ffe29a'][i], () => ellipse(ctx, x, ty + 52, 8, 9));
      fillAt(ctx, '#ffffff', () => ellipse(ctx, x - 2, ty + 49, 3, 2, -0.5));
    }
  } else if (s.item === 'coffee') {
    for (const [i, x] of [46, 150].entries()) {
      fillAt(ctx, '#fffaf0', () => ellipse(ctx, x, ty + 77, 13, 3));
      fillAt(ctx, '#fffaf0', () => rr(ctx, x - 9, ty + 59, 18, 16, 5));
      strokeAt(ctx, '#fffaf0', 2.4, () => ctx.arc(x + 10, ty + 67, 4.4, -Math.PI / 2, Math.PI / 2));
      fillAt(ctx, '#8a5a3a', () => ellipse(ctx, x, ty + 60, 8, 2.6));
      fillAt(ctx, '#d9a06a', () => ellipse(ctx, x, ty + 60, 5, 1.7));
      strokeAt(ctx, 'rgba(255,255,255,0.75)', 1.6, () => {
        const sway = i === 0 ? -1 : 1;
        ctx.moveTo(x - 4, ty + 55);
        ctx.quadraticCurveTo(x - 4 + sway * 6, ty + 50, x - 4, ty + 45);
        ctx.moveTo(x + 3, ty + 54);
        ctx.quadraticCurveTo(x + 3 - sway * 5, ty + 49, x + 3, ty + 44);
      });
    }
    fillAt(ctx, '#fff4dc', () => {
      ctx.moveTo(132, ty + 78);
      ctx.lineTo(154, ty + 78);
      ctx.lineTo(146, ty + 58);
      ctx.closePath();
    });
    fillAt(ctx, '#ff9eb5', () => {
      ctx.moveTo(141, ty + 66);
      ctx.lineTo(150, ty + 68);
      ctx.lineTo(146, ty + 58);
      ctx.closePath();
    });
    fillAt(ctx, '#d63d4f', () => ellipse(ctx, 146, ty + 56, 3.4, 3.4));
  } else if (s.item === 'dish') {
    fillAt(ctx, '#fffaf0', () => {
      ctx.moveTo(34, ty + 60);
      ctx.lineTo(80, ty + 60);
      ctx.quadraticCurveTo(78, ty + 78, 57, ty + 78);
      ctx.quadraticCurveTo(36, ty + 78, 34, ty + 60);
      ctx.closePath();
    });
    fillAt(ctx, '#e2574c', () => rr(ctx, 40, ty + 69, 34, 4, 2));
    fillAt(ctx, '#ffd166', () => {
      ellipse(ctx, 47, ty + 59, 8, 4, 0.3);
      ellipse(ctx, 58, ty + 58, 8, 4, -0.2);
      ellipse(ctx, 68, ty + 59, 6, 3.5, 0.1);
    });
    fillAt(ctx, '#6fbf7e', () => {
      ellipse(ctx, 51, ty + 55, 3, 1.6);
      ellipse(ctx, 64, ty + 55, 3, 1.6);
    });
    strokeAt(ctx, 'rgba(255,255,255,0.75)', 1.6, () => {
      ctx.moveTo(49, ty + 50);
      ctx.quadraticCurveTo(45, ty + 44, 50, ty + 39);
      ctx.moveTo(63, ty + 50);
      ctx.quadraticCurveTo(67, ty + 44, 62, ty + 39);
    });
    fillAt(ctx, '#d99a58', () => rr(ctx, 130, ty + 69, 32, 9, 4));
    fillAt(ctx, '#7a4a2e', () => rr(ctx, 128, ty + 63, 36, 6, 3));
    fillAt(ctx, '#ffc857', () => {
      ctx.moveTo(130, ty + 63);
      ctx.lineTo(162, ty + 63);
      ctx.lineTo(156, ty + 68);
      ctx.lineTo(144, ty + 64);
      ctx.lineTo(136, ty + 68);
      ctx.closePath();
    });
    fillAt(ctx, '#6fbf7e', () => ellipse(ctx, 146, ty + 61, 17, 3.4));
    fillAt(ctx, '#e0a35f', () => ellipse(ctx, 146, ty + 56, 16, 9));
    fillAt(ctx, '#fff3d0', () => {
      ellipse(ctx, 139, ty + 53, 1.6, 1);
      ellipse(ctx, 146, ty + 51, 1.6, 1);
      ellipse(ctx, 153, ty + 53, 1.6, 1);
    });
  } else if (s.item === 'floss') {
    for (const x of [42, 66, 150]) {
      strokeAt(ctx, '#c89a6a', 2.4, () => {
        ctx.moveTo(x, ty + 78);
        ctx.lineTo(x, ty + 61);
      });
      fillAt(ctx, '#ffb3d1', () => {
        ellipse(ctx, x - 6, ty + 53, 10, 9);
        ellipse(ctx, x + 6, ty + 52, 10, 9);
        ellipse(ctx, x, ty + 46, 10, 10);
        ellipse(ctx, x, ty + 56, 9, 7);
      });
      fillAt(ctx, '#ffe0ec', () => {
        ellipse(ctx, x - 4, ty + 42, 4.6, 3.2, -0.4);
        ellipse(ctx, x + 4, ty + 50, 3.2, 2.4, 0.3);
      });
    }
  } else if (s.item === 'toffee') {
    for (const x of [38, 60, 140, 162]) {
      strokeAt(ctx, '#c89a6a', 2.6, () => {
        ctx.moveTo(x, ty + 78);
        ctx.lineTo(x, ty + 63);
      });
      fillAt(ctx, '#e6384f', () => ellipse(ctx, x, ty + 55, 10, 10));
      fillAt(ctx, '#b3273c', () => ellipse(ctx, x + 3, ty + 58, 5, 4, 0.4));
      fillAt(ctx, 'rgba(255,255,255,0.7)', () => ellipse(ctx, x - 3.4, ty + 51, 3.2, 4.4, -0.4));
    }
  } else if (s.item === 'pretzel') {
    for (const x of [48, 150]) {
      strokeAt(ctx, '#a8692a', 7, () => {
        ellipse(ctx, x, ty + 62, 15, 11);
        ctx.moveTo(x - 9, ty + 68);
        ctx.quadraticCurveTo(x - 2, ty + 52, x, ty + 64);
        ctx.quadraticCurveTo(x + 2, ty + 52, x + 9, ty + 68);
      });
      strokeAt(ctx, '#d99b4e', 4, () => {
        ellipse(ctx, x, ty + 62, 15, 11);
        ctx.moveTo(x - 9, ty + 68);
        ctx.quadraticCurveTo(x - 2, ty + 52, x, ty + 64);
        ctx.quadraticCurveTo(x + 2, ty + 52, x + 9, ty + 68);
      });
      fillAt(ctx, '#fffaf0', () => ellipse(ctx, x - 6, ty + 56, 1.5, 1.1));
      fillAt(ctx, '#fffaf0', () => ellipse(ctx, x + 5, ty + 54, 1.4, 1));
      fillAt(ctx, '#fffaf0', () => ellipse(ctx, x + 1, ty + 67, 1.5, 1.1));
    }
  } else {
    for (const [i, x] of [36, 58, 142, 164].entries()) {
      const cols = [CORAL, SUN, MINT, SKY][i];
      strokeAt(ctx, 'rgba(52,38,63,0.3)', 1, () => {
        ctx.moveTo(x, ty + 78);
        ctx.quadraticCurveTo(x + (i % 2 ? 8 : -8), ty + 60, x + (i % 2 ? 4 : -4), ty + 42);
      });
      fillAt(ctx, cols, () => ellipse(ctx, x + (i % 2 ? 4 : -4), ty + 38, 8, 9));
      fillAt(ctx, rgba('#ffffff', 0.4), () => ellipse(ctx, x + (i % 2 ? 2 : -6), ty + 34, 2.6, 3, -0.4));
    }
  }
}

function flowers(ctx: Ctx, w: number, h: number, variant: number): void {
  shadow(ctx, w, h, 44, 10);
  const base = h - 8;
  fillAt(ctx, '#5aa870', () => {
    ellipse(ctx, 22, base - 12, 20, 12);
    ellipse(ctx, w - 24, base - 14, 22, 13);
    ellipse(ctx, w / 2, base - 16, 26, 14);
  });
  const palettes = [
    ['#ff8fa3', '#ffd6a1', '#fff0b8'],
    ['#ffc857', '#ff9b8b', '#fff6e6'],
    ['#c9a7ff', '#ffb3d1', '#ffffff'],
  ];
  const cols = palettes[variant % palettes.length];
  const rng = mulberry32(31 + variant);
  for (let i = 0; i < 22; i += 1) {
    const x = 12 + rng() * (w - 24);
    const y = base - 6 - rng() * 22;
    const stem = y + 10 + rng() * 8;
    ctx.strokeStyle = '#3f8d5c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, stem);
    ctx.quadraticCurveTo(x + 2, y + 5, x, y);
    ctx.stroke();
    const c = cols[i % cols.length];
    for (let p = 0; p < 5; p += 1) {
      const a = (p / 5) * Math.PI * 2;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd54a';
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function topiary(ctx: Ctx, w: number, h: number, variant: number): void {
  shadow(ctx, w, h, 30, 9);
  const base = h - 8;
  fillAt(ctx, '#b98a5e', () => {
    ctx.moveTo(w / 2 - 20, base);
    ctx.lineTo(w / 2 + 20, base);
    ctx.lineTo(w / 2 + 15, base - 18);
    ctx.lineTo(w / 2 - 15, base - 18);
    ctx.closePath();
  });
  fillAt(ctx, '#8fcf7e', () => ellipse(ctx, w / 2, base - 20, 26, 9));
  if (variant === 0) {
    fillAt(ctx, '#4fae78', () => {
      ellipse(ctx, w / 2, base - 52, 28, 30);
      ellipse(ctx, w / 2, base - 86, 20, 19);
      ellipse(ctx, w / 2 - 15, base - 102, 8, 9);
      ellipse(ctx, w / 2 + 15, base - 102, 8, 9);
    });
    fillAt(ctx, '#6cc48c', () => {
      ellipse(ctx, w / 2 - 8, base - 58, 12, 14, -0.3);
      ellipse(ctx, w / 2 - 5, base - 90, 8, 7, -0.3);
    });
    fillAt(ctx, '#2f6b4a', () => {
      ellipse(ctx, w / 2 - 6, base - 86, 2.4, 3);
      ellipse(ctx, w / 2 + 6, base - 86, 2.4, 3);
      ellipse(ctx, w / 2, base - 80, 4, 3);
    });
  } else {
    fillAt(ctx, '#4fae78', () => {
      ellipse(ctx, w / 2, base - 40, 28, 24);
      ellipse(ctx, w / 2, base - 72, 23, 20);
      ellipse(ctx, w / 2, base - 100, 17, 15);
      ellipse(ctx, w / 2, base - 122, 10, 10);
    });
    strokeAt(ctx, 'rgba(255,255,255,0.35)', 2, () => {
      ctx.moveTo(w / 2 - 18, base - 46);
      ctx.quadraticCurveTo(w / 2 + 22, base - 58, w / 2 - 14, base - 76);
      ctx.quadraticCurveTo(w / 2 + 16, base - 86, w / 2 - 9, base - 104);
    });
  }
  fillAt(ctx, '#ff8fa3', () => {
    ellipse(ctx, w / 2 - 20, base - 66, 4, 4);
    ellipse(ctx, w / 2 + 22, base - 54, 4, 4);
    ellipse(ctx, w / 2 + 8, base - 112, 4, 4);
  });
}

function fence(ctx: Ctx, w: number, h: number): void {
  shadow(ctx, w, h, w / 2 - 6, 5);
  const base = h - 8;
  fillAt(ctx, '#f7ead2', () => {
    rr(ctx, 0, base - 34, w, 5, 2);
    rr(ctx, 0, base - 18, w, 5, 2);
  });
  fillAt(ctx, '#efe0c4', () => {
    for (let i = 0; i < 5; i += 1) {
      const x = 8 + i * 28;
      rr(ctx, x, base - 42, 9, 42, 3);
      ctx.moveTo(x + 1, base - 46);
      ctx.lineTo(x + 4.5, base - 54);
      ctx.lineTo(x + 8, base - 46);
      ctx.closePath();
    }
  });
  fillAt(ctx, '#d8c3a0', () => {
    for (let i = 0; i < 5; i += 1) rr(ctx, 14 + i * 28, base - 40, 3, 38, 1);
  });
  fillAt(ctx, '#c9b28d', () => {
    rr(ctx, 2, base - 8, 10, 8, 2);
    rr(ctx, w - 12, base - 8, 10, 8, 2);
  });
}

function arch(ctx: Ctx, w: number, h: number): void {
  shadow(ctx, w, h, w / 2 - 20, 12);
  const base = h - 12;
  fillAt(ctx, '#ffe6c9', () => {
    rr(ctx, 28, base - 168, 40, 168, 8);
    rr(ctx, w - 68, base - 168, 40, 168, 8);
  });
  fillAt(ctx, '#f4cfa8', () => {
    rr(ctx, 28, base - 168, 12, 168, 6);
    rr(ctx, w - 52, base - 168, 12, 168, 6);
  });
  fillAt(ctx, '#ffb3a7', () => {
    rr(ctx, 20, base - 184, 56, 22, 8);
    rr(ctx, w - 76, base - 184, 56, 22, 8);
  });
  fillAt(ctx, '#ff8f7f', () => {
    ctx.moveTo(60, base - 150);
    ctx.quadraticCurveTo(w / 2, base - 246, w - 60, base - 150);
    ctx.lineTo(w - 60, base - 92);
    ctx.quadraticCurveTo(w / 2, base - 146, 60, base - 92);
    ctx.closePath();
  });
  fillAt(ctx, '#ffb09e', () => {
    ctx.moveTo(66, base - 148);
    ctx.quadraticCurveTo(w / 2, base - 238, w - 66, base - 148);
    ctx.lineTo(w - 66, base - 102);
    ctx.quadraticCurveTo(w / 2, base - 152, 66, base - 102);
    ctx.closePath();
  });
  fillAt(ctx, CREAM, () => rr(ctx, 82, base - 178, w - 164, 54, 26));
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 42px "Baloo 2", system-ui, sans-serif';
  ctx.fillText('togetherland', w / 2, base - 148);
  ctx.fillStyle = CORAL;
  ctx.font = '800 16px "Baloo 2", system-ui, sans-serif';
  ctx.fillText(t('A TINY SHARED THEME PARK'), w / 2, base - 112);

  const flagCols = [CORAL, SUN, MINT, SKY, GRAPE];
  ctx.strokeStyle = 'rgba(52,38,63,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, base - 190);
  ctx.quadraticCurveTo(w / 2, base - 160, w - 40, base - 190);
  ctx.stroke();
  for (let i = 0; i < 9; i += 1) {
    const t = (i + 0.5) / 9;
    const x = 40 + (w - 80) * t;
    const y = base - 190 + Math.sin(Math.PI * t) * 30;
    fillAt(ctx, flagCols[i % flagCols.length], () => {
      ctx.moveTo(x - 9, y);
      ctx.lineTo(x + 9, y);
      ctx.lineTo(x, y + 16);
      ctx.closePath();
    });
  }
  for (const px of [48, w - 48]) {
    fillAt(ctx, '#fff2b8', () => ellipse(ctx, px, base - 196, 11, 12));
    fillAt(ctx, rgba(SUN, 0.35), () => ellipse(ctx, px, base - 196, 18, 19));
  }
}

function bandstand(ctx: Ctx, w: number, h: number): void {
  shadow(ctx, w, h, w / 2 - 18, 12);
  const base = h - 12;
  fillAt(ctx, '#d9b483', () => {
    ctx.moveTo(26, base - 20);
    ctx.lineTo(w - 26, base - 20);
    ctx.lineTo(w / 2 + 92, base - 74);
    ctx.lineTo(w / 2 - 92, base - 74);
    ctx.closePath();
  });
  fillAt(ctx, '#f0d3a5', () => {
    ctx.moveTo(34, base - 24);
    ctx.lineTo(w - 34, base - 24);
    ctx.lineTo(w / 2 + 84, base - 70);
    ctx.lineTo(w / 2 - 84, base - 70);
    ctx.closePath();
  });
  fillAt(ctx, '#c39a6c', () => rr(ctx, 20, base - 22, w - 40, 10, 5));
  fillAt(ctx, '#e3c094', () => {
    rr(ctx, w / 2 - 34, base - 6, 68, 8, 3);
    rr(ctx, w / 2 - 26, base - 14, 52, 9, 3);
  });
  fillAt(ctx, '#fff0d6', () => {
    for (const x of [56, w - 68, 96, w - 108]) rr(ctx, x, base - 150, 12, 78, 5);
  });
  fillAt(ctx, '#d8b994', () => {
    for (const x of [58, w - 66, 98, w - 106]) rr(ctx, x, base - 150, 3, 78, 2);
  });
  fillAt(ctx, '#ff9b8b', () => {
    ctx.moveTo(w / 2, base - 218);
    ctx.quadraticCurveTo(w / 2 + 92, base - 186, w / 2 + 122, base - 148);
    ctx.quadraticCurveTo(w / 2, base - 118, w / 2 - 122, base - 148);
    ctx.quadraticCurveTo(w / 2 - 92, base - 186, w / 2, base - 218);
    ctx.closePath();
  });
  fillAt(ctx, '#ffc0ae', () => {
    ctx.moveTo(w / 2, base - 214);
    ctx.quadraticCurveTo(w / 2 + 62, base - 190, w / 2 + 86, base - 160);
    ctx.quadraticCurveTo(w / 2, base - 130, w / 2 - 86, base - 160);
    ctx.quadraticCurveTo(w / 2 - 62, base - 190, w / 2, base - 214);
    ctx.closePath();
  });
  const stripeCols = [CREAM, CORAL, SUN, MINT, SKY, GRAPE];
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w / 2, base - 214);
  ctx.quadraticCurveTo(w / 2 + 62, base - 190, w / 2 + 86, base - 160);
  ctx.quadraticCurveTo(w / 2, base - 130, w / 2 - 86, base - 160);
  ctx.quadraticCurveTo(w / 2 - 62, base - 190, w / 2, base - 214);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = stripeCols[i % stripeCols.length];
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(w / 2, base - 220);
    ctx.lineTo(w / 2 + (i - 5) * 28, base - 120);
    ctx.lineTo(w / 2 + (i - 4.2) * 28, base - 120);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  fillAt(ctx, '#ffd9a0', () => ellipse(ctx, w / 2, base - 220, 10, 8));
  fillAt(ctx, '#fff2b8', () => {
    for (let i = 0; i < 9; i += 1) {
      const t = i / 8;
      const x = w / 2 - 104 + t * 208;
      const y = base - 152 + Math.sin(Math.PI * t) * -22;
      ellipse(ctx, x, y, 3.2, 3.2);
    }
  });
  fillAt(ctx, rgba(SUN, 0.25), () => ellipse(ctx, w / 2, base - 160, 112, 34));
}

function signpost(ctx: Ctx, w: number, h: number, _variant: number, label = ''): void {
  shadow(ctx, w, h, 16, 5);
  const base = h - 8;
  fillAt(ctx, '#9a7148', () => rr(ctx, w / 2 - 4, base - 88, 8, 88, 3));
  fillAt(ctx, '#b98a5e', () => rr(ctx, w / 2 - 2, base - 86, 3, 82, 1.5));
  // label carries per-signpost distances as 'leftDist|rightDist' (feedback 10.4).
  const [distL, distR] = label.split('|');
  const boards = [
    { y: base - 86, dir: -1, label: distL ? `Sky Wheel · ${distL}` : 'Sky Wheel' },
    { y: base - 62, dir: 1, label: distR ? `Snack Lane · ${distR}` : 'Snack Lane' },
  ];
  boards.forEach((b, i) => {
    const bw = 100;
    const x = b.dir === 1 ? w / 2 - 6 : w / 2 - bw + 6;
    fillAt(ctx, i === 0 ? '#fff0d2' : '#ffe6b8', () => rr(ctx, x, b.y, bw, 20, 6));
    fillAt(ctx, '#d8bb90', () => rr(ctx, x, b.y + 17, bw, 3, 1.5));
    ctx.fillStyle = INK;
    ctx.font = '700 10px "Nunito", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t(b.label), x + bw / 2, b.y + 10);
    fillAt(ctx, '#b98a5e', () => {
      ctx.moveTo(b.dir === 1 ? x + bw : x, b.y + 10);
      ctx.lineTo(b.dir === 1 ? x + bw + 7 : x - 7, b.y + 10);
      ctx.lineTo(b.dir === 1 ? x + bw : x, b.y + 3);
      ctx.closePath();
    });
  });
}

function hereBoard(ctx: Ctx, w: number, h: number, label = ''): void {
  shadow(ctx, w, h, 30, 8);
  const base = h - 8;
  // Two stout posts and a framed notice board (feedback 10.4).
  fillAt(ctx, '#7c5636', () => { rr(ctx, w / 2 - 96, base - 74, 12, 74, 3); rr(ctx, w / 2 + 84, base - 74, 12, 74, 3); });
  fillAt(ctx, '#8a5f3c', () => rr(ctx, 10, 12, w - 20, 132, 10));
  fillAt(ctx, '#6f4a2c', () => rr(ctx, 10, 132, w - 20, 12, 5));
  fillAt(ctx, '#fff3d9', () => rr(ctx, 24, 26, w - 48, 104, 6));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8a5f3c';
  ctx.font = '800 21px "Nunito", system-ui, sans-serif';
  ctx.fillText(t('📍 You are here'), w / 2, 54);
  ctx.fillStyle = '#b3541e';
  ctx.font = '800 25px "Nunito", system-ui, sans-serif';
  ctx.fillText(t(label || 'Togetherland'), w / 2, 90);
  ctx.fillStyle = INK;
  ctx.font = '700 13px "Nunito", system-ui, sans-serif';
  ctx.fillText(t('Follow the wooden signs'), w / 2, 118);
}

function bin(ctx: Ctx, w: number, h: number): void {
  shadow(ctx, w, h, 14, 5);
  const base = h - 8;
  fillAt(ctx, '#6f9c80', () => rr(ctx, 8, base - 40, w - 16, 40, 7));
  fillAt(ctx, '#88b89a', () => rr(ctx, 11, base - 38, 7, 34, 3));
  fillAt(ctx, '#4c6f5a', () => rr(ctx, 4, base - 44, w - 8, 9, 4));
  fillAt(ctx, '#3f2f4c', () => rr(ctx, w / 2 - 6, base - 47, 12, 3, 1.5));
  fillAt(ctx, '#fff6e6', () => {
    ctx.beginPath();
    ctx.arc(w / 2, base - 24, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  fillAt(ctx, '#4c6f5a', () => rr(ctx, w / 2 - 2, base - 30, 4, 7, 1));
  fillAt(ctx, '#4c6f5a', () => rr(ctx, w / 2 - 2, base - 22, 4, 3, 1));
}

function balloonCart(ctx: Ctx, w: number, h: number): void {
  shadow(ctx, w, h, 30, 8);
  const base = h - 8;
  fillAt(ctx, '#c49a6c', () => rr(ctx, 12, base - 36, w - 24, 34, 7));
  fillAt(ctx, '#f6dfb8', () => rr(ctx, 16, base - 33, w - 32, 10, 4));
  fillAt(ctx, '#8a6748', () => {
    rr(ctx, 16, base - 4, 6, 6, 2);
    rr(ctx, w - 22, base - 4, 6, 6, 2);
  });
  const cols = [CORAL, SUN, MINT, SKY, GRAPE];
  for (let i = 0; i < 7; i += 1) {
    const x = 22 + (i / 6) * (w - 44);
    const y = base - 60 - (i % 3) * 16;
    strokeAt(ctx, 'rgba(52,38,63,0.35)', 1, () => {
      ctx.moveTo(x, base - 34);
      ctx.quadraticCurveTo(x + 8, base - 50, x, y + 10);
    });
    fillAt(ctx, cols[i % cols.length], () => ellipse(ctx, x, y, 10, 12));
    fillAt(ctx, rgba('#ffffff', 0.4), () => ellipse(ctx, x - 3, y - 4, 3, 4, -0.4));
  }
}

function photoBooth(ctx: Ctx, w: number, h: number): void {
  const base = h - 10;
  shadow(ctx, w, h, 64, 14);

  // Woven welcome mat right at the booth doorway
  fillAt(ctx, '#e14d4d', () => rr(ctx, w / 2 - 42, base - 10, 84, 16, 6));
  fillAt(ctx, '#fff3dc', () => rr(ctx, w / 2 - 36, base - 8, 72, 12, 4));
  fillAt(ctx, '#ff6b6b', () => rr(ctx, w / 2 - 22, base - 5, 44, 6, 3));

  // Main wooden cabinet body
  const left = 14;
  const bodyW = w - 28;
  const bodyTop = 44;
  const bodyH = base - bodyTop - 6;
  fillAt(ctx, '#6e4c36', () => rr(ctx, left - 2, bodyTop - 2, bodyW + 4, bodyH + 4, 12));
  fillAt(ctx, '#fff6e6', () => rr(ctx, left, bodyTop, bodyW, bodyH, 10));

  // Side accent stripes on the left camera panel
  fillAt(ctx, '#ff6b6b', () => rr(ctx, left + 4, bodyTop + 12, 50, bodyH - 18, 6));
  fillAt(ctx, '#fff6e6', () => rr(ctx, left + 10, bodyTop + 18, 38, bodyH - 30, 5));

  // Camera lens bezel + glowing READY light + coin slot
  fillAt(ctx, '#34263f', () => ellipse(ctx, left + 29, bodyTop + 36, 12, 12));
  fillAt(ctx, '#80bfff', () => ellipse(ctx, left + 29, bodyTop + 36, 7.5, 7.5));
  fillAt(ctx, '#ffffff', () => ellipse(ctx, left + 26.5, bodyTop + 33.5, 2.5, 2.5));
  fillAt(ctx, '#5fd3ad', () => ellipse(ctx, left + 29, bodyTop + 56, 4, 4));
  fillAt(ctx, '#c79a6a', () => rr(ctx, left + 18, bodyTop + 67, 22, 14, 3));
  fillAt(ctx, '#34263f', () => rr(ctx, left + 27, bodyTop + 70, 3, 8, 1));

  // Photo strip dispenser chute + tiny peeking souvenir strip
  fillAt(ctx, '#34263f', () => rr(ctx, left + 15, bodyTop + 92, 28, 22, 4));
  fillAt(ctx, '#fffaf0', () => rr(ctx, left + 21, bodyTop + 95, 16, 26, 2));
  fillAt(ctx, '#ff9f9b', () => rr(ctx, left + 23, bodyTop + 97, 12, 6, 1));
  fillAt(ctx, '#ffc857', () => rr(ctx, left + 23, bodyTop + 105, 12, 6, 1));
  fillAt(ctx, '#80bfff', () => rr(ctx, left + 23, bodyTop + 113, 12, 6, 1));

  // Right side: open booth doorway with warm peach interior & stool
  const doorX = left + 58;
  const doorW = bodyW - 66;
  const doorY = bodyTop + 14;
  const doorH = bodyH - 18;
  fillAt(ctx, '#47304d', () => rr(ctx, doorX, doorY, doorW, doorH, 8));
  fillAt(ctx, '#ffe2cc', () => rr(ctx, doorX + 3, doorY + 3, doorW - 6, doorH - 6, 6));
  // Tiny posing stool inside
  fillAt(ctx, '#8a6748', () => {
    rr(ctx, doorX + 18, doorY + doorH - 22, 24, 6, 3);
    rr(ctx, doorX + 21, doorY + doorH - 17, 4, 14, 2);
    rr(ctx, doorX + 35, doorY + doorH - 17, 4, 14, 2);
  });
  // Pleated velvet coral curtain pulled softly to the right
  fillAt(ctx, '#e14d4d', () => {
    ctx.moveTo(doorX + 2, doorY + 4);
    ctx.lineTo(doorX + doorW - 4, doorY + 4);
    ctx.lineTo(doorX + doorW - 4, doorY + doorH - 6);
    ctx.lineTo(doorX + doorW - 18, doorY + doorH - 6);
    ctx.quadraticCurveTo(doorX + doorW - 14, doorY + doorH * 0.52, doorX + doorW - 26, doorY + 4);
    ctx.closePath();
  });
  fillAt(ctx, '#ff6b6b', () => rr(ctx, doorX + doorW - 14, doorY + 4, 8, doorH - 10, 3));
  fillAt(ctx, '#ffc857', () => rr(ctx, doorX + doorW - 18, doorY + doorH * 0.55, 14, 5, 2));
  // Brass curtain rod
  fillAt(ctx, '#ffc857', () => rr(ctx, doorX, doorY + 1, doorW, 5, 2.5));

  // Scalloped awning strip
  fillAt(ctx, '#ff6b6b', () => rr(ctx, left - 6, bodyTop - 6, bodyW + 12, 16, 6));
  for (let i = 0; i < 6; i += 1) {
    const cx = left - 2 + ((bodyW + 4) / 6) * (i + 0.5);
    fillAt(ctx, i % 2 === 0 ? '#ff6b6b' : '#fff3dc', () => ellipse(ctx, cx, bodyTop + 10, 10, 6));
  }

  // Top marquee sign with warm carnival bulbs
  const mx = 18;
  const mw = w - 36;
  const my = 8;
  const mh = 32;
  fillAt(ctx, '#34263f', () => rr(ctx, mx - 2, my - 2, mw + 4, mh + 4, 10));
  fillAt(ctx, '#e14d4d', () => rr(ctx, mx, my, mw, mh, 8));
  for (let i = 0; i < 7; i += 1) {
    const bx = mx + 10 + (i / 6) * (mw - 20);
    fillAt(ctx, '#fff3b8', () => ellipse(ctx, bx, my + 4, 2.4, 2.4));
    fillAt(ctx, '#fff3b8', () => ellipse(ctx, bx, my + mh - 4, 2.4, 2.4));
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fffaf0';
  ctx.font = '800 13.5px "Baloo 2", system-ui, sans-serif';
  ctx.fillText('📷 ' + t('PHOTO'), w / 2, my + mh / 2 + 1);
}

function picnic(ctx: Ctx, w: number, h: number): void {
  shadow(ctx, w, h, 44, 10);
  const base = h - 8;
  fillAt(ctx, '#c9e4d0', () => rr(ctx, 14, base - 26, w - 28, 26, 8));
  fillAt(ctx, '#ffd6dc', () => rr(ctx, 22, base - 30, w - 44, 6, 3));
  fillAt(ctx, '#b4875d', () => rr(ctx, 20, base - 36, w - 40, 5, 2));
  fillAt(ctx, '#b4875d', () => {
    rr(ctx, 26, base - 10, 6, 14, 2);
    rr(ctx, w - 32, base - 10, 6, 14, 2);
  });
  fillAt(ctx, '#fff6e6', () => ellipse(ctx, w / 2 - 16, base - 32, 12, 5));
  fillAt(ctx, '#ff8b8b', () => ellipse(ctx, w / 2 - 16, base - 33, 5, 2.6));
  fillAt(ctx, '#ffd94a', () => ellipse(ctx, w / 2 + 16, base - 32, 8, 4));
}

function foodTruck(ctx: Ctx, w: number, h: number, variant: number): void {
  shadow(ctx, w, h, 122, 14);
  const base = h - 12;
  const schemes = [
    { a: CORAL, b: CREAM },
    { a: MINT, b: '#fff3cf' },
    { a: SUN, b: '#ffe1e7' },
  ];
  const s = schemes[variant % schemes.length];
  const bodyTop = base - 112;

  // Wheels with hubcaps.
  for (const wx of [62, w - 66]) {
    fillAt(ctx, '#3c3346', () => ellipse(ctx, wx, base - 15, 17, 17));
    fillAt(ctx, '#d9cdb4', () => ellipse(ctx, wx, base - 15, 7, 7));
    fillAt(ctx, '#8a7f9e', () => ellipse(ctx, wx, base - 15, 3, 3));
  }

  // Body and cab.
  fillAt(ctx, s.a, () => rr(ctx, 22, bodyTop, w - 44, 92, 12));
  fillAt(ctx, 'rgba(255,255,255,0.16)', () => rr(ctx, 22, bodyTop, w - 44, 20, 10));
  fillAt(ctx, s.b, () => rr(ctx, 22, base - 44, w - 44, 10, 5));
  fillAt(ctx, '#3c3346', () => rr(ctx, w - 40, base - 34, 20, 8, 3));
  fillAt(ctx, '#fff3c4', () => ellipse(ctx, w - 30, bodyTop + 58, 4, 5));
  fillAt(ctx, 'rgba(127,191,255,0.85)', () => {
    ctx.beginPath();
    ctx.moveTo(w - 52, bodyTop + 14);
    ctx.lineTo(w - 34, bodyTop + 14);
    ctx.lineTo(w - 30, bodyTop + 40);
    ctx.lineTo(w - 52, bodyTop + 40);
    ctx.closePath();
    ctx.fill();
  });

  // Serving hatch with striped awning and counter.
  fillAt(ctx, '#3b2e44', () => rr(ctx, 38, bodyTop + 20, 128, 54, 8));
  fillAt(ctx, '#54406b', () => rr(ctx, 44, bodyTop + 26, 116, 42, 6));
  ctx.save();
  ctx.beginPath();
  ctx.rect(34, bodyTop + 2, 136, 22);
  ctx.clip();
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? s.a : s.b;
    ctx.fillRect(34 + i * 17, bodyTop, 18, 26);
  }
  ctx.restore();
  fillAt(ctx, s.a, () => {
    for (let i = 0; i < 8; i += 1) ellipse(ctx, 42 + i * 17, bodyTop + 22, 7.5, 5);
  });
  fillAt(ctx, '#8a5a3c', () => rr(ctx, 32, bodyTop + 74, 140, 8, 3));
  // Little treats waiting on the counter.
  fillAt(ctx, '#d9a066', () => {
    ctx.beginPath();
    ctx.moveTo(56, bodyTop + 62);
    ctx.lineTo(66, bodyTop + 62);
    ctx.lineTo(61, bodyTop + 74);
    ctx.closePath();
    ctx.fill();
  });
  fillAt(ctx, '#ffb3c1', () => ellipse(ctx, 61, bodyTop + 59, 6, 5));
  fillAt(ctx, CREAM, () => {
    ctx.beginPath();
    ctx.moveTo(86, bodyTop + 74);
    ctx.lineTo(90, bodyTop + 60);
    ctx.lineTo(102, bodyTop + 60);
    ctx.lineTo(106, bodyTop + 74);
    ctx.closePath();
    ctx.fill();
  });
  fillAt(ctx, CORAL, () => {
    ctx.beginPath();
    ctx.moveTo(88, bodyTop + 66);
    ctx.lineTo(104, bodyTop + 66);
    ctx.lineTo(103, bodyTop + 60);
    ctx.lineTo(89, bodyTop + 60);
    ctx.closePath();
    ctx.fill();
  });
  fillAt(ctx, 'rgba(255,255,255,0.8)', () => rr(ctx, 118, bodyTop + 62, 12, 12, 3));
  strokeAt(ctx, CORAL, 2, () => {
    ctx.beginPath();
    ctx.moveTo(126, bodyTop + 62);
    ctx.lineTo(132, bodyTop + 50);
    ctx.stroke();
  });

  // Menu board beside the hatch.
  fillAt(ctx, '#fff6e6', () => rr(ctx, 178, bodyTop + 22, 44, 58, 5));
  strokeAt(ctx, 'rgba(52,38,63,0.35)', 1.6, () => {
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(184, bodyTop + 36 + i * 11);
      ctx.lineTo(200 + (i % 2) * 8, bodyTop + 36 + i * 11);
      ctx.stroke();
    }
  });
  fillAt(ctx, CORAL, () => ellipse(ctx, 214, bodyTop + 36, 3, 3));

  // Roof sign and a sagging string of lights.
  fillAt(ctx, '#3b2e44', () => rr(ctx, w / 2 - 62, bodyTop - 26, 124, 28, 9));
  fillAt(ctx, '#fff6e6', () => rr(ctx, w / 2 - 59, bodyTop - 23, 118, 22, 7));
  ctx.fillStyle = INK;
  ctx.font = '800 14px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t(['YUM TRUCK', 'SNACK MOBILE', 'TASTY RIDES'][variant % 3]), w / 2, bodyTop - 11);
  strokeAt(ctx, 'rgba(52,38,63,0.4)', 1.4, () => {
    ctx.beginPath();
    ctx.moveTo(14, bodyTop - 6);
    ctx.quadraticCurveTo(w / 2, bodyTop + 16, w - 14, bodyTop - 6);
    ctx.stroke();
  });
  for (let i = 0; i < 9; i += 1) {
    const t01 = i / 8;
    const lx = 14 + (w - 28) * t01;
    const ly = bodyTop - 6 + Math.sin(t01 * Math.PI) * 12;
    fillAt(ctx, i % 2 ? '#ffd94a' : '#ff9fb0', () => ellipse(ctx, lx, ly + 4, 3.4, 4.2));
  }
}

function badmintonCourt(ctx: Ctx, w: number, h: number): void {
  const base = h - 8;
  const cy = base - 32; // centre of the painted ground court
  // Painted court: a flattened rectangle on the grass (2.5D perspective).
  fillAt(ctx, 'rgba(255,255,255,0.16)', () => rr(ctx, 22, cy - 42, w - 44, 84, 10));
  strokeAt(ctx, 'rgba(255,250,240,0.92)', 3, () => rr(ctx, 26, cy - 38, w - 52, 76, 8));
  strokeAt(ctx, 'rgba(255,250,240,0.75)', 2, () => {
    ctx.moveTo(w / 2, cy - 38);
    ctx.lineTo(w / 2, cy + 38);
    ctx.moveTo(26, cy);
    ctx.lineTo(w - 26, cy);
    ctx.moveTo(w / 2 - 44, cy - 38);
    ctx.lineTo(w / 2 - 44, cy + 38);
    ctx.moveTo(w / 2 + 44, cy - 38);
    ctx.lineTo(w / 2 + 44, cy + 38);
  });
  // Net posts and the sagging mesh between them.
  fillAt(ctx, '#d9cdb4', () => {
    rr(ctx, w / 2 - 3, base - 132, 6, 100, 3);
    rr(ctx, w / 2 - 84, base - 122, 5, 90, 2);
    rr(ctx, w / 2 + 79, base - 122, 5, 90, 2);
  });
  strokeAt(ctx, 'rgba(52,38,63,0.55)', 1.1, () => {
    const topY = base - 118;
    const botY = base - 42;
    ctx.moveTo(w / 2 - 82, topY + 6);
    ctx.quadraticCurveTo(w / 2, topY + 16, w / 2 + 82, topY + 6);
    ctx.moveTo(w / 2 - 82, botY);
    ctx.quadraticCurveTo(w / 2, botY + 8, w / 2 + 82, botY);
    for (let i = 1; i < 10; i += 1) {
      const x = w / 2 - 82 + (i / 10) * 164;
      ctx.moveTo(x, topY + 6 + Math.sin((i / 10) * Math.PI) * 9);
      ctx.lineTo(x, botY);
    }
    for (let i = 1; i < 4; i += 1) {
      const y = topY + 8 + i * 20;
      ctx.moveTo(w / 2 - 82, y);
      ctx.quadraticCurveTo(w / 2, y + 8, w / 2 + 82, y);
    }
  });
  strokeAt(ctx, '#fff6e6', 3, () => {
    const topY = base - 118;
    ctx.moveTo(w / 2 - 84, topY + 4);
    ctx.quadraticCurveTo(w / 2, topY + 14, w / 2 + 84, topY + 4);
  });
}

/** A chalked five-a-side pitch painted flat on the Far East lawn. */
function footballPitch(ctx: Ctx, w: number, h: number): void {
  const left = 20;
  const top = 20;
  const right = w - 20;
  const bottom = h - 20;
  const cy = h / 2;
  const mouth = 74;

  // Mown turf with a rounded edge, clipped so stripes stay inside.
  ctx.save();
  ctx.beginPath();
  rr(ctx, left, top, right - left, bottom - top, 30);
  ctx.clip();
  ctx.fillStyle = '#67b96f';
  ctx.fillRect(left, top, right - left, bottom - top);
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 ? 'rgba(47, 135, 78, 0.22)' : 'rgba(200, 240, 180, 0.16)';
    ctx.fillRect(left + (i / stripes) * (right - left), top, (right - left) / stripes + 1, bottom - top);
  }
  // Worn patches where the play always ends up.
  fillAt(ctx, 'rgba(198, 168, 108, 0.16)', () => ellipse(ctx, w / 2, cy, 104, 62));
  fillAt(ctx, 'rgba(198, 168, 108, 0.2)', () => ellipse(ctx, left + 62, cy, 56, mouth));
  fillAt(ctx, 'rgba(198, 168, 108, 0.2)', () => ellipse(ctx, right - 62, cy, 56, mouth));
  ctx.restore();

  const line = 'rgba(255, 252, 238, 0.92)';
  strokeAt(ctx, line, 4, () => rr(ctx, left + 18, top + 18, right - left - 36, bottom - top - 36, 16));
  strokeAt(ctx, line, 3, () => {
    ctx.moveTo(w / 2, top + 18);
    ctx.lineTo(w / 2, bottom - 18);
  });
  strokeAt(ctx, line, 3, () => ellipse(ctx, w / 2, cy, 68, 46));
  fillAt(ctx, line, () => ellipse(ctx, w / 2, cy, 5, 5));

  const boxW = 102;
  const boxH = mouth * 2 + 62;
  const sixW = 42;
  const sixH = mouth * 2;
  strokeAt(ctx, line, 3, () => {
    ctx.rect(left + 18, cy - boxH / 2, boxW, boxH);
    ctx.rect(right - 18 - boxW, cy - boxH / 2, boxW, boxH);
    ctx.rect(left + 18, cy - sixH / 2, sixW, sixH);
    ctx.rect(right - 18 - sixW, cy - sixH / 2, sixW, sixH);
  });
  fillAt(ctx, line, () => {
    ellipse(ctx, left + 18 + boxW - 24, cy, 4, 4);
    ellipse(ctx, right - 18 - boxW + 24, cy, 4, 4);
  });

  // Painted goal frames with net mesh, one at each goal line.
  const goal = (x0: number, dir: 1 | -1) => {
    const x1 = x0 + 34 * dir;
    const gx = Math.min(x0, x1);
    const gw = Math.abs(x1 - x0);
    fillAt(ctx, 'rgba(255, 252, 238, 0.16)', () => ctx.rect(gx, cy - mouth, gw, mouth * 2));
    strokeAt(ctx, '#fff6e6', 4, () => ctx.rect(gx, cy - mouth, gw, mouth * 2));
    strokeAt(ctx, 'rgba(70, 90, 70, 0.5)', 1.4, () => {
      for (let i = 1; i < 7; i += 1) {
        const y = cy - mouth + (i / 7) * mouth * 2;
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + gw, y);
      }
      for (let i = 1; i < 6; i += 1) {
        const x = gx + (i / 6) * gw;
        ctx.moveTo(x, cy - mouth);
        ctx.lineTo(x, cy + mouth);
      }
    });
    // A painted crossbar glint along the inner mouth.
    strokeAt(ctx, 'rgba(255, 255, 255, 0.75)', 2, () => {
      ctx.moveTo(x0, cy - mouth + 3);
      ctx.lineTo(x0, cy + mouth - 3);
    });
  };
  goal(left + 22, 1);
  goal(right - 22, -1);

  // Corner flags peeking above the grass.
  for (const [cx, cy2] of [[left + 18, top + 18], [right - 18, top + 18], [left + 18, bottom - 18], [right - 18, bottom - 18]] as const) {
    fillAt(ctx, '#8a6748', () => rr(ctx, cx - 2, cy2 - 30, 4, 30, 2));
    fillAt(ctx, '#ff6b6b', () => {
      ctx.beginPath();
      ctx.moveTo(cx + 2, cy2 - 30);
      ctx.lineTo(cx + 24, cy2 - 24);
      ctx.lineTo(cx + 2, cy2 - 17);
      ctx.closePath();
      ctx.fill();
    });
  }

  // Soft contact shadow around the whole pitch.
  strokeAt(ctx, 'rgba(52, 38, 63, 0.16)', 6, () => rr(ctx, left + 1, top + 1, right - left - 2, bottom - top - 2, 30));
}

function trampoline(ctx: Ctx, w: number, h: number): void {
  const cx = w / 2;
  const cy = h / 2 + 8;
  const rx = w * 0.44;
  const ry = rx * 0.61;
  const mx = rx * 0.72;
  const my = ry * 0.64;
  // Legs peeking out beneath the rim.
  fillAt(ctx, '#3a3550', () => {
    rr(ctx, cx - rx * 0.84, cy + ry * 0.52, rx * 0.16, ry * 0.52, 7);
    rr(ctx, cx + rx * 0.68, cy + ry * 0.52, rx * 0.16, ry * 0.52, 7);
    rr(ctx, cx - rx * 0.3, cy + ry * 0.86, rx * 0.16, ry * 0.42, 7);
    rr(ctx, cx + rx * 0.14, cy + ry * 0.86, rx * 0.16, ry * 0.42, 7);
  });
  dropShadow(ctx, cx, cy + ry * 0.75, rx * 1.02, ry * 0.44, 0.2);
  // Padded outer rim with candy stripes.
  fillAt(ctx, '#3a3550', () => ellipse(ctx, cx, cy + 4, rx + 2, ry + 2));
  fillAt(ctx, CORAL, () => ellipse(ctx, cx, cy, rx, ry));
  ctx.save();
  ctx.beginPath();
  ellipse(ctx, cx, cy, rx, ry);
  ctx.clip();
  for (let i = -4; i <= 4; i += 1) {
    fillAt(ctx, CREAM, () => {
      ctx.save();
      ctx.translate(cx + i * rx * 0.34, cy);
      ctx.rotate(-0.55);
      ctx.rect(-rx * 0.085, -ry * 1.7, rx * 0.17, ry * 3.4);
      ctx.restore();
    });
  }
  ctx.restore();
  fillAt(ctx, 'rgba(255,255,255,0.18)', () => ellipse(ctx, cx - rx * 0.3, cy - ry * 0.64, rx * 0.52, ry * 0.22, -0.25));
  // Springs around the mat.
  strokeAt(ctx, 'rgba(255,246,230,0.75)', 3, () => {
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      ctx.moveTo(cx + Math.cos(a) * rx * 0.76, cy + Math.sin(a) * ry * 0.76);
      ctx.lineTo(cx + Math.cos(a) * rx * 0.88, cy + Math.sin(a) * ry * 0.88);
    }
  });
  // Jumping mat: deep navy with a star in the middle.
  fillAt(ctx, '#2c3760', () => ellipse(ctx, cx, cy + 4, mx + 1, my + 2));
  fillAt(ctx, '#34406b', () => ellipse(ctx, cx, cy, mx, my));
  fillAt(ctx, '#3f4d80', () => ellipse(ctx, cx, cy - 2, mx * 0.9, my * 0.84));
  strokeAt(ctx, 'rgba(255,246,230,0.35)', 2.5, () => ellipse(ctx, cx, cy - 2, mx * 0.78, my * 0.72));
  fillAt(ctx, 'rgba(255,255,255,0.9)', () => star(ctx, cx, cy - 2, mx * 0.24));
  fillAt(ctx, SUN, () => star(ctx, cx, cy - 2, mx * 0.16));
}

const DRAWERS: Record<string, Drawer> = {
  badmintoncourt: (ctx, w, h) => badmintonCourt(ctx, w, h),
  footballpitch: (ctx, w, h) => footballPitch(ctx, w, h),
  trampoline: (ctx, w, h) => trampoline(ctx, w, h),
  tree: (ctx, w, h, variant) => tree(ctx, w, h, variant ?? 0),
  lamp: (ctx, w, h) => lamp(ctx, w, h),
  bench: (ctx, w, h) => bench(ctx, w, h),
  stall: (ctx, w, h, variant, label) => stall(ctx, w, h, variant ?? 0, label),
  flowers: (ctx, w, h, variant) => flowers(ctx, w, h, variant ?? 0),
  topiary: (ctx, w, h, variant) => topiary(ctx, w, h, variant ?? 0),
  fence: (ctx, w, h) => fence(ctx, w, h),
  arch: (ctx, w, h) => arch(ctx, w, h),
  bandstand: (ctx, w, h) => bandstand(ctx, w, h),
  signpost: (ctx, w, h, variant, label) => signpost(ctx, w, h, variant ?? 0, label),
  hereboard: (ctx, w, h, _variant, label) => hereBoard(ctx, w, h, label),
  bin: (ctx, w, h) => bin(ctx, w, h),
  ballooncart: (ctx, w, h) => balloonCart(ctx, w, h),
  photobooth: (ctx, w, h) => photoBooth(ctx, w, h),
  picnic: (ctx, w, h) => picnic(ctx, w, h),
  foodtruck: (ctx, w, h, variant) => foodTruck(ctx, w, h, variant ?? 0),
};

const SIZES: Record<string, [number, number]> = {
  tree: [160, 200],
  lamp: [44, 120],
  bench: [100, 64],
  stall: [200, 212],
  flowers: [110, 76],
  topiary: [88, 140],
  fence: [140, 70],
  arch: [460, 260],
  bandstand: [340, 250],
  // Wide enough for both boards: at 96px the 78px boards ran off the
  // canvas edges and their labels clipped ("y Wheel", "Snack La").
  signpost: [208, 120],
  hereboard: [300, 190],
  bin: [44, 56],
  ballooncart: [96, 120],
  photobooth: [152, 196],
  picnic: [130, 84],
  foodtruck: [280, 190],
  badmintoncourt: [340, 190],
  footballpitch: [920, 520],
  trampoline: [280, 190],
};

export function buildPropTexture(kind: string, variant = 0, label = ''): { key: string; texture: PropTexture } {
  const [w, h] = SIZES[kind] ?? [100, 100];
  const { canvas, ctx } = canvasOf(w, h);
  const drawer = DRAWERS[kind];
  if (drawer) drawer(ctx, w, h, variant, label);
  return { key: 'prop-' + kind + '-' + variant, texture: { canvas, baseY: h - 8 } };
}

export function buildFenceTexture(): { key: string; canvas: HTMLCanvasElement } {
  const { canvas, ctx } = canvasOf(140, 70);
  fence(ctx, 140, 70);
  return { key: 'prop-fence-0', canvas };
}

export function softDot(color: string, size = 16): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, color);
  g.addColorStop(0.6, rgba(color, 0.7));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export function tinyStar(color: string, size = 20): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(size, size);
  fillAt(ctx, color, () => star(ctx, size / 2, size / 2, size / 2 - 1));
  return canvas;
}
