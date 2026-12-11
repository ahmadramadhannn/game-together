/**
 * Resident memory & friendship, persisted on this device.
 *
 * Each park resident remembers the visitor: how often you've met, what
 * you've done together, and your last win. Points build a simple ladder
 * — stranger → familiar → friend → best friend — which unlocks warmer
 * greetings (and the occasional "You caught 12 stars last time!").
 */

export interface FriendRecord {
  meets: number;
  points: number;
  /** Timestamp of the last greeting bubble (cooldown gate). */
  greetedAt: number;
  /** Timestamp of the last emote-copy reaction (cooldown gate). */
  emoteAt: number;
  /** Timestamp of the last chat point (cooldown gate). */
  chatAt: number;
  lastMet: number;
}

const KEY = 'togetherland-friends-v1';
const WIN_KEY = 'togetherland-lastwin-v1';

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable (private mode) — memory still works */
  }
}

const store: Record<string, FriendRecord> = load(KEY, {});
let lastWin: { text: string; at: number } | null = load(WIN_KEY, null);
/** Residents already greeted in person during this session. */
const metThisSession = new Set<string>();

function record(id: string): FriendRecord {
  let rec = store[id];
  if (!rec) {
    rec = { meets: 0, points: 0, greetedAt: 0, emoteAt: 0, chatAt: 0, lastMet: 0 };
    store[id] = rec;
  }
  return rec;
}

/** 0 stranger · 1 familiar · 2 friend · 3 best friend. */
export function friendLevel(points: number): number {
  return points >= 18 ? 3 : points >= 8 ? 2 : points >= 3 ? 1 : 0;
}

export function friendRecord(id: string): FriendRecord {
  return record(id);
}

export function friendLevelOf(id: string): number {
  return friendLevel(record(id).points);
}

function addPoints(id: string, n: number): { rec: FriendRecord; leveledUp: boolean } {
  const rec = record(id);
  const before = friendLevel(rec.points);
  rec.points += n;
  rec.lastMet = Date.now();
  save(KEY, store);
  return { rec, leveledUp: friendLevel(rec.points) > before };
}

/** Coming within greeting distance (once per session per resident). */
export function registerMeet(id: string): { rec: FriendRecord; firstEver: boolean; leveledUp: boolean } {
  const rec = record(id);
  const firstEver = rec.meets === 0;
  if (metThisSession.has(id)) return { rec, firstEver: false, leveledUp: false };
  metThisSession.add(id);
  rec.meets += 1;
  const was = friendLevel(rec.points);
  rec.points += 1;
  rec.lastMet = Date.now();
  save(KEY, store);
  return { rec, firstEver, leveledUp: friendLevel(rec.points) > was };
}

export const GREET_COOLDOWN_MS = 150_000;
export const EMOTE_COOLDOWN_MS = 30_000;
export const CHAT_COOLDOWN_MS = 60_000;

export function greetReady(id: string, now: number): boolean {
  return now - record(id).greetedAt >= GREET_COOLDOWN_MS;
}

export function markGreeted(id: string, now: number): void {
  record(id).greetedAt = now;
}

/** The resident copies your emote — worth a little friendship. */
export function emoteExchange(id: string, now: number): { ok: boolean; leveledUp: boolean } {
  const rec = record(id);
  if (now - rec.emoteAt < EMOTE_COOLDOWN_MS) return { ok: false, leveledUp: false };
  rec.emoteAt = now;
  const { leveledUp } = addPoints(id, 2);
  return { ok: true, leveledUp };
}

/** Chatting while standing nearby. */
export function chatExchange(id: string, now: number): { leveledUp: boolean } {
  const rec = record(id);
  if (now - rec.chatAt < CHAT_COOLDOWN_MS) return { leveledUp: false };
  rec.chatAt = now;
  const { leveledUp } = addPoints(id, 1);
  return { leveledUp };
}

/** Kind deeds (finishing a resident's requested favor) pay out
 *  friendship directly, without the emote/chat cooldowns. */
export function grantFriendPoints(id: string, points: number): { leveledUp: boolean } {
  const { leveledUp } = addPoints(id, points);
  return { leveledUp };
}

/** Remember the visitor's latest win so residents can mention it. */
export function recordLastWin(text: string): void {
  lastWin = { text, at: Date.now() };
  save(WIN_KEY, lastWin);
}

/** The remembered win, if it is still fresh (a week). */
export function lastWinFact(): string | null {
  if (!lastWin) return null;
  if (Date.now() - lastWin.at > 7 * 24 * 3600 * 1000) return null;
  return lastWin.text;
}
