import { migrateCase } from '../engine/game.js';

const SAVE_KEY = 'closing-argument.save.v1';
const SAVE_VERSION = 5;
// v4 cases are still fully playable; migration only adds the generated-case
// metadata (seed / difficulty / metrics). Older 3-trait saves are discarded.
const ACCEPTED_VERSIONS = new Set([4, SAVE_VERSION]);

function storageOrNull(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function validCell(cell) {
  if (!isObject(cell)) return false;
  if (!['empty', 'clue', 'scene'].includes(cell.type)) return false;
  if (typeof cell.revealed !== 'boolean' || typeof cell.marked !== 'boolean') {
    return false;
  }
  if (cell.number !== null && !Number.isInteger(cell.number)) return false;
  if (cell.type === 'clue' || cell.type === 'scene') {
    if (!isObject(cell.clue) || typeof cell.clue.text !== 'string') return false;
    if (typeof cell.clue.kind !== 'string') return false;
  }
  return true;
}

function validLead(lead, cellCount) {
  if (lead === null || lead === undefined) return true;
  if (!isObject(lead)) return false;
  if (!Array.isArray(lead.candidates) || lead.candidates.length === 0) {
    return false;
  }
  if (!Number.isInteger(lead.target)) return false;
  if (!lead.candidates.includes(lead.target)) return false;
  return lead.candidates.every(
    (index) => Number.isInteger(index) && index >= 0 && index < cellCount,
  );
}

function validCategories(categories) {
  if (!Array.isArray(categories) || categories.length !== 3) return false;
  const keys = new Set();
  for (const category of categories) {
    if (!isObject(category) || typeof category.key !== 'string') return false;
    if (typeof category.label !== 'string') return false;
    if (!Array.isArray(category.values) || category.values.length !== 5) {
      return false;
    }
    if (new Set(category.values).size !== 5) return false;
    if (category.values.some((value) => typeof value !== 'string')) return false;
    if (keys.has(category.key)) return false;
    keys.add(category.key);
  }
  return true;
}

function validSolution(categories, solution) {
  if (!Array.isArray(solution) || solution.length !== 5) return false;
  return solution.every(
    (row) =>
      isObject(row) &&
      categories.every(
        (category) =>
          typeof row[category.key] === 'string' &&
          category.values.includes(row[category.key]),
      ),
  );
}

function validCrime(categories, crime) {
  return (
    isObject(crime) &&
    categories.every(
      (category) =>
        typeof crime[category.key] === 'string' &&
        category.values.includes(crime[category.key]),
    )
  );
}

function validClues(clues) {
  if (!Array.isArray(clues) || clues.length !== 14) return false;
  let evidence = 0;
  let testimony = 0;
  for (const clue of clues) {
    if (!isObject(clue) || typeof clue.id !== 'string') return false;
    if (typeof clue.text !== 'string') return false;
    if (!Array.isArray(clue.constraints)) return false;
    if (clue.kind === 'evidence') evidence += 1;
    else if (clue.kind === 'testimony') testimony += 1;
    else return false;
  }
  return evidence === 6 && testimony === 8;
}

function validDeduction(caseData) {
  const deduction = caseData.deduction;
  if (!isObject(deduction) || !isObject(deduction.assignments)) return false;
  if (typeof deduction.solved !== 'boolean') return false;
  return caseData.suspects.every((suspect) =>
    caseData.categories.every((category) => {
      const value = deduction.assignments[suspect.name]?.[category.key];
      return value === '' || category.values.includes(value);
    }),
  );
}

function validCaseData(caseData, cellCount) {
  if (!isObject(caseData)) return false;
  if (typeof caseData.title !== 'string' || !caseData.title) return false;
  if (!Array.isArray(caseData.suspects) || caseData.suspects.length !== 5) {
    return false;
  }
  for (const suspect of caseData.suspects) {
    if (!isObject(suspect) || typeof suspect.name !== 'string') return false;
    if (typeof suspect.role !== 'string') return false;
  }
  if (!caseData.suspects.some((suspect) => suspect.name === caseData.culprit)) {
    return false;
  }
  if (!validCategories(caseData.categories)) return false;
  if (!validSolution(caseData.categories, caseData.solution)) return false;
  if (!validCrime(caseData.categories, caseData.crime)) return false;
  if (!validClues(caseData.clues)) return false;
  if (!validDeduction(caseData)) return false;
  if (!Array.isArray(caseData.found)) return false;
  if (!caseData.found.every((clue) => isObject(clue) && typeof clue.text === 'string')) {
    return false;
  }
  if (!validLead(caseData.lead, cellCount)) return false;
  if (
    caseData.difficulty !== undefined &&
    !['easy', 'medium', 'hard', 'legacy'].includes(caseData.difficulty)
  ) {
    return false;
  }
  if (
    caseData.seed !== undefined &&
    caseData.seed !== null &&
    !Number.isInteger(caseData.seed)
  ) {
    return false;
  }
  return Number.isInteger(caseData.totalClues) && caseData.totalClues > 0;
}

function validState(state) {
  if (!isObject(state)) return false;
  if (state.phase !== 'playing') return false;
  if (!Number.isInteger(state.cols) || state.cols < 4 || state.cols > 30) {
    return false;
  }
  if (!Number.isInteger(state.rows) || state.rows < 4 || state.rows > 40) {
    return false;
  }
  if (!Array.isArray(state.cells) || state.cells.length !== state.cols * state.rows) {
    return false;
  }
  if (!state.cells.every(validCell)) return false;
  if (!Number.isInteger(state.warrants) || state.warrants < 0) return false;
  return validCaseData(state.caseData, state.cells.length);
}

export function saveCase(state, storage) {
  if (!validState(state)) return false;
  const store = storageOrNull(storage);
  if (!store) return false;
  try {
    store.setItem(
      SAVE_KEY,
      JSON.stringify({
        v: SAVE_VERSION,
        savedAt: Date.now(),
        state,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function loadCase(storage) {
  const store = storageOrNull(storage);
  if (!store) return null;
  try {
    const text = store.getItem(SAVE_KEY);
    if (!text) return null;
    const payload = JSON.parse(text);
    if (!isObject(payload) || !ACCEPTED_VERSIONS.has(payload.v)) {
      // Old three-trait / 3-clue cases cannot be completed as a logic grid.
      store.removeItem(SAVE_KEY);
      return null;
    }
    if (!validState(payload.state)) return null;
    return migrateCase(payload.state);
  } catch {
    return null;
  }
}

export function clearCase(storage) {
  const store = storageOrNull(storage);
  if (!store) return;
  try {
    store.removeItem(SAVE_KEY);
  } catch {
    // Best effort.
  }
}

export { SAVE_KEY, SAVE_VERSION };
