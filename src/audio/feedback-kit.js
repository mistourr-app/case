/**
 * Closing Argument — Quiet Grid feedback cue kit.
 *
 * A quiet paper-and-room palette: no sirens, no casino chimes. The engine owns
 * mixing, unlock, settings, haptics and the single AudioContext; this file owns
 * the detective's identity and event vocabulary.
 */

export const CUE = Object.freeze({
  start: 'start',
  mark: 'mark',
  clear: 'clear',
  open: 'open',
  flavor: 'flavor',
  clue: 'clue',
  caseOpen: 'caseOpen',
  locked: 'locked',
  win: 'win',
  lose: 'lose',
});

export const closingArgumentKit = Object.freeze({
  id: 'closing-argument',
  version: 1,
  trim: 0.9,
  haptics: { minIntervalMs: 35 },
  cues: {
    [CUE.start]: {
      kind: 'oneShot',
      family: 'ui',
      cooldownMs: 300,
      priority: 1,
      haptic: 'none',
      recipe: {
        duration: 0.38,
        level: 0.7,
        voices: [
          {
            kind: 'osc',
            wave: 'sine',
            freq: 131,
            freqEnd: 124,
            glide: 0.2,
            gain: 0.1,
            attack: 0.012,
            hold: 0.04,
            decay: 0.3,
            filter: { type: 'lowpass', freq: 420, q: 0.4 },
          },
          {
            kind: 'noise',
            gain: 0.04,
            attack: 0.006,
            hold: 0.004,
            decay: 0.16,
            filter: { type: 'bandpass', freq: 900, freqEnd: 600, q: 0.9 },
          },
        ],
      },
    },

    [CUE.mark]: {
      kind: 'oneShot',
      family: 'place',
      cooldownMs: 45,
      priority: 2,
      haptic: 'tick',
      recipe: {
        duration: 0.075,
        level: 0.8,
        voices: [
          {
            kind: 'noise',
            gain: 0.22,
            attack: 0.002,
            hold: 0.001,
            decay: 0.03,
            filter: { type: 'bandpass', freq: 1800, freqEnd: 1350, q: 1.25 },
          },
          {
            kind: 'osc',
            wave: 'triangle',
            freq: 196,
            freqEnd: 182,
            glide: 0.04,
            gain: 0.08,
            attack: 0.003,
            hold: 0.002,
            decay: 0.035,
            filter: { type: 'lowpass', freq: 900, q: 0.4 },
          },
        ],
      },
    },

    [CUE.clear]: {
      kind: 'oneShot',
      family: 'place',
      cooldownMs: 45,
      priority: 2,
      haptic: 'tick',
      recipe: {
        duration: 0.13,
        level: 0.7,
        voices: [
          {
            kind: 'noise',
            gain: 0.22,
            attack: 0.015,
            hold: 0.006,
            decay: 0.09,
            filter: { type: 'lowpass', freq: 1200, freqEnd: 700, q: 0.5 },
          },
          {
            kind: 'osc',
            wave: 'sine',
            freq: 148,
            freqEnd: 128,
            glide: 0.06,
            gain: 0.06,
            attack: 0.008,
            hold: 0.004,
            decay: 0.07,
            filter: { type: 'lowpass', freq: 320, q: 0.4 },
          },
        ],
      },
    },

    [CUE.open]: {
      kind: 'oneShot',
      family: 'place',
      cooldownMs: 55,
      priority: 1,
      haptic: 'tick',
      recipe: {
        duration: 0.13,
        level: 0.65,
        voices: [
          {
            kind: 'noise',
            gain: 0.18,
            attack: 0.006,
            hold: 0.004,
            decay: 0.09,
            filter: { type: 'bandpass', freq: 1000, freqEnd: 620, q: 0.9 },
          },
          {
            kind: 'osc',
            wave: 'sine',
            freq: 155,
            freqEnd: 146,
            glide: 0.05,
            gain: 0.04,
            attack: 0.004,
            hold: 0.003,
            decay: 0.05,
            filter: { type: 'lowpass', freq: 380, q: 0.4 },
          },
        ],
      },
    },

    [CUE.flavor]: {
      kind: 'oneShot',
      family: 'discovery',
      cooldownMs: 60,
      priority: 2,
      haptic: 'tick',
      recipe: {
        duration: 0.08,
        level: 0.55,
        voices: [
          {
            kind: 'noise',
            gain: 0.16,
            attack: 0.003,
            hold: 0.002,
            decay: 0.04,
            filter: { type: 'bandpass', freq: 1700, freqEnd: 1250, q: 1.3 },
          },
          {
            kind: 'osc',
            wave: 'sine',
            freq: 262,
            freqEnd: 252,
            glide: 0.035,
            gain: 0.04,
            attack: 0.003,
            hold: 0.002,
            decay: 0.04,
            filter: { type: 'lowpass', freq: 1100, q: 0.4 },
          },
        ],
      },
    },

    [CUE.clue]: {
      kind: 'oneShot',
      family: 'discovery',
      cooldownMs: 220,
      priority: 4,
      haptic: 'nudge',
      recipe: {
        duration: 0.36,
        level: 0.9,
        voices: [
          {
            kind: 'osc',
            wave: 'sine',
            freq: 392,
            freqEnd: 392,
            gain: 0.13,
            attack: 0.008,
            hold: 0.03,
            decay: 0.3,
            filter: { type: 'lowpass', freq: 2400, q: 0.4 },
          },
          {
            kind: 'osc',
            wave: 'sine',
            freq: 587,
            freqEnd: 583,
            glide: 0.12,
            gain: 0.08,
            attack: 0.01,
            hold: 0.02,
            decay: 0.26,
            filter: { type: 'lowpass', freq: 3200, q: 0.4 },
          },
          {
            kind: 'noise',
            gain: 0.05,
            attack: 0.004,
            hold: 0.003,
            decay: 0.12,
            filter: { type: 'bandpass', freq: 1900, freqEnd: 1400, q: 1 },
          },
        ],
      },
    },

    [CUE.caseOpen]: {
      kind: 'oneShot',
      family: 'ui',
      cooldownMs: 250,
      priority: 1,
      haptic: 'none',
      recipe: {
        duration: 0.2,
        level: 0.6,
        voices: [
          {
            kind: 'noise',
            gain: 0.2,
            attack: 0.008,
            hold: 0.006,
            decay: 0.14,
            filter: { type: 'bandpass', freq: 1250, freqEnd: 720, q: 0.9 },
          },
          {
            kind: 'osc',
            wave: 'sine',
            freq: 146,
            freqEnd: 136,
            glide: 0.1,
            gain: 0.04,
            attack: 0.006,
            hold: 0.005,
            decay: 0.09,
            filter: { type: 'lowpass', freq: 360, q: 0.4 },
          },
        ],
      },
    },

    [CUE.locked]: {
      kind: 'oneShot',
      family: 'feedback',
      cooldownMs: 300,
      priority: 5,
      haptic: 'thud',
      recipe: {
        duration: 0.2,
        level: 0.75,
        voices: [
          {
            kind: 'osc',
            wave: 'triangle',
            freq: 132,
            freqEnd: 94,
            glide: 0.1,
            gain: 0.16,
            attack: 0.004,
            hold: 0.008,
            decay: 0.16,
            filter: { type: 'lowpass', freq: 300, q: 0.5 },
          },
          {
            kind: 'noise',
            gain: 0.06,
            attack: 0.003,
            hold: 0.002,
            decay: 0.06,
            filter: { type: 'lowpass', freq: 500, freqEnd: 300, q: 0.5 },
          },
        ],
      },
    },

    [CUE.win]: {
      kind: 'oneShot',
      family: 'outcome',
      cooldownMs: 1200,
      priority: 7,
      haptic: 'win',
      recipe: {
        duration: 0.95,
        level: 0.9,
        voices: [
          {
            kind: 'osc',
            wave: 'sine',
            freq: 196,
            gain: 0.1,
            attack: 0.02,
            hold: 0.08,
            decay: 0.8,
            filter: { type: 'lowpass', freq: 1000, q: 0.4 },
          },
          {
            kind: 'osc',
            wave: 'sine',
            freq: 247,
            gain: 0.07,
            attack: 0.03,
            hold: 0.08,
            decay: 0.78,
            filter: { type: 'lowpass', freq: 1200, q: 0.4 },
          },
          {
            kind: 'osc',
            wave: 'sine',
            freq: 294,
            gain: 0.05,
            attack: 0.04,
            hold: 0.08,
            decay: 0.75,
            filter: { type: 'lowpass', freq: 1400, q: 0.4 },
          },
        ],
      },
    },

    [CUE.lose]: {
      kind: 'oneShot',
      family: 'outcome',
      cooldownMs: 1200,
      priority: 7,
      haptic: 'lose',
      recipe: {
        duration: 0.85,
        level: 0.85,
        voices: [
          {
            kind: 'osc',
            wave: 'sine',
            freq: 174,
            freqEnd: 128,
            glide: 0.55,
            gain: 0.13,
            attack: 0.02,
            hold: 0.06,
            decay: 0.7,
            filter: { type: 'lowpass', freq: 520, q: 0.4 },
          },
          {
            kind: 'noise',
            gain: 0.035,
            attack: 0.02,
            hold: 0.02,
            decay: 0.45,
            filter: { type: 'lowpass', freq: 400, freqEnd: 220, q: 0.5 },
          },
        ],
      },
    },
  },
  events(event) {
    if (!event || typeof event.type !== 'string') return null;
    switch (event.type) {
      case 'mark':
        return CUE.mark;
      case 'clear':
        return CUE.clear;
      case 'open':
        return CUE.open;
      case 'flavor':
        return CUE.flavor;
      case 'clue':
        return CUE.clue;
      case 'caseOpen':
        return CUE.caseOpen;
      case 'locked':
        return CUE.locked;
      case 'win':
        return CUE.win;
      case 'lose':
        return CUE.lose;
      default:
        return null;
    }
  },
});
