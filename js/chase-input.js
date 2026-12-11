import { advanceChase, chaseBrakeDistance, clearance, initialGap, unit } from './chase-course.js';
import { maxDrivingFrameSeconds } from './road-motion.js';
import { readSaved } from './settings.js';

const active = (phase) => phase !== 'reward';
const onEdge = (x, y) => x <= 20 || x >= innerWidth - 20 || y <= 20 || y >= innerHeight - 20;
const hits = (point, rect) => rect &&
  Math.hypot(Math.max(rect.left - point.x, 0, point.x - rect.right),
    Math.max(rect.top - point.y, 0, point.y - rect.bottom)) <= 24;

export function createChase({ course, settings, gaze, button, fast, reducedMotion, draw, getRect, blocked, change, waiting, reward, finish }) {
  const state = {
    course, phase: 'road', player: 0, front: clearance + initialGap, gap: initialGap,
    playerSpeed: 0, frontSpeed: 0,
    energy: 0, elapsed: 0, gift: 0, watching: false, focus: (clearance + initialGap) / 2,
  };
  const pace = (settings.carSpeed === 'normal' ? 3.25 : 2.95) * (reducedMotion ? .85 : 1);
  const boost = pace * .55;
  const rate = fast ? 3 : 1;
  const celebration = fast ? 1.15 : 3;
  let frame, previous, origin, raw, tapPoint, input, caughtAt;
  let tapUntil = 0;
  let foundAt = -Infinity;
  let watchedExitFor = 0;
  let exitPoint;
  let touch = false;
  let stopped = false;

  function enter(phase) {
    state.phase = phase;
    if (phase !== 'found' && phase !== 'follow') {
      origin = gaze.getPoint();
      if (!origin && phase === 'road') {
        const saved = readSaved('selectionPoint', null, true);
        if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y) &&
            Date.now() >= saved.time && Date.now() - saved.time <= 10000) origin = saved;
      }
      gaze.waitForDwellMove();
    }
    change(phase);
  }

  function move(event) {
    if (!event.buttons && event.pointerType !== 'touch') raw = { x: event.clientX, y: event.clientY };
  }

  function press(event) {
    touch = event.pointerType === 'touch';
  }

  function tap(event) {
    const finger = touch;
    touch = false;
    if (!active(state.phase) || button.hidden || document.hidden || event.button !== 0) return;
    const rect = getRect();
    if (!rect || (event.detail === 0 && event.target !== button)) return;
    const point = event.detail === 0 ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : { x: event.clientX, y: event.clientY };
    if (onEdge(point.x, point.y) || blocked(point) || !hits(point, rect)) return;
    event.preventDefault();
    if (!finger && event.detail !== 0 && state.watching && input?.input === 'dwell' &&
        Math.hypot(input.x - point.x, input.y - point.y) < 60) return;
    tapPoint = { ...point, input: 'tap' };
    if (state.phase === 'lookout') exitPoint = tapPoint;
    else tapUntil = Math.max(tapUntil, state.elapsed + 2.7);
  }

  function look() {
    const point = gaze.getPoint();
    if (!point || point.edge || (raw && onEdge(raw.x, raw.y))) return null;
    if (origin && Math.hypot(point.x - origin.x, point.y - origin.y) >= 60) origin = null;
    return !origin && !blocked(point) && hits(point, getRect()) ? { ...point, input: 'dwell' } : null;
  }

  function drive(dt) {
    const point = look();
    if (state.phase === 'lookout') {
      watchedExitFor = point ? watchedExitFor + dt : 0;
      if (watchedExitFor >= .38) exitPoint = point;
    }
    const ready = state.phase !== 'lookout';
    const following = ready && (point || (state.elapsed < tapUntil && tapPoint));
    if (following) input = following;
    state.watching = Boolean(following || state.elapsed - foundAt < .95);
    state.exitSeen = Boolean(exitPoint);
    const wasWaiting = state.help;
    advanceChase(state, dt, pace, state.watching, boost);
    if (state.help && !wasWaiting) waiting();

    if (course.tunnel && state.phase === 'road' && state.front >= course.tunnel.entry) {
      tapUntil = 0;
      state.watching = false;
      enter('lookout');
    } else if (state.phase === 'lookout' && state.front >= course.tunnel.exit) {
      if (exitPoint) {
        input = exitPoint;
        foundAt = state.elapsed;
        state.energy = Math.max(.65, state.energy);
        state.watching = true;
      }
      enter(exitPoint ? 'found' : 'follow');
    } else if (state.phase === 'follow' && following) {
      enter('found');
    }
    if (state.gap === 0) {
      enter('reward');
      caughtAt = 0;
      state.watching = false;
      reward(input, state.elapsed);
    }
  }

  function tick(now) {
    if (stopped) return;
    const dt = Math.min(maxDrivingFrameSeconds, (now - (previous ?? now)) / 1000);
    previous = document.hidden ? undefined : now;
    if (!document.hidden) {
      const beforePlayer = state.player;
      const beforeFront = state.front;
      if (caughtAt === undefined) drive(dt * rate);
      else {
        const before = chaseBrakeDistance(caughtAt, state.speed);
        caughtAt += dt;
        const distance = (chaseBrakeDistance(caughtAt, state.speed) - before) * rate;
        state.front += distance;
        state.player += distance;
        state.gift = unit(caughtAt / celebration);
      }
      if (dt > 0) {
        state.playerSpeed = (state.player - beforePlayer) / (dt * rate);
        state.frontSpeed = (state.front - beforeFront) / (dt * rate);
      }
      const midpoint = (state.player + state.front) / 2;
      state.focus += (midpoint - state.focus) * (1 - Math.exp(-dt * rate / .65));
      draw(state);
      if (caughtAt >= celebration) {
        finish();
        return;
      }
    }
    frame = requestAnimationFrame(tick);
  }

  function visibility() { previous = undefined; }
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerover', move, { passive: true });
  document.addEventListener('pointerdown', press, { capture: true, passive: true });
  document.addEventListener('click', tap, true);
  document.addEventListener('visibilitychange', visibility);
  enter('road');
  draw(state);
  frame = requestAnimationFrame(tick);
  return {
    redraw: () => draw(state),
    destroy() {
      stopped = true;
      cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerover', move);
      document.removeEventListener('pointerdown', press, true);
      document.removeEventListener('click', tap, true);
      document.removeEventListener('visibilitychange', visibility);
    },
  };
}
