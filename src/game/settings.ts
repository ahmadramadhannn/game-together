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

/** Applies the saved text size to the page chrome at boot. */
export function initSettings(): void {
  document.body.classList.toggle('big-text', textScale() > 1);
}
