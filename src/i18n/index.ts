/** Minimal i18n: every text is a { fr, en } pair, so completeness is checked by TypeScript. */
import { UI, type UiKey } from './ui';

export type Lang = 'fr' | 'en';

export interface L10n {
  readonly fr: string;
  readonly en: string;
}

let current: Lang = 'fr';
const listeners = new Set<(lang: Lang) => void>();

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  for (const l of listeners) l(lang);
}

export function onLangChange(fn: (lang: Lang) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function tr(text: L10n): string {
  return text[current];
}

/** Interface string, with optional {name} placeholders. */
export function t(key: UiKey, vars?: Record<string, string | number>): string {
  let s: string = UI[key][current];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

const formats = new Map<string, Intl.NumberFormat>();

/** Format a number with the language's decimal separator. */
export function num(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '—';
  // One formatter per language and digit count: building one (as toLocaleString does) at every
  // call was the costliest script of the live readings.
  const key = `${current}:${digits}`;
  let f = formats.get(key);
  if (!f) {
    f = new Intl.NumberFormat(current === 'fr' ? 'fr-FR' : 'en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    formats.set(key, f);
  }
  return f.format(value);
}
