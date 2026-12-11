import { tireRubber, tireStyles, wheelAngle } from './wheel-style.js';

export function svgWheel(x, y, radius, tires, flatten = 1, lean = 0) {
  const { rim, face, blocks } = tireStyles[tires];
  const treads = tires === 'trail' ? Array.from({ length: 12 }, (_, i) =>
    `<rect x="-.15" y=".77" width=".30" height=".20" fill="#504e40" transform="rotate(${i * 30})"/>`).join('') : '';
  const pattern = blocks.map(([x, y, w, h, color, angle = 0]) =>
    `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" fill="${color}" transform="rotate(${angle} ${x} ${y})"/>`).join('');
  return `<g transform="translate(${x} ${y}) rotate(${lean}) scale(${radius * flatten} ${radius})" stroke="none">
    <circle r="1" fill="${tireRubber}" stroke="#302b25" stroke-width=".13"/>
    <g class="wheel-spin" transform="rotate(0)">
      <g transform="scale(1 -1)">
        ${treads}<circle r=".68" fill="${rim}"/><circle r=".575" fill="${face}"/>${pattern}
      </g>
    </g>
  </g>`;
}

export function rollSvgWheels(picture, tires, scale) {
  const wheels = picture.querySelectorAll('.wheel-spin');
  let previous = 0;
  return (distance) => {
    if (distance === previous) return;
    const degrees = wheelAngle(distance, tires, scale) * 180 / Math.PI;
    const transform = `rotate(${degrees})`;
    for (const wheel of wheels) wheel.setAttribute('transform', transform);
    previous = distance;
  };
}
