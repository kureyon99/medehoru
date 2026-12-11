import * as THREE from 'three';
import { makeCarModel } from './car-model.js';
import { carDrawing } from './car.js';
import { createCarSceneSvg } from './car-scene-svg.js';
import { createDestinationDrive } from './destination-drive.js';
import { arrivalSeconds, islandArrivalSeconds } from './journey-route.js';
import { createJourneySvg } from './journey-svg.js';
import { createShowroom, showroomSeconds, studioLights } from './showroom.js';
import { createTestDrive, driveSeconds } from './test-drive.js';
import { maxDrivingFrameSeconds } from './road-motion.js';

export function createCarStudio(view, { reducedMotion, fast, onRenderer, buildings }) {
  const canvas = document.createElement('canvas');
  let renderer;
  try {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (context) renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  } catch {
    // The SVG cards and route stay available if WebGL preparation fails.
  }
  if (renderer) renderer.toneMapping = THREE.ACESFilmicToneMapping;
  onRenderer(renderer ? 'webgl' : 'svg');

  let scene;
  let active;
  let frame;
  let previous;
  let elapsed;
  let seconds;
  let done;
  let onFrame;
  let thumbnails = [];

  function paintCards(cards, part) {
    thumbnails = [];
    const drawables = cards.map(({ button, design }) => {
      button.insertAdjacentHTML('afterbegin', carDrawing(design, part));
      return { picture: button.firstElementChild, design };
    });
    if (!renderer) return;
    const preview = new THREE.Scene();
    studioLights(preview);
    const camera = new THREE.OrthographicCamera(-3.18, 3.18, 2.27, -2.27, 0.3, 28);
    const focus = new THREE.Vector3();
    const cube = new THREE.BoxGeometry();
    renderer.setPixelRatio(1);
    renderer.setSize(392, 280, false);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = false;
    for (const { picture, design } of drawables) {
      const thumbnail = document.createElement('canvas');
      thumbnail.width = 392;
      thumbnail.height = 280;
      thumbnail.className = 'car-thumbnail';
      thumbnail.setAttribute('aria-hidden', 'true');
      const drawing = thumbnail.getContext('2d');
      if (!drawing) continue;
      const car = makeCarModel(design, cube);
      focus.set(0, 1.37, 0);
      camera.position.set(6.4, 3.7, 8.1);
      camera.zoom = 1;
      if (part === 'tires') {
        focus.copy(car.wheels[3].position);
        focus.y += 0.22;
        camera.position.set(3.15, 1.62, 8.7);
        camera.zoom = 2.45;
      } else if (part === 'trim') {
        focus.fromArray(car.trimFocus);
        camera.position.set(design.trim === 'wing' ? -6.2 : 6.6, 5.3, 7.3);
        camera.zoom = 2.1;
      }
      camera.position.add(focus);
      camera.lookAt(focus);
      camera.updateProjectionMatrix();
      preview.add(car.group);
      renderer.render(preview, camera);
      drawing.drawImage(canvas, 0, 0);
      preview.remove(car.group);
      car.dispose();
      picture.replaceWith(thumbnail);
      thumbnails.push({ picture, thumbnail });
    }
    cube.dispose();
  }

  function resize() {
    if (!scene) return;
    const { clientWidth: width, clientHeight: height } = view;
    if (!width || !height) return;
    renderer?.setSize(width, height, false);
    scene.resize(width / height);
    scene.render(seconds, performance.now());
  }

  function dropRenderer() {
    if (!renderer) return;
    canvas.removeEventListener('webglcontextlost', lost);
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    renderer = undefined;
  }

  function lost(event) {
    event.preventDefault();
    scene?.dispose();
    dropRenderer();
    onRenderer('svg');
    for (const { picture, thumbnail } of thumbnails) thumbnail.replaceWith(picture);
    thumbnails = [];
    if (!active) return;
    scene = active.kind === 'journey'
      ? createJourneySvg(view, active.design, reducedMotion, buildings)
      : createCarSceneSvg(view, active.kind, active.design, reducedMotion, buildings);
    if (active.route) scene.setRoute(active.route, active.spots, active.travelled);
    resize();
  }

  function animate(now) {
    if (document.hidden) {
      previous = undefined;
    } else {
      const limit = active.kind === 'showroom' ? 100 : maxDrivingFrameSeconds * 1000;
      elapsed += Math.min(limit, Math.max(0, now - (previous ?? now)));
      previous = now;
      const progress = Math.min(1, elapsed / active.duration);
      seconds = active.timeAt ? active.timeAt(Math.min(elapsed, active.duration)) : progress * active.seconds;
      scene.render(seconds, now);
      onFrame?.(seconds);
      if (progress === 1) {
        done();
        return;
      }
    }
    frame = requestAnimationFrame(animate);
  }

  function start(kind, design, onDone) {
    cancelAnimationFrame(frame);
    scene?.dispose();
    thumbnails = [];
    const total = kind === 'drive' ? driveSeconds : reducedMotion ? 0 : showroomSeconds;
    const duration = fast ? (kind === 'drive' ? 2600 : 2200) : (total || 2) * 1000;
    active = { kind, design, seconds: total, duration };
    done = onDone;
    onFrame = undefined;
    previous = undefined;
    elapsed = seconds = 0;
    if (renderer) {
      try {
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.toneMappingExposure = 1;
        scene = kind === 'drive'
          ? createTestDrive(renderer, design, reducedMotion, buildings) : createShowroom(renderer, design);
        view.replaceChildren(canvas);
      } catch {
        dropRenderer();
        onRenderer('svg');
      }
    }
    if (!renderer) scene = createCarSceneSvg(view, kind, design, reducedMotion, buildings);
    resize();
    frame = requestAnimationFrame(animate);
  }

  function prepareJourney(design) {
    active = { kind: 'journey', design, travelled: 0 };
    seconds = 0;
    if (renderer) {
      try {
        scene = createDestinationDrive(view, renderer, design, reducedMotion, buildings);
      } catch {
        dropRenderer();
        onRenderer('svg');
      }
    }
    if (!renderer) scene = createJourneySvg(view, design, reducedMotion, buildings);
    resize();
  }

  function driveTo(route, spots, update, onDone) {
    cancelAnimationFrame(frame);
    const settle = route.to === 'island' ? islandArrivalSeconds : arrivalSeconds;
    const driveMs = fast ? 3300 : route.duration * 1000;
    const settleMs = fast ? 1700 : settle * 1000;
    active.travelled += active.route?.length ?? 0;
    Object.assign(active, {
      route, spots, duration: driveMs + settleMs,
      timeAt: (ms) => ms < driveMs ? route.duration * ms / driveMs
        : route.duration + settle * (ms - driveMs) / settleMs,
    });
    done = onDone;
    onFrame = update;
    previous = undefined;
    elapsed = seconds = 0;
    scene.setRoute(route, spots, active.travelled);
    frame = requestAnimationFrame(animate);
  }

  canvas.addEventListener('webglcontextlost', lost);
  window.addEventListener('resize', resize);
  return {
    paintCards,
    start,
    prepareJourney,
    driveTo,
    clearScene() {
      cancelAnimationFrame(frame);
      scene?.dispose();
      scene = active = undefined;
      view.replaceChildren();
    },
    destroy() {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      scene?.dispose();
      dropRenderer();
      view.replaceChildren();
    },
  };
}
