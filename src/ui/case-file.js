import { EVIDENCE_TARGET, START_WARRANTS } from '../engine/constants.js';
import {
  evidenceCount,
  hasAllEvidence,
  isGuessMode,
  isTestimonyClue,
  leadSummary,
} from '../engine/game.js';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Fill the Case File sheet. The dialog itself is static in index.html.
 */
export function renderCaseFile(dialog, state, { onAccuse }) {
  const body = dialog.querySelector('#case-body');
  const evidence = evidenceCount(state);
  const gateOpen = hasAllEvidence(state);
  const guess = isGuessMode(state);
  const lead = leadSummary(state);
  body.replaceChildren();

  body.appendChild(element('h3', 'case__name', state.caseData.title));
  body.appendChild(
    element(
      'p',
      'case__meta',
      `Warrants ${state.warrants} · Evidence ${evidence}/${EVIDENCE_TARGET}${
        guess ? ' · Guess' : ''
      }`,
    ),
  );
  body.appendChild(element('p', 'case__lead', lead.label));

  let introText;
  if (gateOpen) {
    introText =
      'All six evidence pieces are in. Accuse when ready. A wrong accusation ends the case.';
  } else if (guess) {
    introText =
      'No warrants left and evidence is incomplete. Any accusation is now a guess. A wrong guess ends the case.';
  } else {
    introText =
      'Accuse unlocks at 6/6 evidence. Evidence and testimony restore 1 warrant; empty rooms spend 1.';
  }
  body.appendChild(
    element('p', `case__intro${guess ? ' is-guess' : ''}`, introText),
  );

  const suspects = element('div', 'case__suspects');
  for (const suspect of state.caseData.suspects) {
    const row = element('div', 'case__suspect');
    const copy = element('div', '');
    copy.appendChild(element('p', 'case__suspect-name', suspect.name));

    const meta = element(
      'p',
      'case__suspect-meta',
      `${suspect.color} · ${suspect.hand}-handed · ${suspect.role}`,
    );
    copy.appendChild(meta);
    row.appendChild(copy);

    const button = element(
      'button',
      `ds-button ds-button--secondary ds-button--sm${guess ? ' is-guess' : ''}`,
      guess ? 'Guess' : 'Accuse',
    );
    button.type = 'button';
    button.dataset.caseAccuse = suspect.name;
    const locked = !gateOpen && !guess;
    button.disabled = locked;
    button.setAttribute(
      'aria-label',
      `${guess ? 'Guess' : 'Accuse'} ${suspect.name}${locked ? ' (locked)' : ''}`,
    );
    if (locked) button.title = 'Find all six evidence pieces first.';
    button.addEventListener('click', () => onAccuse(suspect.name));
    row.appendChild(button);

    suspects.appendChild(row);
  }
  body.appendChild(suspects);

  const sceneClue = state.cells.find((cell) => cell.type === 'scene')?.clue;
  const foundEvidence = state.caseData.found.filter(
    (clue) => !isTestimonyClue(clue),
  );
  const foundTestimony = state.caseData.found.filter(isTestimonyClue);

  body.appendChild(
    element(
      'p',
      'ds-section-label',
      `Evidence · ${foundEvidence.length}/${EVIDENCE_TARGET}`,
    ),
  );
  const evidenceList = element('ul', 'case__clues');
  for (const clue of foundEvidence) {
    const isScene =
      sceneClue && clue.kind === sceneClue.kind && clue.text === sceneClue.text;
    evidenceList.appendChild(
      element('li', isScene ? 'is-scene' : '', clue.text),
    );
  }
  body.appendChild(evidenceList);

  body.appendChild(
    element('p', 'ds-section-label', `Testimony · ${foundTestimony.length}`),
  );
  if (foundTestimony.length === 0) {
    body.appendChild(
      element('p', 'case__empty', 'No testimony yet. Search the sector for a witness room.'),
    );
  } else {
    const testimonyList = element('ul', 'case__clues case__testimony');
    for (const clue of foundTestimony) {
      testimonyList.appendChild(
        element('li', '', `“${clue.text}” — a witness`),
      );
    }
    body.appendChild(testimonyList);
  }

  body.appendChild(
    element(
      'p',
      'case__footnote',
      `A Lead is a 3×3 sector; one room holds the next evidence. Testimony rules out its row: 9 rooms, then 6, then 3. You start with ${START_WARRANTS} warrants. Evidence and testimony restore 1; empty rooms spend 1. Marks: tap once, tap again to search; hold or right-click to clear.`,
    ),
  );
}
