import en, { BRAND } from './en.js';
import ru from './ru.js';

export const LOCALES = Object.freeze(['en', 'ru']);
export const DEFAULT_LOCALE = 'en';

const DICTIONARIES = Object.freeze({ en, ru });

let activeLocale = DEFAULT_LOCALE;
let dictionary = en;

/**
 * Pick a supported locale from anything a URL, storage or settings may hold.
 * Unknown values fall back to English instead of throwing.
 * @param {unknown} value
 */
export function normalizeLocale(value) {
  const raw = String(value || '').trim().toLowerCase();
  return raw.startsWith('ru') ? 'ru' : DEFAULT_LOCALE;
}

/**
 * Initialise the UI dictionary. English is the primary locale; Russian is a
 * complete second locale. The signature matches the shared studio i18n API.
 * @param {string} locale
 */
export function initI18n(locale = DEFAULT_LOCALE) {
  activeLocale = normalizeLocale(locale);
  dictionary = DICTIONARIES[activeLocale];
  return activeLocale;
}

export function getLocale() {
  return activeLocale;
}

export { BRAND };

function resolve(object, path) {
  if (!object || !path) return undefined;
  const parts = String(path).split('.');
  let cursor = object;
  for (const part of parts) {
    if (cursor == null || typeof cursor !== 'object') return undefined;
    cursor = cursor[part];
  }
  return cursor;
}

function interpolate(template, params) {
  if (!params) return template;
  return String(template).replace(
    /\{\{?\s*([a-zA-Z0-9_]+)\s*\}?\}/g,
    (match, key) => {
      const value = params[key];
      return value === undefined || value === null ? match : String(value);
    },
  );
}

/**
 * Translate a dotted key. Missing keys return the key itself so a missing
 * string is obvious in QA instead of silently becoming an empty label.
 * @param {string} key
 * @param {Record<string, unknown>} [params]
 */
export function t(key, params = {}) {
  const value = resolve(dictionary, key);
  if (typeof value === 'string') return interpolate(value, params);
  return String(key);
}

export function hasTranslation(key) {
  return typeof resolve(dictionary, key) === 'string';
}

function pluralForm(locale, count) {
  if (locale === 'ru') {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return 'one';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'few';
    return 'many';
  }
  return count === 1 ? 'one' : 'other';
}

/**
 * Pick the plural form of a keyed entry and interpolate it.
 * English entries use `one`/`other`; Russian uses `one`/`few`/`many`.
 * @param {string} key
 * @param {number} count
 * @param {Record<string, unknown>} [params]
 */
export function plural(key, count, params = {}) {
  const entry = resolve(dictionary, key);
  const value = Math.abs(Number(count) || 0);
  if (typeof entry === 'string') {
    return interpolate(entry, { ...params, count: value });
  }
  if (!entry || typeof entry !== 'object') return String(key);
  const template =
    entry[pluralForm(activeLocale, value)] ??
    entry.other ??
    entry.many ??
    entry.one;
  if (typeof template !== 'string') return String(key);
  return interpolate(template, { ...params, count: value });
}

/**
 * Locale-aware short date. `?` matches the empty-state style used elsewhere
 * in the studio.
 * @param {number} epochMs
 * @param {string} [locale]
 */
export function formatDate(epochMs, locale = activeLocale) {
  if (!epochMs) return '—';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(epochMs));
  } catch {
    return new Date(epochMs).toISOString().slice(0, 10);
  }
}

export default { initI18n, getLocale, t, hasTranslation, plural, formatDate };
