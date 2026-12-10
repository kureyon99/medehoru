import { readSaved, writeSaved } from './settings.js';

export const gemKinds = [
  { id: 'sky', label: 'みずいろ', color: '#4fc3c8' },
  { id: 'sun', label: 'きいろ', color: '#f2b950' },
  { id: 'ember', label: 'あか', color: '#db735c' },
  { id: 'leaf', label: 'みどり', color: '#85ad61' },
  { id: 'indigo', label: 'あいいろ', color: '#526b9e' },
  { id: 'rainbow', label: 'にじいろ', color: '#8fb8a4' },
];

const chances = {
  1: [84, 14, 2],
  2: [68, 26, 6],
  3: [76, 20, 4],
};

export function rollGem(stage, chance = Math.random()) {
  const [common, occasional] = chances[stage];
  const value = chance * 100;
  if (value < common) return Math.floor(value / common * 3);
  if (value < common + occasional) return 3 + Math.floor((value - common) / occasional * 2);
  return 5;
}

export const gemColors = gemKinds.map(({ color }) => color);
export const rainbowColors = ['#e69b78', '#efd088', '#8fbf87', '#8ec9cb', '#86a7ca', '#c7a2b3'];

let drawingId = 0;
export function gemDrawing(index, { unseen = false, className = 'icon' } = {}) {
  const outline = 'M17 11h38l12 17-31 36L5 28Z';
  const tint = gemColors[index] ?? gemColors[0];
  const rainbow = index === 5;
  const id = 'gem-shape-' + ++drawingId;
  return `<svg class="${className}" viewBox="0 0 72 72" aria-hidden="true" focusable="false">
    <path d="${outline}" fill="${unseen ? '#746c61' : tint}" stroke="#4a3220" stroke-width="3.5" stroke-linejoin="round"/>
    ${unseen ? '' : `
      ${rainbow ? `<clipPath id="${id}"><path d="${outline}"/></clipPath>
        <g clip-path="url(#${id})"><g class="gem-rainbow-wheel">
          ${rainbowColors.map((color, i) =>
            `<path fill="${color}" d="M36 36 8-13h56Z" transform="rotate(${60 * i} 36 36)"/>`).join('')}
        </g></g>` : ''}
      <path fill="#fff7db" opacity=".37" d="M17 13h18l-9 16H7Zm19 17h15L36 60Z"/>
      <path fill="#332d32" opacity=".22" d="M7 29h19l10 32Zm29 32 15-32h14Z"/>
      <path fill="none" stroke="#4a3220" stroke-width="2.5" stroke-linejoin="round"
        d="${outline} M5 28h62M26 28l10 36 15-36-9-17m-9 0-7 17"/>`}
  </svg>`;
}

const countOf = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0;

export function createGemCollection(builds, parts) {
  const saved = readSaved('gemCollection', {});
  const legacy = countOf(readSaved('gems', 0));
  const hasCounts = Array.isArray(saved.counts) && saved.counts.length === gemKinds.length;
  const counts = gemKinds.map((_, i) => hasCounts ? countOf(saved.counts[i])
    : i < 3 ? Math.floor(legacy / 3) + Number(i < legacy % 3) : 0);
  const purchaseCosts = new Map([...builds, ...parts].map(({ id, cost }) => [id, cost]));
  const purchased = new Set(Array.isArray(saved.purchased)
    ? saved.purchased.filter((id) => purchaseCosts.has(id)) : []);
  const sum = () => counts.reduce((total, count) => Math.min(Number.MAX_SAFE_INTEGER, total + count), 0);
  const balance = () => Math.max(0, sum() - [...purchased].reduce((spent, id) => spent + purchaseCosts.get(id), 0));

  function save() {
    // 種類・購入をまとめて保存し、支払いと所有物が食い違わないようにする。
    if (writeSaved('gemCollection', { counts, purchased: [...purchased] })) writeSaved('gems', sum());
  }

  return {
    counts,
    balance,
    has: (id) => purchased.has(id),
    add(index) {
      counts[index] = Math.min(Number.MAX_SAFE_INTEGER, counts[index] + 1);
      save();
    },
    buy(id) {
      if (purchased.has(id) || !purchaseCosts.has(id) || balance() < purchaseCosts.get(id)) return false;
      purchased.add(id);
      save();
      return true;
    },
    buildings: () => builds.filter(({ id }) => purchased.has(id)).map(({ id }) => id),
  };
}
