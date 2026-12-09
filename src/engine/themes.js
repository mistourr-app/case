/**
 * Compatibility surface for the retired fixed themes.
 *
 * Case content is no longer a list of three hand-authored casts. It is
 * composed per seed from the banks in `case-content.js`. This module keeps the
 * old export names so older imports and old saved cases still resolve.
 */

import {
  CASE_SETTINGS,
  generateTheme,
  publicCategories,
  settingById,
  settingByIndex,
} from './case-content.js';

/**
 * Descriptions for saves written before content generation. Only the text is
 * needed: a saved case already carries its own cast, categories and clues.
 * New cases always save their description, so this is a pure migration aid.
 */
const LEGACY_DESCRIPTIONS = Object.freeze({
  'red-room':
    'The house was supposed to be empty by nine. A door stood open, a glass had moved, and five people remember the evening differently.',
  'blue-garden':
    'Rain kept the house shut all evening. By morning the garden was disturbed, the gate was wet, and five people told five different stories.',
  'green-hour':
    'The clocks in the house disagree by minutes. The kitchen still smells of tea, and five people were awake when it happened.',
});

/** @deprecated Fixed themes are retired; use `generateTheme`. */
export const CASE_THEMES = Object.freeze([]);

/** @deprecated Kept as an alias for older analytics/build imports. */
export const CASE_TEMPLATES = CASE_THEMES;

export function themeById(id) {
  if (typeof id !== 'string' || !id) return null;
  if (LEGACY_DESCRIPTIONS[id]) {
    return { id, description: LEGACY_DESCRIPTIONS[id] };
  }
  const setting = settingById(id);
  return setting ? { id: setting.id, description: '' } : null;
}

/** Deterministic sample theme for an explicit setting index. */
export function themeByIndex(index) {
  if (!Number.isInteger(index)) return null;
  return generateTheme({ seed: 1, settingIndex: index });
}

export { CASE_SETTINGS, generateTheme, publicCategories, settingById, settingByIndex };
