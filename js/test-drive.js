import * as THREE from 'three';
import { createBigWorld, getBigWorldPathLength, sampleBigWorldPath } from './bigworld.js';
import { createJourneyCamera } from './journey-camera.js';
import { createRoadCar } from './road-car.js';

const coast = 'sea';
const end = getBigWorldPathLength(coast) - 0.75;
const legSeconds = 12.8;
const turnSeconds = 4.4;
const turnRadius = 0.68;
const carScale = 0.42;
export const driveSeconds = 2 * legSeconds + turnSeconds;
export const trialRoute = { duration: driveSeconds, turnTime: 0 };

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

export function createTestDrive(renderer, design, reducedMotion, buildings) {
  const world = createBigWorld(renderer, { coastOnly: true, buildings });
  if (!reducedMotion) {
    world.scene.fog.near = 34;
    world.scene.fog.far = 87;
  }
  const car = createRoadCar(world.scene, design, carScale);

  const cam = createJourneyCamera(world.ground.blocksSight, reducedMotion);
  cam.planDrive(trialRoute, drivePosition, true);
  const a = {};
  const b = {};
  function heading(seconds, window) {
    drivePosition(Math.max(0, seconds - window), a);
    drivePosition(Math.min(driveSeconds, seconds + window), b);
    return Math.atan2(b.z - a.z, b.x - a.x);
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
    car.pose(heading(seconds, 0.23), previousDistance);
    cam.update({ seconds, location, route: trialRoute, mode: 'trial' });
    world.update(reducedMotion ? 0 : seconds);
    world.render(cam.camera, now);
  }
  return {
    render,
    resize: cam.resize,
    dispose() {
      car.dispose();
      world.dispose();
    },
  };
}
