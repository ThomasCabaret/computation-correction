import { noiseSlide } from './bruit-stable.js';
import { lifetimeSlide } from './duree-de-vie.js';
import { perturbationSlide } from './regle-perturbation.js';
import { criticalThresholdSlide } from './seuil-critique.js';
import { synchronisationSlide } from './synchronisation.js';
import { selfOrganizationSlide } from './auto-organisation.js';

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
}, {
  id: 'regle-perturbation',
  title: 'Règle et perturbation',
  description: 'Comparer une sortie perturbée et la même erreur produite à l’intérieur du composant.',
  previewSlide: 3,
  slides: [
    { number: 1, title: 'Perturbation de sortie', filename: '01-perturbation-de-sortie' },
    { number: 2, title: 'Composant faillible', filename: '02-composant-faillible' },
    { number: 3, title: 'Équivalence', filename: '03-equivalence' },
  ],
  render: perturbationSlide,
}, {
  id: 'duree-de-vie',
  title: 'Durée de vie du calcul',
  description: 'Comparer l’effet de composants plus fiables à celui d’un nombre de copies plus élevé.',
  format: 'Face caméra · plan serré',
  framing: 'close',
  slides: [{ number: 1, title: 'Fiabilité et redondance', filename: '01-fiabilite-redondance' }],
  render: lifetimeSlide,
}, {
  id: 'seuil-critique',
  title: 'Les bornes du seuil critique',
  description: 'Situer une construction fiable, une borne d’impossibilité et le seuil critique inconnu.',
  slides: [{ number: 1, title: 'Bornes du seuil critique', filename: '01-bornes-du-seuil' }],
  render: criticalThresholdSlide,
}, {
  id: 'synchronisation',
  title: 'Horloge commune et désynchronisation',
  description: 'Comparer quatre mises à jour alignées et le cas où une cellule se met à jour en retard.',
  previewSlide: 2,
  slides: [
    { number: 1, title: 'Mises à jour simultanées', filename: '01-mises-a-jour-simultanees' },
    { number: 2, title: 'Mise à jour décalée', filename: '02-mise-a-jour-decalee' },
  ],
  render: synchronisationSlide,
}, {
  id: 'auto-organisation',
  title: 'Gács et l’auto-organisation',
  description: 'Illustrer le calcul asynchrone, puis comparer une hiérarchie préparée d’avance et une hiérarchie qui grandit pendant le calcul.',
  previewSlide: 3,
  slides: [
    { number: 1, title: 'Calcul asynchrone', filename: '01-calcul-asynchrone' },
    { number: 2, title: 'Hiérarchie préparée', filename: '02-hierarchie-preparee' },
    { number: 3, title: 'Auto-organisation', filename: '03-auto-organisation' },
  ],
  render: selfOrganizationSlide,
}];

export function svgUrl(source) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
}
