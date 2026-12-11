import { createBigWorld, getBigWorldPath, getBigWorldPathLength, sampleBigWorldPath } from './bigworld.js';
import { createJourneyCamera } from './journey-camera.js';
import { createRoadCar } from './road-car.js';
import { createRoadPath, cruise, cruiseRate, parkingTurn, planRoadHeading, planRoadSpeed } from './road-motion.js';

const coast = 'sea';
const end = getBigWorldPathLength(coast) - 0.75;
const legSeconds = 13.95;
const turnSeconds = 4.4;
const turnRadius = 0.68;
export const trialCarScale = 0.42;
export const driveSeconds = 2 * legSeconds + turnSeconds;
export const trialRoute = { duration: driveSeconds, turnTime: 0 };

const terminal = sampleBigWorldPath(coast, end);
const points = getBigWorldPath(coast).slice(0, -1).concat(terminal);
const outbound = createRoadPath(points, { width: 6.1, endLane: -turnRadius, laneLength: 5 });
const inbound = createRoadPath(points.slice().reverse(), { width: 6.1, startLane: -turnRadius, laneLength: 5 });
const timing = { cruiseSpeed: 8.7, turnRate: 1.5, acceleration: 5, duration: legSeconds };
const outboundMotion = planRoadSpeed(outbound, timing);
const inboundMotion = planRoadSpeed(inbound, timing);
const terminalHeading = outbound.sample(outbound.length, {}).heading;

// Round the block-road corners within the pavement. Near the lighthouse, the
// two lanes join through a short U-turn and share the same road back to the island.
export function drivePosition(seconds, out = {}) {
  if (seconds < legSeconds) {
    const distance = outboundMotion.distanceAt(seconds, out);
    out.distance = distance;
    return outbound.sample(distance, out);
  }
  const turnLength = Math.PI * turnRadius;
  if (seconds < legSeconds + turnSeconds) {
    const progress = (seconds - legSeconds) / turnSeconds;
    const turn = cruise(progress, .24);
    out.distance = outbound.length + turn * turnLength;
    out.speed = turnLength / turnSeconds * cruiseRate(progress, .24);
    return parkingTurn(terminal, terminalHeading, turnRadius, turn, 1, out);
  }
  const distance = inboundMotion.distanceAt(seconds - legSeconds - turnSeconds, out);
  out.distance = outbound.length + turnLength + distance;
  return inbound.sample(distance, out);
}

const headingAt = planRoadHeading(driveSeconds, drivePosition);
export function trialPose(seconds, out = {}) {
  drivePosition(seconds, out);
  out.heading = headingAt(seconds);
  return out;
}

export function createTestDrive(renderer, design, reducedMotion, buildings) {
  const world = createBigWorld(renderer, { coastOnly: true, buildings });
  if (!reducedMotion) {
    world.scene.fog.near = 34;
    world.scene.fog.far = 87;
  }
  const car = createRoadCar(world.scene, design, trialCarScale);

  const cam = createJourneyCamera(world.ground.blocksSight, reducedMotion);
  cam.planDrive(trialRoute, drivePosition, true);
  function render(seconds, now) {
    const location = car.group.position;
    trialPose(seconds, location);
    car.pose(location.heading, location.distance, location.curvature, location.speed);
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
