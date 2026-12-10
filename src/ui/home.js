import { EVIDENCE_TARGET } from '../engine/constants.js';
import { evidenceCount, suspectCount } from '../engine/game.js';
import { CASE_LEVELS } from '../engine/levels.js';
import { hasTranslation, t } from '../i18n/index.js';

/**
 * Pure view model for Home. A saved, playing case shows `00 Continue` as the
 * primary row. Each test level is its own start row; starting one asks before
 * replacing a save. Without a save the first level is primary.
 *
 * All copy comes from the active dictionary, so the model follows a language
 * switch without touching the saved case.
 */
export function homeModel(savedGame) {
  const hasSave = Boolean(savedGame && savedGame.caseData);
  const levels = CASE_LEVELS.map((level, position) => {
    const label = hasTranslation(`levels.${level.id}`)
      ? t(`levels.${level.id}`)
      : level.label;
    return {
      id: level.id,
      index: String(position + 1).padStart(2, '0'),
      label,
      meta: '',
      primary: !hasSave && position === 0,
      ariaLabel: t('home.startAria', {
        label,
        cols: level.cols,
        rows: level.rows,
        warrants: level.warrants,
      }),
    };
  });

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
      label: t('home.continue'),
      meta: t('home.meta', {
        warrants,
        evidence,
        total: EVIDENCE_TARGET,
        suspects,
        suspectTotal,
      }),
      ariaLabel: t('home.continueAria', {
        title,
        warrants,
        evidence,
        total: EVIDENCE_TARGET,
        suspects,
        suspectTotal,
      }),
    },
    levels: levels.map((level) => ({ ...level, primary: false })),
  };
}
