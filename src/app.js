import { createFeedback } from './styles/vendor/quiet-grid/quiet-grid-feedback.js';
import { BUILD_ID, BUILD_STAMPED } from './build.js';
import { closingArgumentKit, CUE } from './audio/feedback-kit.js';
import {
  createAnaLoader,
  TRACK_CACHE,
  TRACK_FADE_IN,
  TRACK_FADE_OUT,
  TRACK_FALLBACK_MS,
} from './audio/ana-track.js';
import { loadSettings, loadLocale, saveLocale, saveSettings } from './storage/settings.js';
import { clearCase, loadCase, saveCase } from './storage/save.js';
import {
  getLocale,
  initI18n,
  normalizeLocale,
  plural,
  t,
} from './i18n/index.js';
import {
  EVIDENCE_TARGET,
  PHASE,
} from './engine/constants.js';
import {
  accuse,
  clearMark,
  createCase,
  evidenceCount,
  hasAllEvidence,
  hasAllSuspects,
  leadSummary,
  markCell,
  searchCell,
  suspectCount,
} from './engine/game.js';
import { createBoard } from './ui/board.js';
import { renderCaseFile } from './ui/case-file.js';
import { homeModel } from './ui/home.js';
import { CASE_LEVELS, levelForState } from './engine/levels.js';
import { pauseModel } from './ui/pause.js';

const root = document.getElementById('app');
const home = document.getElementById('home-screen');
const game = document.getElementById('game-screen');
const homePlay = document.getElementById('home-play');
const homeContinue = document.getElementById('home-continue');
const homeContinueLabel = document.getElementById('home-continue-label');
const homeContinueMeta = document.getElementById('home-continue-meta');
const homeLevelLabel = document.getElementById('home-level-label');
const homeHow = document.getElementById('home-how');
const homeSettings = document.getElementById('home-settings');
const caseWarrants = document.getElementById('case-warrants');
const caseEvidence = document.getElementById('case-evidence');
const caseSuspects = document.getElementById('case-suspects');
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
const resultSuspects = document.getElementById('result-suspects');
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
const settingsBuild = document.getElementById('settings-build');
const themeButtons = [...settingsDialog.querySelectorAll('[data-setting="theme"]')];
const motionButtons = [...settingsDialog.querySelectorAll('[data-setting="reduceMotion"]')];
const languageButtons = [
  ...settingsDialog.querySelectorAll('[data-setting="language"]'),
];

/* ------------------------------------------------------------- locale --- */

// Precedence: an explicit `?lang=` wins and persists, then the stored choice,
// then English. The UI locale never rewrites an existing case.
const urlLocale = new URLSearchParams(location.search).get('lang');
const initialLocale = urlLocale ? normalizeLocale(urlLocale) : loadLocale();
initI18n(initialLocale);
if (urlLocale) saveLocale(initialLocale);

let state = null;
let savedGame = null;
let lastFocus = null;
let confirmCallback = null;
let prefs = loadSettings();
let currentSettings = { ...prefs };
let hapticsState = { supported: true, reason: null };
let pauseOpener = null;
let pauseSuppressedUntil = 0;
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
  gameLog.textContent = message;
}

function leadHint() {
  if (state?.caseData?.leadEnabled === false) {
    return t('status.numbersOnly');
  }
  const lead = leadSummary(state);
  return lead.count
    ? t('status.leadHint', { lead: lead.label })
    : t('status.markHint');
}

function leadSuffix() {
  const lead = leadSummary(state);
  return lead.count ? t('status.leadSuffix', { lead: lead.label }) : '';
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
  if (!homeContinue) return;
  homeContinue.hidden = !model.continue;

  const levelRows = [
    { button: homePlay, label: homeLevelLabel, level: model.levels[0] },
  ];
  for (const row of levelRows) {
    if (!row.button || !row.level) continue;
    row.button.classList.toggle('ds-home__row--primary', row.level.primary);
    row.label.textContent = row.level.label;
    row.button.setAttribute('aria-label', row.level.ariaLabel);
  }

  homeContinue.classList.toggle('ds-home__row--primary', Boolean(model.continue));
  if (model.continue) {
    homeContinueLabel.textContent = model.continue.label;
    homeContinueMeta.textContent = model.continue.meta;
    homeContinue.setAttribute('aria-label', model.continue.ariaLabel);
  } else {
    homeContinueMeta.textContent = '';
    homeContinue.removeAttribute('aria-label');
  }
}

function focusHomePrimary() {
  const target = savedGame && homeContinue ? homeContinue : homePlay;
  target.focus({ preventScroll: true });
}

/* ------------------------------------------------------------- build --- */

function buildMeta() {
  const content = document.querySelector('meta[name="app-build"]')?.content;
  return content && !content.startsWith('__') ? content : '';
}

function recoverToNewBuild(reason, { startNewCase = false } = {}) {
  if (startNewCase) {
    try {
      sessionStorage.setItem('closing-argument.pending-new', '1');
    } catch (error) {}
  }
  const key = `closing-argument.recover.${reason}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch (error) {}
  const reload = () => location.reload();
  const dropCaches =
    'caches' in window
      ? caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((name) => name.indexOf('closing-argument-') === 0)
                .map((name) => caches.delete(name)),
            ),
          )
          .catch(() => {})
      : Promise.resolve();
  const unregister =
    navigator.serviceWorker && navigator.serviceWorker.getRegistrations
      ? navigator.serviceWorker
          .getRegistrations()
          .then((registrations) =>
            Promise.all(registrations.map((registration) => registration.unregister())),
          )
          .catch(() => {})
      : Promise.resolve();
  Promise.all([dropCaches, unregister]).then(reload, reload);
}

function loadedBuildIsStale() {
  if (!BUILD_STAMPED) return false;
  const meta = buildMeta();
  return Boolean(meta && meta !== BUILD_ID);
}

function checkDeployedBuild() {
  if (!BUILD_STAMPED) return Promise.resolve();
  return fetch(`./version.json?ts=${Date.now()}`, { cache: 'no-store' })
    .then((response) => (response.ok ? response.json() : null))
    .then((info) => {
      if (info && info.buildId && info.buildId !== BUILD_ID) {
        recoverToNewBuild(`live-${info.buildId}`);
      }
    })
    .catch(() => {});
}

function hapticsHint() {
  switch (hapticsState.reason) {
    case 'ios':
      return t('settings.hintIos');
    case 'android-firefox':
      return t('settings.hintAndroidFirefox');
    case 'no-api':
      return t('settings.hintNoApi');
    default:
      return t('settings.hintDefault');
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
  for (const button of languageButtons) {
    button.setAttribute(
      'aria-pressed',
      String(getLocale() === button.dataset.value),
    );
  }
  if (settingsBuild) {
    settingsBuild.textContent = t('settings.build', {
      id: BUILD_STAMPED ? BUILD_ID : buildMeta() || 'dev',
    });
  }

  let status;
  const pausedBySheet =
    settingsDialog.open ||
    infoDialog.open ||
    confirmDialog.open ||
    resultDialog.open;
  if (!next.sound || !next.music) {
    status = t('settings.ambientOff');
  } else if (pausedBySheet) {
    status = t('settings.ambientPaused');
  } else {
    switch (engineState.track.status) {
      case 'ready':
        status = t('settings.anaReady');
        break;
      case 'loading':
        status = t('settings.anaLoading');
        break;
      case 'error':
      case 'unavailable':
        status = t('settings.ambientUnavailable');
        break;
      case 'off':
        status = t('settings.ambientOff');
        break;
      default:
        status = t('settings.ambientIdle');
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

/**
 * Fill every static string in index.html from the active dictionary. The HTML
 * keeps English as its no-JS fallback; this pass makes the shell follow the
 * chosen locale.
 */
function applyStaticTranslations() {
  for (const node of document.querySelectorAll('[data-i18n]')) {
    node.textContent = t(node.dataset.i18n);
  }
  for (const node of document.querySelectorAll('[data-i18n-aria-label]')) {
    node.setAttribute('aria-label', t(node.dataset.i18nAriaLabel));
  }
  document.title = t('meta.title');
  const description = document.querySelector('meta[name="description"]');
  if (description) description.setAttribute('content', t('meta.description'));
}

/**
 * Switch the UI language without touching the current case. The case keeps the
 * language it was generated in; only the interface, log line and aria names are
 * rebuilt. Progress, warrants and marks are left exactly as they are.
 */
function applyLocale(locale, { persist = true } = {}) {
  const next = initI18n(locale);
  if (persist) saveLocale(next);
  document.documentElement.lang = next;
  document.documentElement.dataset.locale = next;
  applyStaticTranslations();
  refreshHome();
  if (state && state.phase === PHASE.PLAYING) {
    if (!game.hidden) renderGame();
    setLog(leadHint());
  }
  updatePause();
  syncSettings();
  return next;
}

function setLocale(locale) {
  applyLocale(locale, { persist: true });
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
  const suspects = suspectCount(state);
  const allEvidence = hasAllEvidence(state);
  const allSuspects = hasAllSuspects(state);
  const suspectsTotal = state.caseData.suspects.length;

  caseWarrants.textContent = String(state.warrants);
  caseEvidence.textContent = `${evidence}/${EVIDENCE_TARGET}`;
  caseSuspects.textContent = `${suspects}/${suspectsTotal}`;

  const ready = allEvidence && allSuspects && state.phase === PHASE.PLAYING;
  caseButton.disabled = !ready;
  caseButton.classList.toggle('is-ready', ready);
  caseButton.setAttribute(
    'aria-label',
    t(ready ? 'game.caseFileOpenAria' : 'game.caseFileLockedAria', {
      evidence,
      suspects,
      total: EVIDENCE_TARGET,
      suspectTotal: suspectsTotal,
    }),
  );

  board.render(state, { focusIndex });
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
  focusHomePrimary();
}

function startCase(level = CASE_LEVELS[0]) {
  if (loadedBuildIsStale()) {
    // Never build a case from an old JS bundle: on a stale client the seed
    // selection can be the version that produced the same case every time.
    recoverToNewBuild(`js-${buildMeta()}`, { startNewCase: true });
    return;
  }
  clearCase();
  closeAllDialogs();
  showScreen('game');
  boardMount.replaceChildren();
  caseButton.disabled = true;
  setLog(t('status.markHint'));

  let launched = false;
  const launch = () => {
    if (launched) return;
    launched = true;
    state = createCase({
      cols: level.cols,
      rows: level.rows,
      warrants: level.warrants,
      lead: level.lead !== false,
      locale: getLocale(),
    });
    saveCase(state);
    playCue(CUE.start);
    renderGame();
    setLog(leadHint());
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
  setLog(leadHint());
  renderGame();
  updateAmbient();
  gamePause.focus({ preventScroll: true });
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
  // Pause is only opened from the header (or automatically); focus always
  // returns to that button when the overlay closes.
  pauseOpener = gamePause;
  if (!pauseDialog.open) pauseDialog.showModal();
  requestAnimationFrame(() => pauseResume.focus({ preventScroll: true }));
  updateAmbient();
}

function closePause() {
  if (!pauseDialog.open) return;
  pauseDialog.close();
}

function resumeGame() {
  const opener = pauseOpener;
  // Do not immediately auto-pause again if the page briefly reports hidden.
  pauseSuppressedUntil = Date.now() + 600;
  closePause();
  if (opener) restoreFocus(opener);
  updateAmbient();
}

function requestRestart() {
  if (!state || state.phase !== PHASE.PLAYING) {
    startCase(levelForState(state));
    return;
  }
  const level = levelForState(state);
  openConfirm({
    title: t('confirm.restartTitle'),
    text: t('confirm.restartText'),
    label: t('confirm.restartLabel'),
    onConfirm: () => startCase(level),
    opener: pauseRestart,
  });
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
    setLog(t('status.alreadyOpen'));
    return;
  }

  if (action !== 'search') return;

  const event = searchCell(state, index);
  const suspectsTotal = state.caseData.suspects.length;
  if (event.type === 'no-warrants') {
    playCue(CUE.locked);
    setLog(
      hasAllEvidence(state) && hasAllSuspects(state)
        ? t('status.noWarrantsReady')
        : t('status.noWarrantsLost'),
    );
    renderGame({ focusIndex: index });
    return;
  }
  if (event.type === 'already-open') {
    setLog(t('status.alreadyOpen'));
    return;
  }
  if (event.type === 'lost') {
    playCue(CUE.lose);
    renderGame();
    showResult();
    return;
  }
  if (event.type === 'suspect') {
    playCue(CUE.clue);
    const suspect = state.caseData.suspects.find(
      (entry) => entry.name === event.suspect,
    );
    const person = suspect
      ? `${event.suspect}, ${suspect.role}`
      : event.suspect;
    setLog(
      t('status.suspectFound', {
        person,
        suspects: event.suspects,
        total: suspectsTotal,
        lead: leadSuffix(),
      }),
    );
  } else if (event.type === 'clue') {
    playCue(CUE.clue);
    if (event.allEvidence && hasAllSuspects(state)) {
      setLog(t('status.allFound'));
    } else if (event.allEvidence) {
      setLog(t('status.allEvidence'));
    } else {
      setLog(
        t('status.evidenceGain', {
          evidence: event.evidence,
          total: EVIDENCE_TARGET,
          lead: leadSuffix(),
        }),
      );
    }
  } else if (event.type === 'empty') {
    playCue(CUE.open);
    setLog(
      t('status.emptyRoom', {
        number: event.number,
        nearby: plural('counts.nearby', event.number),
        lead: leadSuffix(),
      }),
    );
  }

  persist();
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
  if (
    !state ||
    state.phase !== PHASE.PLAYING ||
    !hasAllEvidence(state) ||
    !hasAllSuspects(state)
  ) {
    return;
  }
  lastFocus = document.activeElement;
  playCue(CUE.caseOpen);
  renderCaseFile(caseDialog, state, {
    onAccuse: (name) => {
      const event = accuse(state, name);
      if (event.type !== 'win' && event.type !== 'lose') return;
      clearCase();
      playCue(event.type === 'win' ? CUE.win : CUE.lose);
      closeDialog(caseDialog);
      renderGame();
      showResult();
    },
    onDeductionChange: () => {
      persist();
      renderGame();
    },
  });
  caseDialog.showModal();
  caseClose.focus({ preventScroll: true });
}

function showResult() {
  if (!state?.result) return;
  clearCase();
  const result = state.result;
  resultKicker.textContent = t(
    result.kind === 'win' ? 'result.kickerWin' : 'result.kickerLose',
  );
  resultTitle.textContent = result.title;
  resultText.textContent = result.text;
  resultEvidence.textContent = `${evidenceCount(state)}/${EVIDENCE_TARGET}`;
  resultWarrants.textContent = String(state.warrants);
  resultSuspects.textContent = `${suspectCount(state)}/${
    state.caseData.suspects.length
  }`;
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
  return t('howTo.body');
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
    title: t('confirm.leaveTitle'),
    text: t('confirm.leaveText'),
    label: t('confirm.leaveLabel'),
    onConfirm: showHome,
    opener: pauseHome,
  });
}

function requestNewCase(level, opener) {
  if (loadCase()) {
    openConfirm({
      title: t('confirm.newTitle'),
      text: t('confirm.newText'),
      label: t('confirm.newLabel'),
      onConfirm: () => startCase(level),
      opener,
    });
    return;
  }
  startCase(level);
}

function handleHomePlay() {
  requestNewCase(CASE_LEVELS[0], homePlay);
}

function handleHomeContinue() {
  if (loadCase()) {
    resumeCase();
    return;
  }
  refreshHome();
}

root.addEventListener('pointerdown', () => feedback.unlock(), { passive: true });
root.addEventListener('keydown', () => feedback.unlock());

homePlay.addEventListener('click', handleHomePlay);
homeContinue?.addEventListener('click', handleHomeContinue);
homeHow.addEventListener('click', () => openInfo(t('howTo.title'), howToHtml()));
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
pauseSettings.addEventListener('click', openSettings);
pauseHow.addEventListener('click', () => openInfo(t('howTo.title'), howToHtml()));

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
for (const button of languageButtons) {
  button.addEventListener('click', () => setLocale(button.dataset.value));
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
  const level = levelForState(state);
  closeDialog(resultDialog);
  startCase(level);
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
  if (Date.now() < pauseSuppressedUntil) return;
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

let pendingNewCase = false;
try {
  pendingNewCase = sessionStorage.getItem('closing-argument.pending-new') === '1';
  if (pendingNewCase) sessionStorage.removeItem('closing-argument.pending-new');
} catch (error) {}

applyLocale(initialLocale, { persist: false });
applyTheme();
if (pendingNewCase) startCase();
checkDeployedBuild();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkDeployedBuild();
});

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
    openHowTo: () => openInfo(t('howTo.title'), howToHtml()),
    setTheme: (theme) => setPref({ theme }),
    setLocale: (locale) => setLocale(locale),
    getLocale: () => getLocale(),
    getPrefs: () => ({ ...prefs }),
    getLead: () => leadSummary(state),
    getSuspects: () => suspectCount(state),
    search: (index) => handleBoardActivate(index, 'search'),
    render: () => renderGame(),
    fillEvidence() {
      if (!state) return;
      for (const cell of state.cells) {
        if (
          (cell.type === 'clue' || cell.type === 'scene') &&
          cell.clue.kind === 'evidence' &&
          !state.caseData.found.some(
            (entry) =>
              entry.kind === cell.clue.kind && entry.text === cell.clue.text,
          )
        ) {
          state.caseData.found.push(cell.clue);
        }
      }
      renderGame();
    },
  };
}
