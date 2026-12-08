import { createGaze } from './gaze.js';
import { icon } from './icons.js';
import { getSettings } from './settings.js';
import { addButton } from './ui.js';

const settings = getSettings();
document.body.dataset.size = settings.size;
const gaze = createGaze({ settings });
const choices = document.querySelector('#home-choices');
function openPage(path) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => { location.href = path; }, motion ? 0 : 155);
}
addButton(gaze, choices, {
  id: 'home-play', label: 'あそぶ', symbol: 'pick', className: 'panel home-tile home-play',
}, () => openPage('./play.html'));
addButton(gaze, choices, {
  id: 'home-talk', label: 'つたえる', symbol: 'speak', className: 'panel home-tile home-talk',
}, () => openPage('./talk.html'));

const door = document.querySelector('#teacher-door');
door.innerHTML = icon('gear');
let taps = 0;
let lastTap = 0;
door.addEventListener('click', () => {
  const now = performance.now();
  taps = now - lastTap <= 2500 ? taps + 1 : 1;
  lastTap = now;
  door.dataset.taps = taps;
  if (taps === 3) location.href = './teacher.html';
});
