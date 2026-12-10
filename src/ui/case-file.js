import { EVIDENCE_TARGET } from '../engine/constants.js';
import {
  hasAllEvidence,
  hasAllSuspects,
  leadSummary,
  setDeductionValue,
  suspectCount,
} from '../engine/game.js';
import { createLockIcon, createSuspectAvatar } from './icons.js';
import { t } from '../i18n/index.js';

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
  const suspectsFound = suspectCount(state);
  const gateEvidence = hasAllEvidence(state);
  const gateSuspects = hasAllSuspects(state);
  const canDeduce = gateEvidence && gateSuspects;
  const lead = leadSummary(state);
  const foundSuspects = state.caseData.foundSuspects || [];
  body.replaceChildren();

  body.appendChild(element('h3', 'case__name', state.caseData.title));
  if (lead.count > 0 && state.caseData.leadEnabled !== false) {
    body.appendChild(element('p', 'case__lead', lead.label));
  }

  const description =
    state.caseData.description || t('caseFile.defaultDescription');
  body.appendChild(element('p', 'case__description', description));

  const crimeValues = state.caseData.categories.map(
    (category) => state.caseData.crime[category.key],
  );
  body.appendChild(
    element(
      'p',
      'case__crime',
      t('caseFile.crimeFact', {
        values: crimeValues.map(displayValue).join(' · '),
      }),
    ),
  );

  /* ------------------------------------------------------------ evidence --- */

  const foundEvidence = state.caseData.found
    .filter((clue) => clue.kind === 'evidence')
    .sort((a, b) => a.number - b.number);

  body.appendChild(
    element(
      'p',
      'ds-section-label',
      t('caseFile.evidenceLabel', {
        found: foundEvidence.length,
        total: EVIDENCE_TARGET,
      }),
    ),
  );
  if (foundEvidence.length === 0) {
    body.appendChild(element('p', 'case__empty', t('caseFile.noEvidence')));
  } else {
    const list = element('ul', 'case__clues case__clue-list');
    for (const clue of foundEvidence) list.appendChild(clueItem(clue, 'E'));
    body.appendChild(list);
  }

  /* ---------------------------------------------------------- deduction --- */

  body.appendChild(element('p', 'ds-section-label', t('caseFile.deduction')));

  if (!canDeduce) {
    body.appendChild(
      element('p', 'case__deduction-lock', t('caseFile.deductionLock')),
    );
  }

  const deduction = state.caseData.deduction;
  const categories = state.caseData.categories;
  const suspects = state.caseData.suspects;

  const grid = element('div', 'case__grid');
  const header = element('div', 'case__grid-row case__grid-head');
  header.appendChild(
    element('span', 'case__grid-corner', t('caseFile.suspectColumn')),
  );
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
      const select = element('select', 'ds-select');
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
      t('caseFile.suspectsLabel', {
        found: suspectsFound,
        total: suspects.length,
      }),
    ),
  );

  const slots = element('div', 'case__suspects ds-list');
  for (const suspect of suspects) {
    const found = foundSuspects.includes(suspect.name);
    const row = element(
      'div',
      `ds-list-row ${found ? 'is-found' : 'is-missing'}`,
    );
    const mark = element('span', 'ds-list-row__mark');
    if (found) {
      mark.appendChild(createSuspectAvatar('case__slot-avatar'));
    } else {
      mark.appendChild(createLockIcon('case__slot-lock'));
    }
    row.appendChild(mark);

    const copy = element('div', 'ds-list-row__copy');
    copy.appendChild(element('p', 'ds-list-row__title', suspect.name));
    copy.appendChild(
      element(
        'p',
        'ds-list-row__meta',
        found ? suspect.role : t('caseFile.notFound', { role: suspect.role }),
      ),
    );
    row.appendChild(copy);

    const action = element('span', 'ds-list-row__action');
    const button = element(
      'button',
      'ds-button ds-button--secondary ds-button--sm',
      t('caseFile.accuse'),
    );
    button.type = 'button';
    button.dataset.caseAccuse = suspect.name;
    button.setAttribute(
      'aria-label',
      t('caseFile.accuseAria', { name: suspect.name }),
    );
    button.addEventListener('click', () => onAccuse(suspect.name));
    action.appendChild(button);
    row.appendChild(action);

    slots.appendChild(row);
  }
  body.appendChild(slots);
}
