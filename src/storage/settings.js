const SETTINGS_KEY = 'closing-argument.settings.v1';
// The UI language lives under its own key. Keeping it out of the settings
// object means old saves load unchanged and the settings schema stays stable.
const LOCALE_KEY = 'closing-argument.locale.v1';

export const THEMES = Object.freeze(['system', 'light', 'dark']);
export const MOTIONS = Object.freeze(['system', 'on', 'off']);

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'system',
  reduceMotion: 'system',
  sound: true,
  music: true,
  haptics: true,
  volume: 100,
});

function storageOrNull(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

function normalizeTheme(value) {
  return THEMES.includes(value) ? value : DEFAULT_SETTINGS.theme;
}

function normalizeMotion(value) {
  // Older builds stored "reduced"; keep it as the explicit "on" choice.
  if (value === 'reduced') return 'on';
  return MOTIONS.includes(value) ? value : DEFAULT_SETTINGS.reduceMotion;
}

export function normalizeSettings(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const volume = Number(source.volume);
  return {
    theme: normalizeTheme(source.theme),
    reduceMotion: normalizeMotion(source.reduceMotion ?? source.motion),
    sound: typeof source.sound === 'boolean' ? source.sound : DEFAULT_SETTINGS.sound,
    music:
      typeof source.music === 'boolean'
        ? source.music
        : typeof source.ambient === 'boolean'
          ? source.ambient
          : DEFAULT_SETTINGS.music,
    haptics:
      typeof source.haptics === 'boolean' ? source.haptics : DEFAULT_SETTINGS.haptics,
    volume: Number.isFinite(volume)
      ? Math.max(0, Math.min(100, Math.round(volume)))
      : DEFAULT_SETTINGS.volume,
  };
}

export function loadSettings(storage) {
  const store = storageOrNull(storage);
  if (!store) return { ...DEFAULT_SETTINGS };
  try {
    const text = store.getItem(SETTINGS_KEY);
    if (!text) return { ...DEFAULT_SETTINGS };
    return normalizeSettings(JSON.parse(text));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings, storage) {
  const store = storageOrNull(storage);
  if (!store) return;
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(normalizeSettings(settings)));
  } catch {
    // Private mode or quota: settings stay in memory for this session.
  }
}

export function loadLocale(storage) {
  const store = storageOrNull(storage);
  if (!store) return 'en';
  try {
    return store.getItem(LOCALE_KEY) === 'ru' ? 'ru' : 'en';
  } catch {
    return 'en';
  }
}

export function saveLocale(locale, storage) {
  const store = storageOrNull(storage);
  if (!store) return;
  try {
    store.setItem(LOCALE_KEY, locale === 'ru' ? 'ru' : 'en');
  } catch {
    // Best effort; the in-memory locale still applies for this session.
  }
}

export { SETTINGS_KEY, LOCALE_KEY };
