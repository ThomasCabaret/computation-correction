import { noiseSlide } from './bruit-stable.js';

export const illustrations = [{
  id: 'bruit-stable',
  title: 'Le bruit au fil des cycles',
  description: 'Comparer les deux circuits, puis suivre la résorption d’un pic d’erreurs.',
  previewSlide: 2,
  slides: [
    { number: 1, title: 'Bruit stable', filename: '01-bruit-stable' },
    { number: 2, title: 'Comparaison', filename: '02-comparaison' },
    { number: 3, title: 'Résorption du pic', filename: '03-resorption' },
  ],
  render: noiseSlide,
}];

export function svgUrl(source) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
}
