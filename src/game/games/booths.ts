// Shared game-booth data. This module is deliberately free of Phaser and of
// the park map so the world colliders and the game coordinator can both use
// the same placements.

import { canvasOf, ellipse, fillAt, rgba, rr, shade, strokeAt } from '../art';
import { paintBoothPreview, PREVIEW_H, PREVIEW_W } from './previews';
import { t } from '../../i18n';

export type GameId = 'game-flag-dash' | 'game-hide-seek' | 'game-cow' | 'game-splash' | 'game-stars' | 'game-football';

/** The park's matchday pitch, painted on the Far East lawn. */
export const FOOTBALL_PITCH = { x: 5250, y: 1100, w: 920, h: 520 } as const;

/** What the guide card tells a visitor before they step into a game. */
export interface BoothGuide {
  summary: string;
  /** The headline reward, shown first on the guide card. */
  prize: string;
  looks: string;
  howToPlay: string[];
  controls: string[];
  goal: string;
}

export interface GameBoothDef {
  id: GameId;
  name: string;
  short: string;
  icon: string;
  guide: BoothGuide;
  accent: string;
  accentDeep: string;
  /** Base of the kiosk, where it meets the ground. */
  x: number;
  y: number;
  /** The patch of ground a visitor stands on to open the game card. */
  standX: number;
  standY: number;
  radius: number;
}

export const BOOTH_W = 280;
export const BOOTH_H = 270;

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
    guide: {
      summary: 'A sprint around the South Gardens loop. Touch the flags in order, then cross the chequered finish before the clock runs out.',
      prize: 'Win in 30s or less: a winner’s medal 🥇 + 30 coins. Any finish: 8 coins.',
      looks: 'A packed-dirt running lane with a chalked centre line, bunting and a grandstand. Five coloured flags stand on poles, the last one a chequered finish banner, and a glowing ring marks the next flag.',
      howToPlay: [
        'Wait for the countdown, then run.',
        'Touch the flags in order: 1, 2, 3, 4, 5, then the finish.',
        'Keep an eye on the distance to the next flag on the HUD.',
      ],
      controls: ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys to move', '<kbd>Shift</kbd> to sprint', '<kbd>Esc</kbd> to leave the room'],
      goal: 'Finish within 45 seconds. Finish in 30 seconds or less for a medal and 30 coins; any finish earns 8 coins.',
    },
    icon: '🚩',
    accent: '#ff7a6f',
    accentDeep: '#d94f4a',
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
    guide: {
      summary: 'Three friends are hiding somewhere in the garden. Find all of them before the time runs out.',
      prize: 'Find all three: a trophy 🏆 + 18 bonus coins.',
      looks: 'A walled garden full of hedges, a stone well, barrel stacks and packing crates. Each friend tucks in behind one of the props, and their giggles give them away.',
      howToPlay: [
        'Listen for giggles and follow the warmth hint, from 🥶 Chilly to 🔥 Burning hot.',
        'Walk right up to a prop to see if someone is hiding behind it.',
        'Find all three to win; each one you find earns 3 coins.',
      ],
      controls: ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys to move', '<kbd>Shift</kbd> to hurry', '<kbd>Esc</kbd> to leave the room'],
      goal: 'Find all three within 90 seconds for a trophy and 18 bonus coins.',
    },
    icon: '🙈',
    accent: '#a78bfa',
    accentDeep: '#7c5cd6',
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
    guide: {
      summary: 'Milly the cow is ready to be milked. Fill the bucket to 75% before the 30 seconds run out.',
      prize: 'Fill to 75%: a plush cow 🐮 + 30 coins (a try earns 6).',
      looks: 'Milly stands in her pen beside a wooden bucket. A needle swings back and forth across a squeeze gauge with a gold band in the middle.',
      howToPlay: [
        'Walk up beside Milly’s bucket and wait for the squeeze to be ready.',
        'Press a squeeze when the needle crosses the gold band.',
        'Land in the middle of the band for a perfect squeeze; land them in a row to build a combo.',
      ],
      controls: ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys to move', '<kbd>Space</kbd> or <kbd>E</kbd> to squeeze', '<kbd>Esc</kbd> to leave the room'],
      goal: 'Fill to 75% within 30 seconds to win a plush cow and 30 coins; a try earns 6 coins.',
    },
    icon: '🐄',
    accent: '#ffc857',
    accentDeep: '#e09a2d',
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
    guide: {
      summary: 'A splash race across the pool. Swim to the five buoys in order, then swim back to the float.',
      prize: 'Fast finish (30s or less): a winner’s medal 🥇 + 30 coins.',
      looks: 'A bright blue pool with ringed buoys bobbing on the water and a float to start from. The next buoy is always marked, and finished buoys turn green.',
      howToPlay: [
        'Start on the float and swim to the first marked buoy.',
        'Touch the buoys in order, 1 to 5.',
        'Swim back to the float once the fifth buoy is done.',
      ],
      controls: ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys to swim', '<kbd>Shift</kbd> to sprint', '<kbd>Esc</kbd> to leave the room'],
      goal: 'Reach the float after all five buoys within 45 seconds. Finish in 30 seconds or less for a medal and 30 coins.',
    },
    icon: '💦',
    accent: '#58c7e8',
    accentDeep: '#2f9ec2',
    x: 620,
    y: 1320,
    standX: 620,
    standY: 1380,
    radius: 104,
  },
  'game-football': {
    id: 'game-football',
    name: 'Matchday Pitch',
    short: 'FOOTBALL',
    guide: {
      summary: 'A proper little pitch on the Far East lawn. Coach Rafa’s neighbours are always up for a match — take on Poppy one-on-one, or team up with Finn for two-a-side.',
      prize: 'Win: 24 coins + 3 per goal, plus a medal or trophy 🥇🏆 (every match pays at least 6).',
      looks: 'A chalked green pitch with mown stripes, two goal nets, corner flags and a kiosk at the touchline. The park regulars drift over for a kickabout between snacks.',
      howToPlay: [
        'Walk into the ball to nudge it along.',
        'Press Space or E near the ball to kick it towards the far goal.',
        'In 2v2, Finn covers the left side while you push forward.',
        'Score more than the other side before the 75 seconds are up.',
      ],
      controls: ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys to move', '<kbd>Space</kbd> or <kbd>E</kbd> to kick', '<kbd>Esc</kbd> to leave the pitch'],
      goal: 'Beat Poppy at 1v1 or Milo and Juniper at 2v2. A win pays 24 coins plus 3 per goal, and a winner’s medal or trophy; every match pays at least 6 coins.',
    },
    icon: '⚽',
    accent: '#6fce8f',
    accentDeep: '#3f9c63',
    x: 5820,
    y: 1235,
    standX: 5820,
    standY: 1345,
    radius: 112,
  },
  'game-stars': {
    id: 'game-stars',
    name: 'Star Catch',
    short: 'STAR CATCH',
    guide: {
      summary: 'Stars fall across the plaza. Catch them before they reach the ground, and catch 12 within 30 seconds.',
      prize: 'Catch 12 stars: a kite 🪁 + 30 coins.',
      looks: 'A moonlit plaza beside the fountain. Stars drop from the night sky, each one landing on a glowing ring on the ground, and its shadow grows as it falls.',
      howToPlay: [
        'Watch the glowing ring a star is falling towards.',
        'Stand on or near the ring when the star lands to catch it.',
        'Catch stars in a row to build a streak.',
      ],
      controls: ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys to move', '<kbd>Esc</kbd> to leave the room'],
      goal: 'Catch 12 stars within 30 seconds to win a kite and 30 coins. Every catch adds coins too.',
    },
    icon: '⭐',
    accent: '#ffd65e',
    accentDeep: '#d9a91f',
    x: 1600,
    y: 1150,
    standX: 1620,
    standY: 1220,
    radius: 104,
  },
};

/** The touchline kiosk sells team scarves between matches. */
export const SCARF_STAND = { targetId: 'football-kiosk', price: 4, x: 5820, y: 1345 } as const;

export const BOOTH_LIST: GameBoothDef[] = Object.values(GAME_BOOTHS);

/** Paint a warm, open-front fairground kiosk. */
export function boothTexture(def: GameBoothDef): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(BOOTH_W, BOOTH_H);
  const base = 264;

  // Ground shadow and a soft pool of warm light under the counter.
  fillAt(ctx, 'rgba(52, 38, 63, 0.18)', () => ellipse(ctx, 140, base, 112, 17));
  const glow = ctx.createRadialGradient(140, 240, 8, 140, 240, 118);
  glow.addColorStop(0, rgba(def.accent, 0.3));
  glow.addColorStop(1, rgba(def.accent, 0));
  fillAt(ctx, glow, () => ellipse(ctx, 140, 242, 118, 44));

  // Two stout posts and a cream back wall.
  fillAt(ctx, '#6b4a37', () => {
    rr(ctx, 38, 74, 16, 186, 7);
    ctx.fill();
    rr(ctx, 226, 74, 16, 186, 7);
    ctx.fill();
  });
  fillAt(ctx, '#f6e2bd', () => {
    rr(ctx, 48, 66, 184, 186, 12);
    ctx.fill();
  });
  strokeAt(ctx, 'rgba(90, 60, 40, 0.22)', 3, () => rr(ctx, 48, 66, 184, 186, 12));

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

  // The game itself, painted into a window so the booth shows what you
  // will play instead of describing it.
  ctx.save();
  ctx.beginPath();
  rr(ctx, 52, 116, PREVIEW_W, PREVIEW_H, 10);
  ctx.clip();
  ctx.translate(52, 116);
  paintBoothPreview(ctx, def.id, def.accent);
  ctx.restore();
  strokeAt(ctx, '#fff6e2', 5, () => rr(ctx, 52, 116, PREVIEW_W, PREVIEW_H, 10));
  strokeAt(ctx, def.accentDeep, 2, () => rr(ctx, 52, 116, PREVIEW_W, PREVIEW_H, 10));

  // Counter with its top lip; the short name sits on the front.
  fillAt(ctx, '#8b5a3c', () => {
    rr(ctx, 34, 218, 212, 40, 10);
    ctx.fill();
  });
  fillAt(ctx, '#c88757', () => {
    rr(ctx, 30, 214, 220, 18, 8);
    ctx.fill();
  });
  fillAt(ctx, '#f2b97f', () => {
    rr(ctx, 36, 216, 208, 6, 3);
    ctx.fill();
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6de';
  ctx.font = '800 16px "Baloo 2", "Nunito", system-ui, sans-serif';
  ctx.fillText(t(def.short), 140, 240);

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

  // Ground contact shading.
  fillAt(ctx, 'rgba(63, 42, 27, 0.16)', () => ellipse(ctx, 140, 262, 92, 6));
  fillAt(ctx, shade(def.accentDeep, -22), () => ctx.fillRect(44, 258, 192, 4));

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
