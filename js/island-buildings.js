const stone = '#a69a82';
const trim = '#f1deac';
const wood = '#aa7950';
const dark = '#735541';
const red = '#ae634e';
const teal = '#698e8d';

// Each block is [x, bottom, z, width, height, depth, color].
export const islandBuildings = [
  {
    id: 'beacon', label: 'とうだいの あかり', cost: 3, site: [7.5, 1.5, 9.15],
    blocks: [
      [0, 0, 0, 2.45, .21, 2.25, stone],
      [0, .21, 0, 1.87, .77, 1.72, trim],
      [0, .98, 0, 1.68, .69, 1.57, red],
      [0, 1.67, 0, 1.51, .79, 1.44, trim],
      [0, 2.46, 0, 1.94, .19, 1.83, dark],
      [0, 2.65, 0, 1.31, .62, 1.29, '#f3c96d'],
      ...[-.65, .65].flatMap((x) => [-.64, .64].map((z) => [x, 2.65, z, .13, .62, .13, dark])),
      [0, 3.27, 0, 1.68, .18, 1.65, red],
      [0, 3.45, 0, 1.29, .18, 1.26, red],
      [0, 3.63, 0, .74, .22, .72, red],
      [0, .21, .87, .50, .71, .10, dark],
    ],
  },
  {
    id: 'bridge', label: 'きの はし', cost: 4, site: [-7.6, 1.5, 9.1],
    blocks: [
      [0, 0, 0, 4.32, .08, 2.52, '#79a6a5'],
      [-.41, .08, .95, 1.38, .02, .07, '#bed4c4'],
      ...[-1.65, 1.65].map((x) => [x, .07, 0, .47, .43, 1.64, stone]),
      ...Array.from({ length: 7 }, (_, i) => [(i - 3) * .53, .50, 0, .50, .16, 1.54, i % 2 ? '#bc9162' : wood]),
      ...[-.72, .72].flatMap((z) => [
        ...[-1.66, 0, 1.66].map((x) => [x, .65, z, .17, .56, .17, dark]),
        [0, 1.17, z, 3.68, .14, .16, wood],
      ]),
    ],
  },
  {
    id: 'cabin', label: 'こや', cost: 5, site: [-6.4, 3.5, .35],
    blocks: [
      [0, 0, 0, 3.26, .18, 2.66, stone],
      ...Array.from({ length: 4 }, (_, i) => [0, .18 + i * .38, 0, 2.9, .38, 2.28, i % 2 ? '#dab57e' : '#e1bd87']),
      [.48, .18, 1.17, .68, 1.18, .12, dark],
      [-.62, .77, 1.17, .72, .54, .12, teal],
      [1.46, .77, -.22, .10, .53, .77, teal],
      [-.08, .97, 1.25, 1.97, .11, .10, wood],
      ...Array.from({ length: 4 }, (_, i) => [0, 1.7 + i * .25, 0, 3.38, .25, 2.74 - i * .60, red]),
      [-.78, 2.12, -.52, .42, .77, .45, stone],
      [-.78, 2.89, -.52, .58, .14, .59, dark],
    ],
  },
  {
    id: 'flowers', label: 'はなだん', cost: 3, site: [2.9, 2.5, 1.9],
    blocks: [
      [0, 0, 0, 3.48, .33, 2.06, stone],
      [0, .33, 0, 3.19, .13, 1.79, '#86674b'],
      ...[-1, 1].flatMap((side) => [
        [side * 1.64, .33, 0, .19, .23, 2.06, trim],
        [0, .33, side * .94, 3.08, .23, .18, trim],
      ]),
      ...Array.from({ length: 8 }, (_, i) => {
        const x = (i % 4 - 1.5) * .76;
        const z = i < 4 ? -.43 : .43;
        const h = .34 + (i % 3) * .12;
        return [
          [x, .46, z, .13, h, .13, '#5b8245'],
          [x - .11, .49 + h * .43, z, .30, .13, .17, '#87a957'],
          [x, .46 + h, z, .39, .22, .38, ['#d97b60', '#ecc671', '#f0e3bf'][i % 3]],
          [x, .66 + h, z, .15, .09, .15, '#a66d46'],
        ];
      }).flat(),
    ],
  },
  {
    id: 'windmill', label: 'ふうしゃ', cost: 7, site: [2, 3.5, -8.35],
    blocks: [
      [0, 0, 0, 2.38, .23, 2.31, stone],
      ...Array.from({ length: 5 }, (_, i) => [0, .23 + i * .48, 0, 1.88 - i * .12, .48, 1.79 - i * .1, trim]),
      [0, .23, .92, .57, .76, .14, dark],
      [0, 2.63, 0, 1.79, .30, 1.69, teal],
      [0, 2.93, 0, 1.41, .26, 1.33, teal],
      [0, 3.19, 0, .90, .22, .89, teal],
      [0, 2.46, 1.05, .25, .45, .68, dark],
      [0, 1.11, 1.43, .14, 3.27, .11, wood],
      [0, 2.68, 1.43, 3.29, .14, .11, wood],
      [.18, 3.0, 1.46, .39, 1.32, .13, '#f7e6c3'],
      [-.19, 1.14, 1.46, .39, 1.31, .13, '#f7e6c3'],
      [-.98, 2.82, 1.46, 1.31, .39, .13, '#f7e6c3'],
      [.98, 2.30, 1.46, 1.31, .39, .13, '#f7e6c3'],
      [0, 2.56, 1.55, .39, .39, .20, red],
    ],
  },
  {
    id: 'garage', label: 'ガレージ', cost: 8, site: [7.35, 2.5, 1.75],
    blocks: [
      [0, 0, 0, 3.73, .19, 3.10, stone],
      [0, .19, -1.24, 3.34, 1.91, .40, '#cfb48b'],
      ...[-1.47, 1.47].map((x) => [x, .19, .10, .41, 1.91, 2.29, '#dfc399']),
      [0, .19, -.61, 2.58, 1.55, .08, '#61584d'],
      [0, 1.70, 1.24, 3.34, .40, .42, '#cfb48b'],
      [0, 2.10, 0, 3.80, .19, 3.03, teal],
      [0, 2.29, -.16, 3.42, .22, 2.48, teal],
      [0, 2.51, -.42, 3.08, .18, 1.83, teal],
      [0, 1.80, 1.48, .77, .21, .13, '#eac171'],
      [-1.08, .20, 1.10, .43, .43, .48, red],
    ],
  },
];

function faces(block, project) {
  const [x, y, z, w, h, d, tint] = block;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const base = corners.map(([dx, dz]) => project(x + dx * w / 2, y, z + dz * d / 2));
  const top = corners.map(([dx, dz]) => project(x + dx * w / 2, y + h, z + dz * d / 2));
  const polygon = (points, shade = 0) => {
    const coordinates = points.map((point) => point.map((n) => n.toFixed(2)).join(',')).join(' ');
    return `<polygon points="${coordinates}" fill="${tint}"/>${shade
      ? `<polygon points="${coordinates}" fill="#382e26" opacity="${shade}"/>` : ''}`;
  };
  return polygon([top[1], top[2], base[2], base[1]], .27)
    + polygon([top[2], top[3], base[3], base[2]], .14) + polygon(top);
}

export function buildingBlocksSvg(building, project, progress = 1) {
  return building.blocks.map((block, index) => ({ block, index }))
    .sort((a, b) => a.block[0] + a.block[2] + a.block[1] - (b.block[0] + b.block[2] + b.block[1]))
    .map(({ block, index }) => {
      const placed = Math.max(0, Math.min(1, progress * building.blocks.length - index));
      if (!placed) return '';
      const raised = [...block];
      raised[1] += .44 * (1 - placed) ** 2;
      return faces(raised, project);
    }).join('');
}

export function buildingDrawing(building, className = 'icon') {
  const project = (x, y, z) => [90 + (x - z) * 18, 112 + (x + z) * 8 - y * 19];
  return `<svg class="${className}" viewBox="0 0 180 145" aria-hidden="true" focusable="false">
    <path fill="#64543c2a" d="M33 110 91 83l59 27-59 29Z"/>
    ${buildingBlocksSvg(building, project)}
  </svg>`;
}
