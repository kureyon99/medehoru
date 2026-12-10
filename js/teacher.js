import { arrangeCards, loadCards, saveCardEdits } from './cards.js';
import { createGaze } from './gaze.js';
import { cardIcons, icon } from './icons.js';
import { deletePhoto, savePhoto, setCardArt } from './photos.js';
import { getRecords, getSettings, readSaved, writeSaved } from './settings.js';
import { goHome } from './ui.js';
import { regionNames } from './visibility.js';

const find = (selector) => document.querySelector(selector);
const form = find('#settings-form');
const settingsMessage = find('#settings-message');
const home = find('#teacher-home');
home.insertAdjacentHTML('afterbegin', icon('home'));
let settings = getSettings();
let gaze;

function startGaze() {
  gaze?.destroy();
  gaze = createGaze({
    settings,
    magnet: false,
    onModeChange(mode) {
      const label = mode === 'dwell' ? '見つめモード' : 'タップモード';
      find('#current-mode').textContent = `いまは ${label}`;
    },
  });
  gaze.addTarget({ id: 'teacher-home', el: home, onSelect: goHome });
  const check = find('#teacher-check');
  gaze.addTarget({ id: check.id, el: check, onSelect: () => { location.href = check.href; } });
}

const units = {
  dwellMs: (value) => (value / 1000).toFixed(1) + ' 秒',
  cooldownMs: (value) => (value / 1000).toFixed(1) + ' 秒',
  smoothing: (value) => value + ' %',
  restMinutes: (value) => value + ' 分',
  volume: (value) => value + ' %',
  mojiZoomMs: (value) => (value / 1000).toFixed(1) + ' 秒',
};
function showRanges() {
  for (const output of form.querySelectorAll('output')) {
    const name = output.htmlFor.value;
    output.value = units[name](Number(form.elements.namedItem(name).value));
  }
}
for (const [key, value] of Object.entries(settings)) {
  const input = form.elements.namedItem(key);
  if (!input) continue; // 画面に欄のない設定（もう使わない設定など）はとばす
  if (input.type === 'checkbox') input.checked = value;
  else input.value = value;
}
showRanges();
startGaze();
form.addEventListener('input', showRanges);
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const values = new FormData(form);
  const updated = Object.fromEntries(Object.keys(settings).map((name) => {
    if (!form.elements.namedItem(name)) return [name, settings[name]]; // 欄のない設定は、今の値のまま
    if (typeof settings[name] === 'boolean') return [name, values.has(name)];
    const value = values.get(name);
    return [name, typeof settings[name] === 'number' ? Number(value) : value];
  }));
  const saved = writeSaved('settings', updated);
  settingsMessage.textContent = saved ? '設定を保存しました。' : 'この端末では設定を保存できませんでした。';
  if (saved) {
    settings = getSettings();
    startGaze();
  }
});

const groupsSelect = find('#edit-group');
const list = find('#editor-list');
const cardForm = find('#card-form');
const iconSelect = find('#card-icon');
const cardsMessage = find('#cards-message');
const photoInput = find('#card-photo');
const photoPreview = find('#photo-preview');
const cardText = find('#card-text');
const addCardButton = cardForm.querySelector('button[type="submit"]');
let savingCard = false;

function showRemaining() {
  find('#card-remaining').textContent = `あと ${Math.max(0, cardText.maxLength - cardText.value.length)} 文字`;
}
cardText.addEventListener('input', showRemaining);
let photoUrl;
let cardData;
let presets;

for (const [key, label] of Object.entries(cardIcons)) iconSelect.add(new Option(label, key));
function showIcon() { find('#icon-preview').innerHTML = icon(iconSelect.value); }
iconSelect.addEventListener('change', showIcon);
showIcon();

function clearPhoto() {
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = undefined;
  photoPreview.hidden = true;
  photoPreview.removeAttribute('src');
}
photoInput.addEventListener('change', () => {
  clearPhoto();
  const file = photoInput.files[0];
  if (!file?.type.startsWith('image/')) return;
  photoUrl = URL.createObjectURL(file);
  photoPreview.src = photoUrl;
  photoPreview.hidden = false;
});
addEventListener('pagehide', clearPhoto);

function editorButton(label, action, disabled = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.disabled = disabled;
  button.addEventListener('click', action);
  return button;
}

function currentGroup() {
  return cardData?.groups.find((group) => group.id === groupsSelect.value);
}

function saveCards(edits, message) {
  if (!saveCardEdits(edits)) {
    cardsMessage.textContent = 'この端末ではカードを保存できませんでした。';
    return false;
  }
  cardsMessage.textContent = message;
  cardData = arrangeCards(presets, edits);
  renderEditor();
  return true;
}

function renderEditor() {
  list.replaceChildren();
  const group = currentGroup();
  if (!group) return;
  const ordered = group.cards.map(({ id }) => id);
  group.cards.forEach((card, index) => {
    const row = document.createElement('li');
    setCardArt(row, card);
    const name = document.createElement('span');
    name.textContent = card.text;
    function move(offset) {
      const order = [...ordered];
      [order[index], order[index + offset]] = [order[index + offset], order[index]];
      const edits = cardData.edits;
      saveCards({ ...edits, orders: { ...edits.orders, [group.id]: order } }, '並び順を保存しました。');
    }
    const toggle = editorButton(card.hidden ? '表示する' : '非表示', () => {
      const edits = cardData.edits;
      saveCards({ ...edits, hidden: { ...edits.hidden, [card.id]: !card.hidden } }, '表示の設定を保存しました。');
    });
    toggle.setAttribute('aria-label', card.text + (card.hidden ? 'を表示する' : 'を非表示にする'));
    const controls = document.createElement('div');
    controls.className = 'editor-controls';
    controls.append(toggle, editorButton('上へ', () => move(-1), index === 0),
      editorButton('下へ', () => move(1), index === ordered.length - 1));
    if (cardData.edits.custom.some(({ id }) => id === card.id)) {
      const remove = editorButton('けす', () => { void removeCard(card); });
      remove.setAttribute('aria-label', card.text + 'をけす');
      controls.append(remove);
    }
    row.append(name, controls);
    list.append(row);
  });
}

async function removeCard(card) {
  if (!confirm(`「${card.text}」をけしますか？`)) return;
  const { custom, hidden, orders } = cardData.edits;
  const nextHidden = { ...hidden };
  delete nextHidden[card.id];
  const nextOrders = { ...orders };
  if (Array.isArray(orders[card.group])) nextOrders[card.group] = orders[card.group].filter((id) => id !== card.id);
  const removed = saveCards({ custom: custom.filter(({ id }) => id !== card.id), hidden: nextHidden, orders: nextOrders },
    'カードをけしました。');
  if (removed && card.photo && !(await deletePhoto(card.id))) {
    cardsMessage.textContent = 'カードをけしましたが、この端末の写真をけせませんでした。';
  }
}

groupsSelect.addEventListener('change', renderEditor);
cardForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (savingCard) return;
  const group = currentGroup();
  if (!group) return;
  const values = new FormData(cardForm);
  const text = values.get('text').trim();
  const reading = values.get('reading').trim();
  if (!text || !reading || text.length > cardText.maxLength) {
    cardsMessage.textContent = 'ことば（16文字まで）と読み方を入力してください。';
    return;
  }
  const photo = photoInput.files[0];
  if (photo && !photo.type.startsWith('image/')) {
    cardsMessage.textContent = '画像ファイルを選んでください。';
    return;
  }
  const id = 'custom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  savingCard = addCardButton.disabled = true;
  try {
    if (photo && !(await savePhoto(id, photo))) {
      cardsMessage.textContent = 'この端末では写真を保存できませんでした。';
      return;
    }
    const edits = cardData.edits;
    const custom = [...edits.custom, { id, text, reading, icon: values.get('icon'), group: group.id, photo: Boolean(photo) }];
    if (saveCards({ ...edits, custom }, 'カードを追加しました。')) {
      cardForm.reset();
      clearPhoto();
      showIcon();
      showRemaining();
    } else if (photo) {
      await deletePhoto(id);
    }
  } finally {
    savingCard = addCardButton.disabled = false;
  }
});

const dateFormat = new Intl.DateTimeFormat('ja-JP', { dateStyle: 'short', timeStyle: 'medium' });
function renderSearchSummary(records) {
  const stats = Array.from({ length: 9 }, () => ({ count: 0, seconds: 0 }));
  for (const record of records) {
    if (record?.label !== 'さがす：こうせき' || !Number.isFinite(record.seconds)) continue;
    const region = stats[3 * record.row + record.column];
    if (!region) continue;
    region.count++;
    region.seconds += record.seconds;
  }
  const summary = find('#search-summary');
  summary.hidden = !stats.some(({ count }) => count);
  const body = summary.querySelector('tbody');
  body.replaceChildren();
  for (let row = 0; row < 3; row++) {
    const tr = body.insertRow();
    for (let column = 0; column < 3; column++) {
      const index = row * 3 + column;
      const { count, seconds } = stats[index];
      const cell = tr.insertCell();
      const name = document.createElement('strong');
      name.textContent = regionNames[index];
      const value = document.createElement('span');
      value.textContent = count ? `${count} 回・平均 ${(seconds / count).toFixed(2)} 秒` : '0 回';
      cell.append(name, value);
    }
  }
}

function renderRecords() {
  const records = getRecords().slice().reverse();
  renderSearchSummary(records);
  const table = find('#records');
  table.hidden = find('#clear-records').hidden = records.length === 0;
  find('#no-records').hidden = records.length > 0;
  const rows = document.createDocumentFragment();
  for (const record of records) {
    if (!record || Number.isNaN(Date.parse(record.date))) continue;
    const tr = document.createElement('tr');
    const date = document.createElement('time');
    date.dateTime = record.date;
    date.textContent = dateFormat.format(new Date(record.date));
    tr.insertCell().append(date);
    tr.insertCell().textContent = record.label;
    tr.insertCell().textContent = Number.isFinite(record.seconds) ? record.seconds.toFixed(2) : '';
    const location = tr.insertCell();
    const region = document.createElement('span');
    region.className = 'region';
    region.setAttribute('aria-hidden', 'true');
    for (let index = 0; index < 9; index++) {
      const box = document.createElement('i');
      if (index === 3 * record.row + record.column) box.dataset.selected = '';
      region.append(box);
    }
    location.append(region, regionNames[3 * record.row + record.column] ?? '');
    rows.append(tr);
  }
  table.tBodies[0].replaceChildren(rows);
}
find('#clear-records').addEventListener('click', () => {
  if (!confirm('選んだ記録をすべてけしますか？')) return;
  const saved = writeSaved('records', []);
  find('#records-message').textContent = saved ? '記録をけしました。' : 'この端末では記録をけせませんでした。';
  if (saved) renderRecords();
});
renderRecords();
addEventListener('storage', renderRecords);
try {
  presets = await loadCards();
  cardData = arrangeCards(presets, readSaved('cards', {}));
  for (const group of cardData.groups) groupsSelect.add(new Option(group.label, group.id));
  renderEditor();
} catch {
  cardsMessage.textContent = 'カードを読み込めませんでした。';
  cardForm.querySelector('button').disabled = true;
}
