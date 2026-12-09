/**
 * Test-only badges on found evidence and suspects.
 *
 * Turn the whole overlay off with FOUND_BADGES = false. To remove it
 * completely: delete this file, the `cell-badge` CSS block, the
 * `appendFoundBadge` call in `board.js`, and the foundSpent/foundWarrants
 * writes in `game.js`.
 */
export const FOUND_BADGES = true;

/** 'left' = warrants left when found; 'spent' = warrants spent to reach it. */
export const FOUND_BADGE_METRIC = 'left';

export function foundBadgeValue(cell) {
  if (!FOUND_BADGES) return null;
  if (FOUND_BADGE_METRIC === 'left') {
    return Number.isInteger(cell.foundWarrants)
      ? String(cell.foundWarrants)
      : null;
  }
  return Number.isInteger(cell.foundSpent) ? String(cell.foundSpent) : null;
}
