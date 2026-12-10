import { canvasOf, ellipse, fillAt, mulberry32, rgba, rr, shade, strokeAt, type Ctx } from './art';
import { COW_PEN, EAST_POND, ENTRANCE, PATHS, PLAZA, POND, WORLD } from './world';

const GRASS_TOP = '#b9e8b1';
const GRASS_BOTTOM = '#8fd3a1';
const PATH = '#f4e2ba';
const PATH_EDGE = '#d6b98a';

function paintGrass(ctx: Ctx, rng: () => number): void {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  g.addColorStop(0, GRASS_TOP);
  g.addColorStop(0.55, '#a4dda7');
  g.addColorStop(1, GRASS_BOTTOM);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

  // Mowing stripes give the lawn a soft, cared-for texture.
  ctx.save();
  ctx.globalAlpha = 0.045;
  ctx.fillStyle = '#ffffff';
  for (let i = -WORLD.h; i < WORLD.w + WORLD.h; i += 150) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 75, 0);
    ctx.lineTo(i + 75 + WORLD.h, WORLD.h);
    ctx.lineTo(i + WORLD.h, WORLD.h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Blade counts scale with the enlarged park so the new land is as
  // lush as the original lawns.
  for (let i = 0; i < 17000; i += 1) {
    const x = rng() * WORLD.w;
    const y = rng() * WORLD.h;
    const light = rng() > 0.5;
    ctx.strokeStyle = light ? 'rgba(225, 255, 208, 0.5)' : 'rgba(72, 138, 92, 0.24)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 2, y - 2 - rng() * 3);
    ctx.stroke();
  }

  // Tiny daisies, thicker near the pond and gardens.
  for (let i = 0; i < 600; i += 1) {
    const x = rng() * WORLD.w;
    const y = 560 + rng() * (WORLD.h - 620);
    const nearWater =
      Math.hypot((x - POND.x) / 1.2, y - POND.y) < 380 ||
      Math.hypot((x - EAST_POND.x) / 1.2, y - EAST_POND.y) < 380;
    if (!nearWater && rng() > 0.3) continue;
    ctx.fillStyle = '#fffdf2';
    for (let p = 0; p < 5; p += 1) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 1.7, y + Math.sin(a) * 1.7, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffc857';
    ctx.beginPath();
    ctx.arc(x, y, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function strokePath(ctx: Ctx, width: number, color: string, points: [number, number][], join: CanvasLineJoin = 'round'): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = join;
  ctx.stroke();
}

function paintPaths(ctx: Ctx, rng: () => number): void {
  for (const path of PATHS) {
    strokePath(ctx, path.width + 16, PATH_EDGE, path.points);
    strokePath(ctx, path.width, PATH, path.points);
  }

  // Concrete apron around the fountain plaza.
  fillAt(ctx, PATH_EDGE, () => ellipse(ctx, PLAZA.x, PLAZA.y, PLAZA.r + 22, PLAZA.r + 22));
  fillAt(ctx, PATH, () => ellipse(ctx, PLAZA.x, PLAZA.y, PLAZA.r + 6, PLAZA.r + 6));

  // Checkerboard tiles radiating from the fountain.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(PLAZA.x, PLAZA.y, PLAZA.r, PLAZA.r, 0, 0, Math.PI * 2);
  ctx.clip();
  const size = 58;
  for (let row = -6; row <= 6; row += 1) {
    for (let col = -6; col <= 6; col += 1) {
      const x = PLAZA.x + col * size + (row % 2 ? size / 2 : 0);
      const y = PLAZA.y + row * size;
      if (Math.hypot(x - PLAZA.x, y - PLAZA.y) > PLAZA.r + 90) continue;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f8e8c6' : '#ffc6ba';
      ctx.fillRect(x, y, size - 2, size - 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(x + 1, y + 1, size - 4, 3);
    }
  }
  ctx.restore();

  // Soft ring around the tiled plaza.
  strokeAt(ctx, 'rgba(255, 255, 255, 0.5)', 5, () => ellipse(ctx, PLAZA.x, PLAZA.y, PLAZA.r - 4, PLAZA.r - 4));

  // Entrance: cobbled ring with a star in the middle.
  fillAt(ctx, PATH_EDGE, () => ellipse(ctx, ENTRANCE.x, ENTRANCE.y, ENTRANCE.r + 14, ENTRANCE.r + 14));
  fillAt(ctx, '#f6e6c9', () => ellipse(ctx, ENTRANCE.x, ENTRANCE.y, ENTRANCE.r, ENTRANCE.r));
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(ENTRANCE.x, ENTRANCE.y, ENTRANCE.r - 6, ENTRANCE.r - 6, 0, 0, Math.PI * 2);
  ctx.clip();
  for (let ring = 30; ring < ENTRANCE.r; ring += 34) {
    strokeAt(ctx, 'rgba(173, 138, 92, 0.35)', 2, () => ellipse(ctx, ENTRANCE.x, ENTRANCE.y, ring, ring));
    const stones = Math.max(7, Math.round(ring / 12));
    for (let i = 0; i < stones; i += 1) {
      const a = (i / stones) * Math.PI * 2 + ring * 0.02;
      ctx.beginPath();
      ctx.moveTo(ENTRANCE.x + Math.cos(a) * (ring - 14), ENTRANCE.y + Math.sin(a) * (ring - 14));
      ctx.lineTo(ENTRANCE.x + Math.cos(a) * ring, ENTRANCE.y + Math.sin(a) * ring);
      ctx.strokeStyle = 'rgba(173, 138, 92, 0.3)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.save();
  ctx.translate(ENTRANCE.x, ENTRANCE.y);
  ctx.globalAlpha = 0.5;
  fillAt(ctx, '#ff9b8b', () => {
    const pts = 16;
    for (let i = 0; i < pts; i += 1) {
      const a = (i / pts) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? 74 : 34;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  });
  ctx.restore();

  // Cobbles on the snack lane, all the way east along the high street.
  for (let x = 1500; x < 4450; x += 26) {
    for (let row = 0; row < 3; row += 1) {
      const y = 1406 + row * 44 + (x % 52 === 0 ? 10 : 0);
      ctx.fillStyle = rng() > 0.5 ? 'rgba(196, 165, 118, 0.22)' : 'rgba(255, 255, 255, 0.2)';
      ellipse(ctx, x + (rng() - 0.5) * 8, y, 12 + rng() * 4, 7 + rng() * 2, rng() * 0.5);
      ctx.fill();
    }
  }

  // Hopsotch near the entrance, a little gift for sharp eyes.
  ctx.save();
  ctx.translate(1100, 1580);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i += 1) {
    ctx.strokeRect(i % 2 === 0 ? -16 : -26, -i * 34, i % 2 === 0 ? 32 : 52, 26);
  }
  ctx.restore();

  // Paw prints along the promenade.
  ctx.fillStyle = 'rgba(150, 110, 70, 0.18)';
  for (let i = 0; i < 16; i += 1) {
    const y = 1720 - i * 34;
    const x = 1300 + Math.sin(i * 1.4) * 38;
    ctx.beginPath();
    ctx.ellipse(x, y, 5, 7, i % 2 ? 0.2 : -0.2, 0, Math.PI * 2);
    ctx.fill();
    for (let t = 0; t < 3; t += 1) {
      ctx.beginPath();
      ctx.arc(x - 4 + t * 4, y - 8, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dance floor at the bandstand.
  fillAt(ctx, '#8fd9c2', () => ellipse(ctx, 2060, 1430, 132, 86));
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(2060, 1430, 126, 80, 0, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 8; i += 1) {
    for (let j = 0; j < 5; j += 1) {
      ctx.fillStyle = (i + j) % 2 === 0 ? 'rgba(255, 248, 232, 0.5)' : 'rgba(255, 155, 139, 0.5)';
      ctx.fillRect(2060 - 132 + i * 33, 1430 - 88 + j * 34, 32, 32);
    }
  }
  ctx.restore();
  strokeAt(ctx, 'rgba(255, 255, 255, 0.6)', 3, () => ellipse(ctx, 2060, 1430, 130, 84));
}

function paintPond(ctx: Ctx, rng: () => number, pond: { x: number; y: number; rx: number; ry: number }): void {
  fillAt(ctx, '#ead7a8', () => ellipse(ctx, pond.x, pond.y, pond.rx + 26, pond.ry + 22));
  fillAt(ctx, '#f3e4bd', () => ellipse(ctx, pond.x, pond.y, pond.rx + 10, pond.ry + 8));
  const g = ctx.createRadialGradient(pond.x - 60, pond.y - 50, 20, pond.x, pond.y, pond.rx);
  g.addColorStop(0, '#9fdcef');
  g.addColorStop(0.55, '#79c4e4');
  g.addColorStop(1, '#54a7cf');
  fillAt(ctx, g, () => ellipse(ctx, pond.x, pond.y, pond.rx, pond.ry));

  // Ripples.
  for (let i = 0; i < 9; i += 1) {
    const x = pond.x + (rng() - 0.5) * pond.rx * 1.3;
    const y = pond.y + (rng() - 0.5) * pond.ry * 1.2;
    strokeAt(ctx, 'rgba(255, 255, 255, 0.45)', 1.6, () => ellipse(ctx, x, y, 18 + rng() * 26, 4 + rng() * 5));
  }

  // Lily pads.
  for (let i = 0; i < 14; i += 1) {
    const a = rng() * Math.PI * 2;
    const d = 0.35 + rng() * 0.55;
    const x = pond.x + Math.cos(a) * pond.rx * d;
    const y = pond.y + Math.sin(a) * pond.ry * d;
    fillAt(ctx, '#6fbf7e', () => ellipse(ctx, x, y, 11 + rng() * 6, 6 + rng() * 3, rng()));
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(x - 3, y - 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
    if (rng() > 0.7) {
      ctx.fillStyle = '#ff9fb4';
      ctx.beginPath();
      ctx.arc(x + 4, y - 3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd6df';
      ctx.beginPath();
      ctx.arc(x + 4, y - 3, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Reeds on the far bank.
  for (let i = 0; i < 26; i += 1) {
    const a = Math.PI * 0.55 + rng() * Math.PI * 0.9;
    const x = pond.x + Math.cos(a) * (pond.rx - 6);
    const y = pond.y + Math.sin(a) * (pond.ry - 4);
    ctx.strokeStyle = rng() > 0.5 ? '#5f9e63' : '#7cb26f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 5, y - 18, x + (rng() - 0.5) * 12, y - 30 - rng() * 16);
    ctx.stroke();
  }
}

function paintCowPen(ctx: Ctx, rng: () => number): void {
  const { x, y, w, h } = COW_PEN;
  // Sandy, straw-flecked dirt inside Milly's fence.
  fillAt(ctx, '#e8cf9e', () => ellipse(ctx, x, y + 8, w / 2 + 24, h / 2 + 18));
  fillAt(ctx, '#f0dcb0', () => {
    ellipse(ctx, x, y + 8, w / 2 + 6, h / 2 + 2);
    ellipse(ctx, x - 60, y + 30, 90, 40);
  });
  for (let i = 0; i < 90; i += 1) {
    const sx = x + (rng() - 0.5) * (w + 20);
    const sy = y + 8 + (rng() - 0.5) * (h + 20);
    ctx.strokeStyle = rng() > 0.45 ? 'rgba(196, 162, 92, 0.55)' : 'rgba(160, 128, 78, 0.4)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 8 + rng() * 12, sy + (rng() - 0.5) * 5);
    ctx.stroke();
  }
  // A worn path from the gate gap to Milly's udder side.
  strokeAt(ctx, 'rgba(196, 162, 92, 0.35)', 26, () => {
    ellipse(ctx, x + 6, y + h / 2 + 26, 30, 16);
  });
}

function paintJetty(ctx: Ctx): void {
  // Board walk pushes out from the south bank, the way a real pond deck would.
  const x = POND.x + 40;
  const y = POND.y + POND.ry - 2;
  ctx.save();
  ctx.globalAlpha = 0.25;
  fillAt(ctx, '#34263f', () => rr(ctx, x - 82, y - 16, 164, 76, 10));
  ctx.restore();
  fillAt(ctx, '#a97c51', () => rr(ctx, x - 80, y - 14, 160, 74, 9));
  fillAt(ctx, '#c79a6a', () => rr(ctx, x - 76, y - 8, 152, 62, 7));
  for (let i = 0; i < 9; i += 1) {
    strokeAt(ctx, 'rgba(94, 60, 32, 0.22)', 1.2, () => {
      const py = y - 8 + i * 7.6;
      ctx.moveTo(x - 74, py);
      ctx.lineTo(x + 74, py);
    });
  }
  fillAt(ctx, 'rgba(255,255,255,0.14)', () => rr(ctx, x - 74, y - 7, 148, 3, 1.5));
}

export function paintGround(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(WORLD.w, WORLD.h);
  const rng = mulberry32(20260214);
  paintGrass(ctx, rng);
  paintPaths(ctx, rng);
  paintPond(ctx, rng, POND);
  paintPond(ctx, rng, EAST_POND);
  paintJetty(ctx);
  paintCowPen(ctx, rng);

  // A wash of warm afternoon light from the top-left.
  const light = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  light.addColorStop(0, 'rgba(255, 245, 205, 0.18)');
  light.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  light.addColorStop(1, 'rgba(110, 180, 150, 0.12)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

  // Vignette so the painted edges settle into the park.
  const vg = ctx.createRadialGradient(WORLD.w / 2, WORLD.h / 2, WORLD.h * 0.25, WORLD.w / 2, WORLD.h / 2, WORLD.w * 0.72);
  vg.addColorStop(0, 'rgba(40, 70, 50, 0)');
  vg.addColorStop(1, 'rgba(40, 70, 50, 0.18)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

  return canvas;
}

export const GROUND_COLORS = { grass: GRASS_BOTTOM, path: PATH, pathEdge: PATH_EDGE, water: '#69bcdd' };

export function groundSwatch(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = shade(PATH, -6);
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = rgba('#ffffff', 0.15);
  ctx.fillRect(x, y, w, 2);
}
