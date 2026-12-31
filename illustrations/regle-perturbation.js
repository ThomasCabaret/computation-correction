import { chip, chipTraces, DOT, INK, LINE, path, RED } from './clipart.js';

const LEFT = 1119;
const RIGHT = 1737;
const CENTER = (LEFT + RIGHT) / 2;
const INPUT = CENTER - 394;
const OUTPUT = CENTER + 394;
const TOP = 344;
const BOTTOM = 733;
const GATE = CENTER - 156;
const HIT = CENTER + 156;
const BOX_HEIGHT = 232;

function text(value, x, y, size = 25, weight = 600) {
  return `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="${weight}">${value}</text>`;
}

function arrow(from, to, y, color = LINE) {
  return path(`M ${from} ${y} H ${to} m -9 -6 l 9 6 -9 6`, 3.2, color);
}

function bit(x, y, value, caption, fault = false) {
  return `<g aria-label="${caption} : ${value}">
    <circle cx="${x}" cy="${y}" r="22" fill="${fault ? RED : DOT}" stroke="${fault ? '#963137' : LINE}" stroke-width="2.4"/>
    <text class="bit" x="${x}" y="${y + 8.5}" text-anchor="middle" font-size="26" font-weight="700">${value}</text>
    ${text(caption, x, y + 60, 23)}
  </g>`;
}

function entry(y) {
  return `<g aria-label="Même entrée">
    <circle cx="${INPUT}" cy="${y}" r="13" fill="${DOT}" stroke="${LINE}" stroke-width="2.4"/>
    ${text('Entrée', INPUT, y + 60, 23)}
  </g>`;
}

function boundary(y, dashed = false) {
  return `<rect x="${LEFT}" y="${y - BOX_HEIGHT / 2}" width="${RIGHT - LEFT}" height="${BOX_HEIGHT}" rx="13"
    stroke="${INK}" stroke-width="3.3"${dashed ? ' stroke-dasharray="11 9"' : ''}/>`;
}

function externalPerturbation(y) {
  return `<g aria-label="Une perturbation inverse l’état de la sortie">
    ${path(`M ${HIT + 10} ${y - 57} l -17 22 h 14 l -7 18`, 4, RED)}
    <circle cx="${HIT}" cy="${y}" r="7" fill="${RED}" stroke="#963137" stroke-width="1.8"/>
    ${text('Perturbation', HIT, y - 73, 24)}
  </g>`;
}

function idealThenPerturbed(y) {
  return `<g id="regle-puis-perturbation" aria-label="Composant infaillible puis perturbation de sortie">
    ${entry(y)}
    ${arrow(INPUT + 19, GATE - 64, y)}
    ${chip(GATE, y, 1, 'Composant infaillible')}
    ${text('Composant infaillible', GATE, y - 73, 24)}
    ${arrow(GATE + 63, CENTER - 29, y)}
    ${bit(CENTER, y, 0, 'Sortie correcte')}
    ${path(`M ${CENTER + 26} ${y} H ${HIT}`, 3.2)}
    ${arrow(HIT, OUTPUT - 30, y, RED)}
    ${externalPerturbation(y)}
    ${bit(OUTPUT, y, 1, 'Sortie', true)}
  </g>`;
}

function faultyComponent(y) {
  return `<g id="composant-faillible" aria-label="Composant faillible produisant une sortie erronée">
    ${boundary(y)}
    ${entry(y)}
    ${arrow(INPUT + 19, LEFT, y)}
    ${text('Composant faillible', CENTER, y - 74, 29, 650)}
    <g transform="translate(${CENTER} ${y}) scale(3.2)">${chipTraces()}</g>
    <circle cx="${CENTER}" cy="${y}" r="14" fill="${RED}" stroke="#963137" stroke-width="1.8"/>
    ${path(`M ${CENTER - 4.5} ${y - 4.5} l 9 9 m 0 -9 l -9 9`, 2.4, '#fff5f5')}
    ${arrow(RIGHT, OUTPUT - 30, y, RED)}
    ${bit(OUTPUT, y, 1, 'Sortie', true)}
  </g>`;
}

export function perturbationSlide(slide, { thumbnail = false } = {}) {
  const viewport = thumbnail ? 'width="800" height="450" viewBox="976 205 904 652"' :
    'width="1920" height="1080" viewBox="0 0 1920 1080"';
  return `<svg xmlns="http://www.w3.org/2000/svg" ${viewport} role="img" aria-labelledby="titre">
  <title id="titre">Règle, perturbation et défaillance</title>
  <style>text { fill: ${INK}; font-family: "Segoe UI", Arial, sans-serif; } .bit { fill: white; }</style>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    ${slide === 3 ? `<g id="equivalence" aria-label="Équivalence pour cet exemple">
      ${boundary(TOP, true)}
      ${text('=', CENTER, (TOP + BOTTOM) / 2 + 19, 62, 600)}
    </g>` : ''}
    ${idealThenPerturbed(TOP)}
    ${slide >= 2 ? faultyComponent(BOTTOM) : ''}
  </g>
</svg>\n`;
}
