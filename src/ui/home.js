import { EVIDENCE_TARGET } from '../engine/constants.js';
import { evidenceCount } from '../engine/game.js';

/**
 * Pure view model for the single Home Play row. A saved, playing case is
 * resumed and summarised underneath the label; otherwise Play starts new.
 * Tests use it without a DOM.
 */
export function homeModel(savedGame) {
  if (!savedGame || !savedGame.caseData) {
    return { hasSave: false, label: 'Play', meta: '', ariaLabel: 'Play' };
  }

  const title = savedGame.caseData.title;
  const warrants = Number.isInteger(savedGame.warrants) ? savedGame.warrants : 0;
  const evidence = evidenceCount(savedGame);

  return {
    hasSave: true,
    label: 'Play',
    meta: `${title} · ${warrants} warrants · ${evidence}/${EVIDENCE_TARGET}`,
    ariaLabel: `Play saved case ${title}, ${warrants} warrants, ${evidence} of ${EVIDENCE_TARGET} evidence`,
  };
}
