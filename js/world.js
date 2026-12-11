import * as THREE from 'three';
import { destinations, islandLoopHalfLength } from './car.js';
import { makeCarModel } from './car-model.js';
import { gemColors, rainbowColors } from './gems.js';
import { islandBuildings } from './island-buildings.js';
import { oreCenter } from './visibility.js';

const stone = ['#818788', '#929895', '#757d7b', '#a4aaa4', '#686f70'];
const grass = ['#679b42', '#77a74b', '#81ae51', '#6d9e43', '#91b763'];
const dirt = ['#8a6240', '#946b47', '#7c573a', '#70502f', '#a07650'];
const leaf = ['#40782f', '#4a8739', '#51933d', '#3c6d31', '#60a044'];
const lane = ['#545556', '#5d5f60', '#666563', '#5a5a5a'];
const crackPaths = [
  'M17 0 18 5 14 9 18 13 15 16 17 20',
  'M18 13 24 15 26 19 31 21 M15 16 10 17 7 22 2 23 M17 20 14 25 17 29',
  'M17 29 16 32 M10 17 8 14 4 12 0 13 M24 15 25 10 29 8 32 9 M14 25 9 26 6 31',
];
const hardCrackPaths = [crackPaths[0],
  'M18 13 24 15 26 19 31 21',
  'M15 16 10 17 7 22 2 23 M17 20 14 25 17 29',
  'M17 29 16 32 M24 15 25 10 29 8 32 9',
  'M10 17 8 14 4 12 0 13 M14 25 9 26 6 31',
];
let seed;

function random() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

function texture(draw, size = 16) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.NearestMipmapLinearFilter;
  return map;
}

function speckle(context, colors, size = 16, rows = size) {
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < size; x++) {
      context.fillStyle = colors[Math.floor(random() * colors.length)];
      context.fillRect(x, y, 1, 1);
    }
  }
}

const material = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.88 });
const color = (value) => new THREE.MeshStandardMaterial({ color: value, roughness: 0.75 });

function getMaterials() {
  const top = material(texture((c) => speckle(c, grass)));
  const ground = material(texture((c) => speckle(c, dirt)));
  const edge = material(texture((c) => {
    speckle(c, dirt);
    speckle(c, grass, 16, 3);
    for (let x = 0; x < 16; x++) {
      if (random() < 0.55) {
        c.fillStyle = grass[x % grass.length];
        c.fillRect(x, 3, 1, 1 + (random() > 0.7));
      }
    }
  }));
  return {
    grass: [edge, edge, top, ground, edge, edge],
    dirt: ground,
    stone: material(texture((c) => speckle(c, stone))),
    leaves: material(texture((c) => speckle(c, leaf))),
    wood: material(texture((c) => {
      for (let x = 0; x < 16; x++) {
        c.fillStyle = dirt[x % 4];
        c.fillRect(x, 0, 1, 16);
      }
    })),
    road: material(texture((c) => speckle(c, lane))),
    stripe: material(texture((c) => {
      speckle(c, lane);
      c.fillStyle = '#f2ebd4';
      c.fillRect(0, 6, 16, 4);
    })),
  };
}

const side = 11;
const roadZ = 6;
function height(x, z) {
  if (z >= 5 && z <= 7) return 1;
  if (z < -3) return 3 + (x < -3 || x > 6 ? 1 : 0);
  if (z >= 8) return 1;
  const rise = x + z < 1 ? 1 : 0;
  return 2 + rise;
}

function buildLand(scene, cube, materials) {
  const blocks = {};
  const add = (name, x, y, z) => (blocks[name] ??= []).push([x, y, z]);
  for (let x = -side; x < side; x++) {
    for (let z = -side; z < side; z++) {
      const h = height(x, z);
      const onRoad = Math.abs(z - roadZ) <= 1;
      const outside = x === -side || x === side - 1 || z === -side || z === side - 1;
      const neighbor = Math.min(height(x - 1, z), height(x + 1, z), height(x, z - 1), height(x, z + 1));
      for (let y = outside ? -5 : Math.min(h, neighbor + 1); y <= h; y++) {
        if (y === h) add(onRoad ? (z === roadZ && ((x % 4 + 4) % 4) < 2 ? 'stripe' : 'road') : 'grass', x, y, z);
        else add(y >= h - 2 ? 'dirt' : 'stone', x, y, z);
      }
    }
  }
  for (const [x, z, tall] of [[-8, -8, 4], [8, -8, 4], [-9, 0, 4]]) {
    const h = height(x, z);
    for (let y = 1; y <= tall; y++) add('wood', x, h + y, z);
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let dy = -1; dy <= 2; dy++) {
          if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 4 || (dy <= 0 && !dx && !dz)) continue;
          if (random() < 0.09) continue;
          add('leaves', x + dx, h + tall + dy, z + dz);
        }
      }
    }
  }
  const transform = new THREE.Matrix4();
  for (const [name, positions] of Object.entries(blocks)) {
    const mesh = new THREE.InstancedMesh(cube, materials[name], positions.length);
    positions.forEach(([x, y, z], i) => mesh.setMatrixAt(i, transform.makeTranslation(x, y, z)));
    mesh.castShadow = name === 'leaves' || name === 'wood' || name === 'grass';
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

// 島の形・道の高さ・模様を、広い世界でも同じものにする。
export function addIslandLand(scene, cube) {
  seed = 7;
  buildLand(scene, cube, getMaterials());
}

function addIslandBuildings(scene, cube, owned, active) {
  if (!owned.length && !active) return () => {};
  const map = texture((c) => speckle(c, ['#ffffff', '#ededed', '#f7f7f7', '#e4e4e4']));
  const mat = material(map);
  const tint = new THREE.Color();
  const stamp = new THREE.Object3D();
  function batch(buildings) {
    const blocks = buildings.flatMap(({ site, blocks }) => blocks.map((block) => ({ site, block })));
    if (!blocks.length) return () => {};
    const mesh = new THREE.InstancedMesh(cube, mat, blocks.length);
    function place(i, rise = 0) {
      const { site, block: [x, y, z, w, h, d, color] } = blocks[i];
      stamp.position.set(site[0] + x, site[1] + y + h / 2 + rise, site[2] + z);
      stamp.scale.set(w, h, d);
      stamp.updateMatrix();
      mesh.setMatrixAt(i, stamp.matrix);
      mesh.setColorAt(i, tint.set(color));
    }
    blocks.forEach((_, i) => place(i));
    mesh.castShadow = mesh.receiveShadow = true;
    // 成長中も、最初に計算した全体の範囲を使う。
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += .44;
    scene.add(mesh);
    let previous = 0;
    return (progress) => {
      const index = Math.min(blocks.length, Math.floor(progress * blocks.length));
      for (let i = previous; i < index; i++) place(i);
      if (index < blocks.length) place(index, .44 * (1 - progress * blocks.length + index) ** 2);
      mesh.count = Math.min(blocks.length, index + Number(progress * blocks.length > index));
      mesh.instanceMatrix.needsUpdate = true;
      previous = index;
    };
  }
  batch(islandBuildings.filter(({ id }) => owned.includes(id) && id !== active?.id));
  const place = batch(active ? [active] : []);
  place(0);
  return place;
}

function box(cube, group, mat, dimensions, position, shadow = true) {
  const mesh = new THREE.Mesh(cube, mat);
  mesh.scale.set(...dimensions);
  mesh.position.set(...position);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  group.add(mesh);
  return mesh;
}

function addScenery(scene, cube, stage) {
  const palettes = ['#808a78', '#9da58e', '#e6d0a4', '#b97853', '#575954', '#65a2ac', '#ead39e'];
  const [rock, peak, wall, roof, road, water, shore] = palettes.map(color);
  const put = (material, width, tall, depth, x, y, z) =>
    box(cube, scene, material, [width, tall, depth], [x, y + tall / 2, z]);
  if (stage === 2) {
    for (const [x, z] of [[-5, -6], [7, -1], [-2, 2], [3, -7]]) {
      const y = height(x, z) + 0.5;
      put(rock, 1.35, 0.65, 1.25, x, y, z);
      put(peak, 0.65, 0.37, 0.72, x + 0.4, y, z + 0.45);
    }
  }
  if (stage === 3 || stage === 4) {
    for (const x of [-6, 0, 6]) {
      const z = 3.8;
      const y = height(x, 4) + 0.5;
      put(road, 0.16, 1.4, 0.16, x, y, z);
      put(stage === 3 ? shore : roof, 0.74, 0.56, 0.16, x, y + 1.02, z);
    }
  }
  if (stage !== 5) return;
  const [mountain, sea, town, school] = destinations.map(({ stop }) => stop);
  const z = 1.8;
  put(rock, 4.5, 1.6, 3.4, mountain, 3.1, z);
  put(rock, 3.2, 1.6, 2.8, mountain - 0.35, 4.7, z - 0.25);
  put(peak, 1.7, 1.1, 1.65, mountain - 0.55, 6.3, z - 0.55);
  put(shore, 4.4, 0.32, 3.5, sea, 3.5, z);
  put(water, 3.75, 0.14, 2.84, sea, 3.82, z);
  put(wall, 1.1, 0.035, 0.16, sea - 0.55, 3.96, z + 0.5);
  for (const [dx, dz, tall] of [[-1.22, 0.35, 1.95], [0.08, -0.25, 3.2], [1.23, 0.32, 2.45]]) {
    put(dx === 0.08 ? water : wall, 1.08, tall, 1.65, town + dx, 2.55, z + dz);
    put(roof, 1.2, 0.25, 1.78, town + dx, 2.55 + tall, z + dz);
    for (let floor = 1; floor < tall; floor++) put(road, 0.5, 0.3, 0.05, town + dx, 2.7 + floor, z + dz + 0.84);
  }
  put(wall, 3.7, 1.65, 2.3, school, 2.5, z);
  put(roof, 4.05, 0.28, 2.6, school, 4.15, z);
  put(roof, 2.8, 0.32, 1.8, school, 4.43, z - 0.1);
  put(road, 0.62, 1.1, 0.07, school, 2.5, z + 1.18);
  for (const dx of [-1.25, 1.25]) put(water, 0.61, 0.63, 0.07, school + dx, 3.2, z + 1.18);
  put(road, 0.12, 1.04, 0.12, school, 4.75, z);
  put(shore, 0.75, 0.36, 0.12, school + 0.37, 5.37, z);
}

export function makeOre(cube, group, hard = false) {
  if (hard) seed = 413;
  const ore = new THREE.Group();
  group.add(ore);
  const maps = gemColors.map((gem, kind) => {
    const base = texture((c) => {
      speckle(c, stone, 32);
      for (let index = 0; index < 15; index++) {
        const x = 1 + Math.floor(random() * 28);
        const y = 1 + Math.floor(random() * 28);
        c.fillStyle = '#515755';
        c.fillRect(x - 1, y + 1, 4, 3);
        c.fillStyle = kind === 5 ? rainbowColors[index % rainbowColors.length] : gem;
        c.fillRect(x, y, 4, 3);
        c.fillStyle = '#fff5d7';
        c.fillRect(x, y, 2, 1);
      }
    }, 32);
    return new THREE.MeshStandardMaterial({ map: base, roughness: 0.72 });
  });
  const core = box(cube, ore, maps[0], [1, 1, 1], [0, 0, 0]);
  const paths = hard ? hardCrackPaths : crackPaths;
  const cracks = paths.map((_, stage) => new THREE.MeshBasicMaterial({
    map: texture((c) => {
      c.lineJoin = 'round';
      for (const path of paths.slice(0, stage + 1)) {
        const line = new Path2D(path);
        c.strokeStyle = '#a28d70';
        c.lineWidth = 2.9;
        c.stroke(line);
        c.strokeStyle = '#2e241c';
        c.lineWidth = 1.65;
        c.stroke(line);
      }
    }, 32),
    transparent: true,
    depthWrite: false,
  }));
  const lines = box(cube, ore, cracks[0], [1.004, 1.004, 1.004], [0, 0, 0], false);
  lines.visible = false;
  return { mesh: ore, core, maps, lines, cracks };
}

function makeClouds(scene, cube) {
  const clouds = new THREE.Group();
  const cloud = new THREE.MeshStandardMaterial({ color: '#fff6e2', roughness: 1, transparent: true, opacity: 0.9 });
  for (const [x, y, z] of [[-16, 7, -12], [-7, 11, -17], [9, 10, -14]]) {
    box(cube, clouds, cloud, [4.2, 0.64, 1.8], [x, y, z], false);
    box(cube, clouds, cloud, [2.15, 0.74, 2.1], [x - 0.2, y + 0.55, z], false);
  }
  scene.add(clouds);
  return clouds;
}

function makeSparks() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const c = canvas.getContext('2d');
  const gradient = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, '#fffef5');
  gradient.addColorStop(0.4, '#fff8ddbd');
  gradient.addColorStop(1, '#fff4d500');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 32, 32);
  const positions = [];
  for (let i = 0; i < 21; i++) {
    const angle = random() * 2 * Math.PI;
    const radius = 3.7 + random() * 0.85;
    positions.push(Math.cos(angle) * radius, (random() - 0.46) * 7, Math.sin(angle) * radius);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(canvas), size: 0.33, color: '#fff2cc',
    transparent: true, opacity: 0.67, depthWrite: false,
  }));
}

export function createWorld(container, {
  size, reducedMotion, onLost, stage, design, route, buildings = [], construction,
}) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0xefe4cf, 0);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#efe4cf', 91, 139);
  const camera = new THREE.PerspectiveCamera(22, 1, 0.5, 220);
  const islandCamera = new THREE.Vector3(44, 39, 58);
  const focus = new THREE.Vector3(0, 1, 0);
  if (stage === 2) camera.position.set(8, 59, 57);
  else if (stage === 5) camera.position.set(32, 43, 64);
  else camera.position.set(52, 43, 58);
  camera.lookAt(0, 1, stage === 2 ? -2.7 : 0);
  camera.updateMatrixWorld();
  scene.add(new THREE.HemisphereLight('#fff6e6', '#88745b', 1.35));
  const sun = new THREE.DirectionalLight(
    { 2: '#fff3dd', 3: '#ffe8c7', 4: '#fff1d6', 5: '#ffebcb' }[stage] ?? '#fff1d5', 2.8,
  );
  sun.position.set(-26, 38, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const shadow = sun.shadow.camera;
  shadow.left = shadow.bottom = -36;
  shadow.right = shadow.top = 36;
  shadow.far = 100;
  sun.shadow.normalBias = 0.04;
  sun.shadow.bias = -0.00025;
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.12 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -5.5;
  ground.receiveShadow = true;
  scene.add(ground);
  const cube = new THREE.BoxGeometry();
  addIslandLand(scene, cube);
  const placeBuilding = addIslandBuildings(scene, cube, buildings, construction);
  addScenery(scene, cube, stage);
  const clouds = makeClouds(scene, cube);
  const { group: car, light, poseWheels } = makeCarModel(design, cube);
  if (stage === 3) car.scale.setScalar(1.7);
  scene.add(car);
  const area = new THREE.Group();
  area.position.set(0.6, 0, -0.85);
  const width = { large: 7.85, medium: 7.2, small: 6.45 }[size];
  const ore = stage === 1 || stage === 2 ? makeOre(cube, area) : null;
  const spark = ore ? makeSparks() : null;
  if (ore) {
    ore.mesh.scale.setScalar(width);
    ore.mesh.rotation.y = 0.025;
    ore.mesh.position.y = height(1, -1) + 1.06 + width / 2;
    spark.position.copy(ore.mesh.position);
    area.add(spark);
    scene.add(area);
  }
  let frameId;
  let stopped = false;
  let shadowAt = -Infinity;
  let dirty = true;
  let lightLevel = 0;
  let oreKind = 0;
  let frameSum = 0;
  let frameCount = 0;
  let previousFrame;
  light.emissive.set('#f4cd84');
  light.emissiveIntensity = 0;

  const corner = new THREE.Vector3();
  const rect = new DOMRect();
  const carRect = new DOMRect();
  const point = new THREE.Vector3();
  const ray = new THREE.Vector3();
  let searchOre;

  function updateOreRect() {
    ore.mesh.updateWorldMatrix(true, false);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const x of [-0.5, 0.5]) {
      for (const y of [-0.5, 0.5]) {
        for (const z of [-0.5, 0.5]) {
          corner.set(x, y, z).applyMatrix4(ore.mesh.matrixWorld).project(camera);
          const screenX = (corner.x + 1) * innerWidth / 2;
          const screenY = (1 - corner.y) * innerHeight / 2;
          minX = Math.min(minX, screenX);
          maxX = Math.max(maxX, screenX);
          minY = Math.min(minY, screenY);
          maxY = Math.max(maxY, screenY);
        }
      }
    }
    rect.x = minX;
    rect.y = minY;
    rect.width = maxX - minX;
    rect.height = maxY - minY;
  }

  function placeSearchOre() {
    const { location, fraction } = searchOre;
    const shortSide = Math.min(innerWidth, innerHeight);
    const { x, y } = oreCenter(location);
    const goal = shortSide * fraction;
    point.set(x * 2 - 1, 1 - y * 2, 0).unproject(camera);
    ray.copy(point).sub(camera.position);
    // 段差をまたぐ場所でも、同じ段を基準に画面上の大きさをそろえる。
    const approximateWidth = 22 * fraction;
    const sampleHeight = 3 + approximateWidth / 2;
    point.copy(camera.position).addScaledVector(ray, (sampleHeight - camera.position.y) / ray.y);
    const elevation = height(Math.round(point.x), Math.round(point.z)) + 0.54;
    ore.mesh.scale.setScalar(approximateWidth);
    for (let iteration = 0; iteration < 4; iteration++) {
      const centerY = elevation + ore.mesh.scale.y / 2;
      area.position.copy(camera.position).addScaledVector(ray, (centerY - camera.position.y) / ray.y);
      updateOreRect();
      if (iteration < 3) ore.mesh.scale.multiplyScalar(goal / Math.min(rect.width, rect.height));
    }
    spark.position.copy(ore.mesh.position);
    spark.scale.setScalar(ore.mesh.scale.x / width);
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    const fov = stage === 2 ? 18.4 : 22;
    camera.fov = camera.aspect < 1.2 ? fov * (1.2 / camera.aspect) : fov;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    if (searchOre) placeSearchOre();
    else if (ore) updateOreRect();
    updateCarRect();
    dirty = true;
  }

  function updateCarRect() {
    if (stage !== 3) return;
    point.copy(car.position);
    point.y += 1.25 * car.scale.y;
    point.project(camera);
    const size = Math.min(innerWidth, innerHeight) * 0.25;
    carRect.x = (point.x + 1) * innerWidth / 2 - size / 2;
    carRect.y = (1 - point.y) * innerHeight / 2 - size / 2;
    carRect.width = carRect.height = size;
  }

  const start = performance.now();
  const sceneryMoves = !reducedMotion && stage >= 1 && stage <= 3;
  function render(now) {
    if (stopped) return;
    const delta = now - previousFrame;
    previousFrame = now;
    if (renderer.shadowMap.enabled && !document.hidden && delta > 0 && delta < 180) {
      frameSum += delta;
      if (++frameCount === 40) {
        if (frameSum / frameCount > 27) {
          renderer.shadowMap.enabled = false;
          dirty = true;
        }
        frameCount = frameSum = 0;
      }
    }
    const carMoves = (stage === 3 || stage === 5) && route.moving;
    const lightChanges = Math.abs(lightLevel - light.emissiveIntensity) > 0.005;
    if (sceneryMoves || dirty || carMoves || lightChanges) {
      const t = sceneryMoves ? (now - start) / 1000 : 0;
      const distance = islandLoopHalfLength * route.update(now);
      car.position.set(distance, 1.51, roadZ);
      poseWheels(route.travelled, car.scale.x);
      const turn = Math.PI * (route.direction === 1 ? 0 : 1);
      const difference = Math.atan2(Math.sin(turn - car.rotation.y), Math.cos(turn - car.rotation.y));
      car.rotation.y += difference * 0.12;
      updateCarRect();
      light.emissiveIntensity += (lightLevel - light.emissiveIntensity) * 0.16;
      clouds.position.x = Math.sin(t * 0.15) * 1.6;
      if (spark) spark.rotation.y = t * (oreKind === 5 ? .38 : .09);
      if (oreKind === 5) spark.material.color.setHSL((t * .055 + .08) % 1, .45, .75);
      if (dirty || ((sceneryMoves || carMoves) && now - shadowAt >= 70)) {
        renderer.shadowMap.needsUpdate = true;
        shadowAt = now;
      }
      renderer.render(scene, camera);
      dirty = false;
    }
    frameId = requestAnimationFrame(render);
  }

  function destroy() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frameId);
    removeEventListener('resize', resize);
    canvas.removeEventListener('webglcontextlost', lost);
    const geometries = new Set();
    const materials = new Set();
    scene.traverse((node) => {
      if (node.isInstancedMesh) node.dispose();
      if (node.geometry) geometries.add(node.geometry);
      for (const mat of [].concat(node.material ?? [])) materials.add(mat);
    });
    if (ore) for (const mat of [...ore.maps, ...ore.cracks]) materials.add(mat);
    geometries.forEach((geo) => geo.dispose());
    materials.forEach((mat) => {
      mat.map?.dispose();
      mat.dispose();
    });
    sun.shadow.map?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  function lost(event) {
    event.preventDefault();
    onLost();
  }

  container.replaceChildren(canvas);
  canvas.addEventListener('webglcontextlost', lost);
  resize();
  addEventListener('resize', resize);
  render(start);
  return {
    destroy,
    getRect: () => rect,
    getCarRect: () => carRect,
    setLights(on) {
      lightLevel = on ? 0.34 : 0;
      dirty = true;
    },
    placeOre(location, fraction) {
      searchOre = { location, fraction };
      ore.mesh.position.set(0, 0, 0);
      placeSearchOre();
      dirty = true;
    },
    setOre(index, visible) {
      if (!ore) return;
      ore.mesh.visible = spark.visible = visible;
      oreKind = index;
      spark.material.color.set('#fff1ca');
      if (visible) ore.core.material = ore.maps[index];
      dirty = true;
    },
    setConstruction(progress) {
      if (!construction) return;
      placeBuilding(progress);
      const t = reducedMotion ? 1 : Math.min(1, progress / .78);
      const blend = t * t * (3 - 2 * t);
      const [x, y, z] = construction.site;
      camera.position.copy(islandCamera).lerp(point.set(x + 20, y + 14, z + 31), blend);
      focus.set(x * blend, 1 + y * blend, z * blend);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      dirty = true;
    },
    setCrack(stage) {
      if (!ore) return;
      ore.lines.visible = stage > 0;
      if (stage) ore.lines.material = ore.cracks[stage - 1];
      dirty = true;
    },
  };
}
