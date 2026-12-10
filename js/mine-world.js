import * as THREE from 'three';
import { rainbowColors } from './gems.js';
import { mineBlocks, mineSize, mineStep, mineX, strata } from './mine-layout.js';
import { makeOre } from './world.js';

function speckle() {
  const pixels = new Uint8Array(16 * 16 * 4);
  for (let i = 0; i < 256; i++) {
    const value = 218 + (i * 43 + Math.floor(i / 16) * 61) % 38;
    pixels.set([value, value, value, 255], i * 4);
  }
  const map = new THREE.DataTexture(pixels, 16, 16);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.NearestMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

function makeChest(scene, cube) {
  const base = new THREE.Group();
  const lid = new THREE.Group();
  base.position.set(mineX(4), -4 * mineStep - 2.59, 3.05);
  lid.position.set(0, 1.71, -1.42);
  scene.add(base);
  base.add(lid);
  const paints = new Map();
  function box(group, color, x, y, z, w, h, d) {
    if (!paints.has(color)) paints.set(color, new THREE.MeshStandardMaterial({ color, roughness: .59 }));
    const mesh = new THREE.Mesh(cube, paints.get(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  box(base, '#533d32', 0, .19, 0, 4.56, .38, 2.98);
  box(base, '#9c6441', 0, .94, -1.31, 4.46, 1.46, .3);
  box(base, '#b47a46', 0, .94, 1.31, 4.46, 1.46, .3);
  for (const x of [-2.08, 2.08]) box(base, '#8a5738', x, .94, 0, .3, 1.46, 2.47);
  for (const y of [.65, 1.11, 1.58]) box(base, '#c68b50', 0, y, 1.47, 4.4, .08, .04);
  box(lid, '#aa703e', 0, .27, 1.42, 4.6, .54, 3);
  box(lid, '#cb9153', 0, .65, 1.42, 4.3, .28, 2.54);
  box(lid, '#d5a267', 0, .84, 1.42, 4.04, .13, 1.92);
  for (const x of [-1.57, 1.57]) {
    box(base, '#e5b870', x, .94, 1.51, .22, 1.53, .1);
    box(lid, '#f0bf72', x, .89, 1.42, .23, .11, 1.94);
    box(lid, '#dcaa62', x, .37, 2.91, .23, .68, .12);
  }
  box(lid, '#e6b768', 0, .04, 2.97, .62, .66, .14);
  box(lid, '#795338', 0, .01, 3.05, .13, .22, .025);
  const geometry = new THREE.OctahedronGeometry(.9);
  const jewel = new THREE.Mesh(geometry, rainbowColors.map((color) => new THREE.MeshStandardMaterial({
    color, roughness: .42, emissive: color, emissiveIntensity: .14,
  })));
  for (let i = 0; i < 8; i++) geometry.addGroup(i * 3, 3, i % rainbowColors.length);
  jewel.scale.set(1.12, 1.2, .78);
  base.add(jewel);
  return {
    base,
    open(progress) {
      lid.rotation.x = -1.69 * progress;
      jewel.visible = progress > .25;
      jewel.position.set(0, .45 + 2.88 * progress, .27);
      jewel.rotation.y = .25 + progress * .65;
    },
  };
}

export function createMineWorld(container, { size, buildings, onLost }) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog('#efe4cf', 29, 51);
  scene.add(new THREE.HemisphereLight('#ffefdf', '#af9c85', 2));
  const sun = new THREE.DirectionalLight('#fff2d5', 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = .033;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: .5, far: 46 });
  scene.add(sun, sun.target);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .5, 60);
  const cube = new THREE.BoxGeometry();
  const surface = new THREE.MeshStandardMaterial({ map: speckle(), roughness: .92 });
  const inlay = new THREE.MeshStandardMaterial({ roughness: .64, emissive: '#c5c096', emissiveIntensity: .24 });
  const batches = [[], []];
  mineBlocks((x, y, z, w, h, d, tint, luminous) => batches[Number(Boolean(luminous))].push([x, y, z, w, h, d, tint]), buildings);
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  for (const [i, blocks] of batches.entries()) {
    const terrain = new THREE.InstancedMesh(cube, i ? inlay : surface, blocks.length);
    blocks.forEach(([x, y, z, w, h, d, color], index) => {
      matrix.makeScale(w, h, d).setPosition(x, y, z);
      terrain.setMatrixAt(index, matrix);
      terrain.setColorAt(index, tint.set(color));
    });
    terrain.receiveShadow = terrain.castShadow = !i;
    scene.add(terrain);
  }
  const ore = makeOre(cube, scene, true);
  ore.mesh.scale.setScalar(mineSize[size]);
  const chest = makeChest(scene, cube);
  const point = new THREE.Vector3();
  const color = new THREE.Color();
  let state;
  let shadowDepth = -1;
  let shadowPose = '';
  let previousFrame;
  let frameSum = 0;
  let frameCount = 0;

  function render(next) {
    state = next;
    const { depth, layer, kind, oreVisible, crack, opening } = state;
    const index = Math.min(3, Math.floor(depth));
    const fraction = depth - index;
    scene.background.set(strata[index].sky).lerp(color.set(strata[index + 1].sky), fraction);
    scene.fog.color.copy(scene.background);
    sun.color.set(strata[index].light).lerp(color.set(strata[index + 1].light), fraction);
    sun.intensity = 2.2 - .16 * depth;
    const y = -depth * mineStep + Math.max(0, 1 - depth) * .85;
    camera.position.set(6.4, y + 7.55, 24.6);
    camera.lookAt(0, y + .45, 3.05);
    camera.updateMatrixWorld();
    ore.mesh.position.set(mineX(layer), -layer * mineStep - 2.56 + mineSize[size] / 2, 3.05);
    ore.mesh.visible = oreVisible && layer < 4;
    ore.core.material = ore.maps[kind];
    ore.lines.visible = crack > 0;
    if (crack) ore.lines.material = ore.cracks[crack - 1];
    chest.open(opening);
    const pose = `${layer}:${ore.mesh.visible}:${Math.floor(opening * 12)}`;
    const shadowSpacing = sun.shadow.mapSize.x === 1024 ? .32 : .61;
    if (shadowPose !== pose || Math.abs(shadowDepth - depth) >= shadowSpacing) {
      shadowPose = pose;
      shadowDepth = depth;
      sun.position.set(-8, y + 13, 10);
      sun.target.position.set(0, y - .5, 1.8);
      renderer.shadowMap.needsUpdate = true;
    }
    const now = performance.now();
    const delta = now - previousFrame;
    previousFrame = now;
    if (sun.shadow.mapSize.x > 512 && delta > 6 && delta < 150) {
      frameSum += delta;
      if (++frameCount === 26) {
        if (frameSum / frameCount > 27) {
          sun.shadow.map?.dispose();
          sun.shadow.map = null;
          sun.shadow.mapSize.set(512, 512);
          renderer.shadowMap.needsUpdate = true;
        }
        frameSum = frameCount = 0;
      }
    }
    renderer.render(scene, camera);
  }

  function getRect() {
    const center = state.layer < 4 ? ore.mesh.position : point.set(mineX(4), -4 * mineStep - .97, 3.05);
    point.copy(center).project(camera);
    const span = Math.min(innerWidth, innerHeight) * (state.layer === 4 ? .34 : .36 * mineSize[size] / 4.85);
    return new DOMRect((point.x + 1) * innerWidth / 2 - span / 2, (1 - point.y) * innerHeight / 2 - span / 2, span, span);
  }

  function resize() {
    const short = Math.min(innerWidth, innerHeight);
    camera.left = -(camera.right = 7.9 * innerWidth / short);
    camera.bottom = -(camera.top = 7.9 * innerHeight / short);
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    if (state) render(state);
  }
  function lost(event) { event.preventDefault(); onLost(); }
  container.replaceChildren(canvas);
  canvas.addEventListener('webglcontextlost', lost);
  addEventListener('resize', resize);
  resize();
  return {
    render, getRect,
    destroy() {
      removeEventListener('resize', resize);
      canvas.removeEventListener('webglcontextlost', lost);
      const materials = new Set([...ore.maps, ...ore.cracks]);
      scene.traverse((mesh) => {
        if (mesh.isInstancedMesh) mesh.dispose();
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) for (const material of [].concat(mesh.material)) materials.add(material);
      });
      for (const material of materials) { material.map?.dispose(); material.dispose(); }
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
