import { vibeThemes } from './themes.js?v=47';

/*
 * One point per local day. The value is the last completed quiz result for that
 * day. Storage problems are never surfaced: a missing, blocked or corrupt store
 * behaves exactly like an empty history.
 */
export const SKY_HISTORY_KEY = 'vibefinder:sky:history:v1';
export const SKY_HISTORY_LIMIT = 90;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function readStorage() {
  try {
    return window.localStorage.getItem(SKY_HISTORY_KEY);
  } catch (error) {
    return null;
  }
}

function writeStorage(value) {
  try {
    window.localStorage.setItem(SKY_HISTORY_KEY, value);
  } catch (error) {
  }
}

function sanitize(entries) {
  if (!Array.isArray(entries)) return [];
  const byDate = new Map();
  entries.forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    const { date, vibe } = entry;
    if (typeof date !== 'string' || !DATE_PATTERN.test(date)) return;
    if (typeof vibe !== 'string' || !Object.hasOwn(vibeThemes, vibe)) return;
    byDate.set(date, { date, vibe });
  });
  return Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-SKY_HISTORY_LIMIT);
}

export function read() {
  const raw = readStorage();
  if (!raw) return [];
  try {
    return sanitize(JSON.parse(raw));
  } catch (error) {
    return [];
  }
}

export function recordDaily(vibe) {
  if (typeof vibe !== 'string' || !Object.hasOwn(vibeThemes, vibe)) return read();
  const today = localDateKey();
  const entries = read().filter((entry) => entry.date !== today);
  entries.push({ date: today, vibe });
  const capped = entries.slice(-SKY_HISTORY_LIMIT);
  writeStorage(JSON.stringify(capped));
  return capped;
}
