import * as THREE from 'three';

const { clamp, degToRad, lerp, radToDeg, smoothstep } = THREE.MathUtils;
const turnRate = degToRad(30);
const samplesPerSecond = 60;
const armSpeed = 3.7;
const overview = {
  island: [[8, 9, 13], [0, 1.8, 4], [4.3, 3.6, 4.4]],
  mountain: [[-59, 25, -17], [-37, 7.5, -11], [-4.4, 2.7, 3.8]],
  sea: [[-40, 13, 47], [-47, 3.2, 32], [3.9, 2.7, 4.3]],
  town: [[42, 7.1, -8], [42, 2.7, -17], [1.0, 2.3, 5.6]],
  school: [[48, 9, 35], [43, 4, 24], [3.9, 2.7, 4.3]],
};

export function createJourneyCamera(blocksSight, reducedMotion) {
  const camera = new THREE.PerspectiveCamera(45, 1, 0.16, 120);
  const turn = new THREE.PerspectiveCamera();
  const aim = new THREE.Vector3();
  const target = new THREE.Vector3();
  const ideal = new THREE.Vector3();
  const scenic = new THREE.Vector3();
  const travel = new THREE.Vector3();
  const sample = new THREE.Vector3();
  const trail = new THREE.Vector3();
  const safe = new THREE.Vector3();
  const back = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const settledFrom = new THREE.Vector3();
  const plannedAt = new THREE.Vector3();
  let previousTime;
  let arm;
  let plan = [];
  let aspect = 1;

  // 着いたあと車に寄るとき、地形や木で車が隠れない位置を選ぶ（山で、斜面の中にカメラが入ったため 2026-12-10）
  const parkCache = new Map();
  const probe = new THREE.Vector3();
  function sightClear(from, to) {
    for (let i = 1; i < 24; i += 1) {
      probe.lerpVectors(from, to, i / 24);
      if (blocksSight(probe.x, probe.y, probe.z)) return false;
    }
    return !blocksSight(from.x, from.y, from.z);
  }
  function nearOffset(id, location, near) {
    const key = id + ':' + location.x.toFixed(1) + ':' + location.z.toFixed(1);
    if (parkCache.has(key)) return parkCache.get(key);
    const base = new THREE.Vector3().fromArray(near);
    const look = location.clone();
    look.y += 0.57;
    let chosen = base.clone();
    search: for (const lift of [0, 1.5, 3, 5]) {
      for (const degrees of [0, 40, -40, 80, -80, 130, -130, 180]) {
        const offset = base.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), degToRad(degrees));
        offset.y += lift;
        if (sightClear(offset.clone().add(location), look)) {
          chosen = offset;
          break search;
        }
      }
    }
    parkCache.set(key, chosen);
    return chosen;
  }
  function park(id, location, progress) {
    const [wide, landmark, near] = overview[id];
    const amount = smoothstep(progress, 0.32, 1);
    ideal.fromArray(wide).lerp(scenic.copy(nearOffset(id, location, near)).add(location), amount);
    aim.fromArray(landmark).lerp(target, amount);
  }

  function follow(seconds, positionAt, route, location, trial) {
    const time = clamp(seconds, route.turnTime, route.duration);
    positionAt(Math.max(route.turnTime, time - 2.5), trail);
    positionAt(Math.min(route.duration, time + 2.5), sample);
    travel.subVectors(sample, trail).setY(0).normalize();
    if (trial) {
      // 灯台で折り返す間も、海側を経由して一定に近い速さで回り込む。
      const angle = Math.PI * (1 + smoothstep(time, 11, 21));
      const sweep = smoothstep(time, 8.8, 11) * (1 - smoothstep(time, 20, 23.5));
      travel.lerp(direction.set(Math.cos(angle), 0, Math.sin(angle)), sweep).normalize();
    }
    const mountain = route.from === 'mountain' || route.to === 'mountain';
    const ridge = mountain ? (1 - smoothstep(location.x, -42, -38))
      * (1 - smoothstep(location.z, -4, 6)) : 0;
    const tunnel = mountain ? smoothstep(location.x, -46, -42) * (1 - smoothstep(location.x, -25, -18))
      * (1 - smoothstep(Math.abs(location.z - 6), 0.5, 3.6)) : 0;
    travel.lerp(direction.set(route.to === 'mountain' ? -1 : 1, 0, 0), tunnel * 0.98).normalize();
    const side = lerp(2.55, .25, tunnel);
    const distance = lerp(6.6, 5.2, tunnel);
    const shoulder = smoothstep(location.x, -24, -22) * (1 - smoothstep(location.x, -20, -17))
      * smoothstep(location.z, 5.8, 8.7) * (1 - smoothstep(location.z, 13.5, 17));
    ideal.set(location.x - travel.x * distance + travel.z * side - ridge * 1.4 + shoulder * 2.2,
      location.y + lerp(5.3, 2.3, tunnel), location.z - travel.z * distance - travel.x * side);
  }

  function departureAmount(seconds, mode) {
    return mode === 'departure' ? 1 : 1 - smoothstep(seconds, 4, 8.8);
  }

  function clearArm(rotation, distance) {
    back.set(0, 0, 1).applyQuaternion(rotation);
    for (let length = 0.06; length <= distance + 0.36; length += 0.055) {
      safe.copy(target).addScaledVector(back, length);
      if (!blocksSight(safe.x, safe.y, safe.z)) continue;
      return Math.max(0.14, length - 0.35);
    }
    return distance;
  }

  function planDrive(route, positionAt, trial = false) {
    previousTime = arm = undefined;
    plan = [];
    if (reducedMotion) return;
    const frames = Math.ceil(route.duration * samplesPerSecond);
    const rotation = new THREE.Quaternion();
    const step = armSpeed / samplesPerSecond;
    for (let i = 0; i <= frames; i++) {
      const seconds = Math.min(route.duration, i / samplesPerSecond);
      positionAt(seconds, plannedAt);
      target.copy(plannedAt).y += 0.57;
      follow(seconds, positionAt, route, plannedAt, trial);
      if (!trial) {
        const leaving = departureAmount(seconds, route.cameraMode(seconds));
        ideal.lerp(scenic.fromArray(overview[route.from][2]).add(plannedAt), leaving);
      }
      turn.position.copy(ideal);
      turn.lookAt(target);
      if (i === 0) rotation.copy(turn.quaternion);
      else rotation.rotateTowards(turn.quaternion, turnRate / samplesPerSecond);
      const limit = clearArm(rotation, ideal.distanceTo(target));
      const length = Math.min(limit, (plan.at(-1)?.length ?? limit) + step);
      plan.push({ rotation: rotation.clone(), length });
    }
    // 曲がる手前から早めに寄り、壁を避けたあともゆっくり元の距離へ戻す。
    for (let i = plan.length - 2; i >= 0; i--) {
      plan[i].length = Math.min(plan[i].length, plan[i + 1].length + step);
    }
    const final = plan.at(-1);
    settledFrom.copy(target).addScaledVector(back.set(0, 0, 1).applyQuaternion(final.rotation), final.length);
  }

  function samplePlan(seconds) {
    const frame = seconds * samplesPerSecond;
    const index = Math.min(plan.length - 1, Math.floor(frame));
    const a = plan[index];
    const b = plan[index + 1] ?? a;
    camera.quaternion.copy(a.rotation).slerp(b.rotation, frame - index);
    arm = lerp(a.length, b.length, frame - index);
    back.set(0, 0, 1).applyQuaternion(camera.quaternion);
    camera.position.copy(target).addScaledVector(back, arm);
  }

  function update({ seconds, location, route, mode, progress = 0 }) {
    const dt = Math.max(0, seconds - (previousTime ?? seconds));
    target.copy(location).y += 0.57;
    const ready = mode === 'ready';
    const arriving = mode === 'arrival';
    const trial = mode === 'trial';
    const islandLift = aspect < 1 ? 190 : 175;
    const panorama = arriving && route.to === 'mountain'
      ? smoothstep(progress, 0, 0.27) * (1 - smoothstep(progress, 0.43, 1)) : 0;
    let offset = 0;
    let fov = 45;
    const framed = !ready && !arriving && !reducedMotion;
    if (ready) {
      ideal.set(4.3, 5.1, 10.4);
      aim.copy(target);
      offset = islandLift;
    } else if (reducedMotion) {
      ideal.set(-9, 96, 89);
      aim.set(trial ? -21 : 0, 0, trial ? 14 : 0);
      fov = 48;
    } else {
      const driveTime = route.duration;
      if (arriving) {
        const blend = smoothstep(progress, 0, route.to === 'island' ? 0.55 : 0.30);
        park(route.to, location, progress);
        ideal.lerp(settledFrom, 1 - blend);
        aim.lerp(target, 1 - blend);
        offset = (route.to === 'island' ? islandLift : 105) * smoothstep(progress, 0.48, 1);
      } else if (!trial) {
        const departing = departureAmount(seconds, mode);
        offset = (route.from === 'island' ? islandLift : 105) * departing;
      } else {
        offset = 120 * smoothstep(seconds, driveTime - 3.8, driveTime);
      }
    }
    if (framed) samplePlan(seconds);
    else if (previousTime === undefined || dt > 0) {
      turn.position.copy(ideal);
      turn.lookAt(aim);
      if (previousTime === undefined) camera.quaternion.copy(turn.quaternion);
      else camera.quaternion.rotateTowards(turn.quaternion, turnRate * dt);
      camera.position.lerp(ideal, previousTime === undefined ? 1 : 1 - Math.exp(-dt * 5));
    }
    if (framed) fov += 6 * smoothstep(seconds, 4, 8.8) * (1 - smoothstep(seconds, route.duration - 2, route.duration))
      + 18 * (1 - smoothstep(arm, 1.6, 4.2));
    camera.far = reducedMotion ? 205 : 95 + 100 * panorama;
    camera.fov = radToDeg(2 * Math.atan(Math.tan(degToRad(fov / 2)) * Math.max(1, 0.92 / aspect)));
    camera.setViewOffset(aspect * 1000, 1000, 0, offset, aspect * 1000, 1000);
    previousTime = seconds;
    return reducedMotion ? 1 : panorama;
  }

  return {
    camera, update, planDrive,
    resize(value) { aspect = value; },
  };
}
