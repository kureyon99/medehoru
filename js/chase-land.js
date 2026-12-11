import * as THREE from 'three';

const length = 16;
const cream = '#efe4cf';
const grass = [
  ['#a1b472', '#acbc7d', '#879e64'],
  ['#a6b17a', '#b6bc83', '#91a36e'],
  ['#96a885', '#a5b491', '#819477'],
];

function speckles() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2f0eb';
  ctx.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = ['#dee0d7', '#e7e5de', '#fffdf6', '#f9f8f1'][i % 4];
    ctx.fillRect((i * 17 + i * i) % 32, (i * 13 + i * i * 3) % 32, 1 + i % 3, 1 + i % 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  return map;
}

export function createChaseLand(scene, renderer) {
  const geometry = new THREE.BoxGeometry();
  const map = speckles();
  const material = new THREE.MeshStandardMaterial({ map, roughness: .92 });
  const sun = new THREE.DirectionalLight('#fff1db', 1.95);
  const chunks = new Map();
  const stamp = new THREE.Object3D();
  const tint = new THREE.Color();
  let course, middle, previous, total = 0, frames = 0;
  scene.background = new THREE.Color(cream);
  scene.fog = new THREE.Fog(cream, 31, 72);
  scene.add(new THREE.HemisphereLight('#fff4e6', '#94816a', 1.83), sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 2;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 110 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .047;
  sun.shadow.bias = -.0002;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  function makeChunk(index) {
    const ground = [], details = [];
    const put = (x, y, z, w, h, d, color, angle = 0) => details.push([x, y + h / 2, z, w, h, d, color, angle]);
    const slab = (x, y, z, w, h, d, color, angle = 0) => ground.push([x, y + h / 2, z, w, h, d, color, angle]);
    const colors = grass[course.index];
    const start = index * length;
    for (let i = 0; i < length; i += 2) {
      const s = start + i + 1;
      const { x, z, heading } = course.roadPosition(s);
      const seam = (i % 4) * .001;
      if (course.index === 0) slab(x - .2, -.44, z, 29.4, .35 + seam, 2.18, colors[0]);
      else slab(x + 3, -.44, z, 35, .35 + seam, 2.18, colors[0]);
      slab(x, -.17 + seam, z, 7.45, .16, 2.28, '#c9ba96', -heading);
      const inTunnel = course.tunnel && s >= course.tunnel.entry && s < course.tunnel.exit;
      slab(x, -.09 + seam, z, 6.55, .09, 2.30, inTunnel ? '#5d625a' : '#77796f', -heading);
      if ((i % 4 === 0) && !course.tunnel) slab(x, .001, z, .78, .015, .11, '#e4d6ae', -heading);
      if (course.tunnel && s >= 7) {
        for (const side of [-1, 1]) slab(x + side * .67, .006, z, 2, .045, .13, '#927a59', -heading);
        slab(x, .004, z, .17, .03, 1.9, '#a48a66', -heading);
      }
    }

    function tree(x, z, height, colors) {
      put(x, 0, z, .47, height * .64, .45, '#887057');
      put(x, height * .42, z, height * .7, height * .36, height * .62, colors[0]);
      put(x + .19, height * .72, z + .09, height * .49, height * .26, height * .46, colors[1]);
      put(x - height * .23, height * .52, z + .28, height * .31, height * .24, height * .46, colors[1]);
    }

    for (let i = 0; i < 4; i++) {
      const s = start + 2 + i * 4;
      const { x, z } = course.roadPosition(s);
      if (!course.tunnel || s < course.tunnel.entry - 6 || s > course.tunnel.exit + 6) {
        const edge = course.index === 0 ? 7.8 : 7.1;
        tree(x + edge + (i % 3) * 2.65, z, 2.6 + (i % 3) * .9,
          course.index === 1 ? ['#9a9f59', '#c2ab60'] : ['#5f885e', '#7a9a64']);
        slab(x + edge + (i % 3) * 2.65, -.075, z, 3.55, .035, 2.95, colors[i % 2 + 1]);
      }
      // 手前の路肩は低い草と石にして、2台の見通しを保つ。
      put(x - 4.3 - i % 2, 0, z, .54, .28 + i % 2 * .2, .44, i % 2 ? '#a3a898' : '#84985c');
      put(x + 4.04, 0, z, .19, .68, .20, '#d6c3a1');
      put(x + 4.04, .56, z, .23, .16, .24, '#b2834d');
      if (course.index === 0) {
        const shore = x + 15;
        slab(shore + 5, -.31 + i * .001, z, 10.8, .12, 4.3, '#96b7b5');
        slab(shore - .3, -.24, z, 1.65, .10 + i * .001, 4.3, '#d3bf91');
        slab(shore + 2.6 + i % 2, -.17, z + .3, 1.8, .025, .08, '#c3d0bf');
      }
      if (course.index === 1 && index % 2 === 1) {
        put(x + 7.8, 0, z, .22, .91, .24, '#b08a62');
        put(x + 7.8, .58, z + 1.8, .16, .14, 3.65, '#c5a076');
      }
    }

    const landmark = course.roadPosition(start + 8);
    if (course.index === 0 && index % 3 === 1) {
      const x = landmark.x + 12.1, z = landmark.z;
      put(x, 0, z, 3.2, .42, 3.2, '#aaa18b');
      put(x, .42, z, 1.8, 1.15, 1.85, '#f3e5cb');
      put(x, 1.57, z, 1.8, 1.14, 1.85, '#aa7356');
      put(x, 2.71, z, 1.8, 1.31, 1.85, '#f3e5cb');
      put(x, 4.02, z, 2.15, .19, 2.23, '#a4977f');
      put(x, 4.21, z, 1.24, .69, 1.42, '#e6bc72');
      put(x, 4.9, z, 1.89, .36, 1.92, '#8f654e');
      put(x, 5.26, z, 1.0, .22, 1.02, '#a77756');
    } else if (course.index === 1 && index % 3 === 0) {
      const x = landmark.x + 13.1, z = landmark.z;
      put(x, 0, z, 4.8, 2.43, 3.3, '#c3a67d');
      put(x, 2.43, z, 5.2, .36, 3.6, '#96664f');
      put(x, 2.79, z, 4.86, .39, 2.57, '#a67555');
      put(x, 3.18, z, 4.64, .38, 1.13, '#b0835d');
      put(x - 1.45, .12, z + 1.66, 1.25, 1.35, .055, '#775b46');
      put(x + .84, 1.2, z + 1.66, .66, .58, .055, '#8ca1a0');
    }

    if (course.tunnel && index === Math.floor(course.tunnel.entry / length)) {
      const { entry, exit } = course.tunnel;
      const { x } = course.roadPosition(entry);
      const z = -(entry + exit) / 2;
      const depth = exit - entry;
      // 山を手前で断面にし、出口と自分の車を同じ画面で見せる。
      put(x + 4.15, 0, z, 1.18, 4.3, depth, '#938b79');
      put(x + 7.4, 0, z - .6, 5.5, 5.0, depth + 2.2, '#7d8675');
      put(x + 8.27, 4.95, z - 1.1, 6.8, 1.23, depth - .8, '#8fa07a');
      put(x + 7.1, 6.15, z - 1.26, 4.1, .96, depth - 3, '#a0ad87');
      put(x + 12.1, 0, z + 1.7, 5.8, 3.6, depth + 5.8, '#7f896f');
      put(x + 12.5, 3.59, z + 1.3, 4.73, .91, depth + 2.2, '#9bac80');
      put(x + 11.3, 4.48, z - .6, 3.7, 1.68, depth - .8, '#a1ae83');
      put(x + 2.17, 3.93, z, 6.4, .63, depth, '#a39b88');
      put(x + 2.63, 4.54, z - .5, 5.6, .36, depth - .9, '#95a380');
      for (const s of [entry, exit]) {
        put(x + 1.52, 3.88, -s, 5.08, .67, .72, '#c2b092');
        put(x + 3.83, 0, -s, .56, 3.9, .71, '#c2b092');
        put(x + 3.83, 2.74, -s - .42, .26, .32, .24, '#e8bd6d');
        // 手前の柱を低く切り、入口と出口を通る車の見通しを保つ。
        put(x - 3.83, 0, -s, .66, 1.55, .78, '#c2b092');
        put(x - 3.83, 1.49, -s, .74, .12, .86, '#e2c8a2');
      }
      for (let s = entry + 1; s < exit; s += 2) put(x + 3.46, 2.72, -s, .16, .25, .28, '#debb78');
    }

    const group = new THREE.Group();
    for (const [items, castShadow] of [[ground, false], [details, true]]) {
      const mesh = new THREE.InstancedMesh(geometry, material, items.length);
      items.forEach(([x, y, z, w, h, d, color, angle], i) => {
        stamp.position.set(x, y, z);
        stamp.scale.set(w, h, d);
        stamp.rotation.y = angle;
        stamp.updateMatrix();
        mesh.setMatrixAt(i, stamp.matrix);
        mesh.setColorAt(i, tint.set(color));
      });
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    scene.add(group);
    return group;
  }

  function release(group) {
    scene.remove(group);
    group.children.forEach((mesh) => mesh.dispose());
  }

  function update(next, focus, now) {
    if (course !== next) {
      chunks.forEach(release);
      chunks.clear();
      course = next;
      middle = undefined;
    }
    const visible = Math.floor(focus / length);
    if (visible !== middle) {
      middle = visible;
      // 描画範囲と霧の手前にある分だけ保持する。
      const near = visible - (course.tunnel ? 3 : 1);
      const tunnelIndex = course.tunnel && Math.floor(course.tunnel.entry / length);
      const tunnelVisible = course.tunnel && tunnelIndex <= visible + 3 && course.tunnel.exit >= near * length;
      if (tunnelVisible && !chunks.has(tunnelIndex)) chunks.set(tunnelIndex, makeChunk(tunnelIndex));
      for (let i = near; i <= visible + 3; i++) {
        if (!chunks.has(i)) chunks.set(i, makeChunk(i));
      }
      for (const [i, group] of chunks) {
        if ((i >= near && i <= visible + 3) || (tunnelVisible && i === tunnelIndex)) continue;
        release(group);
        chunks.delete(i);
      }
      const { x, z } = course.roadPosition((visible + 1) * length);
      sun.target.position.set(x, 0, z);
      sun.position.set(x - 20, 31, z + 13);
      renderer.shadowMap.needsUpdate = true;
    } else if (focus >= (visible + .5) * length && !chunks.has(visible + 4)) {
      // 霧の先の次区画を先に作り、影の更新とは別のフレームにする。
      chunks.set(visible + 4, makeChunk(visible + 4));
    }
    const delta = now - previous;
    previous = now;
    if (sun.shadow.mapSize.x > 512 && delta > 0 && delta < 500) {
      total += delta;
      if (++frames === 28) {
        if (total / frames > 26) {
          sun.shadow.map?.dispose();
          sun.shadow.map = null;
          sun.shadow.mapSize.set(512, 512);
          sun.shadow.radius = 1;
          renderer.shadowMap.needsUpdate = true;
        }
        frames = total = 0;
      }
    }
  }

  return {
    update,
    dispose() {
      chunks.forEach(release);
      sun.shadow.dispose();
      geometry.dispose();
      material.dispose();
      map.dispose();
    },
  };
}
