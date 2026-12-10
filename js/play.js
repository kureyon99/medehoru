import { carParts, carRoute, destinations, loadCar } from './car.js';
import { createGaze } from './gaze.js';
import { icon } from './icons.js';
import { getSettings, readSaved, writeSaved } from './settings.js';
import { playEffect, preloadVoices, speak, stopVoice } from './sound.js';
import { addButton, goHome, tile } from './ui.js';
import { searchLocations } from './visibility.js';
import { createSvgWorld } from './world-svg.js';

const stages = [
  { label: 'ほる', symbol: 'pick', start: 'g_dig', clear: 'g_clear', goal: 3 },
  { label: 'さがす', symbol: 'search', start: 'g_search', clear: 'g_search_clear', goal: 6 },
  { label: 'おいかける', symbol: 'car', start: 'g_chase', clear: 'g_chase_clear', goal: 3 },
  { label: 'えらぶ', symbol: 'garage', start: 'g_shape', clear: 'g_build_clear' },
  { label: 'いきさき', symbol: 'map', start: 'g_travel' },
];
const settings = getSettings();
const pageOptions = new URLSearchParams(location.search);
document.body.dataset.size = settings.size;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gaze = createGaze({ settings });
const worldElement = document.querySelector('#world');
const overlay = document.querySelector('#game-overlay');
const menu = document.querySelector('#stage-menu');
const header = document.querySelector('.game-top');
const stageName = document.querySelector('.stage-name');
const counter = document.querySelector('#gem-counter');
const gemTotal = document.querySelector('#gem-total');
const instruction = document.querySelector('#game-instruction');
const oreButton = document.querySelector('#ore-target');
const carButton = document.querySelector('#car-target');
const effects = document.querySelector('#game-effects');
const oreColors = ['#4fc3c8', '#f2b950', '#e68860'];
const restInterval = settings.restMinutes * 60000;
const rendererPromise = import('./world.js').catch(() => ({}));
const lines = await fetch('./data/lines.json')
  .then((response) => response.ok ? response.json() : {}).catch(() => ({}));
preloadVoices(Object.values(lines));

let world;
let studio;
let route;
let level = 0;
let digging = false;
let count;
let crack;
let crackSpoken;
let oreShown;
let lightsOn;
let oreAt;
let locations;
let lastRest;
let ownedCar = loadCar();
let draft;
let part;
let partPage;
let moveFrame;
let collected = readSaved('gems', 0);
if (!Number.isFinite(collected)) collected = 0;

const exit = tile({ id: 'game-exit', label: 'おわり', symbol: 'exit', className: 'panel action exit-target' });
document.querySelector('#exit-slot').append(exit);
function leave() { stopVoice(); goHome(); }
const currentStage = () => stages[level - 1];
const oreRect = () => world.getRect();
const carRect = () => world.getCarRect();
const searchFraction = () => ({ large: 0.30, medium: 0.275, small: 0.25 })[settings.size]
  + [0.048, 0.024, 0][Math.floor(count / 2)];

function positionTarget(button, rect) {
  button.style.left = rect.left + 'px';
  button.style.top = rect.top + 'px';
  button.style.width = rect.width + 'px';
  button.style.height = rect.height + 'px';
}

function followCar() {
  if (carButton.hidden) return;
  positionTarget(carButton, carRect());
  moveFrame = requestAnimationFrame(followCar);
}

function sayLine(id, fallback) {
  speak(lines[id] ?? fallback);
}

function sayInstruction(id, symbol, fallback = '') {
  instruction.innerHTML = icon(symbol);
  const label = document.createElement('span');
  label.textContent = lines[id]?.text ?? fallback;
  instruction.append(label);
}

function gems(flying = false) {
  gemTotal.textContent = 'あつめた ほうせき ' + collected;
  const goal = currentStage().goal;
  counter.hidden = !goal;
  if (!goal) return;
  counter.setAttribute('aria-label', `ほうせき ${count} / ${goal}`);
  counter.innerHTML = Array.from({ length: goal }, (_, i) => {
    const css = i >= count ? 'icon gem-empty' : flying && i === count - 1 ? 'icon gem-hidden' : 'icon';
    return icon('gem').replace('class="icon"', `class="${css}"`)
      .replace('#83cfda', oreColors[i % oreColors.length]);
  }).join('');
}

function updateOre() {
  if (level === 2 && oreShown) world.placeOre(locations[count], searchFraction());
  world.setOre(oreAt, oreShown);
  world.setCrack(crack);
}

function setupTargets(magnet = true) {
  gaze.clearTargets();
  gaze.setMagnet(magnet);
  gaze.addTarget({ id: exit.id, el: exit, label: 'おわり', dwellMagnet: false, onSelect: leave });
}

function action(parent, id, label, symbol, callback) {
  return addButton(gaze, parent, { id, label, symbol, className: 'panel action' }, callback);
}

function choice(parent, id, label, symbol, callback) {
  return addButton(gaze, parent, { id, label, symbol, className: 'panel game-choice' }, callback);
}

function hideTargets() {
  oreButton.hidden = carButton.hidden = true;
  cancelAnimationFrame(moveFrame);
}

function showMenu(page = 0) {
  stopVoice();
  studio?.destroy();
  studio = undefined;
  world?.destroy();
  world = undefined;
  delete document.body.dataset.stage;
  delete document.body.dataset.renderer;
  delete overlay.dataset.carPhase;
  hideTargets();
  header.hidden = instruction.hidden = overlay.hidden = true;
  menu.hidden = false;
  menu.dataset.page = page + 1;
  gaze.clearTargets();
  gaze.setMagnet(true);
  gaze.waitForDwellMove();
  const grid = menu.querySelector('.game-choices');
  const pager = menu.querySelector('.stage-pager');
  grid.replaceChildren();
  pager.replaceChildren();
  const first = page ? 2 : 0;
  stages.slice(first, page ? 5 : 2).forEach(({ label, symbol }, offset) => {
    const number = first + offset + 1;
    choice(grid, 'stage-' + number, label, symbol, () => { void startStage(number); });
  });
  if (page) action(pager, 'stage-prev', 'まえ', 'back', () => showMenu(0));
  else {
    action(pager, 'stage-home', 'ホーム', 'home', leave);
    action(pager, 'stage-next', 'つぎ', 'next', () => showMenu(1));
  }
}

async function startStage(number) {
  level = number;
  count = crack = oreAt = part = partPage = 0;
  crackSpoken = oreShown = lightsOn = false;
  draft = { ...ownedCar };
  route = carRoute(level, settings.carSpeed, reducedMotion);
  locations = level === 2 ? searchLocations(settings.useVisibility) : [];
  lastRest = performance.now();
  menu.hidden = overlay.hidden = instruction.hidden = true;
  overlay.className = '';
  header.hidden = false;
  document.body.dataset.stage = number;
  stageName.textContent = currentStage().label;
  gems();
  gaze.waitForDwellMove();
  setupTargets(false);
  sayLine(currentStage().start);

  if (number === 4) {
    const { createCarStudio } = await import('./car-studio.js');
    studio = createCarStudio(worldElement, {
      reducedMotion,
      fast: pageOptions.get('fast') === '1',
      onRenderer: (mode) => { document.body.dataset.renderer = mode; },
    });
    showBuilder();
    return;
  }
  const { createWorld } = await rendererPromise;
  const options = { size: settings.size, reducedMotion, stage: level, design: draft, route, onLost: fallback };
  function fallback() {
    world?.destroy();
    world = createSvgWorld(worldElement, options);
    document.body.dataset.renderer = 'svg';
    updateOre();
    world.setLights(lightsOn);
    if (!oreButton.hidden) positionTarget(oreButton, oreRect());
  }

  world?.destroy();
  world = undefined;
  try {
    world = createWorld?.(worldElement, options);
  } catch {
    // WebGL が使えないときは SVG で同じゲームを続ける。
  }
  if (world) document.body.dataset.renderer = 'webgl';
  else fallback();
  updateOre();
  if (level <= 2) startOre();
  if (level === 3) startChase();
  if (level === 5) showDestinations();
}

function startOre() {
  digging = true;
  crack = 0;
  oreAt = count % oreColors.length;
  oreShown = true;
  oreButton.hidden = instruction.hidden = false;
  overlay.hidden = true;
  sayInstruction(currentStage().start, level === 1 ? 'eye' : 'search', 'こうせきを ほろう');
  updateOre();
  positionTarget(oreButton, oreRect());
  setupTargets();
  gaze.addTarget({
    id: 'ore-target',
    label: level === 1 ? 'こうせきを ほる' : 'さがす：こうせき',
    el: oreButton,
    getRect: oreRect,
    dwellMagnet: level === 1,
    repeatDwell: level === 1,
    recordDetails: level === 2 ? () => {
      const location = locations[count];
      return { row: Math.floor(location / 3), column: location % 3 };
    } : undefined,
    effect: 'tap',
    onProgress: updateCrack,
    onSelect: () => { void dig(); },
  });
}

function updateCrack(progress, source) {
  const next = progress >= 1 ? 3 : progress >= 0.66 ? 2 : progress >= 0.33 ? 1 : 0;
  if (next === crack || !digging || source === 'tap') return;
  if (level === 1 && next > crack && next < 3) {
    void playEffect('tap');
    if (next === 1 && !crackSpoken) {
      crackSpoken = true;
      sayLine('g_crack');
    }
  }
  crack = next;
  world.setCrack(crack);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function shardsFrom(x, y, index) {
  if (reducedMotion) return;
  for (let i = 0; i < 13; i++) {
    const shard = document.createElement('div');
    const width = 15 + (i * 17 % 23);
    const angle = Math.PI * 2 * i / 13;
    const distance = 65 + (i * 31 % 97);
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance * 0.77;
    const rotation = 22 + i * 17;
    shard.className = 'shard';
    shard.style.setProperty('--shard-width', width + 'px');
    shard.style.left = (x - width / 2 + Math.cos(angle) * 43) + 'px';
    shard.style.top = (y - width / 2 + Math.sin(angle) * 42) + 'px';
    shard.innerHTML = `<svg viewBox="0 0 42 42" fill="none" stroke="#524a3b" stroke-width="1.7" stroke-linejoin="round">
      <path fill="#a8aa99" d="M3 12 21 4l18 8-18 9Z"/><path fill="#858a7b" d="m3 12 18 9v18L3 29Z"/>
      <path fill="#666e62" d="m39 12-18 9v18l18-9Z"/><path fill="${oreColors[index % oreColors.length]}" stroke="none" d="m18 10 7-3 6 3-7 4zm9 15 7-4v6l-7 4Z"/>
    </svg>`;
    effects.append(shard);
    const animation = shard.animate([
      { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx * 0.74}px,${dy * 0.72 - 48}px) rotate(${rotation * 0.57}deg)`, opacity: 0.97, offset: 0.57 },
      { transform: `translate(${dx}px,${dy + 43}px) rotate(${rotation}deg)`, opacity: 0 },
    ], { duration: 500 + (i * 11 % 120), easing: 'cubic-bezier(.15,.55,.35,1)', fill: 'both' });
    void animation.finished.finally(() => shard.remove());
  }
}

async function flyGem(x, y, index) {
  if (reducedMotion) return;
  const size = Math.min(80, innerHeight * 0.12);
  const slot = counter.children[index].getBoundingClientRect();
  const dx = slot.left + slot.width / 2 - x;
  const dy = slot.top + slot.height / 2 - y;
  const gem = document.createElement('div');
  gem.className = 'flying-gem';
  gem.style.setProperty('--gem-width', size + 'px');
  gem.style.left = (x - size / 2) + 'px';
  gem.style.top = (y - size / 2) + 'px';
  gem.innerHTML = icon('gem').replace('#83cfda', oreColors[index % oreColors.length]);
  effects.append(gem);
  const animation = gem.animate([
    { transform: 'translate(0,20px) rotate(-18deg) scale(.62)', opacity: 0.25 },
    { transform: `translate(${dx * 0.16}px,${dy * 0.44}px) rotate(9deg) scale(1)`, opacity: 1, offset: 0.38 },
    { transform: `translate(${dx}px,${dy}px) rotate(0deg) scale(${slot.width / size})`, opacity: 1 },
  ], { duration: 720, easing: 'cubic-bezier(.33,.73,.24,1)', fill: 'both' });
  try {
    await animation.finished;
  } finally {
    gem.remove();
  }
}


async function dig() {
  if (!digging) return;
  digging = false;
  const { left, top, width, height } = oreRect();
  const displayedCrack = crack;
  setupTargets(false);
  oreButton.hidden = true;
  // タップの場合も、三段階のひびを順に見せる。
  for (let next = Math.min(3, displayedCrack + 1); next <= 3; next++) {
    crack = next;
    world.setCrack(crack);
    await delay(reducedMotion ? 42 : 92);
  }
  oreShown = false;
  updateOre();
  void playEffect('break');
  shardsFrom(left + width / 2, top + height / 2, count);
  if (level === 1) sayLine('g_gem');
  sayInstruction('g_gem', 'gem', 'ほうせきが でたよ');
  await collectGem(left + width / 2, top + height / 2, startOre);
}

async function collectGem(x, y, next) {
  const index = count++;
  gems(true);
  const saved = readSaved('gems', collected);
  collected = (Number.isFinite(saved) ? Math.max(saved, collected) : collected) + 1;
  writeSaved('gems', collected);
  await flyGem(x, y, index);
  gems();
  void playEffect('gem');
  const afterRest = count === currentStage().goal ? showResult : next;
  if (performance.now() - lastRest >= restInterval) showResult({ resume: afterRest });
  else afterRest();
}

function startChase() {
  overlay.hidden = true;
  carButton.hidden = instruction.hidden = false;
  sayInstruction('g_chase', 'car', 'くるまを めで おいかけよう');
  setupTargets();
  route.run(true);
  followCar();
  gaze.addTarget({
    id: carButton.id, el: carButton, label: 'くるまを おいかける', getRect: carRect,
    dwellMagnet: false, effect: 'beep', onSelect: () => { void rewardFromCar(); },
  });
}

async function rewardFromCar() {
  route.run(false);
  lightsOn = true;
  world.setLights(true);
  hideTargets();
  setupTargets(false);
  const { left, top, width, height } = carRect();
  sayInstruction('g_gem', 'gem', 'ほうせきが でたよ');
  await delay(480);
  lightsOn = false;
  world.setLights(false);
  await collectGem(left + width / 2, top + height / 2, startChase);
}

function showChoices(id, prompt) {
  overlay.hidden = false;
  overlay.className = 'game-choices-overlay';
  const box = document.createElement('section');
  box.id = id;
  box.className = 'choice-screen';
  const title = document.createElement('h2');
  title.textContent = lines[prompt]?.text ?? ({
    g_shape: 'くるまの かたちを えらぼう', g_paint: 'いろを えらぼう',
    g_tires: 'タイヤを えらぼう', g_trim: 'かざりを えらぼう', g_travel: 'どこに いく？',
  })[prompt];
  const head = document.createElement('header');
  head.className = 'choice-heading';
  head.append(title);
  const grid = document.createElement('div');
  grid.className = 'game-choices';
  box.append(head, grid);
  overlay.replaceChildren(box);
  setupTargets();
  gaze.waitForDwellMove();
  return grid;
}

function showBuilder(announce = false) {
  const step = carParts[part];
  const grid = showChoices('car-builder', step.line);
  if (announce) sayLine(step.line);
  const paged = step.options.length > 4;
  const options = paged ? step.options.slice(partPage * 3, partPage * 3 + 3) : step.options;
  const cards = options.map(({ id, label }) => {
    const design = { ...draft, [step.key]: id };
    const button = choice(grid, 'part-' + id, label, null, () => {
      draft = design;
      part++;
      partPage = 0;
      if (part < carParts.length) {
        const next = () => showBuilder(true);
        if (performance.now() - lastRest >= restInterval) showResult({ resume: next });
        else next();
        return;
      }
      ownedCar = draft;
      writeSaved('car', ownedCar);
      showCarScene('showroom');
    });
    return { button, design };
  });
  if (paged) {
    grid.dataset.columns = 2;
    const pager = choice(grid, 'car-colors-' + (partPage ? 'prev' : 'next'), partPage ? 'まえ' : 'つぎ',
      partPage ? 'back' : 'next', () => {
      partPage = 1 - partPage;
      showBuilder();
    });
    pager.classList.add('color-pager');
  }
  grid.dataset.count = grid.childElementCount;
  studio.paintCards(cards, step.key);
}

function showCarScene(kind) {
  const driving = kind === 'drive';
  const caption = driving ? 'ためしに はしる' : 'できた くるま';
  stageName.textContent = caption;
  instruction.hidden = true;
  overlay.hidden = false;
  overlay.className = 'car-scene';
  overlay.dataset.carPhase = 'playing';
  const actions = document.createElement('section');
  actions.id = driving ? 'car-drive' : 'car-showroom';
  actions.className = 'car-scene-actions';
  actions.setAttribute('aria-label', caption);
  actions.hidden = true;
  overlay.replaceChildren(actions);
  setupTargets(false);
  gaze.waitForDwellMove();
  if (driving) stopVoice();
  else sayLine('g_build_clear');

  studio.start(kind, ownedCar, () => {
    overlay.dataset.carPhase = 'ready';
    if (driving) stageName.textContent = 'しまに もどったよ';
    setupTargets();
    gaze.waitForDwellMove();
    actions.hidden = false;
    if (driving) action(actions, 'car-show-again', 'くるまを みる', 'garage', () => showCarScene('showroom'));
    else action(actions, 'car-test-drive', 'ためしに はしる', 'car', () => showCarScene('drive'));
    action(actions, 'game-stages', 'あそびを えらぶ', 'grid', () => showMenu(1));
  });
}

function showDestinations() {
  const grid = showChoices('destinations', 'g_travel');
  destinations.forEach((place) => {
    choice(grid, 'destination-' + place.id, place.label, place.id, () => { void travel(place); });
  });
}

async function travel(place) {
  setupTargets(false);
  overlay.hidden = false;
  overlay.className = 'travel-scene';
  overlay.replaceChildren();
  instruction.hidden = false;
  sayInstruction('traveling-' + place.id, 'car', place.label + 'に いくよ');
  const duration = reducedMotion ? 750 : 2600;
  route.drive(place.stop, performance.now(), duration);
  await delay(duration + 80);
  const line = 'g_arrive_' + place.id;
  sayInstruction(line, place.id, place.label + 'に ついたよ');
  sayLine(line, { text: place.label + 'に ついたよ' });
  void playEffect('gem');
  await delay(780);
  showResult({ place });
}

function showResult({ resume, place } = {}) {
  setupTargets();
  gaze.waitForDwellMove();
  overlay.hidden = false;
  overlay.className = place ? 'game-arrival' : '';
  const box = document.createElement('section');
  box.id = resume ? 'game-rest' : 'game-clear';
  box.className = 'panel game-result';
  box.innerHTML = icon(resume ? 'closed' : place?.id ?? (level === 4 ? 'garage' : 'gem'));
  const title = document.createElement('h2');
  title.textContent = resume ? 'ひとやすみ' : place ? `${place.label}に ついたよ` : 'できた';
  const description = document.createElement('p');
  const line = resume ? 'g_rest' : currentStage().clear;
  description.textContent = place ? '' : lines[line]?.text ?? '';
  const actions = document.createElement('div');
  actions.className = 'game-result-actions';
  if (resume) {
    action(actions, 'game-resume', 'つづける', 'next', () => {
      stopVoice();
      lastRest = performance.now();
      resume();
    });
    void playEffect('rest');
  } else {
    action(actions, 'game-again', place ? 'べつの ばしょ' : 'もういちど', 'again', () => {
      if (place) showDestinations();
      else void startStage(level);
    });
  }
  action(actions, 'game-stages', 'あそびを えらぶ', 'grid', () => showMenu(level > 2 ? 1 : 0));
  box.append(title);
  if (description.textContent) box.append(description);
  box.append(actions);
  overlay.replaceChildren(box);
  instruction.hidden = true;
  if (!place) sayLine(line);
}

addEventListener('resize', () => {
  // 描画側が新しい画面サイズを反映したあと、ボタンを重ね直す。
  requestAnimationFrame(() => {
    if (!oreButton.hidden) positionTarget(oreButton, oreRect());
  });
});
addEventListener('pagehide', (event) => {
  if (!event.persisted) studio?.destroy();
});
const bookmarked = Number(pageOptions.get('stage'));
if (Number.isInteger(bookmarked) && stages[bookmarked - 1]) void startStage(bookmarked);
else showMenu();
