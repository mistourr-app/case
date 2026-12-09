/**
 * Build identity of the module graph that is actually executing.
 *
 * `tools/build.mjs` replaces the placeholder in `dist/src/build.js` with the
 * generated build id. In `npm run dev` it stays a placeholder and the app does
 * not try to compare itself with a deployed build.
 *
 * This constant is the reliable marker for "the browser is running old JS":
 * HTML, `version.json` and the JS entry can disagree for a while when a
 * service worker is updating.
 */
export const BUILD_ID = '0a775488a1';

export const BUILD_STAMPED = /^[0-9a-f]{10}$/.test(BUILD_ID);
