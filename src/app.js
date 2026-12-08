import {
  COLUMNS,
  EVIDENCE_TARGET,
  MARK_HINT,
  MAX_ROWS,
  MIN_ROWS,
  PHASE,
} from './engine/constants.js';
import {
  accuse,
  clearMark,
  createCase,
  evidenceCount,
  hasAllEvidence,
  isGuessMode,
  markCell,
  searchCell,
} from './engine/game.js';
import { createBoard } from './ui/board.js';
import { renderCaseFile } from './ui/case-file.js';

const VERSION = 'v1.0.0 · Quiet Grid 0.4.1';

const home = document.getElementById('home-screen');
const game = document.getElementById('game-screen');
const homeNew = document.getElementById('home-new');
const homeHow = document.getElementById('home-how');
const homeCredits = document.getElementById('home-credits');
const homeVersion = document.getElementById('home-version');
const caseTitle = document.getElementById('case-title');
const caseMeta = document.getElementById('case-meta');
const gameLog = document.getElementById('game-log');
const gameMenu = document.getElementById('game-menu');
const caseButton = document.getElementById('case-button');
const boardMount = document.getElementById('board');

const caseDialog = document.getElementById('case-dialog');
const caseClose = document.getElementById('case-close');
const caseDone = document.getElementById('case-done');
const menuDialog = document.getElementById('menu-dialog');
const menuClose = document.getElementById('menu-close');
const menuDone = document.getElementById('menu-done');
const menuHow = document.getElementById('menu-how');
const menuNew = document.getElementById('menu-new');
const menuHome = document.getElementById('menu-home');
const menuCredits = document.getElementById('menu-credits');
const infoDialog = document.getElementById('info-dialog');
const infoTitle = document.getElementById('info-title');
const infoBody = document.getElementById('info-body');
const infoClose = document.getElementById('info-close');
const infoDone = document.getElementById('info-done');
const confirmDialog = document.getElementById('confirm-dialog');
const confirmTitle = document.getElementById('confirm-title');
const confirmText = document.getElementById('confirm-text');
const confirmClose = document.getElementById('confirm-close');
const confirmCancel = document.getElementById('confirm-cancel');
const confirmOk = document.getElementById('confirm-ok');
const resultDialog = document.getElementById('result-dialog');
const resultKicker = document.getElementById('result-kicker');
const resultTitle = document.getElementById('result-title');
const resultText = document.getElementById('result-text');
const resultEvidence = document.getElementById('result-evidence');
const resultWarrants = document.getElementById('result-warrants');
const resultAccused = document.getElementById('result-accused');
const resultHome = document.getElementById('result-home');
const resultNew = document.getElementById('result-new');

let state = null;
let lastMessage = MARK_HINT;
let lastFocus = null;
let confirmCallback = null;

const board = createBoard({
  mount: boardMount,
  onActivate: handleBoardActivate,
  onClearMark: handleClearMark,
});

function setLog(message) {
  lastMessage = message;
  gameLog.textContent = message;
}

function renderGame({ focusIndex = null } = {}) {
  if (!state) return;
  const evidence = evidenceCount(state);
  const guess = isGuessMode(state);
  const allEvidence = hasAllEvidence(state);

  caseTitle.textContent = state.caseData.title;
  caseMeta.textContent = `Warrants ${state.warrants} · Evidence ${evidence}/${EVIDENCE_TARGET}${
    guess ? ' · Guess' : ''
  }`;

  if (allEvidence) caseButton.textContent = `Case file · Accuse`;
  else if (guess) caseButton.textContent = `Case file · Guess`;
  else caseButton.textContent = `Case file · ${evidence}/${EVIDENCE_TARGET}`;
  caseButton.disabled = state.phase !== PHASE.PLAYING;

  board.render(state, { focusIndex });
}

function measureRows() {
  const rect = boardMount.parentElement.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return 16;
  const border = 2;
  const gap = 1;
  const cell = (rect.width - border - gap * (COLUMNS - 1)) / COLUMNS;
  if (cell <= 0) return 16;
  const rows = Math.round((rect.height - border - gap) / (cell + gap));
  return Math.max(MIN_ROWS, Math.min(MAX_ROWS, rows));
}

function showScreen(name) {
  const onGame = name === 'game';
  home.hidden = onGame;
  game.hidden = !onGame;
}

function closeDialog(dialog) {
  if (dialog.open) dialog.close();
}

function closeAllDialogs() {
  for (const dialog of [
    caseDialog,
    menuDialog,
    infoDialog,
    confirmDialog,
    resultDialog,
  ]) {
    closeDialog(dialog);
  }
}

function showHome() {
  closeAllDialogs();
  state = null;
  boardMount.replaceChildren();
  showScreen('home');
  homeNew.focus({ preventScroll: true });
}

function startCase() {
  closeAllDialogs();
  showScreen('game');
  boardMount.replaceChildren();
  caseTitle.textContent = '';
  caseMeta.textContent = '';
  caseButton.textContent = 'Case file';
  setLog(MARK_HINT);

  requestAnimationFrame(() => {
    const rows = measureRows();
    state = createCase({ cols: COLUMNS, rows });
    renderGame();
  });
}

function appendWarrantWarning() {
  if (state.warrants <= 0 && !hasAllEvidence(state)) {
    setLog(`${lastMessage} No warrants: accusations are now guesses.`);
  }
}

function handleBoardActivate(index, action) {
  if (!state || state.phase !== PHASE.PLAYING) return;

  if (action === 'mark') {
    if (markCell(state, index)) renderGame({ focusIndex: index });
    return;
  }

  if (action === 'clear') {
    if (clearMark(state, index)) renderGame({ focusIndex: index });
    return;
  }

  if (action === 'open') {
    setLog('Already open.');
    return;
  }

  if (action !== 'search') return;

  const event = searchCell(state, index);
  if (event.type === 'no-warrants') {
    setLog('No warrants. Accuse from the Case File.');
    renderGame({ focusIndex: index });
    return;
  }
  if (event.type === 'already-open') {
    setLog('Already open.');
    return;
  }
  if (event.type === 'clue') {
    if (event.allEvidence) {
      setLog('All six evidence pieces found. Open the Case File and accuse.');
    } else if (event.clue.kind === 'flavor') {
      setLog(`Flavor clue · +1 warrant · Evidence ${event.evidence}/6.`);
    } else {
      setLog(`Evidence ${event.evidence}/6 · +1 warrant.`);
    }
  } else if (event.type === 'empty') {
    setLog(`Empty room · ${event.number} ${event.noun} nearby.`);
  }

  appendWarrantWarning();
  renderGame({ focusIndex: index });
}

function handleClearMark(index) {
  if (!state || state.phase !== PHASE.PLAYING) return;
  if (clearMark(state, index)) renderGame({ focusIndex: index });
}

function openCaseFile() {
  if (!state || state.phase !== PHASE.PLAYING) return;
  lastFocus = document.activeElement;
  renderCaseFile(caseDialog, state, {
    onAccuse: (name) => {
      const event = accuse(state, name);
      if (event.type === 'locked') {
        setLog(`Accuse locked · ${event.needed} more evidence.`);
        return;
      }
      if (event.type === 'win' || event.type === 'lose') {
        closeDialog(caseDialog);
        renderGame();
        showResult();
      }
    },
  });
  caseDialog.showModal();
  caseClose.focus({ preventScroll: true });
}

function showResult() {
  if (!state?.result) return;
  const result = state.result;
  resultKicker.textContent =
    result.kind === 'win' ? 'Case closed' : 'Case unsolved';
  resultTitle.textContent = result.title;
  resultText.textContent = result.text;
  resultEvidence.textContent = `${evidenceCount(state)}/${EVIDENCE_TARGET}`;
  resultWarrants.textContent = String(state.warrants);
  resultAccused.textContent = result.accused;
  resultDialog.showModal();
  resultTitle.focus({ preventScroll: true });
}

function openInfo(title, html) {
  infoTitle.textContent = title;
  infoBody.innerHTML = html;
  infoDialog.showModal();
  infoClose.focus({ preventScroll: true });
}

function howToHtml() {
  return [
    '<h3>Read the room</h3>',
    '<p>Tap a hidden room once to mark it. Tap a marked room to search it. Hold a mark, right-click, or press Delete to clear it.</p>',
    '<h3>Warrants</h3>',
    '<p>Each search costs <strong>1 warrant</strong>. Every clue found restores 1. A number in an open room counts clues in its eight neighbouring rooms.</p>',
    '<h3>Accuse</h3>',
    '<p>Open the Case File to read the evidence and name a suspect. Accusations unlock at <strong>6/6 evidence</strong>. If warrants reach 0 first, accusations become guesses. A wrong accusation ends the case.</p>',
  ].join('');
}

function creditsHtml() {
  return [
    `<p><strong>Closing Argument</strong> ${VERSION}</p>`,
    '<p>Cases, clues and code made in-house. No external art, audio or fonts beyond Quiet Grid.</p>',
    '<p>No account, ads or analytics. Works offline after the first load.</p>',
  ].join('');
}

function openConfirm({ title, text, label, onConfirm }) {
  confirmTitle.textContent = title;
  confirmText.textContent = text;
  confirmOk.textContent = label;
  confirmCallback = onConfirm;
  confirmDialog.showModal();
  confirmCancel.focus({ preventScroll: true });
}

function requestNewCase() {
  if (!state || state.phase !== PHASE.PLAYING) {
    startCase();
    return;
  }
  openConfirm({
    title: 'Start a new case?',
    text: 'The current case will be lost.',
    label: 'New case',
    onConfirm: startCase,
  });
}

function requestHome() {
  if (!state || state.phase !== PHASE.PLAYING) {
    showHome();
    return;
  }
  openConfirm({
    title: 'Leave this case?',
    text: 'The current case will be lost.',
    label: 'Leave',
    onConfirm: showHome,
  });
}

homeVersion.textContent = VERSION;

homeNew.addEventListener('click', startCase);
homeHow.addEventListener('click', () => openInfo('How to play', howToHtml()));
homeCredits.addEventListener('click', () =>
  openInfo('Credits', creditsHtml()),
);

gameMenu.addEventListener('click', () => {
  lastFocus = gameMenu;
  menuDialog.showModal();
  menuClose.focus({ preventScroll: true });
});
caseButton.addEventListener('click', openCaseFile);

caseClose.addEventListener('click', () => closeDialog(caseDialog));
caseDone.addEventListener('click', () => closeDialog(caseDialog));
caseDialog.addEventListener('click', (event) => {
  if (event.target === caseDialog) closeDialog(caseDialog);
});
caseDialog.addEventListener('close', () => {
  if (lastFocus && document.contains(lastFocus)) {
    lastFocus.focus({ preventScroll: true });
  }
});

menuClose.addEventListener('click', () => closeDialog(menuDialog));
menuDone.addEventListener('click', () => closeDialog(menuDialog));
menuDialog.addEventListener('click', (event) => {
  if (event.target === menuDialog) closeDialog(menuDialog);
});
menuHow.addEventListener('click', () => {
  closeDialog(menuDialog);
  openInfo('How to play', howToHtml());
});
menuCredits.addEventListener('click', () => {
  closeDialog(menuDialog);
  openInfo('Credits', creditsHtml());
});
menuNew.addEventListener('click', () => {
  closeDialog(menuDialog);
  requestNewCase();
});
menuHome.addEventListener('click', () => {
  closeDialog(menuDialog);
  requestHome();
});

infoClose.addEventListener('click', () => closeDialog(infoDialog));
infoDone.addEventListener('click', () => closeDialog(infoDialog));
infoDialog.addEventListener('click', (event) => {
  if (event.target === infoDialog) closeDialog(infoDialog);
});

confirmClose.addEventListener('click', () => closeDialog(confirmDialog));
confirmCancel.addEventListener('click', () => closeDialog(confirmDialog));
confirmDialog.addEventListener('click', (event) => {
  if (event.target === confirmDialog) closeDialog(confirmDialog);
});
confirmOk.addEventListener('click', () => {
  const callback = confirmCallback;
  confirmCallback = null;
  closeDialog(confirmDialog);
  callback?.();
});

resultDialog.addEventListener('cancel', (event) => event.preventDefault());
resultNew.addEventListener('click', () => {
  closeDialog(resultDialog);
  startCase();
});
resultHome.addEventListener('click', () => {
  closeDialog(resultDialog);
  showHome();
});

window.addEventListener('resize', () => {
  // Keep the existing case; the grid rows are fixed for its lifetime. The
  // cells compress rather than restarting a case on orientation changes.
  if (state) renderGame();
});

if (new URLSearchParams(location.search).has('debug')) {
  window.__CA__ = {
    getState: () => state,
    startCase,
    showHome,
    openCaseFile,
    fillEvidence() {
      if (!state) return;
      for (const cell of state.cells) {
        if (
          (cell.type === 'clue' || cell.type === 'scene') &&
          cell.clue.kind !== 'flavor' &&
          !state.caseData.found.includes(cell.clue)
        ) {
          state.caseData.found.push(cell.clue);
        }
      }
      renderGame();
    },
  };
}
