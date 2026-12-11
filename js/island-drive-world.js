import * as THREE from 'three';
import { createBigWorld } from './bigworld.js';
import { islandCarScale, islandDriveCamera, islandDriveFov } from './island-drive-route.js';
import { createRoadCar } from './road-car.js';

export function createIslandDriveWorld(container, { buildings, design, seat, reducedMotion, onLost }) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const model = createBigWorld(renderer, { drive: true, buildings: buildings.map(({ id }) => id) });
  const car = seat ? null : createRoadCar(model.scene, design, islandCarScale);
  const camera = new THREE.PerspectiveCamera(59, 1, .12, 82);
  let state;

  const prizeShape = new THREE.OctahedronGeometry(.62);
  const prizePaint = new THREE.MeshStandardMaterial({ color: '#55aeba', roughness: .37, flatShading: true });
  const prize = new THREE.Mesh(prizeShape, prizePaint);
  prize.position.set(-4.25, 3.24, 6);
  prize.scale.set(.78, 1.2, .78);
  model.scene.add(prize);
  const grainShape = new THREE.BoxGeometry(.095, .095, .095);
  const grainPaint = new THREE.MeshBasicMaterial({ color: '#e9c27e', transparent: true, opacity: 0, depthWrite: false });
  const grains = new THREE.InstancedMesh(grainShape, grainPaint, 18);
  const stamp = new THREE.Object3D();
  model.scene.add(grains);
  grains.frustumCulled = false;

  function render(next, now = performance.now()) {
    state = next;
    const { x, z, heading, travelled, celebration } = state;
    const { eye, look } = islandDriveCamera(state, seat, design.shape);
    camera.position.set(...eye);
    camera.lookAt(...look);
    if (car) {
      car.group.position.set(x, 1.516, z);
      car.pose(heading, travelled, state.curvature, state.speed);
    }
    prize.visible = celebration !== undefined;
    const rise = celebration ?? 0;
    prize.rotation.y = .35 + (reducedMotion ? 0 : rise * .27);
    prize.position.y = 3.24 + (reducedMotion ? 0 : .28 * Math.sin(Math.PI * rise / 4));
    grains.visible = prize.visible && !reducedMotion && rise > 0 && rise < 4;
    if (grains.visible) {
      grainPaint.opacity = .65 * Math.sin(Math.PI * rise / 4);
      for (let i = 0; i < grains.count; i++) {
        const bearing = i * 2.4;
        const radius = .54 + (i % 4) * .24 + rise * .11;
        stamp.position.set(-4.25 + Math.cos(bearing) * radius, 1.9 + rise * (.32 + i % 5 * .09), 6 + Math.sin(bearing) * radius);
        stamp.rotation.set(i, i * 1.3 + rise * .34, 0);
        stamp.updateMatrix();
        grains.setMatrixAt(i, stamp.matrix);
      }
      grains.instanceMatrix.needsUpdate = true;
    }
    if (!reducedMotion) model.update(now / 1000);
    model.render(camera, now);
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    // 縦画面でも道の左右を見渡せるようにする。
    camera.fov = islandDriveFov(camera.aspect, seat);
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
    if (state) render(state);
  }
  function lost(event) { event.preventDefault(); onLost(); }
  container.replaceChildren(canvas);
  canvas.addEventListener('webglcontextlost', lost);
  addEventListener('resize', resize);
  resize();
  return {
    render,
    destroy() {
      removeEventListener('resize', resize);
      canvas.removeEventListener('webglcontextlost', lost);
      car?.dispose();
      model.dispose();
      renderer.dispose();
      if (!context.isContextLost()) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
