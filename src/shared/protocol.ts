/** Messages exchanged between the browser and the park server. */

export type EmoteKind = 'wave' | 'heart' | 'dance' | 'laugh' | 'jump' | 'highfive' | 'hug';

export const EMOTES: EmoteKind[] = ['wave', 'heart', 'dance', 'laugh', 'jump', 'highfive', 'hug'];

export const EMOTE_ICONS: Record<EmoteKind, string> = {
  wave: '👋',
  heart: '💖',
  dance: '🕺',
  laugh: '😄',
  jump: '✨',
  highfive: '🙌',
  hug: '🤗',
};

export interface Look {
  skin: number;
  hairStyle: string;
  hairColor: number;
  hat: string;
  hatColor: number;
  outfit: string;
  outfitColor: number;
  shoes: string;
  shoeColor: number;
  accessory: string;
  /** Ride chosen in the dressing room ('none' = on foot). See VEHICLES. */
  vehicle: string;
}

export interface Visitor {
  name: string;
  look: Look;
  /** Visitor-pass token; a claimed pass always arrives under its claimed name. */
  pass?: string;
}

export type Dir = 'down' | 'up' | 'left' | 'right';

/** A player or park wanderer as it exists in the shared world. */
export interface Person {
  id: string;
  name: string;
  look: Look;
  x: number;
  y: number;
  dir: Dir;
  moving: boolean;
  /** False while the visitor's ride is parked beside them (on foot). */
  mounted?: boolean;
  /** Altitude in px above the ground for flying rides (0/absent = grounded). */
  alt?: number;
  npc: boolean;
  /** Lawn activity the wanderer is sharing right now (badminton, frisbee…). */
  activity?: string;
  /** Id of the partner sharing that activity, if any. */
  partnerId?: string;
}

/** Things a visitor can actually do with the park's furniture. */
export type ActionKind = 'sit' | 'stand' | 'fish' | 'pick' | 'feed' | 'balloon' | 'play' | 'swim' | 'buy' | 'toss' | 'quest' | 'photo';

export const ACTION_LABELS: Record<ActionKind, string> = {
  sit: 'Sit down',
  stand: 'Stand up',
  fish: 'Go fishing',
  pick: 'Pick something ripe',
  feed: 'Feed the ducks',
  balloon: 'Take a balloon',
  play: 'Play a park game',
  swim: 'Go swimming',
  buy: 'Buy a snack',
  toss: 'Toss a wrapper in the bin',
  quest: 'Help a friend',
  photo: 'Take a snapshot',
};

export type ItemKind =
  | 'fish'
  | 'apple'
  | 'orange'
  | 'pear'
  | 'cherry'
  | 'lemon'
  | 'peach'
  | 'persimmon'
  | 'strawberry'
  | 'blueberry'
  | 'flower'
  | 'blossom'
  | 'winterberry'
  // Snacks bought from vendors, food trucks and the park's food kiosks.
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
  // Souvenirs from the matchday kiosk and the photo booth.
  | 'scarf'
  | 'photo'
  // Prizes won at the game booths.
  | 'plush'
  | 'trophy'
  | 'medal'
  | 'kite'
  | 'duck';

export const ITEM_ICONS: Record<ItemKind, string> = {
  fish: '🐟',
  apple: '🍎',
  orange: '🍊',
  pear: '🍐',
  cherry: '🍒',
  lemon: '🍋',
  peach: '🍑',
  persimmon: '🟠',
  strawberry: '🍓',
  blueberry: '🫐',
  flower: '🌼',
  blossom: '🌸',
  winterberry: '🔴',
  icecream: '🍦',
  popcorn: '🍿',
  lemonade: '🥤',
  coffee: '☕',
  cake: '🍰',
  burger: '🍔',
  noodles: '🍜',
  candyfloss: '🍭',
  toffeeapple: '🍎',
  pretzel: '🥨',
  scarf: '🧣',
  photo: '📷',
  plush: '🧸',
  trophy: '🏆',
  medal: '🏅',
  kite: '🪁',
  duck: '🦆',
};

export const ITEM_NAMES: Record<ItemKind, string> = {
  fish: 'a fish',
  apple: 'an apple',
  orange: 'an orange',
  pear: 'a pear',
  cherry: 'cherries',
  lemon: 'a lemon',
  peach: 'a peach',
  persimmon: 'a persimmon',
  strawberry: 'a strawberry',
  blueberry: 'blueberries',
  flower: 'a flower',
  blossom: 'a blossom sprig',
  winterberry: 'winterberries',
  icecream: 'an ice cream',
  popcorn: 'popcorn',
  lemonade: 'a lemonade',
  coffee: 'a coffee',
  cake: 'a slice of cake',
  burger: 'a burger',
  noodles: 'a bowl of noodles',
  candyfloss: 'candy floss',
  toffeeapple: 'a toffee apple',
  pretzel: 'a pretzel',
  scarf: 'a team scarf',
  photo: 'a photo strip',
  plush: 'a plush bear',
  trophy: 'a trophy',
  medal: 'a medal',
  kite: 'a kite',
  duck: 'a toy duck',
};

export interface Item {
  id: string;
  kind: ItemKind;
  variant: string;
}

export interface ParkState {
  tally: Record<ActionKind, number>;
  items: Item[];
  /** The visitor's own tickets, coins and game record (see wallet.ts). */
  wallet: import('./wallet').Wallet;
}

export type ServerMessage =
  | { t: 'hello'; selfId: string; people: Person[] }
  | { t: 'join'; person: Person }
  | { t: 'leave'; id: string; name: string }
  | { t: 'move'; id: string; x: number; y: number; dir: Dir; moving: boolean; mounted?: boolean; alt?: number; activity?: string; partnerId?: string }
  /** NPC planner lines keep `{name}` in `text` with the fill in `partner`,
   *  so each client can render them in the visitor's own language. */
  | { t: 'chat'; id: string; name: string; text: string; at: number; partner?: string }
  | { t: 'emote'; id: string; emote: EmoteKind }
  | { t: 'count'; people: number }
  | { t: 'action'; id: string; action: ActionKind; target: string; item?: Item }
  | { t: 'state'; tally: Record<ActionKind, number> };

export type ClientMessage =
  | { t: 'join'; visitor: Visitor }
  | { t: 'move'; x: number; y: number; dir: Dir; moving: boolean; mounted?: boolean; alt?: number }
  | { t: 'chat'; text: string }
  | { t: 'emote'; emote: EmoteKind }
  | { t: 'action'; action: ActionKind; target: string; item?: Item };

export function sanitizeName(raw: unknown): string {
  const text = typeof raw === 'string' ? raw : '';
  const clean = text.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  return clean.slice(0, 16) || 'Visitor';
}

export function sanitizeChat(raw: unknown): string {
  const text = typeof raw === 'string' ? raw : '';
  const clean = text.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return clean.slice(0, 140);
}

/** A pass token is an opaque id minted when a name tag was claimed. */
export function sanitizePass(raw: unknown): string {
  return typeof raw === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(raw) ? raw : '';
}
