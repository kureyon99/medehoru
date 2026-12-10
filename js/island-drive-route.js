// 分かれ道の3ブロック手前で止まり、合流後は同じ向きで次の分かれ道へ向かう。
export const driveStart = [[0, 6], [-17, 6]];
const coast = [[-46, 16], [-46, 18]];
const beach = [[-39, 29], [-15, 29]];
const meadow = [[13, 29], [19, 29]];
const home = [[20, 6], [0, 6]];

export const driveCrossroads = [
  {
    left: { name: 'やまの ふもと', points: [[-17, 6], [-21, 6], [-21, 16], ...coast] },
    straight: { name: 'トンネル', points: [[-17, 6], [-46, 6], [-46, 18]] },
    right: { name: 'やまの うら', points: [[-17, 6], [-21, 6], [-21, -28], [-46, -28], [-46, 18]] },
  },
  {
    left: { name: 'すなはま', points: [[-46, 18], [-46, 21], [-39, 21], ...beach] },
    right: { name: 'とうだいの はし', points: [[-46, 18], [-46, 21], [-53, 21], [-53, 29], [-15, 29]] },
  },
  {
    left: { name: 'くさはら', points: [[-15, 29], [-12, 29], [-12, 22], [13, 22], ...meadow] },
    straight: { name: 'まんなかの みち', points: [[-15, 29], [19, 29]] },
    right: { name: 'うみぞい', points: [[-15, 29], [-12, 29], [-12, 35], [13, 35], ...meadow] },
  },
  {
    left: { name: 'まちの いりぐち', points: [[19, 29], [25, 29], [25, 6], [42, 6], [42, -26]] },
    right: { name: 'がっこうの まえ', points: [[19, 29], [22, 29], [22, 36], [28, 36], [28, 15], [42, 15], [42, -26]] },
  },
  {
    left: { name: 'おかの みち', points: [[42, -26], [42, -29], [20, -29], ...home] },
    right: { name: 'まちの はずれ', points: [[42, -26], [42, -29], [51, -29], [51, -35], [20, -35], ...home] },
  },
];

export const islandDriveRoads = [driveStart, ...driveCrossroads.flatMap((crossroad) =>
  Object.values(crossroad).map(({ points }) => points))];

function direction([ax, az], [bx, bz]) {
  return [Math.sign(bx - ax), Math.sign(bz - az)];
}

// 角に入るところと出るところで、向きの変化を滑らかに始めて終える。
function roundedPath(points) {
  const path = [points[0]];
  for (let index = 1; index < points.length - 1; index++) {
    const a = points[index - 1];
    const [x, z] = points[index];
    const b = points[index + 1];
    const [inX, inZ] = direction(a, points[index]);
    const [outX, outZ] = direction(points[index], b);
    const entry = Math.hypot(x - a[0], z - a[1]) * (index === 1 ? .8 : .45);
    const departure = Math.hypot(b[0] - x, b[1] - z) * (index === points.length - 2 ? .8 : .45);
    const trim = Math.min(3.2, entry, departure);
    for (let step = 0; step <= 72; step++) {
      const t = step / 72;
      const u = 1 - t;
      const incoming = trim * u ** 3 * (u * u + 3.4 * t * u + 3.1 * t * t);
      const outgoing = trim * t ** 3 * (t * t + 3.4 * u * t + 3.1 * u * u);
      path.push([x - inX * incoming + outX * outgoing, z - inZ * incoming + outZ * outgoing]);
    }
  }
  path.push(points.at(-1));
  return path;
}

export function planIslandDrive(points, reducedMotion = false, seat = true) {
  const path = roundedPath(points);
  const distances = [0];
  for (let i = 1; i < path.length; i++) {
    distances.push(distances[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  }
  const length = distances.at(-1);
  function position(distance) {
    const d = Math.max(0, Math.min(length, distance));
    let low = 0;
    let high = path.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (distances[middle] <= d) low = middle;
      else high = middle;
    }
    const mix = (d - distances[low]) / (distances[high] - distances[low]);
    const [x, z] = path[low];
    return [x + (path[high][0] - x) * mix, z + (path[high][1] - z) * mix];
  }
  function heading(distance) {
    const [ax, az] = position(distance - .15);
    const [bx, bz] = position(distance + .15);
    return Math.atan2(bz - az, bx - ax);
  }

  const cruise = reducedMotion ? 2.25 : seat ? 3.25 : 2.57;
  const turnRate = (reducedMotion ? 16 : seat ? 22 : 18) * Math.PI / 180;
  const steps = Math.ceil(length / .08);
  const stride = length / steps;
  const speeds = new Float64Array(steps + 1);
  const times = new Float64Array(steps + 1);
  for (let i = 1; i < steps; i++) {
    const delta = heading((i + 1) * stride) - heading((i - 1) * stride);
    const curve = Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) / (2 * stride);
    speeds[i] = Math.min(cruise, turnRate / Math.max(curve, .001));
  }
  // 先のカーブ・停車に向けて先に減速し、出発時も少しずつ加速する。
  const acceleration = 2 * .95 * stride;
  for (let i = 1; i < steps; i++) speeds[i] = Math.min(speeds[i], Math.sqrt(speeds[i - 1] ** 2 + acceleration));
  for (let i = steps - 1; i > 0; i--) speeds[i] = Math.min(speeds[i], Math.sqrt(speeds[i + 1] ** 2 + acceleration));
  for (let i = 1; i <= steps; i++) times[i] = times[i - 1] + 2 * stride / (speeds[i - 1] + speeds[i]);

  // 後方カメラは手前のカーブをあとから通るので、その回転もゆっくりにする。
  const clockRate = seat ? 1 : .83;
  function sample(seconds) {
    const time = Math.max(0, Math.min(times[steps], seconds * clockRate));
    let a = 0;
    let b = steps;
    while (b - a > 1) {
      const middle = (a + b) >> 1;
      if (times[middle] <= time) a = middle;
      else b = middle;
    }
    const elapsed = time - times[a];
    const speed = speeds[a] + (speeds[b] - speeds[a]) * elapsed / (times[b] - times[a]);
    const distance = Math.min(length, a * stride + (speeds[a] + speed) * elapsed / 2);
    const [x, z] = position(distance);
    return { x, z, heading: heading(distance), distance, speed: speed * clockRate };
  }
  return { length, duration: times[steps] / clockRate, sample, position };
}

export function islandDrivePose(route, prior, seconds) {
  const pose = route.sample(seconds);
  const trail = 7.1;
  const behind = pose.distance - trail;
  const [cameraX, cameraZ] = behind >= 0 ? route.position(behind) : prior ? prior.position(prior.length + behind)
    : [pose.x - Math.cos(pose.heading) * trail, pose.z - Math.sin(pose.heading) * trail];
  return { ...pose, cameraX, cameraZ };
}

export function islandDriveCamera(state, seat, shape) {
  const { x, z, heading, cameraX, cameraZ } = state;
  const dx = Math.cos(heading);
  const dz = Math.sin(heading);
  if (!seat) return { eye: [cameraX, 4.12, cameraZ], look: [x + dx * .58, 2.68, z + dz * .58] };
  const height = { compact: 3.23, truck: 3.43, bus: 3.65 }[shape];
  return { eye: [x, height, z], look: [x + dx * 8, height - .39, z + dz * 8] };
}

export function islandDriveFov(aspect, seat) {
  const horizontal = seat ? .4 : .68;
  return Math.min(seat ? 94 : 112, Math.max(59, 360 / Math.PI * Math.atan(horizontal / aspect)));
}
