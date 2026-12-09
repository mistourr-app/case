/**
 * Case content bank: cast, category vocabulary and the lexical forms the
 * clue renderer needs. Worlds, clues and the culprit are generated; nothing
 * here is a hand-authored solution.
 *
 * `role` drives grammar:
 *   item   — an object/tool the suspect held
 *   place  — a location
 *   time   — a clock reading
 *   action — a verb the suspect performed
 */

const item = (noun, extra = {}) => ({
  noun,
  article: 'the',
  plural: false,
  ...extra,
});

const place = (noun, extra = {}) => ({
  noun,
  article: 'the',
  preposition: 'in',
  ...extra,
});

const time = (text) => ({ text });

const action = (past, base, gerund) => ({ past, base, gerund });

export const CASE_THEMES = Object.freeze([
  {
    id: 'red-room',
    titles: ['The Red Room', 'A Key in the Garden', 'Nine Thirty'],
    description:
      'The house was supposed to be empty by nine. A door stood open, a glass had moved, and five people remember the evening differently.',
    suspects: [
      { name: 'Vera', role: 'doctor' },
      { name: 'Miles', role: 'gardener' },
      { name: 'June', role: 'cook' },
      { name: 'Abel', role: 'driver' },
      { name: 'Rosa', role: 'maid' },
    ],
    itemVerb: { past: 'kept', base: 'keep' },
    categories: [
      {
        key: 'object',
        label: 'Object',
        role: 'item',
        values: ['key', 'letter', 'glass', 'glove', 'pipe'],
        lex: {
          key: item('key'),
          letter: item('letter'),
          glass: item('glass'),
          glove: item('glove'),
          pipe: item('pipe'),
        },
      },
      {
        key: 'room',
        label: 'Room',
        role: 'place',
        values: ['study', 'library', 'kitchen', 'hall', 'garden'],
        lex: {
          study: place('study'),
          library: place('library'),
          kitchen: place('kitchen'),
          hall: place('hall'),
          garden: place('garden'),
        },
      },
      {
        key: 'time',
        label: 'Time',
        role: 'time',
        values: ['9:15', '9:30', '9:45', '10:00', '10:15'],
        lex: {
          '9:15': time('9:15'),
          '9:30': time('9:30'),
          '9:45': time('9:45'),
          '10:00': time('10:00'),
          '10:15': time('10:15'),
        },
      },
    ],
  },
  {
    id: 'blue-garden',
    titles: ['The Blue Garden', 'Shears at the Gate', 'Before the Rain'],
    description:
      'Rain kept the house shut all evening. By morning the garden was disturbed, the gate was wet, and five people told five different stories.',
    suspects: [
      { name: 'Iris', role: 'gardener' },
      { name: 'Theo', role: 'driver' },
      { name: 'Mara', role: 'cook' },
      { name: 'Silas', role: 'doctor' },
      { name: 'Nell', role: 'maid' },
    ],
    itemVerb: { past: 'carried', base: 'carry' },
    categories: [
      {
        key: 'tool',
        label: 'Tool',
        role: 'item',
        values: ['shears', 'trowel', 'rope', 'knife', 'lantern'],
        lex: {
          shears: item('shears', { plural: true }),
          trowel: item('trowel'),
          rope: item('rope'),
          knife: item('knife'),
          lantern: item('lantern'),
        },
      },
      {
        key: 'place',
        label: 'Place',
        role: 'place',
        values: ['greenhouse', 'fountain', 'gate', 'shed', 'path'],
        lex: {
          greenhouse: place('greenhouse'),
          fountain: place('fountain', { preposition: 'by' }),
          gate: place('gate', { preposition: 'at' }),
          shed: place('shed'),
          path: place('path', { preposition: 'on' }),
        },
      },
      {
        key: 'hour',
        label: 'Hour',
        role: 'time',
        values: ['6:10', '6:25', '6:40', '6:55', '7:10'],
        lex: {
          '6:10': time('6:10'),
          '6:25': time('6:25'),
          '6:40': time('6:40'),
          '6:55': time('6:55'),
          '7:10': time('7:10'),
        },
      },
    ],
  },
  {
    id: 'green-hour',
    titles: ['The Green Hour', 'A Clock Wound Twice', 'The Quiet Kitchen'],
    description:
      'The clocks in the house disagree by minutes. The kitchen still smells of tea, and five people were awake when it happened.',
    suspects: [
      { name: 'Ada', role: 'cook' },
      { name: 'Felix', role: 'doctor' },
      { name: 'Greta', role: 'gardener' },
      { name: 'Hugo', role: 'driver' },
      { name: 'Lena', role: 'maid' },
    ],
    itemVerb: { past: 'had', base: 'have' },
    categories: [
      {
        key: 'object',
        label: 'Object',
        role: 'item',
        values: ['teapot', 'scarf', 'clock', 'ledger', 'candle'],
        lex: {
          teapot: item('teapot'),
          scarf: item('scarf'),
          clock: item('clock'),
          ledger: item('ledger'),
          candle: item('candle'),
        },
      },
      {
        key: 'action',
        label: 'Action',
        role: 'action',
        values: ['poured', 'folded', 'wound', 'carried', 'dropped'],
        lex: {
          poured: action('poured', 'pour', 'pouring'),
          folded: action('folded', 'fold', 'folding'),
          wound: action('wound', 'wind', 'winding'),
          carried: action('carried', 'carry', 'carrying'),
          dropped: action('dropped', 'drop', 'dropping'),
        },
      },
      {
        key: 'location',
        label: 'Location',
        role: 'place',
        values: ['kitchen', 'hall', 'study', 'garden', 'greenhouse'],
        lex: {
          kitchen: place('kitchen'),
          hall: place('hall'),
          study: place('study'),
          garden: place('garden'),
          greenhouse: place('greenhouse'),
        },
      },
    ],
  },
]);

export function themeByIndex(index) {
  if (!Number.isInteger(index)) return null;
  return CASE_THEMES[
    ((index % CASE_THEMES.length) + CASE_THEMES.length) % CASE_THEMES.length
  ];
}

export function themeById(id) {
  return CASE_THEMES.find((theme) => theme.id === id) || null;
}

/** Categories without the private lexical data, ready for game state/save. */
export function publicCategories(theme) {
  return theme.categories.map((category) => ({
    key: category.key,
    label: category.label,
    values: [...category.values],
  }));
}

// The previous hand-authored cases are retired. Keep the old export name as an
// alias for code that only needs the content themes during migration.
export const CASE_TEMPLATES = CASE_THEMES;
