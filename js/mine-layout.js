export const strata = [
  { label: 'くさの そう', sky: '#f2e6d0', light: '#fff2d5', colors: ['#a7815c', '#967252', '#ab845e', '#b38d65'] },
  { label: 'つちの そう', sky: '#edddc8', light: '#ffe7cb', colors: ['#b18b70', '#a67c60', '#af866b', '#bc9b7d'] },
  { label: 'いしの そう', sky: '#e6ddd0', light: '#f4edda', colors: ['#9da297', '#8a9389', '#979990', '#a7ad9f'] },
  { label: 'ひかる いしの そう', sky: '#dfdcd1', light: '#e7f0e6', colors: ['#798f8b', '#818e87', '#8c9a91', '#9aa6a0'] },
  { label: 'たからばこの そう', sky: '#e9decb', light: '#fff1d8', colors: ['#818681', '#7a817d', '#8c958e', '#9aa398'] },
];

export const mineStep = 8.25;
export const mineX = (index) => 1.72 * (index % 2 ? 1 : -1);
export const mineSize = { small: 4.2, medium: 4.85, large: 5.4 };

// 切り出した表側と、鉱石を載せる段だけを作る。
export function mineBlocks(put, buildings = []) {
  strata.forEach(({ colors }, step) => {
    const y = -step * mineStep;
    for (let column = 0; column < 7; column++) {
      const x = (column - 3) * 2.75;
      const rim = column === 0 || column === 6;
      for (let row = 0; row < 3; row++) {
        const shade = (column * 3 + row * 2 + step + (column % 3 === 0 ? 1 : 0)) % 4;
        put(x, y + 3.25 - row * 2.75, -3.7, 2.75, 2.75, rim ? 5.1 : 5.7, colors[shade]);
      }
      if (step === 0) put(x, y + 4.825, -3.7, 2.75, .4, rim ? 5.1 : 5.7, column % 2 ? '#829e58' : '#8ca65e');
      if (!rim) {
        put(x, y - 3.12, .58, 2.75, 1.05, column === 1 || column === 5 ? 7 : 9.8, colors[2]);
        put(x, y - 3.85, -1, 2.75, .48, 5.6, colors[1]);
      }
    }
    if (step >= 2) for (const [x, offset, tint] of [[-7.1, 1.1, '#a8c8bc'], [5.6, 2.9, '#c3c79b'], [6.6, .7, '#8ab6ae']]) {
      put(x, y + offset, -.76, .7, .42, .22, tint, true);
      put(x + .52, y + offset + .37, -.72, .28, .3, .25, tint, true);
    }
    for (const x of [-6.35, 6.35]) {
      put(x, y - 1.96, 1.05, .37, 1.34, .37, '#866246');
      put(x, y - 1.25, 1.05, .6, .31, .54, '#a27446');
      put(x, y - 1.01, 1.05, .36, .35, .31, '#efbf7e', true);
      put(x, y - .79, 1.05, .51, .12, .42, '#866246');
    }
  });
  for (const [x, z, height] of [[-8, -3, 1.35], [-5.7, -4.3, 1.65], [7.5, -3.6, 1.2], [9.4, -4.2, 1.6]]) {
    put(x, 5.02 + height / 2, z, .36, height, .38, '#8b6040');
    put(x, 5.4 + height, z, 1.75, 1, 1.6, '#75934e');
    put(x, 6.05 + height, z - .18, 1.19, .62, 1.05, '#8ca65d');
  }
  for (const building of buildings) {
    const [sx, sy, sz] = building.site;
    for (const [x, y, z, w, h, d, color] of building.blocks) {
      put(sx * .87 + x * .48, 5.03 + (y + h / 2) * .48, -4.2 + sz * .12 + z * .45,
        w * .48, h * .48, d * .45, color);
    }
  }
}
