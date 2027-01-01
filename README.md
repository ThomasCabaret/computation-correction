# Calcul fiable — laboratoires interactifs

Double-cliquer sur **`lancer_simulation.bat`**. Le navigateur ouvre le **tableau de bord**, point d’entrée commun aux simulations, aux animations et aux illustrations. Le seul prérequis est Node.js. Le lanceur installe les dépendances si nécessaire au premier lancement. Garder la console ouverte ; `Ctrl+C` arrête le serveur.

Depuis un terminal dans ce dossier :

```powershell
npm ci
npm start
```

Adresse à conserver : **[tableau de bord local](http://127.0.0.1:8080/)**. Les accès directs restent disponibles : [mémoire 2D](http://127.0.0.1:8080/memoire-2d.html), [calcul 3D](http://127.0.0.1:8080/calcul-3d.html) et [animations](http://127.0.0.1:8080/scenes.html). Chaque vue propose un retour au tableau de bord. Le serveur utilise le prochain port libre entre 8080 et 8090 si nécessaire.

Le tableau de bord sépare les expériences pilotables des scènes scriptées, avec un aperçu de chacune. Les animations s’ouvrent en pause dans le lecteur ; **Lecture** démarre la scène, **Plein écran** isole le film. La rubrique **Export HD** fournit la commande d’export PNG de chaque scène en 1920 × 1080 à 30 images/s. Le MP4 s’assemble ensuite avec FFmpeg ; l’export MP4 direct depuis le navigateur n’est pas encore implémenté.

`catalog.js` centralise les titres, descriptions et durées pour le tableau de bord et le lecteur. Les aperçus sont des captures locales, sans moteur de simulation actif sur la page d’accueil. Pour les régénérer avec le serveur démarré : `npm run previews`.

Le dossier `user/` rassemble les fichiers de préparation de l’épisode, dont le [plan](user/plan_episode.txt), le [script en cours](user/ScriptSave.txt) et les images de référence. Les publications et leur index sont dans `publications/`.

La section **Illustrations** contient les planches fixes pour le montage. Ouvrir [Le bruit au fil des cycles](http://127.0.0.1:8080/illustrations.html?id=bruit-stable), choisir une planche, puis télécharger son **SVG éditable** ou son **PNG transparent** en 1920 × 1080. La comparaison et la résorption d’un pic de bruit partagent le même cadrage avec la moitié gauche libre pour la caméra.

La planche [Durée de vie du calcul](http://127.0.0.1:8080/illustrations.html?id=duree-de-vie) accompagne le passage filmé en plan serré. Les deux colonnes tiennent dans les quarts extérieurs du cadre.

La planche [Les bornes du seuil critique](http://127.0.0.1:8080/illustrations.html?id=seuil-critique) réserve la moitié gauche au face caméra. La jauge qualitative situe la construction de von Neumann, la borne d’impossibilité d’Evans et Schulman et le seuil critique inconnu.

La planche [Horloge commune et désynchronisation](http://127.0.0.1:8080/illustrations.html?id=synchronisation) montre quatre mises à jour simultanées, puis décale celle d’une cellule. Les deux images transparentes réservent la moitié gauche au face caméra.

Les [planches sur l’auto-organisation](http://127.0.0.1:8080/illustrations.html?id=auto-organisation) illustrent le calcul asynchrone puis comparent la hiérarchie de Gács préparée au départ en 1986 à celle qui grandit au cours du calcul en 2001. Les pyramides indiquent une profondeur illustrative.

[Mémoire de Toom · Partie 1](http://127.0.0.1:8080/scenes.html?scene=toom-partie-1&paused) montre la croix, les connexions entre les bords opposés de la grille modulo, le vote de Toom (centre, haut, gauche), le suivi du bruit et l’érosion d’une colonne devenue segment après agrandissement. Le champ recadré affiche l’état logique majoritaire de la grille torique de 36 × 36. La grille, la jauge et la courbe se figent à la première majorité de 1. La comparaison finale rejoue une grille 8 × 8 à 17 % de perturbation et deux grilles de taille différente à 5,7 %. Dans cette comparaison, chaque grille et sa courbe se figent au début de leur première bascule confirmée par six cycles à majorité de 1. Les blocs scriptés sont dans `scenes/toom-part-one.js`, `scenes/toom-experiments.js` et `scenes/toom-comparison.js`. L’export en séquence PNG HD à 25 i/s s’obtient avec `npm run render -- --scene toom-partie-1 --fps 25`.

Le taux affiché est la probabilité d’inversion d’une cellule, identique dans les deux sens. L’amplitude du bruit sur le diagramme de phase vaut la somme de ces deux probabilités. [Diagramme de phase de Toom, figure 12](https://iontrap.duke.edu/files/2025/03/RevModPhys.95.031001.pdf#page=23).

## Montage dans Adobe Premiere Pro

1. Déposer les WAV nettoyés dans `media/clean/`.
2. Prémontage de la voix, une séquence audio par passage plein écran. Importer le [XML des voix](premiere/montages/Voix-Premontage-Premiere.xml) dans Premiere pour revoir les coupes, les reprises et les pauses.
3. Après correction dans Premiere, exporter **le XML Final Cut Pro de chaque séquence**, en conservant son numéro. Le XML et les WAV source permettent de reconstruire les coupes corrigées. Pour transmettre les effets audio déjà rendus, exporter la séquence entière en WAV stéréo 48 kHz dans `media/voix-validees/`.
4. Caler les images sur les voix validées, à 25 i/s pour cet épisode. Importer le XML du premier montage vidéo dans Premiere pour reprendre les coupes. Utiliser des arrêts sur image pour tenir les plans et garder les mouvements à vitesse native ou accélérée.

Le [projet Premiere](premiere/EpCorrectionComputation.prproj), les XML et les décisions de coupe sont versionnés dans `premiere/`. Les rushs, les WAV exportés, les rendus et les caches restent locaux dans `media/` et `output/` ou dans les dossiers Adobe ignorés par Git. Le [guide de montage](premiere/README.md) détaille les chemins et le correctif de vitesse validé avec Toom.

## GitHub Pages

1. Sur GitHub, ouvrir **Settings → Pages**, puis choisir **GitHub Actions** comme **Source**.
2. Dans **Actions**, ouvrir **Publier le labo sur GitHub Pages**, cliquer sur **Run workflow** et choisir la branche `main`. Laisser l’invitation cochée pour l’aperçu avant l’épisode. Pour passer en accès libre, relancer le déploiement avec l’invitation décochée.
3. Après le déploiement, ouvrir **https://thomascabaret.github.io/computation-correction/**. Le lancement est manuel : un push ne redéploie pas le site.

L’invitation demande le nom du projet avant d’afficher le tableau de bord, les simulations ou le lecteur. La réponse est mémorisée dans l’onglet le temps de la session. Ces pages demandent aux moteurs de ne pas les indexer. L’invitation est un filtre de visite : le contenu reste accessible dans le dépôt public.

`npm run build:pages` génère le site dans `output/pages` avec Three.js inclus. Ajouter `-- --open` pour préparer la version en accès libre. L’export des séquences HD reste local.

## Les scènes d’introduction

- **Machine de Turing** (`machine-turing`, 21 s). La tête suit les huit transitions du [*busy beaver* à quatre états de Brady](https://bbchallenge.org/~pascal.michel/bbc.html). Sur la bande vierge, la machine s’arrête après 107 pas. La ligne active de la table indique l’état courant et le symbole lu, puis le symbole écrit, le sens et l’état suivant.
- **Automates cellulaires** (`automate-terminal`, 20 s). Le terminal déroule deux additions binaires en parallèle. Le style **Tour de contrôle** montre les règles 30, 54 et 90, un milieu excitable avec un détail en relief, la fourmi de Langton et Brian’s Brain.
- **Architecture de von Neumann** (`architecture-von-neumann`, 20 s). Un seul espace mémoire contient le programme et les données. Le processeur charge 7, ajoute 3, écrit 10 en mémoire et boucle. Le cadrage reste fixe pour permettre un recadrage au montage.
- **Des composants faillibles** (`composants-faillibles`, 23 s). Le dézoom révèle les bords d’une carte de 15 × 10 composants. Les impulsions et les défauts transitoires illustrent le contraste entre l’activité locale et le fonctionnement d’ensemble, signalé par le contour vert.

Le menu **Style** est disponible à côté de **Lecture**, y compris en plein écran. Les vignettes montrent les styles affichés à l’ouverture : **Palette années 80**, **Tour de contrôle**, **Plan technique** et **Circuit graphite**. Les deux styles de circuit moderne utilisent le même câblage et les mêmes signaux. L’export PNG 1920 × 1080 suit le style par défaut de la scène, ou celui choisi avec `--style`.

```powershell
npm run render -- --scene machine-turing --style retro-80 --fps 30
npm run render -- --scene automate-terminal --style monitoring --fps 30
npm run render -- --scene architecture-von-neumann --style plan-technique --fps 30
npm run render -- --scene composants-faillibles --style circuit-graphite --fps 30
```

## La scène de conclusion

**Quel est ce réseau ?** (`cerveau`, 44 s). Le style **Filaments neuronaux** présente le réseau et ses quatre pictogrammes lumineux sur un dégradé bleu nuit. Le contour lisse du disque se transforme en cerveau de profil vers 26 s. Les filaments et le grain restent à l’intérieur de la silhouette, qui s’illumine à partir de 35 s. Le menu **Style** donne aussi accès au rendu original. **Textes** masque les légendes des pictogrammes.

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

Le [lecteur de scènes](http://127.0.0.1:8080/scenes.html) est indépendant des deux simulateurs, qui restent accessibles. La scène **Du bit au volume** dure **154 secondes**, en 1920 × 1080. Elle démarre automatiquement et s’arrête sur sa dernière image.

| Temps | Mise en scène |
|---|---|
| 0–7,3 s | Légende des états A et B, puis règles de transition. Une loupe montre le triplet de la génération 0 et la première cellule écrite dans la génération 1. |
| 7,3–15 s | La génération 1 se complète et le mur se déroule ligne par ligne. |
| 15–18 s | Retour à la rangée initiale ; à 17 s, les règles s’effacent et la caméra révèle les cubes tout en recentrant la rangée. |
| 18–24 s | Chaque mémoire grandit par côtés entiers de 1 à 8 voxels depuis le même coin, simultanément vers le bas et l’arrière. La taille 8 × 8 est atteinte à 20,8 s. |
| 24–36 s | Volume opaque, puis transparence autour d’une tranche et zoom sur sa mémoire. |
| 37–49,9 s | Le cube central, puis le triplet, se détachent de la tranche presque opaque avant le fondu et le zoom. La règle en cubes apparaît à droite et le résultat est écrit au centre à 44 s. |
| 49,9–57,8 s | Retour à la tranche, apparition d’un défaut isolé et correction de Toom à 54,25 s. |
| 59,5–81 s | Reprise du même exemple. La cellule écrit l’état opposé à celui attendu à 66,5 s, puis le vote à 76,75 s laisse subsister le défaut. Les bandes orange et la croix signalent les deux défaillances. |
| 82–94 s | Un voisin présente le mauvais état. Une seconde plus tard, la transition appliquée apparaît sous la transition attendue, avec un résultat différent. |
| 94–109 s | Dézoom, puis lecture du volume translucide à 1,5 % de bruit. Les défauts apparaissent en orange opaque. |
| 109–120 s | Le tapis ajoute une rangée décodée après chaque cycle. La troisième rangée et le volume se figent une seconde, le temps de relier les tranches à majorité blanche aux cases blanches, puis le défilement reprend. |
| 120–126 s | Le volume et le tapis se figent. Une ligne perpendiculaire aux plans devient opaque, puis ses deux voisines de Toom apparaissent en jaune. |
| 126–134 s | Le volume et le tapis reprennent leur évolution. |
| 134–154 s | Le volume et le tapis glissent à gauche. À droite, une jauge et une courbe qualitative relient un taux sous-critique à une augmentation exponentielle de la durée de vie avec la redondance. |

Les états intermédiaires viennent du moteur `VolumeSimulation`. La scène montre l’écriture du résultat, puis le vote de Toom sur la tranche obtenue. Après les deux défaillances scriptées, le calcul avec un voisin erroné lance la trajectoire bruitée de la fin. Le tapis décode chaque tranche par la majorité de ses voxels. La référence idéale sert à repérer les défauts.

Les voxels gardent toujours leur taille entière pendant la construction du mur et des mémoires. La croissance depuis un coin fixe conserve la position des anciens voxels. Les deux dimensions augmentent ensemble tous les 0,4 s. Pendant les gros plans, les faces de la tranche sont quasi opaques (97,5 %) et le fondu vers les trois cases de calcul précède le travelling.

Les commandes du lecteur sont **hors du cadre du film**. **Plein écran** montre uniquement le film. La case **Textes** masque les intitulés de la légende et des transitions. Les illustrations, les surlignages et les flèches restent visibles. **Image HD** télécharge une image PNG 1920 × 1080. La barre temporelle et la liste des chapitres permettent de revoir un passage.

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

Cela écrit les 8 880 images PNG du film à 60 images/s dans `output/scenes/du-bit-au-volume`, avec un manifeste `render.json`. Pour exporter seulement un extrait à 30 images/s :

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

### Von Neumann : multiplexage d’un circuit

Ouvrir [Von Neumann · multiplexage](http://127.0.0.1:8080/scenes.html?scene=von-neumann&paused). La version par défaut dure 2 min 21 s. Le menu de style donne accès à la version de 2 min 42 s **Avec vues de côté et de dessus**.

Le circuit planaire a 8 entrées, 10 sorties et quatre étages composés de portes ET (bleu) et NAND (violet). Les bits s’affichent à gauche avant la propagation initiale, puis à droite quand elle est terminée. Les fils passent du gris au jaune pour 1 et à l’ardoise sombre pour 0. De 16 à 20 secondes, la caméra place le circuit unique en 3D et laisse voir la tranche plus sombre des fils de section carrée. Les étages de calcul sont entourés de blocs translucides dès ce passage. De 20 à 24 secondes, la caméra reste fixe pendant l’ajout des copies en profondeur.

De 24 à 38 secondes, des enveloppes translucides regroupent les six copies de chaque signal, en entrée et en sortie. Une passe bruitée traverse les circuits compacts. Un faisceau de sortie se recopie verticalement à droite et sa majorité donne le bit logique 1. La couleur des enveloppes indique la majorité calculée. Une égalité reste grise. Les signaux s’éteignent, puis à 39 secondes les étages s’écartent pour accueillir les blocs verts de brassage et de vote.

Le gros plan isole **un seul faisceau logique**, avec six copies d’une porte NAND et six portes majoritaires triangulaires. Chaque porte verte reçoit d’abord un fil droit. De 50 à 53 secondes, les deux fils manquants poussent depuis la base du triangle jusqu’à leurs sources. Les valeurs arrivent ensuite. Deux portes NAND émettent des 1 erronés et restent entourées d’un halo rouge. Un halo vert montre la porte de vote qui corrige le bit fautif de son fil droit grâce à ses deux autres entrées. La sortie contient **cinq fils noirs et un jaune**. Le résultat reste visible pendant le dézoom.

Chaque fil est distribué à trois entrées, avec une connexion droite et deux permutations fixées à la construction. Chaque vote consulte trois sources distinctes et produit un bit. Le brassage traverse les plans dupliqués et reste au sein d’un seul faisceau. Les jonctions explicites indiquent où les fils se rencontrent.

De 63 à 75 secondes, le circuit se fige et se décale à gauche. Au milieu, une colonne représente un vote du faisceau qui lit son propre brin et deux brins éloignés. À droite, la grille de Toom emploie les mêmes symboles pour montrer une cellule reliée à elle-même et à ses voisines du haut et de gauche. La reprise se raccorde à la même image du faisceau.

À 83 secondes, la vue d’ensemble souligne les blocs de calcul puis les blocs de brassage et de vote. Pendant chaque mise en avant, les portes et les fils de l’autre famille deviennent légèrement translucides. La propagation reprend à 89 secondes avec un taux de défaillance de **4,5 % par porte**, y compris les portes majoritaires. Le halo rouge s’allume dès qu’une porte inverse son résultat et reste visible jusqu’au retour au gris. Le gros plan utilise la graine 40. Dans ce faisceau, la seule sortie erronée du vote est alimentée par deux valeurs fausses. Les propagations finales utilisent aussi cinq autres graines.

La version par défaut passe du cadre gris à la conclusion à 2:03. Le circuit se décale à gauche. Une jauge franchit le seuil, revient en dessous et révèle une courbe qualitative de la probabilité de réussite, qui tend vers 100 % à mesure que la redondance augmente.

Dans la variante, la vue orthographique de côté à 2:07 superpose les six copies. La vue de dessus à 2:16 aligne les portes de chaque plan, avec des fils longitudinaux plus épais entre les portes de vote et de calcul. Chaque vue déroule une propagation entre deux états gris. Les deux angles partagent le même cadre oblique gris pour les coupes au montage. La conclusion commence à 2:24.

Cette petite réalisation à six copies illustre le multiplexage majoritaire ; elle ne mesure ni le seuil critique ni la fiabilité asymptotique des grands faisceaux de von Neumann. Le principe est une restauration statistique par brassage, à distinguer du voisinage géométriquement local de Toom. Source : sections 9–10 de [von Neumann, 1956](publications/04-circuits-restauration/Von_Neumann_1956_Probabilistic_logics.pdf), notamment les figures 31–32, pages imprimées 72–73.

```powershell
npm run render -- --scene von-neumann --fps 30
```

Les images sont écrites dans `output/scenes/von-neumann`. La logique est dans `scenes/multiplexing.js` et son rendu dans `scenes/circuit-stage.js`. La case **Textes** masque les chiffres et les intitulés.

### Redondance et densité d’information

[Ouvrir la scène](http://127.0.0.1:8080/scenes.html?scene=densite-information&paused). Le film de 29 s montre quatre états bruités du même bit. Les vecteurs verticaux se lisent de gauche à droite et leurs jauges montrent la fluctuation du bruit dans une même bande. Puis quatre tailles de faisceaux et de mémoires de Toom illustrent le nombre de bits logiques par cellule physique.

### Programmer un automate

[Ouvrir la scène](http://127.0.0.1:8080/scenes.html?scene=automate-programmable&paused). Le film de 2 min 46 s montre l’encodage de la règle 90 et d’un état initial, puis révèle le calcul par tuiles de 4 × 4. La seconde programmation illustre l’auto-émulation. Une légende accompagne les dézooms conceptuels. La comparaison montre chaque macrocellule comme une grille de microcases. Le dernier écran représente la profondeur d’émulation par une pyramide isométrique dont une couche ressort à chaque niveau.

L’automate pédagogique utilise une règle fixe à trois cellules et lit une table de transition binaire dans sa bande. Les tests comparent les générations décodées à celles de plusieurs automates élémentaires. L’auto-émulation est illustrée par une substitution de tuiles. Les deux grilles de la comparaison montrent les mêmes générations et les mêmes états. Les taux affichés sont illustratifs.

### Métacellules : analogie 2D

Ouvrir **http://127.0.0.1:8080/scenes.html?scene=colonies-2d**, ou choisir « Métacellules · analogie 2D » dans le lecteur. Cette scène de 60 secondes commence au plus près d’un état microscopique. La caméra suit les nouveaux pas de temps et laisse leur histoire défiler vers le haut, puis prend progressivement du recul pendant que le calcul continue. Trois nuances bleues codent la famille logique 0 et trois nuances ocre la famille logique 1. Chaque tuile de **4 cellules × 4 sous-pas** porte un état logique de la **règle 110**.

Le tableau complet contient 40 colonnes et 24 lignes logiques, soit 160 × 96 micro-états. Le dézoom commence à 16 secondes ; le motif macroscopique devient visible par les mêmes six couleurs, conservées jusqu’au bout. Les frontières des métatuiles n’apparaissent discrètement qu’après 42 secondes, lorsque le spectateur a déjà pu reconnaître le motif. Aucune cellule n’est recoloriée pour fabriquer une lecture binaire, et aucune métatuile n’est désignée à l’avance. Le film reste strictement en 2D et sans texte incrusté.

Le motif macroscopique est calculé d’abord. L’habillage utilise un petit automate local à six états construit pour cette illustration : dans chaque groupe spatial de quatre cellules, un marqueur et trois nuances encodent une horloge de période quatre et un bit auxiliaire. Ce bit évolue selon la règle 30 pour animer la texture ; à chaque quatrième sous-pas, le bit logique suit la règle 110. La transition microscopique lit uniquement la ligne précédente dans un rayon de sept cellules, avec bords périodiques. Les tests vérifient que l’évolution ainsi obtenue correspond exactement aux blocs logiques 4 × 4.

Il s’agit d’une **maquette de l’encodage en métacellules**, sans correction d’erreurs, universalité ou autosimulation hiérarchique de Gács. Le modèle et la palette sont dans `scenes/colonies-2d.js` ; le rendu Canvas 2D est dans `scenes/colony-stage.js`. Les autres scènes et les simulateurs restent disponibles.

```powershell
npm run render -- --scene colonies-2d --fps 30
```

Les images HD sont écrites dans `output/scenes/colonies-2d` ; les captures et retours arrière utilisent le même temps explicite que les autres scènes.

### Un calcul sans horloge globale

[Ouvrir la scène](http://127.0.0.1:8080/scenes.html?scene=asynchrone-2d&paused). Le film de **1 min 28 s** déroule la règle 54 synchrone, puis compare la cellule classique et la cellule modifiée dans deux cadres fixes. La cellule modifiée révèle successivement l’état courant, l’état précédent et sa datation modulo 3. Après les premiers réveils aléatoires, un gros plan montre une tentative bloquée et un second montre la lecture d’un état précédent chez un voisin en avance. La vue générale se poursuit avec deux liserés. Le vert marque le front courant, le bleu sépare les deux états mémorisés des traces plus anciennes.

Le mécanisme **marching soldiers** conserve, par cellule, un état courant, un état précédent et une phase modulo 3 : **12 états locaux** pour simuler un automate binaire. Initialement, les phases sont toutes à zéro. Une cellule n’avance pas si un voisin est en retard. Sinon, elle lit l’état courant des voisins de même phase et l’état précédent des voisins en avance, applique la règle 54, sauvegarde son ancienne valeur et incrémente sa phase. Les voisins restent ainsi séparés d’au plus un pas logique, même si le front entier peut présenter de grands écarts. Une activation suffisamment équitable est nécessaire à la progression ; une cellule jamais activée peut retenir ses voisines.

Source du mécanisme : [Péter Gács, Deterministic computations whose history is independent of the order of asynchronous updating, section 3](https://www.cs.bu.edu/faculty/gacs/papers/commut.pdf). Cette scène traite des retards de mise à jour, sans introduire de fautes dans les valeurs.

`async-simulation.js` calcule les transitions à partir des seuls trois champs locaux, avec bords périodiques. Les âges absolus et l’histoire dessinée servent uniquement à la présentation. Deux réveils sont choisis parmi des voisins d’un front obtenu par des activations pseudo-aléatoires reproductibles. Entre 1:05 et 1:14, une zone se réveille moins souvent pour faire apparaître un retard local. Les tests comparent chaque valeur du chronogramme à la référence synchrone.

Le scénario est dans `scenes/asynchronous.js` ; son rendu Canvas est dans `scenes/async-stage.js`. Le lecteur, les chapitres, le plein écran et la capture HD sont partagés avec les autres scènes. Export :

```powershell
npm run render -- --scene asynchrone-2d --fps 30
```

Les PNG 1920 × 1080 sont écrits dans `output/scenes/asynchrone-2d`.

### Une émulation dans l’émulation : dézoom récursif

Ouvrir **http://127.0.0.1:8080/scenes.html?scene=colonies-recursives**, ou choisir « Une émulation dans l’émulation » depuis le tableau de bord. Cette scène ne remplace pas l’analogie 2D précédente. Elle dure **108 secondes** et s’arrête sur le calcul terminal.

Le calcul semble se dérouler ligne par ligne pendant que le cadre prend du recul. À chaque passage de 24 secondes, une tuile de **8 × 8** devient une cellule ; l’échelle spatiale et l’échelle temporelle changent ensemble d’un facteur huit. Quatre niveaux émulateurs partagent huit couleurs, réparties en quatre familles turquoise, violette, rose et verte, et des motifs de bandes et de pistes de contrôle. Les trois premiers dézooms retrouvent ce même style au niveau supérieur. Le quatrième révèle un automate terminal différent : la **règle 110**, strictement bicolore, bleue et ocre. Son calcul continue de 96 à 104 secondes, puis l’image reste fixe jusqu’à 108 secondes. Aucun texte n’est incrusté.

La construction est volontairement **illustrative**. Le chronogramme terminal est calculé par la règle 110. Les niveaux émulateurs sont construits récursivement en remplaçant chaque état parent par un bloc dont la famille de couleurs majoritaire le représente ; les autres cases dessinent des motifs de contrôle. Les contours des métatuiles apparaissent légèrement, puis un fondu remplace leur texture par les cellules du niveau supérieur. L’ensemble n’est ni l’évolution d’un automate local d’autosimulation, ni une implémentation des colonies correctrices de Gács.

Le générateur et les deux échelles sont dans `scenes/recursive-colonies.js` ; le rendu Canvas et le fondu sont dans `scenes/recursive-stage.js`. Le temps explicite permet de revenir à n’importe quelle frame sans changer l’image.

```powershell
npm run render -- --scene colonies-recursives --end 24 --fps 30
```

Cette commande exporte un passage complet en PNG 1920 × 1080 dans `output/scenes/colonies-recursives`. Sans `--end 24`, elle exporte les 108 secondes, y compris la révélation et le calcul de l’automate terminal.
