import { getCardGroups } from './cards.js';
import { createGaze } from './gaze.js';
import { setCardArt } from './photos.js';
import { getSettings } from './settings.js';
import { preloadVoices, speak, stopVoice } from './sound.js';
import { addButton, goHome } from './ui.js';

const settings = getSettings();
document.body.dataset.size = settings.size;
const gaze = createGaze({ settings });
const header = document.querySelector('#talk-nav');
const body = document.querySelector('#talk-body');
const reply = document.querySelector('#talk-reply');
const ready = getCardGroups().catch(() => null);
let groups;
// 案C（先生が選んだ 2026-12-10）：左に「はい」「いいえ」をいつも出し、右になかま（＋もじ）
let screen = { kind: 'groups' };
const REPLY = ['yes', 'no'];

function assign(parent, id, label, symbol, action, className, selected = false) {
  const button = addButton(gaze, parent, {
    id, label, symbol, className: 'panel ' + className, dwellMagnet: className !== 'nav-tile',
  }, action);
  if (selected) button.setAttribute('aria-current', 'true');
  return button;
}

function show(next) {
  stopVoice();
  screen = next;
  render();
}

function choose(card) {
  show({ kind: 'selected', card, back: screen });
  speak(card);
}

function note(text, className = '') {
  const heading = document.createElement('h1');
  heading.className = className;
  heading.textContent = text;
  return heading;
}

function renderCards(current) {
  const group = groups.find(({ id }) => id === current.group);
  // 「はい」「いいえ」は左にいつもあるので、へんじの中には出さない
  const cards = group.cards.filter((card) => !card.hidden && !(group.id === 'henji' && REPLY.includes(card.id)));
  const total = Math.max(1, Math.ceil(cards.length / settings.cardCount));
  const page = current.page ?? 0;
  body.append(note(group.label, 'talk-title'));
  if (!cards.length) {
    body.append(note('いまは カードが ありません', 'panel empty-state'));
    return;
  }
  const grid = document.createElement('div');
  grid.className = 'talk-grid card-grid';
  grid.dataset.columns = settings.cardCount === 6 ? 3 : 2;
  grid.dataset.rows = settings.cardCount === 2 ? 1 : 2;
  const visible = cards.slice(page * settings.cardCount, (page + 1) * settings.cardCount);
  for (const card of visible) {
    const button = assign(grid, 'card-' + card.id, card.text, null, () => choose(card), 'talk-tile');
    const label = button.firstElementChild;
    label.className = 'card-label';
    label.style.setProperty('--label-columns', Math.max(1, Math.ceil(Array.from(card.text).length / 3)));
    setCardArt(button, card);
  }
  if (visible.length === 1) grid.classList.add('one-card');
  body.append(grid);
  fitLabels(grid);
  if (total > 1) {
    const pager = document.createElement('nav');
    pager.className = 'pager';
    pager.setAttribute('aria-label', 'カードのページ');
    if (page > 0) assign(pager, 'page-back', 'まえ', 'back', () => show({ ...current, page: page - 1 }), 'action');
    const indicator = document.createElement('span');
    indicator.textContent = `${page + 1} / ${total}`;
    pager.append(indicator);
    if (page < total - 1) assign(pager, 'page-next', 'つぎ', 'next', () => show({ ...current, page: page + 1 }), 'action');
    body.append(pager);
  }
}

// 左の「はい」「いいえ」：選ぶと読み上げて、選んだほうに太いふちをつける（画面は変えない）
let answered = null;
function renderReply() {
  reply.replaceChildren();
  const replies = groups.find(({ id }) => id === 'henji')?.cards ?? [];
  for (const id of REPLY) {
    const card = replies.find((item) => item.id === id);
    if (!card) continue;
    const button = assign(reply, 'card-' + card.id, card.text, null, () => {
      answered = card.id;
      for (const tile of reply.children) tile.setAttribute('aria-pressed', String(tile.id === 'card-' + answered));
      stopVoice();
      speak(card);
    }, 'talk-tile reply-tile reply-' + id);
    button.setAttribute('aria-pressed', String(answered === card.id));
    setCardArt(button, card);
  }
}

function render() {
  gaze.clearTargets();
  gaze.waitForDwellMove();
  header.replaceChildren();
  body.replaceChildren();
  body.dataset.screen = screen.kind;
  if (!groups) {
    body.append(note('カードを よめませんでした', 'panel empty-state'));
    assign(header, 'talk-home', 'ホーム', 'home', goHome, 'nav-tile');
    return;
  }
  renderReply();
  if (screen.kind === 'cards') assign(header, 'talk-groups', 'なかまに もどる', 'back', () => show({ kind: 'groups' }), 'nav-tile');
  assign(header, 'talk-home', 'ホーム', 'home', goHome, 'nav-tile');
  header.dataset.count = header.childElementCount;
  if (screen.kind === 'selected') {
    const { card, back } = screen;
    const result = document.createElement('section');
    result.className = 'panel selected-card';
    result.id = 'selected-card';
    result.setAttribute('aria-live', 'polite');
    setCardArt(result, card);
    gaze.addTarget({ id: result.id, el: result, passive: true });
    result.append(note(card.text));
    const actions = document.createElement('div');
    actions.className = 'selected-actions';
    assign(actions, 'say-again', 'もういちど', 'again', () => speak(card), 'action');
    assign(actions, 'talk-back', 'もどる', 'back', () => show(back), 'action');
    body.append(result, actions);
  } else if (screen.kind === 'cards') {
    renderCards(screen);
  } else {
    const grid = document.createElement('div');
    grid.className = 'talk-grid group-grid';
    for (const group of groups) {
      assign(grid, 'group-' + group.id, group.label, group.icon,
        () => show({ kind: 'cards', group: group.id, page: 0 }), 'talk-tile group-tile');
    }
    assign(grid, 'talk-moji', 'もじ', 'moji', () => { location.href = './moji.html'; }, 'talk-tile group-tile moji-tile');
    body.append(grid);
  }
}

groups = (await ready)?.groups;
if (groups) preloadVoices(groups.flatMap((group) => group.cards));
render();


// カードのことばが、カードの中に収まるまで文字を小さくする（2行までは折り返してよい。いちばん小さくて 12px）
function fitLabels(root) {
  for (const label of root.querySelectorAll('.card-label')) {
    const card = label.closest('button');
    label.style.fontSize = '';
    let size = parseFloat(getComputedStyle(label).fontSize);
    const fits = () => {
      const box = card.getBoundingClientRect();
      const text = label.getBoundingClientRect();
      return label.scrollWidth <= label.clientWidth + 1 && text.bottom <= box.bottom - 4 && text.top >= box.top;
    };
    while (!fits() && size > 12) {
      size -= 1;
      label.style.fontSize = size + 'px';
    }
  }
}
addEventListener('resize', () => fitLabels(document));
