import { ID } from './id';

export type Lang = 'en' | 'id';

const LANG_KEY = 'togetherland.lang';

function readLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === 'id' ? 'id' : 'en';
  } catch {
    return 'en';
  }
}

const current: Lang = readLang();

export function currentLang(): Lang {
  return current;
}

/** Saves the choice and reloads, so every string is built again in the new language. */
export function setLang(next: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    /* ignore */
  }
  window.location.reload();
}

/**
 * Translates a short English string. English text is the key, so a missing
 * entry falls back to English. `{name}` placeholders are filled from `vars`.
 */
export function t(text: string, vars?: Record<string, string | number>): string {
  let out = current === 'id' && Object.prototype.hasOwnProperty.call(ID, text) ? ID[text] : text;
  if (vars) out = out.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
  return out;
}

/** For long HTML copy: pass the English and Indonesian versions side by side. */
export function pick(en: string, id: string): string {
  return current === 'id' ? id : en;
}

const TEXT_ATTRIBUTES = ['title', 'aria-label', 'placeholder'];

/** Translates the static markup in index.html (text and a few attributes). */
export function translateDom(): void {
  document.documentElement.lang = current;
  if (current !== 'id') return;
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const source = node.nodeValue ?? '';
    const key = source.trim();
    if (!key || !Object.prototype.hasOwnProperty.call(ID, key)) continue;
    node.nodeValue = source.replace(key, ID[key]);
  }
  for (const el of document.querySelectorAll<HTMLElement>('*')) {
    for (const attr of TEXT_ATTRIBUTES) {
      const value = el.getAttribute(attr);
      if (!value || !Object.prototype.hasOwnProperty.call(ID, value)) continue;
      el.setAttribute(attr, ID[value]);
    }
  }
  document.title = t(document.title);
}
