import { gemColors } from './gems.js';
import { sideCar } from './chase-vehicles.js';
import { chaseCarScale } from './chase-course.js';
import { rollSvgWheels } from './wheel-svg.js';

const svgNS = 'http://www.w3.org/2000/svg';
const scale = 20;

export function createChaseSvg(container, { design, size }) {
  container.innerHTML = `<svg class="world-drawing chase-drawing" aria-hidden="true">
    <defs>
      <pattern id="chase-grain" width="23" height="17" patternUnits="userSpaceOnUse">
        <path d="M3 4h3v3H3Zm12 5h5v3h-5Z" opacity=".18" fill="#f5e9bc"/>
        <path d="M7 11h4v3H7Z" opacity=".15" fill="#6d684d"/>
      </pattern>
      <pattern id="chase-hills" width="440" height="225" patternUnits="userSpaceOnUse">
        <path fill="#c4c8a9" d="M0 148 68 148 68 119 148 119 148 83 238 83 238 119 306 119 306 151 365 151 365 174 440 174V225H0Z"/>
        <path fill="#aeb995" d="M0 187h61v-20h95v-17h130v18h104v15h50v42H0Z"/>
      </pattern>
      <pattern id="chase-trees" width="370" height="132" patternUnits="userSpaceOnUse">
        <path fill="#899762" d="M0 109h89V98h136v12h91v-12h54v34H0Z"/>
        <path fill="#88705a" d="M58 73h9v39h-9zm109 11h8v27h-8zm116-9h11v34h-11Z"/>
        <path fill="#688353" d="M39 50h49v36H39zm114 13h36v29h-36zm111-22h51v43h-51Z"/>
        <path fill="#91a16a" d="M45 50V38h27v12zm113 13V55h22v8zm115-22V29h25v12Z"/>
      </pattern>
      <pattern id="chase-stripe" width="100" height="34" patternUnits="userSpaceOnUse">
        <path d="M1 19h38" stroke="#e8dbb8" stroke-width="3"/>
        <path d="M79 23h5m-11-14h5" stroke="#676b62" stroke-width="2" opacity=".32"/>
      </pattern>
    </defs>
    <rect class="chase-svg-bank" fill="#a7ad76"/><rect class="chase-svg-hills" fill="url(#chase-hills)" height="225"/>
    <rect class="chase-svg-trees" fill="url(#chase-trees)" height="132"/>
    <rect class="chase-svg-road" fill="#858276" height="76" stroke="#cbb790" stroke-width="6"/>
    <rect class="chase-svg-stripes" fill="url(#chase-stripe)" height="34"/>
    <rect class="chase-svg-floor" fill="#b5a477"/>
    <rect class="chase-svg-dots" fill="url(#chase-grain)"/>
    <g class="chase-svg-tunnel">
      <path fill="#819079" d="M0 50V-60h29v-29h108v-16h61v25h30V50Z"/>
      <path fill="#99a384" d="M0-60h29v-29h108v-16h61v25h30v21H0Z"/>
      <path fill="url(#chase-grain)" d="M0 50V-60h29v-29h108v-16h61v25h30V50Z"/>
      <path fill="#52554c" d="M3 50V-16h222v66Z"/>
      <path fill="#baad94" d="M0 50v-74h228v74h-12v-59H12v59Z"/>
      <path stroke="#f0cc85" stroke-width="5" d="M13-11h11m47 0h11m47 0h11m47 0h11m7 0h11"/>
    </g>
    <g class="chase-svg-front">
      <ellipse rx="46" ry="7" cy="4" fill="#57463855"/>
      <ellipse class="chase-svg-halo" rx="57" ry="15" cy="2" fill="none" stroke="#f2a93b" stroke-width="7"/>
      <g class="chase-svg-opponent"></g>
    </g>
    <g class="chase-svg-player">
      <ellipse rx="45" ry="7" cy="4" fill="#57463855"/>
      <path class="chase-svg-wind" d="M-92-16h41m-53 12h47m-38 12h46" stroke="#fff1ce" stroke-width="5" stroke-linecap="round"/>
      <g class="chase-svg-player-drawing"></g>
    </g>
  </svg>`;
  const svg = container.firstElementChild;
  const get = (name) => svg.querySelector('.chase-svg-' + name);
  const bank = get('bank'), hills = get('hills'), trees = get('trees'), road = get('road'), stripes = get('stripes');
  const floor = get('floor'), dots = get('dots'), tunnel = get('tunnel'), rival = get('front'), player = get('player');
  const halo = get('halo'), wind = get('wind');
  let state, rendered, anchors, load, rollRival;

  function drawing(host, vehicle, load) {
    host.innerHTML = sideCar(vehicle, load);
    const image = host.firstElementChild;
    image.setAttribute('x', -61);
    image.setAttribute('y', -63);
    image.setAttribute('width', 122);
    image.setAttribute('height', 70);
    return rollSvgWheels(image, vehicle.tires, chaseCarScale);
  }
  const rollPlayer = drawing(get('player-drawing'), design);

  function render(next) {
    if (next.course !== state?.course) {
      rollRival = drawing(get('opponent'), next.course.opponent, gemColors[next.course.kind]);
      load = get('opponent').querySelector('.chase-car-load');
      bank.setAttribute('fill', ['#a5ae75', '#b2b27c', '#9fae87'][next.course.index]);
    }
    state = next;
    const passage = state.course.tunnel;
    const w = Math.max((passage ? 67 : 51) * scale, 32 * scale * innerWidth / innerHeight);
    const h = w / innerWidth * innerHeight;
    const base = h * .60;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    function fill(node, y, height) {
      node.setAttribute('width', w);
      node.setAttribute('y', y);
      if (height !== undefined) node.setAttribute('height', height);
    }
    fill(hills, base - 288);
    fill(bank, base - 67, 87);
    fill(trees, base - 167);
    fill(road, base - 38);
    fill(stripes, base - 3);
    fill(floor, base + 38, h - base);
    fill(dots, base - 65, h);
    for (const [id, amount] of [['hills', .21], ['trees', .55], ['stripe', 1]]) {
      svg.querySelector('#chase-' + id).setAttribute('patternTransform', `translate(${-state.focus * scale * amount} 0)`);
    }
    const framing = passage ? 11.5 : 0;
    const x = (distance) => w / 2 + (distance - state.focus - framing - 1.5) * scale;
    const visible = state.phase !== 'lookout';
    tunnel.setAttribute('visibility', passage ? 'visible' : 'hidden');
    if (passage) tunnel.setAttribute('transform', `translate(${x(passage.entry)} ${base - 18}) scale(${(passage.exit - passage.entry) * scale / 228} 1)`);
    rival.setAttribute('transform', `translate(${x(state.front)} ${base - 13})`);
    player.setAttribute('transform', `translate(${x(state.player)} ${base + 7})`);
    rollPlayer(state.player);
    rollRival(state.front);
    rival.setAttribute('visibility', visible ? 'visible' : 'hidden');
    halo.setAttribute('opacity', state.watching ? .95 : 0);
    wind.setAttribute('opacity', state.watching ? .91 : 0);
    wind.setAttribute('transform', `translate(${(state.player * .9 % 4) - 2} 0)`);
    load.setAttribute('visibility', visible && state.gift < .18 ? 'visible' : 'hidden');
    const pixels = innerWidth / w;
    const screen = (sx, y) => ({ x: sx * pixels, y: y * pixels });
    const target = visible ? screen(x(state.front), base - 40)
      : screen(x(passage.exit + 1), base - 40);
    anchors = { target, player: screen(x(state.player), base - 52), rival: screen(x(state.front), base - 77) };
    const fraction = { small: .25, medium: .27, large: .29 }[size] ?? .27;
    const span = Math.min(innerWidth, innerHeight) * fraction;
    rendered = new DOMRect(target.x - span / 2, target.y - span / 2, span, span);
  }
  function resize() { if (state) render(state); }
  addEventListener('resize', resize);
  return {
    render, getRect: () => rendered, getAnchors: () => anchors,
    destroy() { removeEventListener('resize', resize); svg.remove(); },
  };
}
