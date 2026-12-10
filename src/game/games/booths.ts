// Shared game-booth data. This module is deliberately free of Phaser and of
// the park map so the world colliders and the game coordinator can both use
// the same placements.

import { canvasOf, ellipse, fillAt, rgba, rr, shade, strokeAt } from '../art';

export type GameId = 'game-flag-dash' | 'game-hide-seek' | 'game-cow' | 'game-splash' | 'game-stars';

export interface GameBoothDef {
  id: GameId;
  name: string;
  short: string;
  icon: string;
  accent: string;
  accentDeep: string;
  tagline: string;
  /** Base of the kiosk, where it meets the ground. */
  x: number;
  y: number;
  /** The patch of ground a visitor stands on to open the game card. */
  standX: number;
  standY: number;
  radius: number;
}

export const BOOTH_W = 280;
export const BOOTH_H = 250;

/**
 * The five booths are spread across the park on purpose: races in the South
 * Gardens, the milk bar beside Milly's pen, and the plaza game on the fountain
 * square. Every `stand` point is a clear, walkable patch in front of the
 * counter rather than on top of the path or inside a prop.
 */
export const GAME_BOOTHS: Record<GameId, GameBoothDef> = {
  'game-flag-dash': {
    id: 'game-flag-dash',
    name: 'Flag Dash',
    short: 'FLAG DASH',
    icon: '🚩',
    accent: '#ff7a6f',
    accentDeep: '#d94f4a',
    tagline: 'Five flags · one fast lap',
    x: 1660,
    y: 2310,
    standX: 1660,
    standY: 2378,
    radius: 104,
  },
  'game-hide-seek': {
    id: 'game-hide-seek',
    name: 'Hide & Seek',
    short: 'HIDE & SEEK',
    icon: '🙈',
    accent: '#a78bfa',
    accentDeep: '#7c5cd6',
    tagline: 'Three friends are hiding',
    x: 1960,
    y: 2310,
    standX: 1960,
    standY: 2378,
    radius: 104,
  },
  'game-cow': {
    id: 'game-cow',
    name: "Milly's Milk Bar",
    short: 'MILK BAR',
    icon: '🐄',
    accent: '#ffc857',
    accentDeep: '#e09a2d',
    tagline: 'Fresh milk · gentle hooves',
    x: 2540,
    y: 2690,
    standX: 2600,
    standY: 2750,
    radius: 104,
  },
  'game-splash': {
    id: 'game-splash',
    name: 'Splash Dash',
    short: 'SPLASH DASH',
    icon: '💦',
    accent: '#58c7e8',
    accentDeep: '#2f9ec2',
    tagline: 'Buoy circuit · west pond',
    x: 620,
    y: 1320,
    standX: 620,
    standY: 1380,
    radius: 104,
  },
  'game-stars': {
    id: 'game-stars',
    name: 'Star Catch',
    short: 'STAR CATCH',
    icon: '⭐',
    accent: '#ffd65e',
    accentDeep: '#d9a91f',
    tagline: 'Catch the falling lanterns',
    x: 1600,
    y: 1150,
    standX: 1620,
    standY: 1220,
    radius: 104,
  },
};

export const BOOTH_LIST: GameBoothDef[] = Object.values(GAME_BOOTHS);

/** Paint a warm, open-front fairground kiosk. */
export function boothTexture(def: GameBoothDef): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(BOOTH_W, BOOTH_H);
  const base = 244;

  // Ground shadow and a soft pool of warm light under the counter.
  fillAt(ctx, 'rgba(52, 38, 63, 0.18)', () => ellipse(ctx, 140, base, 112, 17));
  const glow = ctx.createRadialGradient(140, 220, 8, 140, 220, 118);
  glow.addColorStop(0, rgba(def.accent, 0.3));
  glow.addColorStop(1, rgba(def.accent, 0));
  fillAt(ctx, glow, () => ellipse(ctx, 140, 222, 118, 44));

  // Two stout posts and a cream back wall.
  fillAt(ctx, '#6b4a37', () => {
    rr(ctx, 38, 74, 16, 168, 7);
    ctx.fill();
    rr(ctx, 226, 74, 16, 168, 7);
    ctx.fill();
  });
  fillAt(ctx, '#f6e2bd', () => {
    rr(ctx, 48, 66, 184, 166, 12);
    ctx.fill();
  });
  strokeAt(ctx, 'rgba(90, 60, 40, 0.22)', 3, () => rr(ctx, 48, 66, 184, 166, 12));

  // Striped awning with a scalloped valance.
  const stripes = 8;
  const stripeW = 240 / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? def.accent : '#fff6e2';
    ctx.beginPath();
    ctx.moveTo(20 + i * stripeW, 36);
    ctx.lineTo(20 + (i + 1) * stripeW, 36);
    ctx.lineTo(20 + (i + 1) * stripeW, 74);
    ctx.lineTo(20 + i * stripeW, 74);
    ctx.closePath();
    ctx.fill();
  }
  fillAt(ctx, '#fff6e2', () => {
    ctx.beginPath();
    ctx.roundRect(20, 66, 240, 14, 6);
    ctx.fill();
  });
  // Scalloped edge.
  for (let i = 0; i < 10; i += 1) {
    fillAt(ctx, i % 2 === 0 ? def.accentDeep : def.accent, () => {
      ctx.beginPath();
      ctx.arc(28 + i * 24, 80, 12, 0, Math.PI);
      ctx.fill();
    });
  }
  // Awning highlights and shadow.
  strokeAt(ctx, 'rgba(255,255,255,0.55)', 2, () => {
    ctx.beginPath();
    ctx.moveTo(24, 39);
    ctx.lineTo(256, 39);
    ctx.stroke();
  });
  fillAt(ctx, 'rgba(65, 39, 24, 0.18)', () => ctx.fillRect(20, 74, 240, 4));

  // Little string of bulbs.
  strokeAt(ctx, 'rgba(90, 60, 40, 0.45)', 2, () => {
    ctx.beginPath();
    ctx.moveTo(48, 96);
    ctx.quadraticCurveTo(140, 112, 232, 96);
    ctx.stroke();
  });
  for (let i = 0; i < 5; i += 1) {
    const x = 64 + i * 38;
    const y = 100 + Math.sin((i / 4) * Math.PI) * 8;
    fillAt(ctx, '#fff3b0', () => ellipse(ctx, x, y, 5, 6));
    fillAt(ctx, rgba(def.accent, 0.6), () => ellipse(ctx, x, y, 3, 3));
  }

  // Icon badge.
  fillAt(ctx, '#fffdf5', () => ellipse(ctx, 140, 128, 34, 34));
  strokeAt(ctx, def.accent, 5, () => ellipse(ctx, 140, 128, 34, 34));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '30px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.fillText(def.icon, 140, 130);

  // Name plate.
  fillAt(ctx, '#5a3e2c', () => {
    rr(ctx, 60, 168, 160, 26, 8);
    ctx.fill();
  });
  ctx.fillStyle = '#fff6de';
  ctx.font = '800 17px "Baloo 2", "Nunito", system-ui, sans-serif';
  ctx.fillText(def.short, 140, 181);

  // Counter, top lip and a row of tiny prize tickets.
  fillAt(ctx, '#8b5a3c', () => {
    rr(ctx, 34, 198, 212, 40, 10);
    ctx.fill();
  });
  fillAt(ctx, '#c88757', () => {
    rr(ctx, 30, 194, 220, 18, 8);
    ctx.fill();
  });
  fillAt(ctx, '#f2b97f', () => {
    rr(ctx, 36, 196, 208, 6, 3);
    ctx.fill();
  });
  for (let i = 0; i < 3; i += 1) {
    fillAt(ctx, '#fff1cf', () => {
      ctx.save();
      ctx.translate(86 + i * 54, 207);
      ctx.rotate(-0.14 + i * 0.13);
      ctx.fillRect(-18, -8, 36, 16);
      ctx.restore();
    });
    fillAt(ctx, rgba(def.accentDeep, 0.7), () => {
      ctx.save();
      ctx.translate(86 + i * 54, 205);
      ctx.rotate(-0.14 + i * 0.13);
      ctx.fillRect(-14, -4, 28, 2);
      ctx.restore();
    });
  }

  // Bunting across the front posts.
  strokeAt(ctx, 'rgba(90, 60, 40, 0.55)', 2, () => {
    ctx.beginPath();
    ctx.moveTo(34, 86);
    ctx.quadraticCurveTo(140, 118, 246, 86);
    ctx.stroke();
  });
  for (let i = 0; i < 6; i += 1) {
    const t = (i + 0.5) / 6;
    const x = 34 + t * 212;
    const y = 86 + Math.sin(t * Math.PI) * 17;
    ctx.fillStyle = [def.accent, '#ffd65e', '#8dd5c7', '#f4a7b9'][i % 4];
    ctx.beginPath();
    ctx.moveTo(x - 7, y);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x, y + 13);
    ctx.closePath();
    ctx.fill();
  }

  // A tiny "PLAY HERE" arrow on the counter edge.
  fillAt(ctx, def.accentDeep, () => {
    ctx.beginPath();
    ctx.moveTo(140, 226);
    ctx.lineTo(148, 234);
    ctx.lineTo(132, 234);
    ctx.closePath();
    ctx.fill();
  });

  // Ground contact shading.
  fillAt(ctx, 'rgba(63, 42, 27, 0.16)', () => ellipse(ctx, 140, 242, 92, 6));
  fillAt(ctx, shade(def.accentDeep, -22), () => ctx.fillRect(44, 238, 192, 4));

  return canvas;
}

/** Painted mat that marks the exact spot where a booth can be used. */
export function standMarkerTexture(accent: string): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(190, 84);
  fillAt(ctx, 'rgba(52, 38, 63, 0.12)', () => ellipse(ctx, 95, 66, 78, 13));
  fillAt(ctx, 'rgba(255, 250, 236, 0.72)', () => ellipse(ctx, 95, 58, 76, 22));
  strokeAt(ctx, accent, 4, () => ellipse(ctx, 95, 58, 62, 16));
  // Dashes around the mat.
  ctx.save();
  ctx.setLineDash([8, 8]);
  strokeAt(ctx, 'rgba(255, 255, 255, 0.9)', 2, () => ellipse(ctx, 95, 58, 68, 19));
  ctx.restore();
  // Double chevron pointing up at the counter.
  for (let i = 0; i < 2; i += 1) {
    fillAt(ctx, accent, () => {
      ctx.beginPath();
      ctx.moveTo(95, 34 + i * 12);
      ctx.lineTo(108, 48 + i * 12);
      ctx.lineTo(82, 48 + i * 12);
      ctx.closePath();
      ctx.fill();
    });
  }
  return canvas;
}
