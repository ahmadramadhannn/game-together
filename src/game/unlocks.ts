/** Wardrobe unlocks earned through play (feedback 5): a medal pin
 *  for a golden Flag Dash, a star hairclip for a Star Catch win
 *  streak, and carryables (plush cow, kite) from winning them.
 *  Persisted on this device; the dressing room locks these until
 *  earned. */

const KEY = 'togetherland-unlocks-v1';

/** Cosmetic ids that start locked. */
export const LOCKABLE_ITEMS = new Set(['medalpin', 'plushcow', 'kite', 'starclip']);

let cache: Set<string> | null = null;

export function unlockedItems(): Set<string> {
  if (!cache) {
    cache = new Set<string>();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) for (const id of JSON.parse(raw) as string[]) cache.add(id);
    } catch { /* start locked */ }
  }
  return cache;
}

export function isUnlocked(id: string): boolean {
  return !LOCKABLE_ITEMS.has(id) || unlockedItems().has(id);
}

/** Records an unlock; returns true when it is newly earned. */
export function unlockItem(id: string): boolean {
  const set = unlockedItems();
  if (set.has(id)) return false;
  set.add(id);
  localStorage.setItem(KEY, JSON.stringify([...set]));
  return true;
}
