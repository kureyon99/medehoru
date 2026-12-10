import { paints } from './car.js';

// 車の横顔は、距離の帯とSVG版の道で同じ絵を使う。
export function sideCar({ shape, paint, tires, trim }, load = '') {
  const [body, top, shade] = paints[paint];
  const truck = shape === 'truck', bus = shape === 'bus', cart = shape === 'cart';
  const cabin = cart ? '<path d="M15 30h90l-9 27H25Z"/><path d="M13 28h94v6H13Z" fill="#f2cc75"/><path d="m34 36 4 18m22-18v18m26-18-4 18" stroke="#8e693c"/>'
    : bus ? '<path d="M14 16h83l12 10v26H12V22Z"/><path d="M19 23h80l4 6v10H19Z" fill="#9bbfc0"/><path d="M36 23v16m19-16v16m19-16v16m17-16v16"/>'
    : truck ? '<path d="M12 37h49V19h30l14 15v22H12Z"/><path d="M17 31h37v12H17Z"/><path d="M67 24h21l9 11H67Z" fill="#9bbfc0"/>'
    : '<path d="M13 38h15l13-17h34l16 16h14v18H13Z"/><path d="M42 25h29l12 12H34Z M57 25v12" fill="#9bbfc0"/>';
  const decoration = {
    flag: '<path d="M50 22V5h21l-6 5 6 5H51" fill="#edb259"/>',
    lights: '<path d="M47 14h11v7H47Zm16 0h11v7H63Z" fill="#f2ce78"/>',
    cargo: '<path d="M45 13h28v8H45Z" fill="#ab845e"/>',
    wing: '<path d="M23 39V30H12v-4h24v4h-8v9" fill="#aa8263"/>',
    lightbar: '<path d="M45 13h32v8H45Z" fill="#f2ce78"/>',
    rack: '<path d="M43 11v9h32v-9M54 12v7m10-7v7" fill="none"/>',
  };
  const gem = (x, y) => load ? `<g class="chase-car-load"><path d="m${x - 8} ${y} 4-6h8l4 6-8 10Z" fill="${load}"/><path d="m${x - 7} ${y}h14" opacity=".5"/></g>` : '';
  const radius = { regular: 9, wide: 11, trail: 10 }[tires];
  return `<svg viewBox="0 0 120 70" aria-hidden="true" focusable="false">
    <g stroke="#513c2d" stroke-width="2.3" stroke-linejoin="round" fill="${body}">
      ${cabin}
      <path d="M14 49h93v6H14Z" fill="${shade}"/>
      <path d="M14 45h4m82 0h6" stroke="${top}" stroke-width="3"/>
      ${decoration[trim] ?? ''}
      ${gem(cart ? 58 : truck ? 36 : 63, cart ? 23 : truck ? 26 : 12)}
      ${[32, 88].map((x) => `<circle cx="${x}" cy="55" r="${radius}" fill="#3f3e35"/>
        <circle cx="${x}" cy="55" r="4" fill="#c5af90"/>`).join('')}
    </g></svg>`;
}
