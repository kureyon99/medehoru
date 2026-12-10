import * as THREE from 'three';
import { createBigWorld } from './bigworld.js';
import { createJourneyCamera } from './journey-camera.js';
import { createJourneyLandmarks } from './journey-landmarks.js';
import { arrivalSeconds, islandArrivalSeconds } from './journey-route.js';
import { createRoadCar } from './road-car.js';
import { createRoadsideModels } from './roadside-model.js';

export function createDestinationDrive(view, renderer, design, reducedMotion) {
  const world = createBigWorld(renderer, { journey: true });
  const car = createRoadCar(world.scene, design, 0.38);
  const cam = createJourneyCamera(world.ground.blocksSight, reducedMotion);
  const landmarks = createJourneyLandmarks(world.scene, reducedMotion);
  const discoveries = createRoadsideModels(world.scene, world.ground, view, reducedMotion);
  view.replaceChildren(renderer.domElement);
  let route;
  let lastDistance;
  let wheels = 0;
  const location = new THREE.Vector3();
  const positionAt = (seconds, out) => route.position(route.distanceAt(seconds), out);

  function render(seconds, now) {
    const distance = route ? route.distanceAt(seconds) : 0;
    const previous = lastDistance ?? distance;
    lastDistance = distance;
    if (route) route.position(distance, location);
    else location.set(0, 1.5, 6);
    if (distance > previous) wheels += car.group.position.distanceTo(location);
    const ending = route ? seconds - route.duration : 0;
    const progress = Math.min(1, Math.max(0, ending / (route?.to === 'island' ? islandArrivalSeconds : arrivalSeconds)));
    car.group.position.copy(location);
    car.pose(route ? route.heading(distance) : Math.PI, wheels);
    const mode = route ? route.cameraMode(seconds) : 'ready';
    const panorama = cam.update({ seconds, location, route, mode, progress });
    world.scene.fog.near = 26 + 138 * panorama;
    world.scene.fog.far = 80 + 174 * panorama;
    const crossing = route?.to === 'sea' && ending >= 0 ? 0.05 + 0.89 * progress
      : route?.from === 'sea' ? 0.94 : undefined;
    world.update(reducedMotion ? 0 : seconds, reducedMotion && crossing !== undefined ? 0.5 : crossing);
    landmarks.update(route, seconds);
    cam.camera.updateMatrixWorld();
    discoveries.update(seconds, cam.camera, location);
    world.render(cam.camera, now);
  }

  return {
    render,
    setRoute(value, spots) {
      route = value;
      discoveries.setSpots(spots);
      lastDistance = undefined;
      cam.planDrive(route, positionAt);
    },
    getDiscoveries: discoveries.getPoints,
    resize(aspect) {
      cam.resize(aspect);
    },
    dispose() {
      discoveries.dispose();
      car.dispose();
      world.dispose();
    },
  };
}
