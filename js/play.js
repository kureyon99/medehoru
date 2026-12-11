import { carParts, carRoute, destinations, loadCar, paints, unlockableParts } from './car.js';
import { chaseCourse, initialGap, smooth } from './chase-course.js';
import { createChase } from './chase-input.js';
import { sideCar } from './chase-vehicles.js';
import { discoverySpots } from './drive-discoveries.js';
import { createGaze } from './gaze.js';
import { createGemCollection, gemColors, gemDrawing, gemKinds, rollGem } from './gems.js';
import { icon } from './icons.js';
import { buildingDrawing, islandBuildings } from './island-buildings.js';
import { strata } from './mine-layout.js';
import { createMineSvg } from './mine-svg.js';
import { getSettings, recordSelection, writeSaved } from './settings.js';
import { playEffect, preloadVoices, speak, stopVoice } from './sound.js';
import { addButton, goHome, tile } from './ui.js';
import { searchLocations } from './visibility.js';
import { createSvgWorld } from './world-svg.js';

const stages = [
  { label: 'ほる', symbol: 'pick', start: 'g_dig', clear: 'g_mine_clear', goal: 5 },
  { label: 'さがす', symbol: 'search', start: 'g_search', clear: 'g_search_clear', goal: 6 },
  { label: 'おいかける', symbol: 'car', start: 'g_chase', clear: 'g_chase_clear', goal: 3 },
  { label: 'えらぶ', symbol: 'garage', start: 'g_shape', clear: 'g_build_clear' },
  { label: 'いきさき', symbol: 'map', start: 'g_travel' },
  { label: 'ドライブ', symbol: 'wheel' },
];
const settings = getSettings();
const pageOptions = new URLSearchParams(location.search);
const fast = pageOptions.get('fast') === '1';
document.body.dataset.size = settings.size;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let selections = 0;
const gaze = createGaze({ settings, onSelect(id) {
  if (id !== 'game-exit' && id !== 'stage-home' && id !== 'game-home') selections++;
} });
const worldElement = document.querySelector('#world');
const overlay = document.querySelector('#game-overlay');
const menu = document.querySelector('#stage-menu');
const header = document.querySelector('.game-top');
const stageName = document.querySelector('.stage-name');
const counter = document.querySelector('#gem-counter');
const gemTotal = document.querySelector('#gem-total');
const journeyMap = document.querySelector('#journey-map');
const chaseMeter = document.querySelector('#chase-meter');
const chaseBar = chaseMeter.querySelector('[role=progressbar]');
const chaseCallout = document.querySelector('#chase-callout');
const driveHud = document.querySelector('#drive-hud');
const driveScenery = document.querySelector('#drive-scenery');
const driveSteps = driveHud.querySelector('.drive-steps');
const driveCockpit = document.querySelector('#drive-cockpit');
const instruction = document.querySelector('#game-instruction');
const oreButton = document.querySelector('#ore-target');
const carButton = document.querySelector('#car-target');
const effects = document.querySelector('#game-effects');
const restInterval = settings.restMinutes * 60000;
const rendererPromise = import('./world.js').catch(() => ({}));
const lines = await fetch('./data/lines.json')
  .then((response) => response.ok ? response.json() : {}).catch(() => ({}));
preloadVoices(Object.values(lines));

let world;
let mine;
let chase;
let drive;
let studio;
let currentPlace;
let islandHeading;
let planJourney;
let makeJourneyMap;
let islandStop;
let level = 0;
let digging = false;
let count;
let crack;
let crackSpoken;
let oreShown;
let oreAt;
let locations;
let lastRest;
const collection = createGemCollection(islandBuildings, unlockableParts);
const sessionBuildings = [];
let sessionGems = 0;
let roundGems = [];
let ownedCar = loadCar(collection.has);
let draft;
let part;
let partPage;
let boundaryFrame;
let sceneFrame;
let sceneId = 0;
let exitProgress = 0;
let drivePointer;
let driveTouchPress = false;
let directDriveClick;

const exit = tile({ id: 'game-exit', label: 'おわり', symbol: 'exit', className: 'panel action exit-target' });
document.querySelector('#exit-slot').append(exit);
function cleanScene() {
  sceneId++;
  stopVoice();
  cancelAnimationFrame(boundaryFrame);
  cancelAnimationFrame(sceneFrame);
  studio?.destroy();
  studio = undefined;
  chase?.destroy();
  chase = undefined;
  drive?.destroy();
  drive = undefined;
  world?.destroy();
  world = undefined;
  mine = undefined;
  delete document.body.dataset.stage;
  delete document.body.dataset.renderer;
  delete document.body.dataset.minePhase;
  delete document.body.dataset.mineLayer;
  delete document.body.dataset.chasePhase;
  delete document.body.dataset.chaseBoost;
  chaseCallout.hidden = true;
  delete document.body.dataset.drivePhase;
  delete document.body.dataset.driveView;
  driveHud.hidden = driveCockpit.hidden = true;
  driveCockpit.replaceChildren();
  for (const name of ['carPhase', 'journeyPhase', 'islandPhase', 'from', 'to']) delete overlay.dataset[name];
  journeyMap.hidden = chaseMeter.hidden = true;
  stageName.hidden = false;
  hideTargets();
  effects.replaceChildren();
}
const currentStage = () => stages[level - 1];
const oreRect = () => world.getRect();
const searchFraction = () => ({ large: 0.30, medium: 0.275, small: 0.25 })[settings.size]
  + [0.048, 0.024, 0][Math.floor(count / 2)];

function positionTarget(button, rect) {
  button.style.left = rect.left + 'px';
  button.style.top = rect.top + 'px';
  button.style.width = rect.width + 'px';
  button.style.height = rect.height + 'px';
}

function sayLine(id, fallback) {
  speak(lines[id] ?? fallback);
}

function sayInstruction(id, symbol, fallback = '', { gem } = {}) {
  instruction.innerHTML = gem === undefined ? icon(symbol) : gemDrawing(gem);
  const label = document.createElement('span');
  label.textContent = lines[id]?.text ?? fallback;
  instruction.append(label);
}

function gems(flying = false) {
  gemTotal.textContent = 'つかえる ほうせき ' + collection.balance();
  const goal = currentStage()?.goal;
  counter.hidden = !goal;
  if (!goal) return;
  counter.setAttribute('aria-label', `ほうせき ${count} / ${goal}`);
  counter.innerHTML = Array.from({ length: goal }, (_, i) => {
    const css = i >= count ? 'icon gem-empty' : flying && i === count - 1 ? 'icon gem-hidden' : 'icon';
    return gemDrawing(roundGems[i], { className: css });
  }).join('');
}

function updateOre() {
  if (mine) {
    mine.kind = oreAt;
    mine.oreVisible = oreShown;
    mine.crack = mineSteps() === 3 ? [0, 1, 3, 5][crack] : crack;
    world.render(mine);
    return;
  }
  if (level === 2 && oreShown) world.placeOre(locations[count], searchFraction());
  world.setOre(oreAt, oreShown);
  world.setCrack(crack);
}

function setupTargets(magnet = true) {
  gaze.clearTargets();
  gaze.setMagnet(magnet);
  exitProgress = 0;
  gaze.addTarget({
    // 「おわり」は その遊びだけを終えて「あそびを えらぶ」へ（きょうのせいかは、ホームへ戻るときだけ。先生の希望 2026-12-10）
    id: exit.id, el: exit, label: 'おわり', dwellMagnet: false, onSelect: () => showMenu(lastMenuPage),
    onProgress: (value) => { exitProgress = value; },
  });
}

function action(parent, id, label, symbol, callback) {
  return addButton(gaze, parent, { id, label, symbol, className: 'panel action' }, callback);
}

function choice(parent, id, label, symbol, callback) {
  return addButton(gaze, parent, { id, label, symbol, className: 'panel game-choice' }, callback);
}

function rememberDrivePointer(event) {
  if (!event.buttons && event.pointerType !== 'touch') {
    drivePointer = { x: event.clientX, y: event.clientY };
  }
}

for (const type of ['pointermove', 'pointerover']) {
  document.addEventListener(type, rememberDrivePointer, { passive: true });
}
function clearDrivePointer() { drivePointer = undefined; }
document.documentElement.addEventListener('pointerleave', clearDrivePointer);
window.addEventListener('blur', clearDrivePointer);
document.addEventListener('visibilitychange', clearDrivePointer);
window.addEventListener('pointerdown', (event) => {
  driveTouchPress = event.pointerType === 'touch';
  if (driveTouchPress) clearDrivePointer();
}, { capture: true, passive: true });
window.addEventListener('pointercancel', () => { driveTouchPress = false; });
window.addEventListener('click', (event) => {
  directDriveClick = driveTouchPress || event.detail === 0 ? event : undefined;
  driveTouchPress = false;
}, { capture: true, passive: true });

function driveButton(parent, id, label, symbol, className, onSelect) {
  const el = tile({ id, label, symbol, className });
  parent.append(el);
  const nearCard = (point) => {
    if (!point) return false;
    const rect = el.getBoundingClientRect();
    return Math.hypot(Math.max(rect.left - point.x, 0, point.x - rect.right),
      Math.max(rect.top - point.y, 0, point.y - rect.bottom)) <= 24;
  };
  let needsReentry = nearCard(drivePointer) || nearCard(gaze.getPoint());
  const scene = sceneId;
  function checkReentry() {
    if (scene !== sceneId || !el.isConnected) return;
    if (drivePointer && !nearCard(drivePointer) && !nearCard(gaze.getPoint())) needsReentry = false;
    if (needsReentry) requestAnimationFrame(checkReentry);
  }
  // 端で視線を外したときも、磁石の範囲を出たことを確認する。
  if (needsReentry) requestAnimationFrame(checkReentry);
  gaze.addTarget({ id, label, el, onSelect,
    get passive() {
      // 指やキーボードからの操作は、そのクリックの間だけ受け付ける。
      return needsReentry && !directDriveClick?.eventPhase;
    },
  });
  return el;
}

function hideTargets() {
  oreButton.hidden = carButton.hidden = true;
}

let lastMenuPage = 0;
function showMenu(page = 0) {
  lastMenuPage = page;
  cleanScene();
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
  const first = 2 * page;
  stages.slice(first, first + 2).forEach(({ label, symbol }, offset) => {
    const number = first + offset + 1;
    choice(grid, 'stage-' + number, label, symbol, () => { void startStage(number); });
  });
  if (page === 2) {
    choice(grid, 'stage-book', 'ずかん', 'book', () => showBook(0));
    choice(grid, 'stage-build', 'しまを つくる', 'pick', () => showIsland());
  }
  if (page) action(pager, 'stage-prev', 'まえ', 'back', () => showMenu(page - 1));
  // 宝石を集めたか、建物を建てた日だけ「きょうのせいか」を出してからホームへ
  else action(pager, 'stage-home', 'ホーム', 'home', () => (sessionGems || sessionBuildings.length ? leave() : goHome()));
  if (page < 2) action(pager, 'stage-next', 'つぎ', 'next', () => showMenu(page + 1));
}

async function startStage(number, continueSession = false) {
  lastMenuPage = Math.min(2, Math.floor((number - 1) / 2));
  cleanScene();
  const scene = sceneId;
  level = number;
  count = crack = oreAt = part = partPage = 0;
  roundGems = [];
  crackSpoken = oreShown = false;
  draft = { ...ownedCar };
  locations = level === 2 ? searchLocations(settings.useVisibility) : [];
  if (!continueSession) lastRest = performance.now();
  menu.hidden = overlay.hidden = instruction.hidden = true;
  overlay.className = '';
  header.hidden = false;
  document.body.dataset.stage = number;
  stageName.textContent = currentStage().label;
  gems();
  gaze.waitForDwellMove();
  setupTargets(false);
  if (currentStage().start) sayLine(number === 3 && settings.input === 'tap' ? 'g_chase_tap' : currentStage().start);

  if (number === 6) {
    await startDrive(scene);
    return;
  }

  if (number === 4 || number === 5) {
    const { createCarStudio } = await import('./car-studio.js');
    if (scene !== sceneId) return;
    studio = createCarStudio(worldElement, {
      reducedMotion,
      fast,
      buildings: collection.buildings(),
      onRenderer: (mode) => { document.body.dataset.renderer = mode; },
    });
    if (number === 4) showBuilder();
    else {
      ({ createJourneyRoute: planJourney, islandStop } = await import('./journey-route.js'));
      ({ showJourneyMap: makeJourneyMap } = await import('./journey-map.js'));
      if (scene !== sceneId) return;
      currentPlace = islandStop;
      islandHeading = undefined;
      studio.prepareJourney(ownedCar);
      showDestinations();
    }
    return;
  }
  if (number === 1) {
    mine = { depth: 0, layer: 0, kind: rollGem(1), oreVisible: false, crack: 0, opening: 0 };
    const view = import('./mine-world.js').then((module) => module.createMineWorld);
    const mounted = await mountActivity(view, createMineSvg, (instance) => {
      instance.render(mine);
      if (!oreButton.hidden) positionTarget(oreButton, oreRect());
    });
    if (mounted && scene === sceneId) startOre();
    return;
  }
  if (number === 3) {
    const { createChaseSvg } = await import('./chase-svg.js');
    if (scene !== sceneId) return;
    const view = import('./chase-world.js').then((module) => module.createChaseWorld);
    const mounted = await mountActivity(view, createChaseSvg, () => chase?.redraw(), { design: draft });
    if (mounted && scene === sceneId) startChase();
    return;
  }
  await renderIsland({ stage: number, design: draft, route: carRoute(level, settings.carSpeed, reducedMotion) }, () => {
    updateOre();
    if (!oreButton.hidden) positionTarget(oreButton, oreRect());
  });
  if (scene === sceneId) startOre();
}

async function mountActivity(load, createFallback, ready, extra = {}) {
  const scene = sceneId;
  const options = {
    size: settings.size,
    buildings: islandBuildings.filter(({ id }) => collection.has(id)),
    ...extra,
    onLost() {
      if (scene !== sceneId) return;
      world?.destroy();
      world = createFallback(worldElement, options);
      document.body.dataset.renderer = 'svg';
      ready(world);
    },
  };
  const create = await load.catch(() => undefined);
  if (scene !== sceneId) return false;
  try { world = create?.(worldElement, options); } catch { world = null; }
  if (world) {
    document.body.dataset.renderer = 'webgl';
    ready(world);
  } else options.onLost();
  return true;
}

async function renderIsland(extra, update) {
  const scene = sceneId;
  const options = { size: settings.size, reducedMotion, buildings: collection.buildings(), ...extra, onLost: fallback };
  function fallback() {
    if (scene !== sceneId) return;
    world?.destroy();
    world = createSvgWorld(worldElement, options);
    document.body.dataset.renderer = 'svg';
    update(world);
  }
  const { createWorld } = await rendererPromise;
  if (scene !== sceneId) return;
  world?.destroy();
  world = undefined;
  try {
    world = createWorld?.(worldElement, options);
  } catch {
    // WebGL が使えないときは SVG で同じゲームを続ける。
  }
  if (world) {
    document.body.dataset.renderer = 'webgl';
    update(world);
  } else fallback();
}

const mineSteps = () => level === 1 && (count === 2 || count === 3) ? 5 : 3;

function startOre() {
  digging = true;
  crack = 0;
  oreButton.dataset.crack = '0';
  crackSpoken = false;
  const chest = level === 1 && count === 4;
  oreAt = mine ? mine.kind : rollGem(level);
  oreShown = !chest;
  oreButton.hidden = instruction.hidden = false;
  overlay.hidden = true;
  if (mine) {
    mine.layer = count;
    document.body.dataset.mineLayer = count + 1;
    document.body.dataset.minePhase = chest ? 'chest' : 'ore';
    sayInstruction(null, chest ? 'gem' : 'pick', chest ? 'たからばこを あけよう' : strata[count].label + 'を ほろう');
    gaze.waitForDwellMove();
  } else sayInstruction(currentStage().start, 'search', 'こうせきを ほろう');
  const label = chest ? 'たからばこを あける' : level === 1 ? 'こうせきを ほる' : 'さがす：こうせき';
  oreButton.setAttribute('aria-label', label);
  updateOre();
  positionTarget(oreButton, oreRect());
  setupTargets();
  gaze.addTarget({
    id: 'ore-target',
    label,
    el: oreButton,
    getRect: oreRect,
    dwellMagnet: level === 1,
    recordDetails: level === 2 ? () => {
      const location = locations[count];
      return { row: Math.floor(location / 3), column: location % 3 };
    } : undefined,
    effect: 'tap',
    onProgress: chest ? undefined : updateCrack,
    onSelect: chest ? openMineChest : () => { void dig(); },
  });
}

function updateCrack(progress, source) {
  const steps = mineSteps();
  const next = Math.floor(progress * steps + .001);
  if (next === crack || !digging || source === 'tap') return;
  if (level === 1 && next > crack && next < steps) {
    void playEffect('tap');
    if (next === 1 && !crackSpoken) {
      crackSpoken = true;
      sayLine('g_crack');
    }
  }
  crack = next;
  oreButton.dataset.crack = crack;
  if (mine) updateOre();
  else world.setCrack(crack);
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
      <path fill="#666e62" d="m39 12-18 9v18l18-9Z"/><path fill="${gemColors[index]}" stroke="none" d="m18 10 7-3 6 3-7 4zm9 15 7-4v6l-7 4Z"/>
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

async function flyGem(x, y, index, kind) {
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
  gem.innerHTML = gemDrawing(kind);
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
  const scene = sceneId;
  digging = false;
  const { left, top, width, height } = oreRect();
  const displayedCrack = crack;
  setupTargets(false);
  if (mine) document.body.dataset.minePhase = 'breaking';
  oreButton.hidden = true;
  const steps = mineSteps();
  const first = Math.min(steps, displayedCrack + 1);
  // タップでも、見つめる場合と同じひびを順に見せる。
  for (let next = first; next <= steps; next++) {
    crack = next;
    oreButton.dataset.crack = crack;
    if (mine) updateOre();
    else world.setCrack(crack);
    await delay((reducedMotion ? 126 : 276) / steps);
    if (scene !== sceneId) return;
  }
  oreShown = false;
  updateOre();
  void playEffect('break');
  shardsFrom(left + width / 2, top + height / 2, oreAt);
  if (level === 1) sayLine('g_gem');
  sayInstruction(undefined, 'gem', gemKinds[oreAt].label + 'の ほうせき');
  await collectGem(left + width / 2, top + height / 2, oreAt, mine ? descendMine : startOre);
}

function descendMine() {
  const from = mine.depth;
  mine.layer = count;
  mine.kind = count === 4 ? 5 : rollGem(1);
  mine.oreVisible = count < 4;
  mine.crack = 0;
  document.body.dataset.minePhase = 'descending';
  instruction.hidden = true;
  setupTargets(false);
  if (reducedMotion) {
    mine.depth = count;
    startOre();
    return;
  }
  runPresentation(fast ? 650 : 2600, (progress) => {
    const eased = progress * progress * (3 - 2 * progress);
    mine.depth = from + eased;
    world.render(mine);
    if (progress === 1) startOre();
  });
}

function openMineChest() {
  const { left, top, width, height } = oreRect();
  digging = false;
  hideTargets();
  setupTargets(false);
  document.body.dataset.minePhase = 'opening';
  instruction.hidden = true;
  const prize = awardGem(5);
  runPresentation(fast ? 900 : 2000, (progress) => {
    const lift = Math.min(1, progress / .78);
    mine.opening = reducedMotion ? 1 : lift * lift * (3 - 2 * lift);
    if (mine.opening === 1 && instruction.hidden) {
      sayInstruction(null, 'gem', 'にじいろの ほうせき');
      instruction.hidden = false;
    }
    world.render(mine);
    if (progress === 1) {
      document.body.dataset.minePhase = 'ready';
      void presentGem(left + width / 2, top + height * .17, 5, prize);
    }
  });
}

function awardGem(kind) {
  const index = count++;
  roundGems.push(kind);
  collection.add(kind);
  sessionGems++;
  gems(true);
  return index;
}

async function presentGem(x, y, kind, index, next, hold = 0) {
  const scene = sceneId;
  if (hold) await delay(hold);
  if (scene !== sceneId) return;
  await flyGem(x, y, index, kind);
  if (scene !== sceneId) return;
  gems();
  void playEffect('gem');
  atBreak(count === currentStage().goal ? showResult : next);
}

function collectGem(x, y, kind, next, hold) {
  return presentGem(x, y, kind, awardGem(kind), next, hold);
}

function atBreak(next) {
  // 「おわり」を見つめていたら、そのゲージが減るまで場面を保つ。
  if (exitProgress > 0) {
    boundaryFrame = requestAnimationFrame(() => atBreak(next));
  } else if (performance.now() - lastRest >= restInterval) {
    showResult({ resume: next });
  } else next();
}

function startChase() {
  chase?.destroy();
  const kind = count === 2 ? 5 : Math.floor(Math.random() * 3);
  const course = { ...chaseCourse(count), kind };
  let prize;
  let delivered = false;
  overlay.hidden = true;
  overlay.replaceChildren();
  chaseMeter.hidden = instruction.hidden = false;
  chaseCallout.hidden = true;
  chaseMeter.querySelector('#chase-opponent').textContent = course.opponent.name;
  chaseMeter.querySelector('.chase-meter-own').innerHTML = sideCar(draft);
  chaseMeter.querySelector('.chase-meter-front').innerHTML = sideCar(course.opponent, gemColors[kind]);
  setupTargets();
  const routeTip = () => sayInstruction(settings.input === 'tap' ? 'g_chase_tap' : 'g_chase', 'car');
  const waitAtExit = lines.g_chase_wait_exit?.text ?? 'でぐちで まとう';
  const waitForCar = lines.g_chase_waiting?.text ?? 'まってるよ';
  routeTip();
  // 的の近くに表示される案内や「おわり」を見たときは、車を加速させない。
  const panels = [chaseMeter, stageName, counter, gemTotal, instruction, exit];
  const blocked = ({ x, y }) => panels.some((panel) => {
    if (panel.hidden) return false;
    const rect = panel.getBoundingClientRect();
    if (!rect?.width || !rect.height) return false;
    const margin = panel === exit ? 24 : 0;
    return Math.hypot(Math.max(rect.left - x, 0, x - rect.right), Math.max(rect.top - y, 0, y - rect.bottom)) <= margin;
  });
  chase = createChase({
    course, settings, gaze, button: carButton, fast, reducedMotion, blocked,
    draw(state) {
      world.render(state);
      if (!carButton.hidden) positionTarget(carButton, world.getRect());
      const fraction = state.gap / initialGap;
      chaseBar.style.setProperty('--chase-gap', fraction);
      const percent = Math.ceil(fraction * 100);
      if (chaseBar.getAttribute('aria-valuenow') !== String(percent)) chaseBar.setAttribute('aria-valuenow', percent);
      if (state.watching) document.body.dataset.chaseBoost = '';
      else delete document.body.dataset.chaseBoost;
      const { target, player, rival } = world.getAnchors();
      const hint = state.phase === 'lookout' ? (state.exitSeen ? waitAtExit : 'でぐち')
        : state.help && state.phase !== 'reward' ? waitForCar : '';
      if (chaseCallout.textContent !== hint) chaseCallout.textContent = hint;
      chaseCallout.hidden = !hint;
      if (hint) {
        chaseCallout.style.left = Math.max(91, Math.min(innerWidth - 91, target.x)) + 'px';
        chaseCallout.style.top = target.y + 'px';
      }
      if (prize) {
        const p = reducedMotion ? 1 : smooth((state.gift - .22) / .52);
        prize.style.left = rival.x + (player.x - rival.x) * p + 'px';
        prize.style.top = rival.y + (player.y - rival.y) * p - Math.sin(p * Math.PI) * 48 + 'px';
        prize.style.opacity = smooth((state.gift - .12) / .15) * (1 - smooth((state.gift - .78) / .22));
        if (!delivered && state.gift >= .75) {
          delivered = true;
          gems();
          void playEffect('gem');
        }
      }
    },
    getRect: () => world.getRect(),
    waiting() { sayLine('g_chase_waiting'); },
    change(phase) {
      document.body.dataset.chasePhase = phase;
      const lookout = phase === 'lookout';
      carButton.hidden = phase === 'reward';
      carButton.setAttribute('aria-label', lookout ? 'トンネルの でぐち' : course.opponent.name + 'を おいかける');
      if (lookout) {
        sayInstruction(settings.input === 'tap' ? 'g_chase_exit_tap' : 'g_chase_exit', 'eye');
        sayLine(settings.input === 'tap' ? 'g_chase_exit_tap' : 'g_chase_exit');
      } else if (phase === 'found') {
        sayInstruction('g_chase_followed', 'car', 'みつけた！');
        sayLine('g_chase_followed');
      } else if (phase === 'follow') {
        routeTip();
      }
    },
    reward(point, seconds) {
      if (point) {
        selections++;
        recordSelection({
          date: new Date().toISOString(), id: carButton.id, label: 'くるまを おいかける', mode: point.input,
          seconds: Math.round(seconds * 100) / 100,
          row: Math.floor(3 * point.y / innerHeight), column: Math.floor(3 * point.x / innerWidth),
        });
      }
      awardGem(kind);
      const line = 'g_chase_caught_' + gemKinds[kind].id;
      sayInstruction(line, 'gem', 'おいついた！ ' + gemKinds[kind].label + 'の ほうせき', { gem: kind });
      sayLine(line);
      prize = document.createElement('div');
      prize.className = 'chase-prize';
      prize.innerHTML = gemDrawing(kind);
      effects.append(prize);
    },
    finish() {
      prize?.remove();
      atBreak(count === currentStage().goal ? showResult : showChaseRound);
    },
  });
}

async function startDrive(scene) {
  const [{ createIslandDrive, createDriveCockpit, driveDirections }, { createIslandDriveSvg }] = await Promise.all([
    import('./island-drive.js'), import('./island-drive-svg.js'),
  ]);
  if (scene !== sceneId) return;
  const seat = settings.driveView === 'seat';
  const view = import('./island-drive-world.js').then((module) => module.createIslandDriveWorld);
  const mounted = await mountActivity(view, createIslandDriveSvg, () => drive?.redraw(), { design: draft, seat, reducedMotion });
  if (!mounted || scene !== sceneId) return;
  const updateCockpit = seat ? createDriveCockpit(driveCockpit, draft) : null;
  driveCockpit.hidden = !seat;
  driveHud.hidden = false;
  document.body.dataset.driveView = settings.driveView;

  drive = createIslandDrive({ fast, reducedMotion, seat,
    draw(state, now) {
      world.render(state, now);
      updateCockpit?.(state);
    },
    driving(leg, destination) {
      overlay.hidden = true;
      overlay.replaceChildren();
      document.body.dataset.drivePhase = 'road';
      driveScenery.textContent = destination;
      driveSteps.setAttribute('aria-valuenow', leg);
      [...driveSteps.children].forEach((step, i) => step.toggleAttribute('data-passed', i < leg));
      setupTargets(false);
      gaze.waitForDwellMove();
    },
    stop(branches, take) {
      atBreak(() => {
        document.body.dataset.drivePhase = 'crossroad';
        overlay.hidden = false;
        overlay.className = 'drive-crossroad';
        const section = document.createElement('section');
        section.id = 'drive-directions';
        section.setAttribute('aria-labelledby', 'drive-prompt');
        const prompt = document.createElement('h2');
        prompt.id = 'drive-prompt';
        prompt.className = 'panel';
        prompt.textContent = 'どっちへ いく？';
        section.append(prompt);
        overlay.replaceChildren(section);
        setupTargets();
        gaze.waitForDwellMove();
        sayLine('g_drive_crossroad');
        for (const [id, { name }] of Object.entries(branches)) {
          const { label, symbol } = driveDirections[id];
          const card = driveButton(section, 'drive-' + id, label, symbol, 'panel game-choice', () => {
            sayLine('g_drive_' + id);
            take(id);
          });
          const caption = document.createElement('small');
          caption.textContent = name;
          card.append(caption);
        }
      });
    },
    reward() {
      document.body.dataset.drivePhase = 'celebration';
      driveScenery.textContent = 'しまに とうちゃく';
      awardGem(0);
      void playEffect('gem');
      sayLine('g_drive_home');
    },
    finish() {
      atBreak(() => {
        document.body.dataset.drivePhase = 'finished';
        overlay.hidden = false;
        overlay.className = 'drive-finished';
        const result = document.createElement('section');
        result.id = 'drive-finish';
        result.setAttribute('aria-labelledby', 'drive-finish-title');
        result.innerHTML = `<div class="panel drive-prize">${gemDrawing(0)}<div>
          <h2 id="drive-finish-title">しまを いっしゅう！</h2><p>みずいろの ほうせき 1こ</p></div></div>`;
        const actions = document.createElement('div');
        actions.className = 'game-result-actions';
        result.append(actions);
        overlay.replaceChildren(result);
        setupTargets();
        gaze.waitForDwellMove();
        driveButton(actions, 'drive-again', 'もういちど', 'again', 'panel action', () => { void startStage(6); });
        driveButton(actions, 'game-stages', 'あそびを えらぶ', 'grid', 'panel action', () => showMenu(lastMenuPage));
      });
    },
  });
}

function showChaseRound() {
  document.body.dataset.chasePhase = 'ready';
  overlay.hidden = false;
  instruction.hidden = true;
  overlay.className = 'car-scene activity-result';
  const actions = document.createElement('div');
  actions.className = 'car-scene-actions';
  overlay.replaceChildren(actions);
  setupTargets();
  gaze.waitForDwellMove();
  action(actions, 'chase-next', 'つぎ', 'next', startChase);
  action(actions, 'game-stages', 'あそびを えらぶ', 'grid', () => showMenu(1));
}

function showChoices(id, prompt, heading) {
  overlay.hidden = false;
  overlay.className = 'game-choices-overlay';
  const box = document.createElement('section');
  box.id = id;
  box.className = 'choice-screen';
  const title = document.createElement('h2');
  title.textContent = heading ?? lines[prompt]?.text ?? ({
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

function addPrice(card, caption) {
  const price = document.createElement('small');
  price.className = 'reward-price';
  price.textContent = caption;
  card.classList.add('priced-choice');
  card.append(price);
}

function showPartUnlock({ id, cost, label, design, key, apply }) {
  const missing = Math.max(0, cost - collection.balance());
  const grid = showChoices('car-builder', null, missing
    ? label + 'まで あと ' + missing + 'こ' : label + 'を ひらく？');
  if (!missing) {
    const unlock = choice(grid, 'part-unlock', cost + 'こで ひらく', null, () => {
      if (!collection.buy(id)) return;
      gems();
      apply();
    });
    studio.paintCards([{ button: unlock, design }], key);
  }
  choice(grid, 'part-unlock-back', 'もどる', 'back', showBuilder).classList.add('part-navigation');
  grid.dataset.count = grid.childElementCount;
}

function startIslandScreen(label) {
  cleanScene();
  level = 0;
  menu.hidden = instruction.hidden = true;
  header.hidden = false;
  stageName.textContent = label;
  gems();
}

function showBook(page) {
  startIslandScreen('ずかん');
  const headings = ['よくある ほうせき', 'ときどき みつかる ほうせき', 'めずらしい ほうせき'];
  const grid = showChoices('gem-book', null, headings[page]);
  grid.classList.add('reward-gallery');
  const indexes = [[0, 1, 2], [3, 4], [5]][page];
  for (const i of indexes) {
    const quantity = collection.counts[i];
    const card = document.createElement('article');
    card.className = 'panel gem-entry';
    card.dataset.kind = gemKinds[i].id;
    card.innerHTML = gemDrawing(i, { unseen: !quantity });
    const name = document.createElement('h3');
    name.textContent = quantity ? gemKinds[i].label : 'まだ みつけていない';
    const amount = document.createElement('p');
    amount.textContent = quantity + 'こ';
    card.append(name, amount);
    grid.append(card);
  }
  const footer = document.createElement('div');
  footer.className = 'reward-actions';
  action(footer, 'book-next', page === 2 ? 'さいしょ' : 'つぎ', 'next', () => showBook((page + 1) % 3));
  action(footer, 'book-back', 'あそびを えらぶ', 'grid', () => showMenu(2));
  grid.after(footer);
}

function showIsland(page = 0) {
  startIslandScreen('しまを つくる');
  const grid = showChoices('island-builder', null, 'なにを つくる？');
  grid.classList.add('reward-gallery');
  for (const building of islandBuildings.slice(page * 2, page * 2 + 2)) {
    const { id, label, cost } = building;
    const built = collection.has(id);
    const button = choice(grid, 'build-' + id, label, null, () => {
      if (built) showConstruction(building, page, false);
      else if (collection.buy(id)) {
        sessionBuildings.push(building);
        showConstruction(building, page, true);
      } else showBuildCost(building, page);
    });
    button.insertAdjacentHTML('afterbegin', buildingDrawing(building));
    addPrice(button, built ? 'たてたよ' : 'ほうせき ' + cost + 'こ');
  }
  const footer = document.createElement('div');
  footer.className = 'reward-actions';
  action(footer, 'build-next', page === 2 ? 'さいしょ' : 'つぎ', 'next', () => showIsland((page + 1) % 3));
  action(footer, 'build-back', 'あそびを えらぶ', 'grid', () => showMenu(2));
  grid.after(footer);
}

function showBuildCost(building, page) {
  const missing = building.cost - collection.balance();
  const grid = showChoices('build-cost', null, building.label + 'まで あと ' + missing + 'こ');
  const back = choice(grid, 'build-cost-back', 'もどる', null, () => showIsland(page));
  back.insertAdjacentHTML('afterbegin', buildingDrawing(building));
}

function runPresentation(duration, frame) {
  let previous;
  let elapsed = 0;
  function animate(now) {
    if (document.hidden) previous = undefined;
    else {
      elapsed += Math.min(100, now - (previous ?? now));
      previous = now;
      const progress = Math.min(1, elapsed / duration);
      frame(progress);
      if (progress === 1) return;
    }
    sceneFrame = requestAnimationFrame(animate);
  }
  sceneFrame = requestAnimationFrame(animate);
}

async function showConstruction(building, page, growing) {
  startIslandScreen(building.label);
  const scene = sceneId;
  overlay.replaceChildren();
  overlay.hidden = false;
  overlay.className = 'car-scene';
  overlay.dataset.islandPhase = 'playing';
  setupTargets(false);
  gaze.waitForDwellMove();
  let progress = growing ? 0 : 1;
  await renderIsland({
    stage: 0, design: ownedCar, route: carRoute(0), construction: building,
  }, (view) => view.setConstruction(progress));
  if (scene !== sceneId) return;

  function finish() {
    overlay.dataset.islandPhase = 'ready';
    const actions = document.createElement('section');
    actions.className = 'car-scene-actions';
    overlay.append(actions);
    setupTargets();
    gaze.waitForDwellMove();
    action(actions, 'build-again', 'ほかも つくる', 'pick', () => showIsland(page));
    action(actions, 'build-menu', 'あそびを えらぶ', 'grid', () => showMenu(2));
  }
  if (!growing) finish();
  else runPresentation(fast ? 2300 : 10000, (value) => {
    progress = value;
    world.setConstruction(value);
    if (value === 1) finish();
  });
}

function leave() {
  cleanScene();
  header.hidden = menu.hidden = instruction.hidden = true;
  gaze.clearTargets();
  gaze.setMagnet(true);
  gaze.waitForDwellMove();
  overlay.className = 'summary-overlay';
  overlay.hidden = false;
  const summary = document.createElement('section');
  summary.id = 'game-summary';
  summary.className = 'panel game-summary';
  summary.innerHTML = `<h2>きょうの せいか</h2>
    <div class="summary-stats">
      <p id="summary-gems">${gemDrawing(0)}<span>あつめた ほうせき</span><strong>${sessionGems}こ</strong></p>
      <p id="summary-buildings">${icon('garage')}<span>つくった もの</span><strong>${sessionBuildings.length}こ</strong></p>
      <p id="summary-selections">${icon('eye')}<span>えらんだ かいすう</span><strong>${selections}かい</strong></p>
    </div>`;
  if (sessionBuildings.length) {
    const built = document.createElement('p');
    built.className = 'summary-buildings';
    built.textContent = sessionBuildings.map(({ label }) => label).join('・');
    summary.append(built);
  }
  const footer = document.createElement('div');
  footer.className = 'summary-actions';
  summary.append(footer);
  overlay.replaceChildren(summary);
  // 「ホームへ」は すぐに出す（待たせない）
  action(footer, 'game-home', 'ホームへ', 'home', goHome);
}

function showBuilder(announce = false) {
  const step = carParts[part];
  delete overlay.dataset.carPhase;
  stageName.textContent = currentStage().label;
  const grid = showChoices('car-builder', step.line);
  if (announce) sayLine(step.line);
  const paged = step.options.length + Number(part > 0) > 4;
  const options = paged ? step.options.slice(partPage * 2, partPage * 2 + 2) : step.options;
  const cards = options.map(({ id, label, cost }) => {
    const design = { ...draft, [step.key]: id };
    const locked = cost && !collection.has(id);
    const apply = () => {
      draft = design;
      part++;
      partPage = 0;
      if (part < carParts.length) {
        atBreak(() => showBuilder(true));
        return;
      }
      ownedCar = draft;
      writeSaved('car', ownedCar);
      showCarScene('showroom');
    };
    const button = choice(grid, 'part-' + id, label, null,
      locked ? () => showPartUnlock({ id, label, cost, design, key: step.key, apply }) : apply);
    if (locked) addPrice(button, cost + 'こで ひらく');
    return { button, design };
  });
  if (paged) {
    const label = step.key === 'paint' ? 'ほかの いろ' : 'ほかの かざり';
    choice(grid, 'car-parts-next', label, 'next', () => {
      partPage = (partPage + 1) % Math.ceil(step.options.length / 2);
      atBreak(showBuilder);
    }).classList.add('part-navigation');
  }
  if (part > 0) {
    choice(grid, 'car-part-back', 'もどる', 'back', () => {
      part--;
      const previous = carParts[part];
      const chosen = previous.options.findIndex(({ id }) => id === draft[previous.key]);
      partPage = previous.options.length + Number(part > 0) > 4 ? Math.floor(chosen / 2) : 0;
      atBreak(() => showBuilder(true));
    }).classList.add('part-navigation');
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

  studio.start(kind, ownedCar, () => atBreak(() => {
    // ひとやすみの画面が間に入ったときは、ボタンの置き場をもう一度つける（消えたままにならないように）
    overlay.hidden = false;
    overlay.className = 'car-scene';
    if (!actions.isConnected) overlay.replaceChildren(actions);
    overlay.dataset.carPhase = 'ready';
    if (driving) stageName.textContent = 'しまに もどったよ';
    setupTargets();
    gaze.waitForDwellMove();
    actions.hidden = false;
    if (driving) {
      action(actions, 'car-go-travel', 'この くるまで でかける', 'map', () => { void startStage(5, true); });
      action(actions, 'car-show-again', 'くるまを みる', 'garage', () => showCarScene('showroom'));
    } else {
      action(actions, 'car-test-drive', 'ためしに はしる', 'car', () => showCarScene('drive'));
      action(actions, 'car-rebuild', 'つくりなおす', 'again', () => {
        studio.clearScene();
        part = partPage = 0;
        draft = { ...ownedCar };
        atBreak(() => showBuilder(true));
      });
    }
    action(actions, 'game-stages', 'あそびを えらぶ', 'grid', () => showMenu(1));
  }));
}

function showDestinations(announce = false) {
  atBreak(() => {
    delete overlay.dataset.journeyPhase;
    stageName.hidden = false;
    stageName.textContent = 'いきさき';
    const grid = showChoices('destinations', 'g_travel');
    const choices = destinations.filter((place) => place !== currentPlace);
    grid.dataset.count = choices.length;
    for (const place of choices) {
      choice(grid, 'destination-' + place.id, place.label, place.id, () => travel(place));
    }
    if (announce) sayLine('g_travel');
  });
}

function travel(place) {
  const route = planJourney(currentPlace.id, place.id, islandHeading);
  setupTargets(false);
  gaze.waitForDwellMove();
  overlay.hidden = false;
  overlay.className = 'travel-scene';
  overlay.replaceChildren();
  overlay.dataset.journeyPhase = 'driving';
  overlay.dataset.from = route.from;
  overlay.dataset.to = route.to;
  instruction.hidden = stageName.hidden = true;
  sayLine(place === islandStop ? 'g_return_island' : 'g_drive_' + place.id);
  const showProgress = makeJourneyMap(journeyMap, currentPlace, place, paints[ownedCar.paint][0]);
  showProgress(0);
  const spots = discoverySpots(route);
  let arrived = false;
  studio.driveTo(route, spots, (seconds) => {
    if (seconds < route.duration) {
      showProgress(route.distanceAt(seconds) / route.length);
    } else if (!arrived) {
      arrived = true;
      overlay.dataset.journeyPhase = 'arriving';
      journeyMap.hidden = true;
      if (place.id === 'school') void playEffect('schoolBell');
    }
  }, () => {
    if (place === islandStop) islandHeading = route.poseAt(route.duration, {}).heading;
    currentPlace = place;
    atBreak(showJourneyResult);
  });
}

function showJourneyResult() {
  const returned = currentPlace === islandStop;
  const line = 'g_arrive_' + currentPlace.id;
  const text = lines[line]?.text ?? (returned ? 'しまに もどったよ' : currentPlace.label + 'に ついたよ');
  const box = document.createElement('section');
  box.id = 'game-clear';
  box.className = 'panel game-result';
  box.innerHTML = icon(currentPlace.symbol ?? currentPlace.id);
  const title = document.createElement('h2');
  title.textContent = text;
  const actions = document.createElement('div');
  actions.className = 'game-result-actions';
  setupTargets();
  gaze.waitForDwellMove();
  action(actions, 'game-again', returned ? 'いきさきを えらぶ' : 'ほかの ばしょへ', 'map',
    () => showDestinations(true));
  if (!returned) action(actions, 'game-return', 'しまに かえる', 'home', () => travel(islandStop));
  action(actions, 'game-stages', 'あそびを えらぶ', 'grid', () => showMenu(2));
  box.append(title, actions);
  overlay.replaceChildren(box);
  overlay.className = 'game-arrival';
  overlay.dataset.journeyPhase = 'ready';
  sayLine(line, { text });
}

function showResult({ resume } = {}) {
  setupTargets();
  gaze.waitForDwellMove();
  overlay.hidden = false;
  overlay.className = !resume && (level === 1 || level === 3) ? 'activity-result' : '';
  const box = document.createElement('section');
  box.id = resume ? 'game-rest' : 'game-clear';
  box.className = 'panel game-result';
  box.innerHTML = icon(resume ? 'closed' : level === 4 ? 'garage' : 'gem');
  const title = document.createElement('h2');
  title.textContent = resume ? 'ひとやすみ' : 'できた';
  const description = document.createElement('p');
  const line = resume ? 'g_rest' : currentStage().clear;
  description.textContent = lines[line]?.text ?? '';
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
    action(actions, 'game-again', 'もういちど', 'again', () => { void startStage(level); });
  }
  action(actions, 'game-stages', 'あそびを えらぶ', 'grid', () => showMenu(Math.floor((level - 1) / 2)));
  box.append(title);
  if (description.textContent) box.append(description);
  box.append(actions);
  overlay.replaceChildren(box);
  instruction.hidden = true;
  sayLine(line);
}

addEventListener('resize', () => {
  // 描画側が新しい画面サイズを反映したあと、ボタンを重ね直す。
  requestAnimationFrame(() => {
    if (!oreButton.hidden) positionTarget(oreButton, oreRect());
    chase?.redraw();
  });
});
addEventListener('pagehide', (event) => {
  if (!event.persisted) cleanScene();
});
const bookmarked = Number(pageOptions.get('stage'));
if (Number.isInteger(bookmarked) && stages[bookmarked - 1]) void startStage(bookmarked);
else showMenu();
