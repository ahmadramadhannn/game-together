// Shared game-booth data. This module is deliberately free of Phaser and of
// the park map so the world colliders and the game coordinator can both use
// the same placements.

import { canvasOf, ellipse, fillAt, strokeAt } from '../art';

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
 * The booths are spread across the whole park on purpose: races and the milk
 * bar in the South Gardens, hide & seek in the Deep South, star catch in the
 * East Gardens, splash dash on the Far East lake and football on its own pitch.
 * Every `stand` point is a clear, walkable patch in front of the counter
 * rather than on top of the path or inside a prop.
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
    // Deep South Gardens, beside the first cross lane.
    x: 2600,
    y: 3650,
    standX: 2600,
    standY: 3720,
    radius: 104,
  },
  'game-cow': {
    id: 'game-cow',
    name: "Milly's Milk Bar",
    short: 'MILK BAR',
    guide: {
      summary: 'Bram reckons he can milk faster than you. Out-milk him at Milly’s stall in 30 seconds, then drink up.',
      prize: 'Beat Bram: a plush cow 🐮 + 30 coins (a draw pays 15, a try earns 6).',
      looks: 'Two cows in their stalls — Milly for you, Mabel for Bram — with stools, buckets and a gold pulse ring beating around Milly’s udder.',
      howToPlay: [
        'Walk to Milly’s stool and press Squeeze to sit down and start the race.',
        'Squeeze the moment the gold pulse ring closes on Milly’s udder — landing it builds your combo and fills the bucket fastest.',
        'Fill more than Bram, or fill your bucket first — then it’s bottle-drinking time.',
      ],
      controls: ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys to move', '<kbd>Space</kbd> or <kbd>E</kbd> to squeeze', '<kbd>Esc</kbd> to leave the room'],
      goal: 'Out-milk Bram within 30 seconds to win a plush cow and 30 coins.',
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
    // On the Far East lake's south-east bank.
    x: 8075,
    y: 3950,
    standX: 8075,
    standY: 4020,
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
    // East Gardens lawn, east of the pond and off the high street.
    x: 4150,
    y: 1260,
    standX: 4150,
    standY: 1330,
    radius: 104,
  },
};

/** The touchline kiosk sells team scarves between matches. */
export const SCARF_STAND = { targetId: 'football-kiosk', price: 4, x: 5820, y: 1345 } as const;

export const BOOTH_LIST: GameBoothDef[] = Object.values(GAME_BOOTHS);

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
