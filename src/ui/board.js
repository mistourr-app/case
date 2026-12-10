import { createSearchIcon, createSuspectAvatar } from './icons.js';
import { foundBadgeValue } from './found-badges.js';
import { plural, t } from '../i18n/index.js';

const LONG_PRESS_MS = 500;
const MOVE_SLOP_PX = 8;

/**
 * Board view. Game rules live in the engine; this module only renders cells
 * and turns pointer/keyboard gestures into mark, search or clear actions.
 */
export function createBoard({ mount, onActivate, onClearMark }) {
  let state = null;
  let pressTimer = null;
  let pressPoint = null;
  let suppressClick = false;
  let numberMode = false;

  function badgeLabel(cell) {
    const value = foundBadgeValue(cell);
    if (value === null) return '';
    return plural('counts.adjacentFind', Number(value) || 0);
  }

  function appendFoundBadge(button, cell, { iconOnly = false } = {}) {
    const value = foundBadgeValue(cell);
    if (!iconOnly && value === null) return;
    button.classList.add('has-corner');
    const corner = document.createElement('span');
    corner.className = 'ds-cell__corner cell-badge';
    if (iconOnly) {
      corner.appendChild(
        cell.type === 'suspect'
          ? createSuspectAvatar('cell-badge__icon')
          : createSearchIcon('cell-badge__icon'),
      );
    } else {
      corner.textContent = value;
    }
    corner.setAttribute('aria-hidden', 'true');
    button.appendChild(corner);
  }

  function appendNumbersFirst(button, cell) {
    if (!numberMode) return false;
    const value = foundBadgeValue(cell);
    if (value === null) return false;
    const number = document.createElement('span');
    number.className = 'cell__adjacent';
    number.textContent = value;
    number.setAttribute('aria-hidden', 'true');
    button.appendChild(number);
    appendFoundBadge(button, cell, { iconOnly: true });
    return true;
  }

  function cellLabel(index) {
    const cell = state.cells[index];
    const row = Math.floor(index / state.cols) + 1;
    const col = (index % state.cols) + 1;
    const inLead = Boolean(state.caseData?.lead?.candidates?.includes(index));
    let label = t('board.rowCol', { row, col });

    if (!cell.revealed) {
      label += t('board.hiddenRoom');
      if (inLead) label += t('board.leadCandidate');
      if (cell.marked) label += t('board.marked');
      return label;
    }

    if (cell.type === 'suspect') {
      const suspect = state.caseData?.suspects?.find(
        (entry) => entry.name === cell.suspect,
      );
      return `${label}${t('board.suspect', { name: cell.suspect })}${
        suspect ? t('board.role', { role: suspect.role }) : ''
      }${badgeLabel(cell)}`;
    }
    if (cell.type === 'scene') {
      return `${label}${t('board.scene', { text: cell.clue.text })}${badgeLabel(cell)}`;
    }
    if (cell.type === 'clue') {
      return `${label}${t('board.clue', { text: cell.clue.text })}${badgeLabel(cell)}`;
    }
    if (cell.number === null) return `${label}${t('board.openRoom')}`;
    return `${label}${t('board.openRoomNumber', {
      number: cell.number,
      nearby: plural('counts.nearby', cell.number),
    })}`;
  }

  function createCell(index) {
    const cell = state.cells[index];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ds-cell';
    button.dataset.index = String(index);
    button.setAttribute('aria-label', cellLabel(index));

    if (!cell.revealed) {
      button.classList.add('is-hidden');
      if (!numberMode && state.caseData?.lead?.candidates?.includes(index)) {
        button.classList.add('is-lead');
      }
      if (cell.marked) button.classList.add('is-marked');
      return button;
    }

    button.classList.add('is-revealed');

    if (cell.type === 'suspect') {
      button.classList.add('is-suspect');
      if (!appendNumbersFirst(button, cell)) {
        button.appendChild(createSuspectAvatar('cell__avatar'));
        appendFoundBadge(button, cell);
      }
      return button;
    }

    if (cell.type === 'scene' || cell.type === 'clue') {
      button.classList.add('is-clue');
      if (cell.type === 'scene') button.classList.add('is-scene');
      if (!appendNumbersFirst(button, cell)) {
        button.appendChild(createSearchIcon());
        appendFoundBadge(button, cell);
      }
      return button;
    }

    if (cell.number === 0) button.classList.add('is-zero');
    if (cell.number !== null) button.textContent = String(cell.number);
    return button;
  }

  function render(next, { focusIndex = null } = {}) {
    state = next;
    numberMode = state.caseData?.leadEnabled === false;
    mount.classList.toggle('is-numbers-first', numberMode);
    mount.style.setProperty('--ds-grid-cols', String(state.cols));
    mount.style.setProperty('--ds-grid-rows', String(state.rows));
    mount.style.setProperty('--ds-grid-aspect', `${state.cols} / ${state.rows}`);

    const fragment = document.createDocumentFragment();
    for (let index = 0; index < state.cells.length; index += 1) {
      fragment.appendChild(createCell(index));
    }
    mount.replaceChildren(fragment);

    if (focusIndex !== null) {
      mount
        .querySelector(`[data-index="${focusIndex}"]`)
        ?.focus({ preventScroll: true });
    }
  }

  function indexFromEvent(event) {
    const button = event.target.closest?.('.ds-cell');
    if (!button || !mount.contains(button)) return null;
    const index = Number(button.dataset.index);
    return Number.isInteger(index) ? index : null;
  }

  function cancelPress() {
    if (pressTimer !== null) {
      clearTimeout(pressTimer);
      pressTimer = null;
    }
    pressPoint = null;
  }

  function handlePointerDown(event) {
    if (!state || state.phase !== 'playing') return;
    const index = indexFromEvent(event);
    if (index === null) return;

    if (event.button === 2) {
      suppressClick = true;
      cancelPress();
      const cell = state.cells[index];
      if (cell && !cell.revealed && cell.marked) onClearMark(index);
      return;
    }

    if (event.button !== 0) return;
    suppressClick = false;

    const cell = state.cells[index];
    if (!cell || cell.revealed || !cell.marked) return;

    cancelPress();
    pressPoint = {
      index,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
    pressTimer = window.setTimeout(() => {
      pressTimer = null;
      pressPoint = null;
      if (!state || state.phase !== 'playing') return;
      const target = state.cells[index];
      if (!target || target.revealed || !target.marked) return;
      suppressClick = true;
      onClearMark(index);
    }, LONG_PRESS_MS);
  }

  function handlePointerMove(event) {
    if (!pressPoint || event.pointerId !== pressPoint.pointerId) return;
    if (
      Math.hypot(event.clientX - pressPoint.x, event.clientY - pressPoint.y) >
      MOVE_SLOP_PX
    ) {
      cancelPress();
    }
  }

  function handlePointerUp(event) {
    if (!pressPoint || event.pointerId === pressPoint.pointerId) cancelPress();
  }

  function handleClick(event) {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (!state || state.phase !== 'playing') return;
    const index = indexFromEvent(event);
    if (index === null) return;

    const cell = state.cells[index];
    if (!cell.revealed && !cell.marked) {
      onActivate(index, 'mark');
    } else if (!cell.revealed) {
      onActivate(index, 'search');
    } else {
      onActivate(index, 'open');
    }
  }

  function handleContextMenu(event) {
    const index = indexFromEvent(event);
    if (index === null) return;
    event.preventDefault();
    suppressClick = true;
    cancelPress();
    if (!state || state.phase !== 'playing') return;
    const cell = state.cells[index];
    if (cell && !cell.revealed && cell.marked) onClearMark(index);
  }

  function handleKeyDown(event) {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return;
    const index = indexFromEvent(event);
    if (index === null) return;
    const cell = state?.cells[index];
    if (!cell || cell.revealed || !cell.marked) return;
    event.preventDefault();
    onClearMark(index);
  }

  mount.addEventListener('pointerdown', handlePointerDown);
  mount.addEventListener('click', handleClick);
  mount.addEventListener('contextmenu', handleContextMenu);
  mount.addEventListener('keydown', handleKeyDown);
  document.addEventListener('pointermove', handlePointerMove, { passive: true });
  document.addEventListener('pointerup', handlePointerUp);
  document.addEventListener('pointercancel', handlePointerUp);
  window.addEventListener('blur', cancelPress);

  return {
    render,
    destroy() {
      cancelPress();
      mount.removeEventListener('pointerdown', handlePointerDown);
      mount.removeEventListener('click', handleClick);
      mount.removeEventListener('contextmenu', handleContextMenu);
      mount.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('blur', cancelPress);
    },
  };
}
