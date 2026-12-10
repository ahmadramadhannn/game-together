import type { Look } from '../shared/protocol';
import type { Wallet } from '../shared/wallet';
import { normalizeWallet } from '../shared/wallet';
import { normalizeLook } from './customization';

export interface SavedProfile {
  name: string;
  look: Look;
  at: number;
  /**
   * When this pass first entered the park under `name`; 0 while `name` is
   * still a first-visit draft. Once claimed, the name tag is locked to this
   * pass — other visitors recognize you by it, so it can't be swapped.
   */
  claimedAt: number;
  /** Token presented on join so the server can bind the claimed name. */
  passId?: string;
  /** Tickets, coins and game record; absent until the first park visit. */
  wallet?: Wallet;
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
  const data = raw as { name?: unknown; look?: unknown; at?: unknown; claimedAt?: unknown; passId?: unknown; wallet?: unknown };
  const name = typeof data.name === 'string' ? data.name.slice(0, 16) : '';
  const at = typeof data.at === 'number' && Number.isFinite(data.at) ? data.at : 0;
  // Profiles saved before claiming existed were already walking around the
  // park under their saved name, so that name counts as claimed. New code
  // always writes claimedAt explicitly (0 for a first-visit draft), which is
  // how the two are told apart.
  const claimedAt =
    typeof data.claimedAt === 'number' && data.claimedAt > 0
      ? data.claimedAt
      : 'claimedAt' in data || !name
        ? 0
        : at > 0
          ? at
          : 1;
  const passId =
    typeof data.passId === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(data.passId) ? data.passId : undefined;
  const wallet = data.wallet && typeof data.wallet === 'object' ? normalizeWallet(data.wallet) : undefined;
  return { name, look: normalizeLook(data.look), at, claimedAt, passId, wallet };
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
    return { name: name.slice(0, 16), look, at: 1, claimedAt: name.trim() ? 1 : 0 };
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

function newPassId(): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return uuid;
  return 'pass-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 14);
}

/** True once a pass has entered the park: its name tag no longer changes. */
export function profileNameLocked(profile: SavedProfile | null): boolean {
  return Boolean(profile && profile.claimedAt > 0 && profile.name.trim());
}

export function saveProfile(
  name: string,
  look: Look,
  opts: { claim?: boolean; wallet?: Wallet } = {},
): SavedProfile {
  const existing = loadProfile();
  const claimed = profileNameLocked(existing) ? existing! : null;
  // A claimed name is never overwritten, whatever the caller passes in:
  // the look may change freely, the name tag may not.
  const nextName = claimed ? claimed.name : name.slice(0, 16);
  const claimedAt = claimed
    ? claimed.claimedAt
    : opts.claim && nextName.trim()
      ? Date.now()
      : 0;
  const profile: SavedProfile = {
    name: nextName,
    look: normalizeLook(look),
    at: Date.now(),
    claimedAt,
    passId: claimed?.passId ?? (claimedAt ? newPassId() : existing?.passId),
    // The dressing room only ever rewrites name + look; the wallet written
    // by a park visit rides along untouched unless a caller passes one.
    wallet: opts.wallet ? normalizeWallet(opts.wallet) : existing?.wallet,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* storage can be full or blocked */
  }
  persistCookie(profile);
  return profile;
}

/**
 * Writes just the wallet (tickets/coins/record) onto the visitor pass,
 * leaving the claimed name and look exactly as they are. Called whenever
 * the park changes the wallet, so spending a ticket survives a restart.
 */
export function saveWallet(wallet: Wallet): void {
  const existing = loadProfile();
  const base: SavedProfile = existing ?? {
    name: '',
    look: normalizeLook(undefined),
    at: Date.now(),
    claimedAt: 0,
  };
  const next: SavedProfile = { ...base, wallet: normalizeWallet(wallet), at: Date.now() };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage can be full or blocked */
  }
  persistCookie(next);
}
