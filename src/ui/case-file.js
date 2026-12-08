import { EVIDENCE_TARGET, START_WARRANTS } from '../engine/constants.js';
import {
  evidenceCount,
  hasAllEvidence,
  isGuessMode,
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

  let introText;
  if (gateOpen) {
    introText =
      'All six evidence pieces are in. Accuse when ready. A wrong accusation ends the case.';
  } else if (guess) {
    introText =
      'No warrants left and evidence is incomplete. Any accusation is now a guess. A wrong guess ends the case.';
  } else {
    introText =
      'Accuse unlocks at 6/6 evidence. Each newly found clue restores 1 warrant.';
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

  const clueHead = element(
    'p',
    'ds-section-label',
    `Clues found · ${state.caseData.found.length}/${state.caseData.totalClues}`,
  );
  body.appendChild(clueHead);

  const list = element('ul', 'case__clues');
  for (const clue of state.caseData.found) {
    const item = element(
      'li',
      clue.kind === 'flavor' ? 'is-flavor' : '',
      clue.text,
    );
    list.appendChild(item);
  }
  body.appendChild(list);

  body.appendChild(
    element(
      'p',
      'case__footnote',
      `Every newly found clue restores 1 warrant. You start with ${START_WARRANTS}. Accuse unlocks at 6/6 evidence. Marks: tap once, tap again to search; hold or right-click to clear.`,
    ),
  );
}
