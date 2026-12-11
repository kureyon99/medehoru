import { createRoadPath, planRoadSpeed } from './road-motion.js';

export const islandCarScale = .78;
const fade = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};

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

export function planIslandDrive(points, reducedMotion = false, seat = true) {
  const path = createRoadPath(points.map(([x, z]) => ({ x, z })), { width: 3.35 });
  const { length } = path;
  const pose = {};
  function position(distance) {
    const { x, z } = path.sample(distance, pose);
    return [x, z];
  }

  const cruiseSpeed = reducedMotion ? 2.25 : seat ? 3.25 : 2.57;
  const turnRate = (reducedMotion ? 16 : seat ? 22 : 18) * Math.PI / 180;
  const motion = planRoadSpeed(path, { cruiseSpeed, turnRate, acceleration: .95, curveBlend: 12 });

  // 後方カメラは手前のカーブをあとから通るので、その回転もゆっくりにする。
  const clockRate = seat ? 1 : .83;
  function sample(seconds) {
    const state = {};
    const distance = motion.distanceAt(seconds * clockRate, state);
    state.distance = distance;
    state.speed *= clockRate;
    path.sample(distance, state);
    const bendAhead = path.sample(distance + .32, pose).curvature;
    state.steering = 17 * Math.tanh(2.6 * bendAhead) * Math.min(1, state.speed);
    return state;
  }
  return { length, duration: motion.duration / clockRate, sample, position };
}

export function islandDrivePose(route, prior, seconds) {
  const pose = route.sample(seconds);
  const trail = 6.65;
  const behind = pose.distance - trail;
  const [cameraX, cameraZ] = behind >= 0 ? route.position(behind) : prior ? prior.position(prior.length + behind)
    : [pose.x - Math.cos(pose.heading) * trail, pose.z - Math.sin(pose.heading) * trail];
  return { ...pose, cameraX, cameraZ };
}

export function islandDriveCamera(state, seat, shape) {
  const { x, z, heading, cameraX, cameraZ } = state;
  const direction = heading + (seat ? state.steering * .075 * Math.PI / 180 : 0);
  const dx = Math.cos(direction);
  const dz = Math.sin(direction);
  if (!seat) {
    const lookX = x + dx * .58;
    const lookZ = z + dz * .58;
    const forwardX = lookX - cameraX;
    const forwardZ = lookZ - cameraZ;
    // 開けた道では横へ寄って車輪を見せ、山や町のそばでは道の中央に戻す。
    const side = -.25 * fade((cameraX + 19) / 18) * fade((20 - cameraX) / 14);
    return {
      eye: [cameraX - forwardZ * side, 4.12, cameraZ + forwardX * side],
      look: [lookX, 2.68, lookZ],
    };
  }
  const height = { compact: 3.23, truck: 3.43, bus: 3.65 }[shape];
  return { eye: [x, height, z], look: [x + dx * 8, height - .39, z + dz * 8] };
}

export function islandDriveFov(aspect, seat) {
  const horizontal = seat ? .4 : .68;
  return Math.min(seat ? 94 : 112, Math.max(59, 360 / Math.PI * Math.atan(horizontal / aspect)));
}
