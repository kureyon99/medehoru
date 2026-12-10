import * as THREE from 'three';
import { createBigWorld } from './bigworld.js';
import { chaseComposition } from './chase-course.js';
import { createRoadCar } from './road-car.js';

export function createChaseWorld(container, { buildings, design, onLost }) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const model = createBigWorld(renderer, { buildings: buildings.map(({ id }) => id), coastOnly: true, chase: true });
  const car = createRoadCar(model.scene, design, .94);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .5, 80);
  const subject = new THREE.Vector3();
  const rect = new DOMRect();
  let state;

  function render(next) {
    state = next;
    const view = chaseComposition(state);
    const { car: { x, y, z }, focus, lookout, hidden } = view;
    camera.position.set(focus.x + view.cameraSide, 20.2, focus.z + 19);
    camera.lookAt(focus.x, 2.1, focus.z);
    camera.updateMatrixWorld();
    car.group.position.set(x, y + .025, z);
    car.group.visible = !hidden;
    car.pose(view.heading, state.distance);
    const exit = state.phase === 'lookout';
    if (exit) subject.set(lookout.x, 3.1, lookout.z);
    else subject.set(x, y + 1.22, z);
    subject.project(camera);
    const span = Math.min(innerWidth, innerHeight) * (exit ? .28 : .25);
    rect.x = (subject.x + 1) * innerWidth / 2 - span / 2;
    rect.y = (1 - subject.y) * innerHeight / 2 - span / 2;
    rect.width = rect.height = span;
    model.render(camera);
  }

  function resize() {
    const short = Math.min(innerWidth, innerHeight);
    camera.left = -(camera.right = 8.7 * innerWidth / short);
    camera.bottom = -(camera.top = 8.7 * innerHeight / short);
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
    render,
    getRect: () => rect,
    destroy() {
      removeEventListener('resize', resize);
      canvas.removeEventListener('webglcontextlost', lost);
      car.dispose();
      model.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
