/**
 * Pure 5×3 logic-grid solver and deduction checks.
 *
 * A grid is five suspect rows and three categories. Within each category every
 * value is used exactly once (Latin columns). Constraints use the clue schema:
 * has / not / with / notWith.
 */

function constraintHolds(row, constraint) {
  if (constraint.type === 'has' || constraint.type === 'not') {
    const value = row[constraint.category];
    return constraint.type === 'has'
      ? value === constraint.value
      : value !== constraint.value;
  }

  const a = constraint.a;
  const b = constraint.b;
  if (constraint.type === 'with') {
    return (row[a.category] === a.value) === (row[b.category] === b.value);
  }
  if (constraint.type === 'notWith') {
    return !(row[a.category] === a.value && row[b.category] === b.value);
  }
  return true;
}

/**
 * Solve the grid from constraints. Returns at most `limit` solutions, each an
 * array of rows aligned with the suspects and keyed by category key.
 */
export function solveDeduction(categories, suspects, constraints, { limit = 2 } = {}) {
  const rows = [];
  const solutions = [];
  const used = categories.map(() => new Set());
  const constraintsBySuspect = new Map();

  for (const constraint of constraints) {
    if (constraint.suspect) {
      if (!constraintsBySuspect.has(constraint.suspect)) {
        constraintsBySuspect.set(constraint.suspect, []);
      }
      constraintsBySuspect.get(constraint.suspect).push(constraint);
    }
  }

  function rowIsValid(name, row) {
    const local = constraintsBySuspect.get(name) || [];
    for (const constraint of local) {
      if (!constraintHolds(row, constraint)) return false;
    }
    for (const constraint of constraints) {
      if (!constraint.suspect && !constraintHolds(row, constraint)) return false;
    }
    return true;
  }

  function finishRow(name, row) {
    if (!rowIsValid(name, row)) return;
    rows.push(row);
    if (rows.length === suspects.length) {
      solutions.push(rows.map((entry) => ({ ...entry })));
    } else {
      assignRow(rows.length);
    }
    rows.pop();
  }

  function assignValues(name, row, categoryIndex) {
    if (solutions.length >= limit) return;
    if (categoryIndex === categories.length) {
      finishRow(name, row);
      return;
    }
    const category = categories[categoryIndex];
    for (const value of category.values) {
      if (used[categoryIndex].has(value)) continue;
      used[categoryIndex].add(value);
      row[category.key] = value;
      assignValues(name, row, categoryIndex + 1);
      delete row[category.key];
      used[categoryIndex].delete(value);
      if (solutions.length >= limit) break;
    }
  }

  function assignRow(rowIndex) {
    if (solutions.length >= limit) return;
    if (rowIndex === suspects.length) {
      solutions.push(rows.map((entry) => ({ ...entry })));
      return;
    }
    assignValues(suspects[rowIndex], {}, 0);
  }

  assignRow(0);
  return solutions;
}

export function isGridComplete(categories, suspects, assignments) {
  for (const name of suspects) {
    const row = assignments?.[name];
    if (!row) return false;
    for (const category of categories) {
      if (!category.values.includes(row[category.key])) return false;
    }
  }
  return true;
}

export function gridMatchesSolution(
  categories,
  solution,
  suspects,
  assignments,
) {
  if (!isGridComplete(categories, suspects, assignments)) return false;
  return suspects.every((name, index) => {
    const row = assignments[name];
    return categories.every(
      (category) => row[category.key] === solution[index]?.[category.key],
    );
  });
}

export function crimeCulprit(categories, solution, suspects, crime) {
  const matches = suspects.filter((name, index) =>
    categories.every(
      (category) => solution[index]?.[category.key] === crime[category.key],
    ),
  );
  return matches.length === 1 ? matches[0] : null;
}
