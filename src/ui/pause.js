import { EVIDENCE_TARGET } from '../engine/constants.js';
import { evidenceCount } from '../engine/game.js';

/**
 * Pure view model for the full-screen pause. The meta line uses real case
 * state only: the case title, or warrants/evidence when a title is missing.
 * Tests use it without a DOM.
 */
export function pauseModel(state) {
  const title = typeof state?.caseData?.title === 'string' ? state.caseData.title.trim() : '';
  const warrants = Number.isInteger(state?.warrants) ? state.warrants : 0;
  const evidence = evidenceCount(state);

  return {
    title: 'Paused',
    meta: title || `Warrants ${warrants} · Evidence ${evidence}/${EVIDENCE_TARGET}`,
    description: 'The board is hidden. Your case is saved on this device.',
  };
}
