import {
  EVIDENCE_TARGET,
  PHASE,
  START_WARRANTS,
} from './constants.js';
import { generateCaseData } from './generator.js';
import { themeById } from './themes.js';
import {
  crimeCulprit,
  gridMatchesSolution,
  isGridComplete,
} from './deduction.js';
import { createRng, randomInt } from './rng.js';
import { normalizeLocale, plural, t } from '../i18n/index.js';

const SECTOR_SIZE = 3;

function blankCell() {
  return {
    type: 'empty',
    revealed: false,
    marked: false,
    number: null,
    adjacent: null,
    clue: null,
    suspect: null,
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
  return isClueCell(cell);
}

function isSuspectCell(cell) {
  return cell.type === 'suspect';
}

function isSpecialCell(cell) {
  return isEvidenceCell(cell) || isSuspectCell(cell);
}

function computeNumbers(state) {
  for (let index = 0; index < state.cells.length; index += 1) {
    const cell = state.cells[index];
    const adjacent = neighbors(state, index).filter((neighbor) =>
      isSpecialCell(state.cells[neighbor]),
    ).length;
    cell.adjacent = adjacent;
    if (cell.type === 'empty') cell.number = adjacent;
  }
}

function foundClue(state, clue) {
  if (!clue) return false;
  return state.caseData.found.some(
    (entry) => entry.kind === clue.kind && entry.text === clue.text,
  );
}

export function leadSummary(state) {
  const count = state?.caseData?.lead?.candidates?.length || 0;
  if (count <= 0) return { count: 0, label: t('lead.closed') };
  return {
    count,
    label: plural('counts.rooms', count),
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
      const otherSpecial = candidates.filter(
        (index) => index !== target && isSpecialCell(state.cells[index]),
      );
      out.push({
        target,
        candidates,
        otherSpecial: otherSpecial.length,
        full: candidates.length === SECTOR_SIZE * SECTOR_SIZE,
      });
    }
  }
  return out;
}

/**
 * Build a 3x3 sector Lead around the next unfound special cell: evidence or a
 * hidden suspect. The target is never omitted.
 */
export function generateLead(state, rng = Math.random) {
  if (!state?.caseData) return null;
  if (state.caseData.leadEnabled === false) {
    state.caseData.lead = null;
    return null;
  }
  if (allSpecialsFound(state)) {
    state.caseData.lead = null;
    return null;
  }

  const specials = [];
  for (let index = 0; index < state.cells.length; index += 1) {
    const cell = state.cells[index];
    if (cell.revealed) continue;
    if (isSpecialCell(cell)) specials.push(index);
  }
  if (specials.length === 0) {
    state.caseData.lead = null;
    return null;
  }

  const all = specials.flatMap((target) => sectorsForTarget(state, target));
  if (all.length === 0) {
    state.caseData.lead = null;
    return null;
  }
  let pool = all;
  const full = pool.filter((sector) => sector.full);
  if (full.length > 0) pool = full;
  const clean = pool.filter((sector) => sector.otherSpecial === 0);
  if (clean.length > 0) pool = clean;

  const chosen = pool[randomInt(rng, pool.length)];
  state.caseData.lead = {
    candidates: chosen.candidates,
    target: chosen.target,
    sector: true,
  };
  return state.caseData.lead;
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
 * Bring an older save up to the Lead schema. Missing or stale Leads regenerate
 * for the next unfound evidence or suspect.
 */
export function migrateCase(state, { rng = Math.random } = {}) {
  if (!state?.caseData) return state;
  if (!Array.isArray(state.caseData.found)) state.caseData.found = [];

  // v4 cases predate generated puzzles. They remain playable, but carry no
  // seed/metrics; mark them explicitly rather than pretending they are
  // generated content.
  if (state.caseData.difficulty === undefined) state.caseData.difficulty = 'legacy';
  if (state.caseData.seed === undefined) state.caseData.seed = null;
  if (state.caseData.theme === undefined) state.caseData.theme = null;
  if (state.caseData.metrics === undefined) state.caseData.metrics = null;
  if (state.caseData.puzzle === undefined) state.caseData.puzzle = null;
  // Cases created before the locale field are English by definition.
  state.caseData.locale = normalizeLocale(state.caseData.locale);
  if (typeof state.caseData.description !== 'string' || !state.caseData.description) {
    state.caseData.description =
      themeById(state.caseData.theme)?.description ||
      'Five people, one room, and a version of events that does not quite fit.';
  }
  if (typeof state.caseData.leadEnabled !== 'boolean') {
    state.caseData.leadEnabled = true;
  }
  if (!state.caseData.leadEnabled) state.caseData.lead = null;

  if (!Array.isArray(state.caseData.foundSuspects)) {
    state.caseData.foundSuspects = [];
  }

  // Numbers now count suspects as well as evidence; recompute for old saves.
  if (Array.isArray(state.cells)) computeNumbers(state);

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
    isSpecialCell(targetCell) &&
    !targetCell.revealed &&
    (isSuspectCell(targetCell) || !foundClue(state, targetCell.clue)) &&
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

  if (allSpecialsFound(state)) {
    state.caseData.lead = null;
    return state;
  }

  generateLead(state, rng);
  return state;
}

export function createCase({
  cols,
  rows,
  warrants = START_WARRANTS,
  lead = true,
  rng = null,
  seed = null,
  difficulty = 'mixed',
  templateIndex = null,
  themeIndex = null,
  locale = 'en',
} = {}) {
  if (!Number.isInteger(cols) || cols < 4) throw new Error('cols must be an integer >= 4');
  if (!Number.isInteger(rows) || rows < 4) throw new Error('rows must be an integer >= 4');
  if (!Number.isInteger(warrants) || warrants < 0) {
    throw new Error('warrants must be an integer >= 0');
  }

  // The case language is fixed when the case is created. The UI language may
  // change later, but this case keeps its own text.
  const caseLocale = normalizeLocale(locale);

  // Resolve the case seed once. Without an explicit seed the random stream is
  // sampled exactly once, so content and board placement share one reproducible
  // case identity. Explicit seeds stay deterministic.
  const actualSeed = Number.isInteger(seed)
    ? seed >>> 0
    : Math.floor((rng ? rng() : Math.random()) * 0xffffffff) >>> 0;
  // Placement has its own stream. Without a supplied rng, derive a stable
  // placement stream from the resolved seed.
  const placementRng = rng || createRng((actualSeed ^ 0x51ed270b) >>> 0);
  const selectedTheme = themeIndex === null ? templateIndex : themeIndex;
  const generated = generateCaseData({
    seed: actualSeed,
    rng: placementRng,
    difficulty,
    themeIndex: selectedTheme,
    // Content generation is locale-aware where available; older generators
    // simply ignore the extra option.
    locale: caseLocale,
  });

  const total = cols * rows;
  const cells = Array.from({ length: total }, blankCell);

  const clues = generated.clues.map((clue) => ({
    ...clue,
    constraints: clue.constraints.map((constraint) => ({
      ...constraint,
      ...(constraint.a ? { a: { ...constraint.a } } : {}),
      ...(constraint.b ? { b: { ...constraint.b } } : {}),
    })),
  }));
  const evidencePool = clues.filter((clue) => clue.kind === 'evidence');

  const sceneClue = evidencePool[randomInt(placementRng, evidencePool.length)];
  const remainingEvidence = evidencePool.filter((clue) => clue !== sceneClue);

  const sceneIndex = randomInt(placementRng, total);
  const sceneCell = cells[sceneIndex];
  sceneCell.type = 'scene';
  sceneCell.revealed = true;
  sceneCell.clue = sceneClue;

  const open = Array.from({ length: total }, (_, index) => index).filter(
    (index) => index !== sceneIndex,
  );
  const used = new Set([sceneIndex]);

  function takeSpot(pool) {
    let available = pool.filter((index) => !used.has(index));
    if (available.length === 0) {
      available = open.filter((index) => !used.has(index));
    }
    const index = available[randomInt(placementRng, available.length)];
    used.add(index);
    return index;
  }

  for (const clue of remainingEvidence) {
    const index = takeSpot(open);
    const cell = cells[index];
    cell.type = 'clue';
    cell.clue = clue;
  }

  // Five hidden suspect cells, one per cast member.
  for (const suspect of generated.suspects) {
    const index = takeSpot(open);
    const cell = cells[index];
    cell.type = 'suspect';
    cell.suspect = suspect.name;
  }

  const state = {
    cols,
    rows,
    cells,
    phase: PHASE.PLAYING,
    result: null,
    warrants,
    caseData: {
      title: generated.title,
      description: generated.description,
      locale: caseLocale,
      leadEnabled: lead,
      suspects: generated.suspects.map((suspect) => ({ ...suspect })),
      culprit: generated.culprit,
      categories: generated.categories.map((category) => ({
        ...category,
        values: [...category.values],
      })),
      solution: generated.solution.map((row) => ({ ...row })),
      crime: { ...generated.crime },
      clues,
      deduction: {
        assignments: Object.fromEntries(
          generated.suspects.map((suspect) => [
            suspect.name,
            Object.fromEntries(
              generated.categories.map((category) => [category.key, '']),
            ),
          ]),
        ),
        solved: false,
      },
      found: [sceneClue],
      foundSuspects: [],
      totalClues: clues.length,
      difficulty: generated.difficulty,
      seed: generated.seed,
      theme: generated.theme,
      metrics: generated.metrics,
      puzzle: generated.puzzle,
    },
  };

  computeNumbers(state);
  if (lead) generateLead(state, placementRng);
  else state.caseData.lead = null;
  return state;
}

export function evidenceCount(state) {
  if (!state?.caseData) return 0;
  return state.caseData.found.filter((clue) => clue.kind === 'evidence').length;
}

export function hasAllEvidence(state) {
  return evidenceCount(state) >= EVIDENCE_TARGET;
}

export function suspectCount(state) {
  return Array.isArray(state?.caseData?.foundSuspects)
    ? state.caseData.foundSuspects.length
    : 0;
}

export function hasAllSuspects(state) {
  return suspectCount(state) >= 5;
}

export function allSpecialsFound(state) {
  return hasAllEvidence(state) && hasAllSuspects(state);
}

export function suspectNameAt(state, index) {
  const cell = state?.cells?.[index];
  return cell?.type === 'suspect' ? cell.suspect : null;
}

export function isDeductionSolved(state) {
  return Boolean(state?.caseData?.deduction?.solved);
}

export function setDeductionValue(state, suspectName, categoryKey, value) {
  const deduction = state?.caseData?.deduction;
  const category = state?.caseData?.categories?.find(
    (entry) => entry.key === categoryKey,
  );
  if (!deduction || !category) return false;
  if (value !== '' && !category.values.includes(value)) return false;
  if (!deduction.assignments[suspectName]) return false;
  if (deduction.assignments[suspectName][categoryKey] === value) return false;
  deduction.assignments[suspectName][categoryKey] = value;
  deduction.solved = false;
  return true;
}

export function checkDeduction(state) {
  const deduction = state?.caseData?.deduction;
  if (!deduction) return { solved: false, complete: false };
  const complete = isGridComplete(
    state.caseData.categories,
    state.caseData.suspects.map((suspect) => suspect.name),
    deduction.assignments,
  );
  const solved =
    complete &&
    gridMatchesSolution(
      state.caseData.categories,
      state.caseData.solution,
      state.caseData.suspects.map((suspect) => suspect.name),
      deduction.assignments,
    );
  deduction.solved = solved;
  return { solved, complete };
}

export function crimeCulpritName(state) {
  if (!state?.caseData) return null;
  return crimeCulprit(
    state.caseData.categories,
    state.caseData.solution,
    state.caseData.suspects.map((suspect) => suspect.name),
    state.caseData.crime,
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
function triggerWarrantLoss(state) {
  if (state.phase !== PHASE.PLAYING) return null;
  if (state.warrants > 0) return null;
  if (allSpecialsFound(state)) return null;
  const evidence = evidenceCount(state);
  const suspects = suspectCount(state);
  const suspectTotal = state.caseData?.suspects?.length || 5;
  state.phase = PHASE.LOST;
  state.lossCause = 'warrants';
  state.result = {
    kind: 'lose',
    title: t('result.warrantsTitle'),
    text: t('result.warrantsText', {
      evidence,
      suspects,
      total: EVIDENCE_TARGET,
      suspectTotal,
    }),
    accused: null,
    cause: 'warrants',
    evidence,
    suspects,
  };
  return state.result;
}

export function searchCell(state, index, rng = Math.random) {
  if (!state || state.phase !== PHASE.PLAYING) return { type: 'inactive' };
  const cell = state.cells[index];
  if (!cell) return { type: 'invalid' };
  if (cell.revealed) return { type: 'already-open' };
  if (state.warrants <= 0) {
    const result = triggerWarrantLoss(state);
    if (result) {
      return {
        type: 'lost',
        cause: 'warrants',
        result,
        evidence: evidenceCount(state),
        suspects: suspectCount(state),
      };
    }
    return { type: 'no-warrants' };
  }

  const inLead = Boolean(state.caseData.lead?.candidates?.includes(index));

  state.warrants -= 1;
  cell.revealed = true;
  cell.marked = false;

  if (cell.type === 'suspect') {
    state.caseData.foundSuspects.push(cell.suspect);
    state.warrants += 1;
    generateLead(state, rng);
    return {
      type: 'suspect',
      suspect: cell.suspect,
      suspects: suspectCount(state),
      evidence: evidenceCount(state),
      allSuspects: hasAllSuspects(state),
      allEvidence: hasAllEvidence(state),
      lead: leadSummary(state),
    };
  }

  if (isClueCell(cell)) {
    state.caseData.found.push(cell.clue);
    state.warrants += 1;
    generateLead(state, rng);
    const evidence = evidenceCount(state);
    return {
      type: 'clue',
      clue: cell.clue,
      evidence,
      allEvidence: evidence >= EVIDENCE_TARGET,
      lead: leadSummary(state),
    };
  }

  const removed = inLead ? removeLeadCandidate(state, index) : null;
  const result = triggerWarrantLoss(state);
  return {
    type: result ? 'lost' : 'empty',
    cause: result ? 'warrants' : null,
    result,
    number: cell.number,
    noun: cell.number === 1 ? 'find' : 'finds',
    leadRemoved: removed,
    evidence: evidenceCount(state),
    suspects: suspectCount(state),
    lead: leadSummary(state),
  };
}

export function accuse(state, name) {
  if (!state || state.phase !== PHASE.PLAYING || !state.caseData) {
    return { type: 'inactive' };
  }

  const suspect = state.caseData.suspects.find((item) => item.name === name);
  if (!suspect) return { type: 'invalid' };

  const correct = name === state.caseData.culprit;
  if (correct) {
    state.phase = PHASE.WON;
    state.result = {
      kind: 'win',
      title: t('result.winTitle'),
      text: t('result.winText', { name }),
      accused: name,
    };
  } else {
    state.phase = PHASE.LOST;
    state.result = {
      kind: 'lose',
      title: t('result.loseTitle'),
      text: t('result.loseText', { name, culprit: state.caseData.culprit }),
      accused: name,
    };
  }

  return {
    type: correct ? 'win' : 'lose',
    result: state.result,
  };
}
