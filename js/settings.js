export const defaults = Object.freeze({
  dwellMs: 1500,
  cooldownMs: 1200,
  size: 'medium',
  smoothing: 55,
  input: 'auto',
  marker: true,
  restMinutes: 5,
  volume: 35,
  cardCount: 4,
  talkStart: 'groups',
  carSpeed: 'slow',
  driveView: 'seat',
  useVisibility: false,
  mojiOrder: 'rtl',
  mojiPick: 'zoom',
  mojiZoomMs: 800,
  mojiLetterVoice: true,
});

const prefix = 'medehoru.';

export function readSaved(key, fallback, session = false) {
  try {
    const storage = session ? window.sessionStorage : window.localStorage;
    const value = storage.getItem(prefix + key);
    return value === null ? fallback : JSON.parse(value) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeSaved(key, value, session = false) {
  try {
    const storage = session ? window.sessionStorage : window.localStorage;
    storage.setItem(prefix + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function bounded(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export function getSettings() {
  const saved = readSaved('settings', {});
  return {
    dwellMs: bounded(saved.dwellMs, 800, 3000, defaults.dwellMs),
    cooldownMs: bounded(saved.cooldownMs, 400, 3000, defaults.cooldownMs),
    size: ['large', 'medium', 'small'].includes(saved.size) ? saved.size : defaults.size,
    smoothing: bounded(saved.smoothing, 0, 90, defaults.smoothing),
    input: ['auto', 'dwell', 'tap'].includes(saved.input) ? saved.input : defaults.input,
    marker: typeof saved.marker === 'boolean' ? saved.marker : defaults.marker,
    restMinutes: bounded(saved.restMinutes, 1, 30, defaults.restMinutes),
    volume: bounded(saved.volume, 0, 100, defaults.volume),
    carSpeed: saved.carSpeed === 'normal' ? 'normal' : defaults.carSpeed,
    driveView: saved.driveView === 'rear' ? 'rear' : defaults.driveView,
    useVisibility: saved.useVisibility === true,
    talkStart: saved.talkStart === 'quick' ? 'quick' : defaults.talkStart,
    cardCount: [2, 4, 6].includes(saved.cardCount) ? saved.cardCount : defaults.cardCount,
    mojiOrder: saved.mojiOrder === 'ltr' ? 'ltr' : defaults.mojiOrder,
    mojiPick: saved.mojiPick === 'column' ? 'column' : defaults.mojiPick,
    mojiZoomMs: bounded(saved.mojiZoomMs, 400, 2500, defaults.mojiZoomMs),
    mojiLetterVoice: typeof saved.mojiLetterVoice === 'boolean' ? saved.mojiLetterVoice : defaults.mojiLetterVoice,
  };
}

export function getRecords() {
  const records = readSaved('records', []);
  return Array.isArray(records) ? records : [];
}

export function recordSelection(record) {
  const records = getRecords();
  records.push(record);
  writeSaved('records', records.slice(-1000));
}
