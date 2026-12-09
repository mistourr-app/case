/**
 * Seeded logic-grid generator for Closing Argument.
 *
 * Pipeline:
 *   1. pick a content theme and a random Latin world;
 *   2. pick the culprit; the crime fact is that row;
 *   3. collect every true atomic clue (has / not / with / notWith);
 *   4. greedily grow an atomic core until propagation alone solves the grid;
 *   5. minimise the core atom-by-atom so every atom is necessary;
 *   6. group the atoms into exactly six evidence statements.
 *
 * Step 6 is what makes the six-clue board honest. Grouping a 1-minimal atomic
 * core cannot create a redundant clue: removing a group removes at least one
 * necessary atom, so uniqueness always breaks. Conversely, a greedy search
 * over compound clues often lands on four or five strong statements and then
 * cannot reach six without padding. This construction always reaches six when
 * the minimal core has at least six atoms, and rejects the world otherwise.
 *
 * "Necessary" is exact 1-minimality, not a proof of global minimum. Global
 * minimum clue selection is NP-hard; the report discusses the distinction.
 */

import { createRng, randomInt } from './rng.js';
import { CASE_THEMES, themeByIndex, publicCategories } from './themes.js';
import {
  compileModel,
  compileClues,
  createState,
  cloneState,
  propagate,
  filterPermutations,
  applyOp,
  tracePropagation,
  solve,
  isContradiction,
  isSolved,
  stateInfo,
  worldCount,
} from './puzzle.js';
import { renderClue } from './clue-text.js';

export const EVIDENCE_COUNT = 6;
export const TESTIMONY_COUNT = 8;
export const DIFFICULTIES = Object.freeze(['easy', 'medium', 'hard']);

/**
 * Difficulty is a profile, not a clue count:
 *  - allowed clue vocabulary,
 *  - atomic-relation budget (compound clues add cognitive load),
 *  - chain length / propagation waves,
 *  - negative-relation quota,
 *  - maximum group size when packaging atoms into six clues.
 */
export const DIFFICULTY_PROFILES = Object.freeze({
  easy: {
    id: 'easy',
    allowedTypes: ['has', 'with'],
    maxAtomic: 11,
    minAtomic: 6,
    maxNotWith: 0,
    maxNot: 0,
    minNotWith: 0,
    minNot: 0,
    maxChain: 2,
    minChain: 1,
    maxMeanCandidates: 2.6,
    maxGroup: 2,
  },
  medium: {
    id: 'medium',
    allowedTypes: ['has', 'with', 'not', 'notWith'],
    maxAtomic: 14,
    minAtomic: 7,
    maxNotWith: 3,
    maxNot: 2,
    minNotWith: 1,
    minNot: 0,
    maxChain: 3,
    minChain: 2,
    maxMeanCandidates: 2.75,
    maxGroup: 3,
  },
  hard: {
    id: 'hard',
    allowedTypes: ['has', 'with', 'not', 'notWith'],
    maxAtomic: 16,
    minAtomic: 10,
    maxNotWith: 6,
    maxNot: 4,
    minNotWith: 1,
    minNot: 1,
    maxChain: 8,
    minChain: 3,
    maxMeanCandidates: 3.0,
    maxGroup: 3,
  },
});

function shuffle(items, rng) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = randomInt(rng, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function has(suspect, category, value) {
  return { type: 'has', suspect, category, value };
}
function not(suspect, category, value) {
  return { type: 'not', suspect, category, value };
}
function withValue(aCategory, aValue, bCategory, bValue) {
  return {
    type: 'with',
    a: { category: aCategory, value: aValue },
    b: { category: bCategory, value: bValue },
  };
}
function notWith(aCategory, aValue, bCategory, bValue) {
  return {
    type: 'notWith',
    a: { category: aCategory, value: aValue },
    b: { category: bCategory, value: bValue },
  };
}

function randomWorld(theme, rng) {
  const columns = theme.categories.map((category) => shuffle(category.values, rng));
  return theme.suspects.map((_, s) =>
    Object.fromEntries(
      theme.categories.map((category, c) => [category.key, columns[c][s]]),
    ),
  );
}

function clueKey(constraints) {
  return constraints
    .map((constraint) => {
      if (constraint.type === 'has' || constraint.type === 'not') {
        return `${constraint.type}:${constraint.suspect}:${constraint.category}:${constraint.value}`;
      }
      return `${constraint.type}:${constraint.a.category}=${constraint.a.value}:${constraint.b.category}=${constraint.b.value}`;
    })
    .sort()
    .join('|');
}

function crimeHits(crime, constraints) {
  let hits = 0;
  for (const constraint of constraints) {
    const pairs =
      constraint.type === 'has' || constraint.type === 'not'
        ? [{ category: constraint.category, value: constraint.value }]
        : [constraint.a, constraint.b];
    for (const pair of pairs) {
      if (crime[pair.category] === pair.value) hits += 1;
    }
  }
  return hits;
}

function pointsAtCulprit(constraint, culprit) {
  return (
    (constraint.type === 'has' || constraint.type === 'not') &&
    constraint.suspect === culprit
  );
}

function atomAnchors(constraint) {
  const suspects = [];
  const values = [];
  if (constraint.type === 'has' || constraint.type === 'not') {
    suspects.push(constraint.suspect);
    values.push({ category: constraint.category, value: constraint.value });
  } else {
    values.push(constraint.a, constraint.b);
  }
  return { suspects, values };
}

/**
 * Every true atomic clue in the world, minus anything that names the culprit.
 * A `has` or `not` about the culprit would be the forbidden direct pointer;
 * `with`/`notWith` never name a person, only values.
 */
export function buildAtomicPool(theme, solution, culprit) {
  const suspects = theme.suspects.map((suspect) => suspect.name);
  const cats = theme.categories.map((category) => category.key);
  const valueAt = (s, c) => solution[s][cats[c]];
  const crime = solution[theme.suspects.findIndex((suspect) => suspect.name === culprit)];
  const pool = [];
  const seen = new Set();

  function add(constraint) {
    if (pointsAtCulprit(constraint, culprit)) return;
    const key = clueKey([constraint]);
    if (seen.has(key)) return;
    seen.add(key);
    const types = [constraint.type];
    pool.push({
      key,
      shape: 'atom',
      constraints: [constraint],
      type: constraint.type,
      typeSet: new Set(types),
      crimeHits: crimeHits(crime, [constraint]),
      suspectAnchor:
        constraint.type === 'has' || constraint.type === 'not'
          ? constraint.suspect
          : null,
      withAnchor:
        constraint.type === 'with' || constraint.type === 'notWith'
          ? constraint.a.value
          : null,
      anchors: atomAnchors(constraint),
    });
  }

  for (let s = 0; s < suspects.length; s += 1) {
    for (let c = 0; c < cats.length; c += 1) {
      const value = valueAt(s, c);
      add(has(suspects[s], cats[c], value));
      for (const other of theme.categories[c].values) {
        if (other !== value) add(not(suspects[s], cats[c], other));
      }
    }
  }

  for (let c1 = 0; c1 < cats.length; c1 += 1) {
    for (let c2 = c1 + 1; c2 < cats.length; c2 += 1) {
      for (let s = 0; s < suspects.length; s += 1) {
        add(withValue(cats[c1], valueAt(s, c1), cats[c2], valueAt(s, c2)));
      }
      for (const v1 of theme.categories[c1].values) {
        const holder = solution.findIndex((row) => row[cats[c1]] === v1);
        for (const v2 of theme.categories[c2].values) {
          if (solution[holder][cats[c2]] === v2) continue;
          add(notWith(cats[c1], v1, cats[c2], v2));
        }
      }
    }
  }

  return pool;
}

function filterAtomicPool(pool, profile, rng) {
  const allowed = new Set(profile.allowedTypes);
  return shuffle(
    pool.filter((candidate) => allowed.has(candidate.type)),
    rng,
  );
}

function compileCandidate(model, candidate) {
  return {
    ...candidate,
    ops: compileClues(model, [{ constraints: candidate.constraints }]),
  };
}

function applyCandidate(state, model, candidate) {
  const next = cloneState(state);
  propagate(next, model, candidate.ops);
  if (isContradiction(next)) return null;
  return next;
}

/**
 * Cheap first-pass score for greedy ranking: one clue pass plus one
 * AllDifferent closure. Only the best few candidates are then propagated to a
 * fixpoint.
 */
function previewGain(state, model, candidate) {
  const next = cloneState(state);
  for (const op of candidate.ops) {
    applyOp(next, model, op);
    if (next.contradiction) return -1;
  }
  filterPermutations(next, model);
  if (next.contradiction) return -1;
  return stateInfo(state) - stateInfo(next);
}

function scoreCandidate(candidate, gain, usedTypes, anchors) {
  const newTypes = [...candidate.typeSet].filter((type) => !usedTypes.has(type)).length;
  const anchorPenalty = candidate.suspectAnchor
    ? (anchors.get(candidate.suspectAnchor) || 0) * 0.25
    : 0;
  return gain * 100 + newTypes * 0.6 - anchorPenalty;
}

function isUnique(model, clues) {
  const ops = compileClues(model, clues);
  const state = createState(model);
  propagate(state, model, ops);
  if (isContradiction(state)) return false;
  if (isSolved(state)) return true;
  return solve(model, ops, { limit: 2 }).count === 1;
}

function propagationSolves(model, clues) {
  const ops = compileClues(model, clues);
  const state = createState(model);
  propagate(state, model, ops);
  return !isContradiction(state) && isSolved(state);
}

function metricsFor(model, clues) {
  const ops = compileClues(model, clues);
  const trace = tracePropagation(createState(model), model, ops);
  const exact = solve(model, ops, { limit: 2 });
  const types = { has: 0, not: 0, with: 0, notWith: 0 };
  let atomicCount = 0;
  for (const clue of clues) {
    const constraints = Array.isArray(clue) ? clue : clue.constraints;
    for (const constraint of constraints) {
      types[constraint.type] += 1;
      atomicCount += 1;
    }
  }
  const infoFinal = stateInfo(trace.state);
  return {
    clueCount: clues.length,
    atomicCount,
    typeMix: types,
    chainLength: trace.chainLength,
    waves: trace.waves,
    meanCandidates: trace.meanCandidatesWaves,
    finalMeanCandidates: trace.meanCandidates,
    infoInitial: model.n * model.k * model.n,
    infoFinal,
    infoGain: model.n * model.k * model.n - infoFinal,
    propagationSolved: !trace.contradiction && trace.solved,
    branchDepth: exact.branches > 0 ? exact.maxDepth : 0,
    branchCount: exact.branches,
    unique: exact.count === 1,
    solutions: exact.count,
    worldSpace: worldCount(model),
  };
}

function matchesDifficulty(metrics, profile) {
  if (!metrics.unique || metrics.solutions !== 1) return false;
  if (!metrics.propagationSolved) return false;
  if (metrics.branchDepth !== 0) return false;
  if (metrics.clueCount !== EVIDENCE_COUNT) return false;
  if (metrics.atomicCount > profile.maxAtomic) return false;
  if (metrics.atomicCount < profile.minAtomic) return false;
  if (metrics.typeMix.notWith > profile.maxNotWith) return false;
  if (metrics.typeMix.not > profile.maxNot) return false;
  if (metrics.typeMix.notWith < profile.minNotWith) return false;
  if (metrics.typeMix.not < profile.minNot) return false;
  if (metrics.chainLength > profile.maxChain) return false;
  if (metrics.chainLength < profile.minChain) return false;
  if (metrics.meanCandidates > profile.maxMeanCandidates) return false;
  return true;
}

/**
 * Grow an atomic core by information gain, then remove every atom that is not
 * needed for uniqueness. The result is an exact 1-minimal set; a caller may
 * package it into fewer clues, but it cannot drop an atom without losing the
 * unique solution.
 */
function selectAtomicCore(model, pool, rng, profile) {
  let remaining = filterAtomicPool(pool, profile, rng);
  let state = createState(model);
  let chosen = [];
  const usedTypes = new Set();
  const anchors = new Map();

  // Difficulty quotas are seeded before greedy. A later minimisation pass may
  // still prove a seeded atom redundant; that attempt is then rejected, which
  // is the honest outcome. In practice a negative atom that survives the
  // growth stage is load-bearing.
  for (const [type, minimum] of [
    ['notWith', profile.minNotWith || 0],
    ['not', profile.minNot || 0],
  ]) {
    for (let need = 0; need < minimum; need += 1) {
      const options = remaining.filter((candidate) => candidate.type === type);
      if (options.length === 0) break;
      let best = null;
      for (const candidate of options) {
        const gain = previewGain(state, model, candidate);
        if (best === null || gain > best.gain) best = { candidate, gain };
      }
      if (!best) break;
      chosen.push(best.candidate);
      remaining = remaining.filter(
        (candidate) => candidate.key !== best.candidate.key,
      );
      if (best.gain > 0) {
        state = applyCandidate(state, model, best.candidate) || state;
      }
      usedTypes.add(type);
    }
  }

  while (chosen.length < profile.maxAtomic && !isSolved(state)) {
    const info = stateInfo(state);
    const ranked = [];
    for (const candidate of remaining) {
      const gain = previewGain(state, model, candidate);
      if (gain <= 0) continue;
      ranked.push({ candidate, gain });
    }
    ranked.sort((left, right) => right.gain - left.gain);
    let best = null;
    for (const { candidate } of ranked.slice(0, 16)) {
      const next = applyCandidate(state, model, candidate);
      if (!next) continue;
      const gain = info - stateInfo(next);
      if (gain <= 0) continue;
      const score = scoreCandidate(candidate, gain, usedTypes, anchors);
      if (best === null || score > best.score) {
        best = { candidate, next, score };
      }
    }
    if (best === null) break;
    chosen.push(best.candidate);
    state = best.next;
    remaining = remaining.filter(
      (candidate) => candidate.key !== best.candidate.key,
    );
    for (const type of best.candidate.typeSet) usedTypes.add(type);
    if (best.candidate.suspectAnchor) {
      anchors.set(
        best.candidate.suspectAnchor,
        (anchors.get(best.candidate.suspectAnchor) || 0) + 1,
      );
    }
  }

  if (!isSolved(state)) return null;

  // Exact 1-minimality. The removal order is randomised per restart so
  // different cores are explored without sacrificing determinism: the RNG is
  // the puzzle seed's stream.
  let reduced = [...chosen];
  let progress = true;
  while (progress) {
    progress = false;
    for (const atom of shuffle(reduced, rng)) {
      const candidate = reduced.filter((entry) => entry !== atom);
      if (isUnique(model, candidate.map((entry) => entry.constraints))) {
        reduced = candidate;
        progress = true;
        break;
      }
    }
  }

  if (reduced.length < EVIDENCE_COUNT) return null;
  if (reduced.length > profile.maxAtomic) return null;
  if (!propagationSolves(model, reduced.map((entry) => entry.constraints))) return null;

  // Defensive check: the loop above should already guarantee this.
  for (const atom of reduced) {
    const without = reduced
      .filter((entry) => entry !== atom)
      .map((entry) => entry.constraints);
    if (isUnique(model, without)) return null;
  }
  return reduced;
}

function shareValue(left, right) {
  for (const a of left.anchors.values) {
    for (const b of right.anchors.values) {
      if (a.category === b.category && a.value === b.value) return true;
    }
  }
  return false;
}

function sameSuspect(left, right) {
  return left.suspectAnchor && left.suspectAnchor === right.suspectAnchor;
}

/**
 * How naturally two atoms combine into one evidence statement. Higher is
 * better; zero still merges when necessary, producing two short sentences.
 */
function mergeScore(left, right) {
  if (sameSuspect(left, right)) {
    if (left.type === 'has' && right.type === 'not') return 9;
    if (left.type === 'not' && right.type === 'has') return 9;
    return 11;
  }
  if (shareValue(left, right)) {
    if (left.type === 'with' && right.type === 'with') return 12;
    if (left.type === 'with' && right.type === 'notWith') return 8;
    if (left.type === 'notWith' && right.type === 'with') return 8;
    if (left.type === 'has' && right.type === 'with') return 10;
    if (left.type === 'with' && right.type === 'has') return 10;
    return 5;
  }
  if (
    (left.type === 'has' || left.type === 'not') &&
    (right.type === 'with' || right.type === 'notWith')
  ) {
    return 1;
  }
  return 0;
}

/**
 * Merge atoms into exactly six groups. Grouping preserves the constraint set,
 * so uniqueness and 1-minimality survive by construction.
 */
function groupAtoms(atoms, maxGroup) {
  let groups = atoms.map((atom) => [atom]);
  while (groups.length > EVIDENCE_COUNT) {
    let best = null;
    for (let i = 0; i < groups.length; i += 1) {
      for (let j = i + 1; j < groups.length; j += 1) {
        if (groups[i].length + groups[j].length > maxGroup) continue;
        let score = 0;
        for (const left of groups[i]) {
          for (const right of groups[j]) score += mergeScore(left, right);
        }
        // Prefer natural merges, then smaller groups (keeps clues balanced).
        score += 2 / (groups[i].length + groups[j].length);
        if (best === null || score > best.score) {
          best = { i, j, score };
        }
      }
    }
    if (best === null) return null;
    const merged = [...groups[best.i], ...groups[best.j]];
    groups = groups
      .filter((_, index) => index !== best.i && index !== best.j)
      .concat([merged]);
    // Keep a stable order for clue numbering without changing the merge tree.
    groups.sort(
      (left, right) =>
        atoms.indexOf(left[0]) - atoms.indexOf(right[0]),
    );
  }
  return groups;
}

function directCulpritViolation(clues, culprit) {
  for (const clue of clues) {
    for (const constraint of clue.constraints) {
      if (pointsAtCulprit(constraint, culprit)) return true;
    }
    if (clue.crimeHits >= 3) return true;
    if (/\b(culprit|guilty|murderer)\b/i.test(clue.text || '')) return true;
    if (clue.text && clue.text.includes(culprit)) return true;
  }
  return false;
}

function chooseTestimony(theme, solution, culprit, evidenceClues, rng) {
  const cats = theme.categories.map((category) => category.key);
  const suspects = theme.suspects.map((suspect) => suspect.name);
  const used = new Set();
  for (const clue of evidenceClues) {
    for (const constraint of clue.constraints) used.add(clueKey([constraint]));
  }

  const negatives = [];
  const exclusions = [];
  for (let s = 0; s < suspects.length; s += 1) {
    if (suspects[s] === culprit) continue;
    for (let c = 0; c < cats.length; c += 1) {
      for (const value of theme.categories[c].values) {
        if (value === solution[s][cats[c]]) continue;
        const constraint = not(suspects[s], cats[c], value);
        if (used.has(clueKey([constraint]))) continue;
        negatives.push(constraint);
      }
    }
  }
  for (let c1 = 0; c1 < cats.length; c1 += 1) {
    for (let c2 = c1 + 1; c2 < cats.length; c2 += 1) {
      for (const v1 of theme.categories[c1].values) {
        const holder = solution.findIndex((row) => row[cats[c1]] === v1);
        for (const v2 of theme.categories[c2].values) {
          if (solution[holder][cats[c2]] === v2) continue;
          const constraint = notWith(cats[c1], v1, cats[c2], v2);
          if (used.has(clueKey([constraint]))) continue;
          exclusions.push(constraint);
        }
      }
    }
  }

  const chosen = [];
  for (const constraint of shuffle(negatives, rng).slice(0, 5)) chosen.push(constraint);
  for (const constraint of shuffle(exclusions, rng).slice(0, 3)) chosen.push(constraint);
  if (chosen.length < TESTIMONY_COUNT) {
    const extra = shuffle([...negatives, ...exclusions], rng);
    for (const constraint of extra) {
      if (chosen.length >= TESTIMONY_COUNT) break;
      if (chosen.some((entry) => clueKey([entry]) === clueKey([constraint]))) continue;
      chosen.push(constraint);
    }
  }
  return chosen.slice(0, TESTIMONY_COUNT);
}

function chooseDifficulty(seed, requested) {
  if (requested && DIFFICULTIES.includes(requested)) return requested;
  const rng = createRng((seed ^ 0x9e3779b9) >>> 0);
  const roll = rng();
  if (roll < 0.3) return 'easy';
  if (roll < 0.75) return 'medium';
  return 'hard';
}

/**
 * Generate one puzzle. `seed` is the public reproducibility key; `rng` is
 * accepted for compatibility with the rest of the game engine and is used
 * only to derive a seed when none is supplied.
 */
export function generatePuzzle({
  seed = 1,
  difficulty = 'mixed',
  themeIndex = null,
  evidenceCount = EVIDENCE_COUNT,
  maxWorlds = 240,
  restarts = 4,
  rng = null,
} = {}) {
  if (evidenceCount !== EVIDENCE_COUNT) {
    throw new Error(`Closing Argument requires exactly ${EVIDENCE_COUNT} evidence clues`);
  }
  const actualSeed = Number.isInteger(seed)
    ? seed >>> 0
    : Math.floor((rng ? rng() : Math.random()) * 0xffffffff) >>> 0;
  const pickRng = createRng(actualSeed ^ 0x85ebca6b);
  const theme =
    themeIndex === null
      ? CASE_THEMES[randomInt(pickRng, CASE_THEMES.length)]
      : themeByIndex(themeIndex);
  if (!theme) throw new Error(`unknown theme index: ${themeIndex}`);
  const profile = DIFFICULTY_PROFILES[chooseDifficulty(actualSeed, difficulty)];
  const worldRng = createRng(actualSeed);

  for (let worldAttempt = 0; worldAttempt < maxWorlds; worldAttempt += 1) {
    const solution = randomWorld(theme, worldRng);
    const culprit =
      theme.suspects[randomInt(worldRng, theme.suspects.length)].name;
    const model = compileModel(theme.categories, theme.suspects, solution);
    const crime = solution[theme.suspects.findIndex((suspect) => suspect.name === culprit)];
    const pool = buildAtomicPool(theme, solution, culprit).map((candidate) =>
      compileCandidate(model, candidate),
    );

    for (let restart = 0; restart < restarts; restart += 1) {
      const core = selectAtomicCore(model, pool, worldRng, profile);
      if (!core) continue;

      const groups = groupAtoms(core, profile.maxGroup);
      if (!groups) continue;

      const evidence = groups.map((group, index) => {
        const constraints = group.flatMap((atom) => atom.constraints);
        return {
          id: `e${index + 1}`,
          kind: 'evidence',
          number: index + 1,
          text: renderClue(theme, constraints),
          constraints,
          crimeHits: crimeHits(crime, constraints),
        };
      });
      if (directCulpritViolation(evidence, culprit)) continue;

      const metrics = metricsFor(model, evidence.map((clue) => clue.constraints));
      if (!matchesDifficulty(metrics, profile)) continue;

      const testimonyConstraints = chooseTestimony(
        theme,
        solution,
        culprit,
        evidence,
        worldRng,
      );
      if (testimonyConstraints.length !== TESTIMONY_COUNT) continue;
      const testimony = testimonyConstraints.map((constraints, index) => ({
        id: `t${index + 1}`,
        kind: 'testimony',
        number: index + 1,
        text: renderClue(theme, [constraints]),
        constraints: [constraints],
      }));

      return {
        seed: actualSeed,
        difficulty: profile.id,
        theme: theme.id,
        title: theme.titles[randomInt(worldRng, theme.titles.length)],
        suspects: theme.suspects.map((suspect) => ({ ...suspect })),
        categories: publicCategories(theme),
        solution,
        culprit,
        crime,
        evidence,
        testimony,
        metrics,
        attempts: worldAttempt + 1,
      };
    }
  }

  throw new Error(
    `could not generate a ${profile.id} puzzle for seed ${actualSeed} in ${maxWorlds} worlds`,
  );
}

/** Bridge to the game's persisted `caseData` shape. */
export function generateCaseData(options = {}) {
  const puzzle = generatePuzzle(options);
  return {
    title: puzzle.title,
    suspects: puzzle.suspects,
    culprit: puzzle.culprit,
    categories: puzzle.categories,
    solution: puzzle.solution,
    crime: puzzle.crime,
    clues: [...puzzle.evidence, ...puzzle.testimony],
    difficulty: puzzle.difficulty,
    seed: puzzle.seed,
    theme: puzzle.theme,
    metrics: puzzle.metrics,
    puzzle: {
      difficulty: puzzle.difficulty,
      seed: puzzle.seed,
      theme: puzzle.theme,
      metrics: puzzle.metrics,
      attempts: puzzle.attempts,
    },
  };
}

export { renderClue };
