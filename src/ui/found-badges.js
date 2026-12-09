/**
 * Test-only Minesweeper-style badges on found evidence and suspects.
 *
 * The number is the count of evidence/suspect cells in the eight neighbouring
 * rooms. Turn the overlay off with FOUND_BADGES = false. To remove it
 * completely: delete this file, the `cell-badge` CSS block, and the
 * `appendFoundBadge` call in `board.js`.
 */
export const FOUND_BADGES = true;

export function foundBadgeValue(cell) {
  if (!FOUND_BADGES) return null;
  return Number.isInteger(cell.adjacent) ? String(cell.adjacent) : null;
}
