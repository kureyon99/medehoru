import { rollSvgWheels } from './wheel-svg.js';

// 斜めから描いた車の左右の絵を、正面・後ろ向きを通る間だけゆっくり入れ替える。
export function steerSvgCar(picture, tires, scale) {
  const left = picture.cloneNode(true);
  left.setAttribute('transform', 'scale(-1 1)');
  picture.after(left);
  const rollRight = rollSvgWheels(picture, tires, scale);
  const rollLeft = rollSvgWheels(left, tires, scale);
  let previous;
  return (heading, distance) => {
    const t = Math.max(0, Math.min(1, .5 + Math.cos(heading) / .94));
    const right = t * t * (3 - 2 * t);
    if (right !== previous) {
      picture.style.opacity = right;
      left.style.opacity = 1 - right;
      previous = right;
    }
    rollRight(distance);
    rollLeft(distance);
  };
}
