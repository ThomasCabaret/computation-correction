export const INK = '#161e29';
export const LINE = '#344b60';
export const DOT = '#66849a';
export const RED = '#d54b52';

export function path(d, width, color = LINE) {
  return `<path d="${d}" stroke="${color}" stroke-width="${width}"/>`;
}

export function chipTraces() {
  const traces = 'M -25 -11 h 12 l 12 11 h 26 M -25 11 h 12 l 12 -11';
  return `${path(traces, 2.5)}
      <g fill="${DOT}" stroke="${LINE}" stroke-width="1.5">
        <circle cx="-25" cy="-11" r="3.7"/><circle cx="-25" cy="11" r="3.7"/><circle cx="25" r="3.7"/>
      </g>`;
}

export function chip(x, y, scale = 1, caption = 'Composant') {
  const body = 'M -48 -30 h 96 a 5 5 0 0 1 5 5 v 50 a 5 5 0 0 1 -5 5 h -96 a 5 5 0 0 1 -5 -5 v -50 a 5 5 0 0 1 5 -5 Z';
  const pins = 'M -53 -13 h -9 m 9 13 h -9 m 9 13 h -9 M 53 -13 h 9 m -9 13 h 9 m -9 13 h 9';
  return `<g transform="translate(${x} ${y}) scale(${scale})" aria-label="${caption}">
      ${path(body + ' ' + pins, 3.2, INK)}
      ${chipTraces()}
    </g>`;
}
