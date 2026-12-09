import { EVIDENCE_TARGET } from '../engine/constants.js';
import { evidenceCount, suspectCount } from '../engine/game.js';
import { CASE_LEVELS, levelMeta } from '../engine/levels.js';

/**
 * Pure view model for Home. A saved, playing case shows `00 Continue` as the
 * primary row. Each test level is its own start row; starting one asks before
 * replacing a save. Without a save the first level is primary.
 */
export function homeModel(savedGame) {
  const hasSave = Boolean(savedGame && savedGame.caseData);
  const levels = CASE_LEVELS.map((level, position) => ({
    id: level.id,
    index: String(position + 1).padStart(2, '0'),
    label: level.label,
    meta: levelMeta(level),
    primary: !hasSave && position === 0,
    ariaLabel: `Start ${level.label} case, ${level.cols} by ${level.rows}, ${level.warrants} warrants`,
  }));

  if (!hasSave) {
    return { hasSave: false, continue: null, levels };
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
    levels: levels.map((level) => ({ ...level, primary: false })),
  };
}
