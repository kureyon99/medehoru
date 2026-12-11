const clamp = (value, end) => Math.max(0, Math.min(end, value));
export const maxDrivingFrameSeconds = .065;

export function angleDelta(from, to) {
  const angle = to - from;
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function interval(values, value) {
  let low = 0;
  let high = values.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (values[middle] <= value) low = middle;
    else high = middle;
  }
  return low;
}

export function hermite(a, b, m, n, t) {
  return a + t * (m + t * (3 * (b - a) - 2 * m - n + t * (2 * (a - b) + m + n)));
}

// 滑らかな加速、一定速、滑らかな減速をつなぐ。継ぎ目でも加速度は0。
export function cruise(progress, ramp = .09) {
  const t = clamp(progress, 1);
  if (t > 1 - ramp) return 1 - cruise(1 - t, ramp);
  if (t >= ramp) return (t - ramp / 2) / (1 - ramp);
  const u = t / ramp;
  return ramp * u ** 3 * (1 - u / 2) / (1 - ramp);
}

export function cruiseRate(progress, ramp) {
  const t = clamp(Math.min(progress, 1 - progress) / ramp, 1);
  return t * t * (3 - 2 * t) / (1 - ramp);
}

// 直角を挟む区間で接線を連続的に混ぜる。短いS字では前後の角の丸みが重なる。
export function createRoadPath(points, { width = 3.2, startLane = 0, endLane = 0, laneLength = 4 } = {}) {
  const first = points[0];
  const directions = [];
  const turns = [];
  let rawLength = 0;
  for (let i = 1; i < points.length; i++) {
    const x = points[i].x - points[i - 1].x;
    const z = points[i].z - points[i - 1].z;
    const leg = Math.hypot(x, z);
    if (!leg) continue;
    const dx = x / leg;
    const dz = z / leg;
    const before = directions.at(-1);
    if (before && (before.dx !== dx || before.dz !== dz)) {
      turns.push({ at: rawLength, x: dx - before.dx, z: dz - before.dz });
    }
    directions.push({ dx, dz });
    rawLength += leg;
  }
  for (const turn of turns) turn.width = Math.min(width, turn.at * .97, (rawLength - turn.at) * .97);
  const start = directions[0];
  const end = directions.at(-1);
  const work = {};

  function raw(distance, out) {
    let { dx, dz } = start;
    let x = first.x + dx * distance;
    let z = first.z + dz * distance;
    let ax = 0;
    let az = 0;
    for (const turn of turns) {
      const offset = distance - turn.at;
      if (offset <= -turn.width) continue;
      const t = Math.min(1, (offset + turn.width) / (2 * turn.width));
      const area = t === 1 ? offset : 2 * turn.width * t ** 4 * (2.5 - 3 * t + t * t);
      const blend = t ** 3 * (10 - 15 * t + 6 * t * t);
      const change = 15 * (t * (1 - t)) ** 2 / turn.width;
      x += turn.x * area;
      z += turn.z * area;
      dx += turn.x * blend;
      dz += turn.z * blend;
      ax += turn.x * change;
      az += turn.z * change;
    }
    function lane(amount, direction, t, sign) {
      if (!amount) return;
      const u = 1 - clamp(t, 1);
      const side = amount * u ** 3 * (10 - 15 * u + 6 * u * u);
      const change = -sign * amount * 30 * (u * (1 - u)) ** 2 / laneLength;
      const accel = amount * 60 * u * (1 - u) * (1 - 2 * u) / laneLength ** 2;
      x -= direction.dz * side;
      z += direction.dx * side;
      dx -= direction.dz * change;
      dz += direction.dx * change;
      ax -= direction.dz * accel;
      az += direction.dx * accel;
    }
    lane(startLane, start, distance / laneLength, 1);
    lane(endLane, end, (rawLength - distance) / laneLength, -1);
    out.x = x;
    out.y = first.y ?? 1.5;
    out.z = z;
    out.heading = Math.atan2(dz, dx);
    const speed = Math.hypot(dx, dz);
    out.curvature = (dx * az - dz * ax) / speed ** 3;
    return speed;
  }

  // 走る距離を先に測る。実行中は二分探索と補間だけで道の位置を引ける。
  const steps = Math.ceil(rawLength / .1);
  const stride = rawLength / steps;
  const arc = new Float64Array(steps + 1);
  const inverse = new Float64Array(steps + 1);
  let speed = raw(0, work);
  inverse[0] = 1 / speed;
  for (let i = 1; i <= steps; i++) {
    const middle = raw((i - .5) * stride, work);
    const next = raw(i * stride, work);
    arc[i] = arc[i - 1] + stride / 6 * (speed + 4 * middle + next);
    inverse[i] = 1 / next;
    speed = next;
  }
  const length = arc[steps];
  function sample(distance, out) {
    const d = clamp(distance, length);
    const i = interval(arc, d);
    const span = arc[i + 1] - arc[i];
    const parameter = hermite(i * stride, (i + 1) * stride, inverse[i] * span, inverse[i + 1] * span, (d - arc[i]) / span);
    raw(parameter, out);
    return out;
  }
  return { length, sample };
}

// 向きの速さと加減速を抑えながら、直線の速さを調整して尺を合わせる。
export function planRoadSpeed(path, { cruiseSpeed, turnRate, acceleration, duration, curveBlend = 4 }) {
  const steps = Math.ceil(path.length / .075);
  const stride = path.length / steps;
  const turnSpeeds = new Float64Array(steps + 1);
  const speeds = new Float64Array(steps + 1);
  const times = new Float64Array(steps + 1);
  const pose = {};
  for (let i = 1; i < steps; i++) {
    turnSpeeds[i] = turnRate / Math.max(.001, Math.abs(path.sample(i * stride, pose).curvature));
  }
  const limit = 2 * acceleration * stride;
  function timeFor(cruise) {
    for (let i = 1; i < steps; i++) {
      // 直線の巡航とカーブの上限を滑らかにつなぐ。
      const cap = cruise / (1 + (cruise / turnSpeeds[i]) ** curveBlend) ** (1 / curveBlend);
      speeds[i] = Math.min(cap, Math.sqrt(speeds[i - 1] ** 2 + limit));
    }
    for (let i = steps - 1; i > 0; i--) {
      speeds[i] = Math.min(speeds[i], Math.sqrt(speeds[i + 1] ** 2 + limit));
    }
    for (let i = 1; i <= steps; i++) times[i] = times[i - 1] + 2 * stride / (speeds[i - 1] + speeds[i]);
    return times[steps];
  }
  if (duration) {
    let low = path.length / duration;
    let high = cruiseSpeed;
    for (let i = 0; i < 12; i++) {
      const middle = (low + high) / 2;
      if (timeFor(middle) > duration) low = middle;
      else high = middle;
    }
    timeFor(high);
  } else timeFor(cruiseSpeed);
  const total = times[steps];
  const clock = duration ? total / duration : 1;
  function distanceAt(seconds, out) {
    const time = clamp(seconds * clock, total);
    if (time === total) {
      if (out) out.speed = 0;
      return path.length;
    }
    const i = interval(times, time);
    const elapsed = time - times[i];
    const speed = speeds[i] + (speeds[i + 1] - speeds[i]) * elapsed / (times[i + 1] - times[i]);
    if (out) out.speed = speed * clock;
    return Math.min(path.length, i * stride + (speeds[i] + speed) * elapsed / 2);
  }
  return { duration: duration ?? total, distanceAt };
}

// 接線の少し先を向き、短いS字でも首振りを一度にならす。走行中は補間だけ。
export function planRoadHeading(duration, poseAt) {
  const frames = Math.ceil(60 * duration);
  const step = duration / frames;
  const headings = new Float64Array(frames + 1);
  const raw = new Float64Array(frames + 1);
  const scratch = {};
  raw[0] = poseAt(0, scratch).heading;
  for (let i = 1; i <= frames; i++) {
    raw[i] = raw[i - 1] + angleDelta(raw[i - 1], poseAt(i * step, scratch).heading);
  }
  const weights = [1, 4, 6, 4, 1];
  for (let i = 0; i <= frames; i++) {
    let mean = 0;
    for (let j = 0; j < weights.length; j++) {
      mean += raw[clamp(i + 3 + (j - 2) * 9, frames)] * weights[j] / 16;
    }
    const t = Math.min(1, Math.min(i, frames - i) / 36);
    headings[i] = raw[i] + (mean - raw[i]) * t * t * (3 - 2 * t);
  }
  return (seconds) => {
    const frame = clamp(seconds / step, frames);
    const i = Math.min(frames - 1, Math.floor(frame));
    const entering = i === 0 ? 0 : (headings[i + 1] - headings[i - 1]) / 2;
    const leaving = i === frames - 1 ? 0 : (headings[i + 2] - headings[i]) / 2;
    return hermite(headings[i], headings[i + 1], entering, leaving, frame - i);
  };
}

export function parkingTurn(center, heading, radius, progress, swing, out) {
  const angle = Math.PI * progress;
  const along = radius * Math.sin(angle);
  const side = -swing * radius * Math.cos(angle);
  out.heading = heading + swing * angle;
  out.curvature = swing / radius;
  out.x = center.x + Math.cos(heading) * along - Math.sin(heading) * side;
  out.y = center.y;
  out.z = center.z + Math.sin(heading) * along + Math.cos(heading) * side;
  return out;
}
