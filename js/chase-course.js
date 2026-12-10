import { createJourneyRoute } from './journey-route.js';

const roads = ['mountain', 'sea', 'school'];
const courseEnds = [45.6, 41, 39];
const entry = 23.45;
const insideExit = 40.4;
const clearExit = 43.6;
const lookoutPoint = 43.6;

export function chaseCourse(index) {
  return { route: createJourneyRoute('island', roads[index]), end: courseEnds[index], tunnel: index === 0 };
}

export function chaseComposition(state) {
  const { course, distance, phase } = state;
  const { route } = course;
  const car = route.position(distance, {});
  const lookout = route.position(lookoutPoint, {});
  const p = Math.max(0, Math.min(1, (distance - entry) / (insideExit - entry)));
  const sweep = p * p * (3 - 2 * p);
  const framing = course.tunnel && distance > entry
    ? entry + (lookoutPoint - entry) * sweep + (insideExit - entry) * p * (1 - p) ** 2
    : distance;
  const focus = route.position(framing, {});
  const fadeSway = course.tunnel ? Math.max(0, Math.min(1, (entry - distance) / 8)) : 1;
  focus.x += 3.2 * Math.sin(distance * .14) * fadeSway * fadeSway * (3 - 2 * fadeSway);
  return {
    car, lookout, focus,
    cameraSide: course.tunnel ? 7 - 15 * sweep : course.route.to === 'sea' ? 6 : -6,
    heading: route.heading(distance, .85),
    hidden: (phase === 'tunnel' && distance >= 26) || phase === 'lookout' || (phase === 'emerging' && distance < 41.7),
  };
}

export function createChase({ course, settings, gaze, button, fast, reducedMotion, draw, getRect, progress, change, reward }) {
  const state = { course, phase: 'road', distance: 0 };
  const speed = (settings.carSpeed === 'normal' ? 3.5 : 2.7) * (reducedMotion ? .76 : 1) * (fast ? 3.1 : 1);
  // 橋を渡り、最初の道ではトンネルを抜けた先まで見られる量にする。
  const totalMs = ((course.tunnel ? entry : 24) + .8) / speed * 1000 + settings.dwellMs;
  let frame;
  let previous;
  let followedMs = 0;
  let lookoutMs = 0;
  let tapCredit = 0;
  let tapPoint;
  let pressedWithTouch = false;
  let origin;
  let rawOnEdge = false;
  let activeMs = 0;

  function enter(phase) {
    state.phase = phase;
    if (phase === 'road' || phase === 'tunnel') origin = gaze.getPoint();
    if (phase === 'follow') origin = null;
    change(phase);
    draw(state);
  }

  function canCredit() {
    return !document.hidden && (state.phase === 'road' || state.phase === 'lookout' || state.phase === 'follow');
  }

  function credit(ms, point, input) {
    if (state.phase === 'lookout') {
      lookoutMs += ms;
      if (lookoutMs >= settings.dwellMs * .55) enter('emerging');
      return;
    }
    followedMs += ms;
    const meter = followedMs >= totalMs - .01 ? 1 : followedMs / totalMs;
    progress(meter);
    if (meter === 1) {
      const rect = getRect();
      enter('reward');
      reward(rect, { ...point, input }, activeMs / 1000);
    }
  }

  const onEdge = ({ x, y }) => x <= 20 || x >= innerWidth - 20 || y <= 20 || y >= innerHeight - 20;
  function trackEdge(event) {
    if (!event.buttons && event.pointerType !== 'touch') rawOnEdge = onEdge({ x: event.clientX, y: event.clientY });
  }

  function press(event) { pressedWithTouch = event.pointerType === 'touch'; }

  function tap(event) {
    if (!canCredit() || button.hidden || event.button !== 0) return;
    const box = button.getBoundingClientRect();
    const point = event.detail === 0 ? { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      : { x: event.clientX, y: event.clientY };
    const eyes = gaze.getPoint();
    const touch = pressedWithTouch;
    pressedWithTouch = false;
    if (onEdge(point)) return;
    if (!touch && event.detail !== 0 && eyes && !eyes.edge && Math.hypot(eyes.x - point.x, eyes.y - point.y) < 60) return;
    event.preventDefault();
    if (state.phase === 'lookout') credit(settings.dwellMs, point, 'tap');
    else {
      tapCredit = Math.min(totalMs, tapCredit + totalMs / 3);
      tapPoint = point;
    }
  }

  function tick(now) {
    if (document.hidden) previous = undefined;
    const ms = Math.min(65, now - (previous ?? now));
    if (!document.hidden) {
      previous = now;
      const { phase, distance } = state;
      const stop = phase === 'road' && course.tunnel ? entry : phase === 'tunnel' ? insideExit
        : phase === 'emerging' ? clearExit : course.end;
      if (phase !== 'lookout' && distance < stop) {
        const parking = phase === 'tunnel' || stop === course.end;
        const pace = speed * Math.min(1, .48 + distance * .36, parking ? .35 + (stop - distance) * .42 : 1);
        state.distance = Math.min(stop, distance + ms * pace / 1000);
        draw(state);
        if (state.distance === stop) {
          if (phase === 'road' && course.tunnel) enter('tunnel');
          if (phase === 'tunnel') enter('lookout');
          if (phase === 'emerging') enter('follow');
        }
      }
      const point = gaze.getPoint();
      const awayFromEdge = point && !point.edge && !rawOnEdge;
      if (awayFromEdge && origin && Math.hypot(point.x - origin.x, point.y - origin.y) >= 60) origin = null;
      if (canCredit()) {
        if (state.phase !== 'lookout' && (!origin || gaze.mode === 'tap' || tapCredit > 0)) activeMs += ms;
        const rect = getRect();
        const watching = awayFromEdge && !origin &&
          point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom;
        if (watching) credit(ms, point, 'dwell');
        else if (state.phase !== 'lookout' && tapCredit > 0) {
          const amount = Math.min(ms, tapCredit);
          tapCredit -= amount;
          credit(amount, tapPoint, 'tap');
        }
      }
    }
    if (state.phase !== 'reward') frame = requestAnimationFrame(tick);
  }

  button.addEventListener('pointerdown', press);
  button.addEventListener('click', tap);
  document.addEventListener('pointermove', trackEdge, { passive: true });
  document.addEventListener('pointerover', trackEdge, { passive: true });
  progress(0);
  enter('road');
  frame = requestAnimationFrame(tick);
  return {
    redraw: () => draw(state),
    destroy() {
      cancelAnimationFrame(frame);
      button.removeEventListener('pointerdown', press);
      button.removeEventListener('click', tap);
      document.removeEventListener('pointermove', trackEdge);
      document.removeEventListener('pointerover', trackEdge);
    },
  };
}
