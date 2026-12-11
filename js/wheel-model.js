import * as THREE from 'three';
import { tireRubber, tireStyles, tireSteer, wheelAngle } from './wheel-style.js';

// ゴム、リム、スポーク、ブロックを頂点色で一つの形にまとめる。
function wheelGeometry(tires) {
  const { radius, width, sides, rim, face, blocks } = tireStyles[tires];
  const positions = [], normals = [], colors = [];
  const paint = new THREE.Color();
  function append(source, color) {
    const geometry = source.toNonIndexed();
    const vertices = geometry.getAttribute('position');
    const directions = geometry.getAttribute('normal');
    paint.set(color);
    for (let i = 0; i < vertices.count; i++) {
      positions.push(vertices.getX(i), vertices.getY(i), vertices.getZ(i));
      normals.push(directions.getX(i), directions.getY(i), directions.getZ(i));
      colors.push(paint.r, paint.g, paint.b);
    }
    source.dispose();
    geometry.dispose();
  }
  function disk(size, depth, z, segments, color) {
    const cylinder = new THREE.CylinderGeometry(radius * size, radius * size, depth, segments);
    cylinder.rotateX(Math.PI / 2);
    cylinder.translate(0, 0, z);
    append(cylinder, color);
  }
  function block(x, y, w, h, d, z, angle, color) {
    const cube = new THREE.BoxGeometry(radius * w, radius * h, d);
    cube.rotateZ(angle * Math.PI / 180);
    cube.translate(radius * x, radius * y, z);
    append(cube, color);
  }
  const outer = width / 2;
  disk(1, width, 0, sides, tireRubber);
  disk(.68, .034, outer, sides, rim);
  disk(.575, .034, outer + .011, sides, face);
  if (tires === 'trail') {
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      block(.867 * Math.sin(angle), .867 * Math.cos(angle), .30, .205,
        width + .05, 0, -30 * i, i % 2 ? '#4a493d' : '#414338');
    }
  }
  for (const [x, y, w, h, color, angle = 0] of blocks) {
    // スポークはリムに、色付きの目印は外周に載せる。
    const z = Math.hypot(x, y) > .7 ? outer + .022 : outer + (w < .3 && x === 0 && y === 0 ? .047 : .037);
    block(x, y, w, h, .019, z, angle, color);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

export function makeWheels(body, axle, tires) {
  const { radius } = tireStyles[tires];
  const geometry = wheelGeometry(tires);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .79 });
  const wheels = [];
  const rollers = [];
  for (const x of [-axle, axle]) {
    for (const side of [-1, 1]) {
      const wheel = new THREE.Group();
      wheel.position.set(x, radius, side * .93);
      const roller = new THREE.Mesh(geometry, material);
      roller.scale.z = side;
      roller.castShadow = roller.receiveShadow = true;
      wheel.add(roller);
      body.add(wheel);
      wheels.push(wheel);
      rollers.push(roller);
    }
  }
  return {
    wheels,
    pose(distance, scale, curvature = 0, speed = 0) {
      const roll = -wheelAngle(distance, tires, scale);
      const steer = -tireSteer(curvature, 2 * axle * scale, speed);
      for (const roller of rollers) roller.rotation.z = roll;
      wheels[2].rotation.y = wheels[3].rotation.y = steer;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
