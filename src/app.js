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
import { homeModel } from './ui/home.js';
import { pauseModel } from './ui/pause.js';

const VERSION = 'v1.2.0 · Quiet Grid 0.4.6';

const root = document.getElementById('app');
const home = document.getElementById('home-screen');
const game = document.getElementById('game-screen');
const homePlay = document.getElementById('home-play');
const homePlayMeta = document.getElementById('home-play-meta');
const homeHow = document.getElementById('home-how');
const homeCredits = document.getElementById('home-credits');
const homeSettings = document.getElementById('home-settings');
const caseTitle = document.getElementById('case-title');
const caseMeta = document.getElementById('case-meta');
const gameLog = document.getElementById('game-log');
const gamePause = document.getElementById('game-pause');
const caseButton = document.getElementById('case-button');
const boardMount = document.getElementById('board');

const pauseDialog = document.getElementById('pause-dialog');
const pauseTitle = document.getElementById('pause-title');
const pauseMeta = document.getElementById('pause-meta');
const pauseBody = document.getElementById('pause-body');
const pauseResume = document.getElementById('pause-resume');
const pauseHome = document.getElementById('pause-home');
const pauseRestart = document.getElementById('pause-restart');
const pauseCredits = document.getElementById('pause-credits');
const pauseSettings = document.getElementById('pause-settings');
const pauseHow = document.getElementById('pause-how');
const caseDialog = document.getElementById('case-dialog');
const caseClose = document.getElementById('case-close');
const caseDone = document.getElementById('case-done');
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
const themeButtons = [...settingsDialog.querySelectorAll('[data-setting="theme"]')];
const motionButtons = [...settingsDialog.querySelectorAll('[data-setting="reduceMotion"]')];

let state = null;
let savedGame = null;
let lastMessage = MARK_HINT;
let lastFocus = null;
let confirmCallback = null;
let prefs = loadSettings();
let currentSettings = { ...prefs };
let hapticsState = { supported: true, reason: null };
let pauseOpener = null;
let settingsOpener = null;
let infoOpener = null;
let confirmOpener = null;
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
    save: (next) => saveSettings({ ...prefs, ...next }),
  },
  onStatus: (status) => {
    currentSettings = status.settings;
    prefs = { ...prefs, ...status.settings };
    hapticsState = status.haptics;
    syncSettings();
  },
  onChange: (next) => {
    currentSettings = next;
    prefs = { ...prefs, ...next };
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

function refreshHome() {
  savedGame = loadCase();
  const model = homeModel(savedGame);
  homePlayMeta.hidden = !model.hasSave;
  homePlayMeta.textContent = model.meta;
  if (model.hasSave) homePlay.setAttribute('aria-label', model.ariaLabel);
  else homePlay.removeAttribute('aria-label');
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

  for (const button of themeButtons) {
    button.setAttribute('aria-pressed', String(prefs.theme === button.dataset.value));
  }
  for (const button of motionButtons) {
    button.setAttribute(
      'aria-pressed',
      String(prefs.reduceMotion === button.dataset.value),
    );
  }

  let status;
  const pausedBySheet =
    settingsDialog.open ||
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

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

function resolvedTheme() {
  if (prefs.theme === 'light' || prefs.theme === 'dark') return prefs.theme;
  return darkQuery.matches ? 'dark' : 'light';
}

function applyTheme() {
  const html = document.documentElement;
  const resolved = resolvedTheme();
  html.dataset.theme = resolved;
  html.style.colorScheme = resolved;
  html.dataset.dsTheme = resolved === 'dark' ? 'sweeper-case-dark' : 'sweeper-case';
  const reduced =
    prefs.reduceMotion === 'on' ||
    (prefs.reduceMotion === 'system' && motionQuery.matches);
  html.dataset.motion = reduced ? 'reduced' : 'full';
  const themeColor = resolved === 'dark' ? '#1c1b18' : '#f3efe4';
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute('content', themeColor);
  });
  syncSettings();
}

function setPref(patch) {
  prefs = { ...prefs, ...patch };
  saveSettings(prefs);
  applyTheme();
}

function updateAmbient() {
  const playing = Boolean(
    state &&
      state.phase === PHASE.PLAYING &&
      !game.hidden &&
      !settingsDialog.open &&
      !infoDialog.open &&
      !confirmDialog.open &&
      !resultDialog.open,
  );
  feedback.setAmbient(playing);
}

function restoreFocus(target) {
  if (!target || !target.isConnected) return;
  if (target.closest('[hidden]')) return;
  const owner = target.closest('dialog');
  if (owner && !owner.open) return;
  const focusTarget = () => {
    if (!target.isConnected) return;
    if (target.closest('[hidden]')) return;
    const currentOwner = target.closest('dialog');
    if (currentOwner && !currentOwner.open) return;
    // A newer modal may have opened before a delayed restore runs. Never pull
    // focus out of it (for example after Escape then an immediate re-pause).
    if (document.querySelector('dialog[open]') && !currentOwner) return;
    target.focus({ preventScroll: true });
  };
  // Native dialog close restores focus on its own schedule; keep re-locking
  // the intended target across the next frames and the following task so it
  // cannot land back on <body>.
  requestAnimationFrame(() => {
    focusTarget();
    requestAnimationFrame(focusTarget);
  });
  setTimeout(focusTarget, 0);
  setTimeout(focusTarget, 40);
  setTimeout(focusTarget, 150);
}

function openSettings() {
  syncSettings();
  settingsOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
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
    pauseDialog,
    caseDialog,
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
  homePlay.focus({ preventScroll: true });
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

  let launched = false;
  const launch = () => {
    if (launched) return;
    launched = true;
    const rows = measureRows();
    state = createCase({ cols: COLUMNS, rows });
    saveCase(state);
    playCue(CUE.start);
    renderGame();
    updateAmbient();
  };
  requestAnimationFrame(launch);
  // Background tabs can stop frames; the timeout still starts the case.
  setTimeout(launch, 120);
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

/* -------------------------------------------------------------- pause --- */

function updatePause() {
  const model = pauseModel(state);
  pauseTitle.textContent = model.title;
  pauseMeta.textContent = model.meta;
  pauseBody.textContent = model.description;
}

function openPause() {
  if (!state || state.phase !== PHASE.PLAYING) return;
  if (pauseDialog.open) return;
  persist();
  updatePause();
  const active = document.activeElement;
  pauseOpener =
    active instanceof HTMLElement &&
    active !== document.body &&
    active !== document.documentElement &&
    active.isConnected &&
    !active.closest('[hidden]')
      ? active
      : gamePause;
  if (!pauseDialog.open) pauseDialog.showModal();
  requestAnimationFrame(() => pauseResume.focus({ preventScroll: true }));
  updateAmbient();
}

function closePause() {
  if (!pauseDialog.open) return;
  pauseDialog.close();
}

function resumeGame() {
  closePause();
  updateAmbient();
}

function requestRestart() {
  if (!state || state.phase !== PHASE.PLAYING) {
    startCase();
    return;
  }
  openConfirm({
    title: 'Restart this case?',
    text: 'The current case will be lost and a new one will start.',
    label: 'Restart',
    onConfirm: startCase,
    opener: pauseRestart,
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
  infoOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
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
    '<p>Your current case is saved on this device after every mark and search. Leave to Home and press <strong>Play</strong> to resume it.</p>',
  ].join('');
}

function creditsHtml() {
  return [
    `<p><strong>CASE</strong> ${VERSION}</p>`,
    '<p>Cases, clues and code made in-house. No account, ads or analytics. Works offline after the first load.</p>',
    '<p>Ambient music: “Ana” provided by mobygratis. Typefaces: Inter and JetBrains Mono, SIL Open Font License 1.1.</p>',
  ].join('');
}

function openConfirm({ title, text, label, onConfirm, opener }) {
  confirmTitle.textContent = title;
  confirmText.textContent = text;
  confirmOk.textContent = label;
  confirmCallback = onConfirm;
  confirmOpener =
    opener ||
    (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  confirmDialog.showModal();
  confirmCancel.focus({ preventScroll: true });
  updateAmbient();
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
    opener: pauseHome,
  });
}

function handleHomePlay() {
  if (loadCase()) {
    resumeCase();
    return;
  }
  startCase();
}

root.addEventListener('pointerdown', () => feedback.unlock(), { passive: true });
root.addEventListener('keydown', () => feedback.unlock());

homePlay.addEventListener('click', handleHomePlay);
homeHow.addEventListener('click', () => openInfo('How to play', howToHtml()));
homeCredits.addEventListener('click', () =>
  openInfo('Credits', creditsHtml()),
);
homeSettings.addEventListener('click', openSettings);

gamePause.addEventListener('click', () => {
  playCue(CUE.caseOpen);
  openPause();
});
caseButton.addEventListener('click', openCaseFile);

caseClose.addEventListener('click', () => closeDialog(caseDialog));
caseDone.addEventListener('click', () => closeDialog(caseDialog));
caseDialog.addEventListener('click', (event) => {
  if (event.target === caseDialog) closeDialog(caseDialog);
});
caseDialog.addEventListener('close', () => {
  restoreFocus(lastFocus);
  lastFocus = null;
});

pauseDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  resumeGame();
});
pauseDialog.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !pauseDialog.open) return;
  event.preventDefault();
  event.stopPropagation();
  resumeGame();
});
pauseDialog.addEventListener('close', () => {
  const opener = pauseOpener;
  pauseOpener = null;
  restoreFocus(opener);
  updateAmbient();
});
pauseResume.addEventListener('click', () => {
  playCue(CUE.open);
  resumeGame();
});
pauseHome.addEventListener('click', requestHome);
pauseRestart.addEventListener('click', requestRestart);
pauseCredits.addEventListener('click', () => openInfo('Credits', creditsHtml()));
pauseSettings.addEventListener('click', openSettings);
pauseHow.addEventListener('click', () => openInfo('How to play', howToHtml()));

infoClose.addEventListener('click', () => closeDialog(infoDialog));
infoDone.addEventListener('click', () => closeDialog(infoDialog));
infoDialog.addEventListener('click', (event) => {
  if (event.target === infoDialog) closeDialog(infoDialog);
});
infoDialog.addEventListener('close', () => {
  restoreFocus(infoOpener);
  infoOpener = null;
  updateAmbient();
});

settingsClose.addEventListener('click', () => closeDialog(settingsDialog));
settingsDone.addEventListener('click', () => closeDialog(settingsDialog));
settingsDialog.addEventListener('click', (event) => {
  if (event.target === settingsDialog) closeDialog(settingsDialog);
});
settingsDialog.addEventListener('close', () => {
  restoreFocus(settingsOpener);
  settingsOpener = null;
  updateAmbient();
});
for (const button of themeButtons) {
  button.addEventListener('click', () => setPref({ theme: button.dataset.value }));
}
for (const button of motionButtons) {
  button.addEventListener('click', () =>
    setPref({ reduceMotion: button.dataset.value }),
  );
}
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
confirmDialog.addEventListener('close', () => {
  confirmCallback = null;
  restoreFocus(confirmOpener);
  confirmOpener = null;
  updateAmbient();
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

window.addEventListener('pagehide', () => {
  if (state?.phase === PHASE.PLAYING) saveCase(state);
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (state?.phase !== PHASE.PLAYING) return;
  saveCase(state);
  const sheetOpen =
    caseDialog.open ||
    infoDialog.open ||
    confirmDialog.open ||
    settingsDialog.open ||
    resultDialog.open;
  if (!pauseDialog.open && !sheetOpen) openPause();
});

darkQuery.addEventListener('change', applyTheme);
motionQuery.addEventListener('change', applyTheme);

refreshHome();
applyTheme();

if (new URLSearchParams(location.search).has('debug')) {
  window.__CA__ = {
    getState: () => state,
    getSettings: () => feedback.getSettings(),
    getFeedbackState: () => feedback.getState(),
    startCase,
    showHome,
    resumeCase,
    openCaseFile,
    openPause,
    resumeGame,
    openSettings,
    openHowTo: () => openInfo('How to play', howToHtml()),
    openCredits: () => openInfo('Credits', creditsHtml()),
    setTheme: (theme) => setPref({ theme }),
    getPrefs: () => ({ ...prefs }),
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
