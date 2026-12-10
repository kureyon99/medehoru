import { icon } from './icons.js';

export function discoverySpots(route) {
  const { points } = route;
  const end = points.length - 1;
  const candidates = points.flatMap(({ x, z }, i) => {
    if (i < end * 0.16 || i > end * 0.84) return [];
    const a = points[i - 2];
    const b = points[i + 2];
    if (!a || !b || (a.x !== b.x && a.z !== b.z)) return [];
    if (x > -45 && x < -20 && z > -3 && z < 14) return [];
    if (route.from === 'mountain' && x === -22) return [];
    const faceEast = x < -21 && x > -24 && z < 19;
    const side = (x >= 31 || faceEast) && a.x === b.x ? Math.sign(a.z - b.z) : 1;
    return [{ i, x: x - Math.sign(b.z - a.z) * 1.95 * side,
      z: z + Math.sign(b.x - a.x) * 1.95 * side }];
  });
  return [0.32, 0.67].flatMap((fraction, index) => {
    const spot = candidates.reduce((best, item) =>
      !best || Math.abs(item.i - end * fraction) < Math.abs(best.i - end * fraction) ? item : best, null);
    if (!spot) return [];
    const kind = spot.x < -27 && spot.z > 20 ? 'lantern' : index === 0 ? 'windmill' : 'flag';
    const nearby = candidates.filter((item) => Math.abs(item.i - spot.i) < 12);
    for (const item of nearby) candidates.splice(candidates.indexOf(item), 1);
    return [{ ...spot, id: 'roadside-' + index, kind, light: 0, found: false }];
  });
}

const discoveryDwellMs = 800;

export function observeDiscoveries(spots, gaze, view, effects, onFound, reducedMotion) {
  let active;
  let previous;
  let held = 0;
  let origin;
  let armed = false;

  function showGem(x, y) {
    const gem = document.createElement('div');
    gem.className = 'roadside-gem';
    gem.style.left = x + 'px';
    gem.style.top = y + 'px';
    gem.innerHTML = icon('gem');
    effects.append(gem);
    const animation = gem.animate(reducedMotion ?
      [{ opacity: 0 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }] :
      [{ opacity: 0, transform: 'translate(-50%, -45%)' },
        { opacity: 1, transform: 'translate(-50%, -80%)', offset: 0.36 },
        { opacity: 0, transform: 'translate(-50%, -105%)' }],
    { duration: 1800, easing: 'ease-in-out' });
    void animation.finished.then(() => gem.remove(), () => gem.remove());
  }

  return (now, points, blocked) => {
    const dt = Math.max(0, Math.min(70, now - (previous ?? now)));
    previous = now;
    const gazePoint = gaze.getPoint();
    let candidate;
    if (gazePoint && !gazePoint.edge && !blocked(gazePoint)) {
      origin ??= gazePoint;
      armed ||= Math.hypot(gazePoint.x - origin.x, gazePoint.y - origin.y) >= 60;
      if (armed) {
        const radius = Math.min(view.clientWidth, view.clientHeight) / 8;
        let nearest = radius;
        for (const point of points) {
          if (point.spot.found) continue;
          const distance = Math.hypot(point.x - gazePoint.x, point.y - gazePoint.y);
          if (distance > nearest) continue;
          candidate = point;
          nearest = distance;
        }
      }
    }
    if (candidate && candidate.spot !== active) {
      active = candidate.spot;
      held = 0;
    }
    held = Math.max(0, held + (candidate ? dt : -dt));
    if (candidate && held >= discoveryDwellMs) {
      active.found = true;
      onFound();
      showGem(candidate.x, candidate.y);
      active = undefined;
      held = 0;
    }
    for (const spot of spots) {
      const desired = spot.found ? 1 : spot === active ? 0.45 * held / discoveryDwellMs : 0;
      spot.light += (desired - spot.light) * (1 - Math.exp(-dt / 300));
    }
  };
}
