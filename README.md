# Calcul fiable — laboratoires interactifs

Double-cliquer sur **`lancer_simulation.bat`**. Le navigateur ouvre la mémoire 2D ; l’onglet **Calcul 3D** donne accès au volume. Le seul prérequis est Node.js. Le lanceur installe Three.js si nécessaire au premier lancement. Garder la console ouverte ; `Ctrl+C` arrête le serveur.

Depuis un terminal dans ce dossier :

```powershell
npm ci
npm start
```

Adresses par défaut : [mémoire 2D](http://127.0.0.1:8080/) et [calcul 3D](http://127.0.0.1:8080/calcul-3d.html). Le serveur utilise le prochain port libre entre 8080 et 8090 si nécessaire.

## Mémoire 2D

Une grille torique **8 × 8** mémorise initialement **0** (bleu) ; **1** est clair. À chaque cycle : majorité de **la cellule, son voisin nord et son voisin est**, calculée simultanément pour toutes les cellules depuis le même état, puis inversion indépendante de chaque bit avec probabilité `p`.

- **Vitesse** : de 0,25 à 60 cycles/s. **Bruit** : de 0 à 30 %, réglé manuellement et constant tant que vous ne déplacez pas le curseur.
- **Cliquer-glisser sur la grille** peint des défauts à 1. Tant que le bouton reste appuyé, le pinceau entretient les défauts sous le pointeur. Relâcher permet d’observer la récupération. Le pinceau peut faire 1 × 1, 3 × 3 ou 5 × 5 cellules ; il traverse les bords périodiques.
- **Jaune** : les trois entrées d’un exemple de mise à jour. **Vert** : la cible et les cellules effectivement modifiées par la majorité. Les flashes durent **280 ms réelles**, même à grande vitesse ; les événements proches peuvent donc se superposer. L’exemple de voisinage est maintenu pendant cette durée. Les deux couleurs binaires restent visibles.
- Pause/lecture (`Espace`), un cycle, recommencer (`R`), plein écran. La reprise et le redémarrage conservent les réglages de vitesse et de bruit.

Pour voir la réparation d’un amas : mettre le bruit à **0 %**, peindre une petite zone, relâcher. Une mise à jour locale n’est pas nécessairement une correction par rapport au bit initial : elle peut également étendre un défaut. Sur un tore fini, des bandes enroulées ou l’état uniforme opposé peuvent rester stables.

## Calcul 3D

Le volume contient **48 plans de 8 × 8 cellules**, soit **3 072 cellules physiques**. Chaque plan code un bit logique ; l’axe des plans porte un automate cellulaire élémentaire 1D. Les voisinages sont périodiques dans les plans et sur l’axe du calcul.

Un cycle physique suit exactement cet ordre :

1. Une étape de Toom dans chacun des plans, simultanément.
2. Une étape de la règle 1D, le long de chaque ligne perpendiculaire aux plans.
3. Le bruit indépendant, avec le taux manuel choisi.

C’est un prototype expérimental de cette architecture, sans revendication d’un seuil ni d’une garantie de fiabilité pour les paramètres affichés.

**Règle par défaut : 54**, avec un motif initial mélangé et reproductible, pour voir des structures mobiles sur un fond organisé. Sont aussi disponibles : **90** (XOR gauche/droite, triangles), **150** (XOR à trois entrées), **110** et **30**. Le départ peut être mélangé, constitué d’impulsions espacées ou d’une impulsion unique. Changer la règle ou le départ réinitialise l’expérience. La règle 90 avec plusieurs impulsions permet de superposer les motifs triangulaires.

- **Plans transparents** : les états binaires, un plan plus opaque et les défauts orange dans le volume. Glisser pour tourner, molette pour zoomer, clic droit pour déplacer.
- **Défauts seuls** : seuls les voxels différents de la référence idéale restent visibles, dans la cage du volume. Une case à 1 dans un plan censé porter 1 est correcte et reste invisible dans ce mode.
- **Tranche seule** : un seul plan, cadré de plus près.
- **Plan observé** : sélection par curseur ou clic sur une colonne d’un chronogramme.
- À droite : deux chronogrammes synchronisés, **référence idéale** et **majorité des plans physiques**, une ligne par cycle, le temps descendant. Les écarts et les égalités sont orange ; les 144 derniers cycles sont conservés à l’écran.
- Sous les chronogrammes : la tranche sélectionnée, que l’on peut peindre, et deux perturbations contrôlées : **amas 3 × 3** ou **plan entier inversé**.
- Décocher **Calcul 1D actif** conserve la valeur logique attendue et ne fait tourner que Toom et le bruit. Cela permet d’isoler la réparation d’un amas. Le temps logique `t` se fige, le compteur de cycles physiques continue.

La référence idéale sert exclusivement aux mesures, aux vues et aux perturbations contrôlées demandées par l’utilisateur. Elle ne participe **jamais** à la correction ou à l’évolution des cellules physiques. La majorité est une lecture sans rétroaction ; une égalité est signalée comme un écart logique. Un plan entier incorrect peut être protégé par Toom ; le calcul peut aussi propager une erreur logique.

## Code et vérification

- `simulation.js` : Toom, bruit, pinceau torique, lecture et générateur aléatoire.
- `app.js` : mémoire interactive Canvas 2D, composition **1920 × 1080**.
- `volume-simulation.js` : moteur 3D indépendant du rendu, référence et projection.
- `volume.js` : rendu Three.js, vues, caméra et commandes.
- `scripts/serve.mjs` : serveur local lié uniquement à `127.0.0.1`.

```powershell
npm test
```

Les tests vérifient les voisinages périodiques, les mises à jour synchrones, l’ordre majorité/bruit, les règles 1D, la correspondance volume/référence sans bruit pour les cinq règles, la réparation d’un amas, la stabilité d’un plan inversé et l’indépendance du calcul physique vis-à-vis de la référence.

Un test navigateur facultatif se lance avec `node tests/browser-smoke.mjs` si Playwright est installé et le serveur actif ; `PLAYWRIGHT_ROOT` peut désigner une installation existante de Playwright. Three.js est installé localement : aucun CDN ni compte externe n’est nécessaire à l’utilisation.

Source sur la règle 54 : [Complete Characterization of Structure of Rule 54](https://arxiv.org/abs/1410.3096).
