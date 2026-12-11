import { getBigWorldJourney } from './bigworld.js';
import { angleDelta, createRoadPath, cruise, cruiseRate, parkingTurn, planRoadHeading, planRoadSpeed } from './road-motion.js';

export const islandStop = { id: 'island', label: 'しま', symbol: 'home' };
export const arrivalSeconds = 10;
export const islandArrivalSeconds = 6.5;
export const journeyCarScale = .38;
const parkingRadius = 0.52;
const clamp = (t, min, max) => Math.max(min, Math.min(t, max));

export function fade(t) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}

export function createJourneyRoute(from, to, islandHeading = Math.PI) {
  const points = getBigWorldJourney(from, to);
  const first = points[0];
  const forward = Math.atan2(points[1].z - first.z, points[1].x - first.x);
  const islandTurn = from === 'island' && Math.abs(angleDelta(islandHeading, forward)) > Math.PI / 2;
  const radius = islandTurn ? .42 : parkingRadius;
  const turning = from !== 'island' || islandTurn ? Math.PI * radius : 0;
  const turnCenter = islandTurn ? { x: first.x, y: first.y, z: first.z + Math.cos(forward) * radius } : first;
  const originalDuration = clamp((points.length - 1) / 2.8 + (from === 'island' ? 0 : 2.75), 22, 38);
  const duration = originalDuration * (1 + .075 * fade((points.length - 81) / 42));
  const turnTime = turning ? 4.45 : 0;
  const path = createRoadPath(points, { width: 6.1, startLane: islandTurn ? 2 * radius : turning ? radius : 0,
    endLane: to === 'island' ? 0 : parkingRadius });
  const motion = planRoadSpeed(path, { cruiseSpeed: 6.8, turnRate: 1.12, acceleration: 2.35, duration: duration - turnTime });
  function position(distance, out) {
    if (distance < turning) {
      return parkingTurn(turnCenter, forward + Math.PI, radius, distance / turning, -1, out);
    }
    return path.sample(distance - turning, out);
  }

  function distanceAt(seconds, out) {
    if (seconds < turnTime) {
      const progress = seconds / turnTime;
      if (out) out.speed = turning / turnTime * cruiseRate(progress, .24);
      return turning * cruise(progress, .24);
    }
    return turning + motion.distanceAt(seconds - turnTime, out);
  }
  const headingAt = planRoadHeading(duration, (seconds, out) => position(distanceAt(seconds), out));
  function poseAt(seconds, out) {
    out.distance = distanceAt(seconds, out);
    position(out.distance, out);
    out.heading = headingAt(seconds);
    return out;
  }
  function cameraMode(seconds) {
    if (seconds < 4) return 'departure';
    return seconds < duration ? 'follow' : 'arrival';
  }
  return { from, to, points, duration, length: path.length + turning, turnTime, position, distanceAt, poseAt, cameraMode };
}
