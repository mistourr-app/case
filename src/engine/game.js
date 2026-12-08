import {
  CLUE_DENSITY,
  EVIDENCE_TARGET,
  PHASE,
  START_WARRANTS,
} from './constants.js';
import { CASE_TEMPLATES, EXTRA_FLAVOR } from './cases.js';
import { randomInt } from './rng.js';

function blankCell() {
  return {
    type: 'empty',
    revealed: false,
    marked: false,
    number: null,
    clue: null,
  };
}

function shuffle(items, rng) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = randomInt(rng, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function rowOf(state, index) {
  return Math.floor(index / state.cols);
}

function colOf(state, index) {
  return index % state.cols;
}

function neighbors(state, index) {
  const row = rowOf(state, index);
  const col = colOf(state, index);
  const out = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < state.rows && c >= 0 && c < state.cols) {
        out.push(r * state.cols + c);
      }
    }
  }
  return out;
}

function isClueCell(cell) {
  return cell.type === 'clue' || cell.type === 'scene';
}

function computeNumbers(state) {
  for (let index = 0; index < state.cells.length; index += 1) {
    const cell = state.cells[index];
    if (cell.type !== 'empty') continue;
    cell.number = neighbors(state, index).filter((neighbor) =>
      isClueCell(state.cells[neighbor]),
    ).length;
  }
}

export function createCase({
  cols,
  rows,
  rng = Math.random,
  templateIndex = null,
} = {}) {
  if (!Number.isInteger(cols) || cols < 4) throw new Error('cols must be an integer >= 4');
  if (!Number.isInteger(rows) || rows < 4) throw new Error('rows must be an integer >= 4');

  const template =
    CASE_TEMPLATES[
      templateIndex === null
        ? randomInt(rng, CASE_TEMPLATES.length)
        : ((templateIndex % CASE_TEMPLATES.length) + CASE_TEMPLATES.length) %
          CASE_TEMPLATES.length
    ];

  const total = cols * rows;
  const cells = Array.from({ length: total }, blankCell);

  const evidencePool = template.clues
    .filter((clue) => clue.kind !== 'flavor')
    .map((clue) => ({ ...clue }));
  const templateFlavor = template.clues
    .filter((clue) => clue.kind === 'flavor')
    .map((clue) => ({ ...clue }));

  const targetTotal = Math.max(12, Math.round(total * CLUE_DENSITY));
  const flavorCount = Math.min(
    templateFlavor.length + EXTRA_FLAVOR.length,
    Math.max(6, targetTotal - evidencePool.length),
  );
  const flavorPool = shuffle(
    [
      ...templateFlavor,
      ...EXTRA_FLAVOR.map((text) => ({ text, kind: 'flavor' })),
    ],
    rng,
  ).slice(0, flavorCount);

  const sceneClue = evidencePool[randomInt(rng, evidencePool.length)];
  const remainingEvidence = evidencePool.filter((clue) => clue !== sceneClue);
  const remainingClues = shuffle([...remainingEvidence, ...flavorPool], rng);

  const sceneIndex = randomInt(rng, total);
  const sceneCell = cells[sceneIndex];
  sceneCell.type = 'scene';
  sceneCell.revealed = true;
  sceneCell.clue = sceneClue;

  const spots = shuffle(
    Array.from({ length: total }, (_, index) => index).filter(
      (index) => index !== sceneIndex,
    ),
    rng,
  );

  for (let index = 0; index < remainingClues.length; index += 1) {
    const cell = cells[spots[index]];
    cell.type = 'clue';
    cell.clue = remainingClues[index];
  }

  const state = {
    cols,
    rows,
    cells,
    phase: PHASE.PLAYING,
    result: null,
    warrants: START_WARRANTS,
    caseData: {
      title: template.title,
      suspects: template.suspects.map((suspect) => ({ ...suspect })),
      culprit: template.culprit,
      found: [sceneClue],
      totalClues: remainingClues.length + 1,
    },
  };

  computeNumbers(state);
  return state;
}

export function evidenceCount(state) {
  if (!state?.caseData) return 0;
  return state.caseData.found.filter((clue) => clue.kind !== 'flavor').length;
}

export function hasAllEvidence(state) {
  return evidenceCount(state) >= EVIDENCE_TARGET;
}

export function isGuessMode(state) {
  return (
    state?.phase === PHASE.PLAYING &&
    !hasAllEvidence(state) &&
    state.warrants <= 0
  );
}

export function markCell(state, index) {
  if (!state || state.phase !== PHASE.PLAYING) return false;
  const cell = state.cells[index];
  if (!cell || cell.revealed || cell.marked) return false;
  cell.marked = true;
  return true;
}

export function clearMark(state, index) {
  if (!state || state.phase !== PHASE.PLAYING) return false;
  const cell = state.cells[index];
  if (!cell || cell.revealed || !cell.marked) return false;
  cell.marked = false;
  return true;
}

/**
 * Spend one warrant on a hidden room. Returns a small event used by the UI.
 * The caller is responsible for rendering and for the final accusation.
 */
export function searchCell(state, index) {
  if (!state || state.phase !== PHASE.PLAYING) return { type: 'inactive' };
  const cell = state.cells[index];
  if (!cell) return { type: 'invalid' };
  if (cell.revealed) return { type: 'already-open' };
  if (state.warrants <= 0) return { type: 'no-warrants' };

  state.warrants -= 1;
  cell.revealed = true;
  cell.marked = false;

  if (isClueCell(cell)) {
    state.caseData.found.push(cell.clue);
    state.warrants += 1;
    const evidence = evidenceCount(state);
    return {
      type: 'clue',
      clue: cell.clue,
      evidence,
      allEvidence: evidence >= EVIDENCE_TARGET,
    };
  }

  return {
    type: 'empty',
    number: cell.number,
    noun: cell.number === 1 ? 'clue' : 'clues',
  };
}

export function accuse(state, name) {
  if (!state || state.phase !== PHASE.PLAYING || !state.caseData) {
    return { type: 'inactive' };
  }

  const gateOpen = hasAllEvidence(state);
  const guess = isGuessMode(state);
  if (!gateOpen && !guess) {
    return { type: 'locked', needed: EVIDENCE_TARGET - evidenceCount(state) };
  }

  const suspect = state.caseData.suspects.find((item) => item.name === name);
  if (!suspect) return { type: 'invalid' };

  const correct = name === state.caseData.culprit;
  if (correct) {
    state.phase = PHASE.WON;
    const text = guess
      ? `${name} was the culprit. A guess, but the right one.`
      : `${name} was the culprit. The case is closed.`;
    state.result = { kind: 'win', title: 'Case closed.', text, accused: name };
  } else {
    state.phase = PHASE.LOST;
    const title = guess ? 'Wrong guess.' : 'Wrong accusation.';
    state.result = {
      kind: 'lose',
      title,
      text: `${name} is innocent. The real culprit was ${state.caseData.culprit}.`,
      accused: name,
    };
  }

  return {
    type: correct ? 'win' : 'lose',
    guess,
    result: state.result,
  };
}
