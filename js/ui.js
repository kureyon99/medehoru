import { icon } from './icons.js';

export function tile({ id, label, symbol, className = '' }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = id;
  button.className = className;
  if (symbol) button.innerHTML = icon(symbol);
  const text = document.createElement('span');
  text.textContent = label;
  button.append(text);
  return button;
}

export function addButton(gaze, parent, options, onSelect) {
  const button = tile(options);
  parent.append(button);
  gaze.addTarget({ id: options.id, label: options.label, el: button, dwellMagnet: options.dwellMagnet, onSelect });
  return button;
}

export function goHome() {
  location.href = './index.html';
}
