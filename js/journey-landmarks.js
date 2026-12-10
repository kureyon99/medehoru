import * as THREE from 'three';
import { townLamps } from './bigworld.js';
import { fade } from './journey-route.js';

export function createJourneyLandmarks(scene, reducedMotion) {
  const shade = scene.children.find((object) => object.isHemisphereLight);
  const sun = scene.children.find((object) => object.isDirectionalLight);
  const cube = new THREE.BoxGeometry();
  function bulb(x, y, z, width, height, depth) {
    const material = new THREE.MeshStandardMaterial({
      color: '#d6b884', roughness: 0.78, emissive: '#ffd27d', emissiveIntensity: 0,
    });
    const mesh = new THREE.Mesh(cube, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    scene.add(mesh);
    return material;
  }

  const lightPicture = document.createElement('canvas');
  lightPicture.width = lightPicture.height = 64;
  const drawing = lightPicture.getContext('2d');
  const gradient = drawing.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, '#ffc778a0');
  gradient.addColorStop(0.52, '#ffcb803c');
  gradient.addColorStop(1, '#ffcb8000');
  drawing.fillStyle = gradient;
  drawing.fillRect(0, 0, 64, 64);
  const lightMap = new THREE.CanvasTexture(lightPicture);
  lightMap.colorSpace = THREE.SRGBColorSpace;
  const lightPlane = new THREE.PlaneGeometry(4.6, 4.6);
  const lamps = townLamps.slice().sort((a, b) => a[1] - b[1]).map(([x, z, direction]) => {
    const lens = bulb(x + direction * 0.62, 4.255, z, 0.368, 0.157, 0.318);
    const material = new THREE.MeshBasicMaterial({
      map: lightMap, transparent: true, opacity: 0, depthWrite: false,
    });
    const glow = new THREE.Mesh(lightPlane, material);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(x + direction * 0.95, 1.532, z);
    glow.visible = false;
    scene.add(glow);
    return { lens, glow };
  });
  const beacon = bulb(-49, 7.985, 24, 1.87, 0.97, 1.87);

  const flagPicture = document.createElement('canvas');
  flagPicture.width = 64;
  flagPicture.height = 32;
  const paint = flagPicture.getContext('2d');
  paint.fillStyle = '#b76043';
  paint.fillRect(0, 0, 64, 32);
  paint.fillStyle = '#df8f62';
  paint.fillRect(0, 25, 64, 7);
  paint.fillStyle = '#f3d488';
  paint.fillRect(14, 8, 14, 14);
  const weave = new THREE.CanvasTexture(flagPicture);
  weave.colorSpace = THREE.SRGBColorSpace;
  const fabric = new THREE.PlaneGeometry(1.75, 0.92, 12, 3).translate(0.875, 0, 0);
  const flag = new THREE.Mesh(fabric, new THREE.MeshStandardMaterial({
    map: weave, side: THREE.DoubleSide, roughness: 0.94,
  }));
  flag.position.set(47.96, 6.36, 26.15);
  scene.add(flag);
  const vertices = fabric.attributes.position;

  function update(route, seconds) {
    const after = route ? seconds - route.duration : -1;
    const light = (id) => {
      if (route?.to === id && after >= 0) return fade(after / 7.5);
      if (route?.from === id) return 1 - fade(seconds / 4.5);
      return 0;
    };
    const evening = light('town');
    shade.intensity = 1.65 - evening * 0.37;
    sun.intensity = 2.15 - evening * 0.41;
    lamps.forEach(({ lens, glow }, i) => {
      const on = fade((evening - 0.062 * i) / 0.55);
      lens.emissiveIntensity = 1.45 * on;
      glow.material.opacity = 0.68 * on;
      glow.visible = on > 0;
    });
    beacon.emissiveIntensity = 0.13 + light('sea') * 0.88;

    if (!reducedMotion && ((route?.to === 'school' && after >= -4) || route?.from === 'school')) {
      for (let i = 0; i < vertices.count; i++) {
        const x = vertices.getX(i);
        const bend = Math.sin(x * 3.1 - seconds * 2.4) * x;
        vertices.setZ(i, bend * 0.17);
        vertices.setY(i, 0.46 - Math.floor(i / 13) * (0.92 / 3) + bend * 0.045);
      }
      vertices.needsUpdate = true;
      fabric.computeVertexNormals();
    }
  }
  return { update };
}
