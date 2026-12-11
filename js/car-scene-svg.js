import { carDrawing } from './car.js';
import { getBigWorldPath } from './bigworld.js';
import { trialCarScale, trialPose } from './test-drive.js';
import { buildingBlocksSvg, islandBuildings } from './island-buildings.js';
import { steerSvgCar } from './road-car-svg.js';
import { showroomRoll } from './showroom.js';
import { rollSvgWheels } from './wheel-svg.js';

export function createCarSceneSvg(view, kind, design, reducedMotion, buildings = []) {
  const decoration = kind === 'showroom' ? `
    <div class="svg-showroom" aria-hidden="true">
      <div class="svg-turntable"></div>${carDrawing(design)}
    </div>` : `
    <svg class="svg-drive" viewBox="0 0 640 420" aria-hidden="true">
      <path fill="#96b7ac" d="M13 70 545 51 624 112 624 361 563 408 25 401 13 360Z"/>
      <path fill="#c8c397" d="M13 70 363 58 402 104 392 182 404 232 364 332 252 346 198 400 25 401 13 360Z"/>
      <path fill="#dfc695" d="M13 245 318 239 359 286 316 328 244 346 198 400 25 401 13 360Z"/>
      <path fill="#79965f" d="M441 95h158v157H441zM34 95h278v61H34z"/>
      <path fill="#8eaa70" d="M441 95h158v132H441zM34 80h278v72H34z"/>
      <path fill="none" stroke="#747477" stroke-width="23" stroke-linecap="round" stroke-linejoin="round" class="svg-drive-road"/>
      <path fill="none" stroke="#e8d6b1" stroke-width="2" stroke-dasharray="10 10" class="svg-drive-stripe"/>
      <path fill="#af684f" d="M53 303h29l-8-12H61z"/>
      <path fill="#f5e2bf" d="M56 303h23v46H56z"/><path fill="#af684f" d="M56 316h23v9H56z"/>
      <path fill="#a47553" d="M493 154h38v30h-38z"/><path fill="#be8b5f" d="M485 154l25-16 28 16z"/>
      <g class="island-buildings">${islandBuildings.filter(({ id }) => buildings.includes(id))
        .map((building) => buildingBlocksSvg(building, (x, y, z) => [
          524 + (building.site[0] + x - .22 * z) * 9.7,
          129 + (building.site[2] + z * .63 + .15 * x - y * .78) * 7.1,
        ])).join('')}</g>
      <g class="svg-drive-marker"/>
    </svg>`;
  view.innerHTML = decoration;
  if (kind === 'showroom') {
    const car = view.querySelector('.car-drawing');
    const roll = rollSvgWheels(car, design.tires, 1);
    return {
      render(seconds) {
        if (reducedMotion) return;
        const distance = showroomRoll(seconds);
        const zoom = 1 + .065 * (1 - Math.cos(seconds * .26));
        car.style.transform = `translate(${distance * 13}% ${distance * 6}%) scale(${zoom})`;
        roll(distance);
      },
      resize() {},
      dispose() { view.replaceChildren(); },
    };
  }
  const x = (value) => 524 + value * 9.7;
  const z = (value) => 129 + value * 7.1;
  const path = getBigWorldPath('sea').map((point, i) => `${i ? 'L' : 'M'}${x(point.x)} ${z(point.z)}`).join(' ');
  for (const road of view.querySelectorAll('.svg-drive-road, .svg-drive-stripe')) road.setAttribute('d', path);
  const marker = view.querySelector('.svg-drive-marker');
  marker.innerHTML = carDrawing(design);
  const car = marker.firstElementChild;
  car.classList.remove('icon');
  car.setAttribute('width', 90);
  car.setAttribute('height', 71);
  car.setAttribute('x', -45);
  car.setAttribute('y', -53);
  const steer = steerSvgCar(car, design.tires, trialCarScale);
  const position = {};
  return {
    render(seconds) {
      trialPose(seconds, position);
      marker.setAttribute('transform', `translate(${x(position.x)} ${z(position.z)})`);
      steer(position.heading, position.distance);
    },
    resize() {},
    dispose() { view.replaceChildren(); },
  };
}
