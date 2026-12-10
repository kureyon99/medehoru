const opponents = [
  { name: 'ほうせきトラック', shape: 'truck', paint: 'blue', tires: 'wide' },
  { name: 'ほうせきバス', shape: 'bus', paint: 'green', tires: 'regular' },
  { name: 'きんいろの トロッコ', shape: 'cart', paint: 'gold', tires: 'regular' },
];

export const tunnel = { entry: 39, exit: 59 };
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
  const turn = (s) => index === 2 ? 0 : (index === 1 ? .38 : .12) * Math.sin(s / (index === 1 ? 10 : 16));
  // 道のりを同じだけ進むと、カーブでも同じ速さで走る。
  const first = -48;
  const points = [{ x: -5, z: -first }];
  for (let s = first; s < 240; s++) {
    const previous = points.at(-1);
    points.push({ x: previous.x + Math.sin(turn(s + .5)), z: previous.z - Math.cos(turn(s + .5)) });
  }
  return {
    index,
    opponent: opponents[index],
    tunnel: index === 2 ? tunnel : null,
    position(s) {
      const sample = Math.max(first, Math.min(239, Math.floor(s)));
      const a = points[sample - first];
      const b = points[sample + 1 - first];
      const p = s - sample;
      return { x: a.x + (b.x - a.x) * p, z: a.z + (b.z - a.z) * p, heading: turn(s) - Math.PI / 2 };
    },
  };
}

// 見ていないときは距離を保ち、減速が始まったら手前で止まる。
export function advanceChase(state, dt, pace, watching, boost) {
  state.elapsed += dt;
  const help = smooth((state.elapsed - slowAfter) / 9);
  state.help = state.elapsed >= slowAfter;
  state.energy += ((watching ? 1 : 0) - state.energy) * (1 - Math.exp(-dt / .48));
  const frontSpeed = pace * (1 - help);
  const approach = (pace - frontSpeed) * Math.sqrt(unit((state.gap - waitingGap) / 3));
  const closing = approach + (watching ? boost * state.energy : 0);
  const minimumGap = watching ? 0 : Math.min(state.gap, waitingGap);
  state.front += frontSpeed * dt;
  state.gap = Math.max(minimumGap, state.gap - closing * dt);
  state.player = state.front - clearance - state.gap;
  state.speed = frontSpeed;
}
