import * as THREE from 'three';

export function createRoadsideModels(scene, ground, view, reducedMotion) {
  const cube = new THREE.BoxGeometry();
  const wood = new THREE.MeshStandardMaterial({ color: '#806349', roughness: 0.88 });
  const base = new THREE.MeshStandardMaterial({ color: '#aa9674', roughness: 0.86 });
  const blade = new THREE.MeshStandardMaterial({ color: '#e6cfa0', roughness: 0.85 });
  const marks = {
    windmill: '#bf7155',
    flag: '#759e94',
    lantern: '#d0a271',
  };
  const models = [];
  const point = new THREE.Vector3();
  const sample = new THREE.Vector3();

  function box(parent, material, x, y, z, w, h, d) {
    const block = new THREE.Mesh(cube, material);
    block.position.set(x, y, z);
    block.scale.set(w, h, d);
    block.receiveShadow = true;
    parent.add(block);
  }

  function setSpots(spots) {
    for (const { group, signal } of models.splice(0)) {
      scene.remove(group);
      signal.dispose();
    }
    for (const spot of spots) {
      const group = new THREE.Group();
      group.position.set(spot.x, Math.max(1.5, ground(spot.x, spot.z)), spot.z);
      group.rotation.y = Math.PI * (spot.kind === 'windmill' ? 0.18 : 0.32);
      const signal = new THREE.MeshStandardMaterial({
        color: marks[spot.kind], roughness: 0.76, emissive: '#ffd277', emissiveIntensity: 0,
      });
      box(group, base, 0, 0.11, 0, 0.74, 0.22, 0.74);
      box(group, wood, 0, 0.91, 0, 0.17, 1.6, 0.17);
      let rotor;
      if (spot.kind === 'windmill') {
        rotor = new THREE.Group();
        rotor.position.set(0, 1.82, 0.18);
        box(rotor, blade, 0, 0, 0, 0.21, 1.55, 0.14);
        box(rotor, blade, 0, 0, 0, 1.55, 0.21, 0.14);
        box(rotor, signal, 0, 0, 0.10, 0.36, 0.36, 0.19);
        group.add(rotor);
      } else if (spot.kind === 'flag') {
        box(group, wood, 0, 1.92, 0, 0.16, 0.55, 0.16);
        box(group, signal, 0.46, 1.86, 0, 0.84, 0.52, 0.10);
        box(group, blade, 0.72, 1.86, 0, 0.14, 0.52, 0.11);
      } else {
        box(group, signal, 0, 1.81, 0, 0.51, 0.5, 0.51);
        box(group, wood, 0, 2.08, 0, 0.64, 0.12, 0.64);
        box(group, blade, 0, 2.19, 0, 0.37, 0.11, 0.37);
      }
      scene.add(group);
      models.push({ group, rotor, signal, spot });
    }
  }

  function update(seconds, location) {
    for (const { group, rotor, signal, spot } of models) {
      group.visible = Math.hypot(spot.x - location.x, spot.z - location.z) < 22;
      signal.emissiveIntensity = 0.78 * spot.light;
      if (rotor) rotor.rotation.z = 0.35 + (reducedMotion ? 0 : seconds * 0.65);
    }
  }

  // 目印は景色だけ。見え方の検査をするときだけ、遮りと投影を調べる。
  function getPoints(camera) {
    const visible = [];
    for (const { group, spot } of models) {
      if (!group.visible) continue;
      point.copy(group.position).y += 1.85;
      let blocked = false;
      for (let i = 1; i < 12; i++) {
        sample.lerpVectors(camera.position, point, i / 12);
        if (ground.blocksSight(sample.x, sample.y, sample.z)) { blocked = true; break; }
      }
      if (blocked) continue;
      point.project(camera);
      if (Math.abs(point.x) > 0.93 || Math.abs(point.y) > 0.86 || point.z > 1 || point.z < -1) continue;
      visible.push({
        spot, x: (point.x + 1) * view.clientWidth / 2, y: (1 - point.y) * view.clientHeight / 2,
      });
    }
    return visible;
  }

  return {
    setSpots, update, getPoints,
    dispose() {
      setSpots([]);
      for (const resource of [cube, wood, base, blade]) resource.dispose();
    },
  };
}
