import * as THREE from 'three';
import { islandBuildings } from './island-buildings.js';
import { islandDriveRoads } from './island-drive-route.js';
import { addIslandLand } from './world.js';

const ROAD_Y = 1.5;
const WATER_Y = -0.78;
const BED_Y = -5.1;
const BACKGROUND = '#efe4cf';
const CELL_CHUNK = 24;
const bounds = { x: 58, z: 43 };

// 曲がり角も直交するブロックの段々。島の道は z=6、高さは 1.5。
const west = [[0, 6], [-22, 6]];
const east = [[0, 6], [25, 6]];
const corners = {
  mountain: [...west, [-46, 6], [-46, -20]],
  sea: [...west, [-22, 22], [-26, 22], [-26, 26], [-31, 26], [-31, 29], [-37, 29], [-37, 30], [-45, 30]],
  town: [...east, [34, 6], [34, 2], [42, 2], [42, -18]],
  school: [...east, [25, 25], [29, 25], [29, 29], [43, 29]],
};
const coastalLink = [[-22, 22], [-20, 22], [-20, 26], [16, 26], [16, 22], [25, 22]];

function unitSteps(waypoints) {
  const [[startX, startZ], ...rest] = waypoints;
  let x = startX;
  let z = startZ;
  const points = [{ x, y: ROAD_Y, z }];
  for (const [endX, endZ] of rest) {
    while (x !== endX || z !== endZ) {
      x += Math.sign(endX - x);
      z += Math.sign(endZ - z);
      points.push({ x, y: ROAD_Y, z });
    }
  }
  return points;
}

const paths = new Map(Object.entries(corners).map(([id, waypoints]) => [id, unitSteps(waypoints)]));
const link = unitSteps(coastalLink);

/** 道の中心を1ブロックずつ並べた座標。呼び出しごとに独立した配列を返す。 */
export function getBigWorldPath(id) {
  return paths.get(id)?.map((point) => ({ ...point })) ?? [];
}

/** 行き先から別の行き先へは、同じ岸の分岐か南の連絡道路を通る。 */
export function getBigWorldJourney(from, to) {
  if (from === 'island') return getBigWorldPath(to);
  if (to === 'island') return getBigWorldPath(from).reverse();
  const origin = getBigWorldPath(from);
  const target = getBigWorldPath(to);
  const at = (points, { x, z }) => points.findIndex((p) => p.x === x && p.z === z);
  const westward = (id) => id === 'sea' || id === 'mountain';
  if (westward(from) === westward(to)) {
    const junction = target.findLastIndex((point) => at(origin, point) !== -1);
    return origin.slice(at(origin, target[junction])).reverse().concat(target.slice(junction + 1));
  }
  const across = westward(from) ? link : link.slice().reverse();
  const via = (end, id, points) => {
    const branch = getBigWorldPath(westward(id) ? 'sea' : 'school');
    const local = branch.slice(0, at(branch, end) + 1);
    const junction = local.findLastIndex((point) => at(points, point) !== -1);
    return points.slice(at(points, local[junction])).reverse().concat(local.slice(junction + 1));
  };
  return via(across[0], from, origin)
    .concat(across.slice(1, -1), via(across.at(-1), to, target).reverse());
}

export function getBigWorldPathLength(id) {
  const path = paths.get(id);
  return path ? path.length - 1 : 0;
}

/** 出発点からの道のりで補間。範囲外は端で止める。out に Three.js の座標も渡せる。 */
export function sampleBigWorldPath(id, distance, out = {}) {
  const path = paths.get(id);
  if (!path || typeof distance !== 'number' || Number.isNaN(distance)) return undefined;
  distance = THREE.MathUtils.clamp(distance, 0, path.length - 1);
  const index = Math.min(Math.floor(distance), path.length - 2);
  const first = path[index];
  const next = path[index + 1];
  out.x = THREE.MathUtils.lerp(first.x, next.x, distance - index);
  out.y = ROAD_Y;
  out.z = THREE.MathUtils.lerp(first.z, next.z, distance - index);
  return out;
}

const key = (x, z) => (x + 64) * 128 + z + 64;
const island = (x, z) => x >= -11 && x <= 10 && z >= -11 && z <= 10;
const adjacent = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const road = new Set();
const centerLine = new Map();
for (const points of [...paths.values(), link]) {
  points.forEach(({ x, z }, index) => {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) road.add(key(x + dx, z + dz));
    }
    const previous = points[index - 1];
    const next = points[index + 1];
    if (previous && next && index % 5 < 2) {
      if (previous.z === next.z) centerLine.set(key(x, z), 'x');
      if (previous.x === next.x) centerLine.set(key(x, z), 'z');
    }
  });
  const { x, z } = points.at(-1);
  centerLine.delete(key(x, z));
}
for (const [x, z] of [west.at(-1), east.at(-1)]) {
  for (let dx = -2; dx <= 2; dx++) centerLine.delete(key(x + dx, z));
}

function noise(x, z) {
  const seed = Math.imul(x + 256, 1597334677) ^ Math.imul(z + 256, 3812015801);
  const mixed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
  return ((mixed ^ (mixed >>> 15)) >>> 0) / 4294967296;
}
const pick = (colors, x, z) => colors[Math.floor(noise(x, z) * colors.length)];
const grass = ['#76a257', '#7aa659', '#80aa60', '#729e54', '#83ab60'];
const meadow = ['#92b367', '#8daf60', '#98b66a', '#89aa5f'];
const stone = ['#8d9384', '#959889', '#848e82', '#929787'];
const soil = ['#8f694d', '#986f50', '#9f7655', '#916c4f'];
const sand = ['#e6c98a', '#ebce92', '#e2c386', '#ecd299'];
const water = ['#548e98', '#58949d', '#5a96a0', '#57919b'];
const shallow = ['#6daaa9', '#73aeab', '#6ba5a6'];
const asphalt = ['#535756', '#565a58', '#575c59', '#5c5e5a'];

function makeSpeckle() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 16;
  const ctx = canvas.getContext('2d');
  const shades = ['#e3e3e3', '#efefef', '#f7f7f7', '#fafafa', '#ffffff', '#f9f9f9'];
  for (let z = 0; z < 16; z++) {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = pick(shades, x + 21, z * 3);
      ctx.fillRect(x, z, 1, 1);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.NearestMipmapLinearFilter;
  return map;
}

function batches(group, geometry, materials) {
  const instances = new Map();
  const stamp = new THREE.Object3D();
  const tint = new THREE.Color();
  return {
    add(x, y, z, w, h, d, color, material = 'solid', casts = true, rx = 0, ry = 0) {
      const chunk = `${Math.floor(x / CELL_CHUNK)},${Math.floor(z / CELL_CHUNK)}`;
      const id = `${chunk}:${material}:${casts}`;
      if (!instances.has(id)) instances.set(id, { material, casts, items: [] });
      instances.get(id).items.push([x, y, z, w, h, d, color, rx, ry]);
    },
    finish() {
      for (const { material, casts, items } of instances.values()) {
        const mesh = new THREE.InstancedMesh(geometry, materials[material], items.length);
        items.forEach(([x, y, z, w, h, d, color, rx, ry], index) => {
          stamp.position.set(x, y, z);
          stamp.scale.set(w, h, d);
          stamp.rotation.set(rx, ry, 0);
          stamp.updateMatrix();
          mesh.setMatrixAt(index, stamp.matrix);
          mesh.setColorAt(index, tint.set(color));
        });
        mesh.castShadow = casts;
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        group.add(mesh);
      }
      instances.clear();
    },
  };
}

function onPlinth(x, z) {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  return ax <= bounds.x && az <= bounds.z && ax + az <= 96;
}

function landAt(x, z) {
  if (x < -54 || x > 54 || z < -39 || Math.abs(x) + Math.abs(z) > 89) return false;
  if (Math.abs(x) < 19 && Math.abs(z) < 16) return false;
  const south = x < -46 ? 27 : x < -38 ? 32 : x < -28 ? 35 : x < -18 ? 37 : 39;
  return z <= south;
}

function ridgeHeight(x, z) {
  const terraces = [
    [-42, -23, -21, 13, 4.5],
    [-41, -24, -18, 10, 7.5],
    [-39, -25, -16, 6, 10.5],
    [-38, -27, -14, 2, 13.5],
    [-36, -29, -12, -2, 16.5],
    [-35, -30, -10, -5, 18.5],
  ];
  let height = 0;
  for (const [left, right, north, south, level] of terraces) {
    if (x >= left && x <= right && z >= north && z <= south) height = level;
  }
  if (x >= -41 && x <= -25 && Math.abs(z - 6) <= 2) height = Math.max(7.5, height);
  return height;
}

const isBeach = (x, z) => x < -20 && z > 19;
const isTown = (x, z) => x >= 28 && z >= -27 && z <= 13;
const isSchool = (x, z) => x >= 27 && z >= 14 && z <= 39;
const TUNNEL_CEILING = 5.3;

function driveRoadLayout() {
  const paved = new Set(road);
  const stripes = new Map(centerLine);
  for (const waypoints of islandDriveRoads) {
    const points = unitSteps(waypoints);
    points.forEach(({ x, z }, i) => {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) paved.add(key(x + dx, z + dz));
      }
      const before = points[i - 1];
      const after = points[i + 1];
      if (before && after && (i % 5 < 2)) {
        if (before.z === after.z) stripes.set(key(x, z), 'x');
        if (before.x === after.x) stripes.set(key(x, z), 'z');
      }
    });
    for (const [x, z] of waypoints.slice(1, -1)) {
      // 曲がり角は、車の前後が内側の地面にかからないよう広げる。
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          paved.add(key(x + dx, z + dz));
          stripes.delete(key(x + dx, z + dz));
        }
      }
    }
  }
  return { paved, stripes };
}

function makeTerrain(surfaces, details, chase, driveLayout) {
  const { paved: roads, stripes } = driveLayout ?? { paved: road, stripes: centerLine };
  const cells = new Map();
  const [left, right, north, south] = chase ? [-53, 38, -21, 34] : [-bounds.x, bounds.x, -bounds.z, bounds.z];
  for (let x = left; x <= right; x++) {
    for (let z = north; z <= south; z++) {
      if (!onPlinth(x, z) || island(x, z)) continue;
      const id = key(x, z);
      const paved = roads.has(id);
      if (!landAt(x, z)) {
        const shallowEdge = adjacent.some(([dx, dz]) => landAt(x + dx, z + dz) || island(x + dx, z + dz));
        const islandBridge = Math.abs(z - 6) <= 1 && Math.abs(x) <= 18;
        cells.set(id, { y: WATER_Y, colors: shallowEdge ? shallow : water, water: true,
          deck: !!driveLayout && paved && !islandBridge });
        continue;
      }
      const ridge = ridgeHeight(x, z);
      const tunnel = paved && x >= -41 && x <= -25 && Math.abs(z - 6) <= 1;
      const shore = isBeach(x, z);
      const town = isTown(x, z);
      const school = isSchool(x, z);
      let y = ROAD_Y;
      if (!paved && !shore && !town && !school && !ridge) {
        y += Math.max(0, Math.floor((Math.sin(x * 0.13) + Math.cos(z * 0.16)) * 1.3));
      }
      if (ridge && (!paved || tunnel)) y = ridge;
      const plaza = town && (Math.abs(x - 42) <= 2 || (z >= -22 && z <= -15 && x >= 37 && x <= 48));
      const colors = ridge && y > ROAD_Y ? (y >= 13.5 ? stone : grass)
        : paved ? asphalt : shore ? sand : plaza ? ['#b7aa8e', '#bdb094', '#c2b598'] : school ? meadow : grass;
      cells.set(id, { y, colors, tunnel });
    }
  }

  function top(x, y, z, tint, casts = false, upsideDown = false) {
    surfaces.add(x, y, z, 1, 1, 1, tint, 'solid', casts, upsideDown ? Math.PI / 2 : -Math.PI / 2);
  }

  const edges = [[1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, 0], [0, -1, Math.PI]];
  for (let x = -bounds.x; x <= bounds.x; x++) {
    for (let z = -bounds.z; z <= bounds.z; z++) {
      const id = key(x, z);
      const cell = cells.get(id);
      if (!cell) continue;
      const { y, colors, tunnel, deck } = cell;
      top(x, y, z, pick(colors, x, z), true);
      if (deck) {
        top(x, ROAD_Y, z, pick(asphalt, x, z), true);
        if (x % 5 === 0 && z % 3 === 0) details.add(x, .02, z, .52, 2.87, .52, '#a2947e');
      }
      if (tunnel) {
        top(x, ROAD_Y, z, pick(asphalt, x, z));
        top(x, TUNNEL_CEILING, z, '#75776b', false, true);
      }
      for (const [dx, dz, rotation] of edges) {
        if (island(x + dx, z + dz)) continue;
        const neighbor = cells.get(key(x + dx, z + dz));
        if (deck && !neighbor?.deck && !roads.has(key(x + dx, z + dz))) {
          details.add(x + dx * .5, 1.34, z + dz * .5, 1, .32, .16, '#ad9272', 'solid', true, 0, rotation);
          details.add(x + dx * .5, 2.04, z + dz * .5, 1, .14, .16, '#b2875c', 'solid', true, 0, rotation);
          if ((x + z) % 2 === 0) details.add(x + dx * .5, 1.78, z + dz * .5, .14, .60, .14, '#80674b');
        }
        const bottom = Math.max(neighbor?.y ?? BED_Y, tunnel ? TUNNEL_CEILING : BED_Y);
        const wall = (from, to, tint) => {
          if (to <= from) return;
          surfaces.add(x + dx / 2, (from + to) / 2, z + dz / 2, 1, to - from, 1,
            tint, 'solid', y >= 4.5, 0, rotation);
        };
        if (cell.water) {
          wall(bottom, y - 0.66, '#557b7e');
          wall(Math.max(bottom, y - 0.66), y, '#6a9ba0');
        } else if (isBeach(x, z) && y === ROAD_Y) {
          wall(bottom, y - 1.5, '#aa8b61');
          wall(Math.max(bottom, y - 1.5), y, pick(sand, x, z));
        } else {
          const turf = roads.has(id) || colors === stone ? 0 : 0.28;
          wall(bottom, y - turf, pick(y >= 4.5 ? stone : soil, z, x));
          wall(Math.max(bottom, y - turf), y, pick(grass, x, z));
        }
        if (neighbor?.tunnel && !tunnel) {
          wall(ROAD_Y, Math.min(y, TUNNEL_CEILING), pick(stone, x, z));
        }
      }
    }
  }
  for (const [x, z, length] of [[-15, 6, 7], [14.5, 6, 8]]) {
    details.add(x, ROAD_Y - 0.28, z, length, 0.56, 3, '#555956');
    for (const side of [-1, 1]) {
      details.add(x, 1.19, z + side * 1.68, length, 0.5, 0.36, '#af9580');
      details.add(x, 2.02, z + side * 1.71, length, 0.16, 0.22, '#b67e47');
      for (let offset = -length / 2 + 0.55; offset < length / 2; offset += 1.45) {
        details.add(x + offset, 1.69, z + side * 1.71, 0.16, 0.7, 0.18, '#80674b');
      }
    }
    for (const offset of [-length / 4, length / 4]) {
      details.add(x + offset, 0.12, z, 0.85, 2.34, 2.8, '#9e9481');
    }
  }
  for (const [id, axis] of stripes) {
    const x = Math.floor(id / 128) - 64;
    const z = id % 128 - 64;
    if (island(x, z)) continue;
    details.add(x, ROAD_Y + 0.012, z, axis === 'x' ? 0.99 : 0.14, 0.02, axis === 'z' ? 0.99 : 0.14,
      '#e3d7b5', 'plain', false);
  }
  function cellAt(x, z) {
    return cells.get(key(Math.round(x), Math.round(z)));
  }
  function ground(x, z) {
    return cellAt(x, z)?.y ?? WATER_Y;
  }
  ground.isRoad = (x, z) => roads.has(key(Math.round(x), Math.round(z)));
  ground.blocksSight = (x, y, z) => {
    const cell = cellAt(x, z);
    if (!cell) return y < (island(Math.round(x), Math.round(z)) ? ROAD_Y : WATER_Y);
    if (cell.deck) return y < ROAD_Y && y > ROAD_Y - .32;
    if (cell.tunnel && y < TUNNEL_CEILING - 0.12) return y < ROAD_Y;
    return y < cell.y + 0.12;
  };
  return ground;
}

function tree(put, x, y, z, height, pine = false) {
  const levels = pine ? 3 : 2;
  put(x, y, z, 0.46, height - 0.45, 0.47, '#856142');
  for (let level = 0; level < levels; level++) {
    const size = (pine ? 2.05 : 2.35) - level * (pine ? 0.56 : 0.64);
    const base = y + height - 1.75 + level * 0.68;
    put(x, base, z, size, 0.74, size, ['#4b783e', '#5d8c47', '#739e53'][level]);
    if (!pine && level === 0) put(x + 0.72, base + 0.48, z - 0.35, 1.23, 0.85, 1.38, '#668f46');
  }
}

function fence(put, x, y, z, length, axis, color = '#ad8051') {
  const alongX = axis === 'x';
  for (const h of [0.43, 0.87]) {
    put(x, y + h, z, alongX ? length : 0.15, 0.14, alongX ? 0.15 : length, color);
  }
  for (let offset = -length / 2; offset <= length / 2 + 0.01; offset += length / Math.ceil(length / 1.6)) {
    put(x + (alongX ? offset : 0), y, z + (alongX ? 0 : offset), 0.23, 1.15, 0.23, '#83644b');
  }
}

function buildMountain(put, ground, driveRoads) {
  for (const x of [-41.63, -24.37]) {
    for (const z of [4.28, 7.72]) {
      put(x, ROAD_Y, z, 0.28, 4.1, 0.55, '#afa08a');
      put(x, ROAD_Y, z, 0.39, 0.48, 0.72, '#756e60');
    }
    put(x, 5.27, 6, 0.35, 0.54, 4.04, '#b4a58e');
    put(x, 5.81, 6, 0.46, 0.18, 4.31, '#887e6d');
  }
  for (const x of [-39, -34, -29]) {
    put(x, TUNNEL_CEILING - 0.11, 6, 0.8, 0.11, 0.27, '#e5bf85', 'window', false);
  }
  for (const [x, z] of [[-50, -17], [-50, -8], [-48, -26], driveRoads ? [-43, -22] : [-44, -24], [-40, -14],
    [-42, -5], [-40, -17], [-38, -19], [-36, 0], [-27, -15], [-25, -6], [-22, -11], [-28, 3], [-52, 2]]) {
    if (!driveRoads?.has(key(x, z))) tree(put, x, ground(x, z), z, 2.35 + noise(x, z), true);
  }
  const y = ground(-32, -8);
  put(-32.5, y, -8, 5.7, 0.47, 4.5, '#ae8b64');
  put(-32.5, y + 0.47, -8, 4.5, 0.15, 3.45, '#cba879');
  for (const x of [-34.3, -30.7]) {
    for (const z of [-9.35, -6.65]) put(x, y + 0.62, z, 0.25, 2.12, 0.25, '#806247');
  }
  put(-32.5, y + 2.74, -8, 4.78, 0.3, 3.6, '#ad614a');
  put(-32.5, y + 3.04, -8, 3.77, 0.25, 2.84, '#c77a58');
  put(-32.5, y + 3.29, -8, 2.58, 0.22, 2, '#dc9369');
  fence(put, -32.5, y + 0.47, -5.9, 5.2, 'x');
  fence(put, -35.15, y + 0.47, -8, 3.9, 'z');
  fence(put, -29.85, y + 0.47, -8, 3.9, 'z');

  // それぞれの段の高さに合わせて、展望台までの階段をつなぐ。
  for (const edge of [-4.5, -1.5, 2.5, 6.5, 10.5, 13.5]) {
    const upper = ground(-32, edge - 0.5);
    const lower = ground(-32, edge + 0.5);
    const steps = Math.ceil((upper - lower) / 0.5) - 1;
    for (let step = 0; step < steps; step++) {
      const top = upper - (step + 1) * (upper - lower) / (steps + 1);
      put(-32, lower, edge + (step + 0.5) * 0.47, 1.62, top - lower, 0.47, '#ac9271');
    }
  }
  put(-47.82, ROAD_Y, -19.6, 0.25, 0.59, 2.26, '#a29074');
  put(-47.82, ROAD_Y + 0.59, -19.6, 0.47, 0.19, 2.51, '#b09069');
  put(-50.7, ROAD_Y, -20.3, 5.4, 0.34, 5.1, '#ad885f');
  for (let i = 0; i < 10; i++) {
    put(-50.7, ROAD_Y + 0.34, -22.55 + i * 0.5, 5.29, 0.12, 0.48, i % 2 ? '#bd9b6b' : '#ccaa78');
  }
  for (const z of [-22.8, -17.8]) fence(put, -50.7, ROAD_Y + 0.46, z, 5.3, 'x');
  fence(put, -53.25, ROAD_Y + 0.46, -20.3, 4.9, 'z');
  put(-51.45, ROAD_Y + 0.46, -19.1, 1.8, 0.45, 0.42, '#896448');
}

export const townLamps = [-14, -8, -2, 5].flatMap((z) => [
  [44.05, z, -1], ...(z < 0 ? [[39.95, z - 2, 1]] : []),
]);

function streetlight(put, x, y, z, direction) {
  put(x, y, z, 0.48, 0.2, 0.48, '#9f9380');
  put(x, y + 0.2, z, 0.17, 2.78, 0.17, '#52594f');
  put(x + direction * 0.32, y + 2.82, z, 0.77, 0.16, 0.22, '#52594f');
  put(x + direction * 0.62, y + 2.69, z, 0.36, 0.15, 0.31, '#f1d79f', 'window', false);
}

function crossing(put, x, z) {
  for (const offset of [-1.02, -0.51, 0, 0.51, 1.02]) {
    put(x + offset, ROAD_Y + 0.022, z, 0.23, 0.018, 1.14, '#e7dcc0', 'plain', false);
  }
}

function buildTown(put, drive) {
  const buildings = [
    [31, -8, 5, 6, 8.5, '#9b896c', '#547985'],
    [36.5, -6, 4.1, 5, 5.2, '#ba7e61', '#995f47'],
    [34.5, -16, 6.5, 6.5, 12.1, '#77989a', '#4d757a'],
    [38, -23.5, 5.4, 5, 7, '#c7a473', '#987459'],
    [47.5, -4.3, 5.8, 7, 10.4, '#b28868', '#87785e'],
    [50.3, -16, 5.3, 5.6, 13.8, '#739298', '#4f6b72'],
    [48.4, -24.7, 5.8, 5.3, 8.3, '#af7965', '#845b4b'],
    [48, 5.9, 6, 5, 4.8, '#cbb183', '#9c7856'],
    [drive ? 36.7 : 37.5, drive ? 10.2 : 10.4, 5.9, 5.1, 4.6, '#8c9b76', '#60755e'],
    [29.2, 0.2, 4.6, 5, 4.1, '#b88368', '#825b47'],
  ];
  const y = ROAD_Y;
  for (const [x, z, w, d, h, body, trim] of buildings) {
    put(x, y, z, w + 0.45, 0.18, d + 0.52, '#b5aa91');
    put(x, y + 0.18, z, w, h, d, body);
    put(x, y + h + 0.16, z, w + 0.21, 0.32, d + 0.22, trim);
    put(x + w * 0.17, y + h + 0.48, z - d * 0.16, 1.5, 0.53, 1.65, '#a39a83');
    put(x, y + 0.18, z + d / 2 + 0.025, 0.66, 1.37, 0.055, '#574f46', 'plain', false);
    for (let floor = 1.65; floor < h - 0.45; floor += 1.65) {
      put(x, y + floor + 0.75, z, w + 0.075, 0.12, d + 0.075, trim, 'solid', false);
      for (const side of [-1, 1]) {
        for (let offset = -w / 2 + 0.79; offset < w / 2 - 0.34; offset += 1.29) {
          const glass = noise(Math.floor(x + offset), Math.floor(z + floor) * side) > 0.29;
          put(x + offset, y + floor, z + side * (d / 2 + 0.045), 0.65, 0.68, 0.085,
            glass ? '#769da9' : '#5e7379', glass ? 'window' : 'plain', false);
        }
        for (let offset = -d / 2 + 0.9; offset < d / 2 - 0.34; offset += 1.47) {
          const glass = noise(Math.floor(x + floor) * side, Math.floor(z + offset)) > 0.25;
          put(x + side * (w / 2 + 0.045), y + floor, z + offset, 0.085, 0.68, 0.68,
            glass ? '#769da9' : '#5e7379', glass ? 'window' : 'plain', false);
        }
      }
    }
  }
  for (const [x, z, direction] of townLamps) streetlight(put, x, y, z, direction);
  crossing(put, 42, -0.4);
  crossing(put, 42, -15.4);
  for (const [x, z, side] of [[44, 0.6, 1], [40, -1.6, -1]]) {
    put(x, y, z, 0.16, 3.05, 0.16, '#54574e');
    put(x - side * 0.39, y + 2.76, z, 0.8, 0.16, 0.16, '#54574e');
    put(x - side * 0.75, y + 2.13, z, 0.41, 0.91, 0.32, '#45483f');
    ['#6e9760', '#e5ab51', '#c76047'].forEach((tint, index) => {
      put(x - side * 0.75, y + 2.23 + index * 0.25, z + side * 0.171,
        0.23, 0.16, 0.034, tint, 'plain', false);
    });
  }
  for (const [x, z] of [[36, -12], [45.8, -12.5], [45.3, 10.8], [45.5, -20.2], [30, 11]]) {
    put(x, y, z, 1.8, 0.33, 1.8, '#b19a79');
    tree(put, x, y + 0.33, z, 2.15);
  }
}

function buildSchool(put, journey, driveRoads) {
  const y = ROAD_Y;
  const x = 41;
  const z = 20;
  put(x, y, z, 13.9, 0.23, 7.2, '#b9a586');
  put(x, y + 0.23, z, 13.2, 4.55, 6.4, '#e0c59a');
  put(x, y + 1.98, z, 13.32, 0.25, 6.54, '#b98a61');
  put(x, y + 4.78, z, 13.75, 0.37, 6.85, '#a15c45');
  put(x, y + 5.15, z, 13.17, 0.21, 6.2, '#bc7752');
  put(x, y + 0.18, z + 3.22, 1.7, 1.92, 0.16, '#5d7674', 'plain', false);
  for (const offset of [-5, -3.2, 3.2, 5]) {
    for (const side of [-1, 1]) {
      for (const floor of [0.99, 2.93]) {
        put(x + offset, y + floor, z + side * 3.221, 1.28, 0.97, 0.07, '#acc4bf', 'window', false);
        put(x + offset, y + floor, z + side * 3.27, 0.095, 0.97, 0.055, '#dfc6a4', 'plain', false);
      }
    }
  }
  const towerZ = z + 2.38;
  put(x, y + 2, towerZ, 3.45, 4.9, 2.3, '#ead4ac');
  put(x, y + 6.9, towerZ, 3.72, 0.35, 2.65, '#986048');
  put(x, y + 7.25, towerZ, 2.82, 0.24, 1.93, '#b67551');
  const faceZ = towerZ + 1.19;
  for (const [w, h] of [[1.42, 0.98], [1.02, 1.38]]) {
    put(x, y + 5.27 - h / 2, faceZ, w, h, 0.09, '#75604b', 'plain', false);
    put(x, y + 5.27 - (h - 0.22) / 2, faceZ + 0.06, w - 0.22, h - 0.22, 0.055,
      '#f3e2b7', 'plain', false);
  }
  put(x, y + 5.28, faceZ + 0.1, 0.11, 0.32, 0.051, '#655848', 'plain', false);
  put(x + 0.14, y + 5.23, faceZ + 0.1, 0.36, 0.105, 0.052, '#655848', 'plain', false);
  put(x, y + 1.76, z + 3.68, 2.73, 0.28, 1.28, '#a15c45');
  put(x, y, 26.18, 2.52, 0.05, 4.9, '#c5b38e', 'plain', false);

  // 校庭の白線、ゴール、旗。
  put(41, y + 0.008, 35, 16.8, 0.11, 7.7, '#c0a777', 'solid', false);
  for (const xLine of [33.5, 41, 48.5]) put(xLine, y + 0.117, 35, 0.12, 0.025, 6.3, '#eddcb4', 'plain', false);
  for (const zLine of [31.85, 38.15]) put(41, y + 0.117, zLine, 15.1, 0.025, 0.12, '#eddcb4', 'plain', false);
  put(41, y + 0.125, 35, 0.55, 0.025, 0.55, '#eddcb4', 'plain', false);
  for (const goalX of [33.45, 48.55]) {
    for (const goalZ of [33.9, 36.1]) put(goalX, y + 0.11, goalZ, 0.14, 1.41, 0.14, '#e9ddbe');
    put(goalX, y + 1.5, 35, 0.14, 0.14, 2.35, '#e9ddbe');
  }
  put(47.9, y, 26.15, 0.57, 0.24, 0.57, '#a29178');
  put(47.9, y + 0.23, 26.15, 0.12, 5.27, 0.12, '#6e766c');
  if (!journey) {
    put(48.8, y + 4.4, 26.15, 1.73, 0.92, 0.12, '#bf7050');
    put(48.55, y + 4.68, 26.05, 0.41, 0.4, 0.13, '#efcc86');
    put(48.55, y + 4.68, 26.25, 0.41, 0.4, 0.13, '#efcc86');
  }
  for (const x of [42.1, 45.9]) {
    put(x, y, 27.15, 0.65, 1.63, 0.65, '#b49a7b');
    put(x, y + 1.63, 27.15, 0.78, 0.18, 0.78, '#e1c797');
  }
  for (const [plantX, plantZ] of [[31, 19], [33, 22], [50, 19], [50, 24], [29, 35]]) {
    if (!driveRoads?.has(key(plantX, plantZ))) tree(put, plantX, y, plantZ, 2.55);
  }
  fence(put, 41, y, 39.17, 18, 'x');
  fence(put, 32, y, 35.6, 7.12, 'z');
  fence(put, 50, y, 35.6, 7.12, 'z');
}

function buildCoast(put, drive) {
  const x = -49;
  const z = drive ? 25.25 : 24;
  const y = ROAD_Y;
  put(x, y, z, 3.6, 0.4, 3.6, '#b2a186');
  for (let layer = 0; layer < 6; layer++) {
    const width = 2.8 - Math.floor(layer / 2) * 0.25;
    put(x, y + 0.4 + layer * 0.88, z, width, 0.88, width,
      layer % 3 === 1 ? '#b86552' : '#ecdec0');
  }
  put(x, y + 5.68, z, 2.85, 0.28, 2.85, '#806952');
  put(x, y + 5.96, z, 1.85, 1.05, 1.85, '#e4c182', 'window');
  for (const dx of [-0.94, 0.94]) {
    for (const dz of [-0.94, 0.94]) put(x + dx, y + 5.96, z + dz, 0.23, 1.05, 0.23, '#806952');
  }
  put(x, y + 7.01, z, 2.36, 0.36, 2.36, '#a9624d');
  put(x, y + 7.37, z, 1.7, 0.33, 1.7, '#bd7559');
  put(x, y + 7.7, z, 0.98, 0.35, 0.98, '#ce8767');
  put(x, y + 0.4, z + 1.41, 0.52, 1.29, 0.13, '#806952');

  for (const pierZ of [32.2, 35.2, 37.5]) {
    for (const dx of [-0.87, 0.87]) put(-42 + dx, WATER_Y - 0.12, pierZ, 0.25, 2.09, 0.25, '#886449');
  }
  for (let offset = 0; offset < 12; offset++) {
    put(-42, 0.85, 31.82 + offset * 0.52, 2.1, 0.23, 0.5,
      offset % 2 ? '#ad8356' : '#bc9569');
  }
  put(-42, 1.04, 31.96, 2.1, 0.46, 0.96, '#af8358');
  fence(put, -41, 1.08, 35.15, 5.5, 'z');

  for (const [px, pz] of [[-49, 19], [-47, 20], [-35, 33], [-30, 33], [-26, 31], [-29, 24], [-33, 23]]) {
    put(px, y, pz, 0.7, 0.14, 0.66, '#c4a775');
    for (const [dx, dz, h] of [[-0.16, 0.06, 0.46], [0.16, -0.13, 0.57], [0.1, 0.17, 0.35]]) {
      put(px + dx, y + 0.12, pz + dz, 0.11, h, 0.12, '#9ba365');
    }
  }
}

function buildDriveScenery(put, ground) {
  // 島の出入り口。帰ってきたときも、同じ木のゲートが見える。
  for (const z of [4.25, 7.75]) {
    put(-4.25, 1.5, z, .46, .3, .5, '#a49a7b');
    put(-4.25, 1.8, z, .28, 2.63, .29, '#9c704b');
  }
  put(-4.25, 4.33, 6, .48, .38, 4.14, '#a77749');
  put(-4.25, 4.71, 6, .63, .14, 4.38, '#d1a06b');
  for (let i = 0; i < 7; i++) {
    put(-4.25, 4.4, 4.9 + i * .36, .49, .21, .34, i % 2 ? '#d9b679' : '#7e9c73');
  }

  for (const x of [-38, -34, -30, -26.6]) {
    for (const side of [-1, 1]) {
      const z = 6 + side * 1.43;
      put(x, 3.38, z, .72, .31, .18, '#6a6251', 'plain', false);
      put(x, 3.43, z - side * .055, .52, .18, .16, '#e5bd80', 'window', false);
      put(x - .35, 1.78, z, 1.04, .1, .08, '#c8a777', 'plain', false);
    }
  }

  // 海辺は低い柵と帆、草原の道は道しるべで、曲がった先の違いが分かる。
  for (const [x, z, width, tint] of [[-38, 30.85, 7, '#c39361'], [-19, 30.85, 6, '#c39361'],
    [-8, 36.75, 6, '#bc926b'], [7, 36.75, 6, '#bc926b'], [-4, 20.35, 5, '#b09867']]) {
    fence(put, x, ground(x, z), z, width, 'x', tint);
  }
  for (const [x, z, tint] of [[-35.5, 25.6, '#af6553'], [3.6, 24.5, '#e6bf79'], [23.8, -31, '#80a6a6']]) {
    const y = ground(x, z);
    put(x, y, z, .42, .24, .42, '#a79374');
    put(x, y + .24, z, .14, 2.24, .14, '#795c45');
    put(x + .42, y + 1.61, z, .8, .53, .12, tint);
    put(x + .27, y + 1.70, z, .08, .35, .13, '#f1daab');
  }
  for (const [x, z, tint] of [[-53, 36, '#b57758'], [-4, 42, '#6e8d8a']]) {
    put(x, WATER_Y + .08, z, 2.7, .44, .95, tint, 'solid', false);
    put(x + .04, WATER_Y + .52, z, 2.52, .11, .86, '#ddbd92', 'solid', false);
    put(x, WATER_Y + .56, z, .10, 2.94, .10, '#9a7956', 'plain', false);
    for (let i = 0; i < 5; i++) {
      const width = 1.58 - i * .29;
      put(x + width / 2, WATER_Y + .91 + i * .41, z, width, .41, .08, '#ede0ba', 'solid', false);
    }
  }
}

function movingCoast(scene, cube, materials) {
  const waves = [new THREE.Group(), new THREE.Group()];
  waves.forEach((wave, band) => {
    const foam = batches(wave, cube, materials);
    const strips = [[-49, 32], [-52, 33.5], [-46, 36], [-35, 37.2], [-30, 39.5], [-23, 39.6],
      [12, 14], [-12, 13.5], [15, -4], [-6, -13.1]];
    strips.forEach(([x, z], index) => {
      const front = z + band * 0.92;
      const length = Math.abs(x) < 20 ? 1.85 : 2.5 + index % 3 * 0.55;
      foam.add(x, WATER_Y + 0.018, front, length, 0.031, 0.18,
        band ? '#78aeb1' : '#8bbabb', 'plain', false);
      foam.add(x + length * 0.38, WATER_Y + 0.018, front + 0.18, length * 0.37, 0.031, 0.15,
        '#7eafb2', 'plain', false);
    });
    foam.finish();
    scene.add(wave);
  });
  const boat = new THREE.Group();
  const parts = batches(boat, cube, materials);
  parts.add(0, 0.2, 0, 3.48, 0.53, 1.54, '#a66048', 'solid', false);
  parts.add(1.89, 0.27, 0, 0.67, 0.51, 1.11, '#a66048', 'solid', false);
  parts.add(2.29, 0.33, 0, 0.29, 0.46, 0.65, '#b97555', 'solid', false);
  parts.add(-0.04, 0.51, 0, 3.54, 0.13, 1.5, '#dfc496', 'solid', false);
  parts.add(-0.58, 0.89, 0, 1.33, 0.66, 1.12, '#ebe0c2', 'solid', false);
  parts.add(-0.58, 1.28, 0, 1.55, 0.18, 1.32, '#779998', 'solid', false);
  parts.add(-0.47, 0.95, 0.572, 0.91, 0.29, 0.05, '#6d8b92', 'plain', false);
  parts.add(-0.47, 0.95, -0.572, 0.91, 0.29, 0.05, '#6d8b92', 'plain', false);
  parts.add(-0.62, 1.72, 0, 0.12, 0.82, 0.12, '#7f725a', 'solid', false);
  parts.add(-0.32, 1.94, 0, 0.58, 0.25, 0.12, '#cf895f', 'solid', false);
  parts.finish();
  scene.add(boat);
  const wakeGroup = new THREE.Group();
  const wake = batches(wakeGroup, cube, materials);
  for (let i = 0; i < 5; i++) {
    const x = -2.09 - i * 0.76;
    for (const z of [-1, 1]) wake.add(x, 0.035, z * (0.65 + i * 0.19),
      0.56, 0.025, 0.15, '#8dbbbe', 'plain', false, 0, z * 0.22);
  }
  wake.finish();
  boat.add(wakeGroup);
  return (seconds, crossing) => {
    waves.forEach((wave, index) => {
      wave.position.z = Math.sin(seconds * 0.62 + index * 1.5) * 0.31;
    });
    boat.position.set(crossing === undefined ? -47.2 + Math.sin(seconds * 0.24) * 0.34 : -53 + 22 * crossing,
      WATER_Y + Math.sin(seconds * 0.82) * 0.10, crossing === undefined ? 35 : 38.6);
    boat.rotation.set(0, crossing === undefined ? -0.25 : 0, Math.sin(seconds * 0.65) * 0.035);
    wakeGroup.visible = crossing !== undefined;
  };
}

export function createBigWorld(renderer, { evening = false, coastOnly = false, journey = false, buildings = [], chase = false, drive = false } = {}) {
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = evening ? 0.91 : 1.0;

  const scene = new THREE.Scene();
  const cream = evening ? '#e9d8bd' : BACKGROUND;
  scene.background = new THREE.Color(cream);
  scene.fog = new THREE.Fog(cream, drive ? 26 : chase ? 36 : 169, drive ? 68 : chase ? 64 : 254);
  scene.add(new THREE.HemisphereLight(evening ? '#f4e5d6' : '#ffefd7', '#8b7966', evening ? 0.95 : 1.65));
  const sun = new THREE.DirectionalLight(evening ? '#ffca97' : '#fff1d8', evening ? 1.65 : 2.15);
  sun.position.set(-63, 86, 45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 2;
  sun.shadow.bias = -0.00012;
  sun.shadow.normalBias = 0.045;
  Object.assign(sun.shadow.camera, { left: -76, right: 76, top: 73, bottom: -73, near: 8, far: 223 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);

  const cube = new THREE.BoxGeometry();
  const plane = new THREE.PlaneGeometry();
  const map = makeSpeckle();
  const materials = {
    solid: new THREE.MeshStandardMaterial({ map, roughness: 0.88 }),
    plain: new THREE.MeshStandardMaterial({ roughness: 0.8 }),
    window: new THREE.MeshStandardMaterial({
      color: evening ? '#ffe4ac' : '#ffffff', roughness: 0.77,
      emissive: evening || drive ? '#d29b59' : '#000000', emissiveIntensity: evening ? 0.55 : drive ? .12 : 0,
    }),
  };
  const terrainPaint = new THREE.MeshStandardMaterial({ map, roughness: 0.88, shadowSide: THREE.FrontSide });
  const surfaces = batches(scene, plane, { solid: terrainPaint });
  const details = batches(scene, cube, materials);
  const driveLayout = drive ? driveRoadLayout() : undefined;
  const scenery = new Map();
  const put = (x, y, z, w, h, d, tint, material, casts) => {
    details.add(x, y + h / 2, z, w, h, d, tint, material, casts);
    // 木の葉の段（うすい箱）も、カメラの見通しをさえぎる物として数える（山で木の中にカメラが入ったため）
    if (w < 0.9 || h < 0.35 || d < 0.9) return;
    const obstacle = { left: x - w / 2, right: x + w / 2, near: z - d / 2, far: z + d / 2,
      bottom: y, top: y + h };
    for (let cx = Math.round(obstacle.left); cx <= Math.round(obstacle.right); cx++) {
      for (let cz = Math.round(obstacle.near); cz <= Math.round(obstacle.far); cz++) {
        const id = key(cx, cz);
        if (!scenery.has(id)) scenery.set(id, []);
        scenery.get(id).push(obstacle);
      }
    }
  };
  const ground = makeTerrain(surfaces, details, chase, driveLayout);
  const terrainBlocks = ground.blocksSight;
  ground.blocksSight = (x, y, z) => terrainBlocks(x, y, z) ||
    !!scenery.get(key(Math.round(x), Math.round(z)))?.some((box) =>
      x >= box.left && x <= box.right && y >= box.bottom && y <= box.top && z >= box.near && z <= box.far);
  addIslandLand(scene, cube);
  for (const { id, site: [sx, sy, sz], blocks } of islandBuildings) {
    if (!buildings.includes(id)) continue;
    for (const [x, y, z, w, h, d, tint] of blocks) put(sx + x, sy + y, sz + z, w, h, d, tint);
  }
  buildMountain(put, ground, driveLayout?.paved);
  buildCoast(put, drive);
  if (drive) buildDriveScenery(put, ground);
  if (!coastOnly) {
    buildTown(put, drive);
    buildSchool(put, journey, driveLayout?.paved);
  }
  for (const [x, z] of [[-15, -25], [-11, -26], [-8, -21], [-5, -23], [-2, -19], [13, -24], [17, -26],
    [21, -21], [17, -19], [20, -12], [24, -13], [24, -8], [20, 16], [20, 21], [17, 27], drive ? [17, 33] : [19, 32],
    [10, 22], [11, 25], [5, 32], [2, 26], [-8, 23], [-12, 20], [-16, 25], [-18, 18], [-27, 14], [-31, 16]]) {
    if (!(driveLayout?.paved ?? road).has(key(x, z))) tree(put, x, ground(x, z), z, 2.3 + noise(x, z) * 1.15);
  }
  surfaces.finish();
  details.finish();
  const update = movingCoast(scene, cube, materials);
  update(0);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(420, 360), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -5.55;
  floor.receiveShadow = true;
  scene.add(floor);

  let previous;
  let count = 0;
  let total = 0;
  let frames = 0;
  function render(camera, now = performance.now()) {
    const delta = now - previous;
    previous = now;
    if (++frames > 12 && sun.shadow.mapSize.x > 1024 && delta > 0 && delta < (drive ? 500 : 180)) {
      total += drive ? Math.min(delta, 65) : delta;
      if (++count === 32) {
        if (total / count > 25) {
          sun.shadow.map?.dispose();
          sun.shadow.map = null;
          sun.shadow.mapSize.set(1024, 1024);
          sun.shadow.radius = 1;
          renderer.shadowMap.needsUpdate = true;
        }
        total = count = 0;
      }
    }
    renderer.render(scene, camera);
  }

  // 呼び出し元は、追加した車などを外してから地形を破棄する。
  function dispose() {
    const resources = new Set();
    scene.traverse((object) => {
      if (object.isInstancedMesh) object.dispose();
      if (object.geometry) resources.add(object.geometry);
      for (const material of [].concat(object.material ?? [])) {
        if (material.map) resources.add(material.map);
        resources.add(material);
      }
    });
    for (const resource of resources) resource.dispose();
    sun.shadow.dispose();
    scene.clear();
  }
  return { scene, update, render, dispose, ground };
}
