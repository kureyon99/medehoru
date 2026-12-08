import { createGaze } from './gaze.js';
import { getSettings, writeSaved } from './settings.js';
import { regionNames, visibilityResults } from './visibility.js';

const intro = document.querySelector('#check-intro');
const run = document.querySelector('#check-run');
const resultPanel = document.querySelector('#check-result');
const target = document.querySelector('#check-target');
const lastButton = document.querySelector('#check-last');
const settings = getSettings();
const gaze = createGaze({ settings, magnet: false });
const last = visibilityResults();
let results;

function showResult(results, message) {
  gaze.clearTargets();
  run.hidden = intro.hidden = true;
  resultPanel.hidden = false;
  document.querySelector('#check-saved').textContent = message;
  const body = document.querySelector('#check-grid tbody');
  body.replaceChildren();
  for (let row = 0; row < 3; row++) {
    const tr = body.insertRow();
    for (let column = 0; column < 3; column++) {
      const index = row * 3 + column;
      const selection = results[index];
      const cell = tr.insertCell();
      const name = document.createElement('strong');
      name.textContent = regionNames[index];
      const detail = document.createElement('span');
      detail.textContent = selection?.selected && Number.isFinite(selection.seconds) ? `選べた・${selection.seconds.toFixed(2)} 秒` : 'とばした';
      cell.dataset.selected = Boolean(selection?.selected);
      cell.append(name, detail);
    }
  }
}

function advance(selection) {
  const index = results.length;
  const allowance = 2.5 + (selection?.source === 'dwell' ? settings.dwellMs / 1000 : 0);
  results.push(selection
    ? { selected: true, seconds: selection.seconds, slow: selection.seconds > allowance }
    : { selected: false, seconds: null });
  if (index < 8) {
    showTarget();
    return;
  }
  const saved = writeSaved('visibility', { date: new Date().toISOString(), results });
  showResult(results, saved ? 'この端末に結果を保存しました。' : 'この端末では結果を保存できませんでした。');
}

function showTarget() {
  const index = results.length;
  const column = index % 3;
  const row = Math.floor(index / 3);
  target.style.setProperty('--target-x', (column + 0.5) / 3 * 100 + '%');
  target.style.setProperty('--target-y', (row + 0.5) / 3 * 100 + '%');
  target.dataset.region = index;
  document.querySelector('#check-count').textContent = `${index + 1} / 9`;
  gaze.clearTargets();
  gaze.waitForDwellMove();
  gaze.addTarget({
    id: 'check-' + index, label: '見やすさチェック', el: target,
    getDistance(x, y, rect) {
      const radius = rect.width / 2;
      return Math.max(0, Math.hypot(x - rect.left - radius, y - rect.top - radius) - radius);
    },
    recordDetails: () => ({ row, column }),
    onSelect: advance,
  });
}

function start() {
  results = [];
  intro.hidden = resultPanel.hidden = true;
  run.hidden = false;
  showTarget();
}

lastButton.hidden = !last;
lastButton.addEventListener('click', () => showResult(last.results, 'この端末に保存された前回の結果です。'));
document.querySelector('#check-start').addEventListener('click', start);
document.querySelector('#check-again').addEventListener('click', start);
document.querySelector('#check-skip').addEventListener('click', () => advance());
