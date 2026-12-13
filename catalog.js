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
  id: 'du-bit-au-volume', title: 'Du bit au volume', duration: 100,
  format: '2D → 3D · règle 54', preview: 'du-bit-au-volume',
  description: 'Du chronogramme d’un automate 1D aux mémoires de Toom : construction, correction, calcul et bruit.',
}, {
  id: 'von-neumann', title: 'Von Neumann · multiplexage', duration: 100,
  format: '3D · circuits binaires', preview: 'von-neumann',
  description: 'Dupliquer un circuit, brasser les copies d’un signal et restaurer ses valeurs par des portes majoritaires.',
}, {
  id: 'colonies-2d', title: 'Métacellules · analogie 2D', duration: 60,
  format: '2D · règle 110 en tuiles 4 × 4', preview: 'colonies-2d',
  description: 'Découvrir un motif logique dans l’évolution de micro-états colorés. Une analogie visuelle des métacellules.',
}, {
  id: 'asynchrone-2d', title: 'Un calcul sans horloge globale', duration: 60,
  format: '2D · règle 54 · horloges locales', preview: 'asynchrone-2d',
  description: 'Un front irrégulier avance cellule par cellule. Une courte mémoire locale préserve le calcul synchrone.',
}, {
  id: 'colonies-recursives', title: 'Une émulation dans l’émulation', duration: 108,
  format: '2D · émulateurs imbriqués → terminal bicolore', preview: 'colonies-recursives',
  description: 'Retrouver l’émulateur à plusieurs échelles, puis révéler l’automate bicolore qu’il exécute au dernier niveau.',
}];
