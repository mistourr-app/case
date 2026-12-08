const SAVE_KEY = 'closing-argument.save.v1';
const SAVE_VERSION = 1;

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

function validCaseData(caseData) {
  if (!isObject(caseData)) return false;
  if (typeof caseData.title !== 'string' || !caseData.title) return false;
  if (!Array.isArray(caseData.suspects) || caseData.suspects.length !== 5) {
    return false;
  }
  for (const suspect of caseData.suspects) {
    if (!isObject(suspect) || typeof suspect.name !== 'string') return false;
    if (typeof suspect.color !== 'string') return false;
    if (typeof suspect.hand !== 'string') return false;
    if (typeof suspect.role !== 'string') return false;
  }
  if (!caseData.suspects.some((suspect) => suspect.name === caseData.culprit)) {
    return false;
  }
  if (!Array.isArray(caseData.found)) return false;
  if (!caseData.found.every((clue) => isObject(clue) && typeof clue.text === 'string')) {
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
  return validCaseData(state.caseData);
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
    if (!isObject(payload) || payload.v !== SAVE_VERSION) return null;
    if (!validState(payload.state)) return null;
    return payload.state;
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
