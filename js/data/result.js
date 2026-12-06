import { questions } from './questions.js?v=43';
import { vibeThemes } from './themes.js?v=47';

/*
 * Last completed result, so a reload on #/vibe can show the same sky instead
 * of dropping the visitor back to the home screen. Storage is best-effort: a
 * blocked store behaves like "no saved result", and a malformed record is
 * discarded instead of being rendered.
 */
export const RESULT_STORAGE_KEY = 'vibefinder:result:v1';
export const RESULT_SCHEMA_VERSION = 1;

const questionById = new Map(questions.map((question) => [question.id, question]));

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isUnit(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

function sanitizeAnswers(source) {
  if (!isObject(source)) return null;
  const keys = Object.keys(source);
  if (!keys.length) return null;
  const answers = {};
  for (let index = 0; index < keys.length; index += 1) {
    const id = keys[index];
    const question = questionById.get(id);
    const value = source[id];
    if (!question) return null;
    if (!Number.isInteger(value) || value < 0 || value >= question.options.length) return null;
    answers[id] = value;
  }
  return answers;
}

function sanitizeRanked(source) {
  if (!Array.isArray(source) || !source.length) return null;
  if (source.length > Object.keys(vibeThemes).length) return null;
  const seen = new Set();
  const ranked = [];
  for (let index = 0; index < source.length; index += 1) {
    const entry = source[index];
    if (!isObject(entry)) return null;
    const { id, norm } = entry;
    if (typeof id !== 'string' || !Object.hasOwn(vibeThemes, id) || seen.has(id)) return null;
    if (!isUnit(norm)) return null;
    seen.add(id);
    ranked.push({ id, norm });
  }
  return ranked;
}

function sanitizePoint(source, rankedLength) {
  if (!isObject(source) || !isUnit(source.x) || !isUnit(source.y)) return null;
  if (!Array.isArray(source.shares) || source.shares.length !== rankedLength) return null;
  if (!source.shares.every(isUnit)) return null;
  return {
    x: source.x,
    y: source.y,
    shares: source.shares.slice(),
    noSignal: Boolean(source.noSignal),
  };
}

function sanitizeTop(source) {
  if (!Array.isArray(source) || source.length > 3) return null;
  const seen = new Set();
  const top = [];
  for (let index = 0; index < source.length; index += 1) {
    const id = source[index];
    if (typeof id !== 'string' || !Object.hasOwn(vibeThemes, id) || seen.has(id)) return null;
    seen.add(id);
    top.push(id);
  }
  return top;
}

function sanitizeResult(source) {
  if (!isObject(source)) return null;
  if (source.version !== RESULT_SCHEMA_VERSION) return null;

  const vibe = source.vibe;
  if (typeof vibe !== 'string' || !Object.hasOwn(vibeThemes, vibe)) return null;

  const ranked = sanitizeRanked(source.ranked);
  if (!ranked || ranked[0].id !== vibe) return null;

  const point = sanitizePoint(source.point, ranked.length);
  if (!point) return null;

  const top = sanitizeTop(source.top);
  if (!top) return null;
  if (!point.noSignal && !top.length) return null;
  const rankedIds = ranked.map((entry) => entry.id);
  if (!top.every((id) => rankedIds.includes(id))) return null;
  if (!top.every((id, index) => id === rankedIds[index])) return null;

  const answers = sanitizeAnswers(source.answers);
  if (!answers) return null;

  const createdAt = source.createdAt;
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt) || createdAt <= 0) return null;

  return {
    version: RESULT_SCHEMA_VERSION,
    vibe,
    ranked,
    point: { ...point, top },
    top,
    answers,
    createdAt,
  };
}

export function clearResult() {
  try {
    window.localStorage.removeItem(RESULT_STORAGE_KEY);
  } catch (error) {
    /* A blocked store has nothing to clear. */
  }
}

export function readResult() {
  let raw = null;
  try {
    raw = window.localStorage.getItem(RESULT_STORAGE_KEY);
  } catch (error) {
    return null;
  }
  if (!raw) return null;

  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    clearResult();
    return null;
  }

  const result = sanitizeResult(parsed);
  if (!result) {
    clearResult();
    return null;
  }
  return result;
}

export function saveResult(result) {
  if (!result) return;
  const record = sanitizeResult({
    version: RESULT_SCHEMA_VERSION,
    vibe: result.vibe,
    ranked: Array.isArray(result.ranked)
      ? result.ranked.map((entry) => ({ id: entry.id, norm: entry.norm }))
      : null,
    point: result.point
      ? {
        x: result.point.x,
        y: result.point.y,
        shares: result.point.shares,
        noSignal: result.point.noSignal,
      }
      : null,
    top: result.top,
    answers: result.answers,
    createdAt: Date.now(),
  });
  if (!record) return;

  try {
    window.localStorage.setItem(RESULT_STORAGE_KEY, JSON.stringify(record));
  } catch (error) {
    /* A blocked store simply means no restore after reload. */
  }
}
