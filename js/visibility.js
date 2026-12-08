import { readSaved } from './settings.js';

export const regionNames = ['左上', '上の中央', '右上', '左の中央', '中央', '右の中央', '左下', '下の中央', '右下'];

export function oreCenter(index) {
  return {
    x: 0.5 + (index % 3 - 1) * 0.216,
    y: [0.309, 0.50, 0.734][Math.floor(index / 3)],
  };
}

export function visibilityResults() {
  const saved = readSaved('visibility', null);
  return Array.isArray(saved?.results) && saved.results.length === 9 ? saved : null;
}

export function searchLocations(useVisibility) {
  const results = useVisibility ? visibilityResults()?.results : null;
  const remaining = regionNames.map((_, index) => {
    const result = results?.[index];
    const slow = result?.slow ?? (result?.seconds > 4);
    const weight = !result ? 4 : !result.selected ? 1 : slow ? 2 : 4;
    return { index, weight };
  });
  return Array.from({ length: 6 }, () => {
    const total = remaining.reduce((sum, location) => sum + location.weight, 0);
    let draw = Math.random() * total;
    const chosen = remaining.findIndex(({ weight }) => (draw -= weight) < 0);
    return remaining.splice(chosen, 1)[0].index;
  });
}
