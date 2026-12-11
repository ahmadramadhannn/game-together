import type { Look } from '../shared/protocol';

export interface PaletteColor {
  id: number;
  name: string;
  hex: string;
  shade: string;
}

export type Palette = PaletteColor[];

function palette(entries: [string, string, string][]): Palette {
  return entries.map(([name, hex, shade], id) => ({ id, name, hex, shade }));
}

export const SKIN_TONES = palette([
  ['Porcelain', '#ffe1c9', '#f0bfa0'],
  ['Peach', '#ffd3b2', '#efb693'],
  ['Honey', '#f4c08b', '#dfa46c'],
  ['Amber', '#e2a26a', '#c7854f'],
  ['Caramel', '#bf7f51', '#a0623a'],
  ['Cocoa', '#8d5a3b', '#704228'],
  ['Umber', '#6b4029', '#52301d'],
  ['Deep', '#4a2c1c', '#382014'],
  ['Moon', '#e8c6f0', '#cfa2da'],
  ['Moss', '#b6d69a', '#95b878'],
] as [string, string, string][]);

export const HAIR_COLORS = palette([
  ['Onyx', '#2c2230', '#1b1420'],
  ['Chestnut', '#6b3f2a', '#4f2c1b'],
  ['Honey', '#c98a4b', '#a66b34'],
  ['Blond', '#f1d37c', '#d6b254'],
  ['Coral', '#ff7a6b', '#de5a4d'],
  ['Lavender', '#b79bf5', '#9377d8'],
  ['Mint', '#7fe0c4', '#5cbfa3'],
  ['Sky', '#8ec6ff', '#6aa5e0'],
  ['Cotton', '#ffd1e0', '#eaa9c0'],
  ['Moss', '#7fa870', '#628a56'],
  ['Silver', '#d6d9e6', '#b2b6c7'],
  ['Plum', '#5a2d5e', '#431f47'],
] as [string, string, string][]);

export const HAT_COLORS = palette([
  ['Cherry', '#ff6b6b', '#d95050'],
  ['Sunny', '#ffc857', '#e0a63e'],
  ['Sky', '#80bfff', '#63a0de'],
  ['Mint', '#5fd3ad', '#44b893'],
  ['Grape', '#a78bfa', '#8a6ee0'],
  ['Grapefruit', '#ff9f6b', '#e3824f'],
  ['Cream', '#fff3dc', '#e3d2b6'],
  ['Ink', '#3c3346', '#2a2333'],
  ['Rose', '#ffb3c6', '#e592a8'],
  ['Leaf', '#7bc47f', '#5fa763'],
  ['Lemon', '#e9f27a', '#cdd75e'],
  ['Berry', '#e05fa0', '#c04787'],
] as [string, string, string][]);

export const OUTFIT_COLORS = palette([
  ['Cherry', '#ff7a7a', '#d95c5c'],
  ['Sunny', '#ffcf6b', '#e0af4b'],
  ['Sky', '#87c4ff', '#66a5e3'],
  ['Mint', '#69dcb8', '#4bbd9a'],
  ['Grape', '#ad93ff', '#8c72e6'],
  ['Rose', '#ffb0c8', '#e690ab'],
  ['Cream', '#fff5e2', '#e4d5bd'],
  ['Ink', '#4a4158', '#332c40'],
  ['Ocean', '#4f8fda', '#3c74b6'],
  ['Meadow', '#8ad07f', '#6bb262'],
  ['Lemon', '#f3e97b', '#d8cd5c'],
  ['Coral', '#ff9a7d', '#e57d61'],
] as [string, string, string][]);

export const SHOE_COLORS = palette([
  ['Ink', '#3b3242', '#2a2330'],
  ['Snow', '#fffaf0', '#e3dccc'],
  ['Cherry', '#f36a6a', '#cf5252'],
  ['Sunny', '#ffc857', '#dfa63e'],
  ['Sky', '#7cb8f5', '#5e99d6'],
  ['Mint', '#5fcfae', '#47b291'],
  ['Grape', '#a08af0', '#816ddd'],
  ['Cocoa', '#7a5236', '#5e3d27'],
  ['Rose', '#f79ab8', '#dc7f9e'],
  ['Lemon', '#e8ef6e', '#ccd355'],
  ['Midnight', '#2f5b8a', '#234668'],
  ['Cloud', '#d9deec', '#bcc2d4'],
] as [string, string, string][]);

export interface HairStyle {
  id: string;
  label: string;
}

export const HAIR_STYLES: HairStyle[] = [
  { id: 'short', label: 'Short' },
  { id: 'buzz', label: 'Buzz' },
  { id: 'bob', label: 'Bob' },
  { id: 'long', label: 'Long' },
  { id: 'spiky', label: 'Spiky' },
  { id: 'curly', label: 'Curls' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'buns', label: 'Buns' },
  { id: 'mohawk', label: 'Mohawk' },
  { id: 'wavy', label: 'Wavy' },
  { id: 'bald', label: 'Bald' },
];

export const HATS = [
  { id: 'none', label: 'None' },
  { id: 'cap', label: 'Cap' },
  { id: 'beanie', label: 'Beanie' },
  { id: 'bucket', label: 'Bucket' },
  { id: 'tophat', label: 'Top hat' },
  { id: 'sunhat', label: 'Sun hat' },
  { id: 'crown', label: 'Crown' },
  { id: 'party', label: 'Party' },
  { id: 'headphones', label: 'Phones' },
  { id: 'bow', label: 'Bow' },
  { id: 'cowboy', label: 'Cowboy' },
  { id: 'flower', label: 'Flower' },
  { id: 'starclip', label: 'Star clip' },
];

export const OUTFITS = [
  { id: 'tshirt', label: 'T-shirt' },
  { id: 'hoodie', label: 'Hoodie' },
  { id: 'overalls', label: 'Overalls' },
  { id: 'jacket', label: 'Jacket' },
  { id: 'dress', label: 'Dress' },
  { id: 'sweater', label: 'Sweater' },
  { id: 'vest', label: 'Vest' },
  { id: 'uniform', label: 'Uniform' },
  { id: 'raincoat', label: 'Raincoat' },
];

export const SHOES = [
  { id: 'sneakers', label: 'Sneakers' },
  { id: 'boots', label: 'Boots' },
  { id: 'sandals', label: 'Sandals' },
  { id: 'slippers', label: 'Slippers' },
  { id: 'maryjanes', label: 'Mary janes' },
  { id: 'hightops', label: 'High tops' },
];

export interface VehicleDef {
  id: string;
  label: string;
  icon: string;
  /** Park speed in px/s while cruising (the doubled park is a long way across). */
  cruise: number;
  /** Park speed in px/s while hurrying (hold Shift). */
  hurry: number;
  /** True for rides that actually leave the ground (the mini copter). */
  flies?: boolean;
  blurb: string;
}

/**
 * Flight heights for rides with `flies: true`, in px above the rider's
 * ground position. The sprite lifts by this much while the shadow stays
 * on the ground, so altitude reads at a glance.
 */
/** Drifting just above the skids' shadow once the rotor spools up. */
export const FLY_HOVER_ALT = 62;
/** The height reached by simply rolling forward — clear of trees and stalls. */
export const FLY_CRUISE_ALT = 108;
/** Full climb (hold Space / the ⬆ button): the whole park at your feet. */
export const FLY_MAX_ALT = 168;
/** At or above this, the ride is over the rooftops: ground colliders are flown over. */
export const FLY_SAFE_ALT = 48;

export function vehicleFlies(id: string | undefined): boolean {
  return Boolean(vehicleDef(id).flies);
}

/**
 * The rides a visitor can pick in the dressing room. 'none' is walking:
 * its speeds are the plain walk/run speeds, so the park can always ask
 * `vehicleSpeed()` without special-casing feet.
 */
export const VEHICLES: VehicleDef[] = [
  { id: 'none', label: 'On foot', icon: '🚶', cruise: 185, hurry: 285, blurb: 'Your own two feet — the classic stroll.' },
  { id: 'bicycle', label: 'Bicycle', icon: '🚲', cruise: 415, hurry: 515, blurb: 'Pedal power for the long lanes.' },
  { id: 'longbike', label: 'Long bike', icon: '🚴‍♀️', cruise: 425, hurry: 525, blurb: 'A four-seat tandem — room for the whole crew, pedals optional.' },
  { id: 'scooter', label: 'Kick scooter', icon: '🛴', cruise: 345, hurry: 425, blurb: 'Kick, glide, kick, glide.' },
  { id: 'wheelchair', label: 'Wheelchair', icon: '♿', cruise: 310, hurry: 385, blurb: 'Big wheels, smooth rolling, zero pedalling.' },
  { id: 'skateboard', label: 'Skateboard', icon: '🛹', cruise: 375, hurry: 465, blurb: 'Hop on and roll — mind the fountain plaza.' },
  { id: 'tricycle', label: 'Tricycle', icon: '🚴', cruise: 300, hurry: 370, blurb: 'Three wheels, a basket, and all the time in the world.' },
  { id: 'moped', label: 'Moped', icon: '🛵', cruise: 575, hurry: 700, blurb: 'For Far East trips and very important detours.' },
  { id: 'parkcart', label: 'Park cart', icon: '🛺', cruise: 450, hurry: 545, blurb: 'A leisurely four-wheeled bench on wheels.' },
  { id: 'hoverboard', label: 'Hoverboard', icon: '🛸', cruise: 395, hurry: 490, blurb: 'A humming little board that floats you over the grass.' },
  { id: 'unicycle', label: 'Unicycle', icon: '🎪', cruise: 285, hurry: 350, blurb: 'One wheel, perfect balance, and a very smug grin.' },
  { id: 'boat', label: 'Watercraft', icon: '🚤', cruise: 445, hurry: 540, blurb: 'A little speedboat for lake days and pond detours.' },
  { id: 'helicopter', label: 'Mini copter', icon: '🚁', cruise: 760, hurry: 880, flies: true, blurb: 'It really flies — lifts off, buzzes over the trees, hold Space to climb and C to land.' },
  { id: 'hotairballoon', label: 'Hot-air balloon', icon: '🎈', cruise: 235, hurry: 300, blurb: 'The slowest ride in the park. Drift, wave, repeat.' },
];

export function vehicleDef(id: string | undefined): VehicleDef {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0]!;
}

export function vehicleSpeed(id: string | undefined, hurry: boolean): number {
  const def = vehicleDef(id);
  return hurry ? def.hurry : def.cruise;
}

/**
 * How fast a wandering park resident rolls (px/s): brisker than a stroll,
 * calmer than a visitor in a hurry. 0 for foot-powered wanderers, who keep
 * their own randomized pace.
 */
export function vehicleWanderSpeed(id: string | undefined): number {
  const def = vehicleDef(id);
  if (def.id === 'none') return 0;
  // ~half cruise, but keep the spread: a wandering moped should visibly
  // outrun a wandering tricycle (the old 185 ceiling squashed them equal).
  return Math.min(285, Math.max(105, Math.round(def.cruise * 0.52)));
}

export const ACCESSORIES = [
  { id: 'none', label: 'None' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'shades', label: 'Shades' },
  { id: 'scarf', label: 'Scarf' },
  { id: 'backpack', label: 'Backpack' },
  { id: 'balloon', label: 'Balloon' },
  { id: 'balloonBlue', label: 'Blue balloon' },
  { id: 'medalpin', label: 'Medal pin' },
  { id: 'plushcow', label: 'Plush cow' },
  { id: 'kite', label: 'Kite' },
];

export const DEFAULT_LOOK: Look = {
  skin: 1,
  hairStyle: 'short',
  hairColor: 0,
  hat: 'cap',
  hatColor: 0,
  outfit: 'tshirt',
  outfitColor: 3,
  shoes: 'sneakers',
  shoeColor: 0,
  accessory: 'none',
  vehicle: 'none',
};

const FIRST_NAMES = [
  'Pip', 'Juniper', 'Marco', 'Nova', 'Theo', 'Luna', 'Biscuit', 'Wren', 'Milo', 'Sage',
  'Indigo', 'Clover', 'Remi', 'Ziggy', 'Olive', 'Felix', 'Hazel', 'Otis', 'Pepper', 'Rory',
  'Sunny', 'Toby', 'Basil', 'Cleo', 'Dot', 'Finn', 'Ginger', 'Honey', 'Iris', 'Juno',
];

const SURNAME_HINTS = ['Doodle', 'Breeze', 'Sprout', 'Peach', 'Comet', 'Pebble', 'Maple', 'Whistle'];

function pick<T>(list: readonly T[], rng: () => number): T {
  return list[Math.floor(rng() * list.length)]!;
}

export function randomName(rng: () => number = Math.random): string {
  const first = pick(FIRST_NAMES, rng);
  return rng() < 0.35 ? `${first} ${pick(SURNAME_HINTS, rng)}` : first;
}

export function randomLook(rng: () => number = Math.random): Look {
  return {
    skin: Math.floor(rng() * SKIN_TONES.length),
    hairStyle: pick(HAIR_STYLES, rng).id,
    hairColor: Math.floor(rng() * HAIR_COLORS.length),
    hat: rng() < 0.45 ? 'none' : pick(HATS, rng).id,
    hatColor: Math.floor(rng() * HAT_COLORS.length),
    outfit: pick(OUTFITS, rng).id,
    outfitColor: Math.floor(rng() * OUTFIT_COLORS.length),
    shoes: pick(SHOES, rng).id,
    shoeColor: Math.floor(rng() * SHOE_COLORS.length),
    accessory: rng() < 0.55 ? 'none' : pick(ACCESSORIES.slice(1), rng).id,
    vehicle: rng() < 0.45 ? 'none' : pick(VEHICLES.slice(1), rng).id,
  };
}

export function clampIndex(value: unknown, length: number, fallback = 0): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : fallback;
  return ((n % length) + length) % length;
}

/** Repairs a look that came from storage or the network. */
export function normalizeLook(raw: unknown): Look {
  const input = (raw ?? {}) as Partial<Record<keyof Look, unknown>>;
  const pickId = (value: unknown, options: { id: string }[], fallback: string) =>
    typeof value === 'string' && options.some((o) => o.id === value) ? value : fallback;

  return {
    skin: clampIndex(input.skin, SKIN_TONES.length, DEFAULT_LOOK.skin),
    hairStyle: pickId(input.hairStyle, HAIR_STYLES, DEFAULT_LOOK.hairStyle),
    hairColor: clampIndex(input.hairColor, HAIR_COLORS.length, DEFAULT_LOOK.hairColor),
    hat: pickId(input.hat, HATS, DEFAULT_LOOK.hat),
    hatColor: clampIndex(input.hatColor, HAT_COLORS.length, DEFAULT_LOOK.hatColor),
    outfit: pickId(input.outfit, OUTFITS, DEFAULT_LOOK.outfit),
    outfitColor: clampIndex(input.outfitColor, OUTFIT_COLORS.length, DEFAULT_LOOK.outfitColor),
    shoes: pickId(input.shoes, SHOES, DEFAULT_LOOK.shoes),
    shoeColor: clampIndex(input.shoeColor, SHOE_COLORS.length, DEFAULT_LOOK.shoeColor),
    accessory: pickId(input.accessory, ACCESSORIES, DEFAULT_LOOK.accessory),
    vehicle: pickId(input.vehicle, VEHICLES, DEFAULT_LOOK.vehicle),
  };
}

export function colorOf(list: Palette, id: number): PaletteColor {
  return list[id] ?? list[0]!;
}
