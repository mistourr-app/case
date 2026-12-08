/**
 * Case content: a 5×3 deduction grid. Three categories per case, five values
 * each, one-to-one. Six evidence clues (compound constraints) uniquely solve
 * the grid; eight testimony clues are extra hints. A crime fact names one
 * value per category; the only suspect matching all three is the culprit.
 */

const has = (suspect, category, value) => ({
  type: 'has',
  suspect,
  category,
  value,
});
const not = (suspect, category, value) => ({
  type: 'not',
  suspect,
  category,
  value,
});
const withValue = (aCategory, aValue, bCategory, bValue) => ({
  type: 'with',
  a: { category: aCategory, value: aValue },
  b: { category: bCategory, value: bValue },
});
const notWith = (aCategory, aValue, bCategory, bValue) => ({
  type: 'notWith',
  a: { category: aCategory, value: aValue },
  b: { category: bCategory, value: bValue },
});

export const CASE_TEMPLATES = Object.freeze([
  {
    title: 'The Red Room',
    suspects: [
      { name: 'Vera', role: 'doctor' },
      { name: 'Miles', role: 'gardener' },
      { name: 'June', role: 'cook' },
      { name: 'Abel', role: 'driver' },
      { name: 'Rosa', role: 'maid' },
    ],
    culprit: 'Vera',
    categories: [
      {
        key: 'object',
        label: 'Object',
        values: ['key', 'letter', 'glass', 'glove', 'pipe'],
      },
      {
        key: 'room',
        label: 'Room',
        values: ['study', 'library', 'kitchen', 'hall', 'garden'],
      },
      {
        key: 'time',
        label: 'Time',
        values: ['9:15', '9:30', '9:45', '10:00', '10:15'],
      },
    ],
    solution: [
      { object: 'key', room: 'garden', time: '9:30' },
      { object: 'letter', room: 'library', time: '9:15' },
      { object: 'glass', room: 'kitchen', time: '9:45' },
      { object: 'glove', room: 'study', time: '10:00' },
      { object: 'pipe', room: 'hall', time: '10:15' },
    ],
    crime: { object: 'key', room: 'garden', time: '9:30' },
    clues: [
      {
        id: 'e1',
        kind: 'evidence',
        number: 1,
        text: 'Miles kept the letter; it was in the library.',
        constraints: [
          has('Miles', 'object', 'letter'),
          withValue('object', 'letter', 'room', 'library'),
        ],
      },
      {
        id: 'e2',
        kind: 'evidence',
        number: 2,
        text: "June's glass stood in the kitchen.",
        constraints: [
          has('June', 'object', 'glass'),
          withValue('object', 'glass', 'room', 'kitchen'),
        ],
      },
      {
        id: 'e3',
        kind: 'evidence',
        number: 3,
        text: 'Abel left his glove in the study.',
        constraints: [
          has('Abel', 'object', 'glove'),
          withValue('object', 'glove', 'room', 'study'),
        ],
      },
      {
        id: 'e4',
        kind: 'evidence',
        number: 4,
        text: 'Rosa\'s pipe was found in the hall.',
        constraints: [
          has('Rosa', 'object', 'pipe'),
          withValue('object', 'pipe', 'room', 'hall'),
        ],
      },
      {
        id: 'e5',
        kind: 'evidence',
        number: 5,
        text: 'The kitchen clock read 9:45; the study clock read 10:00.',
        constraints: [
          withValue('room', 'kitchen', 'time', '9:45'),
          withValue('room', 'study', 'time', '10:00'),
        ],
      },
      {
        id: 'e6',
        kind: 'evidence',
        number: 6,
        text: 'The hall clock read 10:15; the garden clock read 9:30.',
        constraints: [
          withValue('room', 'hall', 'time', '10:15'),
          withValue('room', 'garden', 'time', '9:30'),
        ],
      },
      {
        id: 't1',
        kind: 'testimony',
        number: 1,
        text: 'Vera was not in the study.',
        constraints: [not('Vera', 'room', 'study')],
      },
      {
        id: 't2',
        kind: 'testimony',
        number: 2,
        text: 'Miles did not have the key.',
        constraints: [not('Miles', 'object', 'key')],
      },
      {
        id: 't3',
        kind: 'testimony',
        number: 3,
        text: 'June was not in the hall.',
        constraints: [not('June', 'room', 'hall')],
      },
      {
        id: 't4',
        kind: 'testimony',
        number: 4,
        text: 'Abel did not have the glass.',
        constraints: [not('Abel', 'object', 'glass')],
      },
      {
        id: 't5',
        kind: 'testimony',
        number: 5,
        text: 'Rosa was not in the garden.',
        constraints: [not('Rosa', 'room', 'garden')],
      },
      {
        id: 't6',
        kind: 'testimony',
        number: 6,
        text: 'The letter was not seen at 10:00.',
        constraints: [notWith('object', 'letter', 'time', '10:00')],
      },
      {
        id: 't7',
        kind: 'testimony',
        number: 7,
        text: 'The glass was not in the study.',
        constraints: [notWith('object', 'glass', 'room', 'study')],
      },
      {
        id: 't8',
        kind: 'testimony',
        number: 8,
        text: 'The pipe was not seen at 9:15.',
        constraints: [notWith('object', 'pipe', 'time', '9:15')],
      },
    ],
  },
  {
    title: 'The Blue Garden',
    suspects: [
      { name: 'Iris', role: 'gardener' },
      { name: 'Theo', role: 'driver' },
      { name: 'Mara', role: 'cook' },
      { name: 'Silas', role: 'doctor' },
      { name: 'Nell', role: 'maid' },
    ],
    culprit: 'Silas',
    categories: [
      {
        key: 'tool',
        label: 'Tool',
        values: ['shears', 'trowel', 'rope', 'knife', 'lantern'],
      },
      {
        key: 'place',
        label: 'Place',
        values: ['greenhouse', 'fountain', 'gate', 'shed', 'path'],
      },
      {
        key: 'hour',
        label: 'Hour',
        values: ['6:10', '6:25', '6:40', '6:55', '7:10'],
      },
    ],
    solution: [
      { tool: 'shears', place: 'greenhouse', hour: '6:10' },
      { tool: 'trowel', place: 'fountain', hour: '6:25' },
      { tool: 'rope', place: 'gate', hour: '6:40' },
      { tool: 'knife', place: 'shed', hour: '6:55' },
      { tool: 'lantern', place: 'path', hour: '7:10' },
    ],
    crime: { tool: 'knife', place: 'shed', hour: '6:55' },
    clues: [
      {
        id: 'e1',
        kind: 'evidence',
        number: 1,
        text: 'Iris left the shears in the greenhouse.',
        constraints: [
          has('Iris', 'tool', 'shears'),
          withValue('tool', 'shears', 'place', 'greenhouse'),
        ],
      },
      {
        id: 'e2',
        kind: 'evidence',
        number: 2,
        text: "Theo's trowel was by the fountain.",
        constraints: [
          has('Theo', 'tool', 'trowel'),
          withValue('tool', 'trowel', 'place', 'fountain'),
        ],
      },
      {
        id: 'e3',
        kind: 'evidence',
        number: 3,
        text: "Mara's rope hung at the gate.",
        constraints: [
          has('Mara', 'tool', 'rope'),
          withValue('tool', 'rope', 'place', 'gate'),
        ],
      },
      {
        id: 'e4',
        kind: 'evidence',
        number: 4,
        text: "Nell's lantern was on the path.",
        constraints: [
          has('Nell', 'tool', 'lantern'),
          withValue('tool', 'lantern', 'place', 'path'),
        ],
      },
      {
        id: 'e5',
        kind: 'evidence',
        number: 5,
        text: 'The greenhouse clock read 6:10; the fountain clock read 6:25.',
        constraints: [
          withValue('place', 'greenhouse', 'hour', '6:10'),
          withValue('place', 'fountain', 'hour', '6:25'),
        ],
      },
      {
        id: 'e6',
        kind: 'evidence',
        number: 6,
        text: 'At the gate it was 6:40; in the shed it was 6:55.',
        constraints: [
          withValue('place', 'gate', 'hour', '6:40'),
          withValue('place', 'shed', 'hour', '6:55'),
        ],
      },
      {
        id: 't1',
        kind: 'testimony',
        number: 1,
        text: 'Iris was not at the fountain.',
        constraints: [not('Iris', 'place', 'fountain')],
      },
      {
        id: 't2',
        kind: 'testimony',
        number: 2,
        text: 'Theo did not carry the rope.',
        constraints: [not('Theo', 'tool', 'rope')],
      },
      {
        id: 't3',
        kind: 'testimony',
        number: 3,
        text: 'Mara was not in the shed.',
        constraints: [not('Mara', 'place', 'shed')],
      },
      {
        id: 't4',
        kind: 'testimony',
        number: 4,
        text: 'Nell did not carry the knife.',
        constraints: [not('Nell', 'tool', 'knife')],
      },
      {
        id: 't5',
        kind: 'testimony',
        number: 5,
        text: 'Silas was not at the gate.',
        constraints: [not('Silas', 'place', 'gate')],
      },
      {
        id: 't6',
        kind: 'testimony',
        number: 6,
        text: 'The shears were not seen at 6:55.',
        constraints: [notWith('tool', 'shears', 'hour', '6:55')],
      },
      {
        id: 't7',
        kind: 'testimony',
        number: 7,
        text: 'The trowel was not at the gate.',
        constraints: [notWith('tool', 'trowel', 'place', 'gate')],
      },
      {
        id: 't8',
        kind: 'testimony',
        number: 8,
        text: 'The rope was not seen at 6:10.',
        constraints: [notWith('tool', 'rope', 'hour', '6:10')],
      },
    ],
  },
  {
    title: 'The Green Hour',
    suspects: [
      { name: 'Ada', role: 'cook' },
      { name: 'Felix', role: 'doctor' },
      { name: 'Greta', role: 'gardener' },
      { name: 'Hugo', role: 'driver' },
      { name: 'Lena', role: 'maid' },
    ],
    culprit: 'Greta',
    categories: [
      {
        key: 'object',
        label: 'Object',
        values: ['teapot', 'scarf', 'clock', 'ledger', 'candle'],
      },
      {
        key: 'action',
        label: 'Action',
        values: ['poured', 'folded', 'wound', 'carried', 'dropped'],
      },
      {
        key: 'location',
        label: 'Location',
        values: ['kitchen', 'hall', 'study', 'garden', 'greenhouse'],
      },
    ],
    solution: [
      { object: 'teapot', action: 'poured', location: 'kitchen' },
      { object: 'scarf', action: 'folded', location: 'hall' },
      { object: 'clock', action: 'wound', location: 'study' },
      { object: 'ledger', action: 'carried', location: 'garden' },
      { object: 'candle', action: 'dropped', location: 'greenhouse' },
    ],
    crime: { object: 'clock', action: 'wound', location: 'study' },
    clues: [
      {
        id: 'e1',
        kind: 'evidence',
        number: 1,
        text: "Ada's teapot had been poured.",
        constraints: [
          has('Ada', 'object', 'teapot'),
          withValue('object', 'teapot', 'action', 'poured'),
        ],
      },
      {
        id: 'e2',
        kind: 'evidence',
        number: 2,
        text: "Felix's scarf had been folded.",
        constraints: [
          has('Felix', 'object', 'scarf'),
          withValue('object', 'scarf', 'action', 'folded'),
        ],
      },
      {
        id: 'e3',
        kind: 'evidence',
        number: 3,
        text: "Hugo's ledger had been carried.",
        constraints: [
          has('Hugo', 'object', 'ledger'),
          withValue('object', 'ledger', 'action', 'carried'),
        ],
      },
      {
        id: 'e4',
        kind: 'evidence',
        number: 4,
        text: "Lena's candle had been dropped.",
        constraints: [
          has('Lena', 'object', 'candle'),
          withValue('object', 'candle', 'action', 'dropped'),
        ],
      },
      {
        id: 'e5',
        kind: 'evidence',
        number: 5,
        text: 'The pouring happened in the kitchen; the folding in the hall.',
        constraints: [
          withValue('action', 'poured', 'location', 'kitchen'),
          withValue('action', 'folded', 'location', 'hall'),
        ],
      },
      {
        id: 'e6',
        kind: 'evidence',
        number: 6,
        text: 'The ledger was carried into the garden; the candle was dropped in the greenhouse.',
        constraints: [
          withValue('action', 'carried', 'location', 'garden'),
          withValue('action', 'dropped', 'location', 'greenhouse'),
        ],
      },
      {
        id: 't1',
        kind: 'testimony',
        number: 1,
        text: 'Ada was not in the study.',
        constraints: [not('Ada', 'location', 'study')],
      },
      {
        id: 't2',
        kind: 'testimony',
        number: 2,
        text: 'Felix did not have the clock.',
        constraints: [not('Felix', 'object', 'clock')],
      },
      {
        id: 't3',
        kind: 'testimony',
        number: 3,
        text: 'Hugo was not in the hall.',
        constraints: [not('Hugo', 'location', 'hall')],
      },
      {
        id: 't4',
        kind: 'testimony',
        number: 4,
        text: 'Lena did not have the teapot.',
        constraints: [not('Lena', 'object', 'teapot')],
      },
      {
        id: 't5',
        kind: 'testimony',
        number: 5,
        text: 'Greta was not in the garden.',
        constraints: [not('Greta', 'location', 'garden')],
      },
      {
        id: 't6',
        kind: 'testimony',
        number: 6,
        text: 'The teapot was not dropped.',
        constraints: [notWith('object', 'teapot', 'action', 'dropped')],
      },
      {
        id: 't7',
        kind: 'testimony',
        number: 7,
        text: 'The scarf was not carried.',
        constraints: [notWith('object', 'scarf', 'action', 'carried')],
      },
      {
        id: 't8',
        kind: 'testimony',
        number: 8,
        text: 'The clock was not folded.',
        constraints: [notWith('object', 'clock', 'action', 'folded')],
      },
    ],
  },
]);
