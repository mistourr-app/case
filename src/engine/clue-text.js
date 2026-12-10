/**
 * Natural-language rendering for structured clues.
 *
 * The templates are role-driven rather than case-specific: an `item` is held,
 * a `place` is entered, a `time` is seen and an `action` is performed. All
 * vocabulary (including plural forms and irregular verbs) lives in
 * `themes.js`; this module only arranges it.
 *
 * The renderer never receives the culprit, so no template can name them. It
 * also has no "the culprit is X" branch by construction.
 */

import { renderClueRu } from './clue-text.ru.js';

const PREPOSITION_CAP = { in: 'In', at: 'At', by: 'By', on: 'On' };

function cap(text) {
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : text;
}

function categoryOf(theme, key) {
  return theme.categories.find((category) => category.key === key);
}

function formOf(theme, categoryKey, value) {
  const category = categoryOf(theme, categoryKey);
  return category?.lex?.[value];
}

function roleOf(theme, categoryKey) {
  return categoryOf(theme, categoryKey)?.role || 'item';
}

function itemPhrase(theme, categoryKey, value) {
  const form = formOf(theme, categoryKey, value);
  return `${form?.article || 'the'} ${form?.noun || value}`;
}

function itemCap(theme, categoryKey, value) {
  return cap(itemPhrase(theme, categoryKey, value));
}

function isPlural(theme, categoryKey, value) {
  return Boolean(formOf(theme, categoryKey, value)?.plural);
}

function bePast(theme, categoryKey, value) {
  return isPlural(theme, categoryKey, value) ? 'were' : 'was';
}

function itemPronoun(theme, categoryKey, value) {
  return isPlural(theme, categoryKey, value) ? 'they' : 'it';
}

function placePhrase(theme, categoryKey, value) {
  const form = formOf(theme, categoryKey, value);
  return `${form?.preposition || 'in'} ${form?.article || 'the'} ${form?.noun || value}`;
}

function timePhrase(theme, categoryKey, value) {
  return `at ${formOf(theme, categoryKey, value)?.text || value}`;
}

function actionForm(theme, categoryKey, value) {
  return formOf(theme, categoryKey, value) || {
    past: value,
    base: value,
    gerund: value,
  };
}

function placeSubject(theme, categoryKey, value) {
  const form = formOf(theme, categoryKey, value);
  return `${form?.article || 'the'} ${form?.noun || value}`;
}

function placeCap(theme, categoryKey, value) {
  return cap(placeSubject(theme, categoryKey, value));
}

function actionPhrase(theme, categoryKey, value, kind = 'past') {
  const form = actionForm(theme, categoryKey, value);
  return form[kind] || form.past;
}

function renderSingle(theme, atom) {
  if (atom.type === 'has') {
    const role = roleOf(theme, atom.category);
    if (role === 'item') {
      return `${atom.suspect} ${theme.itemVerb.past} ${itemPhrase(
        theme,
        atom.category,
        atom.value,
      )}.`;
    }
    if (role === 'place') {
      return `${atom.suspect} was ${placePhrase(theme, atom.category, atom.value)}.`;
    }
    if (role === 'time') {
      return `${atom.suspect} was seen ${timePhrase(
        theme,
        atom.category,
        atom.value,
      )}.`;
    }
    return `${atom.suspect} was seen ${actionPhrase(
      theme,
      atom.category,
      atom.value,
      'gerund',
    )}.`;
  }

  if (atom.type === 'not') {
    const role = roleOf(theme, atom.category);
    if (role === 'item') {
      return `${atom.suspect} did not ${theme.itemVerb.base} ${itemPhrase(
        theme,
        atom.category,
        atom.value,
      )}.`;
    }
    if (role === 'place') {
      return `${atom.suspect} was not ${placePhrase(
        theme,
        atom.category,
        atom.value,
      )}.`;
    }
    if (role === 'time') {
      return `${atom.suspect} was not seen ${timePhrase(
        theme,
        atom.category,
        atom.value,
      )}.`;
    }
    return `${atom.suspect} was not seen ${actionPhrase(
      theme,
      atom.category,
      atom.value,
      'gerund',
    )}.`;
  }

  if (atom.type === 'with') {
    return renderWith(theme, atom);
  }

  return renderNotWith(theme, atom);
}

function renderWith(theme, atom) {
  const roleA = roleOf(theme, atom.a.category);
  const roleB = roleOf(theme, atom.b.category);

  if ((roleA === 'item' && roleB === 'place') || (roleA === 'place' && roleB === 'item')) {
    const [item, place] =
      roleA === 'item' ? [atom.a, atom.b] : [atom.b, atom.a];
    return `${itemCap(theme, item.category, item.value)} ${bePast(
      theme,
      item.category,
      item.value,
    )} ${placePhrase(theme, place.category, place.value)}.`;
  }

  if ((roleA === 'item' && roleB === 'time') || (roleA === 'time' && roleB === 'item')) {
    const [item, time] = roleA === 'item' ? [atom.a, atom.b] : [atom.b, atom.a];
    return `${itemCap(theme, item.category, item.value)} ${bePast(
      theme,
      item.category,
      item.value,
    )} seen ${timePhrase(theme, time.category, time.value)}.`;
  }

  if ((roleA === 'item' && roleB === 'action') || (roleA === 'action' && roleB === 'item')) {
    const [item, action] = roleA === 'item' ? [atom.a, atom.b] : [atom.b, atom.a];
    return `${itemCap(theme, item.category, item.value)} had been ${actionPhrase(
      theme,
      action.category,
      action.value,
    )}.`;
  }

  if ((roleA === 'place' && roleB === 'time') || (roleA === 'time' && roleB === 'place')) {
    const [place, time] = roleA === 'place' ? [atom.a, atom.b] : [atom.b, atom.a];
    return `${placeCap(theme, place.category, place.value)} was the scene ${timePhrase(
      theme,
      time.category,
      time.value,
    )}.`;
  }

  if ((roleA === 'place' && roleB === 'action') || (roleA === 'action' && roleB === 'place')) {
    const [place, action] = roleA === 'place' ? [atom.a, atom.b] : [atom.b, atom.a];
    return `${cap(
      actionPhrase(theme, action.category, action.value, 'gerund'),
    )} happened ${placePhrase(theme, place.category, place.value)}.`;
  }

  const [time, action] = roleA === 'time' ? [atom.a, atom.b] : [atom.b, atom.a];
  return `${cap(
    actionPhrase(theme, action.category, action.value, 'gerund'),
  )} happened ${timePhrase(theme, time.category, time.value)}.`;
}

function renderNotWith(theme, atom) {
  const roleA = roleOf(theme, atom.a.category);
  const roleB = roleOf(theme, atom.b.category);

  if ((roleA === 'item' && roleB === 'place') || (roleA === 'place' && roleB === 'item')) {
    const [item, place] =
      roleA === 'item' ? [atom.a, atom.b] : [atom.b, atom.a];
    return `${itemCap(theme, item.category, item.value)} ${bePast(
      theme,
      item.category,
      item.value,
    )} not ${placePhrase(theme, place.category, place.value)}.`;
  }

  if ((roleA === 'item' && roleB === 'time') || (roleA === 'time' && roleB === 'item')) {
    const [item, time] = roleA === 'item' ? [atom.a, atom.b] : [atom.b, atom.a];
    return `${itemCap(theme, item.category, item.value)} ${bePast(
      theme,
      item.category,
      item.value,
    )} not seen ${timePhrase(theme, time.category, time.value)}.`;
  }

  if ((roleA === 'item' && roleB === 'action') || (roleA === 'action' && roleB === 'item')) {
    const [item, action] = roleA === 'item' ? [atom.a, atom.b] : [atom.b, atom.a];
    return `${itemCap(theme, item.category, item.value)} had not been ${actionPhrase(
      theme,
      action.category,
      action.value,
    )}.`;
  }

  if ((roleA === 'place' && roleB === 'time') || (roleA === 'time' && roleB === 'place')) {
    const [place, time] = roleA === 'place' ? [atom.a, atom.b] : [atom.b, atom.a];
    return `${placeCap(theme, place.category, place.value)} was not the scene ${timePhrase(
      theme,
      time.category,
      time.value,
    )}.`;
  }

  if ((roleA === 'place' && roleB === 'action') || (roleA === 'action' && roleB === 'place')) {
    const [place, action] = roleA === 'place' ? [atom.a, atom.b] : [atom.b, atom.a];
    return `${cap(
      actionPhrase(theme, action.category, action.value, 'gerund'),
    )} did not happen ${placePhrase(theme, place.category, place.value)}.`;
  }

  const [time, action] = roleA === 'time' ? [atom.a, atom.b] : [atom.b, atom.a];
  return `${cap(
    actionPhrase(theme, action.category, action.value, 'gerund'),
  )} did not happen ${timePhrase(theme, time.category, time.value)}.`;
}

function sharedValue(a, b) {
  const pairsA = [];
  if (a.type === 'has' || a.type === 'not') {
    pairsA.push({ category: a.category, value: a.value });
  } else {
    pairsA.push(a.a, a.b);
  }
  const pairsB = [];
  if (b.type === 'has' || b.type === 'not') {
    pairsB.push({ category: b.category, value: b.value });
  } else {
    pairsB.push(b.a, b.b);
  }
  for (const left of pairsA) {
    for (const right of pairsB) {
      if (left.category === right.category && left.value === right.value) {
        return { category: left.category, value: left.value };
      }
    }
  }
  return null;
}

function renderHasWith(theme, has, withAtom) {
  const hasRole = roleOf(theme, has.category);
  const withRoles = [roleOf(theme, withAtom.a.category), roleOf(theme, withAtom.b.category)];
  const other =
    withAtom.a.category === has.category && withAtom.a.value === has.value
      ? withAtom.b
      : withAtom.a;
  const otherRole = roleOf(theme, other.category);

  if (hasRole === 'item' && otherRole === 'place') {
    return `${has.suspect} ${theme.itemVerb.past} ${itemPhrase(
      theme,
      has.category,
      has.value,
    )}; ${itemPronoun(theme, has.category, has.value)} ${bePast(
      theme,
      has.category,
      has.value,
    )} ${placePhrase(
      theme,
      other.category,
      other.value,
    )}.`;
  }
  if (hasRole === 'item' && otherRole === 'time') {
    return `${has.suspect} ${theme.itemVerb.past} ${itemPhrase(
      theme,
      has.category,
      has.value,
    )}; ${itemPronoun(theme, has.category, has.value)} ${bePast(
      theme,
      has.category,
      has.value,
    )} seen ${timePhrase(
      theme,
      other.category,
      other.value,
    )}.`;
  }
  if (hasRole === 'item' && otherRole === 'action') {
    return `${has.suspect} ${theme.itemVerb.past} ${itemPhrase(
      theme,
      has.category,
      has.value,
    )}; ${itemPronoun(theme, has.category, has.value)} had been ${actionPhrase(
      theme,
      other.category,
      other.value,
    )}.`;
  }
  if (hasRole === 'place' && otherRole === 'time') {
    return `${has.suspect} was ${placePhrase(
      theme,
      has.category,
      has.value,
    )} ${timePhrase(theme, other.category, other.value)}.`;
  }
  if (hasRole === 'place' && otherRole === 'item') {
    return `${has.suspect} was ${placePhrase(
      theme,
      has.category,
      has.value,
    )}; ${itemPhrase(theme, other.category, other.value)} ${bePast(
      theme,
      other.category,
      other.value,
    )} there.`;
  }
  if (hasRole === 'time' && otherRole === 'item') {
    return `${has.suspect} was seen ${timePhrase(
      theme,
      has.category,
      has.value,
    )}; ${itemPhrase(theme, other.category, other.value)} ${bePast(
      theme,
      other.category,
      other.value,
    )} there too.`;
  }
  if (hasRole === 'time' && otherRole === 'place') {
    return `${has.suspect} was seen ${timePhrase(
      theme,
      has.category,
      has.value,
    )} ${placePhrase(theme, other.category, other.value)}.`;
  }
  if (hasRole === 'action' && otherRole === 'place') {
    return `${has.suspect} was seen ${actionPhrase(
      theme,
      has.category,
      has.value,
      'gerund',
    )} ${placePhrase(theme, other.category, other.value)}.`;
  }
  if (hasRole === 'place' && otherRole === 'action') {
    return `${has.suspect} was ${placePhrase(
      theme,
      has.category,
      has.value,
    )}, where the ${actionPhrase(theme, other.category, other.value, 'gerund')} happened.`;
  }
  if (hasRole === 'time' && otherRole === 'action') {
    return `${has.suspect} was seen ${timePhrase(
      theme,
      has.category,
      has.value,
    )}, when the ${actionPhrase(theme, other.category, other.value, 'gerund')} happened.`;
  }

  // Unknown combination: two clean sentences beat an ungrammatical fragment.
  return `${renderSingle(theme, has)} ${renderSingle(theme, withAtom)}`;
}

function renderTwoWith(theme, first, second) {
  const shared = sharedValue(first, second);
  if (!shared) {
    return `${renderSingle(theme, first)} ${renderSingle(theme, second)}`;
  }

  const a = first.a.category === shared.category && first.a.value === shared.value
    ? first.b
    : first.a;
  const b = second.a.category === shared.category && second.a.value === shared.value
    ? second.b
    : second.a;
  const roles = [roleOf(theme, shared.category), roleOf(theme, a.category), roleOf(theme, b.category)];

  // Item anchored triple: "The key was in the garden at 9:30."
  if (roles[0] === 'item') {
    const place = a && roleOf(theme, a.category) === 'place' ? a : b;
    const third = place === a ? b : a;
    const thirdRole = roleOf(theme, third.category);
    if (thirdRole === 'time') {
      return `${itemCap(theme, shared.category, shared.value)} ${bePast(
        theme,
        shared.category,
        shared.value,
      )} ${placePhrase(theme, place.category, place.value)} ${timePhrase(
        theme,
        third.category,
        third.value,
      )}.`;
    }
    if (thirdRole === 'action') {
      return `${itemCap(theme, shared.category, shared.value)} had been ${actionPhrase(
        theme,
        third.category,
        third.value,
      )} ${placePhrase(theme, place.category, place.value)}.`;
    }
  }

  // Place anchored triple: "The key was in the study at 10:00."
  if (roles[0] === 'place') {
    const item = a && roleOf(theme, a.category) === 'item' ? a : b;
    const third = item === a ? b : a;
    if (roleOf(theme, third.category) === 'time') {
      return `${itemCap(theme, item.category, item.value)} ${bePast(
        theme,
        item.category,
        item.value,
      )} ${placePhrase(theme, shared.category, shared.value)} ${timePhrase(
        theme,
        third.category,
        third.value,
      )}.`;
    }
  }

  // Action anchored triple: "The teapot had been poured in the kitchen."
  if (roles[0] === 'action') {
    const item = a && roleOf(theme, a.category) === 'item' ? a : b;
    const place = item === a ? b : a;
    if (item && roleOf(theme, item.category) === 'item' && roleOf(theme, place.category) === 'place') {
      return `${itemCap(theme, item.category, item.value)} had been ${actionPhrase(
        theme,
        shared.category,
        shared.value,
      )} ${placePhrase(theme, place.category, place.value)}.`;
    }
  }

  return `${renderSingle(theme, first)} ${renderSingle(theme, second)}`;
}

function renderTwoHas(theme, first, second) {
  if (first.suspect !== second.suspect) {
    return `${renderSingle(theme, first)} ${renderSingle(theme, second)}`;
  }
  const name = first.suspect;
  const roleA = roleOf(theme, first.category);
  const roleB = roleOf(theme, second.category);

  if (roleA === 'item' && roleB === 'place') {
    return `${name} ${theme.itemVerb.past} ${itemPhrase(
      theme,
      first.category,
      first.value,
    )} ${placePhrase(theme, second.category, second.value)}.`;
  }
  if (roleA === 'place' && roleB === 'item') {
    return renderTwoHas(theme, second, first);
  }
  if (roleA === 'item' && roleB === 'time') {
    return `${name} ${theme.itemVerb.past} ${itemPhrase(
      theme,
      first.category,
      first.value,
    )} ${timePhrase(theme, second.category, second.value)}.`;
  }
  if (roleA === 'time' && roleB === 'item') {
    return renderTwoHas(theme, second, first);
  }
  if (roleA === 'place' && roleB === 'time') {
    return `${name} was ${placePhrase(
      theme,
      first.category,
      first.value,
    )} ${timePhrase(theme, second.category, second.value)}.`;
  }
  if (roleA === 'time' && roleB === 'place') {
    return renderTwoHas(theme, second, first);
  }
  if (roleA === 'action' && roleB === 'place') {
    return `${name} was seen ${actionPhrase(
      theme,
      first.category,
      first.value,
      'gerund',
    )} ${placePhrase(theme, second.category, second.value)}.`;
  }
  if (roleA === 'place' && roleB === 'action') {
    return `${name} was ${placePhrase(
      theme,
      first.category,
      first.value,
    )}, where the ${actionPhrase(theme, second.category, second.value, 'gerund')} happened.`;
  }
  if (roleA === 'item' && roleB === 'action') {
    return `${name} ${theme.itemVerb.past} ${itemPhrase(
      theme,
      first.category,
      first.value,
    )}; ${itemPronoun(theme, first.category, first.value)} had been ${actionPhrase(
      theme,
      second.category,
      second.value,
    )}.`;
  }
  if (roleA === 'action' && roleB === 'item') {
    return renderTwoHas(theme, second, first);
  }

  return `${renderSingle(theme, first)} ${renderSingle(theme, second)}`;
}

function renderPair(theme, first, second) {
  const has = [first, second].filter((atom) => atom.type === 'has');
  const withAtoms = [first, second].filter((atom) => atom.type === 'with');
  if (has.length === 1 && withAtoms.length === 1) {
    if (sharedValue(has[0], withAtoms[0])) {
      return renderHasWith(theme, has[0], withAtoms[0]);
    }
  }
  if (withAtoms.length === 2) {
    return renderTwoWith(theme, withAtoms[0], withAtoms[1]);
  }
  if (has.length === 2) {
    return renderTwoHas(theme, has[0], has[1]);
  }

  // A pair such as has + not or not + notWith: two short sentences are clearer
  // than forcing a conjunction that changes the meaning.
  return `${renderSingle(theme, first)} ${renderSingle(theme, second)}`;
}

function endpointOther(withAtom, category, value) {
  if (withAtom.a.category === category && withAtom.a.value === value) {
    return withAtom.b;
  }
  if (withAtom.b.category === category && withAtom.b.value === value) {
    return withAtom.a;
  }
  return null;
}

function renderTriple(theme, atoms) {
  const has = atoms.filter((atom) => atom.type === 'has');
  const withAtoms = atoms.filter((atom) => atom.type === 'with');
  if (has.length !== 1 || withAtoms.length !== 2) return null;
  const head = has[0];
  const role = roleOf(theme, head.category);

  // "Greta dropped the clock in the kitchen."
  if (role === 'action') {
    const objectAtom = withAtoms.find((atom) => {
      const other = endpointOther(atom, head.category, head.value);
      return other && roleOf(theme, other.category) === 'item';
    });
    const actionPlaceAtom = withAtoms.find((atom) => {
      const other = endpointOther(atom, head.category, head.value);
      return other && roleOf(theme, other.category) === 'place';
    });

    if (objectAtom) {
      const object = endpointOther(objectAtom, head.category, head.value);
      const placeAtom = withAtoms.find((atom) => {
        if (atom === objectAtom) return false;
        const other = endpointOther(atom, head.category, head.value);
        if (other && roleOf(theme, other.category) === 'place') return true;
        const viaObject = endpointOther(atom, object.category, object.value);
        return viaObject && roleOf(theme, viaObject.category) === 'place';
      });
      if (placeAtom) {
        const place =
          endpointOther(placeAtom, head.category, head.value) ||
          endpointOther(placeAtom, object.category, object.value);
        return `${head.suspect} ${actionPhrase(
          theme,
          head.category,
          head.value,
        )} ${itemPhrase(theme, object.category, object.value)} ${placePhrase(
          theme,
          place.category,
          place.value,
        )}.`;
      }
      if (actionPlaceAtom) {
        const place = endpointOther(actionPlaceAtom, head.category, head.value);
        return `${head.suspect} ${actionPhrase(
          theme,
          head.category,
          head.value,
        )} ${itemPhrase(theme, object.category, object.value)} ${placePhrase(
          theme,
          place.category,
          place.value,
        )}.`;
      }
      return null;
    }

    // action + place + object, where the object-place and action-place pairs
    // share the place rather than the action.
    if (actionPlaceAtom) {
      const place = endpointOther(actionPlaceAtom, head.category, head.value);
      const objectPlaceAtom = withAtoms.find((atom) => {
        if (atom === actionPlaceAtom) return false;
        const other = endpointOther(atom, place.category, place.value);
        return other && roleOf(theme, other.category) === 'item';
      });
      if (objectPlaceAtom) {
        const object = endpointOther(objectPlaceAtom, place.category, place.value);
        return `${head.suspect} ${actionPhrase(
          theme,
          head.category,
          head.value,
        )} ${itemPhrase(theme, object.category, object.value)} ${placePhrase(
          theme,
          place.category,
          place.value,
        )}.`;
      }
    }
    return null;
  }

  // "Miles kept the key in the garden at 9:30."
  if (role === 'item') {
    const placeAtom = withAtoms.find((atom) => {
      const other = endpointOther(atom, head.category, head.value);
      return other && roleOf(theme, other.category) === 'place';
    });
    const timeAtom = withAtoms.find((atom) => {
      const other = endpointOther(atom, head.category, head.value);
      return other && roleOf(theme, other.category) === 'time';
    });
    if (placeAtom && timeAtom) {
      const place = endpointOther(placeAtom, head.category, head.value);
      const time = endpointOther(timeAtom, head.category, head.value);
      return `${head.suspect} ${theme.itemVerb.past} ${itemPhrase(
        theme,
        head.category,
        head.value,
      )} ${placePhrase(theme, place.category, place.value)} ${timePhrase(
        theme,
        time.category,
        time.value,
      )}.`;
    }
    if (placeAtom) {
      const place = endpointOther(placeAtom, head.category, head.value);
      const actionAtPlace = withAtoms.find((atom) => {
        if (atom === placeAtom) return false;
        const other = endpointOther(atom, place.category, place.value);
        return other && roleOf(theme, other.category) === 'action';
      });
      if (actionAtPlace) {
        const action = endpointOther(actionAtPlace, place.category, place.value);
        return `${head.suspect} ${theme.itemVerb.past} ${itemPhrase(
          theme,
          head.category,
          head.value,
        )} ${placePhrase(
          theme,
          place.category,
          place.value,
        )}, where the ${actionPhrase(
          theme,
          action.category,
          action.value,
          'gerund',
        )} happened.`;
      }
    }
    const actionAtom = withAtoms.find((atom) => {
      const other = endpointOther(atom, head.category, head.value);
      return other && roleOf(theme, other.category) === 'action';
    });
    if (actionAtom) {
      const action = endpointOther(actionAtom, head.category, head.value);
      const placeOrTime = withAtoms.find((atom) => atom !== actionAtom);
      const other = placeOrTime
        ? endpointOther(placeOrTime, head.category, head.value)
        : null;
      const suffix = other
        ? roleOf(theme, other.category) === 'place'
          ? ` ${placePhrase(theme, other.category, other.value)}`
          : ` ${timePhrase(theme, other.category, other.value)}`
        : '';
      return `${head.suspect} ${theme.itemVerb.past} ${itemPhrase(
        theme,
        head.category,
        head.value,
      )}; ${itemPronoun(theme, head.category, head.value)} had been ${actionPhrase(
        theme,
        action.category,
        action.value,
      )}${suffix}.`;
    }
  }

  // "Lena was in the greenhouse, where the ledger had been poured."
  if (role === 'place') {
    const itemAtom = withAtoms.find((atom) => {
      const other = endpointOther(atom, head.category, head.value);
      return other && roleOf(theme, other.category) === 'item';
    });
    const actionAtom = withAtoms.find((atom) => {
      const other = endpointOther(atom, head.category, head.value);
      return other && roleOf(theme, other.category) === 'action';
    });
    if (itemAtom && actionAtom) {
      const item = endpointOther(itemAtom, head.category, head.value);
      const action = endpointOther(actionAtom, head.category, head.value);
      return `${head.suspect} was ${placePhrase(
        theme,
        head.category,
        head.value,
      )}, where ${itemPhrase(theme, item.category, item.value)} had been ${actionPhrase(
        theme,
        action.category,
        action.value,
      )}.`;
    }
    if (itemAtom) {
      const item = endpointOther(itemAtom, head.category, head.value);
      const itemAction = withAtoms.find((atom) => {
        if (atom === itemAtom) return false;
        const other = endpointOther(atom, item.category, item.value);
        return other && roleOf(theme, other.category) === 'action';
      });
      if (itemAction) {
        const action = endpointOther(itemAction, item.category, item.value);
        return `${head.suspect} was ${placePhrase(
          theme,
          head.category,
          head.value,
        )}, where ${itemPhrase(
          theme,
          item.category,
          item.value,
        )} had been ${actionPhrase(
          theme,
          action.category,
          action.value,
        )}.`;
      }
    }
  }

  return null;
}

/**
 * Render one clue from its structured constraints. The output is deterministic
 * for a given theme and constraint list. Themes composed by the Russian content
 * pack carry `locale: 'ru'` and are rendered by `clue-text.ru.js`; every other
 * theme uses the English grammar below (the default).
 */
export function renderClue(theme, constraints) {
  if (theme?.locale === 'ru') return renderClueRu(theme, constraints);
  return renderClueEn(theme, constraints);
}

function renderClueEn(theme, constraints) {
  const atoms = [...constraints];
  if (atoms.length === 0) return '';
  if (atoms.length === 1) return renderSingle(theme, atoms[0]);
  if (atoms.length === 2) return renderPair(theme, atoms[0], atoms[1]);

  const triple = renderTriple(theme, atoms);
  if (triple) return triple;

  // Fallback: render the most natural pair, then the remaining atom as a
  // separate sentence. This is rare and still grammatical.
  let best = null;
  for (let i = 0; i < atoms.length; i += 1) {
    for (let j = i + 1; j < atoms.length; j += 1) {
      const rest = atoms.filter((_, index) => index !== i && index !== j);
      const text = `${renderPair(theme, atoms[i], atoms[j])} ${rest
        .map((atom) => renderSingle(theme, atom))
        .join(' ')}`;
      if (best === null || text.length < best.length) best = text;
    }
  }
  return best || atoms.map((atom) => renderSingle(theme, atom)).join(' ');
}

export { cap, itemPhrase, placePhrase, timePhrase };
