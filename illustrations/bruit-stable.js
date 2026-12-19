const WIDTH = 1920;
const HEIGHT = 1080;
const DOTS = 24;
const ROWS = [188, 430, 672, 914];
const RECOVERY_ROWS = [172, 278, 384, 490, 596, 702, 808, 914];
const INK = '#161e29';
const LINE = '#344b60';
const DOT = '#66849a';
const RED = '#d54b52';

const corrected = {
  id: 'avec-correction',
  title: 'Avec correction',
  x: 1183,
  errors: [[1, 8, 11, 15, 20], [3, 6, 13, 22], [0, 5, 10, 14, 17, 23], [2, 7, 12, 19, 21]],
};
const naive = {
  id: 'sans-correction',
  title: 'Sans correction',
  x: 1638,
  errors: [0, 4, 10, 14].map(count => [1, 8, 14, 21, 3, 6, 11, 12, 17, 19, 0, 4, 15, 23].slice(0, count)),
};
const recovery = {
  ...corrected,
  errors: [
    corrected.errors[0], corrected.errors[1],
    [0, 2, 3, 7, 9, 11, 12, 14, 17, 20, 23],
    [1, 4, 6, 9, 11, 13, 15, 18, 22],
    [2, 6, 7, 13, 16, 20, 22],
    [0, 6, 9, 16, 19, 22],
    [2, 7, 12, 19, 21],
    [4, 8, 15, 20],
  ],
};

function path(d, width, color = LINE) {
  return `<path d="${d}" stroke="${color}" stroke-width="${width}"/>`;
}

function heading(x, title) {
  return `<text x="${x}" y="96" font-size="35" font-weight="650" text-anchor="middle">${title}</text>`;
}

function vector(x, y, errors, number) {
  const brackets = 'M -174 -29 h -13 v 58 h 13 M 174 -29 h 13 v 58 h -13';
  const dots = Array.from({ length: DOTS }, (_, i) => {
    const position = (i % 12 - 5.5) * 28.7;
    const row = i < 12 ? -14.1 : 14.1;
    const fault = errors.includes(i);
    return `<g transform="translate(${position.toFixed(2)} ${row})">
        <circle data-bit="${i + 1}" data-fault="${fault}" r="9.9" fill="${fault ? RED : DOT}" stroke="${fault ? '#963137' : LINE}" stroke-width="1.8"/>${
          fault ? '\n        <path d="M -3.1 -3.1 l 6.2 6.2 m 0 -6.2 l -6.2 6.2" stroke="#fff5f5" stroke-width="2"/>' : ''
        }
      </g>`;
  });
  return `<g transform="translate(${x} ${y})" aria-label="État ${number}, ${errors.length} erreurs sur ${DOTS}">
      ${path(brackets, 2.8)}
      ${dots.join('\n      ')}
    </g>`;
}

function arrow(x, top, bottom) {
  return path(`M ${x} ${top} V ${bottom} m -6 -7 l 6 7 l 6 -7`, 2.9);
}

function circuit(x, incoming, outgoing) {
  const y = (incoming + outgoing) / 2;
  const body = 'M -48 -30 h 96 a 5 5 0 0 1 5 5 v 50 a 5 5 0 0 1 -5 5 h -96 a 5 5 0 0 1 -5 -5 v -50 a 5 5 0 0 1 5 -5 Z';
  const pins = 'M -53 -13 h -9 m 9 13 h -9 m 9 13 h -9 M 53 -13 h 9 m -9 13 h 9 m -9 13 h 9';
  const traces = 'M -25 -11 h 12 l 12 11 h 26 M -25 11 h 12 l 12 -11';
  return `${arrow(x, incoming + 41, y - 41)}
    <g transform="translate(${x} ${y})" aria-label="Passage dans le circuit">
      ${path(body + ' ' + pins, 3.2, INK)}
      ${path(traces, 2.5)}
      <g fill="${DOT}" stroke="${LINE}" stroke-width="1.5">
        <circle cx="-25" cy="-11" r="3.7"/><circle cx="-25" cy="11" r="3.7"/><circle cx="25" r="3.7"/>
      </g>
    </g>
    ${arrow(x, y + 40, outgoing - 39)}`;
}

function column({ id, title, x, errors }, rows, connect) {
  const groups = rows.flatMap((y, i) => [
    vector(x, y, errors[i], i + 1),
    ...(i + 1 < rows.length ? [connect(x, y, rows[i + 1])] : []),
  ]);
  return `<g id="${id}" aria-label="${title}">
    ${heading(x, title)}
    ${groups.join('\n    ')}
  </g>`;
}

function gauges() {
  const x = 1450, width = 342, limit = x + width / 2;
  const bars = RECOVERY_ROWS.map((y, index) => {
    const count = recovery.errors[index].length;
    const percent = Math.round(100 * count / DOTS);
    return `<g data-errors="${count}" aria-label="${count} erreurs sur ${DOTS}">
      <rect x="${x}" y="${y - 10}" width="${width}" height="20" rx="3" stroke="${LINE}" stroke-width="1.9"/>
      <rect x="${x + 2.8}" y="${y - 7.2}" width="${((width - 5.6) * count / DOTS).toFixed(2)}" height="14.4" rx="1.7" fill="${RED}"/>
      <text x="1810" y="${y}" dominant-baseline="central" font-size="23" font-weight="600">${percent} %</text>
    </g>`;
  });
  return `<g id="taux-erreur" aria-label="Proportion d’erreurs">
    ${heading(limit, 'Taux d’erreur')}
    <text x="${limit}" y="132" text-anchor="middle" font-size="20" font-weight="600">50 %</text>
    ${bars.join('\n    ')}
    <path d="M ${limit} 142 V 936" stroke="${LINE}" stroke-width="1.8" stroke-dasharray="4 6"/>
  </g>`;
}

export function noiseSlide(slide, { thumbnail = false } = {}) {
  const comparison = slide === 2, settling = slide === 3;
  const viewport = thumbnail ? 'width="800" height="450" viewBox="940 50 950 925"' :
    `width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}"`;
  const title = settling ? 'Résorption d’un pic de bruit' : comparison ? 'Bruit stable et bruit accumulé' : 'Bruit stable au fil des cycles';
  const description = settling ? 'Après un pic à onze erreurs sur vingt-quatre, le bruit redescend progressivement. Le repère des jauges marque cinquante pour cent.' :
    comparison ? 'Deux colonnes de quatre vecteurs. Le bruit reste du même ordre avec correction. Sans correction, quatorze points sur vingt-quatre sont en erreur au dernier état.' :
      'Quatre vecteurs de vingt-quatre points reliés par trois passages dans un circuit. Les erreurs changent de place et restent entre quatre et six points.';
  return `<svg xmlns="http://www.w3.org/2000/svg" ${viewport} role="img" aria-labelledby="titre description">
  <title id="titre">${title}</title>
  <desc id="description">${description}</desc>
  <style>text { fill: ${INK}; font-family: "Segoe UI", Arial, sans-serif; }</style>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
  ${settling ? column(recovery, RECOVERY_ROWS, (x, y, next) => arrow(x, y + 37, next - 36)) : column(corrected, ROWS, circuit)}
  ${settling ? gauges() : comparison ? column(naive, ROWS, circuit) : ''}
  </g>
</svg>\n`;
}
