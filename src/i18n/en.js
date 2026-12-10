/**
 * Closing Argument — English copy.
 *
 * Every visible string and accessible name lives here. The brand name and
 * wordmark are deliberately identical in both dictionaries: "A Quiet Case" is
 * the product name and is never translated. Everything else is UI copy.
 *
 * Plural entries are objects with `one`/`other` (English) or
 * `one`/`few`/`many` (Russian); `plural()` picks the form for the count.
 */

export const BRAND = Object.freeze({
  name: 'A Quiet Case',
  kicker: 'A QUIET',
  wordmark: 'CASE',
  tagline: 'The room is the witness.',
  description:
    'A quiet case. Clues, suspects and warrants, worked through by hand. Offline, no accounts, no noise.',
});

export const en = {
  brand: BRAND,

  meta: {
    title: BRAND.name,
    description: BRAND.description,
  },

  levels: {
    micro: 'Play',
  },

  home: {
    mainAria: 'Main',
    continue: 'Continue',
    play: 'Play',
    meta: '{warrants} warrants · {evidence}/{total} evidence · {suspects}/{suspectTotal} suspects',
    continueAria:
      'Continue saved case {title}, {warrants} warrants, {evidence} of {total} evidence, {suspects} of {suspectTotal} suspects',
    startAria: 'Start {label} case, {cols} by {rows}, {warrants} warrants',
    settings: 'Settings',
    howToPlay: 'How to play',
  },

  game: {
    warrants: 'Warrants',
    evidence: 'Evidence',
    suspects: 'Suspects',
    boardAria: 'Case board',
    gridAria: 'Room grid',
    pauseAria: 'Pause',
    caseFileLocked: 'Case file locked',
    caseFileLockedAria:
      'Case file locked, evidence {evidence} of {total}, suspects {suspects} of {suspectTotal}',
    caseFileOpenAria:
      'Open case file, evidence {evidence} of {total}, suspects {suspects} of {suspectTotal}',
  },

  status: {
    markHint: 'Tap a highlighted room to search. Tap to mark, hold to clear.',
    numbersOnly: 'Read the numbers. Tap to mark, hold to clear.',
    leadHint: '{lead}. One find is hidden in this sector.',
    leadSuffix: ' · {lead}',
    alreadyOpen: 'Already open.',
    noWarrantsReady:
      'No warrants left. Open the Case File and accuse when ready.',
    noWarrantsLost: 'No warrants. The case can no longer be closed.',
    suspectFound:
      'Suspect found · {person} · Suspects {suspects}/{total}{lead}.',
    allFound:
      'All evidence and suspects found. The Case File is unlocked; accuse when ready.',
    allEvidence: 'All six evidence pieces found. Find the remaining suspects.',
    evidenceGain: 'Evidence {evidence}/{total} · +1 warrant{lead}.',
    emptyRoom: 'Empty room · {number} {nearby}{lead}.',
  },

  counts: {
    rooms: {
      one: 'Lead · {count} room',
      other: 'Lead · {count} rooms',
    },
    nearby: {
      one: 'find nearby',
      other: 'finds nearby',
    },
    adjacentFind: {
      one: ', 1 adjacent find',
      other: ', {count} adjacent finds',
    },
  },

  lead: {
    closed: 'Lead · closed',
  },

  board: {
    rowCol: 'Row {row}, column {col}',
    hiddenRoom: ', hidden room',
    leadCandidate: ', lead candidate',
    marked: ', marked',
    suspect: ', suspect: {name}',
    role: ', {role}',
    scene: ', crime scene, evidence: {text}',
    clue: ', evidence clue: {text}',
    openRoom: ', open room',
    openRoomNumber: ', open room, {number} {nearby}',
  },

  pause: {
    title: 'Paused',
    metaFallback: 'Warrants {warrants} · Evidence {evidence}/{total}',
    description: 'The board is hidden. Your case is saved on this device.',
    resume: 'Resume',
  },

  caseFile: {
    title: 'Case file',
    closeAria: 'Close case file',
    defaultDescription:
      'Five people, one room, and a version of events that does not quite fit.',
    crimeFact: 'Crime fact · {values}',
    evidenceLabel: 'Evidence · {found}/{total}',
    noEvidence: 'No evidence found yet.',
    deduction: 'Deduction',
    deductionLock: 'Find all six evidence and five suspects to unlock.',
    suspectColumn: 'Suspect',
    suspectsLabel: 'Suspects · {found}/{total}',
    notFound: '{role} · not found',
    accuse: 'Accuse',
    accuseAria: 'Accuse {name}',
  },

  result: {
    kickerWin: 'Case closed',
    kickerLose: 'Case unsolved',
    warrantsTitle: 'Out of warrants.',
    warrantsText:
      'Warrants exhausted. Evidence {evidence}/{total} · Suspects {suspects}/{total}.',
    winTitle: 'Case closed.',
    winText: '{name} was the culprit. The case is closed.',
    loseTitle: 'Wrong accusation.',
    loseText: '{name} is innocent. The real culprit was {culprit}.',
    newCase: 'New case',
  },

  common: {
    home: 'Home',
    close: 'Close',
    cancel: 'Cancel',
    continue: 'Continue',
  },

  confirm: {
    restartTitle: 'Restart this case?',
    restartText: 'The current case will be lost and a new one will start.',
    restartLabel: 'Restart',
    leaveTitle: 'Leave this case?',
    leaveText: 'Your current case is saved. You can continue it from Home.',
    leaveLabel: 'Leave',
    newTitle: 'Start a new case?',
    newText: 'Current case will be lost.',
    newLabel: 'New case',
  },

  settings: {
    title: 'Settings',
    closeAria: 'Close settings',
    appearance: 'Appearance',
    theme: 'Theme',
    themeHelper: 'System follows your device.',
    system: 'System',
    light: 'Light',
    dark: 'Dark',
    motion: 'Reduce motion',
    motionHelper: 'Turn off movement and fades.',
    on: 'On',
    off: 'Off',
    languageSection: 'Language',
    language: 'Language',
    languageHelper:
      'The interface and new cases. A saved case keeps the language it was created in.',
    languageEn: 'English',
    languageRu: 'Русский',
    soundSection: 'Sound',
    sound: 'Sound',
    soundHelper: 'Paper, room and a quiet verdict.',
    ambient: 'Ambient',
    ambientHelper: 'The “Ana” track. Silence when unavailable.',
    haptics: 'Haptics',
    hapticsHelper: 'A short pulse for marks and evidence.',
    volume: 'Volume',
    credits:
      'Ambient music: "Ana" provided by mobygratis. Sound and haptics are independent; the game is fully playable with all off.',
    build: 'Build {id}',
    hintIos: 'Haptics are not available on iPhone or iPad in this browser.',
    hintAndroidFirefox: 'Use Chrome for haptics on Android.',
    hintNoApi: 'This browser does not support haptics.',
    hintDefault: 'Haptics are not available in this browser.',
    ambientOff: 'Ambient off',
    ambientPaused: 'Ambient paused',
    anaReady: 'Ana ready',
    anaLoading: 'Ana loading',
    ambientUnavailable: 'Ambient unavailable — silence',
    ambientIdle: 'Ambient idle',
  },

  howTo: {
    title: 'How to play',
    body: [
      '<h3>Search the board</h3>',
      '<p>The case is a 5×5 board with six evidence clues and five suspects hidden among empty rooms. Tap a hidden room once to mark it, tap a marked room to search it, and hold, right-click or press Delete to clear the mark.</p>',
      '<h3>Read the numbers</h3>',
      '<p>A number in an open room counts the evidence clues and suspects in its eight neighbouring rooms. A 0 means nothing nearby.</p>',
      '<h3>Warrants</h3>',
      '<p>You start with 5 warrants. Finding evidence or a suspect returns 1; an empty room spends 1. If warrants reach 0 before all eleven are found, the case is lost.</p>',
      '<h3>Find everyone</h3>',
      '<p>Find all six evidence clues and all five suspects.</p>',
      '<h3>Deduction</h3>',
      "<p>The Case File opens once all six evidence and five suspects are found. It holds three categories with five values each. The grid is optional — fill it in if it helps. The crime fact gives the culprit's three values.</p>",
      '<h3>Accuse</h3>',
      '<p>With the Case File open you may accuse any suspect without filling the grid. A wrong accusation ends the case.</p>',
      '<h3>Saved cases</h3>',
      '<p>Your case is saved on this device. <strong>Continue</strong> resumes the saved case; <strong>Play</strong> starts a new one.</p>',
    ].join(''),
  },
};

export default en;
