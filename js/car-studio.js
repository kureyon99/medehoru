import * as THREE from 'three';
import { makeCarModel } from './car-model.js';
import { carDrawing } from './car.js';
import { createCarSceneSvg } from './car-scene-svg.js';
import { createShowroom, studioLights } from './showroom.js';
import { createTestDrive, driveSeconds } from './test-drive.js';

export function createCarStudio(view, { reducedMotion, fast, onRenderer }) {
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
  let thumbnails = [];

  function paintCards(cards, part) {
    thumbnails = [];
    const drawables = cards.map(({ button, design }) => {
      button.insertAdjacentHTML('afterbegin', carDrawing(design));
      return { picture: button.firstElementChild, design };
    });
    if (!renderer) return;
    const preview = new THREE.Scene();
    studioLights(preview);
    const camera = new THREE.OrthographicCamera(-3.18, 3.18, 2.27, -2.27, 0.3, 28);
    if (part === 'trim') camera.position.set(-6.4, 5.35, 8.1);
    else camera.position.set(6.4, 4.6, 8.1);
    camera.lookAt(0, 1.32, 0);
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
    scene = createCarSceneSvg(view, active.kind, active.design, reducedMotion);
    resize();
  }

  function animate(now) {
    if (document.hidden) {
      previous = undefined;
    } else {
      elapsed += Math.min(100, Math.max(0, now - (previous ?? now)));
      previous = now;
      const progress = Math.min(1, elapsed / active.duration);
      seconds = progress * active.seconds;
      scene.render(seconds, now);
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
    const total = kind === 'drive' ? driveSeconds : reducedMotion ? 0 : 20;
    const duration = fast ? (kind === 'drive' ? 2600 : 2200) : (total || 2) * 1000;
    active = { kind, design, seconds: total, duration };
    done = onDone;
    previous = undefined;
    elapsed = seconds = 0;
    if (renderer) {
      try {
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.toneMappingExposure = 1;
        scene = kind === 'drive' ? createTestDrive(renderer, design, reducedMotion) : createShowroom(renderer, design);
        view.replaceChildren(canvas);
      } catch {
        dropRenderer();
        onRenderer('svg');
      }
    }
    if (!renderer) scene = createCarSceneSvg(view, kind, design, reducedMotion);
    resize();
    frame = requestAnimationFrame(animate);
  }

  canvas.addEventListener('webglcontextlost', lost);
  window.addEventListener('resize', resize);
  return {
    paintCards,
    start,
    destroy() {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      scene?.dispose();
      dropRenderer();
      view.replaceChildren();
    },
  };
}
