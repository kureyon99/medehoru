// 車軸を原点とし、タイヤの半径を1とした模様。立体とSVGで同じ色と形を使う。
export const tireStyles = {
  regular: {
    radius: .42, width: .34, sides: 12, rim: '#a59a86', face: '#625b50',
    blocks: [
      [0, 0, 1.06, .18, '#e7dbc1'], [0, 0, .18, 1.06, '#e7dbc1'],
      [0, 0, .24, .24, '#ae8759'], [0, .82, .25, .16, '#c9a16c'],
    ],
  },
  wide: {
    radius: .54, width: .50, sides: 16, rim: '#9ba8a5', face: '#454d4a',
    blocks: [
      [0, 0, 1.04, .22, '#dce6db', 45], [0, 0, 1.04, .22, '#dce6db', -45],
      [0, 0, .29, .29, '#879d9b', 45],
      [-.16, .81, .18, .16, '#c5ab75'], [.12, .81, .18, .16, '#e0c799'],
    ],
  },
  trail: {
    radius: .50, width: .34, sides: 12, rim: '#b28954', face: '#5e4d3c',
    blocks: [
      [0, .33, .23, .46, '#e7ba79'],
      [.286, -.165, .23, .46, '#e7ba79', -120], [-.286, -.165, .23, .46, '#e7ba79', 120],
      [0, 0, .24, .24, '#b48e61'], [0, .83, .27, .18, '#d5a56f'],
    ],
  },
};

export const tireRubber = '#343631';
export const maxTireSteer = 22 * Math.PI / 180;

export function tireSteer(curvature, wheelbase, speed) {
  const rolling = Math.max(0, Math.min(1, speed / .65));
  return maxTireSteer * Math.tanh(wheelbase * curvature / maxTireSteer)
    * rolling * rolling * (3 - 2 * rolling);
}

export function wheelAngle(distance, tires, scale) {
  return distance / (tireStyles[tires].radius * scale);
}
