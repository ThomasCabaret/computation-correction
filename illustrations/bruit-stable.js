const WIDTH = 1920;
const HEIGHT = 1080;
const DOTS = 12;
const ROWS = [205, 432, 659, 886];
const INK = '#f1f7ff';
const EDGE = '#182637';
const LINE = '#bcd6ed';

const corrected = {
  id: 'avec-correction',
  title: 'Avec correction',
  x: 1183,
  errors: [[1, 8], [3, 6, 10], [5], [0, 9]],
};
const naive = {
  id: 'sans-correction',
  title: 'Sans correction',
  x: 1638,
  errors: [[], [2, 8], [2, 4, 7, 8, 11], [0, 2, 4, 6, 7, 8, 11]],
};

function outlinedPath(d, width, color = LINE) {
  return `<path d="${d}" stroke="${EDGE}" stroke-width="${width + 3}"/>
      <path d="${d}" stroke="${color}" stroke-width="${width}"/>`;
}

function vector(x, y, errors, number) {
  const brackets = 'M -176 -20 h -11 v 40 h 11 M 176 -20 h 11 v 40 h -11';
  const dots = Array.from({ length: DOTS }, (_, i) => {
    const position = (i - (DOTS - 1) / 2) * 28.7;
    const fault = errors.includes(i);
    return `<g transform="translate(${position.toFixed(2)} 0)">
        <circle data-bit="${i + 1}" data-fault="${fault}" r="11.1" fill="${fault ? '#f76969' : '#cbe5fb'}" stroke="${EDGE}" stroke-width="2.6"/>${
          fault ? '\n        <path d="M -3.2 -3.2 l 6.4 6.4 m 0 -6.4 l -6.4 6.4" stroke="#5c2632" stroke-width="2.4"/>' : ''
        }
      </g>`;
  });
  return `<g transform="translate(${x} ${y})" aria-label="État ${number}, ${errors.length} erreurs sur ${DOTS}">
      ${outlinedPath(brackets, 2.6)}
      ${dots.join('\n      ')}
    </g>`;
}

function circuit(x, incoming, outgoing) {
  const y = (incoming + outgoing) / 2;
  const arrows = `M 0 ${incoming + 31 - y} V -43 m -7 -8 l 7 8 l 7 -8
    M 0 42 V ${outgoing - 33 - y} m -7 -8 l 7 8 l 7 -8`;
  const body = 'M -48 -30 h 96 a 5 5 0 0 1 5 5 v 50 a 5 5 0 0 1 -5 5 h -96 a 5 5 0 0 1 -5 -5 v -50 a 5 5 0 0 1 5 -5 Z';
  const pins = 'M -53 -13 h -9 m 9 13 h -9 m 9 13 h -9 M 53 -13 h 9 m -9 13 h 9 m -9 13 h 9';
  const traces = 'M -25 -11 h 12 l 12 11 h 26 M -25 11 h 12 l 12 -11';
  return `<g transform="translate(${x} ${y})" aria-label="Passage dans le circuit">
      ${outlinedPath(arrows, 3.1)}
      ${outlinedPath(body + ' ' + pins, 3.1, INK)}
      ${outlinedPath(traces, 2.4, '#a9ceec')}
      <g fill="#cbe5fb" stroke="${EDGE}" stroke-width="1.5">
        <circle cx="-25" cy="-11" r="3.7"/><circle cx="-25" cy="11" r="3.7"/><circle cx="25" r="3.7"/>
      </g>
    </g>`;
}

function column({ id, title, x, errors }) {
  const groups = ROWS.flatMap((y, i) => [
    vector(x, y, errors[i], i + 1),
    ...(i + 1 < ROWS.length ? [circuit(x, y, ROWS[i + 1])] : []),
  ]);
  return `<g id="${id}" aria-label="${title}">
    <text x="${x}" y="119" font-family="Segoe UI, Arial, sans-serif" font-size="35" font-weight="650"
      text-anchor="middle" fill="${INK}" stroke="${EDGE}" stroke-width="3"
      paint-order="stroke fill">${title}</text>
    ${groups.join('\n    ')}
  </g>`;
}

export function noiseSlide(slide, { thumbnail = false } = {}) {
  const comparison = slide === 2;
  const viewport = thumbnail ? 'width="800" height="450" viewBox="940 70 950 900"' :
    `width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" ${viewport} role="img" aria-labelledby="titre description">
  <title id="titre">${comparison ? 'Bruit stable et bruit accumulé' : 'Bruit stable au fil des cycles'}</title>
  <desc id="description">${comparison ? 'Deux colonnes de quatre vecteurs. Le bruit reste du même ordre avec correction. Sans correction, sept points sur douze sont en erreur au dernier état.' : 'Quatre vecteurs de douze points reliés par trois passages dans un circuit. Les erreurs changent de place et restent entre un et trois points.'}</desc>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
  ${column(corrected)}
  ${comparison ? column(naive) : ''}
  </g>
</svg>\n`;
}
