import { chip, INK, LINE, path, RED } from './clipart.js';

const Y = 346;
const TWO_COPIES = [[-114, Y - 26], [-114, Y + 26]];
const FOUR_COPIES = [[66, Y - 26], [143, Y - 26], [66, Y + 26], [143, Y + 26]];

function gaugedChip(x, amount, caption) {
  return `<g transform="translate(${x} ${Y})" aria-label="${caption}">
      ${chip(-41, 0, .66)}
      <rect x="8" y="-10" width="70" height="20" rx="3.8" stroke="${LINE}" stroke-width="2.4"/>
      <rect x="11.5" y="-6.5" width="${63 * amount}" height="13" rx="1.4" fill="${RED}"/>
    </g>`;
}

function column({ id, center, title, change, content, letter, note }) {
  return `<g id="${id}" transform="translate(${center} 0)" aria-label="${title}">
    <text y="190" font-size="38" font-weight="650">${title}</text>
    <text y="247" class="accent" font-size="42" font-weight="650">${change}</text>
    ${content}
    ${path(`M -22 ${Y} H 22 m -9 -8 l 9 8 l -9 8`, 3.7)}
    ${path('M 0 451 V 553 m -11 -12 l 11 12 l 11 -12', 4.4)}
    <text y="629" font-size="34" font-weight="600">Durée de vie</text>
    <text y="724" class="accent" font-size="69" font-weight="650" aria-label="Multipliée environ par deux à la puissance k ${letter}">× 2<tspan dy="-30" font-size="35">k<tspan dy="6" font-size="21">${letter}</tspan></tspan></text>
    ${note}
  </g>`;
}

export function lifetimeSlide(_slide, { thumbnail = false } = {}) {
  const size = thumbnail ? 'width="800" height="450"' : 'width="1920" height="1080"';
  return `<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="0 0 1920 1080" role="img" aria-labelledby="titre description">
  <title id="titre">Deux façons de prolonger la durée de vie du calcul</title>
  <desc id="description">À gauche, le taux d’erreur par composant est divisé par deux. À droite, le nombre de copies est doublé. Les gains sont de l’ordre de deux à une puissance qui dépend du mécanisme, dans le régime indiqué.</desc>
  <style>
    text { fill: ${INK}; font-family: "Segoe UI", Arial, sans-serif; text-anchor: middle; }
    .accent { fill: #246184; }
    .condition { fill: ${LINE}; }
  </style>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
  ${column({
    id: 'fiabilite', center: 240, title: 'Taux d’erreur', change: '÷ 2', letter: 'p',
    content: [gaugedChip(-111, .55, 'Taux d’erreur de départ'), gaugedChip(118, .275, 'Taux d’erreur divisé par deux')].join('\n    '),
    note: `<text y="806" font-size="25">k<tspan dy="5" font-size="16">p</tspan><tspan dy="-5"> = nombre minimal de fautes</tspan></text>
    <text y="840" font-size="25">pour faire échouer le calcul.</text>
    <text y="883" font-size="21" class="condition">À faible bruit · gain approximatif</text>`,
  })}
  ${column({
    id: 'redondance', center: 1680, title: 'Redondance', change: '× 2', letter: 'r',
    content: [...TWO_COPIES, ...FOUR_COPIES].map(([x, y]) => chip(x, y, .58)).join('\n    '),
    note: `<text y="806" font-size="25">k<tspan dy="5" font-size="16">r</tspan><tspan dy="-5"> est proportionnel au</tspan></text>
    <text y="840" font-size="25">nombre de copies ajoutées.</text>
    <text y="883" font-size="21" class="condition">À bruit fixé · régime exponentiel</text>`,
  })}
  </g>
</svg>\n`;
}
