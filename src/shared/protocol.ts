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

export type ServerMessage =
  | { t: 'hello'; selfId: string; people: Person[] }
  | { t: 'join'; person: Person }
  | { t: 'leave'; id: string; name: string }
  | { t: 'move'; id: string; x: number; y: number; dir: Dir; moving: boolean }
  | { t: 'chat'; id: string; name: string; text: string; at: number }
  | { t: 'emote'; id: string; emote: EmoteKind }
  | { t: 'count'; people: number };

export type ClientMessage =
  | { t: 'join'; visitor: Visitor }
  | { t: 'move'; x: number; y: number; dir: Dir; moving: boolean }
  | { t: 'chat'; text: string }
  | { t: 'emote'; emote: EmoteKind };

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
