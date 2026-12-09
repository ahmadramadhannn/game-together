import type { Look } from '../shared/protocol';
import { normalizeLook } from './customization';

export interface SavedProfile {
  name: string;
  look: Look;
  at: number;
}

const STORAGE_KEY = 'togetherland.profile';
const LEGACY_LOOK = 'togetherland.look';
const LEGACY_NAME = 'togetherland.name';
const COOKIE_NAME = 'togetherland_profile';
const COOKIE_AGE = 60 * 60 * 24 * 365;

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function fromRaw(raw: unknown): SavedProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as { name?: unknown; look?: unknown; at?: unknown };
  return {
    name: typeof data.name === 'string' ? data.name.slice(0, 16) : '',
    look: normalizeLook(data.look),
    at: typeof data.at === 'number' && Number.isFinite(data.at) ? data.at : 0,
  };
}

function readLocal(): SavedProfile | null {
  const raw = readStorage(STORAGE_KEY);
  if (!raw) return null;
  try {
    return fromRaw(JSON.parse(raw));
  } catch {
    return null;
  }
}

function readLegacy(): SavedProfile | null {
  const lookRaw = readStorage(LEGACY_LOOK);
  if (!lookRaw) return null;
  try {
    const look = normalizeLook(JSON.parse(lookRaw));
    const name = readStorage(LEGACY_NAME) ?? '';
    return { name: name.slice(0, 16), look, at: 1 };
  } catch {
    return null;
  }
}

function readCookie(): SavedProfile | null {
  if (typeof document === 'undefined') return null;
  let rawCookie: string;
  try {
    rawCookie = document.cookie;
  } catch {
    return null;
  }
  const prefix = COOKIE_NAME + '=';
  const part = rawCookie
    .split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(prefix));
  if (!part) return null;
  try {
    return fromRaw(JSON.parse(decodeURIComponent(part.slice(prefix.length))));
  } catch {
    return null;
  }
}

function persistCookie(profile: SavedProfile): void {
  try {
    const value = encodeURIComponent(JSON.stringify(profile));
    document.cookie = COOKIE_NAME + '=' + value + '; Path=/; Max-Age=' + COOKIE_AGE + '; SameSite=Lax';
  } catch {
    /* cookies can be blocked; the game still works */
  }
}

/**
 * The visitor profile lives in localStorage and is mirrored into a cookie.
 * The cookie keeps the park remembering you across ports, reloads and app
 * restarts even when one of the two stores gets cleared.
 */
export function loadProfile(): SavedProfile | null {
  const candidates = [readLocal(), readCookie(), readLegacy()].filter((p): p is SavedProfile => Boolean(p));
  if (!candidates.length) return null;
  const newest = candidates.reduce((a, b) => (b.at > a.at ? b : a));
  const stamp = newest.at || Date.now();
  const profile = { ...newest, at: stamp };

  // Heal the other store as we load, so a return visit works from either one.
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* storage can be full or blocked */
  }
  persistCookie(profile);
  return profile;
}

export function saveProfile(name: string, look: Look): SavedProfile {
  const profile: SavedProfile = { name: name.slice(0, 16), look: normalizeLook(look), at: Date.now() };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* storage can be full or blocked */
  }
  persistCookie(profile);
  return profile;
}
