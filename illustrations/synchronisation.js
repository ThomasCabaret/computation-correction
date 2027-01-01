import { DOT, INK, LINE, path, RED } from './clipart.js';

const TICK = 1460;
const LATE = 1620;
const TRACK_START = 1210;
const TRACK_END = 1790;
const ROWS = [418, 530, 642, 754];
const FAULT_ROW = 2;
const GUIDE = '#7690a7';

function clock() {
  return `<g id="horloge-commune">
    <text x="${TICK}" y="167" text-anchor="middle" font-size="35" font-weight="650">Horloge commune</text>
    <circle cx="${TICK}" cy="253" r="44" stroke="${LINE}" stroke-width="3.5"/>
    ${path(`M ${TICK} 221 v 6 M ${TICK + 32} 253 h -6 M ${TICK} 285 v -6 M ${TICK - 32} 253 h 6`, 2.7, GUIDE)}
    ${path(`M ${TICK} 231 v 22 l 16 11`, 3.8)}
    <circle cx="${TICK}" cy="253" r="3.6" fill="${DOT}"/>
    <path d="M ${TICK} 307 V 793" stroke="${GUIDE}" stroke-width="2.6" stroke-dasharray="6 8"/>
    <text x="${TICK}" y="829" text-anchor="middle" font-size="24">Instant commun prévu</text>
  </g>`;
}

function track(y, index, delayed) {
  const update = delayed ? LATE : TICK;
  const color = delayed ? RED : LINE;
  return `<g class="ligne-cellule" aria-label="Cellule ${index + 1}, mise à jour ${delayed ? 'en retard' : 'à l’instant prévu'}">
    <rect x="1106" y="${y - 32}" width="64" height="64" rx="8"
      fill="${index % 2 === 0 ? '#cadbe6' : DOT}" stroke="${LINE}" stroke-width="2.8"/>
    ${path(`M 1170 ${y} H ${update - 10}`, 2.8, GUIDE)}
    ${path(`M ${update + 10} ${y} H ${TRACK_END}`, 3.2, LINE)}
    <circle class="mise-a-jour" cx="${update}" cy="${y}" r="10" fill="${color}" stroke="${color}" stroke-width="2"/>
    ${delayed ? `<g id="retard">
      ${path(`M ${TICK - 7} ${y - 7} l 14 14 m 0 -14 l -14 14`, 3.5, RED)}
      <path d="M ${TICK} ${y + 22} v 14 H ${LATE} v -14" stroke="${RED}" stroke-width="2.6"/>
      ${path(`M ${LATE - 6} ${y + 28} l 6 -6 6 6`, 2.6, RED)}
      <text x="${(TICK + LATE) / 2}" y="${y + 65}" text-anchor="middle" font-size="27" font-weight="650">Mise à jour décalée</text>
    </g>` : ''}
  </g>`;
}

export function synchronisationSlide(slide, { thumbnail = false } = {}) {
  const failure = slide === 2;
  const viewport = thumbnail ? 'width="800" height="450" viewBox="1016 121 864 860"' :
    'width="1920" height="1080" viewBox="0 0 1920 1080"';
  return `<svg xmlns="http://www.w3.org/2000/svg" ${viewport} role="img" aria-labelledby="titre description">
  <title id="titre">${failure ? 'Une mise à jour décalée' : 'Des mises à jour simultanées'}</title>
  <desc id="description">${failure
    ? 'Trois cellules se mettent à jour à l’instant prévu par l’horloge commune. La troisième ligne montre une cellule en retard.'
    : 'Les quatre cellules se mettent à jour au même instant, marqué par l’horloge commune.'}</desc>
  <style>text { fill: ${INK}; font-family: "Segoe UI", Arial, sans-serif; } #retard text { fill: #a43843; }</style>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    ${clock()}
    <text x="1138" y="350" text-anchor="middle" font-size="24" font-weight="650">Cellules</text>
    ${ROWS.map((y, index) => track(y, index, failure && index === FAULT_ROW)).join('\n    ')}
    ${path(`M ${TRACK_START} 900 H ${TRACK_END} m -10 -7 l 10 7 -10 7`, 2.7)}
    <text x="${TRACK_END}" y="937" text-anchor="end" font-size="25">Temps</text>
  </g>
</svg>\n`;
}
