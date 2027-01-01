// Lightweight catalogue shared by the dashboard and the scene registry.
export const simulations = [{
  id: 'memoire-2d', title: 'Mémoire de Toom', href: './memoire-2d.html',
  format: '2D · grille torique 8 × 8', preview: 'memoire-2d',
  description: 'Peindre des défauts, régler le bruit et observer la réparation par la règle de majorité locale.',
}, {
  id: 'calcul-3d', title: 'Un volume qui calcule', href: './calcul-3d.html',
  format: '3D · 48 mémoires de Toom', preview: 'calcul-3d',
  description: 'Explorer le calcul protégé, sélectionner une tranche et comparer les erreurs à la trajectoire idéale.',
}];

export const animations = [{
  id: 'du-bit-au-volume', title: 'Du bit au volume', duration: 154,
  format: '2D → 3D · règle 54', preview: 'du-bit-au-volume',
  description: 'Du chronogramme d’un automate 1D aux mémoires de Toom : construction, correction, calcul et bruit.',
}, {
  id: 'toom-partie-1', title: 'Mémoire de Toom · Partie 1', duration: 260.48,
  format: '2D · votes locaux, bruit et érosion', preview: 'toom-partie-1',
  description: 'Observer la règle de Toom, suivre le bruit dans la mémoire, puis comparer une colonne stable à un segment qui s’érode.',
}, {
  id: 'von-neumann', title: 'Von Neumann · multiplexage', duration: 141,
  format: '3D · circuits binaires', preview: 'von-neumann',
  styles: [{ id: 'original', title: 'Vue 3D' }, { id: 'vues-orthographiques', title: 'Avec vues de côté et de dessus' }],
  description: 'Dupliquer un circuit, brasser les copies d’un signal et restaurer ses valeurs par des portes majoritaires.',
}, {
  id: 'densite-information', title: 'Redondance et densité d’information', duration: 29,
  format: '2D · un bit dans plusieurs cellules', preview: 'densite-information',
  description: 'Suivre un bit bruité au fil des cycles, puis comparer sa densité dans des faisceaux et des grilles de taille croissante.',
}, {
  id: 'automate-programmable', title: 'Programmer un automate', duration: 166,
  format: '2D · Gács · encodage et émulation', preview: 'automate-programmable',
  description: 'Programmer un automate, imbriquer ses émulations et comparer la fiabilité à deux échelles.',
}, {
  id: 'colonies-2d', title: 'Métacellules · analogie 2D', duration: 60,
  format: '2D · règle 110 en tuiles 4 × 4', preview: 'colonies-2d',
  description: 'Découvrir un motif logique dans l’évolution de micro-états colorés. Une analogie visuelle des métacellules.',
}, {
  id: 'asynchrone-2d', title: 'Un calcul sans horloge globale', duration: 88,
  format: '2D · règle 54 · horloges locales', preview: 'asynchrone-2d',
  description: 'Des soldats en marche simulent la règle 54 avec une mémoire courte et des horloges locales modulo 3.',
}, {
  id: 'colonies-recursives', title: 'Une émulation dans l’émulation', duration: 108,
  format: '2D · émulateurs imbriqués → terminal bicolore', preview: 'colonies-recursives',
  description: 'Retrouver l’émulateur à plusieurs échelles, puis révéler l’automate bicolore qu’il exécute au dernier niveau.',
}, {
  id: 'machine-turing', title: 'Machine de Turing', duration: 21,
  format: 'Introduction · bande et transitions', preview: 'machine-turing',
  styles: [{ id: 'retro-80', title: 'Palette années 80' }, { id: 'original', title: 'Original' }],
  description: 'Suivre la tête de lecture, les écritures sur la bande et les règles qui commandent ses déplacements.',
}, {
  id: 'automate-terminal', title: 'Automates cellulaires', duration: 20,
  format: 'Introduction · automates 1D et 2D', preview: 'automate-terminal',
  styles: [{ id: 'monitoring', title: 'Tour de contrôle' }, { id: 'original', title: 'Terminal · additions binaires' }],
  description: 'Suivre deux additions binaires ou observer six automates en parallèle dans la tour de contrôle.',
}, {
  id: 'architecture-von-neumann', title: 'Architecture de von Neumann', duration: 20,
  format: 'Introduction · programme enregistré', preview: 'architecture-von-neumann',
  styles: [{ id: 'plan-technique', title: 'Plan technique' }, { id: 'original', title: 'Original' }],
  description: 'Suivre les instructions et les données entre une mémoire commune, les registres et l’unité de calcul.',
}, {
  id: 'composants-faillibles', title: 'Des composants faillibles', duration: 23,
  format: 'Introduction · carte de 150 composants', preview: 'composants-faillibles',
  styles: [{ id: 'circuit-graphite', title: 'Circuit graphite' },
    { id: 'circuit-moderne', title: 'Circuit moderne' }, { id: 'original', title: 'Original' }],
  description: 'Prendre du recul sur une carte animée par ses signaux, où les défauts locaux apparaissent en rouge.',
}, {
  id: 'cerveau', title: 'Quel est ce réseau ?', duration: 44,
  format: 'Conclusion · réseau et fiabilité', preview: 'cerveau',
  styles: [{ id: 'filaments-neuronaux', title: 'Filaments neuronaux' }, { id: 'original', title: 'Original' }],
  description: 'Suivre quatre indices autour d’un réseau de points qui grandit et révèle sa forme.',
}];

export function defaultAnimationStyle(animation) {
  return animation.styles?.[0]?.id ?? 'original';
}
