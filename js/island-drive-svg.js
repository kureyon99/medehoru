import { carDrawing } from './car.js';
import { gemDrawing } from './gems.js';
import { islandCarScale, islandDriveRoads } from './island-drive-route.js';
import { steerSvgCar } from './road-car-svg.js';

export function createIslandDriveSvg(container, { design }) {
  const road = islandDriveRoads.map((points) => 'M' + points.map(([x, z]) => `${x} ${z}`).join('L')).join('');
  const town = [[33, -11, 6, 7, '#94a7a0'], [47, -8, 5, 8, '#bc9171'], [32, 1, 5, 4, '#be896c'],
    [47, 3, 6, 5, '#b5a27b'], [40, 21, 12, 5, '#bf9373'], [35, -22, 5, 4, '#c0a27c']];
  const trees = [[-50, -13], [-48, -5], [-24, 18], [-31, 13], [-18, -19], [-14, 20],
    [-7, 24], [9, 18], [15, 32], [30, 22], [47, -21], [23, -24], [17, -18], [-7, -1], [8, -4]];
  container.innerHTML = `<svg class="world-drawing drive-drawing" aria-hidden="true">
    <defs><pattern id="drive-map-dots" width="1.6" height="1.7" patternUnits="userSpaceOnUse">
      <path fill="#fff3cf" opacity=".35" d="M.2 .3h.3v.32H.2ZM1 .95h.38v.25H1Z"/>
      <path fill="#4c5541" opacity=".14" d="M.7 .4h.25v.25H.7ZM.35 1.25h.3v.3h-.3Z"/>
    </pattern></defs>
    <path fill="#a4bdb2" d="M-57-36h114v70l-7 9h-101l-6-9Z"/>
    <g fill="#756b54" transform="translate(0 1.4)">
      <path d="M-54-32h33v49l6 7v14h-30l-9-9ZM19-36h34v70l-9 5H14V20l5-5ZM-11-11h22v22h-22Z"/>
    </g>
    <path fill="#a5b47e" d="M-54-32h33v49l6 7v14h-30l-9-9ZM19-36h34v70l-9 5H14V20l5-5ZM-11-11h22v22h-22ZM-21 22h36v15h-36Z"/>
    <path fill="#ddc18f" d="M-53 20h24l8 5 6 1v11h-32l-6-8Z"/>
    <path fill="url(#drive-map-dots)" d="M-57-36h114v70l-7 9h-101l-6-9Z"/>
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="${road}" stroke="#aa9274" stroke-width="3.5"/>
      <path d="${road}" stroke="#656962" stroke-width="2.8"/>
      <path d="${road}" stroke="#dfd2ae" stroke-width=".11" stroke-dasharray=".8 1.1"/>
    </g>
    <path d="M-41-18h17v22h-17Z" fill="#6d795c"/>
    <path d="M-41-20h17V4h-17Z" fill="#859172"/>
    <path d="M-38-17h12V.5h-12Z" fill="#a4a98b"/>
    <path d="M-35-14h6v10h-6Z" fill="#bab99c"/>
    <path d="M-41 3h17v6h-17Z" fill="#8b9079"/>
    <path d="M-41 4.5h17m-17 3h17" stroke="#c7b79b" stroke-width=".55" stroke-dasharray=".55 1.15"/>
    ${town.map(([x, z, w, h, color]) => `<rect x="${x}" y="${z + 1.2}" width="${w}" height="${h}" fill="#776c58"/>
      <rect x="${x}" y="${z}" width="${w}" height="${h}" fill="${color}"/>
      <path d="M${x + 1} ${z + 1}h${w - 2}" stroke="#efe3c7" stroke-width=".42" stroke-dasharray=".6 .6"/>`).join('')}
    ${trees.map(([x, z]) => `<g transform="translate(${x} ${z})"><path fill="#836745" d="M-.28 0H.28v1.4H-.28Z"/>
      <path fill="#688754" d="M-1.15-1.3h2.3V.4h-2.3Z"/><path fill="#8da864" d="m-1.15-1.3.52-.58H.77l.38.58Z"/></g>`).join('')}
    <path d="M-50.4 25.8h2.8v-5h-2.8Z" fill="#e7d6b2"/><path d="M-50.4 23h2.8v1h-2.8Zm0-2.2.55-1.1h1.7l.55 1.1Z" fill="#aa6953"/>
    <path d="M-18 4.4h7m-7 3.2h7m21-3.2h9m-9 3.2h9" stroke="#cfaa7f" stroke-width=".36"/>
    <g class="drive-map-car">${carDrawing(design)}</g>
    <g class="drive-map-gem" visibility="hidden" transform="translate(-4.5 4)">${gemDrawing(0)}</g>
  </svg>`;
  const svg = container.firstElementChild;
  const car = svg.querySelector('.drive-map-car');
  const gem = svg.querySelector('.drive-map-gem');
  for (const [group, width, height] of [[car, 7, 5.5], [gem, 2.3, 2.3]]) {
    const picture = group.firstElementChild;
    picture.setAttribute('width', width);
    picture.setAttribute('height', height);
    picture.setAttribute('x', -width / 2);
    picture.setAttribute('y', -height / 1.8);
    picture.removeAttribute('class');
  }
  const steer = steerSvgCar(car.firstElementChild, design.tires, islandCarScale);

  let state;
  function render(next) {
    state = next;
    const { x, z, heading, celebration } = state;
    const scale = Math.min(innerWidth, innerHeight) / 39;
    const width = innerWidth / scale;
    const height = innerHeight / scale;
    svg.setAttribute('viewBox', `${x - width / 2} ${z - height * .57} ${width} ${height}`);
    car.setAttribute('transform', `translate(${x} ${z})`);
    steer(heading, state.travelled);
    gem.setAttribute('visibility', celebration === undefined ? 'hidden' : 'visible');
  }
  function resize() { if (state) render(state); }
  addEventListener('resize', resize);
  return { render, destroy() { removeEventListener('resize', resize); svg.remove(); } };
}
