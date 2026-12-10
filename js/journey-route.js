import { getBigWorldJourney } from './bigworld.js';

export const islandStop = { id: 'island', label: 'しま', symbol: 'home' };
export const arrivalSeconds = 10;
export const islandArrivalSeconds = 6.5;
const parkingRadius = 0.52;
const turnLength = Math.PI * parkingRadius;
const clamp = (t, min, max) => Math.max(min, Math.min(t, max));

export function fade(t) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}

// 出発とブレーキの区間だけをならし、道の途中はほぼ一定の速さで進む。
function cruise(t) {
  const ramp = 0.075;
  if (t < ramp) return t * t / (2 * ramp * (1 - ramp));
  if (t > 1 - ramp) return 1 - cruise(1 - t);
  return (t - ramp / 2) / (1 - ramp);
}

export function createJourneyRoute(from, to) {
  const points = getBigWorldJourney(from, to);
  const length = points.length - 1;
  const turning = from === 'island' ? 0 : turnLength;
  const duration = clamp(length / 2.8 + (turning ? 2.75 : 0), 22, 38);
  const first = points[0];
  const fx = points[1].x - first.x;
  const fz = points[1].z - first.z;
  const end = points[length];
  const ex = end.x - points[length - 1].x;
  const ez = end.z - points[length - 1].z;
  const center = {};
  const before = {};
  const after = {};

  function raw(distance, out) {
    const i = Math.min(length - 1, Math.floor(distance));
    const a = points[i];
    const b = points[i + 1];
    out.x = a.x + (b.x - a.x) * (distance - i);
    out.z = a.z + (b.z - a.z) * (distance - i);
  }

  function position(distance, out) {
    out.y = first.y;
    if (distance < turning) {
      const angle = Math.PI * distance / turning;
      out.x = first.x - parkingRadius * (fx * Math.sin(angle) - fz * Math.cos(angle));
      out.z = first.z - parkingRadius * (fz * Math.sin(angle) + fx * Math.cos(angle));
      return out;
    }
    const d = clamp(distance - turning, 0, length);
    const rounding = Math.min(0.95, d, length - d);
    raw(d, center);
    raw(d - rounding, before);
    raw(d + rounding, after);
    const pullOut = turning ? parkingRadius * (1 - fade(d / 3.4)) : 0;
    const park = to === 'island' ? 0 : parkingRadius * fade((d - length + 3.4) / 3.4);
    out.x = (2 * center.x + before.x + after.x) / 4 - fz * pullOut - ez * park;
    out.z = (2 * center.z + before.z + after.z) / 4 + fx * pullOut + ex * park;
    return out;
  }

  const wheelA = {};
  const wheelB = {};
  function heading(distance, smooth = 0.19) {
    position(Math.max(0, distance - smooth), wheelA);
    position(Math.min(turning + length, distance + smooth), wheelB);
    return Math.atan2(wheelB.z - wheelA.z, wheelB.x - wheelA.x);
  }

  const turnTime = turning ? 2.75 : 0;
  function distanceAt(seconds) {
    if (seconds < turnTime) return turning * cruise(seconds / turnTime);
    const progress = clamp((seconds - turnTime) / (duration - turnTime), 0, 1);
    return turning + length * cruise(progress);
  }
  function cameraMode(seconds) {
    if (seconds < 4) return 'departure';
    return seconds < duration ? 'follow' : 'arrival';
  }
  return { from, to, points, duration, length: length + turning, turnTime, position, heading, distanceAt, cameraMode };
}
