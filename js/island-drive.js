import { paints } from './car.js';
import { driveCrossroads, driveStart, islandDrivePose, planIslandDrive } from './island-drive-route.js';
import { maxDrivingFrameSeconds } from './road-motion.js';

export const driveDirections = {
  left: { label: 'ひだり', symbol: 'turnLeft' },
  straight: { label: 'まっすぐ', symbol: 'straight' },
  right: { label: 'みぎ', symbol: 'turnRight' },
};

export function createDriveCockpit(element, design) {
  const [paint, highlight, shade] = paints[design.paint];
  const bonnet = { compact: 'M25 112 35 22H65L75 112Z', truck: 'M20 112 31 19H69L80 112Z', bus: 'M14 112 26 32H74L86 112Z' }[design.shape];
  element.innerHTML = `<svg class="drive-bonnet" viewBox="0 0 100 112" preserveAspectRatio="none">
    <path d="${bonnet}" fill="${paint}" stroke="${shade}" stroke-width=".9"/>
    <path d="M37 39h26l4 33H33Z" fill="${highlight}" opacity=".44"/>
    <path d="M43 41h14m-15 6h16m-17 7h18" fill="none" stroke="${shade}" stroke-width=".4" opacity=".46"/>
    <path d="M0 81Q50 64 100 81V112H0Z" fill="#51463a"/>
    <path d="M0 84Q50 70 100 84" fill="none" stroke="#8d7560" stroke-width="1.6"/>
    <path d="M0 94Q50 84 100 94V112H0Z" fill="#403730"/>
  </svg>
  <svg class="drive-controls" viewBox="0 0 420 210">
    <defs><linearGradient id="drive-wheel-rim" x2="0" y2="1" gradientUnits="objectBoundingBox">
      <stop stop-color="#755c49"/><stop offset="1" stop-color="#422f27"/>
    </linearGradient></defs>
    <path d="M121 97V59Q121 17 164 17H292Q326 17 326 56V97Z" fill="#504638" stroke="#322a23" stroke-width="4"/>
    <path d="M136 47Q142 25 170 25H288Q307 25 315 46" fill="none" stroke="#796657" stroke-width="3"/>
    <g fill="#e8d7b6" stroke="#302b27" stroke-width="4">
      <circle cx="208" cy="58" r="31"/><circle cx="278" cy="58" r="24"/>
    </g>
    <path d="M186 65a23 23 0 1 1 44 0m32 1a17 17 0 1 1 31 0" fill="none" stroke="#8f7b62" stroke-width="2" stroke-dasharray="2 4"/>
    <path class="drive-needle" d="M208 58h-20" stroke="#ad583c" stroke-width="3.8" stroke-linecap="round"/>
    <path d="m278 58 8-11" stroke="#b47542" stroke-width="3" stroke-linecap="round"/>
    <circle cx="208" cy="58" r="4" fill="#5d4938"/><circle cx="278" cy="58" r="3" fill="#5d4938"/>
    <g class="drive-steering" transform="rotate(0 198 114)">
      <path d="M119 94q27 19 57 11l24-7 23 7q30 8 53-11v26l-56 19-12 37h-20l-12-37-57-20Z" fill="#41352d" stroke="#302622" stroke-width="4"/>
      <ellipse cx="198" cy="115" rx="76" ry="63" fill="none" stroke="#2c2420" stroke-width="23"/>
      <ellipse cx="198" cy="114" rx="76" ry="63" fill="none" stroke="url(#drive-wheel-rim)" stroke-width="15"/>
      <path d="M134 85a76 63 0 0 1 128 0" fill="none" stroke="#9b7864" stroke-width="3" stroke-linecap="round"/>
      <rect x="177" y="98" width="42" height="31" rx="9" fill="#836953" stroke="#302622" stroke-width="4"/>
      <path d="m198 106 9 7-9 7-9-7Z" fill="#d7b67b"/>
    </g>
  </svg>`;
  const needle = element.querySelector('.drive-needle');
  const wheel = element.querySelector('.drive-steering');
  let previousSpeed, previousSteering;
  return ({ speed, steering }) => {
    const gauge = Math.round(46 * speed);
    const turn = Math.round(steering * 10) / 10;
    if (gauge !== previousSpeed) needle.setAttribute('transform', `rotate(${gauge} 208 58)`);
    if (turn !== previousSteering) wheel.setAttribute('transform', `rotate(${turn} 198 114)`);
    previousSpeed = gauge;
    previousSteering = turn;
  };
}

export function createIslandDrive({ fast, reducedMotion, seat, draw, driving, stop, reward, finish }) {
  let leg = 0;
  let route;
  let prior;
  let state;
  let frame;
  let elapsed;
  let travelled = 0;

  function play(duration, update, done, pace = 1) {
    elapsed = 0;
    let lastFrame;
    function tick(now) {
      if (!document.hidden) {
        elapsed = Math.min(duration, elapsed + Math.min(maxDrivingFrameSeconds, (now - (lastFrame ?? now)) / 1000) * pace);
        update(elapsed, now);
      }
      lastFrame = document.hidden ? undefined : now;
      if (elapsed < duration) frame = requestAnimationFrame(tick);
      else done();
    }
    frame = requestAnimationFrame(tick);
  }

  function place(seconds, now) {
    const pose = islandDrivePose(route, prior, seconds);
    state = { ...pose, travelled: travelled + pose.distance };
    draw(state, now);
  }

  function run(points, destination) {
    prior = route;
    travelled += prior?.length ?? 0;
    route = planIslandDrive(points, reducedMotion, seat);
    driving(leg, destination);
    place(0);
    play(route.duration, place, () => {
      if (leg < driveCrossroads.length) {
        stop(driveCrossroads[leg], (direction) => {
          const branch = driveCrossroads[leg][direction];
          leg++;
          run(branch.points, branch.name);
        });
        return;
      }
      reward();
      play(4, (celebration, now) => {
        state.celebration = celebration;
        draw(state, now);
      }, finish, fast ? 4 : 1);
    }, fast ? 14 : 1);
  }

  run(driveStart, 'しまの はし');
  return { redraw() { if (state) draw(state); }, destroy() { cancelAnimationFrame(frame); } };
}
