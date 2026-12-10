import { gemColors, gemDrawing } from './gems.js';
import { mineBlocks, mineSize, mineStep, mineX, strata } from './mine-layout.js';
import { mineOreFaces } from './world-svg.js';

export function createMineSvg(container, { size, buildings }) {
  const blocks = [];
  mineBlocks((...block) => blocks.push(block), buildings);
  const project = (x, y, z) => [x * 48 - z * 13 + 40, -y * 45 - z * 13 + x * 3 + 41];
  const face = (points, color, opacity) => `<path d="M${points.map((point) => project(...point).join(',')).join('L')}Z" fill="${color}" stroke="${color}" stroke-width=".6" opacity="${opacity}"/>`;
  const terrain = blocks.sort((a, b) => a[2] - b[2] + (a[0] - b[0]) * .15 || a[1] - b[1]).map(([x, y, z, w, h, d, color]) => {
    const l = x - w / 2, r = x + w / 2, t = y + h / 2, b = y - h / 2, f = z + d / 2, n = z - d / 2;
    return face([[l, t, f], [r, t, f], [r, b, f], [l, b, f]], color, 1) +
      face([[r, t, n], [r, t, f], [r, b, f], [r, b, n]], color, 1) +
      face([[r, t, n], [l, t, n], [l, t, f], [r, t, f]], color, 1) +
      face([[l, t, f], [r, t, f], [r, b, f], [l, b, f]], 'url(#mine-dots)', 1) +
      face([[r, t, n], [r, t, f], [r, b, f], [r, b, n]], '#4f432e', .18) +
      face([[r, t, n], [l, t, n], [l, t, f], [r, t, f]], '#fff8de', .24);
  }).join('');
  const chest = `<g class="mine-chest">
    <ellipse cx="7" cy="63" rx="120" ry="27" fill="#372b2644"/>
    <path d="M-111 4-65-25 102-25 119 6 65 38Z" fill="#574232"/>
    <path d="M-111 4 65 4 65 68-111 68Z" fill="#b47a46" stroke="#674733" stroke-width="3"/>
    <path d="M65 4 119-26 119 37 65 68Z" fill="#8f5b39" stroke="#674733" stroke-width="3"/>
    <g fill="#c98e53"><path d="M-107 23H62v4h-169ZM-107 46H62v4h-169Z"/></g>
    <path d="M-94 5v61m136-61v61m56-79v63" stroke="#e5b870" stroke-width="10"/>
    <g class="mine-chest-lid" stroke="#674733" stroke-width="3" stroke-linejoin="round">
      <path d="M-113 0-113-33-63-62H105l17 8v30L66 7Z" fill="#c18b50"/>
      <path d="M-113-33H66L122-54 105-62H-63Z" fill="#dbab6b"/>
      <path d="M66-33 122-54v30L66 7Z" fill="#a57343"/>
      <path d="M-96-32v34m138-34V5m-138-37 47-27m91 27 60-26" stroke="#efc781" stroke-width="9"/>
      <rect x="-34" y="-11" width="26" height="31" rx="3" fill="#e7b875"/>
      <path d="M-21 0v10" stroke-width="5"/>
    </g>
    <svg class="mine-chest-prize" x="-38" y="-37" width="80" height="80" viewBox="0 0 72 72">${gemDrawing(5, { className: '' })}</svg>
  </g>`;
  container.innerHTML = `<svg class="world-drawing" aria-hidden="true"><defs>
    <pattern id="mine-dots" width="27" height="19" patternUnits="userSpaceOnUse">
      <path d="M1 3h4v3H1ZM14 10h4v3h-4ZM23 1h3v3h-3Z" fill="#382c21" opacity=".15"/>
      <path d="M7 13h4v3H7ZM19 4h4v4h-4Z" fill="#fff4d2" opacity=".18"/>
    </pattern><pattern id="ore-noise" width="13" height="17" patternUnits="userSpaceOnUse">
      <path d="M1 4h5v4H1ZM7 13h4v4H7Z" fill="#3c3e2f" opacity=".15"/>
    </pattern></defs>${terrain}${chest}<g class="mine-svg-ore">${mineOreFaces()}</g></svg>`;
  const svg = container.firstElementChild;
  const ore = svg.querySelector('.mine-svg-ore');
  const cuts = ore.querySelectorAll('[data-cut]');
  const box = svg.querySelector('.mine-chest');
  const lid = box.querySelector('.mine-chest-lid');
  const prize = box.querySelector('.mine-chest-prize');
  box.setAttribute('transform', `translate(${project(mineX(4), -4 * mineStep - .97, 3.05).join(' ')})`);
  let state;
  let span;
  function render(next) {
    state = next;
    const { depth, layer, kind, oreVisible, crack, opening } = state;
    const index = Math.min(3, Math.floor(depth));
    const fraction = depth - index;
    svg.style.backgroundColor = strata[index].sky;
    svg.style.backgroundColor = `color-mix(in srgb, ${strata[index].sky} ${(1 - fraction) * 100}%, ${strata[index + 1].sky})`;
    const short = Math.min(innerWidth, innerHeight);
    const width = 720 * innerWidth / short;
    const height = 720 * innerHeight / short;
    svg.setAttribute('viewBox', `${-width / 2} ${depth * mineStep * 45 - 20 - height / 2} ${width} ${height}`);
    const [x, y] = project(mineX(layer), -layer * mineStep, 3.05);
    const scale = .73 * mineSize[size] / 4.85;
    ore.setAttribute('transform', `translate(${x} ${y}) scale(${scale}) translate(-590 -320)`);
    ore.style.visibility = oreVisible && layer < 4 ? 'visible' : 'hidden';
    if (kind === 5) ore.style.removeProperty('--gem');
    else ore.style.setProperty('--gem', gemColors[kind]);
    for (const cut of cuts) cut.setAttribute('visibility', Number(cut.dataset.cut) <= crack ? 'inherit' : 'hidden');
    box.style.visibility = layer === 4 ? 'visible' : 'hidden';
    lid.setAttribute('transform', `translate(0 ${-41 * opening}) skewY(${-10 * opening})`);
    prize.style.visibility = opening > .25 ? 'visible' : 'hidden';
    prize.setAttribute('transform', `translate(0 ${-78 * opening})`);
    span = short * (layer === 4 ? .34 : .36 * mineSize[size] / 4.85);
  }
  function resize() { if (state) render(state); }
  addEventListener('resize', resize);
  return {
    render,
    getRect() {
      const [x, y] = project(mineX(state.layer), -state.layer * mineStep - (state.layer === 4 ? .97 : 0), 3.05);
      const { x: cx, y: cy } = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM());
      return new DOMRect(cx - span / 2, cy - span / 2, span, span);
    },
    destroy() { removeEventListener('resize', resize); svg.remove(); },
  };
}
