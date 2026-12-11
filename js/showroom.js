import * as THREE from 'three';
import { makeCarModel } from './car-model.js';

export const showroomSeconds = 20;

export function showroomRoll(seconds) {
  const t = Math.max(0, Math.min(1, (seconds - 15) / (showroomSeconds - 15)));
  return t === 1 ? 0 : .82 * Math.sin(Math.PI * t) ** 2;
}

export function studioLights(scene) {
  scene.add(new THREE.HemisphereLight('#fffbf0', '#a69781', 1.55));
  const key = new THREE.DirectionalLight('#fff1db', 2.15);
  key.position.set(-3, 9, 6);
  const fill = new THREE.DirectionalLight('#e4eee4', 0.90);
  fill.position.set(7, 5, -5);
  scene.add(key, fill);
  return key;
}

export function createShowroom(renderer, design) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#eee0c9');
  scene.fog = new THREE.FogExp2('#eee0c9', 0.038);
  const key = studioLights(scene);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 23 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.023;
  key.shadow.bias = -0.00025;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const geometries = [];
  const materials = [];
  const geometry = (value) => { geometries.push(value); return value; };
  const matte = (color, properties = {}) => {
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.91, ...properties });
    materials.push(material);
    return material;
  };
  const cube = geometry(new THREE.BoxGeometry());
  function box(material, w, h, d, x, y, z, parent = scene) {
    const mesh = new THREE.Mesh(cube, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
  const floorTile = document.createElement('canvas');
  floorTile.width = floorTile.height = 128;
  const ctx = floorTile.getContext('2d');
  ctx.fillStyle = '#fff5e3';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 490; i++) {
    ctx.fillStyle = ['#e6d4b9', '#f5e7cf', '#fff9ed'][i % 3];
    ctx.fillRect((i * 311 + i * i * 13) % 128, (i * 709 + i * i * 7) % 128, 2, 2);
  }
  const speckles = new THREE.CanvasTexture(floorTile);
  speckles.colorSpace = THREE.SRGBColorSpace;
  speckles.wrapS = speckles.wrapT = THREE.RepeatWrapping;
  speckles.repeat.set(26, 26);
  const floor = new THREE.Mesh(geometry(new THREE.PlaneGeometry(55, 55)), matte('#e5d4b9', { map: speckles }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const wall = matte('#dcc4a1');
  const cream = matte('#f2dfbe');
  const recessed = matte('#bda886');
  const rail = matte('#b49b76');
  box(wall, 26, 11, 0.5, 0, 5.5, -8.8);
  box(wall, 0.5, 11, 24, -10.3, 5.5, 1);
  box(rail, 25, 0.2, 0.45, -0.5, 0.13, -8.4);
  box(rail, 0.45, 0.2, 23, -9.93, 0.13, 1);
  for (const x of [-8.5, -4.25, 0, 4.25, 8.5]) {
    box(recessed, 3.98, 4.5, 0.12, x, 3.5, -8.48);
    box(cream, 3.75, 4.27, 0.18, x, 3.58, -8.40);
  }
  for (const z of [-5.5, -1.4, 2.7, 6.8]) box(cream, 0.19, 4.35, 3.68, -9.99, 3.56, z);

  const turntable = new THREE.Group();
  scene.add(turntable);
  function disk(parent, radius, h, y, material) {
    const mesh = new THREE.Mesh(geometry(new THREE.CylinderGeometry(radius, radius, h, 48)), material);
    mesh.position.y = y;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }
  disk(scene, 3.65, 0.25, 0.14, matte('#927553'));
  disk(scene, 3.52, 0.15, 0.34, matte('#c49e72'));
  disk(turntable, 3.28, 0.22, 0.46, matte('#b7875f'));
  disk(turntable, 3.26, 0.04, 0.58, matte('#e5c7a0'));
  const lamp = matte('#f0d3a0', { emissive: '#e7aa5f', emissiveIntensity: 0.43 });
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8;
    const segment = new THREE.Group();
    segment.rotation.y = angle;
    box(lamp, 0.34, 0.05, 0.095, 0, 0.422, 3.44, segment);
    scene.add(segment);
  }
  const car = makeCarModel(design, cube);
  car.group.position.y = 0.61;
  turntable.add(car.group);

  const positions = new Float32Array(24 * 3);
  const dustGeometry = geometry(new THREE.BufferGeometry());
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
    color: '#fff1cb', size: 0.038, opacity: 0.57, transparent: true, depthWrite: false,
  }));
  materials.push(dust.material);
  dust.frustumCulled = false;
  scene.add(dust);

  const camera = new THREE.PerspectiveCamera(33, 1, 0.3, 75);
  let previous;
  let frames = 0;
  let total = 0;
  let shadowAt = -Infinity;
  let shadowInterval = 48;
  function render(seconds, now) {
    const step = now - previous;
    previous = now;
    if (shadowInterval === 48 && step > 0 && step < 180) {
      total += step;
      if (++frames === 32) {
        if (total / frames > 25) shadowInterval = 125;
        total = frames = 0;
      }
    }
    const turnTime = Math.min(15, seconds);
    const turning = turnTime < 13 ? turnTime : 14 - ((15 - turnTime) / 2) ** 2;
    turntable.rotation.y = 1.55 + turning * .35;
    const distance = showroomRoll(seconds);
    car.group.position.x = distance;
    car.poseWheels(distance, 1);
    const lift = (1 - Math.cos(seconds * Math.PI / 10)) / 2;
    const closer = (1 - Math.cos(seconds * Math.PI / 13)) / 2;
    camera.position.set(7.6 - closer * 0.85, 5.4 + lift * 1.55, 10.4 - closer * 1.45);
    camera.lookAt(0, 1.12, 0);
    for (let i = 0; i < positions.length; i += 3) {
      const angle = i * 2.4 + seconds * 0.095;
      const radius = 2.35 + (i % 5) * 0.47;
      positions[i] = Math.cos(angle) * radius;
      positions[i + 1] = 1.35 + (i % 11) * 0.23 + 0.15 * Math.sin(angle * 0.8);
      positions[i + 2] = Math.sin(angle) * radius;
    }
    dustGeometry.attributes.position.needsUpdate = true;
    if (now - shadowAt >= shadowInterval) {
      renderer.shadowMap.needsUpdate = true;
      shadowAt = now;
    }
    renderer.render(scene, camera);
  }
  return {
    render,
    resize(aspect) {
      camera.aspect = aspect;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(33 * Math.PI / 360) * Math.max(1, 1.20 / aspect)));
      camera.updateProjectionMatrix();
    },
    dispose() {
      car.dispose();
      speckles.dispose();
      key.shadow.dispose();
      materials.forEach((value) => value.dispose());
      geometries.forEach((value) => value.dispose());
    },
  };
}
