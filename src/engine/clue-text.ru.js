/**
 * Russian natural-language rendering for structured clues.
 *
 * The English renderer in `clue-text.js` is role-driven; this module keeps the
 * same contract (a theme plus one to three constraints) but composes Russian
 * sentences from the grammatical forms stored in the Russian content bank.
 *
 * Agreement rules used here:
 *   - past-tense verbs after a suspect agree with the suspect's gender
 *     ("Анна держала", "Иван держал");
 *   - short passive participles after an object agree with the object's gender
 *     ("чайник протёрт", "чашка протёрта", "пальто протёрто");
 *   - place statements use the stored locative phrase ("в кабинете",
 *     "на террасе"), so no preposition is guessed at render time;
 *   - impersonal plural is used where no subject exists ("в кухне протирали").
 *
 * The renderer never receives the culprit and has no "guilty" branch.
 */

const BE = { m: 'был', f: 'была', n: 'было', pl: 'были' };
const SEEN = { m: 'замечен', f: 'замечена', n: 'замечено', pl: 'замечены' };

function pick(table, gender) {
  return (table && (table[gender] || table.m)) || '';
}

function capFirst(text) {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean ? `${clean.charAt(0).toUpperCase()}${clean.slice(1)}` : clean;
}

function categoryOf(theme, key) {
  return theme.categories.find((category) => category.key === key);
}

function roleOf(theme, key) {
  return categoryOf(theme, key)?.role || 'item';
}

function formOf(theme, key, value) {
  return categoryOf(theme, key)?.lex?.[value] || {};
}

function itemOf(theme, key, value) {
  const form = formOf(theme, key, value);
  return {
    nom: form.nom || value,
    acc: form.acc || form.nom || value,
    gen: form.gen || form.nom || value,
    gender: form.gender || 'm',
  };
}

function placeOf(theme, key, value) {
  const form = formOf(theme, key, value);
  return {
    nom: form.nom || value,
    loc: form.loc || `в ${form.nom || value}`,
    gen: form.gen || form.nom || value,
    gender: form.gender || 'm',
  };
}

function actionOf(theme, key, value) {
  const form = formOf(theme, key, value);
  return {
    inf: form.inf || value,
    past: form.past || { m: value, f: value, n: value, pl: value },
    part: form.part || { m: value, f: value, n: value, pl: value },
    imp: form.imp || (form.past ? form.past.pl : value),
  };
}

function itemVerbOf(theme, gender) {
  const verb = theme.itemVerb || {};
  return verb[gender] || verb.m || verb.past || 'держал';
}

function suspectGender(theme, name) {
  return (theme.genderOf && theme.genderOf[name]) || 'm';
}

function itemNom(theme, key, value) {
  return itemOf(theme, key, value).nom;
}

function itemAcc(theme, key, value) {
  return itemOf(theme, key, value).acc;
}

function itemGender(theme, key, value) {
  return itemOf(theme, key, value).gender;
}

function placeLoc(theme, key, value) {
  return placeOf(theme, key, value).loc;
}

function placeNom(theme, key, value) {
  return placeOf(theme, key, value).nom;
}

function placeGender(theme, key, value) {
  return placeOf(theme, key, value).gender;
}

function timePhrase(value) {
  return `в ${value}`;
}

function actionPast(theme, key, value, gender) {
  return pick(actionOf(theme, key, value).past, gender);
}

function actionPart(theme, key, value, gender) {
  return pick(actionOf(theme, key, value).part, gender);
}

function actionImp(theme, key, value) {
  return actionOf(theme, key, value).imp;
}

function beFor(gender) {
  return BE[gender] || BE.m;
}

function seenFor(gender) {
  return SEEN[gender] || SEEN.m;
}

function withComma(parts) {
  return parts.filter(Boolean).join(', ');
}

/** One atomic constraint as a complete sentence. */
function renderSingle(theme, atom) {
  const name = atom.suspect;
  const sg = suspectGender(theme, name);
  const role = roleOf(theme, atom.category);

  if (atom.type === 'has') {
    if (role === 'item') {
      return `${name} ${itemVerbOf(theme, sg)} ${itemAcc(theme, atom.category, atom.value)}.`;
    }
    if (role === 'place') {
      return `${name} ${beFor(sg)} ${placeLoc(theme, atom.category, atom.value)}.`;
    }
    if (role === 'time') {
      return `${name} ${beFor(sg)} ${seenFor(sg)} ${timePhrase(atom.value)}.`;
    }
    return `${name} что-то ${actionPast(theme, atom.category, atom.value, sg)}.`;
  }

  if (atom.type === 'not') {
    if (role === 'item') {
      return `${name} не ${itemVerbOf(theme, sg)} ${itemAcc(theme, atom.category, atom.value)}.`;
    }
    if (role === 'place') {
      return `${name} не ${beFor(sg)} ${placeLoc(theme, atom.category, atom.value)}.`;
    }
    if (role === 'time') {
      return `${name} не ${beFor(sg)} ${seenFor(sg)} ${timePhrase(atom.value)}.`;
    }
    return `${name} ничего не ${actionPast(theme, atom.category, atom.value, sg)}.`;
  }

  if (atom.type === 'with') {
    return withComma([renderWith(theme, atom)]);
  }

  return withComma([renderNotWith(theme, atom)]);
}

/** A two-value `with` statement: "Ключ был в кабинете." */
function renderWith(theme, atom) {
  const roleA = roleOf(theme, atom.a.category);
  const roleB = roleOf(theme, atom.b.category);

  if ((roleA === 'item' && roleB === 'place') || (roleA === 'place' && roleB === 'item')) {
    const [item, place] = roleA === 'item' ? [atom.a, atom.b] : [atom.b, atom.a];
    const gender = itemGender(theme, item.category, item.value);
    return `${itemNom(theme, item.category, item.value)} ${beFor(gender)} ${placeLoc(
      theme,
      place.category,
      place.value,
    )}.`;
  }

  if ((roleA === 'item' && roleB === 'time') || (roleA === 'time' && roleB === 'item')) {
    const [item, time] = roleA === 'item' ? [atom.a, atom.b] : [atom.b, atom.a];
    const gender = itemGender(theme, item.category, item.value);
    return `${itemNom(theme, item.category, item.value)} ${beFor(gender)} ${seenFor(
      gender,
    )} ${timePhrase(time.value)}.`;
  }

  if ((roleA === 'item' && roleB === 'action') || (roleA === 'action' && roleB === 'item')) {
    const [item, action] = roleA === 'item' ? [atom.a, atom.b] : [atom.b, atom.a];
    const gender = itemGender(theme, item.category, item.value);
    return `${itemNom(theme, item.category, item.value)} ${beFor(gender)} ${actionPart(
      theme,
      action.category,
      action.value,
      gender,
    )}.`;
  }

  if ((roleA === 'place' && roleB === 'time') || (roleA === 'time' && roleB === 'place')) {
    const [place, time] = roleA === 'place' ? [atom.a, atom.b] : [atom.b, atom.a];
    const gender = placeGender(theme, place.category, place.value);
    return `${placeNom(theme, place.category, place.value)} ${beFor(
      gender,
    )} сценой ${timePhrase(time.value)}.`;
  }

  if ((roleA === 'place' && roleB === 'action') || (roleA === 'action' && roleB === 'place')) {
    const [place, action] = roleA === 'place' ? [atom.a, atom.b] : [atom.b, atom.a];
    return capFirst(
      `${placeLoc(theme, place.category, place.value)} ${actionImp(
        theme,
        action.category,
        action.value,
      )}.`,
    );
  }

  const [time, action] = roleA === 'time' ? [atom.a, atom.b] : [atom.b, atom.a];
  return `${capFirst(timePhrase(time.value))} ${actionImp(
    theme,
    action.category,
    action.value,
  )}.`;
}

/** A two-value `notWith` statement. */
function renderNotWith(theme, atom) {
  const roleA = roleOf(theme, atom.a.category);
  const roleB = roleOf(theme, atom.b.category);

  if ((roleA === 'item' && roleB === 'place') || (roleA === 'place' && roleB === 'item')) {
    const [item, place] = roleA === 'item' ? [atom.a, atom.b] : [atom.b, atom.a];
    const gender = itemGender(theme, item.category, item.value);
    return `${itemNom(theme, item.category, item.value)} не ${beFor(gender)} ${placeLoc(
      theme,
      place.category,
      place.value,
    )}.`;
  }

  if ((roleA === 'item' && roleB === 'time') || (roleA === 'time' && roleB === 'item')) {
    const [item, time] = roleA === 'item' ? [atom.a, atom.b] : [atom.b, atom.a];
    const gender = itemGender(theme, item.category, item.value);
    return `${itemNom(theme, item.category, item.value)} не ${beFor(gender)} ${seenFor(
      gender,
    )} ${timePhrase(time.value)}.`;
  }

  if ((roleA === 'item' && roleB === 'action') || (roleA === 'action' && roleB === 'item')) {
    const [item, action] = roleA === 'item' ? [atom.a, atom.b] : [atom.b, atom.a];
    const gender = itemGender(theme, item.category, item.value);
    return `${itemNom(theme, item.category, item.value)} не ${beFor(gender)} ${actionPart(
      theme,
      action.category,
      action.value,
      gender,
    )}.`;
  }

  if ((roleA === 'place' && roleB === 'time') || (roleA === 'time' && roleB === 'place')) {
    const [place, time] = roleA === 'place' ? [atom.a, atom.b] : [atom.b, atom.a];
    const gender = placeGender(theme, place.category, place.value);
    return `${placeNom(theme, place.category, place.value)} не ${beFor(
      gender,
    )} сценой ${timePhrase(time.value)}.`;
  }

  if ((roleA === 'place' && roleB === 'action') || (roleA === 'action' && roleB === 'place')) {
    const [place, action] = roleA === 'place' ? [atom.a, atom.b] : [atom.b, atom.a];
    return capFirst(
      `${placeLoc(theme, place.category, place.value)} не ${actionImp(
        theme,
        action.category,
        action.value,
      )}.`,
    );
  }

  const [time, action] = roleA === 'time' ? [atom.a, atom.b] : [atom.b, atom.a];
  return `${capFirst(timePhrase(time.value))} не ${actionImp(
    theme,
    action.category,
    action.value,
  )}.`;
}

function sharedValue(a, b) {
  const pairsA = a.type === 'has' || a.type === 'not' ? [a] : [a.a, a.b];
  const pairsB = b.type === 'has' || b.type === 'not' ? [b] : [b.a, b.b];
  for (const left of pairsA) {
    for (const right of pairsB) {
      if (left.category === right.category && left.value === right.value) {
        return { category: left.category, value: left.value };
      }
    }
  }
  return null;
}

function otherEndpoint(withAtom, category, value) {
  if (withAtom.a.category === category && withAtom.a.value === value) {
    return withAtom.b;
  }
  if (withAtom.b.category === category && withAtom.b.value === value) {
    return withAtom.a;
  }
  return null;
}

/** `has` plus a `with` atom that shares the `has` value. */
function renderHasWith(theme, has, withAtom) {
  const name = has.suspect;
  const sg = suspectGender(theme, name);
  const other = otherEndpoint(withAtom, has.category, has.value);
  if (!other) return null;
  const hasRole = roleOf(theme, has.category);
  const otherRole = roleOf(theme, other.category);

  if (hasRole === 'item') {
    const acc = itemAcc(theme, has.category, has.value);
    const verb = itemVerbOf(theme, sg);
    if (otherRole === 'place') {
      return `${name} ${verb} ${acc} ${placeLoc(theme, other.category, other.value)}.`;
    }
    if (otherRole === 'time') {
      return `${name} ${verb} ${acc} ${timePhrase(other.value)}.`;
    }
    if (otherRole === 'action') {
      return `${name} ${actionPast(theme, other.category, other.value, sg)} ${acc}.`;
    }
  }

  if (hasRole === 'place') {
    const loc = placeLoc(theme, has.category, has.value);
    if (otherRole === 'time') {
      return `${name} ${beFor(sg)} ${loc} ${timePhrase(other.value)}.`;
    }
    if (otherRole === 'item') {
      const gender = itemGender(theme, other.category, other.value);
      return `${name} ${beFor(sg)} ${loc}; ${itemNom(
        theme,
        other.category,
        other.value,
      )} ${beFor(gender)} там.`;
    }
    if (otherRole === 'action') {
      return `${name} ${beFor(sg)} ${loc}, где что-то ${actionImp(
        theme,
        other.category,
        other.value,
      )}.`;
    }
  }

  if (hasRole === 'time') {
    const time = timePhrase(has.value);
    if (otherRole === 'place') {
      return `${capFirst(time)} ${name} ${beFor(sg)} ${seenFor(sg)} ${placeLoc(
        theme,
        other.category,
        other.value,
      )}.`;
    }
    if (otherRole === 'item') {
      const gender = itemGender(theme, other.category, other.value);
      return `${capFirst(time)} ${name} ${beFor(sg)} ${seenFor(sg)}; ${itemNom(
        theme,
        other.category,
        other.value,
      )} ${beFor(gender)} ${seenFor(gender)} тогда же.`;
    }
    if (otherRole === 'action') {
      return `${capFirst(time)} ${name} ${beFor(sg)} ${seenFor(sg)}, и в это время ${actionImp(
        theme,
        other.category,
        other.value,
      )}.`;
    }
  }

  if (hasRole === 'action') {
    const verb = actionPast(theme, has.category, has.value, sg);
    if (otherRole === 'place') {
      return `${name} что-то ${verb} ${placeLoc(theme, other.category, other.value)}.`;
    }
    if (otherRole === 'time') {
      return `${capFirst(timePhrase(other.value))} ${name} что-то ${verb}.`;
    }
    if (otherRole === 'item') {
      return `${name} ${verb} ${itemAcc(theme, other.category, other.value)}.`;
    }
  }

  return null;
}

/** Two `with` atoms that share one value, rendered as one scene sentence. */
function renderTwoWith(theme, first, second) {
  const shared = sharedValue(first, second);
  if (!shared) return null;

  const sharedRole = roleOf(theme, shared.category);
  const a = otherEndpoint(first, shared.category, shared.value);
  const b = otherEndpoint(second, shared.category, shared.value);
  if (!a || !b) return null;
  const roleA = roleOf(theme, a.category);
  const roleB = roleOf(theme, b.category);
  const roles = new Set([sharedRole, roleA, roleB]);

  if (sharedRole === 'item' && roles.has('place') && roles.has('time')) {
    const place = roleA === 'place' ? a : b;
    const time = roleA === 'time' ? a : b;
    const gender = itemGender(theme, shared.category, shared.value);
    return `${itemNom(theme, shared.category, shared.value)} ${beFor(gender)} ${placeLoc(
      theme,
      place.category,
      place.value,
    )} ${timePhrase(time.value)}.`;
  }

  if (sharedRole === 'item' && roles.has('place') && roles.has('action')) {
    const place = roleA === 'place' ? a : b;
    const action = roleA === 'action' ? a : b;
    const gender = itemGender(theme, shared.category, shared.value);
    return `${itemNom(theme, shared.category, shared.value)} ${beFor(gender)} ${actionPart(
      theme,
      action.category,
      action.value,
      gender,
    )} ${placeLoc(theme, place.category, place.value)}.`;
  }

  if (sharedRole === 'item' && roles.has('time') && roles.has('action')) {
    const time = roleA === 'time' ? a : b;
    const action = roleA === 'action' ? a : b;
    const gender = itemGender(theme, shared.category, shared.value);
    return `${itemNom(theme, shared.category, shared.value)} ${beFor(gender)} ${actionPart(
      theme,
      action.category,
      action.value,
      gender,
    )} ${timePhrase(time.value)}.`;
  }

  if (sharedRole === 'place' && roles.has('item') && roles.has('time')) {
    const item = roleA === 'item' ? a : b;
    const time = roleA === 'time' ? a : b;
    const gender = itemGender(theme, item.category, item.value);
    return `${itemNom(theme, item.category, item.value)} ${beFor(gender)} ${placeLoc(
      theme,
      shared.category,
      shared.value,
    )} ${timePhrase(time.value)}.`;
  }

  if (sharedRole === 'place' && roles.has('item') && roles.has('action')) {
    const item = roleA === 'item' ? a : b;
    const action = roleA === 'action' ? a : b;
    const gender = itemGender(theme, item.category, item.value);
    return `${itemNom(theme, item.category, item.value)} ${beFor(gender)} ${actionPart(
      theme,
      action.category,
      action.value,
      gender,
    )} ${placeLoc(theme, shared.category, shared.value)}.`;
  }

  if (sharedRole === 'place' && roles.has('time') && roles.has('action')) {
    const time = roleA === 'time' ? a : b;
    const action = roleA === 'action' ? a : b;
    return `${capFirst(timePhrase(time.value))} ${placeLoc(
      theme,
      shared.category,
      shared.value,
    )} ${actionImp(theme, action.category, action.value)}.`;
  }

  if (sharedRole === 'time' && roles.has('place') && roles.has('action')) {
    const place = roleA === 'place' ? a : b;
    const action = roleA === 'action' ? a : b;
    return `${capFirst(timePhrase(shared.value))} ${placeLoc(
      theme,
      place.category,
      place.value,
    )} ${actionImp(theme, action.category, action.value)}.`;
  }

  return null;
}

/** Two `has` atoms with the same suspect, rendered as one sentence. */
function renderTwoHas(theme, first, second) {
  if (first.suspect !== second.suspect) return null;
  const name = first.suspect;
  const sg = suspectGender(theme, name);
  const roleA = roleOf(theme, first.category);
  const roleB = roleOf(theme, second.category);

  const swapPairs = new Set([
    'place,item', 'time,item', 'action,item', 'place,action', 'time,action',
  ]);
  if (swapPairs.has(`${roleA},${roleB}`)) {
    return renderTwoHas(theme, second, first);
  }

  if (roleA === 'item' && roleB === 'place') {
    return `${name} ${itemVerbOf(theme, sg)} ${itemAcc(
      theme,
      first.category,
      first.value,
    )} ${placeLoc(theme, second.category, second.value)}.`;
  }
  if (roleA === 'item' && roleB === 'time') {
    return `${name} ${itemVerbOf(theme, sg)} ${itemAcc(
      theme,
      first.category,
      first.value,
    )} ${timePhrase(second.value)}.`;
  }
  if (roleA === 'item' && roleB === 'action') {
    return `${name} ${actionPast(theme, second.category, second.value, sg)} ${itemAcc(
      theme,
      first.category,
      first.value,
    )}.`;
  }
  if (roleA === 'place' && roleB === 'time') {
    return `${name} ${beFor(sg)} ${placeLoc(
      theme,
      first.category,
      first.value,
    )} ${timePhrase(second.value)}.`;
  }
  if (roleA === 'place' && roleB === 'action') {
    return `${name} что-то ${actionPast(
      theme,
      second.category,
      second.value,
      sg,
    )} ${placeLoc(theme, first.category, first.value)}.`;
  }
  if (roleA === 'time' && roleB === 'action') {
    return `${capFirst(timePhrase(first.value))} ${name} что-то ${actionPast(
      theme,
      second.category,
      second.value,
      sg,
    )}.`;
  }

  return null;
}

/** Three atoms: one `has` plus two `with`s sharing the `has` value. */
function renderTriple(theme, atoms) {
  const has = atoms.filter((atom) => atom.type === 'has');
  const withAtoms = atoms.filter((atom) => atom.type === 'with');
  if (has.length !== 1 || withAtoms.length !== 2) return null;
  const head = has[0];
  const first = otherEndpoint(withAtoms[0], head.category, head.value);
  const second = otherEndpoint(withAtoms[1], head.category, head.value);
  if (!first || !second) return null;

  const name = head.suspect;
  const sg = suspectGender(theme, name);
  const headRole = roleOf(theme, head.category);
  const roleFirst = roleOf(theme, first.category);
  const roleSecond = roleOf(theme, second.category);
  const roles = new Set([headRole, roleFirst, roleSecond]);

  if (headRole === 'item' && roles.has('place') && roles.has('time')) {
    const place = roleFirst === 'place' ? first : second;
    const time = roleFirst === 'time' ? first : second;
    return `${name} ${itemVerbOf(theme, sg)} ${itemAcc(
      theme,
      head.category,
      head.value,
    )} ${placeLoc(theme, place.category, place.value)} ${timePhrase(time.value)}.`;
  }

  if (headRole === 'action' && roles.has('item') && roles.has('place')) {
    const item = roleFirst === 'item' ? first : second;
    const place = roleFirst === 'place' ? first : second;
    return `${name} ${actionPast(theme, head.category, head.value, sg)} ${itemAcc(
      theme,
      item.category,
      item.value,
    )} ${placeLoc(theme, place.category, place.value)}.`;
  }

  if (headRole === 'action' && roles.has('item') && roles.has('time')) {
    const item = roleFirst === 'item' ? first : second;
    const time = roleFirst === 'time' ? first : second;
    return `${capFirst(timePhrase(time.value))} ${name} ${actionPast(
      theme,
      head.category,
      head.value,
      sg,
    )} ${itemAcc(theme, item.category, item.value)}.`;
  }

  if (headRole === 'item' && roles.has('place') && roles.has('action')) {
    const place = roleFirst === 'place' ? first : second;
    const action = roleFirst === 'action' ? first : second;
    return `${name} ${itemVerbOf(theme, sg)} ${itemAcc(
      theme,
      head.category,
      head.value,
    )} ${placeLoc(theme, place.category, place.value)}; ${itemNom(
      theme,
      head.category,
      head.value,
    )} ${beFor(itemGender(theme, head.category, head.value))} ${actionPart(
      theme,
      action.category,
      action.value,
      itemGender(theme, head.category, head.value),
    )}.`;
  }

  return null;
}

function fallback(theme, atoms) {
  if (atoms.length === 1) return capFirst(renderSingle(theme, atoms[0]));
  if (atoms.length === 2) {
    const pair = renderPair(theme, atoms[0], atoms[1]);
    if (pair) return pair;
    return `${capFirst(renderSingle(theme, atoms[0]))} ${capFirst(renderSingle(theme, atoms[1]))}`;
  }

  let best = null;
  for (let i = 0; i < atoms.length; i += 1) {
    for (let j = i + 1; j < atoms.length; j += 1) {
      const rest = atoms.filter((_, index) => index !== i && index !== j);
      const head = renderPair(theme, atoms[i], atoms[j]);
      const text = `${head || `${capFirst(renderSingle(theme, atoms[i]))} ${capFirst(
        renderSingle(theme, atoms[j]),
      )}`} ${rest.map((atom) => capFirst(renderSingle(theme, atom))).join(' ')}`;
      if (best === null || text.length < best.length) best = text;
    }
  }
  return best || atoms.map((atom) => capFirst(renderSingle(theme, atom))).join(' ');
}

function renderPair(theme, first, second) {
  const has = [first, second].filter((atom) => atom.type === 'has');
  const withAtoms = [first, second].filter((atom) => atom.type === 'with');

  if (has.length === 1 && withAtoms.length === 1) {
    if (sharedValue(has[0], withAtoms[0])) {
      const combined = renderHasWith(theme, has[0], withAtoms[0]);
      if (combined) return combined;
    }
  }
  if (withAtoms.length === 2) {
    const combined = renderTwoWith(theme, withAtoms[0], withAtoms[1]);
    if (combined) return combined;
  }
  if (has.length === 2) {
    const combined = renderTwoHas(theme, has[0], has[1]);
    if (combined) return combined;
  }

  return `${capFirst(renderSingle(theme, first))} ${capFirst(
    renderSingle(theme, second),
  )}`;
}

/**
 * Render one clue from its structured constraints. Deterministic for a given
 * theme and constraint list.
 */
export function renderClueRu(theme, constraints) {
  const atoms = [...constraints];
  if (atoms.length === 0) return '';
  if (atoms.length === 1) return capFirst(renderSingle(theme, atoms[0]));
  if (atoms.length === 2) {
    return capFirst(renderPair(theme, atoms[0], atoms[1]));
  }

  const triple = renderTriple(theme, atoms);
  if (triple) return capFirst(triple);

  return capFirst(fallback(theme, atoms));
}
