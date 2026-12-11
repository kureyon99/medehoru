import * as THREE from 'three';
import { createChaseLand } from './chase-land.js';
import { createRoadCar } from './road-car.js';
import { gemColors } from './gems.js';
import { chaseCarScale } from './chase-course.js';

const tunnelCameraOffset = 32;

export function placeChaseCamera(camera, { x, z }, tunnel, side) {
  const y = tunnel ? 8.1 : 12.7;
  const pull = tunnel ? tunnelCameraOffset / Math.hypot(side, y - 1.65, 18.6) : 0;
  camera.position.set(x - side * (1 + pull), y + (y - 1.65) * pull, z + 13.8 + 18.6 * pull);
  camera.lookAt(x, 1.65, z - 4.8);
}

function rivalCar(scene, { opponent: design, index, kind }) {
  const cart = design.shape === 'cart';
  const body = createRoadCar(scene, cart ? { ...design, shape: 'truck' } : design, chaseCarScale);
  const resources = new Set();
  function add(geometry, color, x, y, z) {
    const material = new THREE.MeshStandardMaterial({ color, roughness: .68 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    body.group.add(mesh);
    resources.add(geometry);
    resources.add(material);
    return mesh;
  }
  function block(w, h, d, color, x, y, z) {
    return add(new THREE.BoxGeometry(w, h, d), color, x, y, z);
  }

  if (cart) {
    // 車輪と車体下の影を共通で使い、上はトロッコの荷台に組み替える。
    for (const part of body.group.children) {
      if (part.isMesh && part.position.y > .04) part.visible = false;
    }
    block(3.82, .36, 1.9, '#6c5640', 0, .57, 0);
    block(3.62, .42, 1.84, '#cc9b43', 0, .86, 0);
    for (const side of [-1, 1]) {
      block(3.95, .56, .17, '#c39442', 0, 1.17, side * .96);
      block(4.02, .10, .23, '#eed081', 0, 1.5, side * .96);
      block(.21, .57, 1.77, '#d9ae58', side * 1.9, 1.17, 0);
      for (const x of [-1.28, 0, 1.28]) block(.22, .49, .07, '#846139', x, 1.17, side * 1.07);
    }
  }
  const bed = index === 1 ? 2.58 : 1.42;
  const at = index === 1 ? -.7 : -1.02;
  block(index === 1 ? 1.65 : 1.40, .17, 1.18, '#ac8055', at, bed, 0);
  const load = add(new THREE.OctahedronGeometry(index === 2 ? .68 : .62), gemColors[kind], at, bed + .53, 0);
  load.scale.set(1, .79, 1);
  load.rotation.y = .31;
  const buddy = add(new THREE.OctahedronGeometry(.31), index === 2 ? '#e4bd80' : '#db886c', at + .54, bed + .28, .26);
  const halo = new THREE.Mesh(new THREE.RingGeometry(2.43, 2.87, 48),
    new THREE.MeshBasicMaterial({ color: '#f2a93b', transparent: true, depthWrite: false, toneMapped: false }));
  halo.position.y = .048;
  halo.scale.set(1.13, .72, 1);
  halo.rotation.x = -Math.PI / 2;
  body.group.add(halo);
  resources.add(halo.geometry);
  resources.add(halo.material);
  return {
    ...body, halo, load, buddy,
    dispose() {
      body.dispose();
      resources.forEach((item) => item.dispose());
    },
  };
}

export function createChaseWorld(container, { design, size, onLost }) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const land = createChaseLand(scene, renderer);
  const fogNear = scene.fog.near, fogFar = scene.fog.far;
  const player = createRoadCar(scene, design, chaseCarScale);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .5, 92);
  const scratch = new THREE.Vector3();
  const middlePose = {}, playerPose = {}, rivalPose = {}, exitPose = {};
  const wind = new THREE.Group();
  const strip = new THREE.PlaneGeometry(1, .16);
  const windPaint = new THREE.MeshBasicMaterial({ color: '#fff1ce', transparent: true, depthWrite: false, toneMapped: false });
  for (let i = 0; i < 4; i++) {
    const line = new THREE.Mesh(strip, windPaint);
    line.rotation.x = -Math.PI / 2;
    wind.add(line);
  }
  player.group.add(wind);

  let state, rival, rect, anchors, side = 9.5;
  function screen(x, y, z) {
    const point = scratch.set(x, y, z).project(camera);
    return { x: (point.x + 1) * innerWidth / 2, y: (1 - point.y) * innerHeight / 2 };
  }

  function place(car, { x, z, heading, curvature }, distance, speed) {
    car.group.position.set(x, .025, z);
    car.pose(heading, distance, curvature, speed);
  }

  function render(next) {
    const courseChanged = next.course !== state?.course;
    if (courseChanged) {
      rival?.dispose();
      rival = rivalCar(scene, next.course);
    }
    state = next;
    if (courseChanged) frameCourse();
    const { course, phase, focus, gift, watching, energy } = state;
    const passage = course.tunnel;
    // トンネルの道は初めから少し先を映し、出口が出るときも視点を切り替えない。
    const framing = passage ? 6 : 0;
    land.update(course, focus + framing, performance.now());
    const middle = course.position(focus + framing, middlePose);
    const own = course.position(state.player, playerPose);
    const front = course.position(state.front, rivalPose);
    const opening = passage && course.position(passage.exit + 1.3, exitPose);
    // 常に同じ角度で追走し、横風のような揺れやカメラの回転を加えない。
    placeChaseCamera(camera, middle, passage, side);
    camera.updateMatrixWorld();
    place(player, own, state.player, state.playerSpeed);
    place(rival, front, state.front, state.frontSpeed);

    const lookingAtExit = phase === 'lookout';
    rival.group.visible = !lookingAtExit;
    rival.halo.visible = watching;
    rival.halo.material.opacity = .69 + energy * .27;
    rival.load.visible = gift < .18;
    rival.buddy.visible = gift < .28;
    wind.visible = watching;
    windPaint.opacity = .62 + energy * .30;
    wind.children.forEach((line, i) => {
      const trail = (state.player * .56 + i * .27) % 1;
      line.position.set(-3.25 - trail * 2.2, .09, (i % 2 ? 1 : -1) * (1.06 + Math.floor(i / 2) * .46));
      line.scale.x = .9 + .85 * (1 - trail);
    });

    const exit = opening ? screen(opening.x - .50, 1.65, opening.z) : null;
    const target = lookingAtExit ? exit : screen(front.x, 1.46, front.z);
    anchors = { target, player: screen(own.x, 2.6, own.z), rival: screen(front.x, 3, front.z) };
    const span = Math.min(innerWidth, innerHeight) * ({ small: .25, medium: .27, large: .29 }[size] ?? .27);
    rect = new DOMRect(target.x - span / 2, target.y - span / 2, span, span);
    renderer.render(scene, camera);
  }

  function frameCourse() {
    const aspect = innerWidth / innerHeight;
    const tunnel = state?.course.tunnel;
    const halfHeight = tunnel ? Math.max(17, 11.5 / aspect) : Math.max(13.4, 10 / aspect);
    const vertical = tunnel ? 1.05 : .96;
    const offset = tunnel ? tunnelCameraOffset : 0;
    side = aspect < 1 ? (tunnel ? 4.4 : 6.2) : 9.5;
    camera.far = 92 + offset;
    scene.fog.near = fogNear + offset;
    scene.fog.far = fogFar + offset;
    camera.left = -(camera.right = halfHeight * aspect);
    camera.top = halfHeight * vertical;
    camera.bottom = halfHeight * (vertical - 2);
    camera.updateProjectionMatrix();
  }

  function resize() {
    frameCourse();
    renderer.setSize(innerWidth, innerHeight);
    if (state) render(state);
  }

  function lost(event) { event.preventDefault(); onLost(); }
  container.replaceChildren(canvas);
  canvas.addEventListener('webglcontextlost', lost);
  addEventListener('resize', resize);
  resize();
  return {
    render, getRect: () => rect, getAnchors: () => anchors,
    destroy() {
      removeEventListener('resize', resize);
      canvas.removeEventListener('webglcontextlost', lost);
      player.dispose();
      rival?.dispose();
      land.dispose();
      strip.dispose();
      windPaint.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
