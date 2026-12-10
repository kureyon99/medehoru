import * as THREE from 'three';
import { createBigWorld, getBigWorldPathLength, sampleBigWorldPath } from './bigworld.js';
import { makeCarModel } from './car-model.js';

const coast = 'sea';
const end = getBigWorldPathLength(coast) - 0.75;
const legSeconds = 12.8;
const turnSeconds = 4.4;
const turnRadius = 0.68;
const carScale = 0.42;
export const driveSeconds = 2 * legSeconds + turnSeconds;

// Ease only departure and braking, with a steady speed over the rest of each leg.
function steady(fraction, easing = 0.09) {
  const t = THREE.MathUtils.clamp(fraction, 0, 1);
  if (t < easing) return t * t / (2 * easing * (1 - easing));
  if (t > 1 - easing) return 1 - steady(1 - t, easing);
  return (t - easing / 2) / (1 - easing);
}

const point = {};
const before = {};
const after = {};
const terminal = sampleBigWorldPath(coast, end);
const previousTerminal = sampleBigWorldPath(coast, end - 1);
const fx = terminal.x - previousTerminal.x;
const fz = terminal.z - previousTerminal.z;

// Round the block-road corners within the pavement. Near the lighthouse, the
// two lanes join through a short U-turn and share the same road back to the island.
export function drivePosition(seconds, out = {}) {
  if (seconds > legSeconds && seconds < legSeconds + turnSeconds) {
    const angle = Math.PI * steady((seconds - legSeconds) / turnSeconds, 0.16);
    const along = Math.sin(angle) * turnRadius;
    const side = -Math.cos(angle) * turnRadius;
    out.x = terminal.x + fx * along - fz * side;
    out.y = terminal.y;
    out.z = terminal.z + fz * along + fx * side;
    return out;
  }
  const returning = seconds >= legSeconds + turnSeconds;
  const fraction = returning ? (driveSeconds - seconds) / legSeconds : seconds / legSeconds;
  const distance = end * steady(fraction);
  const rounding = Math.min(0.86, distance, end - distance);
  sampleBigWorldPath(coast, distance, point);
  sampleBigWorldPath(coast, distance - rounding, before);
  sampleBigWorldPath(coast, distance + rounding, after);
  const side = (returning ? 1 : -1) * turnRadius * THREE.MathUtils.smoothstep(distance, end - 5, end - 0.9);
  out.x = (2 * point.x + before.x + after.x) / 4 - fz * side;
  out.y = point.y;
  out.z = (2 * point.z + before.z + after.z) / 4 + fx * side;
  return out;
}

export function createTestDrive(renderer, design, reducedMotion) {
  const world = createBigWorld(renderer, { coastOnly: true });
  if (!reducedMotion) {
    world.scene.fog.near = 34;
    world.scene.fog.far = 87;
  }
  const cube = new THREE.BoxGeometry();
  const car = makeCarModel(design, cube);
  car.group.scale.setScalar(carScale);
  // Keep the terrain's sun shadow cached. The car gets a soft moving contact shadow.
  car.group.traverse((part) => { part.castShadow = false; });
  world.scene.add(car.group);
  const shadowPicture = document.createElement('canvas');
  shadowPicture.width = shadowPicture.height = 64;
  const ctx = shadowPicture.getContext('2d');
  const shade = ctx.createRadialGradient(32, 32, 5, 32, 32, 32);
  shade.addColorStop(0, '#32271c9c');
  shade.addColorStop(0.63, '#32271c50');
  shade.addColorStop(1, '#32271c00');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 64, 64);
  const shadowTexture = new THREE.CanvasTexture(shadowPicture);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.44), new THREE.MeshBasicMaterial({
    map: shadowTexture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  car.group.add(shadow);
  shadow.scale.setScalar(1 / carScale);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.25, reducedMotion ? 170 : 92);
  const a = {};
  const b = {};
  function heading(seconds, window) {
    drivePosition(Math.max(0, seconds - window), a);
    drivePosition(Math.min(driveSeconds, seconds + window), b);
    return Math.atan2(b.z - a.z, b.x - a.x);
  }
  function followHeading(seconds) {
    const center = heading(seconds, 0.85);
    let angle = center;
    for (const offset of [-0.65, -0.33, 0.33, 0.65]) {
      const near = THREE.MathUtils.clamp(seconds + offset, 0, driveSeconds);
      const difference = heading(near, 0.85) - center;
      angle += Math.atan2(Math.sin(difference), Math.cos(difference)) / 5;
    }
    // Frame the lighthouse with one steady sweep as the car turns below it.
    const sweep = Math.PI * (1 + steady((seconds - 11.3) / 7.5, 0.16));
    const amount = THREE.MathUtils.smoothstep(seconds, 10.7, 11.75)
      * (1 - THREE.MathUtils.smoothstep(seconds, 18.4, 19.15));
    const difference = sweep - angle;
    angle += amount * Math.atan2(Math.sin(difference), Math.cos(difference));
    const bridge = -Math.PI / 2 * (1 - steady((seconds - 24.05) / 3.3, 0.22));
    const bridgeAmount = THREE.MathUtils.smoothstep(seconds, 23.6, 24.6)
      * (1 - THREE.MathUtils.smoothstep(seconds, 26.85, 27.5));
    const bridgeDifference = bridge - angle;
    return angle + bridgeAmount * Math.atan2(Math.sin(bridgeDifference), Math.cos(bridgeDifference));
  }
  let previousDistance = 0;
  let previousSeconds;
  const last = new THREE.Vector3();
  function render(seconds, now) {
    const location = car.group.position;
    drivePosition(seconds, location);
    if (previousSeconds !== undefined && seconds >= previousSeconds) previousDistance += last.distanceTo(location);
    previousSeconds = seconds;
    last.copy(location);
    for (const wheel of car.wheels) wheel.rotation.z = -previousDistance / (car.radius * carScale);
    car.group.rotation.y = -heading(seconds, 0.23);
    if (reducedMotion) {
      camera.position.set(-9, 79, 59);
      camera.lookAt(-21, 0, 14);
    } else {
      const forward = followHeading(seconds);
      const x = Math.cos(forward);
      const z = Math.sin(forward);
      // Lift over the ridge at the bridge approach, keeping the car in view.
      const bridge = THREE.MathUtils.smoothstep(seconds, 23, 25.1)
        * (1 - THREE.MathUtils.smoothstep(seconds, 26.65, 29.3));
      const shoulder = 1.8 - 4.5 * THREE.MathUtils.smoothstep(seconds, 22, 24.2);
      camera.position.set(location.x - 6.8 * x + shoulder * z + 1.4 * bridge,
        location.y + 4.15 + 2.5 * bridge, location.z - 6.8 * z - shoulder * x);
      camera.lookAt(location.x + 2.0 * x, location.y + 0.55, location.z + 2.0 * z);
    }
    world.update(reducedMotion ? 0 : seconds);
    world.render(camera, now);
  }
  return {
    render,
    resize(aspect) {
      camera.aspect = aspect;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(38 * Math.PI / 360) * Math.max(1, 0.9 / aspect)));
      camera.updateProjectionMatrix();
    },
    dispose() {
      world.scene.remove(car.group);
      car.dispose();
      cube.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
      shadowTexture.dispose();
      world.dispose();
    },
  };
}
