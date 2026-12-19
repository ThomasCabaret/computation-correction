import { noiseSlide } from './bruit-stable.js';

export const illustrations = [{
  id: 'bruit-stable',
  title: 'Le bruit au fil des cycles',
  description: 'Comparer la représentation corrigée à une succession de circuits qui accumulent les erreurs.',
  slides: [
    { number: 1, title: 'Bruit stable', filename: '01-bruit-stable' },
    { number: 2, title: 'Comparaison', filename: '02-comparaison' },
  ],
  render: noiseSlide,
}];

export function svgUrl(source) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
}
