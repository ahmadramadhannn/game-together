/** Accessibility settings (feedback 12): reduce motion and text size.
 *  Persisted on this device; read live by the park and character views
 *  so toggles apply without a reload (camera follow lerp excepted —
 *  that one is captured when the park scene is created). */

const REDUCE_KEY = 'togetherland-reduce-motion';
const TEXT_KEY = 'togetherland-text-scale';

let reduceCache: boolean | null = null;
let textCache: number | null = null;

export function reduceMotion(): boolean {
  if (reduceCache === null) {
    const v = localStorage.getItem(REDUCE_KEY);
    reduceCache = v === null
      ? (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false)
      : v === '1';
  }
  return reduceCache;
}

export function setReduceMotion(on: boolean): void {
  reduceCache = on;
  localStorage.setItem(REDUCE_KEY, on ? '1' : '0');
}

export function textScale(): number {
  if (textCache === null) {
    textCache = localStorage.getItem(TEXT_KEY) === 'large' ? 1.3 : 1;
  }
  return textCache;
}

export function setTextScale(large: boolean): void {
  textCache = large ? 1.3 : 1;
  localStorage.setItem(TEXT_KEY, large ? 'large' : 'normal');
  document.body.classList.toggle('big-text', large);
}

/** Remappable movement keys (feedback 12), stored as Phaser key
 *  names ('W', 'SHIFT', …). Arrows always work alongside. */
export type RemapAction = 'up' | 'left' | 'down' | 'right' | 'sprint' | 'descend';

const KEYMAP_KEY = 'togetherland-keymap-v1';
const KEYMAP_DEFAULTS: Record<RemapAction, string> = {
  up: 'W', left: 'A', down: 'S', right: 'D', sprint: 'SHIFT', descend: 'C',
};
let keymapCache: Record<RemapAction, string> | null = null;

export function keyFor(action: RemapAction): string {
  if (!keymapCache) {
    keymapCache = { ...KEYMAP_DEFAULTS };
    try {
      const raw = localStorage.getItem(KEYMAP_KEY);
      if (raw) Object.assign(keymapCache, JSON.parse(raw) as Partial<Record<RemapAction, string>>);
    } catch { /* defaults */ }
  }
  return keymapCache[action];
}

export function setKeyFor(action: RemapAction, phaserName: string): void {
  keyFor(action);
  keymapCache![action] = phaserName;
  localStorage.setItem(KEYMAP_KEY, JSON.stringify(keymapCache));
}

/** Applies the saved text size to the page chrome at boot. */
export function initSettings(): void {
  document.body.classList.toggle('big-text', textScale() > 1);
}
