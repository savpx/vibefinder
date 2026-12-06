/*
 * Tiny Web Audio arcade blips. No audio files and no library.
 *
 * One blip is an oscillator -> envelope gain -> master gain -> lowpass ->
 * destination. The master keeps the whole set quiet; the filter removes the
 * square-wave harshness. Every call is best-effort: a missing AudioContext, a
 * construction failure, or a resume rejection leaves the site silent and
 * usable without logging anything.
 */

const PRESETS = {
  click: { from: 900, to: 700, ms: 60, wave: 'square', gain: 0.30 },
  select: { from: 500, to: 900, ms: 90, wave: 'square', gain: 0.30 },
  back: { from: 700, to: 400, ms: 80, wave: 'triangle', gain: 0.30 },
  result: { notes: [440, 660, 880], ms: 120, overlapMs: 30, wave: 'square', gain: 0.26 },
  error: { from: 200, to: 120, ms: 150, wave: 'sawtooth', gain: 0.24 },
};

const MASTER_GAIN = 0.35;
const FILTER_HZ = 3500;
const ATTACK_S = 0.005;
const TAIL_S = 0.02;
const MAX_VOICES = 3;
const REPEAT_MS = 30;
const SFX_STORAGE_KEY = 'vibefinder:sfx:v1';

let context = null;
let master = null;
let unavailable = false;
let voices = [];
const lastPlayed = new Map();

function readEnabled() {
  try {
    return window.localStorage.getItem(SFX_STORAGE_KEY) !== 'off';
  } catch (error) {
    return true;
  }
}

let enabled = readEnabled();

export function isEnabled() {
  return enabled;
}

/**
 * Turn all interface blips on or off and remember the choice. Best-effort:
 * a blocked store keeps the in-memory value for this page only.
 */
export function setEnabled(next) {
  enabled = Boolean(next);
  try {
    window.localStorage.setItem(SFX_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch (error) {
    /* A blocked store keeps the toggle working for this visit. */
  }
  if (master && context) {
    try {
      master.gain.setValueAtTime(enabled ? MASTER_GAIN : 0, context.currentTime);
    } catch (error) {
      /* A closed context is already silent. */
    }
  }
  if (enabled) unlock();
  return enabled;
}

function ensureContext() {
  if (unavailable) return null;
  if (context) return context;

  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (typeof AudioContextCtor !== 'function') {
    unavailable = true;
    return null;
  }

  try {
    context = new AudioContextCtor();
    master = context.createGain();
    master.gain.value = enabled ? MASTER_GAIN : 0;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = FILTER_HZ;
    master.connect(filter);
    filter.connect(context.destination);
  } catch (error) {
    context = null;
    master = null;
    unavailable = true;
    return null;
  }

  return context;
}

/**
 * Create or resume the AudioContext. Safe to call on every gesture and when
 * AudioContext is unsupported: it never throws.
 */
export function unlock() {
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state === 'running' || ctx.state === 'closed') return;
  try {
    const resumed = ctx.resume();
    if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
  } catch (error) {
    /* Silent: the browser declined to resume. */
  }
}

function noteList(preset) {
  if (Array.isArray(preset.notes)) {
    const step = (preset.ms - (preset.overlapMs || 0)) / 1000;
    return preset.notes.map((frequency, index) => ({
      from: frequency,
      to: frequency,
      start: index * step,
      end: index * step + preset.ms / 1000,
    }));
  }
  return [{
    from: preset.from,
    to: preset.to,
    start: 0,
    end: preset.ms / 1000,
  }];
}

function peakVoices(notes) {
  let peak = 0;
  notes.forEach((note) => {
    let count = 0;
    notes.forEach((other) => {
      if (other.start <= note.start && note.start < other.end) count += 1;
    });
    if (count > peak) peak = count;
  });
  return peak;
}

function scheduleNote(preset, note) {
  const start = context.currentTime + 0.005 + note.start;
  const end = start + preset.ms / 1000;

  const osc = context.createOscillator();
  const envelope = context.createGain();
  osc.type = preset.wave;
  osc.frequency.setValueAtTime(Math.max(note.from, 1), start);
  if (note.to !== note.from) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(note.to, 1), end);
  }

  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.linearRampToValueAtTime(preset.gain, start + ATTACK_S);
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(envelope);
  envelope.connect(master);
  osc.start(start);
  osc.stop(end + TAIL_S);

  const voice = { osc, end: end + TAIL_S };
  voices.push(voice);
  osc.onended = () => {
    const index = voices.indexOf(voice);
    if (index >= 0) voices.splice(index, 1);
    try {
      osc.disconnect();
      envelope.disconnect();
    } catch (error) {
      /* Already disconnected. */
    }
  };
}

/**
 * Play one interface blip. Unknown names, unsupported browsers, suspended
 * contexts, a muted module, a fourth concurrent voice, and repeats within
 * 30 ms are ignored.
 */
export function play(name) {
  if (!enabled) return;
  const preset = PRESETS[name];
  if (!preset || unavailable) return;

  unlock();
  if (!context || !master || context.state !== 'running') return;

  const now = performance.now();
  const last = lastPlayed.get(name);
  if (last !== undefined && now - last < REPEAT_MS) return;

  voices = voices.filter((voice) => voice.end > context.currentTime);
  const notes = noteList(preset);
  if (voices.length + peakVoices(notes) > MAX_VOICES) return;

  lastPlayed.set(name, now);
  try {
    notes.forEach((note) => scheduleNote(preset, note));
  } catch (error) {
    /* Silent: a partially scheduled blip is harmless. */
  }
}

export const sfx = { play, unlock, setEnabled, isEnabled };

document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
document.addEventListener('keydown', unlock, { capture: true });
