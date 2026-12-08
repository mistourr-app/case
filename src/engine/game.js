import {
  CLUE_DENSITY,
  EVIDENCE_TARGET,
  PHASE,
  START_WARRANTS,
} from './constants.js';
import { CASE_TEMPLATES, EXTRA_FLAVOR } from './cases.js';
import { randomInt } from './rng.js';

const SECTOR_SIZE = 3;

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

function isEvidenceCell(cell) {
  return isClueCell(cell) && cell.clue?.kind !== 'flavor';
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

function foundClue(state, clue) {
  if (!clue) return false;
  return state.caseData.found.some(
    (entry) => entry.kind === clue.kind && entry.text === clue.text,
  );
}

/** Testimony is stored as the legacy `flavor` kind for old saves. */
export function isTestimonyClue(clue) {
  return clue?.kind === 'flavor' || clue?.kind === 'testimony';
}

export function leadSummary(state) {
  const count = state?.caseData?.lead?.candidates?.length || 0;
  if (count <= 0) return { count: 0, label: 'Lead · closed' };
  return {
    count,
    label: `Lead · ${count} ${count === 1 ? 'room' : 'rooms'}`,
  };
}

function sectorFor(state, target, top, left) {
  const cells = [];
  for (let row = top; row < top + SECTOR_SIZE; row += 1) {
    for (let col = left; col < left + SECTOR_SIZE; col += 1) {
      cells.push(row * state.cols + col);
    }
  }
  return cells;
}

/**
 * Every 3x3 sector that contains the target and is fully on the board.
 * Candidates are the hidden rooms inside that sector.
 */
function sectorsForTarget(state, target) {
  if (state.rows < SECTOR_SIZE || state.cols < SECTOR_SIZE) return [];
  const targetRow = rowOf(state, target);
  const targetCol = colOf(state, target);
  const topMin = Math.max(0, targetRow - (SECTOR_SIZE - 1));
  const topMax = Math.min(state.rows - SECTOR_SIZE, targetRow);
  const leftMin = Math.max(0, targetCol - (SECTOR_SIZE - 1));
  const leftMax = Math.min(state.cols - SECTOR_SIZE, targetCol);
  const out = [];

  for (let top = topMin; top <= topMax; top += 1) {
    for (let left = leftMin; left <= leftMax; left += 1) {
      const cells = sectorFor(state, target, top, left);
      const candidates = cells.filter((index) => !state.cells[index].revealed);
      if (!candidates.includes(target)) continue;
      const testimony = candidates.filter((index) =>
        isTestimonyClue(state.cells[index].clue),
      );
      const otherEvidence = candidates.filter(
        (index) =>
          index !== target &&
          isEvidenceCell(state.cells[index]) &&
          !foundClue(state, state.cells[index].clue),
      );
      out.push({
        target,
        candidates,
        testimony: testimony.length,
        otherEvidence: otherEvidence.length,
        full: candidates.length === SECTOR_SIZE * SECTOR_SIZE,
      });
    }
  }
  return out;
}

/**
 * Build a 3x3 sector Lead around the next unfound evidence. If any sector can
 * contain both an unfound evidence and a testimony, prefer those sectors so
 * witness statements are actually discoverable. The target is never omitted.
 */
export function generateLead(state, rng = Math.random) {
  if (!state?.caseData) return null;
  if (hasAllEvidence(state)) {
    state.caseData.lead = null;
    return null;
  }

  const evidence = [];
  for (let index = 0; index < state.cells.length; index += 1) {
    const cell = state.cells[index];
    if (cell.revealed) continue;
    if (isEvidenceCell(cell) && !foundClue(state, cell.clue)) {
      evidence.push(index);
    }
  }
  if (evidence.length === 0) {
    state.caseData.lead = null;
    return null;
  }

  const all = evidence.flatMap((target) => sectorsForTarget(state, target));
  if (all.length === 0) {
    state.caseData.lead = null;
    return null;
  }
  const withTestimony = all.filter((sector) => sector.testimony > 0);
  let pool = withTestimony.length > 0 ? withTestimony : all;
  const full = pool.filter((sector) => sector.full);
  if (full.length > 0) pool = full;
  const clean = pool.filter((sector) => sector.otherEvidence === 0);
  if (clean.length > 0) pool = clean;
  const maxTestimony = Math.max(...pool.map((sector) => sector.testimony));
  const richest = pool.filter((sector) => sector.testimony === maxTestimony);
  if (richest.length > 0) pool = richest;

  const chosen = pool[randomInt(rng, pool.length)];
  state.caseData.lead = {
    candidates: chosen.candidates,
    target: chosen.target,
    sector: true,
  };
  return state.caseData.lead;
}

/**
 * Remove a testimony's row from the sector. If the target shares that row,
 * remove the testimony's column instead; if that column is empty, remove the
 * next non-target row. The target evidence is never removed.
 */
export function removeTestimonySector(state, index) {
  const lead = state?.caseData?.lead;
  if (!lead || !Array.isArray(lead.candidates)) return [];
  const { target, candidates } = lead;
  const targetRow = rowOf(state, target);
  const row = rowOf(state, index);
  const col = colOf(state, index);
  let removal = [];

  if (candidates.includes(index)) {
    if (row !== targetRow) {
      removal = candidates.filter(
        (candidate) => rowOf(state, candidate) === row && candidate !== target,
      );
    } else {
      removal = candidates.filter(
        (candidate) => colOf(state, candidate) === col && candidate !== target,
      );
      if (removal.length === 0) {
        const rows = [...new Set(candidates.map((candidate) => rowOf(state, candidate)))];
        for (const nextRow of rows) {
          if (nextRow === targetRow) continue;
          removal = candidates.filter(
            (candidate) =>
              rowOf(state, candidate) === nextRow && candidate !== target,
          );
          if (removal.length > 0) break;
        }
      }
    }
  } else {
    removal = candidates.filter(
      (candidate) => rowOf(state, candidate) === row && candidate !== target,
    );
  }

  if (removal.length === 0) {
    removal = candidates.filter((candidate) => candidate !== target).slice(0, 1);
  }
  if (removal.length === 0) return [];

  lead.candidates = candidates.filter(
    (candidate) => !removal.includes(candidate),
  );
  return removal;
}

/** Remove a single empty Lead candidate. */
export function removeLeadCandidate(state, index) {
  const lead = state?.caseData?.lead;
  if (!lead || !Array.isArray(lead.candidates)) return null;
  if (index === lead.target || !lead.candidates.includes(index)) return null;
  lead.candidates = lead.candidates.filter((candidate) => candidate !== index);
  return index;
}

/**
 * Bring an older save up to the Lead schema. `flavor` remains the internal
 * kind; `testimony` is normalized to it. Missing or stale Leads regenerate for
 * the next unfound evidence.
 */
export function migrateCase(state, { rng = Math.random } = {}) {
  if (!state?.caseData) return state;
  if (!Array.isArray(state.caseData.found)) state.caseData.found = [];

  for (const cell of state.cells || []) {
    if (cell?.clue?.kind === 'testimony') cell.clue.kind = 'flavor';
  }
  for (const clue of state.caseData.found) {
    if (clue?.kind === 'testimony') clue.kind = 'flavor';
  }

  const lead = state.caseData.lead;
  const targetCell = Number.isInteger(lead?.target)
    ? state.cells?.[lead.target]
    : null;
  const valid =
    lead &&
    lead.sector === true &&
    Array.isArray(lead.candidates) &&
    Number.isInteger(lead.target) &&
    targetCell &&
    isEvidenceCell(targetCell) &&
    !foundClue(state, targetCell.clue) &&
    lead.candidates.includes(lead.target) &&
    lead.candidates.every(
      (index) =>
        Number.isInteger(index) &&
        state.cells[index] &&
        !state.cells[index].revealed,
    );

  if (valid) {
    lead.candidates = [...new Set(lead.candidates)];
    if (lead.candidates.includes(lead.target)) return state;
  }

  if (hasAllEvidence(state)) {
    state.caseData.lead = null;
    return state;
  }

  generateLead(state, rng);
  return state;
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
  generateLead(state, rng);
  return state;
}

export function evidenceCount(state) {
  if (!state?.caseData) return 0;
  return state.caseData.found.filter((clue) => !isTestimonyClue(clue)).length;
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
export function searchCell(state, index, rng = Math.random) {
  if (!state || state.phase !== PHASE.PLAYING) return { type: 'inactive' };
  const cell = state.cells[index];
  if (!cell) return { type: 'invalid' };
  if (cell.revealed) return { type: 'already-open' };
  if (state.warrants <= 0) return { type: 'no-warrants' };

  const inLead = Boolean(state.caseData.lead?.candidates?.includes(index));

  state.warrants -= 1;
  cell.revealed = true;
  cell.marked = false;

  if (isClueCell(cell)) {
    state.caseData.found.push(cell.clue);
    state.warrants += 1;
    const testimony = isTestimonyClue(cell.clue);
    const removed = testimony ? removeTestimonySector(state, index) : [];
    if (!testimony) generateLead(state, rng);
    const evidence = evidenceCount(state);
    return {
      type: 'clue',
      clue: cell.clue,
      testimony,
      evidence,
      allEvidence: evidence >= EVIDENCE_TARGET,
      leadRemoved: removed,
      lead: leadSummary(state),
    };
  }

  const removed = inLead ? removeLeadCandidate(state, index) : null;
  return {
    type: 'empty',
    number: cell.number,
    noun: cell.number === 1 ? 'clue' : 'clues',
    leadRemoved: removed,
    lead: leadSummary(state),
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
