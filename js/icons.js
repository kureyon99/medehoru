const cream = '#fff1ce';
const blue = '#83cfda';
const orange = '#f2ac52';
const green = '#92bd72';
const brown = '#4a3220';

const bubble = `<path fill="${cream}" d="M9 23Q9 12 23 12h29q11 0 11 12v13q0 11-11 11H31L19 58V47Q9 45 9 35Z"/>`;
const face = `<path fill="${cream}" d="M36 8 58 19v32L36 64 14 51V19Z"/>`;
const eyes = '<path d="M26 32v3m20-3v3"/>';
const icons = {
  erase: `<path fill="${cream}" d="M24 14h38q4 0 4 4v36q0 4-4 4H24L5 36Z"/><path stroke="#d9822b" stroke-width="5" d="m34 26 20 20m0-20L34 46"/>`,
  moji: `<rect fill="${cream}" x="7" y="9" width="58" height="54" rx="6"/><path d="M7 27h58M7 45h58M26 9v54M46 9v54"/><rect fill="${orange}" x="26" y="27" width="20" height="18"/><path stroke-width="3" d="M31 33h10m-6-3c-1 6 0 10 3 12m4-6c-3-2-9 0-9 4 0 3 5 3 8-1"/>`,
  exit: `<path fill="${orange}" d="M10 8h28v56H10Z"/><path fill="${cream}" d="M15 13h18v46H15Z"/><circle fill="${brown}" cx="29" cy="37" r="2.4"/><path fill="${blue}" d="M31 31h17v-9l16 14-16 14v-9H31Z"/>`,
  pick: `<g transform="rotate(-28 36 38)"><path fill="${orange}" d="M33 22h6v44h-6Z"/><path fill="${blue}" d="M5 31Q36 3 67 31Q36 19 5 31Z"/><path fill="${cream}" d="M31 15h10v10H31Z"/></g>`,
  search: `<path fill="${green}" d="m9 23 17-8 17 8v17l-17 8-17-8Z"/><path d="m9 23 17 8 17-8m-17 8v17"/><circle fill="${blue}" cx="43" cy="38" r="14"/><path fill="${orange}" d="m51 50 6-5 11 14-6 5Z"/>`,
  garage: `<path fill="${orange}" d="M9 30 36 13l27 17v32H9Z"/><path fill="${cream}" d="M17 60V35h38v25"/><path fill="${blue}" d="m22 47 6-7h17l6 7v9H22Z"/><path d="M27 56v4m19-4v4"/>`,
  wheel: `<circle cx="36" cy="36" r="25" stroke-width="10"/><circle cx="36" cy="36" r="25" stroke="${orange}" stroke-width="4"/><path fill="${brown}" d="M12 30h48v8H44l-4 22h-8l-4-22H12Z"/><circle fill="${cream}" cx="36" cy="35" r="8"/>`,
  turnLeft: `<path fill="${blue}" d="M47 63V36q0-4-5-4H29v11L7 25 29 7v11h14q19 0 19 18v27Z"/>`,
  turnRight: `<path fill="${green}" d="M47 63V36q0-4-5-4H29v11L7 25 29 7v11h14q19 0 19 18v27Z" transform="translate(72 0) scale(-1 1)"/>`,
  straight: `<path fill="${orange}" d="M27 64V30H12L36 7l24 23H45v34Z"/>`,
  map: `<path fill="${cream}" d="m8 22 18-9 20 8 18-9v40l-18 9-20-8-18 9Z"/><path d="M26 13v40m20-32v40"/><path fill="${orange}" d="M53 25c0 8-9 17-9 17s-9-9-9-17a9 9 0 0 1 18 0Z"/><circle fill="${cream}" cx="44" cy="25" r="2"/><path stroke="#69814e" d="m14 48 5-3m3-7 4-2m5-1 3 1"/>`,
  mountain: `<path fill="${green}" d="m5 57 25-41 14 22 8-12 15 31Z"/><path fill="${cream}" d="m21 31 9-15 10 16-6-2-4 5-4-6Z"/>`,
  sea: `<path fill="${blue}" d="M6 33q8-9 15 0t15 0 15 0 15 0v25H6Z"/><path d="M6 45q8-7 15 0t15 0 15 0 15 0"/><path fill="${orange}" d="M29 20a8 8 0 0 1 16 0Z"/>`,
  town: `<path fill="${orange}" d="M8 57V30h16v27Z"/><path fill="${blue}" d="M24 57V14h19v43Z"/><path fill="${green}" d="M43 57V24h20v33Z"/><path d="M31 23h5m-5 10h5m14 2h6m-6 10h6M13 39h5m-5 9h5M6 58h60"/>`,
  school: `<path fill="${cream}" d="M9 33h54v26H9Z"/><path fill="${orange}" d="m6 33 30-17 30 17Z"/><path fill="${blue}" d="M29 59V44h14v15M15 41h7v8h-7zm35 0h7v8h-7Z"/><path d="M36 16V7h15l-3 4 3 4H36"/>`,
  speak: `<path fill="${cream}" d="M13 66v-9Q4 52 5 40 6 21 24 19q15-1 19 13l5 10h-5v7q0 6-7 6h-5v11Z"/><circle fill="${brown}" cx="31" cy="32" r="2.2"/><path d="M37 47h6"/><path fill="${blue}" d="M46 5h17q5 0 5 5v11q0 5-5 5h-6l-7 6v-6h-4q-5 0-5-5V10q0-5 5-5Z"/><path d="M50 15.5h.1m6 0h.1m6 0h.1"/>`,
  eye: `<path fill="${cream}" d="M6 36Q36 5 66 36 36 67 6 36Z"/><circle fill="${brown}" cx="36" cy="36" r="11"/><circle fill="#fff" stroke="none" cx="40" cy="32" r="3"/>`,
  closed: `<path d="M10 33q26 28 52 0M22 44l-5 9m19-4v10m14-15 5 9"/>`,
  home: `<path fill="${orange}" d="M13 33 36 12l23 21v26H13Z"/><path fill="${cream}" d="M27 59V41h18v18"/><path fill="${blue}" d="M6 34 36 7l30 27-5 6-25-22-25 22Z"/>`,
  grid: `<path fill="${blue}" d="M11 11h20v20H11Z"/><path fill="${orange}" d="M41 11h20v20H41Z"/><path fill="${green}" d="M11 41h20v20H11Z"/><path fill="${cream}" d="M41 41h20v20H41Z"/>`,
  back: `<path fill="${blue}" d="M31 14 8 36l23 22V44h29V28H31Z"/>`,
  next: `<path fill="${blue}" d="m41 14 23 22-23 22V44H12V28h29Z"/>`,
  gear: `<path fill="${cream}" d="m30 6-2 10-6 3-9-3-6 10 7 7v6l-7 7 6 10 9-3 6 3 2 10h12l2-10 6-3 9 3 6-10-7-7v-6l7-7-6-10-9 3-6-3-2-10Z"/><circle fill="${orange}" cx="36" cy="36" r="11"/>`,
  gem: `<path fill="${blue}" d="M36 7 62 27 36 65 10 27Z"/><path d="M10 27h52M36 7 24 27l12 38 12-38Z"/>`,
  pair: `<path fill="${green}" d="M6 15h27v42H6Z"/><path fill="${orange}" d="M39 15h27v42H39Z"/><path d="m12 36 5 6 10-13m19 1 13 13m0-13L46 43"/>`,
  henji: bubble + '<circle stroke="#5f8f45" stroke-width="4.5" cx="25" cy="30" r="7"/><path stroke="#d9822b" stroke-width="4.5" d="m40 24 11 11m0-11L40 35"/>',
  kimochi: face + eyes + '<path d="M27 43q9 13 18 0"/><path stroke="#ce7950" d="M19 41h4m26 0h4"/>',
  karada: `<circle fill="${cream}" cx="36" cy="16" r="9"/><path fill="${blue}" d="M12 31h48v9H46v22H26V40H12Z"/><path d="M36 52v10"/>`,
  shitai: `<path fill="${cream}" d="M27 66V45l-7-7q-4-4 0-8t8 0l3 3V14q0-6 6-6t6 6v19l11 2q7 1 7 8v10q0 13-13 13Z"/><path d="M43 40v5m8-4v5"/><path stroke="${orange}" d="M18 12l5 5m32-5-5 5M37 3v0"/>`,
  hito: `<circle fill="${cream}" cx="23" cy="24" r="10"/><circle fill="${cream}" cx="49" cy="20" r="10"/><path fill="${blue}" d="M8 59V48q0-9 15-9t15 9v11Z"/><path fill="${green}" d="M37 59V44q0-9 12-9t15 9v15Z"/>`,
  yes: `<circle fill="${green}" cx="36" cy="36" r="27"/><path stroke-width="5" d="m21 36 10 10 20-22"/>`,
  no: `<circle fill="${orange}" cx="36" cy="36" r="27"/><path stroke-width="5" d="m25 25 22 22m0-22L25 47"/>`,
  dunno: bubble + '<path d="M28 26q1-7 9-7 9 0 9 8 0 5-6 9-4 2-4 6m0 6h.1"/>',
  again: `<path fill="${blue}" d="M59 29A25 25 0 1 1 38 11V4l16 14-16 14v-9A13 13 0 1 0 50 36Z"/>`,
  happy: face + eyes + `<path fill="${orange}" d="M26 42h20q-2 11-10 11t-10-11Z"/>`,
  fun: `<path fill="${orange}" d="M15 26 36 17l21 9v25L36 64 15 51Z"/><path d="m23 35 5-3 4 3m8 0 4-3 5 3m-22 8q9 14 18 0M6 13l7 6m23-8V4m30 9-7 6"/>`,
  dislike: face + '<path d="m22 29 9 5m19-5-9 5m-13 15q8-10 16 0"/>',
  tired: face + '<path d="M23 32q4 4 8 0m10 0q4 4 8 0m-18 13h10"/>' + `<path fill="${blue}" d="M61 40q-10 12 0 14 10-2 0-14Z"/>`,
  hurt: `<g transform="rotate(-34 36 40)"><rect fill="${cream}" x="9" y="29" width="54" height="22" rx="8"/><path fill="${orange}" d="M27 29h18v22H27Z"/><path d="M33 37h.1m6 6h.1m-6 0h.1m6-6h.1"/></g><path stroke="#d9822b" d="m8 10 6 6m22-12v9m28 1-6 6"/>`,
  toilet: `<path fill="${blue}" d="M12 13h20v26H12Z"/><path d="M17 20h5"/><path fill="${cream}" d="M17 39h43q-2 16-17 17v7H26v-9q-9-4-9-15Z"/><path fill="${blue}" d="M15 33h47v7H15Z"/>`,
  drink: `<path fill="${cream}" d="M17 18h38l-6 43H23Z"/><path fill="${blue}" d="M20 35q8-5 16 0t16 0l-3 26H23Z"/><path d="m39 37 7-28 12-3"/>`,
  rest: `<path fill="${green}" d="M8 44h56v12H8Z"/><path d="M8 32v32m56-20v20"/><path fill="${cream}" d="M11 44v-6q0-6 7-6h8q5 0 5 6v6Z"/><path stroke="${blue}" stroke-width="4" d="M38 14h10L38 26h10m6-20h7l-7 8h7"/>`,
  play: `<path fill="${blue}" d="m7 33 16-9 16 9v20l-16 9-16-9Z"/><path fill="${orange}" d="m34 15 15-8 15 8v20l-15 9-15-9Z"/><path d="m7 33 16 9 16-9M23 42v20m11-47 15 9 15-9M49 24v20"/>`,
  game: `<path fill="${blue}" d="M20 21h32q10 0 14 24 2 15-10 12l-11-9H27l-11 9Q4 60 6 45 10 21 20 21Z"/><path d="M17 35h14m-7-7v14m24-4h.1m8-6h.1"/>`,
  car: `<path fill="${orange}" d="M7 33h58v18H7Z"/><path fill="${blue}" d="m18 33 8-14h21l10 14Z"/><path d="M36 21v11"/><circle fill="${brown}" cx="20" cy="51" r="7"/><circle fill="${brown}" cx="53" cy="51" r="7"/><path stroke="${cream}" d="M9 39h6m43 0h5"/>`,
  finish: `<path d="M15 9v55m-6 0h15"/><path fill="${orange}" d="M15 12q13-9 25 0t22 0v29q-11 9-22 0t-25 0Z"/><path fill="${cream}" d="M29 8v28m14-23v30m-28-17q12-7 25 1t22 0"/>`,
  callteacher: `<circle fill="${cream}" cx="24" cy="23" r="10"/><path fill="${green}" d="M7 67V52q0-13 17-13t17 13v15Z"/><path fill="${green}" d="M32 44 43 49 56 18 46 13Z"/><circle fill="${cream}" cx="51" cy="12" r="7"/><path stroke="${orange}" stroke-width="5" d="M64 31v12m0 9v.1"/>`,
  thanks: `<path fill="${blue}" d="M43 42h13v26H43Z"/><path d="M49 52v16"/><path fill="${green}" d="M42 47 59 40 37 11 21 21Z"/><path fill="${green}" d="M27 19 23 46l7 1 6-22Z"/><circle fill="${cream}" cx="26" cy="49" r="4"/><circle fill="${cream}" cx="15" cy="27" r="10"/><path stroke="${orange}" d="M50 8q7 3 9 10m-15-12q3 0 5 3"/>`,
  morning: `<path fill="${orange}" d="M19 47a17 17 0 0 1 34 0Z"/><path d="M7 47h58M36 9v9m-16-4 5 8m-16 3 7 5m36-16-5 8m16 3-7 5"/><path stroke="#579097" d="M14 55h44m-36 7h28"/>`,
  bye: `<path fill="${cream}" d="m24 61-8-12-7-14q-3-7 3-8 4-1 8 6l5 6-3-21q-1-6 4-7 4 0 6 6l3 13-1-18q0-6 5-6t5 6l1 18 3-15q1-6 6-4 4 1 3 7l-1 16 4-11q2-5 6-2 4 2 1 9l-4 16-9 15Z"/><path stroke="${orange}" d="M6 14q-3 7 1 13m60-17q4 7 0 14"/>`,
  water: `<path fill="${blue}" d="M36 7Q14 35 14 45a22 22 0 0 0 44 0q0-10-22-38Z"/><path stroke="${cream}" d="M25 42q-3 9 6 13"/>`,
  music: `<path fill="${blue}" d="M31 15 60 8v36l-8 2V22l-13 4v25l-8 1Z"/><ellipse fill="${orange}" cx="26" cy="53" rx="13" ry="8"/><ellipse fill="${orange}" cx="49" cy="45" rx="12" ry="8"/>`,
  book: `<path fill="${cream}" d="M7 15q15-4 29 7 14-11 29-7v41q-16-4-29 6-13-10-29-6Z"/><path fill="${green}" d="M36 22v39"/><path d="m15 29 13 4m-13 6 13 4m16-10 13-4m-13 14 13-4"/>`,
  food: `<path fill="${orange}" d="M10 33h52q-4 23-26 26T10 33Z"/><path fill="${cream}" d="M12 33q3-14 12-10 2-12 13-10 13 0 13 13 10-4 10 7Z"/><path d="M25 61h22"/>`,
  help: `<path fill="${blue}" d="M36 8 63 22v17q-2 15-27 25Q11 54 9 39V22Z"/><path fill="${cream}" d="M31 22h10v10h10v10H41v10H31V42H21V32h10Z"/>`,
};

export const cardIcons = {
  yes: 'はい', no: 'いいえ', dunno: 'わからない', again: 'もういちど', happy: 'うれしい',
  fun: 'たのしい', dislike: 'いや', tired: 'つかれた', hurt: 'いたい', toilet: 'トイレ',
  drink: 'のみたい', rest: 'やすみたい', play: 'ブロック', game: 'ゲーム', car: 'くるま',
  finish: 'できた', exit: 'おわり', callteacher: '先生', thanks: 'ありがとう', morning: '朝', bye: '手',
  water: 'しずく', music: '音楽', book: '本', food: 'ごはん', help: 'たすけて',
};

export function icon(name) {
  const content = Object.hasOwn(icons, name) ? icons[name] : icons.speak;
  return `<svg class="icon" viewBox="0 0 72 72" aria-hidden="true" focusable="false" fill="none" stroke="${brown}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`;
}
