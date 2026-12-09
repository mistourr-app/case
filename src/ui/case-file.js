import {
  evidenceCount,
  hasAllEvidence,
  hasAllSuspects,
  leadSummary,
  setDeductionValue,
  suspectCount,
} from '../engine/game.js';
import { createLockIcon, createSuspectAvatar } from './icons.js';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function displayValue(value) {
  return value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : '';
}

function clueItem(clue, prefix) {
  const item = element('li', 'case__clue');
  item.appendChild(
    element('span', 'case__clue-number', `${prefix}${clue.number}`),
  );
  item.appendChild(element('span', 'case__clue-text', clue.text));
  return item;
}

/**
 * Fill the Case File sheet. The dialog itself is static in index.html.
 * Accusation is never gated. The deduction grid is an optional scratchpad
 * that unlocks once every evidence clue and suspect has been found.
 */
export function renderCaseFile(
  dialog,
  state,
  { onAccuse, onDeductionChange },
) {
  const body = dialog.querySelector('#case-body');
  const evidence = evidenceCount(state);
  const suspectsFound = suspectCount(state);
  const gateEvidence = hasAllEvidence(state);
  const gateSuspects = hasAllSuspects(state);
  const canDeduce = gateEvidence && gateSuspects;
  const lead = leadSummary(state);
  const foundSuspects = state.caseData.foundSuspects || [];
  body.replaceChildren();

  body.appendChild(element('h3', 'case__name', state.caseData.title));
  body.appendChild(
    element(
      'p',
      'case__meta',
      `Warrants ${state.warrants} · Evidence ${evidence}/6 · Suspects ${suspectsFound}/5`,
    ),
  );
  body.appendChild(element('p', 'case__lead', lead.label));

  const crimeValues = state.caseData.categories.map(
    (category) => state.caseData.crime[category.key],
  );
  body.appendChild(
    element(
      'p',
      'case__crime',
      `Crime fact · ${crimeValues.map(displayValue).join(' · ')}`,
    ),
  );

  const introText = canDeduce
    ? 'All evidence and suspects are in. The deduction grid is unlocked; accuse whenever you are ready. A wrong accusation ends the case.'
    : `Find six evidence and five suspects to unlock the deduction. You may accuse any suspect at any time; a wrong accusation ends the case. ${
        gateEvidence ? '' : `Evidence ${evidence}/6. `
      }${gateSuspects ? '' : `Suspects ${suspectsFound}/5.`}`;
  body.appendChild(element('p', 'case__intro', introText));

  /* ------------------------------------------------------------ evidence --- */

  const foundEvidence = state.caseData.found
    .filter((clue) => clue.kind === 'evidence')
    .sort((a, b) => a.number - b.number);

  body.appendChild(
    element(
      'p',
      'ds-section-label',
      `Evidence · ${foundEvidence.length}/6`,
    ),
  );
  if (foundEvidence.length === 0) {
    body.appendChild(element('p', 'case__empty', 'No evidence found yet.'));
  } else {
    const list = element('ul', 'case__clues case__clue-list');
    for (const clue of foundEvidence) list.appendChild(clueItem(clue, 'E'));
    body.appendChild(list);
  }

  /* ---------------------------------------------------------- deduction --- */

  body.appendChild(element('p', 'ds-section-label', 'Deduction'));

  if (!canDeduce) {
    body.appendChild(
      element(
        'p',
        'case__deduction-lock',
        'Find all six evidence and five suspects to unlock.',
      ),
    );
  }

  const deduction = state.caseData.deduction;
  const categories = state.caseData.categories;
  const suspects = state.caseData.suspects;

  const grid = element('div', 'case__grid');
  const header = element('div', 'case__grid-row case__grid-head');
  header.appendChild(element('span', 'case__grid-corner', 'Suspect'));
  for (const category of categories) {
    header.appendChild(
      element('span', 'case__grid-category', category.label),
    );
  }
  grid.appendChild(header);

  for (const suspect of suspects) {
    const row = element('div', 'case__grid-row');
    const nameBlock = element('div', 'case__grid-suspect');
    nameBlock.appendChild(
      element('span', 'case__grid-name', suspect.name),
    );
    nameBlock.appendChild(
      element('span', 'case__grid-role', suspect.role),
    );
    row.appendChild(nameBlock);

    for (const category of categories) {
      const select = element('select', 'case__select');
      select.dataset.suspect = suspect.name;
      select.dataset.category = category.key;
      select.disabled = !canDeduce;
      select.setAttribute(
        'aria-label',
        `${suspect.name}, ${category.label}`,
      );
      const empty = element('option', '', '…');
      empty.value = '';
      select.appendChild(empty);
      for (const value of category.values) {
        const option = element('option', '', displayValue(value));
        option.value = value;
        select.appendChild(option);
      }
      select.value = deduction.assignments[suspect.name]?.[category.key] || '';
      select.addEventListener('change', () => {
        setDeductionValue(
          state,
          suspect.name,
          category.key,
          select.value,
        );
        onDeductionChange?.();
      });
      row.appendChild(select);
    }
    grid.appendChild(row);
  }
  body.appendChild(grid);

  /* ------------------------------------------------------------ suspects --- */

  body.appendChild(
    element(
      'p',
      'ds-section-label',
      `Suspects · ${suspectsFound}/5`,
    ),
  );

  const slots = element('div', 'case__suspects');
  for (const suspect of suspects) {
    const found = foundSuspects.includes(suspect.name);
    const row = element('div', 'case__suspect');
    const icon = element('span', 'case__slot-icon');
    if (found) {
      icon.classList.add('case__slot-icon--found');
      icon.appendChild(createSuspectAvatar('case__slot-avatar'));
    } else {
      icon.appendChild(createLockIcon('case__slot-lock'));
    }
    row.appendChild(icon);

    const copy = element('div', 'case__suspect-copy');
    copy.appendChild(element('p', 'case__suspect-name', suspect.name));
    copy.appendChild(
      element(
        'p',
        'case__suspect-role',
        found ? suspect.role : `${suspect.role} · not found`,
      ),
    );
    row.appendChild(copy);

    const button = element(
      'button',
      'ds-button ds-button--secondary ds-button--sm',
      'Accuse',
    );
    button.type = 'button';
    button.dataset.caseAccuse = suspect.name;
    button.setAttribute('aria-label', `Accuse ${suspect.name}`);
    button.addEventListener('click', () => onAccuse(suspect.name));
    row.appendChild(button);

    slots.appendChild(row);
  }
  body.appendChild(slots);

  body.appendChild(
    element(
      'p',
      'case__footnote',
      'You may accuse any suspect at any time. A wrong accusation ends the case. The deduction grid is optional and unlocks when all six evidence and five suspects are found. If warrants run out first, the case is lost.',
    ),
  );
}
