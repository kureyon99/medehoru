import { carDrawing, destinations } from './car.js';
import { gemColors, rainbowColors } from './gems.js';
import { buildingBlocksSvg, islandBuildings } from './island-buildings.js';
import { oreCenter } from './visibility.js';
import { rollSvgWheels } from './wheel-svg.js';

function tree(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path fill="#503b2740" d="m-21 10 46-7 36 14-45 16-37-15Z"/>
    <path fill="#816043" d="M-8-45H9v51l-17 8Z"/><path fill="#604831" d="M9-45h12V0L9 6Z"/>
    <path fill="#699c47" d="m-52-51 51-24 57 24-54 27Z"/><path fill="#487b34" d="m-52-51 54 27v32l-54-26Z"/>
    <path fill="#3c682d" d="m56-51-54 27v32l54-28Z"/>
    <path fill="#7fa955" d="m-34-74 34-18 38 18-37 18Z"/><path fill="#5c8d41" d="m-34-74 35 18v30l-35-17Z"/><path fill="#4c7837" d="m38-74-37 18v30l37-18Z"/>
    <path fill="url(#tile-noise)" d="m-52-51 18-10v-13l34-18 38 18v14l18 9v31L2 8l-54-26Z"/>
  </g>`;
}

function project(x, z, stage) {
  if (stage === 2) return [265 + x * 40 + (7 - z) * 6, 224 + x * 4 + z * 29];
  return [570 + x * 28 - z * 23, 70 + x * 12 + z * 13];
}

function scenery(stage) {
  if (stage === 2) {
    return [[4, 2], [11, 5], [6, 7], [12, 9]].map(([x, z]) => {
      const [px, py] = project(x, z, stage);
      return `<path transform="translate(${px} ${py})" fill="#9b9d86" stroke="#656c53" stroke-width="2" d="m-21 0 17-20 25 7 10 13-20 8Z"/>`;
    }).join('');
  }
  if (stage === 3 || stage === 4) {
    return [3, 7, 11].map((x) => {
      const [px, py] = project(x, 8.2, stage);
      return `<g transform="translate(${px} ${py})" stroke="#674d38" stroke-width="3"><path d="M0 0v-35"/><path fill="#dfb779" d="M-12-41l24 7v13l-24-7Z"/></g>`;
    }).join('');
  }
  if (stage !== 5) return '';
  const drawings = [
    '<path fill="#8d9b7d" d="m-41 0 21-49 34-17L44-4 9 15Z"/><path fill="#bcc3a5" d="m-20-49 34-17 13 26-25-4-13 6Z"/>',
    '<path fill="#dcb77c" d="m-44 1 36-20 57 13L14 15Z"/><path fill="#6ca8b5" d="m-34 0 29-15 43 10-26 16Z"/><path fill="none" stroke="#e8f2df" d="m-17 1 15-7 19 2"/>',
    '<path fill="#e3b781" d="M-38 0v-36l24-11v38Z"/><path fill="#7ea7af" d="M-14 5v-66l26-12 15 5v66L2 12Z"/><path fill="#d69761" d="M27 11v-37l22-10V1Z"/><path d="m-7-47 8 3m-8 10 8 3m-8 10 8 3m34 2 7-4"/>',
    '<path fill="#e8c38f" d="M-49 0v-39L0-59l46 17v42L0 19Z"/><path fill="#b87952" d="m-54-37 54-43 51 40L0-19Z"/><path fill="#769ba1" d="M-10 15V-7L7-3v19m12-22 13-6V1L19 7Z"/><path d="M0-79v-21h21l-5 5 5 5H0"/>',
  ];
  return destinations.map(({ svgStop }, i) => {
    const [x, y] = project(svgStop, 6.8, stage);
    return `<g transform="translate(${x} ${y})" stroke="#66503b" stroke-width="2" stroke-linejoin="round">${drawings[i]}</g>`;
  }).join('');
}

function makeWorld(stage) {
  const tiles = [];
  const marks = [];
  const colors = ['#8eb660', '#96bd6c', '#83ab53', '#91b35c'];
  const grid = (x, z) => project(x, z, stage);
  const points = (list) => list.map((point) => point.join(',')).join(' ');
  function polygon(list, fill) {
    return `<polygon points="${points(list)}" fill="${fill}"/>`;
  }
  for (let z = -1; z < 14; z++) {
    for (let x = 0; x < 15; x++) {
      const offset = z > 2 && z < 9 && x >= 5 && x < 12 ? -18 : 0;
      const shape = [grid(x, z), grid(x + 1, z), grid(x + 1, z + 1), grid(x, z + 1)]
        .map(([px, py]) => [px, py + offset]);
      const onRoad = z === 9 || z === 10;
      if (offset && (x === 11 || z === 8)) {
        const [a, b, c, d] = shape;
        if (x === 11) tiles.push(polygon([b, c, [c[0], c[1] + 18], [b[0], b[1] + 18]], '#865e3d'));
        if (z === 8) tiles.push(polygon([c, d, [d[0], d[1] + 18], [c[0], c[1] + 18]], '#9b7048'));
      }
      tiles.push(polygon(shape, onRoad ? (x % 2 ? '#646562' : '#60625e') : colors[(x * 7 + z * 11 + 29) & 3]));
      tiles.push(polygon(shape, 'url(#tile-noise)'));
      if (z === 9 && x % 3 !== 2) {
        marks.push(polygon([grid(x, 10), grid(x + 0.84, 10), grid(x + 0.84, 10.12), grid(x, 10.12)], '#f3ecd1'));
      }
    }
  }
  const a = grid(0, 14);
  const b = grid(15, 14);
  const c = grid(15, -1);
  const lower = ([x, y], amount) => [x, y + amount];
  const face = (p, q, shade, soil) =>
    polygon([p, q, lower(q, 154), lower(p, 154)], shade) +
    polygon([p, q, lower(q, 54), lower(p, 54)], soil) +
    polygon([p, q, lower(q, 155), lower(p, 155)], 'url(#tile-noise)');
  return `
    <defs>
      <pattern id="tile-noise" width="23" height="19" patternUnits="userSpaceOnUse">
        <path fill="#fff8df28" d="M1 3h3v3H1zM15 8h2v3h-2zM6 15h4v2H6zM19 1h3v3h-3z"/>
        <path fill="#29221d2d" d="M11 2h2v2h-2zM9 7h3v3H9zM2 11h2v2H2zM17 15h4v3h-4z"/>
      </pattern>
      <pattern id="ore-noise" width="34" height="26" patternUnits="userSpaceOnUse">
        <path fill="#dce2d326" d="M0 0h10v6H0zM21 9h7v5h-7zM13 20h10v6H13z"/>
        <path fill="#22282430" d="M11 3h8v6h-8zM3 14h8v7H3zM25 21h9v4h-9z"/>
      </pattern>
      <filter id="model-shadow" x="-15%" y="-30%" width="130%" height="160%"><feGaussianBlur stdDeviation="13"/></filter>
    </defs>
    <g class="svg-cloud" fill="#fff9ec" opacity=".8">
      <path d="M243 135h37v-10h34v10h38v15H243zM833 111h26v-10h43v10h40v14H833zM131 225h32v-10h26v10h26v13h-84z"/>
    </g>
    ${stage === 2 ? '' : '<path d="M245 414 630 604 989 440l-14 119-379 163-342-166Z" fill="#6c54384b" filter="url(#model-shadow)"/>'}
    ${face(a, b, '#8f8d81', '#a2754e')}${face(b, c, '#777971', '#805c3e')}
    ${tiles.join('')}${marks.join('')}
    ${stage === 2
      ? tree(315, 286, 0.65) + tree(785, 325, 0.73) + tree(279, 475, 0.85)
      : tree(373, 214, 0.77) + tree(822, 273, 0.87) + tree(305, 336, 1.02) + tree(382, 492, 1.1)}
    ${scenery(stage)}
    <g id="svg-car"></g>
  `;
}

const faces = [
  { polygon: '430,232 594,165 752,236 588,312', color: '#a4aaa0', matrix: '.51,-.22,.50,.22,430,232' },
  { polygon: '430,232 588,312 588,476 430,392', color: '#858e85', matrix: '.493,.25,0,.50,430,232' },
  { polygon: '588,312 752,236 752,394 588,476', color: '#6c776f', matrix: '.512,-.237,0,.50,588,312' },
];
const cutLines = [
  'M170 0 178 47 139 82 181 124 151 164 170 201',
  'M181 124 226 141 250 174 306 207 M151 164 107 177 66 227 17 245 M170 201 143 248 170 291',
  'M170 291 153 320 M107 177 77 147 39 132 0 144 M226 141 253 100 288 93 320 74 M143 248 99 258 69 302',
];

const hardCutLines = [cutLines[0], 'M181 124 226 141 250 174 306 207',
  'M151 164 107 177 66 227 17 245 M170 201 143 248 170 291',
  'M170 291 153 320 M226 141 253 100 288 93 320 74',
  'M107 177 77 147 39 132 0 144 M143 248 99 258 69 302'];

function oreFace(face, index, paths = cutLines) {
  const points = [];
  for (let i = 0; i < 13; i++) {
    const x = (i * 121 + index * 51 + 24) % 279;
    const y = (i * 67 + index * 89 + 25) % 277;
    const color = rainbowColors[(i + index * 3) % rainbowColors.length];
    points.push(`<path fill="#293b36" opacity=".5" d="M${x + 4} ${y + 5}h34v24h-34Z"/><path fill="var(--gem, ${color})" d="M${x} ${y}h33v21h-33Z"/><path fill="#fff3da" opacity=".78" d="M${x} ${y}h19v7h-19Z"/>`);
  }
  const cracks = paths.map((path, i) => `<g data-cut="${i + 1}" visibility="hidden" fill="none" stroke-linejoin="round">
    <path d="${path}" stroke="#a48d6b" stroke-width="18"/><path d="${path}" stroke="#332920" stroke-width="11"/></g>`);
  return `<clipPath id="ore-face-${index}"><polygon points="${face.polygon}"/></clipPath>
    <polygon points="${face.polygon}" fill="${face.color}" stroke="#675f50" stroke-width="2"/>
    <polygon points="${face.polygon}" fill="url(#ore-noise)"/>
    <g clip-path="url(#ore-face-${index})"><g transform="matrix(${face.matrix})">${points.join('')}${cracks.join('')}</g></g>`;
}

export const mineOreFaces = () => faces.map((face, index) => oreFace(face, index, hardCutLines)).join('');

export function createSvgWorld(container, { size, stage, design, route, buildings = [], construction, reducedMotion }) {
  const scale = { large: 1.09, medium: 1, small: 0.89 }[size];
  const buildingProject = ({ site: [sx, sy, sz] }) => {
    const [px, py] = project((sx + 11) * .65, (sz + 11) * .65, stage);
    return (x, y, z) => [px + x * (stage === 2 ? 26 : 19) - z * (stage === 2 ? 4 : 15),
      py + x * (stage === 2 ? 2.6 : 8) + z * (stage === 2 ? 19 : 8.5) - (y + sy - 1.5) * 24];
  };
  const built = islandBuildings.filter(({ id }) => buildings.includes(id) && id !== construction?.id)
    .sort((a, b) => a.site[0] + a.site[2] - b.site[0] - b.site[2]);
  container.innerHTML = `<svg class="world-drawing" viewBox="0 0 1180 820" aria-hidden="true">
    ${makeWorld(stage)}
    <g class="island-buildings">${built.map((building) =>
      buildingBlocksSvg(building, buildingProject(building))).join('')}</g>
    <g class="island-construction"></g>
    <g id="svg-ore" visibility="hidden" transform="translate(590 320) scale(${scale}) translate(-590 -320)">
      <path d="m424 406 158-78 172 78-164 86Z" fill="#312f2040" filter="url(#model-shadow)"/>
      <g fill="#fffbdf" stroke="#c4b185" stroke-width="0.7" opacity=".78">
        <rect x="410" y="261" width="5" height="5"/><rect x="462" y="192" width="4" height="4"/><rect x="655" y="166" width="4" height="4"/>
        <rect x="764" y="271" width="5" height="5"/><rect x="772" y="342" width="3" height="3"/><rect x="415" y="337" width="4" height="4"/>
      </g>
      ${faces.map((face, index) => oreFace(face, index)).join('')}
      <g class="ore-prism" visibility="hidden">
        ${rainbowColors.map((color, i) =>
          `<rect x="586" y="139" width="8" height="8" fill="${color}" transform="rotate(${60 * i} 590 320)"/>`).join('')}
      </g>
      <rect id="svg-ore-box" x="430" y="165" width="322" height="311" fill="none"/>
    </g>
  </svg>`;
  const ore = container.querySelector('#svg-ore');
  const bounds = ore.querySelector('#svg-ore-box');
  const cracks = ore.querySelectorAll('[data-cut]');
  const svg = container.firstElementChild;
  const car = container.querySelector('#svg-car');
  const constructionLayer = svg.querySelector('.island-construction');
  let placed = -1;
  const carRect = new DOMRect();
  const carScale = stage === 3 ? 1.12 : 0.58;
  let frame;
  let searchOre;
  let roll;
  function placeSearchOre() {
    const { location, fraction } = searchOre;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const { x, y } = oreCenter(location);
    const center = new DOMPoint(x * innerWidth, y * innerHeight).matrixTransform(matrix.inverse());
    const factor = Math.min(innerWidth, innerHeight) * fraction / (311 * matrix.a);
    ore.setAttribute('transform', `translate(${center.x} ${center.y}) scale(${factor}) translate(-591 -320.5)`);
  }
  function resize() {
    if (searchOre) placeSearchOre();
  }
  function setCar(next) {
    car.innerHTML = carDrawing(next);
    car.firstElementChild.setAttribute('width', '170');
    car.firstElementChild.setAttribute('height', '134');
    roll = rollSvgWheels(car, next.tires, stage === 3 ? 1.7 : 1);
  }
  function render(now) {
    const position = route.update(now);
    const [x, y] = project(7.45 + 6.8 * position, 10, stage);
    const direction = route.direction;
    car.setAttribute('transform', `translate(${x} ${y}) scale(${carScale * direction} ${carScale}) translate(-82 -101)`);
    roll(route.travelled);
    if (stage === 3) {
      const center = new DOMPoint(x, y - 37 * carScale).matrixTransform(svg.getScreenCTM());
      const size = Math.min(innerWidth, innerHeight) * 0.25;
      carRect.x = center.x - size / 2;
      carRect.y = center.y - size / 2;
      carRect.width = carRect.height = size;
    }
    frame = requestAnimationFrame(render);
  }
  setCar(design);
  render(performance.now());
  addEventListener('resize', resize);
  return {
    getRect: () => bounds.getBoundingClientRect(),
    getCarRect: () => carRect,
    setCar,
    setLights(on) { car.classList.toggle('lights-on', on); },
    placeOre(location, fraction) {
      searchOre = { location, fraction };
      placeSearchOre();
    },
    setOre(index, visible) {
      ore.style.visibility = visible ? 'visible' : 'hidden';
      ore.classList.toggle('rainbow-ore', visible && index === 5);
      if (index === 5) ore.style.removeProperty('--gem');
      else ore.style.setProperty('--gem', gemColors[index]);
    },
    setConstruction(progress) {
      if (!construction) return;
      const step = Math.floor(progress * construction.blocks.length * 8);
      if (step === placed) return;
      placed = step;
      const projectSite = buildingProject(construction);
      constructionLayer.innerHTML = buildingBlocksSvg(construction, projectSite, progress);
      const [x, y] = projectSite(0, 1.05, 0);
      const t = reducedMotion ? 1 : Math.min(1, progress / .85);
      const blend = t * t * (3 - 2 * t);
      const w = 1180 - 770 * blend;
      const h = 820 - 535 * blend;
      svg.setAttribute('viewBox', `${(x - 590) * blend + (1180 - w) / 2}
        ${(y - 410) * blend + (820 - h) / 2} ${w} ${h}`);
    },
    setCrack(stage) {
      for (const crack of cracks) crack.setAttribute('visibility', Number(crack.dataset.cut) <= stage ? 'inherit' : 'hidden');
    },
    destroy() {
      cancelAnimationFrame(frame);
      removeEventListener('resize', resize);
      container.replaceChildren();
    },
  };
}
