import { createFeedback } from './styles/vendor/quiet-grid/quiet-grid-feedback.js';
import { closingArgumentKit, CUE } from './audio/feedback-kit.js';
import {
  createAnaLoader,
  TRACK_CACHE,
  TRACK_FADE_IN,
  TRACK_FADE_OUT,
  TRACK_FALLBACK_MS,
} from './audio/ana-track.js';
import { loadSettings, saveSettings } from './storage/settings.js';
import { clearCase, loadCase, saveCase } from './storage/save.js';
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

const VERSION = 'v1.2.0 · Quiet Grid 0.4.4';

const root = document.getElementById('app');
const home = document.getElementById('home-screen');
const game = document.getElementById('game-screen');
const homeContinue = document.getElementById('home-continue');
const homeContinueMeta = document.getElementById('home-continue-meta');
const homeNew = document.getElementById('home-new');
const homeHow = document.getElementById('home-how');
const homeCredits = document.getElementById('home-credits');
const homeSettings = document.getElementById('home-settings');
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
const menuSettings = document.getElementById('menu-settings');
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

const settingsDialog = document.getElementById('settings-dialog');
const settingsClose = document.getElementById('settings-close');
const settingsDone = document.getElementById('settings-done');
const settingsSound = document.getElementById('settings-sound');
const settingsMusic = document.getElementById('settings-music');
const settingsHaptics = document.getElementById('settings-haptics');
const settingsVolume = document.getElementById('settings-volume');
const settingsVolumeValue = document.getElementById('settings-volume-value');
const settingsHapticsHint = document.getElementById('settings-haptics-hint');
const settingsMusicStatus = document.getElementById('settings-music-status');

let state = null;
let savedGame = null;
let lastMessage = MARK_HINT;
let lastFocus = null;
let confirmCallback = null;
let currentSettings = loadSettings();
let hapticsState = { supported: true, reason: null };
const anaLoader = createAnaLoader();

const feedback = createFeedback({
  cueKit: closingArgumentKit,
  sound: currentSettings.sound,
  music: currentSettings.music,
  haptics: currentSettings.haptics,
  volume: currentSettings.volume,
  track: {
    enabled: true,
    fallbackAfterMs: TRACK_FALLBACK_MS,
    url: new URL('./assets/audio/moby/ana.mp3', document.baseURI).href,
    cacheName: TRACK_CACHE,
    loop: true,
    gain: 1,
    fadeIn: TRACK_FADE_IN,
    fadeOut: TRACK_FADE_OUT,
    loader: anaLoader,
  },
  storage: {
    load: () => loadSettings(),
    save: (next) => saveSettings(next),
  },
  onStatus: (status) => {
    currentSettings = status.settings;
    hapticsState = status.haptics;
    syncSettings();
  },
  onChange: (next) => {
    currentSettings = next;
    syncSettings();
  },
});
currentSettings = feedback.getSettings();
hapticsState = feedback.getState().haptics;

const board = createBoard({
  mount: boardMount,
  onActivate: handleBoardActivate,
  onClearMark: handleClearMark,
});

function setLog(message) {
  lastMessage = message;
  gameLog.textContent = message;
}

function playCue(cue) {
  feedback.play(cue);
  feedback.vibrate(cue);
}

function persist() {
  if (state?.phase === PHASE.PLAYING) saveCase(state);
}

function renumberHome() {
  let index = 1;
  for (const row of home.querySelectorAll('.ds-home__row')) {
    if (row.hidden) continue;
    const badge = row.querySelector('[data-home-index]');
    if (badge) badge.textContent = String(index).padStart(2, '0');
    index += 1;
  }
}

function refreshHome() {
  savedGame = loadCase();
  homeContinue.hidden = !savedGame;
  if (savedGame) {
    const evidence = evidenceCount(savedGame);
    homeContinueMeta.textContent = `${savedGame.caseData.title} · ${savedGame.warrants} warrants · ${evidence}/${EVIDENCE_TARGET}`;
    homeContinue.setAttribute(
      'aria-label',
      `Continue ${savedGame.caseData.title}, ${savedGame.warrants} warrants, ${evidence} of ${EVIDENCE_TARGET} evidence`,
    );
  } else {
    homeContinueMeta.textContent = '';
    homeContinue.removeAttribute('aria-label');
  }
  renumberHome();
}

function hapticsHint() {
  switch (hapticsState.reason) {
    case 'ios':
      return 'Haptics are not available on iPhone or iPad in this browser.';
    case 'android-firefox':
      return 'Use Chrome for haptics on Android.';
    case 'no-api':
      return 'This browser does not support haptics.';
    default:
      return 'Haptics are not available in this browser.';
  }
}

function syncSettings() {
  const next = feedback.getSettings();
  const engineState = feedback.getState();
  hapticsState = engineState.haptics;

  settingsSound.setAttribute('aria-checked', String(next.sound));
  settingsMusic.setAttribute('aria-checked', String(next.music));
  settingsHaptics.setAttribute('aria-checked', String(next.haptics));

  const supported = Boolean(engineState.haptics.supported);
  settingsHaptics.disabled = !supported;
  settingsHaptics.setAttribute('aria-disabled', String(!supported));
  settingsHapticsHint.hidden = supported;
  settingsHapticsHint.textContent = supported ? '' : hapticsHint();

  settingsVolume.value = String(next.volume);
  settingsVolumeValue.textContent = String(next.volume);
  settingsVolume.style.setProperty('--_fill', `${next.volume}%`);

  let status;
  const pausedBySheet =
    settingsDialog.open ||
    menuDialog.open ||
    infoDialog.open ||
    confirmDialog.open ||
    resultDialog.open;
  if (!next.sound || !next.music) {
    status = 'Ambient off';
  } else if (pausedBySheet) {
    status = 'Ambient paused';
  } else {
    switch (engineState.track.status) {
      case 'ready':
        status = 'Ana ready';
        break;
      case 'loading':
        status = 'Ana loading';
        break;
      case 'error':
      case 'unavailable':
        status = 'Ambient unavailable — silence';
        break;
      case 'off':
        status = 'Ambient off';
        break;
      default:
        status = 'Ambient idle';
    }
  }
  settingsMusicStatus.textContent = status;
}

function updateAmbient() {
  const playing = Boolean(
    state &&
      state.phase === PHASE.PLAYING &&
      !game.hidden &&
      !settingsDialog.open &&
      !menuDialog.open &&
      !infoDialog.open &&
      !confirmDialog.open &&
      !resultDialog.open,
  );
  feedback.setAmbient(playing);
}

function openSettings() {
  syncSettings();
  settingsDialog.showModal();
  settingsClose.focus({ preventScroll: true });
  updateAmbient();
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
    settingsDialog,
    resultDialog,
  ]) {
    closeDialog(dialog);
  }
}

function showHome() {
  if (state?.phase === PHASE.PLAYING) saveCase(state);
  closeAllDialogs();
  state = null;
  boardMount.replaceChildren();
  showScreen('home');
  updateAmbient();
  refreshHome();
  const target = homeContinue.hidden ? homeNew : homeContinue;
  target.focus({ preventScroll: true });
}

function startCase() {
  clearCase();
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
    saveCase(state);
    playCue(CUE.start);
    renderGame();
    updateAmbient();
  });
}

function resumeCase() {
  const saved = loadCase();
  if (!saved) {
    refreshHome();
    return;
  }
  closeAllDialogs();
  state = saved;
  showScreen('game');
  boardMount.replaceChildren();
  setLog(MARK_HINT);
  renderGame();
  updateAmbient();
  caseButton.focus({ preventScroll: true });
}

function appendWarrantWarning() {
  if (state.warrants <= 0 && !hasAllEvidence(state)) {
    setLog(`${lastMessage} No warrants: accusations are now guesses.`);
  }
}

function handleBoardActivate(index, action) {
  if (!state || state.phase !== PHASE.PLAYING) return;

  if (action === 'mark') {
    if (markCell(state, index)) {
      playCue(CUE.mark);
      persist();
      renderGame({ focusIndex: index });
    }
    return;
  }

  if (action === 'clear') {
    if (clearMark(state, index)) {
      playCue(CUE.clear);
      persist();
      renderGame({ focusIndex: index });
    }
    return;
  }

  if (action === 'open') {
    setLog('Already open.');
    return;
  }

  if (action !== 'search') return;

  const event = searchCell(state, index);
  if (event.type === 'no-warrants') {
    playCue(CUE.locked);
    setLog('No warrants. Accuse from the Case File.');
    renderGame({ focusIndex: index });
    return;
  }
  if (event.type === 'already-open') {
    setLog('Already open.');
    return;
  }
  if (event.type === 'clue') {
    playCue(event.clue.kind === 'flavor' ? CUE.flavor : CUE.clue);
    if (event.allEvidence) {
      setLog('All six evidence pieces found. Open the Case File and accuse.');
    } else if (event.clue.kind === 'flavor') {
      setLog(`Flavor clue · +1 warrant · Evidence ${event.evidence}/6.`);
    } else {
      setLog(`Evidence ${event.evidence}/6 · +1 warrant.`);
    }
  } else if (event.type === 'empty') {
    playCue(CUE.open);
    setLog(`Empty room · ${event.number} ${event.noun} nearby.`);
  }

  persist();
  appendWarrantWarning();
  renderGame({ focusIndex: index });
}

function handleClearMark(index) {
  if (!state || state.phase !== PHASE.PLAYING) return;
  if (clearMark(state, index)) {
    playCue(CUE.clear);
    persist();
    renderGame({ focusIndex: index });
  }
}

function openCaseFile() {
  if (!state || state.phase !== PHASE.PLAYING) return;
  lastFocus = document.activeElement;
  playCue(CUE.caseOpen);
  renderCaseFile(caseDialog, state, {
    onAccuse: (name) => {
      const event = accuse(state, name);
      if (event.type === 'locked') {
        playCue(CUE.locked);
        setLog(`Accuse locked · ${event.needed} more evidence.`);
        return;
      }
      if (event.type === 'win' || event.type === 'lose') {
        clearCase();
        playCue(event.type === 'win' ? CUE.win : CUE.lose);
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
  clearCase();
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
  updateAmbient();
}

function openInfo(title, html) {
  infoTitle.textContent = title;
  infoBody.innerHTML = html;
  infoDialog.showModal();
  infoClose.focus({ preventScroll: true });
  updateAmbient();
}

function howToHtml() {
  return [
    '<h3>Read the room</h3>',
    '<p>Tap a hidden room once to mark it. Tap a marked room to search it. Hold a mark, right-click, or press Delete to clear it.</p>',
    '<h3>Warrants</h3>',
    '<p>Each search costs <strong>1 warrant</strong>. Every clue found restores 1. A number in an open room counts clues in its eight neighbouring rooms.</p>',
    '<h3>Accuse</h3>',
    '<p>Open the Case File to read the evidence and name a suspect. Accusations unlock at <strong>6/6 evidence</strong>. If warrants reach 0 first, accusations become guesses. A wrong accusation ends the case.</p>',
    '<h3>Saved cases</h3>',
    '<p>Your current case is saved on this device after every mark and search. Leave to Home and press <strong>Continue</strong> to resume it.</p>',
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
  updateAmbient();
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
    text: 'Your current case is saved. You can continue it from Home.',
    label: 'Leave',
    onConfirm: showHome,
  });
}

function handleHomeNew() {
  if (!loadCase()) {
    startCase();
    return;
  }
  openConfirm({
    title: 'Start a new case?',
    text: 'The saved case will be lost.',
    label: 'New case',
    onConfirm: startCase,
  });
}

homeVersion.textContent = VERSION;

root.addEventListener('pointerdown', () => feedback.unlock(), { passive: true });
root.addEventListener('keydown', () => feedback.unlock());

homeContinue.addEventListener('click', resumeCase);
homeNew.addEventListener('click', handleHomeNew);
homeHow.addEventListener('click', () => openInfo('How to play', howToHtml()));
homeCredits.addEventListener('click', () =>
  openInfo('Credits', creditsHtml()),
);
homeSettings.addEventListener('click', openSettings);

gameMenu.addEventListener('click', () => {
  lastFocus = gameMenu;
  menuDialog.showModal();
  menuClose.focus({ preventScroll: true });
  updateAmbient();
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
menuDialog.addEventListener('close', updateAmbient);
menuHow.addEventListener('click', () => {
  closeDialog(menuDialog);
  openInfo('How to play', howToHtml());
});
menuSettings.addEventListener('click', () => {
  closeDialog(menuDialog);
  openSettings();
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
infoDialog.addEventListener('close', updateAmbient);

settingsClose.addEventListener('click', () => closeDialog(settingsDialog));
settingsDone.addEventListener('click', () => closeDialog(settingsDialog));
settingsDialog.addEventListener('click', (event) => {
  if (event.target === settingsDialog) closeDialog(settingsDialog);
});
settingsDialog.addEventListener('close', updateAmbient);
settingsSound.addEventListener('click', () => {
  const next = !feedback.getSettings().sound;
  feedback.setEnabled('sound', next);
  if (next) feedback.play(CUE.open);
  updateAmbient();
});
settingsMusic.addEventListener('click', () => {
  const next = !feedback.getSettings().music;
  feedback.setEnabled('music', next);
  updateAmbient();
});
settingsHaptics.addEventListener('click', () => {
  const next = !feedback.getSettings().haptics;
  feedback.setEnabled('haptics', next);
  if (next) feedback.vibrate('press');
});
settingsVolume.addEventListener('input', () => {
  const volume = Number(settingsVolume.value);
  feedback.setVolume(volume);
  settingsVolumeValue.textContent = String(volume);
  settingsVolume.style.setProperty('--_fill', `${volume}%`);
});

confirmClose.addEventListener('click', () => closeDialog(confirmDialog));
confirmCancel.addEventListener('click', () => closeDialog(confirmDialog));
confirmDialog.addEventListener('click', (event) => {
  if (event.target === confirmDialog) closeDialog(confirmDialog);
});
confirmDialog.addEventListener('close', updateAmbient);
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

window.addEventListener('pagehide', () => {
  if (state?.phase === PHASE.PLAYING) saveCase(state);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state?.phase === PHASE.PLAYING) saveCase(state);
});

refreshHome();
syncSettings();

if (new URLSearchParams(location.search).has('debug')) {
  window.__CA__ = {
    getState: () => state,
    getSettings: () => feedback.getSettings(),
    getFeedbackState: () => feedback.getState(),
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
