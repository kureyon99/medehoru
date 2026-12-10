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

