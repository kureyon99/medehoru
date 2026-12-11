import { hermite } from './road-motion.js';

const opponents = [
  { name: 'ほうせきトラック', shape: 'truck', paint: 'blue', tires: 'wide' },
  { name: 'ほうせきバス', shape: 'bus', paint: 'green', tires: 'regular' },
  { name: 'きんいろの トロッコ', shape: 'cart', paint: 'gold', tires: 'regular' },
];

export const tunnel = { entry: 39, exit: 59 };
export const chaseCarScale = .92;
export const clearance = 5.8;
export const initialGap = 13.2;
export const slowAfter = 30;
const waitingGap = 2.6;
export const unit = (value) => Math.min(1, Math.max(0, value));
export const smooth = (value) => {
  const t = unit(value);
  return t * t * (3 - 2 * t);
};

export function chaseCourse(index) {
  const amplitude = [.12, .38, 0][index];
  const wavelength = index === 1 ? 10 : 16;
  const turn = (s) => amplitude * Math.sin(s / wavelength);
  const curvature = (s) => amplitude / wavelength * Math.cos(s / wavelength);
  // 道のりを同じだけ進むと、カーブでも同じ速さで走る。
  const first = -48;
  const points = [{ x: -5, z: -first }];
  const tangents = [];
  for (let s = first; s < 240; s++) {
    const previous = points.at(-1);
    points.push({ x: previous.x + Math.sin(turn(s + .5)), z: previous.z - Math.cos(turn(s + .5)) });
  }
  for (let s = first; s <= 240; s++) {
    const heading = turn(s);
    tangents.push({ x: Math.sin(heading), z: -Math.cos(heading) });
  }
  function sample(s, out, smoothPath) {
    const distance = Math.max(first, Math.min(240, s));
    const step = Math.min(239, Math.floor(distance));
    const i = step - first;
    const a = points[i];
    const b = points[i + 1];
    const t = distance - step;
    out.heading = turn(distance) - Math.PI / 2;
    out.curvature = curvature(distance);
    if (smoothPath) {
      const m = tangents[i];
      const n = tangents[i + 1];
      out.x = hermite(a.x, b.x, m.x, n.x, t);
      out.z = hermite(a.z, b.z, m.z, n.z, t);
    } else {
      out.x = a.x + (b.x - a.x) * t;
      out.z = a.z + (b.z - a.z) * t;
    }
    return out;
  }
  return {
    index,
    opponent: opponents[index],
    tunnel: index === 2 ? tunnel : null,
    position: (s, out = {}) => sample(s, out, true),
    roadPosition: (s, out = {}) => sample(s, out, false),
    paceAt: (s) => 1 - .055 * (curvature(s) / .038) ** 2,
  };
}

// 見ていないときは距離を保ち、減速が始まったら手前で止まる。
export function advanceChase(state, dt, pace, watching, boost) {
  state.elapsed += dt;
  const help = smooth((state.elapsed - slowAfter) / 9);
  state.help = state.elapsed >= slowAfter;
  state.energy += ((watching ? 1 : 0) - state.energy) * (1 - Math.exp(-dt / .48));
  pace *= state.course.paceAt((state.front + state.player) / 2 + 2) * smooth(state.elapsed / .6);
  const frontSpeed = pace * (1 - help);
  const approach = (pace - frontSpeed) * Math.sqrt(unit((state.gap - waitingGap) / 3));
  const target = watching ? boost : 0;
  const previous = state.boostSpeed ?? 0;
  const step = boost * dt / .32;
  state.boostSpeed = previous + Math.max(-step, Math.min(step, target - previous));
  const closing = approach + state.boostSpeed * Math.sqrt(unit(state.gap / .65));
  const minimumGap = watching || state.boostSpeed > 0 ? 0 : Math.min(state.gap, waitingGap);
  state.front += frontSpeed * dt;
  state.gap = Math.max(minimumGap, state.gap - closing * dt);
  state.player = state.front - clearance - state.gap;
  state.speed = frontSpeed;
}

export function chaseBrakeDistance(seconds, speed) {
  const stop = .85;
  const t = unit(seconds / stop);
  return speed * stop * (t - t ** 3 + t ** 4 / 2);
}

