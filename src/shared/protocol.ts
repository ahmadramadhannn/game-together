/** Messages exchanged between the browser and the park server. */

export type EmoteKind = 'wave' | 'heart' | 'dance' | 'laugh' | 'jump';

export const EMOTES: EmoteKind[] = ['wave', 'heart', 'dance', 'laugh', 'jump'];

export const EMOTE_ICONS: Record<EmoteKind, string> = {
  wave: '👋',
  heart: '💖',
  dance: '🕺',
  laugh: '😄',
  jump: '✨',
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
  npc: boolean;
}

/** Things a visitor can actually do with the park's furniture. */
export type ActionKind = 'sit' | 'stand' | 'fish' | 'apple' | 'feed' | 'balloon';

export const ACTION_LABELS: Record<ActionKind, string> = {
  sit: 'Sit down',
  stand: 'Stand up',
  fish: 'Go fishing',
  apple: 'Pick an apple',
  feed: 'Feed the ducks',
  balloon: 'Take a balloon',
};

export type ItemKind = 'fish' | 'apple';

export const ITEM_ICONS: Record<ItemKind, string> = {
  fish: '🐟',
  apple: '🍎',
};

export const ITEM_NAMES: Record<ItemKind, string> = {
  fish: 'a fish',
  apple: 'an apple',
};

export interface Item {
  id: string;
  kind: ItemKind;
  variant: string;
}

export interface ParkState {
  tally: Record<ActionKind, number>;
  items: Item[];
}

export type ServerMessage =
  | { t: 'hello'; selfId: string; people: Person[] }
  | { t: 'join'; person: Person }
  | { t: 'leave'; id: string; name: string }
  | { t: 'move'; id: string; x: number; y: number; dir: Dir; moving: boolean }
  | { t: 'chat'; id: string; name: string; text: string; at: number }
  | { t: 'emote'; id: string; emote: EmoteKind }
  | { t: 'count'; people: number }
  | { t: 'action'; id: string; action: ActionKind; target: string; item?: Item }
  | { t: 'state'; tally: Record<ActionKind, number> };

export type ClientMessage =
  | { t: 'join'; visitor: Visitor }
  | { t: 'move'; x: number; y: number; dir: Dir; moving: boolean }
  | { t: 'chat'; text: string }
  | { t: 'emote'; emote: EmoteKind }
  | { t: 'action'; action: ActionKind; target: string };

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
