import { DOT, INK, LINE, path, RED } from './clipart.js';

const START = 1230;
const END = 1660;
const LEVELS = [
  ['#b2cade', DOT, '#49677f'],
  ['#bdc9df', '#8e9dbc', '#687b9e'],
  ['#aebbd8', '#7f91b8', '#596e96'],
];
const NEW_LEVEL = ['#b7dfce', '#76b399', '#538772'];
const GREEN = '#316d58';

function text(value, x, y, { size = 27, weight = 600, color = INK, align = 'middle' } = {}) {
  return `<text x="${x}" y="${y}" text-anchor="${align}" font-size="${size}" font-weight="${weight}" fill="${color}">${value}</text>`;
}

function asynchronousFront() {
  const depths = [3, 4, 4, 5, 4, 3, 4, 3, 4];
  const left = 1101, top = 291, pitch = 76;
  const cells = depths.map((depth, col) => Array.from({ length: depth }, (_, row) => {
    const active = row === depth - 1;
    const fault = col === 4 && row === 1;
    const x = left + col * pitch, y = top + row * pitch;
    const fill = fault ? '#ebafb1' : (row + col * 3 + Math.floor(col / 2)) % 4 < 2 ? '#c8dce9' : DOT;
    return `<rect x="${x + 2}" y="${y + 2}" width="72" height="72" rx="4" fill="${fill}"
      fill-opacity="${active || fault ? 1 : .53}" stroke="${fault ? RED : LINE}" stroke-width="${active || fault ? 2.8 : 1.4}"/>
      ${fault ? path(`M ${x + 29} ${y + 29} l 18 18 m 0 -18 l -18 18`, 3.2, '#a63b44') : ''}`;
  }).join('\n    ')).join('\n    ');
  const front = depths.flatMap((rows, i) => [[left + i * pitch, top + rows * pitch + 4],
    [left + (i + 1) * pitch, top + rows * pitch + 4]]);
  return `<g id="calcul-asynchrone">
    ${text('Calcul asynchrone tolérant aux erreurs', 1443, 188, { size: 33, weight: 650 })}
    ${cells}
    <polyline points="${front.map(point => point.join(',')).join(' ')}" stroke="${LINE}" stroke-width="3"/>
    ${path('M 1184 789 h 43', 3)}
    ${text('Mises à jour décalées', 1242, 798, { align: 'start', color: LINE, size: 25 })}
    ${path('M 1534 782 l 14 14 m 0 -14 l -14 14', 3, RED)}
    ${text('Défaillance locale', 1561, 798, { align: 'start', color: LINE, size: 25 })}
    ${text('Schéma de principe', 1443, 879, { color: LINE, size: 22 })}
  </g>`;
}

function pyramid(x, bottom, depth, grown = false) {
  const side = 115, height = 26;
  const lower = ([x, y]) => [x, y + height];
  function face(points, color, edge) {
    return `<polygon points="${points.map(point => point.join(',')).join(' ')}" fill="${color}" stroke="${edge}" stroke-width="2"/>`;
  }
  return Array.from({ length: depth }, (_, i) => {
    const half = side * (1 - .16 * i) / 2;
    const width = half * Math.sqrt(3);
    const y = bottom - height - side / 2 - i * height;
    const left = [x - width, y], right = [x + width, y];
    const front = [x, y + half], back = [x, y - half];
    const added = grown && i === depth - 1;
    const [top, faceLeft, faceRight] = added ? NEW_LEVEL : LEVELS[i];
    const edge = added ? GREEN : LINE;
    return `<g class="${added ? 'nouveau-niveau' : 'niveau'}">
      ${face([left, front, lower(front), lower(left)], faceLeft, edge)}
      ${face([front, right, lower(right), lower(front)], faceRight, edge)}
      ${face([left, back, right, front], top, edge)}
    </g>`;
  }).join('\n  ');
}

function timeline() {
  return `<g id="hierarchie-preparee">
    ${text('1986 · Hiérarchie préparée au départ', 1445, 152, { size: 33, weight: 650 })}
    ${text('Au départ', START, 237, { color: LINE })}
    ${text('En cours de calcul', END, 237, { color: LINE })}
    ${pyramid(START, 442, 3)}
    ${path('M 1360 380 H 1530 m -13 -9 l 13 9 -13 9', 3.4)}
    ${pyramid(END, 442, 3)}
  </g>`;
}

function growth() {
  return `<g id="hierarchie-auto-organisee">
    ${path('M 1090 499 H 1800', 1.8, '#b0c1ce')}
    ${text('2001 · La hiérarchie grandit pendant le calcul', 1445, 569, { size: 33, weight: 650 })}
    ${pyramid(START, 829, 2)}
    ${path('M 1360 766 H 1530 m -13 -9 l 13 9 -13 9', 3.4)}
    ${pyramid(END, 829, 3, true)}
    ${text('Niveau construit', END, 879, { size: 25, color: GREEN })}
    ${text('Péter Gács · Journal of Statistical Physics, 2001', 1445, 980, { size: 22, color: LINE })}
  </g>`;
}

export function selfOrganizationSlide(slide, { thumbnail = false } = {}) {
  const viewport = thumbnail ? 'width="800" height="450" viewBox="1016 117 858 904"' :
    'width="1920" height="1080" viewBox="0 0 1920 1080"';
  const descriptions = [
    'Un front irrégulier matérialise les mises à jour locales, avec un défaut signalé en rouge.',
    'Une hiérarchie est préparée à l’avance et conserve la même profondeur pendant le calcul.',
    'Comparaison de deux départs du calcul. La première hiérarchie est préparée à l’avance. La seconde acquiert un niveau supplémentaire pendant le calcul.',
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" ${viewport} role="img" aria-labelledby="titre description">
  <title id="titre">Gács et l’auto-organisation</title>
  <desc id="description">${descriptions[slide - 1]}</desc>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round" font-family="Segoe UI, Arial, sans-serif">
    ${slide === 1 ? asynchronousFront() : timeline()}
    ${slide === 3 ? growth() : ''}
  </g>
</svg>\n`;
}
