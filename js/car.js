import { readSaved } from './settings.js';

export const carParts = [
  { key: 'paint', line: 'g_paint', options: [
    { id: 'red', label: 'あか' }, { id: 'blue', label: 'あお' },
    { id: 'green', label: 'みどり' }, { id: 'yellow', label: 'きいろ' },
  ] },
  { key: 'tires', line: 'g_tires', options: [
    { id: 'regular', label: 'ふつう' }, { id: 'wide', label: 'おおきい' }, { id: 'trail', label: 'ごつごつ' },
  ] },
  { key: 'trim', line: 'g_trim', options: [
    { id: 'flag', label: 'はた' }, { id: 'lights', label: 'ライト' }, { id: 'cargo', label: 'にだい' },
  ] },
];

export const paints = {
  red: ['#d66343', '#e98a61', '#a84b35'],
  blue: ['#477f9e', '#79afc4', '#395d7b'],
  green: ['#618c49', '#90ad61', '#4b683d'],
  yellow: ['#cf9833', '#f0c761', '#966823'],
};
export const defaultCar = { paint: 'red', tires: 'regular', trim: 'cargo' };

export function loadCar() {
  const saved = readSaved('car', {});
  return Object.fromEntries(carParts.map(({ key, options }) => [
    key, options.find(({ id }) => id === saved[key])?.id ?? defaultCar[key],
  ]));
}

export const destinations = [
  { id: 'mountain', label: 'やま', stop: -8.3, svgStop: 0.9 },
  { id: 'sea', label: 'うみ', stop: -2.8, svgStop: 5.1 },
  { id: 'town', label: 'まち', stop: 2.8, svgStop: 9.7 },
  { id: 'school', label: 'がっこう', stop: 8.3, svgStop: 14 },
];

export function carDrawing(car) {
  const [paint, top, side] = paints[car.paint];
  const axle = car.tires === 'regular' ? [8, 11] : [11, 14];
  const wheels = [[40, 88], [85, 105]].map(([x, y]) => `
    <ellipse fill="#39332d" cx="${x}" cy="${y}" rx="${axle[0]}" ry="${axle[1]}" transform="rotate(-18 ${x} ${y})"/>
    <ellipse fill="${car.tires === 'trail' ? '#cf9e52' : '#b9ad96'}" cx="${x}" cy="${y}" rx="4" ry="6"/>
    ${car.tires === 'trail' ? `<path stroke="#c6ad88" stroke-width="1.6" d="M${x - 9} ${y - 4}l4-1m8 9 4-1"/>` : ''}`).join('');
  const trim = {
    flag: '<path stroke="#65533d" stroke-width="4" d="M37 60V23"/><path fill="#edac4a" d="M37 24h26l-7 8 7 7H37Z"/>',
    lights: '<path fill="#665944" d="m68 43 19 7v-9l-19-7Z"/><path fill="#ffe0a1" d="m70 41 5 2v-5l-5-2Zm9 4 5 2v-5l-5-2Z"/>',
    cargo: '<path fill="#b68b5d" d="m31 60 15-9 20 8-15 10Z"/><path fill="#8d6540" d="m31 60 20 9v11L31 71Zm20 9 15-10v11L51 80Z"/>',
  }[car.trim];
  return `<svg class="icon car-drawing" viewBox="0 0 170 134" aria-hidden="true" focusable="false">
    <g stroke="#4c3627" stroke-width="2.5" stroke-linejoin="round">
      <path stroke="none" fill="#59412930" d="m9 89 51-36 99 38-53 34Z"/>
      <path fill="${top}" d="m18 64 43-28 86 34-43 29Z"/>
      <path fill="${side}" d="M18 64v20l86 34V99Z"/>
      <path fill="${paint}" d="m147 70-43 29v19l43-28Z"/>
      <path fill="#f4e8cd" d="m48 50 22-16 42 16-24 17Z"/>
      <path fill="#82b7c3" d="m48 50 40 17v19L48 69Z"/>
      <path fill="#abd3d6" d="m112 50-24 17v19l24-18Z"/>
      <path d="m69 60 0 17"/>
      ${trim}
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
