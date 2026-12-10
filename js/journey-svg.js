import { carDrawing, destinations } from './car.js';
import { getBigWorldJourney, getBigWorldPath } from './bigworld.js';
import { arrivalSeconds, islandArrivalSeconds, fade } from './journey-route.js';

const toPath = (points) => points.map(({ x, z }, i) => `${i ? 'L' : 'M'}${x} ${z}`).join(' ');
const roads = [...destinations.map(({ id }) => getBigWorldPath(id)), getBigWorldJourney('sea', 'school')]
  .map(toPath).join(' ');
const framing = {
  island: [0, 1, 62], mountain: [-41, -10, 61], sea: [-42, 30, 40],
  town: [42, -11, 41], school: [42, 24, 39],
};
const amber = (level, from, to) => 'rgb(' + from.map((value, i) =>
  Math.round(value + (to[i] - value) * level)).join(' ') + ')';
const roadsideShapes = {
  windmill: '<path fill="#e7d0a1" d="M-.22-3.65h.44v1.44h1.44v.44H.22v1.44h-.44v-1.44h-1.44v-.44H-.22z"/><circle class="roadside-light" cy="-2" r=".48" fill="#bd7156"/>',
  flag: '<path class="roadside-light" fill="#759e94" d="M0-2.9h1.58l-.32.47.32.47H0z"/>',
  lantern: '<path fill="#806349" d="m-.75-2.6.75-.48.75.48z"/><rect class="roadside-light" x="-.51" y="-2.6" width="1.02" height=".89" rx=".12" fill="#d0a271"/>',
};

export function createJourneySvg(view, design, reducedMotion) {
  view.innerHTML = `<svg class="journey-drawing" viewBox="-65 -46 130 92" aria-hidden="true">
    <defs>
      <pattern id="journey-speckle" width="3.1" height="2.6" patternUnits="userSpaceOnUse">
        <path d="M.5 .4h.5v.5H.5zM2 1.5h.7v.4H2z" fill="#715c3f" opacity=".17"/>
      </pattern>
      <g id="journey-tree"><path fill="#775d41" d="M-.28 0v-2h.56v2Z"/>
        <path fill="#749454" d="M-1.75-1.15 0-5l1.75 3.85z"/>
        <path fill="#a5b56f" d="M-1.1-2.65 0-5l1.1 2.35z"/></g>
    </defs>
    <path fill="#947d63" d="m-59-31 12-11 95 1 10 12v64l-12 11-95-1-10-9z"/>
    <path fill="#7da7a5" d="m-59-35 12-9 95 1 10 11v63l-12 11-95-1-10-9z"/>
    <path fill="#a0ad71" d="M-51-33h104v62l-8 8H-24l-18-6-10-5z"/>
    <path fill="#7da7a5" d="M-20-17h40v33h-40z"/>
    <path fill="#92ab65" d="M-11-10h22v21h-22z"/>
    <path fill="#dac38d" d="m-51 22 22 2 11 13h-6l-18-6-10-5z"/>
    <path fill="#bdb193" d="M28-25h23v37H28z"/><path fill="#c8b183" d="M32 31h18v7H32z"/>
    <path fill="url(#journey-speckle)" d="M-51-33h104v62l-8 8H-24l-18-6-10-5z"/>
    <path fill="none" stroke="#626861" stroke-width="2.9" stroke-linejoin="round" d="${roads}"/>
    <path fill="none" stroke="#eee2bf" stroke-width=".22" stroke-dasharray="1.5 1.7" d="${roads}"/>
    <path fill="#84936a" d="m-42-8 6-19 9-4 7 13 4 20h-8V6h-18z"/>
    <path fill="#a6a78a" d="m-36-27 9-4 5 10-4-1-5 3-3-2-4 1z"/>
    <path fill="#504f46" d="M-42 7V4h3v3zM-25 7V4h3v3z"/>
    <g transform="translate(-50 -20)"><path fill="#ae8963" d="M-3 0h6v3h-6z"/>
      <path fill="#725842" d="M-1.8-3h.4v3h-.4zm3.2 0h.4v3h-.4z"/>
      <path fill="#b76f52" d="M-2.8-3 0-5.9 2.8-3z"/></g>
    ${[[-46,-22],[-51,-12],[-19,-19],[-11,19],[-5,23],[12,18],[17,-24],[23,-19],[28,35]]
      .map(([x,z]) => `<use href="#journey-tree" x="${x}" y="${z}"/>`).join('')}
    <g transform="translate(-49 24)"><path fill="#eadbbb" d="M-1.5 0v-6h3v6z"/>
      <path fill="#b36e55" d="M-1.5-3.8h3v1.4h-3zM-1.8-6.7 0-8.7l1.8 2z"/>
      <path class="svg-beacon" fill="#d4ae69" d="M-1.1-6.6h2.2v1.1h-2.2z"/></g>
    <g class="svg-journey-boat"><path fill="#ecdbb6" d="M-1.5-1.3H1v1.4h-2.5z"/>
      <path fill="#a96c4d" d="M-2.5 0h5.3l-1.5 1.15h-3.05z"/>
      <path fill="#d6e4d1" d="M-5 .75h2v.25h-2zM-7 1.35h2v.25h-2z"/></g>
    ${[[35,-8,6,6,'#b4876e'],[49,-14,5,8,'#779499'],[35,-19,6,8,'#8ca49d'],[49,-3,6,7,'#bda278'],
      [41,22,13,7,'#e2c397']].map(([x,z,w,h,color]) => `<g transform="translate(${x} ${z})">
      <path fill="${color}" d="M${-w/2} 0h${w}v${-h}h${-w}z"/>
      <path fill="#855f4d" d="m${-w/2-0.3} ${-h} ${w/2+0.3}-1.5 ${w/2+0.3} 1.5z"/>
      <path fill="#557977" d="M-2-3h1v1h-1zm3 0h1v1h-1z"/></g>`).join('')}
    ${[-15,-12,-9,-6,-3].map((z, i) => `<g transform="translate(${i % 2 ? 44 : 40} ${z})">
      <path d="M0 0v-2.1h.55" fill="none" stroke="#57594d" stroke-width=".27"/>
      <circle class="svg-town-lamp" cx=".73" cy="-2.04" r=".35" fill="#aa976c"/></g>`).join('')}
    <path fill="#746754" d="M47.85 26h.15v-5.1h-.15z"/>
    <path class="svg-school-flag" fill="#b6694b" d="M48 21h1.9v1H48z"/>
    <g class="svg-roadside"/>
    <g class="svg-journey-car"/>
  </svg>`;
  const svg = view.firstElementChild;
  const marker = svg.querySelector('.svg-journey-car');
  const beacon = svg.querySelector('.svg-beacon');
  const boat = svg.querySelector('.svg-journey-boat');
  const flag = svg.querySelector('.svg-school-flag');
  const lamps = [...svg.querySelectorAll('.svg-town-lamp')];
  const roadside = svg.querySelector('.svg-roadside');
  let discoveries = [];
  marker.innerHTML = carDrawing(design);
  const car = marker.firstElementChild;
  car.classList.remove('icon');
  for (const [attribute, value] of Object.entries({ x: -3.3, y: -4.9, width: 6.6, height: 5.2 })) {
    car.setAttribute(attribute, value);
  }
  const position = { x: 0, z: 6 };
  let aspect = 1;
  let route;

  function render(seconds) {
    if (route) {
      const distance = route.distanceAt(seconds);
      route.position(distance, position);
      const direction = Math.cos(route.heading(distance));
      if (Math.abs(direction) > 0.25) car.setAttribute('transform', direction < 0 ? 'scale(-1 1)' : '');
    }
    marker.setAttribute('transform', `translate(${position.x} ${position.z})`);
    const after = route ? seconds - route.duration : -1;
    const id = after >= 0 ? route.to : route?.from ?? 'island';
    const arriving = after >= 0 ? fade(after / (id === 'island' ? islandArrivalSeconds : arrivalSeconds)) : 0;
    const departing = route ? fade(seconds / 3.4) : 0;
    const close = reducedMotion ? 0 : after >= 0 ? arriving : 1 - departing;
    const [x, z, width] = framing[id];
    const carClose = after >= 0 ? fade((arriving - 0.4) / 0.6) : 1 - departing;
    const detail = reducedMotion ? 0 : carClose;
    const w = 130 + (width - 130) * close - (width - (id === 'island' ? 33 : 32)) * detail;
    const h = Math.max(28, w / Math.min(1.5, aspect));
    const centerX = x * close + (position.x - x) * detail;
    const centerZ = z * close + (position.z - z + h * (after >= 0 ? 0.12 : 0.20)) * detail;
    svg.setAttribute('viewBox', `${centerX - w / 2} ${centerZ - h / 2} ${w} ${h}`);
    boat.setAttribute('transform', `translate(${id === 'sea' && !reducedMotion ? -53 + 22 * arriving : -49} 38)`);
    beacon.setAttribute('fill', amber(id === 'sea' ? arriving : 0, [212, 174, 105], [255, 223, 143]));
    lamps.forEach((lamp, i) => {
      const on = id === 'town' ? fade((arriving - i * 0.12) / 0.42) : 0;
      lamp.setAttribute('fill', amber(on, [170, 151, 108], [255, 219, 145]));
    });
    const wave = reducedMotion || id !== 'school' ? 0 : Math.sin(seconds * 2.1) * 0.22;
    flag.setAttribute('d', `M48 21q1.1 ${wave} 1.9 0v1q-.8 ${wave} -1.9 0z`);
    for (const { spot, light, color } of discoveries) {
      light.style.fill = amber(spot.light, color, [255, 224, 144]);
    }
  }
  return {
    render,
    setRoute(value, spots) {
      route = value;
      roadside.innerHTML = spots.map(({ id, x, z, kind }) =>
        `<g data-discovery="${id}" transform="translate(${x} ${z})">
          <path fill="#806349" d="M-.2 0v-3h.4v3z"/>${roadsideShapes[kind]}</g>`).join('');
      discoveries = spots.map((spot, i) => {
        const light = roadside.children[i].querySelector('.roadside-light');
        const hex = light.getAttribute('fill');
        const color = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
        return { spot, light, color };
      });
    },
    getDiscoveries() {
      return discoveries.flatMap(({ spot, light }) => {
        const rect = light.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const nearby = Math.hypot(spot.x - position.x, spot.z - position.z) < 13;
        return nearby && x >= 20 && x <= innerWidth - 20 && y >= 20 && y <= innerHeight - 20
          ? [{ spot, x, y }] : [];
      });
    },
    resize(value) { aspect = value; },
    dispose() { svg.remove(); },
  };
}
