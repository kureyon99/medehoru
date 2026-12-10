import { readSaved } from './settings.js';

export const carParts = [
  { key: 'shape', line: 'g_shape', options: [
    { id: 'compact', label: 'こがたしゃ' }, { id: 'truck', label: 'トラック' },
    { id: 'bus', label: 'バス' },
  ] },
  { key: 'paint', line: 'g_paint', options: [
    { id: 'red', label: 'あか' }, { id: 'blue', label: 'あお' },
    { id: 'green', label: 'みどり' }, { id: 'yellow', label: 'きいろ' },
    { id: 'white', label: 'しろ' }, { id: 'orange', label: 'オレンジ' },
    { id: 'gold', label: 'きんいろ', cost: 6 }, { id: 'indigo-paint', label: 'あいいろ', cost: 5 },
  ] },
  { key: 'tires', line: 'g_tires', options: [
    { id: 'regular', label: 'ふつう' }, { id: 'wide', label: 'おおきい' }, { id: 'trail', label: 'ごつごつ' },
  ] },
  { key: 'trim', line: 'g_trim', options: [
    { id: 'flag', label: 'はた' }, { id: 'lights', label: 'ライト' },
    { id: 'cargo', label: 'やねの にだい' }, { id: 'wing', label: 'うしろの はね' },
    { id: 'lightbar', label: 'ライトバー', cost: 4 }, { id: 'rack', label: 'ルーフラック', cost: 5 },
  ] },
];

export const paints = {
  red: ['#d66343', '#e98a61', '#a84b35'],
  blue: ['#477f9e', '#79afc4', '#395d7b'],
  green: ['#618c49', '#90ad61', '#4b683d'],
  yellow: ['#cf9833', '#f0c761', '#966823'],
  white: ['#e1ddcd', '#fff6de', '#a79f8a'],
  orange: ['#cd7c42', '#efa86b', '#a45a30'],
  gold: ['#bc8b34', '#f3ce70', '#825f2c'],
  'indigo-paint': ['#4a608d', '#718ab5', '#33456a'],
};
export const unlockableParts = carParts.flatMap(({ options }) => options.filter(({ cost }) => cost));
export const defaultCar = { shape: 'compact', paint: 'red', tires: 'regular', trim: 'cargo' };

export function loadCar(hasPart = () => true) {
  const saved = readSaved('car', {}) ?? {};
  return Object.fromEntries(carParts.map(({ key, options }) => [
    key, options.find(({ id, cost }) => id === saved[key] && (!cost || hasPart(id)))?.id ?? defaultCar[key],
  ]));
}

export const destinations = [
  { id: 'mountain', label: 'やま', stop: -8.3, svgStop: 0.9 },
  { id: 'sea', label: 'うみ', stop: -2.8, svgStop: 5.1 },
  { id: 'town', label: 'まち', stop: 2.8, svgStop: 9.7 },
  { id: 'school', label: 'がっこう', stop: 8.3, svgStop: 14 },
];

export function carDrawing(car, detail) {
  const [paint, top, side] = paints[car.paint];
  const bus = car.shape === 'bus';
  const truck = car.shape === 'truck';
  const axle = { regular: [8, 11], wide: [11, 14], trail: [10, 13] }[car.tires];
  const wheels = [[bus ? 31 : 40, bus ? 85 : 88], [89, 106]].map(([x, y]) => `
    <ellipse fill="#39332d" cx="${x}" cy="${y}" rx="${axle[0]}" ry="${axle[1]}" transform="rotate(-18 ${x} ${y})"/>
    <ellipse fill="${car.tires === 'trail' ? '#cf9e52' : '#b9ad96'}" cx="${x}" cy="${y}" rx="4" ry="6"/>
    ${car.tires === 'trail' ? `<path stroke="#c6ad88" stroke-width="1.6" d="M${x - 9} ${y - 4}l4-1m8 9 4-1"/>` : ''}`).join('');
  const trim = {
    flag: '<path stroke="#65533d" stroke-width="3" d="M62 47V12"/><path fill="#edac4a" d="M62 12h24l-7 7 7 7H62Z"/>',
    lights: '<path fill="#665944" d="m66 41 24 10V37L66 27Z"/><path fill="#ffe05e" d="m68 37 8 4v-7l-8-4Zm12 5 8 4v-7l-8-4Z"/>',
    cargo: '<path fill="#bb9265" d="m57 38 13-8 22 9-13 9Z"/><path fill="#9c7048" d="m57 38 22 10v5L57 44Zm22 10 13-9v5l-13 9Z"/>',
    wing: `<path stroke="#554637" stroke-width="4" d="M26 70v-14m23 3V45"/><path fill="${side}" d="m19 57 30-19 11 5-30 19Z"/>`,
    lightbar: '<path fill="#5b5345" d="m54 32 12-7 32 13v8l-12 7-32-13Z"/><path fill="#ffdc7b" d="m57 34 29 12v5L57 39Z"/><path fill="#ffedac" d="m87 46 9-6v5l-9 6Z"/>',
    rack: '<path fill="#c49865" d="m51 36 14-10 35 14-14 11Z"/><path fill="#8e6647" d="m51 36 35 15v6L51 42Zm35 15 14-11v6L86 57Z"/><path d="m60 35 29 12M66 31l29 12" stroke="#e3ba80"/>',
  }[car.trim];
  const cabin = bus ? `
      <path fill="#f4e8cd" d="m20 50 38-24 85 33-39 26Z"/>
      <path fill="${paint}" d="m20 50 84 35v20L20 70Zm123 9-39 26v20l39-25Z"/>
      <path fill="#82b7c3" d="m25 55 75 31v12L25 68Z"/><path d="M43 63v13m20-5v13m18-5v13"/>
      <path fill="#abd3d6" d="m138 65-29 20v13l29-20Z"/>` : `
      ${truck ? `<path fill="${side}" d="m23 63 28-18 25 10-28 19Z"/><path fill="${paint}" d="m23 63 25 11v10L23 74Z"/>` : ''}
      <g transform="${truck ? 'translate(22 2)' : ''}">
        <path fill="#f4e8cd" d="m48 50 22-16 42 16-24 17Z"/>
        <path fill="#82b7c3" d="m48 50 40 17v19L48 69Z"/>
        <path fill="#abd3d6" d="m112 50-24 17v19l24-18Z"/>
        <path d="m69 60 0 17"/>
      </g>`;
  const viewBox = detail === 'tires' ? '20 63 96 69'
    : detail === 'trim' ? car.trim === 'wing' ? '6 29 91 66'
      : car.trim === 'flag' ? '29 6 100 72' : truck ? '65 20 89 63' : '34 20 92 65'
      : '0 0 170 134';
  return `<svg class="icon car-drawing" viewBox="${viewBox}" aria-hidden="true" focusable="false">
    <g stroke="#4c3627" stroke-width="2.5" stroke-linejoin="round">
      <path stroke="none" fill="#59412930" d="m9 89 51-36 99 38-53 34Z"/>
      <path fill="${top}" d="m18 64 43-28 86 34-43 29Z"/>
      <path fill="${side}" d="M18 64v20l86 34V99Z"/>
      <path fill="${paint}" d="m147 70-43 29v19l43-28Z"/>
      ${cabin}
      <g transform="${truck && car.trim !== 'wing' ? 'translate(22 2)' : bus && car.trim !== 'wing' ? 'translate(6 -6)' : ''}">${trim}</g>
      ${wheels}
      <path class="headlights" fill="#f8e9bf" d="m110 100 9-6v7l-9 6Zm23-15 9-6v7l-9 6Z"/>
    </g>
  </svg>`;
}

// Both drawings use the same normalized route position and elapsed time.
export function carRoute(stage, speed, reducedMotion) {
  let from = stage === 5 ? 0 : -0.85;
  let to = from;
  let started = performance.now();
  let duration = 0;
  let lastTime = started;
  let angle = Math.asin(from);
  let running = stage === 1 || stage === 2;
  let direction = 1;
  let position = from;
  const rate = stage === 3 ? (speed === 'normal' && !reducedMotion ? 0.36 : 0.23) : 0.155;
  return {
    update(now) {
      if (running && (!reducedMotion || stage === 3)) {
        angle += Math.max(0, Math.min(65, now - lastTime)) / 1000 * rate;
        position = Math.sin(angle);
        direction = Math.cos(angle) >= 0 ? 1 : -1;
      } else if (duration) {
        const progress = Math.min(1, Math.max(0, (now - started) / duration));
        position = from + (to - from) * progress * progress * (3 - 2 * progress);
        if (progress === 1) duration = 0;
      }
      lastTime = now;
      return position;
    },
    get direction() { return direction; },
    get moving() { return running || duration > 0; },
    run(value) {
      running = value;
      lastTime = performance.now();
    },
    drive(stop, now, ms) {
      running = false;
      from = position;
      to = stop / 8.6;
      direction = to >= from ? 1 : -1;
      started = now;
      duration = ms;
    },
  };
}
