import {
  checkDeduction,
  evidenceCount,
  hasAllEvidence,
  isDeductionSolved,
  isTestimonyClue,
  leadSummary,
  setDeductionValue,
} from '../engine/game.js';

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
  const gateOpen = hasAllEvidence(state);
  const lead = leadSummary(state);
  const solved = isDeductionSolved(state);
  body.replaceChildren();

  body.appendChild(element('h3', 'case__name', state.caseData.title));
  body.appendChild(
    element(
      'p',
      'case__meta',
      `Warrants ${state.warrants} · Evidence ${evidence}/6`,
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
  if (gateOpen && solved) {
    introText =
      'Six evidence pieces and a solved deduction. Accuse when ready. A wrong accusation ends the case.';
  } else if (gateOpen) {
    introText =
      'All six evidence pieces are in. Fill the deduction grid and check it before accusing.';
  } else {
    introText =
      'Find all six evidence clues, then fill the deduction grid to name the culprit.';
  }
  body.appendChild(element('p', 'case__intro', introText));

  const foundEvidence = state.caseData.found
    .filter((clue) => !isTestimonyClue(clue))
    .sort((a, b) => a.number - b.number);
  const foundTestimony = state.caseData.found
    .filter(isTestimonyClue)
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

  body.appendChild(
    element(
      'p',
      'ds-section-label',
      `Testimony · ${foundTestimony.length}/8`,
    ),
  );
  if (foundTestimony.length === 0) {
    body.appendChild(
      element('p', 'case__empty', 'No testimony found yet.'),
    );
  } else {
    const list = element(
      'ul',
      'case__clues case__clue-list case__testimony',
    );
    for (const clue of foundTestimony) list.appendChild(clueItem(clue, 'T'));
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
    const row = element('div', 'case__grid-row');
    const nameBlock = element('div', 'case__grid-suspect');
    nameBlock.appendChild(element('span', 'case__grid-name', suspect.name));
    nameBlock.appendChild(
      element('span', 'case__grid-role', suspect.role),
    );
    row.appendChild(nameBlock);

    for (const category of categories) {
      const select = element('select', 'case__select');
      select.dataset.suspect = suspect.name;
      select.dataset.category = category.key;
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

  /* ------------------------------------------------------------- accuse --- */

  const canAccuse = gateOpen && solved;
  const suspectsBlock = element('div', 'case__suspects');
  const accuseButtons = [];
  for (const suspect of suspects) {
    const row = element('div', 'case__suspect');
    const copy = element('div', 'case__suspect-copy');
    copy.appendChild(element('p', 'case__suspect-name', suspect.name));
    copy.appendChild(
      element('p', 'case__suspect-role', suspect.role),
    );
    row.appendChild(copy);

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
      button.title = 'Find all six evidence and solve the deduction first.';
    }
    button.addEventListener('click', () => onAccuse(suspect.name));
    accuseButtons.push(button);
    row.appendChild(button);
    suspectsBlock.appendChild(row);
  }
  body.appendChild(suspectsBlock);

  function syncGate() {
    const open = gateOpen && isDeductionSolved(state);
    for (const button of accuseButtons) {
      button.disabled = !open;
      button.setAttribute(
        'aria-label',
        `Accuse ${button.dataset.caseAccuse}${open ? '' : ' (locked)'}`,
      );
      if (open) button.removeAttribute('title');
      else button.title = 'Find all six evidence and solve the deduction first.';
    }
  }

  body.appendChild(
    element(
      'p',
      'case__footnote',
      'One clue fixes one relation. Fill every suspect with one value per category; every value is used once. Check the deduction, then accuse. A wrong accusation ends the case.',
    ),
  );

  // Re-render-safe: if the sheet is reopened, assignments come from state.
  for (const select of selects) {
    select.disabled = false;
  }
}
