/**
 * Closing Argument has one test level. The board size and starting warrants
 * are the balance knobs; the case generator is unchanged.
 */
export const CASE_LEVELS = Object.freeze([
  {
    id: 'micro',
    label: 'Micro',
    cols: 5,
    rows: 5,
    warrants: 5,
    lead: false,
  },
]);

export const DEFAULT_LEVEL = CASE_LEVELS[0];

export function levelById(id) {
  return CASE_LEVELS.find((level) => level.id === id) || DEFAULT_LEVEL;
}

export function levelForState(state) {
  if (!state) return DEFAULT_LEVEL;
  return (
    CASE_LEVELS.find(
      (level) => level.cols === state.cols && level.rows === state.rows,
    ) || DEFAULT_LEVEL
  );
}

export function levelMeta(level) {
  return `${level.cols}×${level.rows} · ${level.warrants} warrants`;
}
