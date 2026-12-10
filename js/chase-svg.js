import { getBigWorldPath } from './bigworld.js';
import { carDrawing } from './car.js';
import { chaseComposition } from './chase-course.js';
import { buildingBlocksSvg } from './island-buildings.js';

const px = (x) => 38 * x;
const py = (z, y = 0) => 26 * z - 22 * y;

export function createChaseSvg(container, { buildings, design }) {
  const land = [
    [-53, -19, -22, 33, '#93a67c'], [19, 37, -22, 34, '#9dac79'],
    [-11.5, 10.5, -11, 11, '#9bad72'], [-52, -21, 23, 34, '#cfb684'],
  ];
  const slab = ([left, right, north, south, tint]) => `<path fill="#6a5c46" d="M${px(left)} ${py(south, 1.5)}H${px(right)}v59H${px(left)}Z"/>
    <rect x="${px(left)}" y="${py(north, 1.5)}" width="${px(right - left)}" height="${py(south - north)}" fill="${tint}"/>
    <rect x="${px(left)}" y="${py(north, 1.5)}" width="${px(right - left)}" height="${py(south - north)}" fill="url(#chase-dots)"/>`;
  const roads = ['mountain', 'sea', 'school'].map((id) => getBigWorldPath(id).map(({ x, y, z }, i) =>
    `${i ? 'L' : 'M'}${px(x)} ${py(z, y)}`).join(' '));
  const woods = [[-12, -3], [-7, -4], [5, -5], [8, 0], [-20, 14], [-24, 17], [-32, 13],
    [19, 0], [22, -3], [19, 13], [21, 21], [29, 16], [31, 24], [-42, -4], [-39, -7], [-28, -7]];
  const trees = woods.map(([x, z]) => `<g transform="translate(${px(x)} ${py(z, 1.5)})">
    <path d="M-9-38H9V2H-9Z" fill="#8c6949"/><path d="M-29-65H31v37H-29Z" fill="#64844e"/>
    <path d="M-29-65-13-81H20l11 16Z" fill="#88a261"/><path d="M21-65 31-65v37H21Z" fill="#527248"/>
    <path d="M-22-56h7v7h-7m21 7h6v6H-1Z" fill="#91a865"/></g>`).join('');
  const rails = [[-19, -11], [10, 19]].map(([a, b]) => [4.3, 7.7].map((z) => {
    const y = py(z, 1.9);
    return `<path d="M${px(a)} ${y}H${px(b)}" stroke="#c7a87c" stroke-width="9"/>
      ${Array.from({ length: 5 }, (_, i) => `<path d="M${px(a + (b - a) * i / 4)} ${y - 5}v20" stroke="#886b52" stroke-width="8"/>`).join('')}`;
  }).join('')).join('');
  container.innerHTML = `<svg class="world-drawing chase-drawing" aria-hidden="true"><defs>
    <pattern id="chase-dots" width="24" height="19" patternUnits="userSpaceOnUse"><path d="M2 3h5v4H2ZM17 10h4v4h-4Z" opacity=".15" fill="#4c5138"/>
      <path d="M12 4h4v3h-4ZM7 13h5v4H7Z" opacity=".27" fill="#f3ebbf"/></pattern>
    </defs><rect x="-2230" y="-654" width="3900" height="1600" rx="71" fill="#a1bdb1"/>
    <rect x="-2230" y="-654" width="3900" height="1600" rx="71" fill="url(#chase-dots)"/>
    ${land.map(slab).join('')}
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      ${roads.map((path) => `<path d="${path}" stroke="#b4a185" stroke-width="87"/>`).join('')}
      ${roads.map((path) => `<path d="${path}" stroke="#676c68" stroke-width="70"/>`).join('')}
      ${roads.map((path) => `<path d="${path}" stroke="#dcd1ae" stroke-width="5" stroke-dasharray="36 41"/>`).join('')}
    </g>${rails}${trees}
    <g class="chase-mountain">
      <path fill="#7a8071" d="M${px(-41.6)} 142V-170H${px(-24.45)}V142l-23 31h-606Z"/>
      <path fill="#8e9b76" d="M${px(-41.6)} 66V-170H${px(-24.45)}V66l-23 35h-606Z"/>
      <path fill="#748765" d="M${px(-39)} 38v-178h${px(12)}V38l-24 25h-407Z"/>
      <path fill="#9da586" d="M${px(-36.4)} 3V-139h${px(7)}V3l-14 19h-239Z"/>
      <path fill="url(#chase-dots)" d="M${px(-41.6)} 142V-170H${px(-24.45)}V142l-23 31h-606Z"/>
      ${[-41.6, -24.45].map((x) => `<path d="M${px(x)} 151v-64h${x < -40 ? -12 : 12}v64" stroke="#c3b095" stroke-width="10" fill="none"/>`).join('')}
    </g>
    ${buildings.map((building) => buildingBlocksSvg(building, (x, y, z) => [
      px(building.site[0] + x) - z * 7, py(building.site[2] + z, building.site[1] + y),
    ])).join('')}
    <g class="chase-svg-car"><ellipse rx="75" ry="20" fill="#40362244"/>${carDrawing(design)}</g>
  </svg>`;
  const svg = container.firstElementChild;
  const car = svg.querySelector('.chase-svg-car');
  const drawing = car.querySelector('svg');
  drawing.setAttribute('x', -91);
  drawing.setAttribute('y', -103);
  drawing.setAttribute('width', 182);
  drawing.setAttribute('height', 142);
  drawing.removeAttribute('class');
  let state;
  let rendered;
  function render(next) {
    state = next;
    const view = chaseComposition(state);
    const short = Math.min(innerWidth, innerHeight);
    const width = 661 * innerWidth / short;
    const height = 661 * innerHeight / short;
    svg.setAttribute('viewBox', `${px(view.focus.x) - width / 2} ${py(view.focus.z, 2.1) - height / 2} ${width} ${height}`);
    const { x, y, z } = view.car;
    car.setAttribute('transform', `translate(${px(x)} ${py(z, y)}) scale(${Math.cos(view.heading) < 0 ? -1 : 1} 1)`);
    car.setAttribute('visibility', view.hidden ? 'hidden' : 'visible');
    const exit = state.phase === 'lookout';
    const target = exit ? view.lookout : view.car;
    const center = new DOMPoint(px(target.x), py(target.z, exit ? 3.1 : y + 1.22)).matrixTransform(svg.getScreenCTM());
    const span = short * (exit ? .28 : .25);
    rendered = new DOMRect(center.x - span / 2, center.y - span / 2, span, span);
  }
  function resize() { if (state) render(state); }
  addEventListener('resize', resize);
  return {
    render,
    getRect: () => rendered,
    destroy() { removeEventListener('resize', resize); svg.remove(); },
  };
}
