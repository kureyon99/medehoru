import * as THREE from 'three';
import { makeCarModel } from './car-model.js';

export function createRoadCar(scene, design, scale) {
  const cube = new THREE.BoxGeometry();
  const car = makeCarModel(design, cube);
  car.group.scale.setScalar(scale);
  // 地形の影は描き直さず、車の下だけにやわらかい影を動かす。
  car.group.traverse((part) => { part.castShadow = false; });
  const picture = document.createElement('canvas');
  picture.width = picture.height = 64;
  const ctx = picture.getContext('2d');
  const shade = ctx.createRadialGradient(32, 32, 5, 32, 32, 32);
  shade.addColorStop(0, '#32271c9c');
  shade.addColorStop(0.63, '#32271c50');
  shade.addColorStop(1, '#32271c00');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(picture);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 3.43), new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  car.group.add(shadow);
  scene.add(car.group);
  return {
    group: car.group,
    pose(heading, distance) {
      car.group.rotation.y = -heading;
      for (const wheel of car.wheels) wheel.rotation.z = -distance / (car.radius * scale);
    },
    dispose() {
      scene.remove(car.group);
      car.dispose();
      cube.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
      texture.dispose();
    },
  };
}
