import { icon } from './icons.js';

export function showJourneyMap(panel, from, to, paint) {
  panel.setAttribute('aria-label', `いまどこ。 ${from.label} から ${to.label} まで`);
  panel.innerHTML = `
    <span class="journey-map-title">いまどこ</span>
    <div class="journey-map-track" aria-hidden="true">
      <span class="journey-map-end">${icon(from.symbol ?? from.id)}${from.label}</span>
      <div class="journey-map-line">
        <svg viewBox="0 0 160 30" preserveAspectRatio="none" aria-hidden="true">
          <path d="M2 20H38 Q53 20 63 14T89 8H103 Q116 8 127 13T158 18"/>
          <path class="journey-map-progress" d="M2 20H38 Q53 20 63 14T89 8H103 Q116 8 127 13T158 18"/>
        </svg>
        <span class="journey-map-car">${icon('car').replace('#f2ac52', paint)}</span>
      </div>
      <span class="journey-map-end">${icon(to.symbol ?? to.id)}${to.label}</span>
    </div>`;
  panel.hidden = false;
  const marker = panel.querySelector('.journey-map-car');
  const track = panel.querySelector('.journey-map-progress');
  const length = track.getTotalLength();
  track.style.strokeDasharray = `${length} ${length}`;
  return (progress) => {
    const point = track.getPointAtLength(length * progress);
    marker.style.left = point.x / 1.6 + '%';
    marker.style.top = point.y / 0.3 + '%';
    track.style.strokeDashoffset = length * (1 - progress);
    track.style.visibility = progress > 0 ? 'visible' : 'hidden';
  };
}
