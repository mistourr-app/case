import { EVIDENCE_TARGET } from '../engine/constants.js';
import { evidenceCount } from '../engine/game.js';
import { t } from '../i18n/index.js';

/**
 * Pure view model for the full-screen pause. The meta line uses real case
 * state only: the case title, or warrants/evidence when a title is missing.
 * Tests use it without a DOM.
 */
export function pauseModel(state) {
  const title =
    typeof state?.caseData?.title === 'string' ? state.caseData.title.trim() : '';
  const warrants = Number.isInteger(state?.warrants) ? state.warrants : 0;
  const evidence = evidenceCount(state);

  return {
    title: t('pause.title'),
    meta:
      title ||
      t('pause.metaFallback', {
        warrants,
        evidence,
        total: EVIDENCE_TARGET,
      }),
    description: t('pause.description'),
  };
}
