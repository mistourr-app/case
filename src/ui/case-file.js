import {
  checkDeduction,
  evidenceCount,
  hasAllEvidence,
  hasAllSuspects,
  isDeductionSolved,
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
 */
export function renderCaseFile(
  dialog,
  state,
  { onAccuse, onDeductionChange, onCheck },
) {
  const body = dialog.querySelector('#case-body');
  const evidence = evidenceCount(state);
  const suspectsFound = suspectCount(state);
  const gateEvidence = hasAllEvidence(state);
  const gateSuspects = hasAllSuspects(state);
  const lead = leadSummary(state);
  const solved = isDeductionSolved(state);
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

  let introText;
  if (gateEvidence && gateSuspects && solved) {
    introText =
      'All evidence, all suspects and a solved deduction. Accuse when ready. A wrong accusation ends the case.';
  } else if (gateEvidence && gateSuspects) {
    introText =
      'All evidence and suspects are in. Fill the deduction grid and check it before accusing.';
  } else {
    introText = `Find six evidence and five suspects on the board, then solve the deduction grid. ${
      gateEvidence ? '' : `Evidence ${evidence}/6. `
    }${gateSuspects ? '' : `Suspects ${suspectsFound}/5.`}`;
  }
  body.appendChild(element('p', 'case__intro', introText));

  /* ------------------------------------------------------------ suspects --- */

  body.appendChild(
    element(
      'p',
      'ds-section-label',
      `Suspects · ${suspectsFound}/5`,
    ),
  );

  const canAccuse = gateEvidence && gateSuspects && solved;
  const accuseButtons = [];
  const slots = element('div', 'case__suspects');
  for (const suspect of state.caseData.suspects) {
    const found = foundSuspects.includes(suspect.name);
    const row = element('div', 'case__suspect');
    const icon = element('span', 'case__slot-icon');
    if (found) {
      icon.classList.add('case__slot-icon--found');
      icon.appendChild(
        createSuspectAvatar('case__slot-avatar'),
      );
    } else {
      icon.appendChild(createLockIcon('case__slot-lock'));
    }
    row.appendChild(icon);

    const copy = element('div', 'case__suspect-copy');
    copy.appendChild(
      element(
        'p',
        'case__suspect-name',
        found ? suspect.name : 'Unidentified',
      ),
    );
    copy.appendChild(
      element(
        'p',
        'case__suspect-role',
        found ? suspect.role : 'Suspect not found',
      ),
    );
    row.appendChild(copy);

    if (found) {
      const button = element(
        'button',
        'ds-button ds-button--secondary ds-button--sm',
        'Accuse',
      );
      button.type = 'button';
      button.dataset.caseAccuse = suspect.name;
      button.disabled = !canAccuse;
      button.setAttribute(
        'aria-label',
        `Accuse ${suspect.name}${canAccuse ? '' : ' (locked)'}`,
      );
      if (!canAccuse) {
        button.title =
          'Find all six evidence and five suspects, then solve the deduction.';
      }
      button.addEventListener('click', () => onAccuse(suspect.name));
      accuseButtons.push(button);
      row.appendChild(button);
    }
    slots.appendChild(row);
  }
  body.appendChild(slots);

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

  const selects = [];
  for (const suspect of suspects) {
    const found = foundSuspects.includes(suspect.name);
    const row = element('div', 'case__grid-row');
    const nameBlock = element('div', 'case__grid-suspect');
    nameBlock.appendChild(
      element('span', 'case__grid-name', found ? suspect.name : 'Unidentified'),
    );
    nameBlock.appendChild(
      element(
        'span',
        'case__grid-role',
        found ? suspect.role : 'Not found',
      ),
    );
    row.appendChild(nameBlock);

    for (const category of categories) {
      const select = element('select', 'case__select');
      select.dataset.suspect = suspect.name;
      select.dataset.category = category.key;
      select.disabled = !gateSuspects;
      select.setAttribute(
        'aria-label',
        `${found ? suspect.name : 'Unidentified'}, ${category.label}`,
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
        status.textContent = deduction.solved ? '' : 'Not checked.';
        syncGate();
        onDeductionChange?.();
      });
      selects.push(select);
      row.appendChild(select);
    }
    grid.appendChild(row);
  }
  body.appendChild(grid);

  const deductionFoot = element('div', 'case__deduction-foot');
  const checkButton = element(
    'button',
    'ds-button ds-button--secondary case__check',
    'Check deduction',
  );
  checkButton.type = 'button';
  checkButton.disabled = !gateSuspects;
  if (!gateSuspects) {
    checkButton.title = 'Find all five suspects first.';
  }
  const status = element(
    'p',
    'case__deduction-status',
    solved ? 'Solved.' : '',
  );
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  checkButton.addEventListener('click', () => {
    const result = checkDeduction(state);
    status.textContent = result.solved ? 'Solved.' : 'Not yet.';
    syncGate();
    onCheck?.(result);
  });
  deductionFoot.appendChild(checkButton);
  deductionFoot.appendChild(status);
  body.appendChild(deductionFoot);

  function syncGate() {
    const open =
      gateEvidence && hasAllSuspects(state) && isDeductionSolved(state);
    for (const button of accuseButtons) {
      button.disabled = !open;
      button.setAttribute(
        'aria-label',
        `Accuse ${button.dataset.caseAccuse}${open ? '' : ' (locked)'}`,
      );
      if (open) button.removeAttribute('title');
      else {
        button.title =
          'Find all six evidence and five suspects, then solve the deduction.';
      }
    }
  }

  body.appendChild(
    element(
      'p',
      'case__footnote',
      'Find six evidence and five suspects. Fill every suspect with one value per category; every value is used once. Check the deduction, then accuse. If warrants run out first, the case is lost.',
    ),
  );
}
