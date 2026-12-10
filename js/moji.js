// もじばん：五十音表から1文字ずつ選んで、ことばを作って読み上げる。
// 選び方（2段）：
//   1) 表の上を見る → 見ている所のまわり（3×3、または行の5文字）に枠が出て、枠の線がたまる
//   2) たまると、その文字たちが見ている所から大きくなる（見ていた文字は目の下に残る）→ 見つめて1文字を決める
//   大きくなった所の外を見ると、元の表にもどる。
// 視線のぶれ対策：枠は少しはみ出しても切りかわらない／決めた直後は同じ所を長めに見ないと開かない／
// ページを開いた直後は目を動かすまで開かない／端は見ていないとみなす。
import { getCardGroups } from './cards.js';
import { createGaze } from './gaze.js';
import { getSettings, readSaved, recordSelection, writeSaved } from './settings.js';
import { playEffect, speak, stopVoice } from './sound.js';
import { tile } from './ui.js';

const settings = getSettings();
document.body.dataset.size = settings.size;
const gaze = createGaze({ settings });

// ---- 表の中身（あ行が先頭。並びの向きは設定で変える） ----
const COLUMNS = [
  ['あ', 'い', 'う', 'え', 'お'], ['か', 'き', 'く', 'け', 'こ'], ['さ', 'し', 'す', 'せ', 'そ'],
  ['た', 'ち', 'つ', 'て', 'と'], ['な', 'に', 'ぬ', 'ね', 'の'], ['は', 'ひ', 'ふ', 'へ', 'ほ'],
  ['ま', 'み', 'む', 'め', 'も'], ['や', '', 'ゆ', '', 'よ'], ['ら', 'り', 'る', 'れ', 'ろ'],
  ['わ', '', '', '', 'を'], ['ん', 'ー', '、', '。', '？'], ['゛', '゜', '小', '空', '！'],
];
const LABEL = { '小': 'ちいさく', '空': 'あける', '゛': 'てんてん', '゜': 'まる゜' };
const SHORT = { '゛': '゛', '゜': '゜', '小': '小', '空': '＿' };
const SAY = { 'は': 'ハ', 'へ': 'ヘ', 'ー': 'のばす', '、': 'てん', '。': 'まる', '？': 'はてな', '！': 'びっくり', '　': 'あける' };
for (const [big, small] of Object.entries({ あ: 'ぁ', い: 'ぃ', う: 'ぅ', え: 'ぇ', お: 'ぉ', つ: 'っ', や: 'ゃ', ゆ: 'ゅ', よ: 'ょ', わ: 'ゎ' })) SAY[small] = 'ちいさい ' + big;
const DAKUTEN = Object.fromEntries([...'かきくけこさしすせそたちつてとはひふへほ'].map((c, i) => [c, 'がぎぐげござじずぜぞだぢづでどばびぶべぼ'[i]]));
const HANDAKUTEN = Object.fromEntries([...'はひふへほばびぶべぼ'].map((c, i) => [c, 'ぱぴぷぺぽぱぴぷぺぽ'[i]]));
const SMALL = Object.fromEntries([...'あいうえおつやゆよわ'].map((c, i) => [c, 'ぁぃぅぇぉっゃゅょゎ'[i]]));
const invert = (map) => Object.fromEntries(Object.entries(map).map(([a, b]) => [b, a]));
const UNDAKUTEN = invert(DAKUTEN);
const UNHANDAKUTEN = Object.fromEntries([...'ぱぴぷぺぽ'].map((c, i) => [c, 'はひふへほ'[i]]));
const UNSMALL = invert(SMALL);
const BREAK = /[、。？！　\s]/;

const MOVE_PX = 60;
const HANDOFF_MS = 10000;
const CLOSE_AFTER_MS = 900;
const SWITCH_MS = 220;
// 決めた直後・ページを開いた直後は、目を動かすまで開かない（見続けで同じ文字が続かないように）。
// 止まっている間は「めを すこし うごかしてね」を出す（何をすればよいか分かるように）。

const boardEl = document.querySelector('#moji-board');
const output = document.querySelector('#moji-output');
const suggestEl = document.querySelector('#moji-suggest');
const actionsEl = document.querySelector('#moji-actions');
const preview = document.querySelector('#moji-preview');
const previewArc = preview.querySelector('.moji-preview-arc');

let text = readSaved('mojiDraft', '');
if (typeof text !== 'string') text = '';
let zoom = null; // 大きくしている間の情報
let paused = false; // 「やすむ」の間は、つづける 以外は選ばない
let anchor = null; // 見ている枠 { key, cells, rect }
let progress = 0;
let challenger = null;
let gate = null; // { x, y, factor }：ここから目を動かすまで、開きにくく（factor=Infinity は開かない）
let lastFrame = performance.now();
let clearArmedUntil = 0;
let words = [];

// ---- ページを開いた直後：前のページで決めた位置から目を動かすまで開かない ----
{
  const saved = readSaved('selectionPoint', null, true);
  if (saved && Number.isFinite(saved.x) && Date.now() - saved.time <= HANDOFF_MS) gate = { x: saved.x, y: saved.y, factor: Infinity };
}

// ---- 表を作る ----
const order = settings.mojiOrder === 'ltr' ? COLUMNS : [...COLUMNS].reverse();
const cells = []; // { key, row, col, el }
boardEl.style.setProperty('--cols', order.length);
for (let row = 0; row < 5; row += 1) {
  order.forEach((column, col) => {
    const key = column[row];
    const el = document.createElement('div');
    el.className = 'moji-cell';
    el.dataset.key = key;
    el.dataset.col = col;
    if (!key) el.classList.add('blank');
    if (column === COLUMNS[11]) el.classList.add('mark');
    if (column === COLUMNS[10]) el.classList.add('mark-light');
    if (COLUMNS.indexOf(column) % 2 === 1) el.classList.add('alt');
    el.textContent = innerWidth < 600 && SHORT[key] ? SHORT[key] : LABEL[key] || key;
    if (LABEL[key] && !(innerWidth < 600 && SHORT[key])) el.classList.add('word');
    el.style.gridRow = row + 1;
    el.style.gridColumn = col + 1;
    boardEl.append(el);
    cells.push({ key, row, col, el });
  });
}
const cellAt = (row, col) => cells.find((cell) => cell.row === row && cell.col === col);

function nearestCell(x, y) {
  let best;
  for (const cell of cells) {
    const r = cell.el.getBoundingClientRect();
    const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
    if (!best || d < best.d) best = { cell, d };
  }
  return best?.cell;
}

// 見ている所から、大きくする文字の組（枠）を決める
function windowFor(cell) {
  if (settings.mojiPick === 'column') {
    const list = [0, 1, 2, 3, 4].map((row) => cellAt(row, cell.col));
    return { key: 'c' + cell.col, cells: list, cols: 1, rows: 5, show: { cols: 1, rows: 5 } };
  }
  const cols = order.length;
  const c0 = Math.min(Math.max(cell.col - 1, 0), cols - 3);
  const r0 = Math.min(Math.max(cell.row - 1, 0), 2);
  const list = [];
  for (let r = r0; r < r0 + 3; r += 1) for (let c = c0; c < c0 + 3; c += 1) list.push(cellAt(r, c));
  return { key: r0 + ':' + c0, cells: list, cols: 3, rows: 3, show: { cols: 3, rows: 3 } };
}

function unionRect(list) {
  const rs = list.map((cell) => cell.el.getBoundingClientRect());
  const left = Math.min(...rs.map((r) => r.left));
  const top = Math.min(...rs.map((r) => r.top));
  const right = Math.max(...rs.map((r) => r.right));
  const bottom = Math.max(...rs.map((r) => r.bottom));
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}
const inside = (p, r, pad = 0) => p.x >= r.left - pad && p.x <= r.right + pad && p.y >= r.top - pad && p.y <= r.bottom + pad;

// ---- 枠のプレビュー ----
function showPreview(win, value) {
  if (!win || value <= 0.02) {
    preview.style.opacity = '0';
    return;
  }
  const r = win.rect;
  Object.assign(preview.style, { left: r.left - 5 + 'px', top: r.top - 5 + 'px', width: r.width + 10 + 'px', height: r.height + 10 + 'px', opacity: String(Math.min(1, 0.35 + value)) });
  previewArc.style.strokeDashoffset = String(100 - value * 100);
}

const moveHint = document.createElement('p');
moveHint.className = 'moji-move-hint';
moveHint.textContent = 'めを すこし うごかしてね';
moveHint.hidden = true;
document.body.append(moveHint);
function showMoveHint(win) {
  if (!win) {
    moveHint.hidden = true;
    return;
  }
  const r = win.rect;
  moveHint.hidden = false;
  moveHint.style.left = r.left + r.width / 2 + 'px';
  moveHint.style.top = Math.max(r.top - 44, 4) + 'px';
}

// ---- 大きくする ----
// needMove：開いたときに「見ていた文字」が目の下に来ない、または決めた直後で目が動いていないとき。
// そのときは、見ていた文字にオレンジのふちをつけ、目が動くまでどの文字もためない（そのまま見ていて別の文字が入らないように）。
function openZoom(win, point, { needMove = false } = {}) {
  if (zoom || paused) return;
  showPreview(null, 0);
  showMoveHint(null);
  anchor = null;
  progress = 0;
  const textRect = document.querySelector('.moji-text').getBoundingClientRect();
  const top = textRect.bottom + 12;
  const { cols, rows } = win.show;
  const hintSpace = 56;
  const step = Math.min((innerWidth - 32) / cols, (innerHeight - top - hintSpace - 12) / rows, 224);
  const size = Math.round(step * 0.93);
  const width = cols * step - (step - size);
  const height = rows * step - (step - size);
  const looked = nearestCell(point.x, point.y);
  let gi = win.cells.indexOf(looked);
  if (gi < 0) gi = Math.floor(win.cells.length / 2);
  const gx = (gi % cols) * step + size / 2;
  const gy = Math.floor(gi / cols) * step + size / 2;
  // 見ていた文字が目の下に来るように置き、画面からはみ出す分だけ寄せる
  const left = Math.min(Math.max(point.x - gx, 16), innerWidth - width - 16);
  const panelTop = Math.min(Math.max(point.y - gy, top), innerHeight - height - hintSpace);
  const lookedCenter = { x: left + gx, y: panelTop + gy };
  const shifted = Math.hypot(lookedCenter.x - point.x, lookedCenter.y - point.y) > size * 0.45;
  needMove = needMove || shifted;

  const backdrop = document.createElement('div');
  backdrop.className = 'moji-zoom-backdrop';
  backdrop.style.top = top - 6 + 'px';
  document.body.append(backdrop);
  const hint = document.createElement('p');
  hint.className = 'moji-zoom-hint';
  hint.textContent = needMove ? 'えらぶ もじを みてね　／　そとを みると もどる' : 'そとを みると もどる';
  hint.style.top = panelTop + height + 10 + 'px';
  backdrop.append(hint);

  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const items = win.cells.map((cell, i) => {
    const el = document.createElement('div');
    const label = cell.key ? labelFor(cell.key) : { text: '', word: false, off: false };
    el.className = 'moji-zoom-cell' + (cell.key ? '' : ' blank') + (label.word ? ' word' : '') + (label.off ? ' off' : '');
    if (cell === looked && needMove && cell.key) el.classList.add('looked');
    el.id = 'moji-zoom-' + i;
    el.dataset.key = cell.key;
    const span = document.createElement('span');
    span.textContent = label.text;
    el.append(span);
    // たまり方は、文字に重ねず「ふちの線」で見せる
    el.insertAdjacentHTML('beforeend', '<svg class="moji-cell-ring" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect x="2" y="2" width="96" height="96" rx="9" pathLength="100"/></svg>');
    const x = left + (i % cols) * step;
    const y = panelTop + Math.floor(i / cols) * step;
    Object.assign(el.style, { left: x + 'px', top: y + 'px', width: size + 'px', height: size + 'px', fontSize: (label.word ? size * 0.22 : size * 0.56) + 'px' });
    document.body.append(el);
    if (motion) {
      // 表の文字の位置から、なめらかに大きくなる
      const from = cell.el.getBoundingClientRect();
      const dx = from.left + from.width / 2 - (x + size / 2);
      const dy = from.top + from.height / 2 - (y + size / 2);
      el.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${from.width / size})`, opacity: 0.6 },
        { transform: 'none', opacity: 1 },
      ], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    if (cell.key) {
      const ring = el.querySelector('.moji-cell-ring rect');
      gaze.addTarget({
        id: el.id,
        el,
        ring: false,
        label: 'もじ：' + label.text,
        effect: 'select',
        enabled: () => !paused,
        onProgress: (value) => { ring.style.strokeDashoffset = String(100 - value * 100); },
        onSelect: () => choose(cell, el),
      });
    }
    return { cell, el };
  });
  zoom = { win, items, backdrop, rect: { left, top: panelTop, right: left + width, bottom: panelTop + height, width, height }, outsideFor: 0, openedAt: performance.now() };
  // 目を動かすまで、どの文字もためない。動かす距離は文字の大きさに合わせる（見ていた文字は size*0.45 以上はなれている）
  if (needMove) gaze.waitForDwellMove(Math.min(60, size * 0.4));
  backdrop.addEventListener('click', (event) => {
    // 文字のすぐ近く（24px）のタップは、文字を選ぶほうにまかせる
    if (inside({ x: event.clientX, y: event.clientY }, zoom.rect, 24)) return;
    closeZoom();
  });
}

function closeZoom(chosenEl) {
  if (!zoom) return;
  const { items, backdrop } = zoom;
  zoom = null;
  anchor = null;
  progress = 0;
  challenger = null;
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const { cell, el } of items) {
    gaze.removeTarget(el.id);
    if (!motion) {
      el.remove();
      continue;
    }
    const to = cell.el.getBoundingClientRect();
    const from = el.getBoundingClientRect();
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const keep = el === chosenEl;
    el.animate([
      { transform: keep ? 'scale(1.06)' : 'none', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(${to.width / from.width})`, opacity: 0 },
    ], { duration: keep ? 260 : 200, easing: 'ease-in', fill: 'forwards' }).finished.finally(() => el.remove());
  }
  backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished.finally(() => backdrop.remove());
  gaze.waitForDwellMove();
}

// ---- 文字を入れる ----
function lastChar() {
  return Array.from(text).at(-1) || '';
}
function replaceLast(next) {
  const chars = Array.from(text);
  chars[chars.length - 1] = next;
  text = chars.join('');
}

function typeKey(key) {
  const last = lastChar();
  if (key === '゛') {
    if (DAKUTEN[last]) replaceLast(DAKUTEN[last]);
    else if (UNDAKUTEN[last]) replaceLast(UNDAKUTEN[last]);
    else return null;
    return lastChar();
  }
  if (key === '゜') {
    if (HANDAKUTEN[last]) replaceLast(HANDAKUTEN[last]);
    else if (UNHANDAKUTEN[last]) replaceLast(UNHANDAKUTEN[last]);
    else return null;
    return lastChar();
  }
  if (key === '小') {
    if (SMALL[last]) replaceLast(SMALL[last]);
    else if (UNSMALL[last]) replaceLast(UNSMALL[last]);
    else return null;
    return lastChar();
  }
  const add = key === '空' ? '　' : key;
  text += add;
  return add;
}

function sayLetter(char) {
  if (!settings.mojiLetterVoice || !char) return;
  const code = char.codePointAt(0).toString(16);
  speak({ voice: `audio/moji/${code}.m4a`, reading: SAY[char] || char });
}

function choose(cell, el) {
  const result = typeKey(cell.key);
  if (result === null) {
    void playEffect('soft');
  } else {
    sayLetter(result);
  }
  // 「目を動かすまで開かない」の基準は、決めたときに実際に見ていた点（なければ文字の真ん中）
  const r = el.getBoundingClientRect();
  const seen = gaze.getPoint();
  gate = { x: seen ? seen.x : r.left + r.width / 2, y: seen ? seen.y : r.top + r.height / 2, key: zoom?.win.key, factor: 1 };
  closeZoom(el);
  update();
}

// ---- ボタン（大きくしている間は選ばない） ----
function addButton(parent, options, onSelect) {
  const button = tile(options);
  parent.append(button);
  gaze.addTarget({ id: options.id, label: options.label, el: button, enabled: () => !zoom && !paused, onSelect });
  return button;
}

// ---- ことばの こうほ ----
async function loadWords() {
  const list = [];
  try {
    const base = await (await fetch('./data/moji_words.json')).json();
    for (const word of base) list.push({ word, score: 1 });
  } catch {
    // こうほが読めなくても、文字は入れられる
  }
  try {
    for (const group of (await getCardGroups())?.groups ?? []) {
      for (const card of group.cards) {
        const reading = (card.reading || card.text || '').replace(/\s/g, '');
        if (/^[ぁ-ゖァ-ヶー]+$/.test(reading)) list.push({ word: card.text.replace(/\s/g, '') === reading ? card.text : reading, score: 2 });
      }
    }
  } catch {
    // カードが読めなくてもよい
  }
  words = list;
  update();
}

function history() {
  const saved = readSaved('mojiHistory', []);
  return Array.isArray(saved) ? saved.filter((item) => typeof item?.text === 'string') : [];
}

// カタカナのことば（トイレなど）も、ひらがなで入れた文字で見つかるように
const toHira = (word) => word.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/\s/g, '');

function suggestions() {
  const chars = Array.from(text);
  let start = chars.length;
  while (start > 0 && !BREAK.test(chars[start - 1])) start -= 1;
  const partial = chars.slice(start).join('');
  const seen = new Set();
  const pool = [];
  for (const item of history()) pool.push({ word: item.text, score: 10 + item.count * 5, whole: true });
  for (const item of words) pool.push(item);
  const result = [];
  for (const item of pool.sort((a, b) => b.score - a.score)) {
    if (result.length >= (innerWidth < 600 ? 2 : 3)) break;
    if (!partial) {
      // まだ何も入れていない（区切りのあと）ときは、よく使った文だけ
      if (!item.whole || text) continue;
    } else if (!toHira(item.word).startsWith(partial) || toHira(item.word) === partial) continue;
    if (seen.has(item.word)) continue;
    seen.add(item.word);
    result.push({ word: item.word, replace: Array.from(partial).length });
  }
  return result;
}

let suggestIds = [];
function renderSuggestions() {
  for (const id of suggestIds) gaze.removeTarget(id);
  suggestIds = [];
  suggestEl.replaceChildren();
  suggestions().forEach(({ word, replace }, i) => {
    const id = 'moji-suggest-' + i;
    const button = addButton(suggestEl, { id, label: word, className: 'panel action moji-chip' }, () => {
      const chars = Array.from(text);
      text = chars.slice(0, chars.length - replace).join('') + word + '　';
      update();
    });
    button.dataset.word = word;
    suggestIds.push(id);
  });
}

// ---- 表示 ----
function renderText() {
  output.classList.toggle('empty', !text);
  output.style.fontSize = '';
  output.textContent = text || 'みて えらぶと、ここに もじが でます';
  if (!text) return;
  const box = output.parentElement;
  const fits = () => output.scrollHeight <= box.clientHeight - 8 && output.scrollWidth <= output.clientWidth + 1;
  let size = parseFloat(getComputedStyle(output).fontSize);
  while (!fits() && size > 20) {
    size -= 2;
    output.style.fontSize = size + 'px';
  }
  if (!fits()) {
    const chars = Array.from(text);
    for (let from = 1; from < chars.length - 1 && !fits(); from += 1) output.textContent = '…' + chars.slice(from).join('');
  }
}

// 「゛」「゜」「ちいさく」のキーに、直前の文字がどう変わるかを見せる（例：か のあとなら が）
function modifierPreview(key) {
  const last = lastChar();
  if (key === '゛') return DAKUTEN[last] || UNDAKUTEN[last] || null;
  if (key === '゜') return HANDAKUTEN[last] || UNHANDAKUTEN[last] || null;
  if (key === '小') return SMALL[last] || UNSMALL[last] || null;
  return undefined;
}
// せまい画面の表では、ことばのキーを短い印にする（大きくした所では ことばで出す）
function labelFor(key, onBoard = false) {
  if (onBoard && innerWidth < 600 && SHORT[key]) {
    const next = modifierPreview(key);
    return next ? { text: next, word: false, off: false } : { text: SHORT[key], word: false, off: next === null };
  }
  const next = modifierPreview(key);
  if (next === undefined) return { text: LABEL[key] || key, word: Boolean(LABEL[key]), off: false };
  return next ? { text: next, word: false, off: false } : { text: LABEL[key], word: true, off: true };
}
function paintModifiers() {
  for (const cell of cells) {
    if (modifierPreview(cell.key) === undefined) continue;
    const label = labelFor(cell.key, true);
    cell.el.textContent = label.text;
    cell.el.classList.toggle('word', label.word);
    cell.el.classList.toggle('off', label.off);
  }
}

function update() {
  paintModifiers();
  writeSaved('mojiDraft', text);
  renderText();
  renderSuggestions();
}

// ---- 下のメニュー ----
function action(id, label, symbol, onSelect) {
  return addButton(actionsEl, { id, label, symbol, className: 'panel action moji-action' }, onSelect);
}
action('moji-say', 'よむ', 'speak', () => {
  const sentence = text.trim();
  if (!sentence) return;
  stopVoice();
  speak({ reading: sentence.replace(/　/g, '、') });
  const list = history();
  const found = list.find((item) => item.text === sentence);
  if (found) found.count += 1;
  else list.push({ text: sentence, count: 1 });
  list.sort((a, b) => b.count - a.count);
  writeSaved('mojiHistory', list.slice(0, 40));
  recordSelection({ date: new Date().toISOString(), id: 'moji-say', label: 'もじ：' + sentence, seconds: 0, row: 1, column: 1, mode: gaze.mode });
  output.animate([{ backgroundColor: '#f7e3b5' }, { backgroundColor: 'transparent' }], { duration: 900, easing: 'ease-out' });
});
action('moji-erase', '1もじ けす', 'erase', () => {
  text = Array.from(text).slice(0, -1).join('');
  update();
});
const clearButton = action('moji-clear', 'ぜんぶ けす', 'no', () => {
  if (!text) return;
  if (performance.now() < clearArmedUntil) {
    clearArmedUntil = 0;
    text = '';
    clearButton.classList.remove('armed');
    clearButton.querySelector('span').textContent = 'ぜんぶ けす';
    update();
    return;
  }
  // まちがえて全部消さないように、もう一度選んだら消す
  clearArmedUntil = performance.now() + 6000;
  clearButton.classList.add('armed');
  clearButton.querySelector('span').textContent = 'もういちどで けす';
  setTimeout(() => {
    if (performance.now() >= clearArmedUntil) {
      clearButton.classList.remove('armed');
      clearButton.querySelector('span').textContent = 'ぜんぶ けす';
    }
  }, 6100);
});
action('moji-rest', 'やすむ', 'closed', () => {
  // 考えている間、まちがって入らないように止める。大きな「つづける」を見ると もどる
  paused = true;
  closeZoom();
  showPreview(null, 0);
  const cover = document.createElement('div');
  cover.className = 'moji-rest-cover';
  cover.innerHTML = '<p>やすんで います</p>';
  const resume = tile({ id: 'moji-resume', label: 'つづける', symbol: 'eye', className: 'panel action moji-resume' });
  cover.append(resume);
  document.body.append(cover);
  gaze.addTarget({ id: 'moji-resume', el: resume, label: 'つづける', onSelect: () => {
    gaze.removeTarget('moji-resume');
    cover.remove();
    paused = false;
    gaze.waitForDwellMove();
  } });
  gaze.waitForDwellMove();
});
action('moji-back', 'もどる', 'back', () => { location.href = './talk.html'; });

// ---- 表の上の見つめ（1段目） ----
function boardRect() {
  return boardEl.getBoundingClientRect();
}

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(now - lastFrame, 65);
  lastFrame = now;
  const p = gaze.getPoint();

  if (paused) return;
  if (zoom) {
    // 大きくした所の外を見つづけたら、元にもどる
    // 見つめモードのときだけ「外を見たら もどる」。タップだけのときは、外をタップしたら もどる
    const away = gaze.mode === 'dwell' && (!p || p.edge || !inside(p, zoom.rect, 30));
    zoom.outsideFor = away && now - zoom.openedAt > 350 ? zoom.outsideFor + dt : 0;
    if (zoom.outsideFor >= CLOSE_AFTER_MS) closeZoom();
    return;
  }

  if (!p || p.edge || !inside(p, boardRect())) {
    showMoveHint(null);
    progress = Math.max(0, progress - dt / settings.mojiZoomMs * 0.6);
    showPreview(anchor, progress);
    if (progress === 0) anchor = null;
    return;
  }
  // 決めた直後・ページを開いた直後の「開きにくさ」
  let factor = 1;
  if (gate) {
    // 「目を動かした」とみなす距離は、表の文字の大きさに合わせる（iPad は60px、スマホは36pxくらい）
    const cellSize = cells[0].el.getBoundingClientRect().width;
    if (Math.hypot(p.x - gate.x, p.y - gate.y) >= Math.max(36, Math.min(MOVE_PX, cellSize * 0.9))) gate = null;
    else factor = gate.factor;
  }
  const cell = nearestCell(p.x, p.y);
  const win = windowFor(cell);
  if (!anchor || anchor.key !== win.key) {
    // 少しはみ出しただけなら、今の枠のまま（ぶれ対策）
    const stay = anchor && inside(p, anchor.rect, Math.min(anchor.rect.width / anchor.cols, anchor.rect.height / anchor.rows) * 0.35);
    if (anchor && stay) {
      challenger = null;
    } else if (anchor && (!challenger || challenger.key !== win.key)) {
      challenger = { key: win.key, since: now };
    } else if (!anchor || now - challenger.since >= SWITCH_MS) {
      anchor = { ...win, rect: unionRect(win.cells) };
      progress = 0;
      challenger = null;
    }
  } else {
    challenger = null;
  }
  if (!anchor) return;
  anchor.rect = unionRect(anchor.cells);
  if (gate) {
    // まだ目が動いていない：同じ枠は開かない。うすい枠と「めを すこし うごかしてね」を出す
    progress = 0;
    showPreview(anchor, 0);
    showMoveHint(anchor);
    return;
  }
  showMoveHint(null);
  if (challenger) {
    // ほかの所へ目が移りかけている間は、今の枠をためない（まちがった所が開かないように）
    progress = Math.max(0, progress - dt / settings.mojiZoomMs);
    showPreview(anchor, progress);
    return;
  }
  progress = Math.min(1, progress + dt / (settings.mojiZoomMs * factor));
  showPreview(anchor, progress);
  if (progress >= 1) openZoom(anchor, p);
}
requestAnimationFrame(tick);

// タップ（指・iPad の滞留）で表をさわったら、その所を大きくする
boardEl.addEventListener('click', (event) => {
  event.stopPropagation();
  if (zoom || paused) return;
  const point = { x: event.clientX, y: event.clientY };
  const cell = nearestCell(point.x, point.y);
  if (!cell) return;
  openZoom(windowFor(cell), point);
});

addEventListener('resize', () => {
  closeZoom();
  anchor = null;
  progress = 0;
  renderText();
});

update();
void loadWords();
window.__moji = {
  get text() { return text; },
  get zoomOpen() { return Boolean(zoom); },
  get progress() { return progress; },
  get zoomCells() { return zoom ? zoom.items.map(({ cell }) => cell.key) : []; },
};
