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

- **Voxels transparents** : chaque cellule est un cube de même côté que l’espacement des centres dans les trois directions. Les 48 tranches sont donc jointives, sans espace. La tranche choisie est opaque, avec une épaisseur d’un voxel ; les défauts orange ont exactement la même taille que les cellules normales. Les traits délimitent les cubes sans les rétrécir. Glisser pour tourner, molette pour zoomer, clic droit pour déplacer.
- **Défauts seuls** : seuls les voxels différents de la référence idéale restent visibles, dans la cage du volume. Une case à 1 dans un plan censé porter 1 est correcte et reste invisible dans ce mode.
- **Tranche seule** : 64 voxels jointifs, cadrés de plus près, avec leur épaisseur. Les défauts restent orange.
- **Tranche observée** : sélection par curseur ou clic sur une colonne d’un chronogramme.
- À droite : deux chronogrammes synchronisés, **référence idéale** et **majorité des plans physiques**, une ligne par cycle, le temps descendant. Les écarts et les égalités sont orange ; les 144 derniers cycles sont conservés à l’écran.
- Sous les chronogrammes : la tranche sélectionnée, que l’on peut peindre, et deux perturbations contrôlées : **amas 3 × 3** ou **plan entier inversé**.
- Décocher **Calcul 1D actif** conserve la valeur logique attendue et ne fait tourner que Toom et le bruit. Cela permet d’isoler la réparation d’un amas. Le temps logique `t` se fige, le compteur de cycles physiques continue.

La référence idéale sert exclusivement aux mesures, aux vues et aux perturbations contrôlées demandées par l’utilisateur. Elle ne participe **jamais** à la correction ou à l’évolution des cellules physiques. La majorité est une lecture sans rétroaction ; une égalité est signalée comme un écart logique. Un plan entier incorrect peut être protégé par Toom ; le calcul peut aussi propager une erreur logique.

## Pourquoi le calcul supporte moins bien le bruit que la mémoire seule

La mémoire applique seulement Toom puis le bruit. Le calcul applique en plus la règle 1D : un défaut qui subsiste après Toom peut affecter plusieurs sorties et voyager vers les tranches voisines. Les défauts propagés ne sont plus de simples inversions indépendantes ; leurs corrélations spatiales et temporelles comptent. Le taux de bruit injecté n’est donc pas le taux total de déviation après calcul. Par ailleurs, garder **les 48 bits** corrects est plus exigeant que garder un seul bit.

Diagnostic reproductible :

```powershell
npm run analyze
```

Le script utilise le moteur réel, 12 graines consécutives à partir de `20261209`, des plans 8 × 8 et un horizon de 1 500 cycles. Il compte le premier cycle présentant une majorité incorrecte ou une égalité, pour un bit en mémoire isolée et pour au moins un des 48 bits dans les autres cas. Les simulations encore correctes à la fin sont censurées, pas déclarées immortelles. Résultat de cette série :

| Système | Essais avec un premier échec à p = 3,6 % | À p = 8 % |
|---|---:|---:|
| Une mémoire de 64 cellules | 0 / 12 | 8 / 12 |
| 48 mémoires, sans calcul | 0 / 12 | 12 / 12 |
| 48 bits, calcul avec la règle 54 | 8 / 12 | 12 / 12 |

Les détails, temps de premier passage et censures sont écrits dans `output/analysis/reliability.json`. Cet essai limité ne mesure pas un seuil critique et le premier échec n’est pas nécessairement irréversible. Pour la graine par défaut à 3,6 %, la première erreur décodée survient au cycle 371 ; à 500 cycles, 14 bits sur 48 diffèrent de la référence, avec un maximum de 19 sur cette trajectoire. Une divergence étendue ne signifie donc pas que tous les bits sont faux simultanément.

Deux contre-exemples déterministes sont vérifiés par les tests : un amas carré 6 × 6 contient 36 erreurs sur 64, donc une majorité incorrecte, mais Toom seul rétablit la majorité après 3 cycles et supprime l’amas après 11 cycles sans bruit. Avec la règle 54 et la graine `1`, inverser entièrement le plan `12` fait temporairement diverger le calcul, mais les deux trajectoires se rejoignent après 8 cycles sans bruit : la règle peut aussi effacer des différences. En revanche, en mémoire seule, un plan uniforme entièrement inversé est stable.

L’apparence brusque de l’échec résulte notamment de la lecture binaire par majorité et de la propagation des différences. Une transition de phase au sens thermodynamique demande une étude de tailles croissantes. Les résultats de [Gács–Reif](https://cs-web.bu.edu/faculty/gacs/papers/Gacs-Reif88.pdf) garantissent une simulation fiable pour un bruit suffisamment faible et des mémoires dimensionnées selon l’espace et la durée du calcul, sous les hypothèses de leur construction. Le seuil empirique de la mémoire isolée ne se transfère pas automatiquement au calcul ; cette démo utilise la variante nord–centre–est de Toom. Augmenter les plans sera une expérience distincte, sans supposer que 3,6 % appartient déjà au régime stable pour chaque règle.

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

## Scènes d’animation

Le [lecteur de scènes](http://127.0.0.1:8080/scenes.html) est indépendant des deux simulateurs, qui restent accessibles. La première scène, **Du bit au volume**, dure **100 secondes**, en 1920 × 1080. Elle démarre automatiquement et s’arrête sur sa dernière image.

| Temps | Mise en scène |
|---|---|
| 0–15 s | Une rangée de 32 bits ; 24 générations de la règle 54 construisent un mur vers le bas, ligne entière par ligne entière. |
| 15–24 s | Retour à la rangée initiale ; chaque mémoire grandit par côtés entiers de 1 à 8 voxels, sans étirement des cubes. |
| 24–36 s | Volume opaque, puis transparence autour d’une tranche et zoom sur sa mémoire. |
| 36–48 s | Défaut isolé, trois entrées de Toom surlignées, flèches et correction `maj(1,0,0)=0`. À 46 s, apparition de la barre de calcul ; de 46,5 à 48 s, fondu du reste de la tranche. |
| 48–56 s | Autre angle : les trois voxels de même position des tranches voisines ; calcul `001 → 1` selon la règle 54. |
| 56–66 s | Bruit à 1,5 % par voxel, inversion visible du voxel étudié, puis dézoom. |
| 66–100 s | 60 cycles supplémentaires, tranche opaque dans le volume transparent et mouvements de caméra lents, puis arrêt. |

Les états intermédiaires viennent du même moteur `VolumeSimulation` : correction, calcul et bruit sont effectivement distincts. Le défaut d’exemple est une perturbation contrôlée. La graine du bruit est choisie pour qu’une inversion soit visible sur le voxel étudié ; les tirages restent ceux d’une réalisation fixe du bruit, identique à chaque lecture. La référence idéale sert uniquement à repérer les défauts. La scène initiale du mur est sans bruit.

Les voxels gardent toujours leur taille entière pendant la construction du mur et des mémoires ; seuls les mouvements de caméra restent continus. Pendant les gros plans, les faces de la tranche sont quasi opaques (opacité 97,5 %), avec des arêtes internes très discrètes. Le fondu vers les trois cases de calcul est terminé avant le début du travelling à 48 s. La lecture finale à partir de 66 s conserve le rendu et le rythme précédents.

Les commandes du lecteur sont **hors du cadre du film**. **Plein écran** montre uniquement le film. La case **Textes** masque les annotations rédactionnelles ; les surlignages et les flèches restent visibles. **Image HD** télécharge une image PNG 1920 × 1080, avec les annotations visibles mais sans commandes. La barre temporelle et la liste des chapitres permettent de revoir un passage.

Raccourcis : `Espace` lecture/pause, `R` rejouer, `F` plein écran, `H` masquer/afficher le lecteur, flèches gauche/droite pour avancer ou reculer d’une image, `Maj` + flèches pour cinq secondes. Quand le lecteur est masqué, déplacer la souris dans le film le fait revenir. Le mode [film seul](http://127.0.0.1:8080/scenes.html?clean) reste sans commandes jusqu’à `H`.

L’URL accepte `?scene=du-bit-au-volume`, `&t=41`, `&paused`, `&clean` et `&no-labels`. La console expose :

```js
scenePlayer.seek(41);            // temps explicite en secondes, met en pause
scenePlayer.renderFrame(2580);   // frame 2580 à 60 images/s = seconde 43
scenePlayer.inspect();          // chapitre, phase, cycle et état de la cible
scenePlayer.png();              // image composée, textes inclus s’ils sont actifs
```

La lecture ne dépend pas du nombre de frames calculées précédemment : revenir en arrière reconstitue exactement l’état et la caméra au temps choisi. Les tirages aléatoires sont pré-calculés et le rendu est piloté par le temps explicite. Les pixels restent dépendants du navigateur, du GPU et des polices de la machine.

### Export image par image

Après `npm ci`, Chrome ou Edge doit être installé. L’exporteur démarre son propre serveur sur un port libre et le ferme ensuite ; les simulateurs déjà ouverts continuent de fonctionner.

```powershell
npm run render
```

Cela écrit les 6 000 images PNG du film à 60 images/s dans `output/scenes/du-bit-au-volume`, avec un manifeste `render.json`. Pour exporter seulement un extrait à 30 images/s :

```powershell
npm run render -- --start 41 --end 48 --fps 30 --output output/scenes/correction
```

Ajouter `--no-labels` pour masquer les textes, et `--overwrite` pour remplacer explicitement des images déjà présentes. Sans ce dernier argument, l’export s’arrête plutôt que d’écraser une image existante. Les bornes de fin sont exclusives.

Assemblage optionnel du film complet, si FFmpeg est installé :

```powershell
ffmpeg -framerate 60 -i output/scenes/du-bit-au-volume/frame_%06d.png -c:v libx264 -crf 18 -pix_fmt yuv420p output/scenes/du-bit-au-volume.mp4
```

### Ajouter une scène

`scenes/registry.js` déclare les scènes disponibles. Chaque scène possède un identifiant, une fabrique, une durée, des chapitres et une fonction `sample(secondes)` qui décrit son image au temps voulu. La première est dans `scenes/bit-to-volume.js`. Le lecteur commun est `scenes/player.js` ; le rendu de voxels, flèches, surlignages et annotations est dans `scenes/voxel-stage.js`. Ajouter une scène ne demande pas de modifier les simulateurs.

Les tests de scène vérifient la règle utilisée par le mur, la réplication en volume, les deux voisinages, l’ordre des opérations et la reproductibilité. `npm run test:browser` vérifie les simulateurs et le lecteur, dont la capture PNG et l’égalité des images après un retour arrière ; un serveur local doit être actif.
