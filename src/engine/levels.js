/**
 * Test levels for Closing Argument. The board size and starting warrants are
 * the balance knobs; the case generator and Lead mechanics stay identical.
 */
export const CASE_LEVELS = Object.freeze([
  {
    id: 'standard',
    label: 'Standard',
    cols: 10,
    rows: 12,
    warrants: 20,
  },
  {
    id: 'compact',
    label: 'Compact',
    cols: 8,
    rows: 8,
    warrants: 8,
  },
  {
    id: 'tiny',
    label: 'Tiny',
    cols: 6,
    rows: 6,
    warrants: 6,
    lead: false,
    numbersFirst: true,
  },
  {
    id: 'micro',
    label: 'Micro',
    cols: 5,
    rows: 5,
    warrants: 6,
    lead: false,
    numbersFirst: true,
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
