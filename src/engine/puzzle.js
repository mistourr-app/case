/**
 * Logic-grid core for Closing Argument.
 *
 * A puzzle is a 5×3 Latin grid: every category is a permutation of its five
 * values across the suspects. Clues are predicates over a world; the solver
 * keeps per-cell candidate bitmasks plus the exact set of still-possible
 * permutations for each category.
 *
 * The permutation set is important. Naked/hidden singles alone are sound but
 * incomplete for AllDifferent; on a 5-value category the exact set is only
 * 120 permutations, so filtering it is both cheap and a full generalised arc
 * consistency check. Clue propagation is therefore stronger than the rules in
 * the original spec, without giving up soundness.
 */

export const CLUE_TYPES = Object.freeze(['has', 'not', 'with', 'notWith']);

const permutationCache = new Map();

/** All permutations of 0..n-1 as arrays of value indices. */
export function permutationsFor(n) {
  if (permutationCache.has(n)) return permutationCache.get(n);
  const out = [];
  const values = Array.from({ length: n }, (_, index) => index);
  function walk(prefix, rest) {
    if (rest.length === 0) {
      out.push(prefix);
      return;
    }
    for (let i = 0; i < rest.length; i += 1) {
      walk(
        [...prefix, rest[i]],
        rest.slice(0, i).concat(rest.slice(i + 1)),
      );
    }
  }
  walk([], values);
  permutationCache.set(n, out);
  return out;
}

function bit(valueIndex) {
  return 1 << valueIndex;
}

function popcount(mask) {
  let count = 0;
  let value = mask;
  while (value) {
    value &= value - 1;
    count += 1;
  }
  return count;
}

function lowestBit(mask) {
  return mask & -mask;
}

function bitIndex(mask) {
  return Math.log2(mask) | 0;
}

/**
 * Compile string-keyed categories/solution into an integer model. The model is
 * immutable and shared by every state clone.
 */
export function compileModel(categories, suspects, solution) {
  const suspectNames = suspects.map((suspect) =>
    typeof suspect === 'string' ? suspect : suspect.name,
  );
  const n = suspectNames.length;
  const k = categories.length;
  const catIndex = new Map();
  const valueIndex = [];
  const valueLabels = [];
  const categoryKeys = [];

  categories.forEach((category, c) => {
    catIndex.set(category.key, c);
    categoryKeys.push(category.key);
    const map = new Map();
    category.values.forEach((value, v) => {
      map.set(value, v);
    });
    valueIndex.push(map);
    valueLabels.push([...category.values]);
  });

  const world = categories.map(() => Array(n).fill(-1));
  for (let s = 0; s < n; s += 1) {
    for (let c = 0; c < k; c += 1) {
      const value = solution[s]?.[categoryKeys[c]];
      const v = valueIndex[c].get(value);
      if (v === undefined) {
        throw new Error(
          `solution row ${s} has no valid value for category ${categoryKeys[c]}`,
        );
      }
      world[c][s] = v;
    }
  }

  // Validate each category is a permutation. Catching this at compile time
  // keeps later solver failures from being mistaken for clue contradictions.
  for (let c = 0; c < k; c += 1) {
    const seen = new Set(world[c]);
    if (seen.size !== n || [...seen].some((v) => v < 0 || v >= n)) {
      throw new Error(`category ${categoryKeys[c]} is not a permutation`);
    }
  }

  return {
    n,
    k,
    categories,
    suspects: suspectNames,
    categoryKeys,
    catIndex,
    valueIndex,
    valueLabels,
    world,
    permutations: categories.map(() => permutationsFor(n)),
    allMask: (1 << n) - 1,
  };
}

export function solutionFromWorld(model) {
  return model.suspects.map((_, s) =>
    Object.fromEntries(
      model.categoryKeys.map((key, c) => [key, model.valueLabels[c][model.world[c][s]]]),
    ),
  );
}

/** Internal initial state: every cell can hold any value. */
export function createState(model) {
  return {
    domains: model.categories.map(() => Array(model.n).fill(model.allMask)),
    perms: model.categories.map((_, c) => model.permutations[c]),
    contradiction: false,
  };
}

export function cloneState(state) {
  return {
    domains: state.domains.map((row) => [...row]),
    perms: state.perms.map((list) => [...list]),
    contradiction: state.contradiction,
  };
}

export function isContradiction(state) {
  if (state.contradiction) return true;
  for (const row of state.domains) {
    for (const mask of row) {
      if (mask === 0) return true;
    }
  }
  return false;
}

export function isSolved(state) {
  if (isContradiction(state)) return false;
  return state.domains.every((row) => row.every((mask) => popcount(mask) === 1));
}

export function stateInfo(state) {
  let total = 0;
  for (const row of state.domains) {
    for (const mask of row) total += popcount(mask);
  }
  return total;
}

export function meanCandidates(state) {
  let total = 0;
  let count = 0;
  for (const row of state.domains) {
    for (const mask of row) {
      total += popcount(mask);
      count += 1;
    }
  }
  return count === 0 ? 0 : total / count;
}

export function decodeState(state, model) {
  if (!isSolved(state)) return null;
  return model.suspects.map((_, s) =>
    Object.fromEntries(
      model.categoryKeys.map((key, c) => {
        const mask = state.domains[c][s];
        return [key, model.valueLabels[c][bitIndex(mask)]];
      }),
    ),
  );
}

/**
 * Exact AllDifferent closure. Keep only category permutations compatible with
 * every cell domain; then rebuild domains from the survivors. This is full GAC
 * for the permutation constraint (Régin's result specialised to n ≤ 5).
 */
export function filterPermutations(state, model) {
  if (state.contradiction) return false;
  let changed = false;

  for (let c = 0; c < model.k; c += 1) {
    const valid = [];
    for (const permutation of state.perms[c]) {
      let ok = true;
      for (let s = 0; s < model.n; s += 1) {
        if (!(state.domains[c][s] & bit(permutation[s]))) {
          ok = false;
          break;
        }
      }
      if (ok) valid.push(permutation);
    }

    if (valid.length === 0) {
      state.perms[c] = [];
      state.contradiction = true;
      return true;
    }

    if (valid.length !== state.perms[c].length) {
      changed = true;
      state.perms[c] = valid;
      const next = Array(model.n).fill(0);
      for (const permutation of valid) {
        for (let s = 0; s < model.n; s += 1) {
          next[s] |= bit(permutation[s]);
        }
      }
      for (let s = 0; s < model.n; s += 1) {
        if (state.domains[c][s] !== next[s]) {
          state.domains[c][s] = next[s];
          changed = true;
        }
      }
      if (next.some((mask) => mask === 0)) {
        state.contradiction = true;
        return true;
      }
    }
  }

  return changed;
}

/** Suspects that could still hold value v in category c, as a bitmask. */
function holders(state, c, v) {
  let mask = 0;
  const valueBit = bit(v);
  for (let s = 0; s < state.domains[c].length; s += 1) {
    if (state.domains[c][s] & valueBit) mask |= 1 << s;
  }
  return mask;
}

function removeValue(state, c, s, v) {
  const next = state.domains[c][s] & ~bit(v);
  if (next === state.domains[c][s]) return false;
  state.domains[c][s] = next;
  if (next === 0) state.contradiction = true;
  return true;
}

function assignValue(state, c, s, v) {
  const next = state.domains[c][s] & bit(v);
  if (next === state.domains[c][s]) return false;
  state.domains[c][s] = next;
  if (next === 0) state.contradiction = true;
  return true;
}

/**
 * Compile public clue objects into integer ops. A clue may carry several
 * constraints; each op records which clue it came from so metrics can report
 * which clue fired first.
 */
export function compileClues(model, clues) {
  const ops = [];
  clues.forEach((clue, clueIndex) => {
    const constraints = Array.isArray(clue)
      ? clue
      : Array.isArray(clue.constraints)
        ? clue.constraints
        : [clue];
    for (const constraint of constraints) {
      ops.push(compileConstraint(model, constraint, clueIndex));
    }
  });
  return ops;
}

function compileConstraint(model, constraint, clueIndex) {
  switch (constraint.type) {
    case 'has':
    case 'not': {
      const c = model.catIndex.get(constraint.category);
      const v = model.valueIndex[c]?.get(constraint.value);
      const s = model.suspects.indexOf(constraint.suspect);
      if (c === undefined || v === undefined || s < 0) {
        throw new Error(`bad ${constraint.type} constraint`);
      }
      return { type: constraint.type, clueIndex, c, v, s };
    }
    case 'with':
    case 'notWith': {
      const c1 = model.catIndex.get(constraint.a.category);
      const v1 = model.valueIndex[c1]?.get(constraint.a.value);
      const c2 = model.catIndex.get(constraint.b.category);
      const v2 = model.valueIndex[c2]?.get(constraint.b.value);
      if (c1 === undefined || c2 === undefined || v1 === undefined || v2 === undefined) {
        throw new Error(`bad ${constraint.type} constraint`);
      }
      return { type: constraint.type, clueIndex, c1, v1, c2, v2 };
    }
    default:
      throw new Error(`unknown clue type: ${constraint.type}`);
  }
}

/** Apply one compiled clue op. Returns true when a candidate was removed. */
export function applyOp(state, model, op) {
  if (state.contradiction) return false;
  switch (op.type) {
    case 'has':
      return assignValue(state, op.c, op.s, op.v);
    case 'not':
      return removeValue(state, op.c, op.s, op.v);
    case 'with': {
      if (op.c1 === op.c2) {
        if (op.v1 === op.v2) return false;
        state.contradiction = true;
        return true;
      }
      const h1 = holders(state, op.c1, op.v1);
      const h2 = holders(state, op.c2, op.v2);
      let changed = false;

      // The holder of v1 and the holder of v2 must be the same person.
      let only1 = h1 & ~h2;
      while (only1) {
        const s = bitIndex(lowestBit(only1));
        changed = removeValue(state, op.c1, s, op.v1) || changed;
        only1 &= only1 - 1;
      }
      let only2 = h2 & ~h1;
      while (only2) {
        const s = bitIndex(lowestBit(only2));
        changed = removeValue(state, op.c2, s, op.v2) || changed;
        only2 &= only2 - 1;
      }
      if ((h1 & h2) === 0) state.contradiction = true;
      return changed || state.contradiction;
    }
    case 'notWith': {
      if (op.c1 === op.c2) {
        if (op.v1 === op.v2) {
          state.contradiction = true;
          return true;
        }
        return false;
      }
      const h1 = holders(state, op.c1, op.v1);
      const h2 = holders(state, op.c2, op.v2);
      let changed = false;

      // Sound only when one side is already forced to a single holder. A mere
      // candidate is not enough: the other value could still be held by a
      // different person in the same row.
      if (popcount(h1) === 1) {
        const s = bitIndex(h1);
        changed = removeValue(state, op.c2, s, op.v2) || changed;
      }
      if (popcount(h2) === 1) {
        const s = bitIndex(h2);
        changed = removeValue(state, op.c1, s, op.v1) || changed;
      }
      if (h1 === h2 && popcount(h1) === 1) state.contradiction = true;
      return changed || state.contradiction;
    }
    default:
      throw new Error(`unknown op type: ${op.type}`);
  }
}

/** Propagate every clue and the AllDifferent closure to a fixpoint. */
export function propagate(state, model, ops) {
  if (isContradiction(state)) {
    state.contradiction = true;
    return state;
  }
  let guard = 0;
  while (true) {
    let changed = false;
    for (const op of ops) {
      changed = applyOp(state, model, op) || changed;
      if (state.contradiction) return state;
    }
    changed = filterPermutations(state, model) || changed;
    if (state.contradiction || !changed) return state;
    guard += 1;
    if (guard > 1000) throw new Error('propagation did not reach a fixpoint');
  }
}

/**
 * Propagation trace for difficulty. Waves are complete passes over every clue
 * followed by the AllDifferent closure. `chainLength` is the latest wave in
 * which a clue produced its first deduction, i.e. how many rounds of "use
 * everything learned so far" the puzzle needs. This is deliberately a
 * wave-based lower bound on the human chain, not the number of branch nodes.
 */
export function tracePropagation(state, model, ops, { maxWaves = 1000 } = {}) {
  const work = cloneState(state);
  const clueCount = ops.reduce((max, op) => Math.max(max, op.clueIndex + 1), 0);
  const firstFireWave = Array(clueCount).fill(0);
  const fireCount = Array(clueCount).fill(0);
  const samples = [meanCandidates(work)];
  let wave = 0;
  let productiveWaves = 0;

  if (!isContradiction(work) && !isSolved(work)) {
    while (wave < maxWaves) {
      wave += 1;
      let changed = false;
      const fired = new Set();
      for (const op of ops) {
        const did = applyOp(work, model, op);
        if (did) {
          changed = true;
          fired.add(op.clueIndex);
        }
        if (work.contradiction) break;
      }
      if (!work.contradiction) {
        changed = filterPermutations(work, model) || changed;
      }
      if (fired.size > 0) productiveWaves += 1;
      for (const clueIndex of fired) {
        fireCount[clueIndex] += 1;
        if (firstFireWave[clueIndex] === 0) firstFireWave[clueIndex] = wave;
      }
      samples.push(meanCandidates(work));
      if (work.contradiction || !changed) break;
      if (isSolved(work)) break;
    }
  }

  const firedWaves = firstFireWave.filter((value) => value > 0);
  const chainLength = firedWaves.length === 0 ? 0 : Math.max(...firedWaves);
  return {
    state: work,
    contradiction: isContradiction(work),
    solved: isSolved(work),
    waves: productiveWaves,
    chainLength,
    firstFireWave,
    fireCount,
    productiveClues: firedWaves.length,
    // Final ambiguity: 1.0 means every cell is fixed. The wave average is
    // kept separately because it includes the deliberately wide start state.
    meanCandidates: stateInfo(work) / (model.n * model.k),
    meanCandidatesWaves:
      samples.reduce((sum, value) => sum + value, 0) / samples.length,
  };
}

/**
 * Exact solver with backtracking on the most-constrained cell. `limit=2` is
 * the uniqueness probe: stop as soon as a second world is found.
 */
export function solve(model, cluesOrOps, { limit = 2, initial = null } = {}) {
  const ops = cluesOrOps.every?.((entry) => entry && entry.clueIndex !== undefined)
    ? cluesOrOps
    : compileClues(model, cluesOrOps);
  const solutions = [];
  let nodes = 0;
  let branches = 0;
  let maxDepth = 0;
  let firstBranchDepth = null;
  let propagatedSolved = false;

  function dfs(state, depth) {
    nodes += 1;
    propagate(state, model, ops);
    if (isContradiction(state)) return 0;

    if (isSolved(state)) {
      if (depth === 0) propagatedSolved = true;
      const solution = decodeState(state, model);
      solutions.push(solution);
      return 1;
    }

    // `propagate` already ran; reaching this point means propagation alone
    // stalled and the solver needs a branch.
    let best = null;
    for (let c = 0; c < model.k; c += 1) {
      for (let s = 0; s < model.n; s += 1) {
        const mask = state.domains[c][s];
        const count = popcount(mask);
        if (count <= 1) continue;
        if (best === null || count < best.count) {
          best = { c, s, mask, count };
        }
      }
    }
    if (best === null) return 0; // defensive: perms are inconsistent

    branches += 1;
    maxDepth = Math.max(maxDepth, depth + 1);
    if (firstBranchDepth === null) firstBranchDepth = depth + 1;

    let found = 0;
    let rest = best.mask;
    while (rest) {
      const valueBit = lowestBit(rest);
      rest &= rest - 1;
      const child = cloneState(state);
      child.domains[best.c][best.s] = valueBit;
      found = Math.min(limit, found + dfs(child, depth + 1));
      if (found >= limit) break;
    }
    return found;
  }

  const count = dfs(initial ? cloneState(initial) : createState(model), 0);
  return {
    count,
    solutions,
    nodes,
    branches,
    maxDepth,
    firstBranchDepth,
    propagatedSolved,
  };
}

/**
 * Brute-force oracle: enumerate every world allowed by the constraints. Used
 * by tests on small grids and by the uniqueness cross-check.
 */
export function bruteForce(model, cluesOrOps, { limit = Infinity } = {}) {
  const ops = cluesOrOps.every?.((entry) => entry && entry.clueIndex !== undefined)
    ? cluesOrOps
    : compileClues(model, cluesOrOps);
  const solutions = [];
  const world = model.categories.map(() => Array(model.n).fill(-1));

  function holds(op) {
    switch (op.type) {
      case 'has':
        return world[op.c][op.s] === op.v;
      case 'not':
        return world[op.c][op.s] !== op.v;
      case 'with': {
        const s = world[op.c1].indexOf(op.v1);
        return s >= 0 && world[op.c2][s] === op.v2;
      }
      case 'notWith': {
        const s = world[op.c1].indexOf(op.v1);
        return s < 0 || world[op.c2][s] !== op.v2;
      }
      default:
        return false;
    }
  }

  function place(c) {
    if (solutions.length >= limit) return;
    if (c === model.k) {
      if (ops.every(holds)) {
        solutions.push(
          model.suspects.map((_, s) =>
            Object.fromEntries(
              model.categoryKeys.map((key, index) => [
                key,
                model.valueLabels[index][world[index][s]],
              ]),
            ),
          ),
        );
      }
      return;
    }
    for (const permutation of model.permutations[c]) {
      for (let s = 0; s < model.n; s += 1) world[c][s] = permutation[s];
      place(c + 1);
      if (solutions.length >= limit) return;
    }
  }

  place(0);
  return solutions;
}

/** Number of worlds; useful for tests and for logging search-space size. */
export function worldCount(model) {
  return model.permutations.reduce(
    (total, perms) => total * perms.length,
    1,
  );
}

/* ------------------------------------------------------------------ mode B --- */

/**
 * `allowed` is one bitmask per category: the attributes the culprit may have.
 * A suspect is a possible culprit when, in some grid world consistent with the
 * clues, their row lies inside every allowed set.
 */
export function possibleCulprits(model, culprits, allowed) {
  let mask = 0;
  for (let s = 0; s < model.n; s += 1) {
    let possible = true;
    for (let c = 0; c < model.k; c += 1) {
      if ((culprits.domains[c][s] & allowed[c]) === 0) {
        possible = false;
        break;
      }
    }
    if (possible) mask |= 1 << s;
  }
  return mask;
}

/**
 * Mode-B propagation. The profile is kept separate from the grid: removing a
 * forbidden value from every suspect's cells is unsound, because the value can
 * still be held by an innocent. Only after the culprit is a singleton may the
 * profile restrict that row's cells.
 */
export function propagateModeB(state, model, ops, allowed) {
  if (isContradiction(state)) {
    state.contradiction = true;
    return state;
  }
  let guard = 0;
  while (true) {
    let changed = false;
    for (const op of ops) {
      changed = applyOp(state, model, op) || changed;
      if (state.contradiction) return state;
    }
    changed = filterPermutations(state, model) || changed;
    if (state.contradiction) return state;

    const guilty = possibleCulprits(model, state, allowed);
    if (guilty === 0) {
      state.contradiction = true;
      return state;
    }
    if ((guilty & (guilty - 1)) === 0) {
      const s = bitIndex(guilty);
      for (let c = 0; c < model.k; c += 1) {
        const next = state.domains[c][s] & allowed[c];
        if (next !== state.domains[c][s]) {
          state.domains[c][s] = next;
          changed = true;
        }
        if (next === 0) {
          state.contradiction = true;
          return state;
        }
      }
      changed = filterPermutations(state, model) || changed;
    }

    if (!changed) return state;
    guard += 1;
    if (guard > 1000) throw new Error('mode-B propagation did not converge');
  }
}

/** Bitmask of allowed values from a list of (category, value) pairs. */
export function profileFromPairs(model, pairs) {
  const allowed = model.categories.map(() => 0);
  for (const { category, value } of pairs) {
    const c = model.catIndex.get(category);
    const v = model.valueIndex[c]?.get(value);
    if (c === undefined || v === undefined) throw new Error('bad profile pair');
    allowed[c] |= bit(v);
  }
  return allowed;
}

/** All suspects matching the profile in one concrete solution. */
export function culpritsInSolution(model, solution, allowed) {
  const names = [];
  for (let s = 0; s < model.n; s += 1) {
    let match = true;
    for (let c = 0; c < model.k; c += 1) {
      const v = model.valueIndex[c].get(solution[s][model.categoryKeys[c]]);
      if ((allowed[c] & bit(v)) === 0) {
        match = false;
        break;
      }
    }
    if (match) names.push(model.suspects[s]);
  }
  return names;
}

/**
 * Exact mode-B answer: distinct possible culprits over every grid world that
 * satisfies the clues. Returns the culprit names and the number of worlds
 * inspected (capped for diagnostics).
 */
export function solveCulprits(model, cluesOrOps, allowed, { limit = Infinity } = {}) {
  const worlds = bruteForce(model, cluesOrOps, { limit });
  const culprits = new Set();
  for (const solution of worlds) {
    for (const name of culpritsInSolution(model, solution, allowed)) {
      culprits.add(name);
    }
  }
  return { culprits: [...culprits], worlds: worlds.length };
}
