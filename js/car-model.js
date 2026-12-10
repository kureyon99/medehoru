import * as THREE from 'three';
import { paints } from './car.js';

const shapes = {
  compact: { length: 3.65, cabX: -0.31, cabLength: 1.83, roof: 2.08, axle: 1.13 },
  truck: { length: 4.35, cabX: 0.94, cabLength: 1.63, roof: 2.28, axle: 1.46 },
  bus: { length: 4.75, cabX: 0, cabLength: 4.43, roof: 2.56, axle: 1.68 },
};

// The front faces +X so the same model can follow a heading on either world.
export function makeCarModel(design, cube = new THREE.BoxGeometry()) {
  const group = new THREE.Group();
  const materials = [];
  const rimGeometry = new THREE.CylinderGeometry(1, 1, 1, 12);
  rimGeometry.rotateX(Math.PI / 2);
  const treadGeometry = new THREE.CylinderGeometry(1, 1, 1, design.tires === 'trail' ? 8 : 12);
  treadGeometry.rotateX(Math.PI / 2);
  const material = (color, options = {}) => {
    const value = new THREE.MeshStandardMaterial({ color, roughness: 0.77, ...options });
    materials.push(value);
    return value;
  };
  function piece(paint, w, h, d, x, y, z, parent = group, geometry = cube) {
    const mesh = new THREE.Mesh(geometry, paint);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }
  const { length, cabX, cabLength, roof, axle } = shapes[design.shape] ?? shapes.compact;
  const front = length / 2;
  const bus = design.shape === 'bus';
  const truck = design.shape === 'truck';
  const radius = { regular: 0.42, wide: 0.54, trail: 0.50 }[design.tires];
  const width = design.tires === 'wide' ? 0.5 : 0.34;
  const [bodyColor, brightColor, darkColor] = paints[design.paint];
  const finish = design.paint === 'gold' ? { metalness: .27, roughness: .46 } : {};
  const body = material(bodyColor, finish);
  const bright = material(brightColor, finish);
  const dark = material(darkColor, finish);
  const cabin = material('#f5e7cd');
  const glass = material('#4e7880');
  const windshield = material('#729da1');
  const rubber = material('#343631');
  const trim = material('#524b3f');
  const alloy = material(design.tires === 'trail' ? '#be9353' : '#d8ccb3');
  const light = material('#ffe2aa', { emissive: '#f6bb63', emissiveIntensity: 0.07 });
  const tail = material('#a84c3c', { emissive: '#b65640', emissiveIntensity: 0.1 });

  piece(dark, length - 0.14, 0.26, 1.72, 0, 0.51, 0);
  piece(body, length, 0.70, 1.86, 0, 0.91, 0);
  piece(bright, length - 0.08, 0.10, 1.89, 0, 1.22, 0);
  piece(cabin, cabLength, roof - 1.24, 1.76, cabX, (1.24 + roof) / 2, 0);
  piece(bright, cabLength + 0.07, 0.13, 1.83, cabX, roof - 0.04, 0);
  const windowHeight = bus ? 0.63 : 0.48;
  const windowY = roof - 0.15 - windowHeight / 2;
  for (const z of [-0.887, 0.887]) {
    const sections = bus ? 4 : truck ? 1 : 2;
    const opening = (cabLength - 0.2) / sections;
    for (let i = 0; i < sections; i++) {
      const x = cabX - cabLength / 2 + 0.1 + (i + 0.5) * opening;
      piece(glass, opening - 0.09, windowHeight, 0.032, x, windowY, z);
      piece(windshield, opening - 0.19, 0.065, 0.04, x, windowY + windowHeight / 2 - 0.08, z);
    }
    piece(alloy, 0.19, 0.065, 0.043, cabX + 0.24, 1.36, z);
  }
  for (const sign of [-1, 1]) {
    piece(sign === 1 ? windshield : glass, 0.038, windowHeight, 1.47,
      cabX + sign * cabLength / 2, windowY, 0);
    piece(trim, 0.14, 0.17, 1.94, sign * front, 0.62, 0);
  }
  piece(trim, 0.07, 0.22, 0.68, front, 0.94, 0);
  piece(cabin, 0.07, 0.12, 0.35, -front - 0.015, 0.91, 0);
  for (const z of [-0.64, 0.64]) {
    piece(light, 0.09, 0.24, 0.34, front + 0.02, 1.00, z);
    piece(tail, 0.09, 0.22, 0.28, -front - 0.02, 0.99, z);
  }
  if (truck) {
    piece(trim, 1.67, 0.065, 1.57, -1.12, 1.27, 0);
    for (const z of [-0.83, 0.83]) piece(body, 1.91, 0.33, 0.15, -1.11, 1.39, z);
    piece(bright, 0.17, 0.29, 1.6, -2.04, 1.39, 0);
  }

  const wheels = [];
  let trimFocus;
  for (const x of [-axle, axle]) {
    for (const sign of [-1, 1]) {
      const wheel = new THREE.Group();
      wheel.position.set(x, radius, sign * 0.93);
      group.add(wheel);
      wheels.push(wheel);
      piece(rubber, radius, radius, width, 0, 0, 0, wheel, treadGeometry);
      piece(alloy, radius * 0.61, radius * 0.61, 0.035, 0, 0, sign * width / 2, wheel, rimGeometry);
      piece(trim, 0.13, 0.13, 0.045, 0, 0, sign * (width / 2 + 0.023), wheel, rimGeometry);
      if (design.tires === 'trail') {
        for (let i = 0; i < 8; i++) {
          const angle = i * Math.PI / 4;
          piece(trim, 0.14, 0.14, width + 0.09, 0.43 * Math.cos(angle), 0.43 * Math.sin(angle), 0, wheel);
        }
      }
    }
  }

  if (design.trim === 'flag') {
    trimFocus = [cabX - 0.57, roof + 0.61, -0.39];
    piece(alloy, 0.074, 0.99, 0.074, cabX - 0.46, roof + 0.47, -0.39);
    piece(material('#c98b42'), 0.63, 0.34, 0.10, cabX - 0.74, roof + 0.77, -0.39);
    piece(material('#f4ce89'), 0.18, 0.34, 0.105, cabX - 0.57, roof + 0.77, -0.39);
  }
  if (design.trim === 'lights') {
    trimFocus = [cabX + 0.44, roof + 0.07, 0];
    piece(trim, 0.33, 0.10, 1.25, cabX + 0.38, roof + 0.06, 0);
    const roofLamp = material('#ffd34e', { emissive: '#f9b846', emissiveIntensity: 0.29 });
    for (const z of [-0.4, 0.4]) {
      piece(trim, 0.32, 0.32, 0.43, cabX + 0.42, roof + 0.22, z);
      piece(roofLamp, 0.13, 0.26, 0.36, cabX + 0.57, roof + 0.22, z);
    }
  }
  if (design.trim === 'cargo') {
    trimFocus = [cabX - 0.06, roof + 0.10, 0];
    const wood = material('#ab7f51');
    piece(trim, 1.12, 0.09, 1.35, cabX, roof + 0.055, 0);
    piece(wood, 0.79, 0.31, 1.08, cabX - 0.06, roof + 0.24, 0);
    for (const z of [-0.35, 0.35]) piece(alloy, 0.81, 0.045, 0.075, cabX - 0.06, roof + 0.41, z);
  }
  if (design.trim === 'wing') {
    const height = bus ? roof : 1.39;
    trimFocus = [-front + 0.35, height + 0.12, 0];
    for (const z of [-0.54, 0.54]) piece(trim, 0.13, 0.30, 0.10, -front + 0.23, height + 0.07, z);
    piece(dark, 0.44, 0.13, 2.04, -front + 0.21, height + 0.26, 0);
    for (const z of [-1.02, 1.02]) piece(bright, 0.43, 0.23, 0.08, -front + 0.21, height + 0.26, z);
  }
  if (design.trim === 'lightbar') {
    trimFocus = [cabX + .48, roof + .22, 0];
    const lens = material('#ffdb79', { emissive: '#eeb550', emissiveIntensity: .25 });
    piece(alloy, .38, .1, 1.62, cabX + .38, roof + .06, 0);
    piece(trim, .34, .22, 1.65, cabX + .40, roof + .21, 0);
    for (let i = -3; i <= 3; i++) piece(lens, .07, .15, .177, cabX + .59, roof + .21, i * .219);
  }
  if (design.trim === 'rack') {
    trimFocus = [cabX, roof + .24, 0];
    const rack = material('#a7794c');
    for (const z of [-.57, .57]) piece(trim, 1.52, .17, .09, cabX, roof + .19, z);
    for (const x of [-.57, -.27, .03, .33, .63]) piece(rack, .19, .10, 1.21, cabX + x, roof + .15, 0);
    for (const x of [-.7, .72]) piece(trim, .10, .17, 1.21, cabX + x, roof + .19, 0);
  }

  return {
    group, light, radius, wheels, trimFocus,
    dispose() {
      rimGeometry.dispose();
      treadGeometry.dispose();
      materials.forEach((value) => value.dispose());
    },
  };
}
