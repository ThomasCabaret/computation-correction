import { DOT, INK, LINE, path, RED } from './clipart.js';

const X = 1174;
const WIDTH = 65;
const TOP = 230;
const BOTTOM = 887;
const UPPER = 412;
const LOWER = 756;
const CENTER = X + WIDTH / 2;
const LABEL_X = 1370;

function callout(id, y, color, title, caption, hollow = false) {
  return `<g id="${id}">
    ${path(`M ${CENTER + 10} ${y} H ${LABEL_X - 21}`, 2.8, color)}
    <circle cx="${CENTER}" cy="${y}" r="9" fill="${hollow ? '#f5f8fa' : color}" stroke="${color}" stroke-width="2.7"/>
    <text x="${LABEL_X}" y="${y - 4}" font-size="31" font-weight="650">${title}</text>
    <text x="${LABEL_X}" y="${y + 31}" font-size="24" fill="${color}">${caption}</text>
  </g>`;
}

export function criticalThresholdSlide(_slide, { thumbnail = false } = {}) {
  const viewport = thumbnail ? 'width="800" height="450" viewBox="1040 105 825 827"' :
    'width="1920" height="1080" viewBox="0 0 1920 1080"';
  return `<svg xmlns="http://www.w3.org/2000/svg" ${viewport} role="img" aria-labelledby="titre description">
  <title id="titre">Les bornes du seuil critique</title>
  <desc id="description">Jauge qualitative de défaillance. En bas un taux où la construction fonctionne, en haut un régime d’impossibilité, entre les deux un seuil de position inconnue.</desc>
  <defs>
    <clipPath id="jauge"><rect x="${X}" y="${TOP}" width="${WIDTH}" height="${BOTTOM - TOP}" rx="7"/></clipPath>
    <pattern id="hachures" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
      <path d="M 0 0 V 11" stroke="${RED}" stroke-width="2" opacity=".52"/>
    </pattern>
  </defs>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round" font-family="Segoe UI, Arial, sans-serif">
    <g fill="${INK}">
      <text x="1124" y="144" font-size="40" font-weight="650">Taux de défaillance</text>
      <text x="1124" y="184" font-size="23" fill="${LINE}">Portes logiques à deux entrées</text>
    </g>
    <g clip-path="url(#jauge)">
      <rect x="${X}" y="${TOP}" width="${WIDTH}" height="${UPPER - TOP}" fill="${RED}" opacity=".21"/>
      <rect x="${X}" y="${TOP}" width="${WIDTH}" height="${UPPER - TOP}" fill="url(#hachures)"/>
      <rect x="${X}" y="${UPPER}" width="${WIDTH}" height="${LOWER - UPPER}" fill="#b9c9d6" opacity=".31"/>
      <rect x="${X}" y="${LOWER}" width="${WIDTH}" height="${BOTTOM - LOWER}" fill="${DOT}" opacity=".38"/>
    </g>
    <rect x="${X}" y="${TOP}" width="${WIDTH}" height="${BOTTOM - TOP}" rx="7" stroke="${LINE}" stroke-width="2.7"/>
    ${path(`M ${X - 29} ${BOTTOM} V ${TOP} m -7 11 l 7 -11 7 11`, 2.3)}
    ${path(`M ${X - 8} ${UPPER} h ${WIDTH + 16}`, 2.7, RED)}
    ${path(`M ${X - 8} ${LOWER} h ${WIDTH + 16}`, 2.7)}
    <g fill="${INK}">
      ${callout('impossibilite', 323, '#ac4149', 'Calcul fiable impossible', 'Evans et Schulman (1999)')}
      ${callout('seuil-inconnu', 578, LINE, 'Seuil critique réel', '(inconnu)', true)}
      ${callout('construction', 824, '#38627d', 'Calcul fiable possible', 'Construction de von Neumann')}
    </g>
  </g>
</svg>\n`;
}
