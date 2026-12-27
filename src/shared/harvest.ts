import type { ItemKind } from './protocol';

/**
 * Everything a visitor can pick in the park, besides fishing. This catalogue
 * is shared: the client draws and prompts with it, and the server uses it to
 * mint the item a distant visitor sees you pick. Keep it free of canvas /
 * DOM code so the server can import it.
 */

export type HarvestKind = Exclude<
  ItemKind,
  | 'fish'
  | 'plush'
  | 'trophy'
  | 'medal'
  | 'kite'
  | 'duck'
  | 'icecream'
  | 'popcorn'
  | 'lemonade'
  | 'coffee'
  | 'cake'
  | 'burger'
  | 'noodles'
  | 'candyfloss'
  | 'toffeeapple'
  | 'pretzel'
  | 'scarf'
  | 'photo'
>;

export interface HarvestDef {
  /** Prompt shown when standing next to a bearing spot, e.g. "Pick an orange". */
  prompt: string;
  /** Varieties of this crop; the variant keys the drawn colours. */
  variants: string[];
  /** Buy-line when one is picked, keyed by variant. */
  lines: Record<string, string>;
}

export const HARVEST: Record<HarvestKind, HarvestDef> = {
  apple: {
    prompt: 'Pick an apple',
    variants: ['red', 'golden'],
    lines: { red: 'A crisp apple', golden: 'A golden apple!' },
  },
  orange: {
    prompt: 'Pick an orange',
    variants: ['navel', 'blood'],
    lines: { navel: 'A sunny orange', blood: 'A blood orange!' },
  },
  pear: {
    prompt: 'Pick a pear',
    variants: ['green', 'russet'],
    lines: { green: 'A juicy pear', russet: 'A honeyed russet pear' },
  },
  cherry: {
    prompt: 'Pick cherries',
    variants: ['red', 'dark'],
    lines: { red: 'A handful of cherries', dark: 'Dark, sweet cherries' },
  },
  lemon: {
    prompt: 'Pick a lemon',
    variants: ['meyer', 'eureka'],
    lines: { meyer: 'A sweet Meyer lemon', eureka: 'A zingy lemon' },
  },
  peach: {
    prompt: 'Pick a peach',
    variants: ['blush', 'gold'],
    lines: { blush: 'A blushing peach', gold: 'A golden peach' },
  },
  persimmon: {
    prompt: 'Pick a persimmon',
    variants: ['ripe', 'firm'],
    lines: { ripe: 'A soft, ripe persimmon', firm: 'A firm persimmon' },
  },
  strawberry: {
    prompt: 'Pick a strawberry',
    variants: ['garden', 'wild'],
    lines: { garden: 'A plump garden strawberry', wild: 'A tiny wild strawberry' },
  },
  blueberry: {
    prompt: 'Pick blueberries',
    variants: ['blue', 'wild'],
    lines: { blue: 'A dusty-blue blueberry', wild: 'Wild blueberries!' },
  },
  flower: {
    prompt: 'Pick a flower',
    variants: ['daisy', 'tulip', 'sunflower'],
    lines: { daisy: 'A daisy for your pocket', tulip: 'A spring tulip', sunflower: 'A towering sunflower' },
  },
  blossom: {
    prompt: 'Pick a blossom sprig',
    variants: ['cherry', 'plum'],
    lines: { cherry: 'A cherry-blossom sprig', plum: 'A plum-blossom sprig' },
  },
  winterberry: {
    prompt: 'Pick winterberries',
    variants: ['red', 'coral'],
    lines: { red: 'Bright winterberries', coral: 'Coral winterberries' },
  },
};

/** The four seasons, and the crop the seasonal tree bears in each. */
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export const SEASONAL_CROP: Record<Season, HarvestKind> = {
  spring: 'blossom',
  summer: 'peach',
  autumn: 'persimmon',
  winter: 'winterberry',
};

export function seasonAt(date = new Date()): Season {
  const m = date.getMonth();
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  if (m >= 8 && m <= 10) return 'autumn';
  return 'winter';
}

/** What the seasonal tree is bearing right now (meteorological seasons). */
export function seasonalCropAt(date = new Date()): { season: Season; kind: HarvestKind } {
  const season = seasonAt(date);
  return { season, kind: SEASONAL_CROP[season] };
}

// --------------------------------------------------------------- spots ----

export type HarvestShape = 'tree' | 'bush' | 'patch';

export interface HarvestSpot {
  id: string;
  x: number;
  y: number;
  lean: number;
  shape: HarvestShape;
  /** Crop borne here, or 'seasonal' for the tree that follows the calendar. */
  kind: HarvestKind | 'seasonal';
}

/**
 * Bearing spots around the park: orchard trees along the north fence and
 * gardens, berry bushes by the pond and bandstand, and flower patches on
 * the grass. Ids are stable — they travel over the wire as action targets.
 */
export const HARVEST_SPOTS: HarvestSpot[] = [
  { id: 'apple-0', x: 1120, y: 690, lean: -1, shape: 'tree', kind: 'apple' },
  { id: 'apple-1', x: 1500, y: 900, lean: 1, shape: 'tree', kind: 'apple' },
  { id: 'apple-2', x: 880, y: 980, lean: -1, shape: 'tree', kind: 'apple' },
  { id: 'orange-0', x: 1700, y: 1600, lean: 1, shape: 'tree', kind: 'orange' },
  { id: 'cherry-0', x: 1980, y: 1690, lean: 1, shape: 'tree', kind: 'cherry' },
  { id: 'pear-0', x: 650, y: 770, lean: -1, shape: 'tree', kind: 'pear' },
  { id: 'lemon-0', x: 2350, y: 1040, lean: 1, shape: 'tree', kind: 'lemon' },
  { id: 'peach-0', x: 560, y: 1240, lean: -1, shape: 'tree', kind: 'peach' },
  { id: 'seasonal-0', x: 1340, y: 640, lean: -1, shape: 'tree', kind: 'seasonal' },
  { id: 'strawberry-0', x: 845, y: 1500, lean: 0, shape: 'bush', kind: 'strawberry' },
  { id: 'blueberry-0', x: 1890, y: 1230, lean: 0, shape: 'bush', kind: 'blueberry' },
  { id: 'flower-0', x: 1120, y: 1500, lean: 0, shape: 'patch', kind: 'flower' },
  { id: 'flower-1', x: 2050, y: 1680, lean: 0, shape: 'patch', kind: 'flower' },
  // The doubled park's orchards and patches: Far East Gardens groves,
  // the lake banks, and Deep South meadows.
  { id: 'apple-3', x: 5880, y: 980, lean: -1, shape: 'tree', kind: 'apple' },
  { id: 'orange-1', x: 7000, y: 1000, lean: 1, shape: 'tree', kind: 'orange' },
  { id: 'cherry-1', x: 8450, y: 1050, lean: 1, shape: 'tree', kind: 'cherry' },
  { id: 'lemon-1', x: 6650, y: 3250, lean: -1, shape: 'tree', kind: 'lemon' },
  { id: 'seasonal-1', x: 4950, y: 3350, lean: 1, shape: 'tree', kind: 'seasonal' },
  { id: 'peach-1', x: 700, y: 4200, lean: -1, shape: 'tree', kind: 'peach' },
  { id: 'pear-1', x: 2050, y: 4300, lean: 1, shape: 'tree', kind: 'pear' },
  { id: 'strawberry-1', x: 7520, y: 4500, lean: 0, shape: 'bush', kind: 'strawberry' },
  { id: 'blueberry-1', x: 2980, y: 5220, lean: 0, shape: 'bush', kind: 'blueberry' },
  { id: 'flower-2', x: 7350, y: 2050, lean: 0, shape: 'patch', kind: 'flower' },
  { id: 'flower-3', x: 1720, y: 5120, lean: 0, shape: 'patch', kind: 'flower' },
];

/** Reach point + radius for standing next to a spot (trees lean over paths). */
export function harvestReach(spot: HarvestSpot): { x: number; y: number; r: number } {
  if (spot.shape === 'tree') return { x: spot.x, y: spot.y + 40, r: 108 };
  if (spot.shape === 'bush') return { x: spot.x, y: spot.y + 8, r: 96 };
  return { x: spot.x, y: spot.y + 4, r: 92 };
}

/** Resolve a spot's crop (the seasonal tree follows the calendar). */
export function spotCrop(spot: HarvestSpot, date = new Date()): HarvestKind {
  return spot.kind === 'seasonal' ? seasonalCropAt(date).kind : spot.kind;
}

export function spotById(id: string): HarvestSpot | undefined {
  return HARVEST_SPOTS.find((s) => s.id === id);
}
