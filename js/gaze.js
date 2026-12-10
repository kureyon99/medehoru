import { getSettings, readSaved, recordSelection, writeSaved } from './settings.js';
import { playEffect, setVolume } from './sound.js';

const svgNS = 'http://www.w3.org/2000/svg';
const movementWindow = 1000;
const switchDelay = 250;
const switchMargin = 18;
const EDGE_PX = 20;
const MOVE_PX = 60;
const HANDOFF_MS = 10000;
const ORE_SETTLE_MS = 500;

function nearEdge({ x, y }) {
  return x <= EDGE_PX || x >= innerWidth - EDGE_PX || y <= EDGE_PX || y >= innerHeight - EDGE_PX;
}
const clamp = (number, min, max) => Math.min(max, Math.max(min, number));

function circle(className) {
  const node = document.createElementNS(svgNS, 'circle');
  node.setAttribute('class', className);
  node.setAttribute('cx', '50');
  node.setAttribute('cy', '50');
  node.setAttribute('r', '40');
  return node;
}

function makeOverlay() {
  const layer = document.createElement('div');
  layer.className = 'gaze-overlay';
  layer.setAttribute('aria-hidden', 'true');
  const ring = document.createElementNS(svgNS, 'svg');
  ring.setAttribute('class', 'gaze-ring');
  ring.setAttribute('viewBox', '0 0 100 100');
  const arc = circle('gaze-ring-arc');
  arc.setAttribute('pathLength', '100');
  arc.setAttribute('transform', 'rotate(-90 50 50)');
  ring.append(circle('gaze-ring-outline'), circle('gaze-ring-track'), arc);
  const marker = document.createElement('div');
  marker.className = 'gaze-marker';
  ring.style.display = marker.style.display = 'none';
  layer.append(ring, marker);
  document.body.append(layer);
  return { layer, ring, arc, marker };
}

function distanceToRect(x, y, rect) {
  const dx = Math.max(rect.left - x, x - rect.right, 0);
  const dy = Math.max(rect.top - y, y - rect.bottom, 0);
  return Math.hypot(dx, dy);
}

function region(x, y) {
  const column = clamp(Math.floor(x / innerWidth * 3), 0, 2);
  const row = clamp(Math.floor(y / innerHeight * 3), 0, 2);
  return { row, column };
}

export function createGaze({ settings = getSettings(), magnet = true, onSelect, onModeChange } = {}) {
  setVolume(settings.volume);
  const targets = new Map();
  const ui = makeOverlay();
  let mode = settings.input === 'dwell' ? 'dwell' : 'tap';
  let enabled = true;
  let raw;
  let smooth;
  let lastMove;
  let moveTimes = [];
  let tracked;
  let challenger;
  let progress = 0;
  let readyAt = performance.now();
  let lastFrame = readyAt;
  let blockedUntil;
  let cooldownReadyAt;
  let lastSelectedId;
  let release;
  let frame = 0;
  let waitForMoveFrom;
  let lastPointerType = '';
  const SAME_SPOT_TAP_MS = 3000;
  document.addEventListener('pointerdown', (event) => { lastPointerType = event.pointerType; }, { capture: true, passive: true });
  let ignoredPress = false;
  let hasRegisteredTargets = false;

  function restoreSelection() {
    const now = Date.now();
    blockedUntil = Math.min(now + settings.cooldownMs, readSaved('lock', 0, true));
    cooldownReadyAt = performance.now() + Math.max(0, blockedUntil - now);
    lastSelectedId = readSaved('lastId', null, true);
    const saved = readSaved('selectionPoint', null, true);
    waitForMoveFrom = Number.isFinite(saved?.x) && Number.isFinite(saved?.y)
      && now >= saved.time && now - saved.time <= HANDOFF_MS ? saved : undefined;
    readyAt = performance.now();
    release = undefined;
  }
  restoreSelection();

  function updateMode(next) {
    mode = next;
    document.documentElement.dataset.gazeMode = next;
    onModeChange?.(mode);
  }

  function geometry(target) {
    if (target.enabled && !target.enabled()) return null;
    if (target.el && (!target.el.isConnected || target.el.disabled || !target.el.getClientRects().length)) return null;
    const rect = target.getRect ? target.getRect() : target.el?.getBoundingClientRect();
    if (!rect || !(rect.width > 0 && rect.height > 0)) return null;
    if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= innerWidth || rect.top >= innerHeight) return null;
    return rect;
  }

  const TAP_MARGIN_PX = 24;
  const DWELL_MARGIN_PX = 24;
  function nearest(x, y, source) {
    let best;
    for (const target of targets.values()) {
      const rect = geometry(target);
      if (!rect) continue;
      const distance = target.getDistance?.(x, y, rect) ?? distanceToRect(x, y, rect);
      if (target.passive) {
        if (distance === 0) return { target, distance };
        continue;
      }
      if (distance > 0 && (!magnet || (source === 'dwell' && target.dwellMagnet === false))) continue;
      // iPad の滞留は、生徒が見ていない時（ぼんやり・休けい中）にも「タップ」を出す。
      // タップは的の近く（TAP_MARGIN_PX 以内）に来たときだけ受け取り、遠くのすき間では何も選ばない。
      if (source === 'tap' && distance > TAP_MARGIN_PX) continue;
      // 見つめるときも同じ。磁石が届くのは的のふちから少しだけ（実機で、上の題名を見ても選ばれたため 2026-12-08）
      if (source !== 'tap' && distance > DWELL_MARGIN_PX) continue;
      const center = Math.hypot(x - rect.left - rect.width / 2, y - rect.top - rect.height / 2);
      if (!best || distance < best.distance || (distance === best.distance && center < best.center)) {
        best = { target, distance, center };
      }
    }
    return best;
  }

  function paintProgress(value, rect) {
    if (!rect) {
      ui.ring.style.display = 'none';
      return;
    }
    const diameter = clamp(Math.min(rect.width, rect.height) * 0.55, 40, 136);
    ui.ring.style.display = '';
    ui.ring.style.width = ui.ring.style.height = diameter + 'px';
    ui.ring.style.left = (rect.left + rect.width / 2) + 'px';
    ui.ring.style.top = (rect.top + rect.height / 2) + 'px';
    ui.arc.style.strokeDashoffset = 100 - value * 100;
  }

  function setProgress(value, rect, reason = 'dwell') {
    progress = value;
    tracked?.onProgress?.(value, reason);
    // ring:false の的は、自分でたまり方を見せる（文字の上に丸を重ねないため）
    paintProgress(value, tracked?.ring === false ? null : rect);
  }

  function resetTracking() {
    setProgress(0);
    tracked = undefined;
    challenger = undefined;
  }

  function pointIsIgnored(event) {
    return event.target instanceof Element && event.target.closest('[data-gaze-ignore]');
  }

  function move(event) {
    if (settings.input === 'tap' || event.buttons || event.pointerType === 'touch' || document.hidden) return;
    const now = performance.now();
    const next = { x: event.clientX, y: event.clientY };
    if (settings.input === 'auto' && mode === 'tap' && event.type === 'pointermove'
      && (!lastMove || lastMove.x !== next.x || lastMove.y !== next.y)) {
      lastMove = next;
      moveTimes = moveTimes.filter((time) => now - time <= movementWindow);
      moveTimes.push(now);
      if (moveTimes.length >= 5) updateMode('dwell');
    }
    if (pointIsIgnored(event)) {
      raw = smooth = undefined;
      return;
    }
    raw = next;
    smooth ??= { ...next };
  }

  function clearPointer() {
    raw = smooth = lastMove = undefined;
    moveTimes = [];
    ui.marker.style.display = 'none';
  }

  function updateTracking(best, now) {
    if (best?.target.passive) {
      resetTracking();
      return;
    }
    const next = best?.target;
    if (next === tracked) {
      challenger = undefined;
      return;
    }
    const previousRect = tracked && geometry(tracked);
    if (!previousRect) {
      resetTracking();
      tracked = next;
      return;
    }
    const previousDistance = distanceToRect(smooth.x, smooth.y, previousRect);
    const clearlyCloser = next && previousDistance - best.distance >= switchMargin;
    // 少し外れたときは現在の的を残し、ゲージだけをゆっくり減らす。
    if (!clearlyCloser) {
      challenger = undefined;
      return;
    }
    if (challenger?.target !== next) challenger = { target: next, since: now };
    if (now - challenger.since >= switchDelay) {
      resetTracking();
      tracked = next;
    }
  }

  function activate(target, point, source) {
    const time = Date.now();
    if (!enabled || !target || target.passive || time < blockedUntil) return;
    const rect = geometry(target);
    if (!rect) return;
    const now = performance.now();
    const seconds = Math.round(Math.max(0, now - Math.max(readyAt, cooldownReadyAt)) / 10) / 100;
    blockedUntil = time + settings.cooldownMs;
    cooldownReadyAt = now + settings.cooldownMs;
    lastSelectedId = target.id;
    release = target;
    waitForMoveFrom = { ...point, time, source };
    writeSaved('selectionPoint', waitForMoveFrom, true);
    writeSaved('lock', blockedUntil, true);
    writeSaved('lastId', target.id, true);
    recordSelection({
      date: new Date().toISOString(),
      id: target.id,
      label: target.label || target.el?.textContent?.trim() || target.id,
      seconds,
      ...region(point.x, point.y),
      mode,
      ...target.recordDetails?.(),
    });
    paintProgress(1, target.ring === false ? null : rect);
    if (source === 'tap' || progress < 1) target.onProgress?.(1, source);
    if (target.el?.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      target.el.animate(
        [{ scale: 1 }, { scale: 1.045, offset: 0.48 }, { scale: 1 }],
        { duration: 260, easing: 'ease-out' },
      );
    }
    void playEffect(target.effect ?? 'select');
    target.onSelect?.({ id: target.id, source, seconds });
    onSelect?.(target.id);
  }

  function click(event) {
    const ignored = pointIsIgnored(event) || (event.detail !== 0 && ignoredPress);
    ignoredPress = false;
    if (!enabled || event.defaultPrevented || event.button !== 0 || ignored) return;
    let point = { x: event.clientX, y: event.clientY };
    let target;
    // キーボードや支援技術による、座標を持たないボタン操作。
    if (event.detail === 0 && event.target instanceof Element) {
      target = [...targets.values()].find((item) => item.el?.contains(event.target));
      const rect = target && geometry(target);
      if (!rect) return;
      point = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    } else {
      target = nearest(point.x, point.y, 'tap')?.target;
    }
    if (!target) return;
    event.preventDefault();
    if (event.detail !== 0 && nearEdge(point)) return;
    // 見つめて決めた位置に OS の滞留タップが届いても、次の操作にしない。
    // 見つめて決めた直後（3秒以内）に同じ場所へ来たタップは、連鎖とみなして受けない。
    // ただし指のタッチ（先生）はいつでも受ける。3秒たてば、同じ場所でも受ける（2026-12-09 指で押せなくなる不具合を直した）
    if (event.detail !== 0 && waitForMoveFrom?.source === 'dwell' && lastPointerType !== 'touch'
      && Date.now() - (waitForMoveFrom.time ?? 0) < SAME_SPOT_TAP_MS
      && Math.hypot(point.x - waitForMoveFrom.x, point.y - waitForMoveFrom.y) < MOVE_PX) return;
    if (Date.now() >= blockedUntil && waitForMoveFrom?.source === 'dwell') readyAt = performance.now();
    activate(target, point, 'tap');
  }

  function releaseDwell(best, now) {
    if (!waitForMoveFrom) return;
    const repeatOre = release?.repeatDwell && best?.target.repeatDwell
      && release.id === best.target.id && release !== best.target && best.distance === 0
      && Date.now() >= blockedUntil + ORE_SETTLE_MS;
    const moved = raw && smooth && Math.hypot(smooth.x - waitForMoveFrom.x, smooth.y - waitForMoveFrom.y) >= (waitForMoveFrom.px ?? MOVE_PX);
    if (!repeatOre && (!moved || (release && best?.target === release))) return;
    waitForMoveFrom = release = undefined;
    readyAt = now;
    resetTracking();
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const elapsed = clamp(now - lastFrame, 0, 65);
    lastFrame = now;
    if (raw && smooth) {
      const timeConstant = settings.smoothing * 1.4;
      const fraction = timeConstant ? 1 - Math.exp(-elapsed / timeConstant) : 1;
      smooth.x += (raw.x - smooth.x) * fraction;
      smooth.y += (raw.y - smooth.y) * fraction;
    }
    const showMarker = enabled && settings.marker && smooth && mode === 'dwell';
    ui.marker.style.display = showMarker ? '' : 'none';
    if (showMarker) {
      ui.marker.style.left = smooth.x + 'px';
      ui.marker.style.top = smooth.y + 'px';
    }
    const canDwell = mode === 'dwell' && enabled;
    const hasPoint = canDwell && raw && smooth && !nearEdge(raw) && !nearEdge(smooth);
    const best = hasPoint ? nearest(smooth.x, smooth.y, 'dwell') : undefined;
    if (canDwell) releaseDwell(best, now);
    if (!canDwell || waitForMoveFrom || Date.now() < blockedUntil) {
      if (Date.now() >= blockedUntil - Math.max(0, settings.cooldownMs - 230)) paintProgress(0);
      return;
    }
    if (hasPoint) updateTracking(best, now);
    const rect = tracked && geometry(tracked);
    if (!rect) return;
    const accumulating = Boolean(hasPoint && best?.target === tracked);
    const next = clamp(progress + elapsed / settings.dwellMs * (accumulating ? 1 : -0.5), 0, 1);
    setProgress(next, next > 0 || accumulating ? rect : null);
    if (next === 1) activate(tracked, smooth, 'dwell');
  }

  function onPointerDown(event) {
    ignoredPress = Boolean(pointIsIgnored(event));
    if (event.pointerType !== 'touch') return;
    clearPointer();
    resetTracking();
    if (settings.input === 'auto' && mode !== 'tap') updateMode('tap');
  }

  function onVisibility() {
    if (!document.hidden) return;
    clearPointer();
    resetTracking();
  }

  function onPageShow(event) {
    if (!event.persisted) return;
    clearPointer();
    resetTracking();
    restoreSelection();
  }

  window.addEventListener('pageshow', onPageShow);
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerover', move, { passive: true });
  document.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.documentElement.addEventListener('pointerleave', clearPointer);
  window.addEventListener('blur', clearPointer);
  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('click', click);
  frame = requestAnimationFrame(tick);
  updateMode(mode);

  const inspection = {
    get mode() { return mode; },
    get targets() { return [...targets.keys()]; },
    get lastSelectedId() { return lastSelectedId; },
    get progress() { return progress; },
    get activeTargetId() { return tracked?.id ?? null; },
  };
  window.__gaze = inspection;
  return {
    addTarget(target) {
      hasRegisteredTargets = true;
      targets.set(target.id, target);
    },
    removeTarget(id) {
      if (tracked?.id === id) resetTracking();
      targets.delete(id);
    },
    clearTargets() {
      resetTracking();
      targets.clear();
      readyAt = performance.now();
    },
    // 次の画面で、見続けていた位置に操作ボタンが重なったときの誤決定を防ぐ。
    // もじばんなど、的を使わずに「いま見ている点」を使う画面のため（なめらかにした点。端は edge:true）
    getPoint() {
      if (!enabled || mode !== 'dwell' || !raw || !smooth) return null;
      return { x: smooth.x, y: smooth.y, edge: nearEdge(smooth) };
    },
    get mode() { return mode; },
    // px：目を動かしたとみなす距離（文字が小さい画面では短くする）。なしは60px
    waitForDwellMove(px) {
      if (hasRegisteredTargets && smooth) waitForMoveFrom ??= { ...smooth, time: Date.now(), source: 'dwell', px };
      release = undefined;
      resetTracking();
    },
    setEnabled(value) {
      enabled = value;
      if (!enabled) resetTracking();
    },
    setMagnet(value) {
      magnet = value;
    },
    destroy() {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerover', move);
      document.removeEventListener('pointerdown', onPointerDown);
      document.documentElement.removeEventListener('pointerleave', clearPointer);
      window.removeEventListener('blur', clearPointer);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('click', click);
      ui.layer.remove();
    },
  };
}
