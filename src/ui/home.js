import { EVIDENCE_TARGET } from '../engine/constants.js';
import { evidenceCount, suspectCount } from '../engine/game.js';

/**
 * Pure view model for Home. A saved, playing case shows `00 Continue` as the
 * primary row and `01 Play` as the secondary row; Play starts a new case after
 * confirming overwrite. Without a save, `01 Play` is the only row and primary.
 * Tests use it without a DOM.
 */
export function homeModel(savedGame) {
  if (!savedGame || !savedGame.caseData) {
    return {
      hasSave: false,
      continue: null,
      play: { index: '01', label: 'Play', primary: true },
    };
  }

  const title = savedGame.caseData.title;
  const warrants = Number.isInteger(savedGame.warrants) ? savedGame.warrants : 0;
  const evidence = evidenceCount(savedGame);
  const suspects = suspectCount(savedGame);
  const suspectTotal = savedGame.caseData.suspects.length;

  return {
    hasSave: true,
    continue: {
      index: '00',
      label: 'Continue',
      meta: `${warrants} warrants · ${evidence}/${EVIDENCE_TARGET} evidence · ${suspects}/${suspectTotal} suspects`,
      ariaLabel: `Continue saved case ${title}, ${warrants} warrants, ${evidence} of ${EVIDENCE_TARGET} evidence, ${suspects} of ${suspectTotal} suspects`,
    },
    play: { index: '01', label: 'Play', primary: false },
  };
}
