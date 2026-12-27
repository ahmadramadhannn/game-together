/**
 * The park passport: a sticker book of everything you've done in the
 * park — rides ridden, games finished, snacks tasted, crops picked,
 * fish caught, the scarf earned, and every resident you've befriended.
 * Persisted on this device alongside the look and friend records.
 */

export interface StampDef {
  id: string;
  group: string;
  icon: string;
  name: string;
}

const G = { rides: 'Rides', games: 'Mini-games', foods: 'Snacks', fruits: 'Fruits & picking', bits: 'Keepsakes', medals: 'Medals' };

export const STAMP_DEFS: StampDef[] = [
  { id: 'ride-ferris', group: G.rides, icon: '🎡', name: 'Sky Wheel' },
  { id: 'ride-coaster', group: G.rides, icon: '🎢', name: 'Skyline Run' },
  { id: 'game-game-flag-dash', group: G.games, icon: '🚩', name: 'Flag Dash' },
  { id: 'game-game-hide-seek', group: G.games, icon: '🙈', name: 'Hide & Seek' },
  { id: 'game-game-cow', group: G.games, icon: '🐮', name: "Milly's Milk Bar" },
  { id: 'game-game-splash', group: G.games, icon: '🌊', name: 'Splash Dash' },
  { id: 'game-game-stars', group: G.games, icon: '⭐', name: 'Star Catch' },
  { id: 'game-game-football', group: G.games, icon: '⚽', name: 'Matchday Pitch' },
  { id: 'food-icecream', group: G.foods, icon: '🍦', name: 'Ice cream' },
  { id: 'food-popcorn', group: G.foods, icon: '🍿', name: 'Popcorn' },
  { id: 'food-lemonade', group: G.foods, icon: '🍋', name: 'Lemonade' },
  { id: 'food-coffee', group: G.foods, icon: '☕', name: 'Coffee' },
  { id: 'food-cake', group: G.foods, icon: '🍰', name: 'Cake' },
  { id: 'food-burger', group: G.foods, icon: '🍔', name: 'Burger' },
  { id: 'food-noodles', group: G.foods, icon: '🍜', name: 'Noodles' },
  { id: 'food-candyfloss', group: G.foods, icon: '🍭', name: 'Candy floss' },
  { id: 'food-toffeeapple', group: G.foods, icon: '🍎', name: 'Toffee apple' },
  { id: 'food-pretzel', group: G.foods, icon: '🥨', name: 'Pretzel' },
  { id: 'fruit-apple', group: G.fruits, icon: '🍎', name: 'Apple' },
  { id: 'fruit-orange', group: G.fruits, icon: '🍊', name: 'Orange' },
  { id: 'fruit-pear', group: G.fruits, icon: '🍐', name: 'Pear' },
  { id: 'fruit-cherry', group: G.fruits, icon: '🍒', name: 'Cherry' },
  { id: 'fruit-lemon', group: G.fruits, icon: '🍋', name: 'Lemon' },
  { id: 'fruit-peach', group: G.fruits, icon: '🍑', name: 'Peach' },
  { id: 'fruit-persimmon', group: G.fruits, icon: '🍅', name: 'Persimmon' },
  { id: 'fruit-strawberry', group: G.fruits, icon: '🍓', name: 'Strawberry' },
  { id: 'fruit-blueberry', group: G.fruits, icon: '🫐', name: 'Blueberry' },
  { id: 'fruit-flower', group: G.fruits, icon: '🌸', name: 'Flowers' },
  { id: 'fruit-blossom', group: G.fruits, icon: '🌷', name: 'Blossom' },
  { id: 'fruit-winterberry', group: G.fruits, icon: '❄️', name: 'Winterberry' },
  { id: 'fish', group: G.bits, icon: '🎣', name: 'First catch' },
  { id: 'scarf', group: G.bits, icon: '🧣', name: 'Team scarf' },
  { id: 'help', group: G.bits, icon: '🤝', name: 'Helping hand' },
  { id: 'photo-booth', group: G.bits, icon: '📷', name: 'First snapshot' },
];

// Medal stamps (feedback 6.3): bronze/silver/gold per booth game,
// granted by the bests tracker when a run reaches the threshold.
const MEDAL_GAMES: [string, string][] = [
  ['game-stars', '⭐'],
  ['game-cow', '🥛'],
  ['game-football', '⚽'],
  ['game-flag-dash', '🏁'],
  ['game-splash', '💦'],
  ['game-hide-seek', '🙈'],
];
for (const [gid, icon] of MEDAL_GAMES) {
  for (const tier of ['bronze', 'silver', 'gold']) {
    STAMP_DEFS.push({
      id: `medal-${gid}-${tier}`,
      group: G.medals,
      icon,
      name: `${tier[0].toUpperCase()}${tier.slice(1)} medal`,
    });
  }
}

/** One stamp per park resident befriended (friend level or better). */
export const FRIEND_STAMP_TOTAL = 26;

export function stampDef(id: string): StampDef | undefined {
  return STAMP_DEFS.find((d) => d.id === id);
}

const KEY = 'togetherland-passport-v1';

interface StampRecord {
  at: number;
  name?: string;
}

function load(): Record<string, StampRecord> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, StampRecord>;
  } catch {
    return {};
  }
}

const stamps: Record<string, StampRecord> = load();

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(stamps));
  } catch {
    /* private mode — the book still works in memory */
  }
}

export function hasStamp(id: string): boolean {
  return id in stamps;
}

/** Returns true when this is a brand-new stamp. */
export function addStamp(id: string, name?: string): boolean {
  if (id in stamps) return false;
  stamps[id] = { at: Date.now(), name };
  save();
  return true;
}

export function stampCount(): number {
  return Object.keys(stamps).length;
}

export function stampTotal(): number {
  return STAMP_DEFS.length + FRIEND_STAMP_TOTAL;
}

export function friendStamps(): { id: string; name: string }[] {
  return Object.entries(stamps)
    .filter(([id]) => id.startsWith('friend-'))
    .map(([id, rec]) => ({ id, name: rec.name ?? id.slice('friend-'.length) }));
}
