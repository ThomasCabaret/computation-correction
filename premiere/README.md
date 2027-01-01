# Montage de l’épisode dans Premiere Pro

| Emplacement | Contenu |
|---|---|
| `media/` | Rushs son et caméra locaux. WAV nettoyés dans `media/clean/`, voix montées et validées dans `media/voix-validees/`. |
| `output/montage/` | Transcriptions de travail, médias calés, aperçus et autres rendus locaux. |
| `premiere/` | Projet [EpCorrectionComputation.prproj](EpCorrectionComputation.prproj), XML, points de coupe, repères et outils versionnés. |

Git ignore `media/`, `output/` et les dossiers de cache, d’aperçus et de sauvegarde automatique Adobe. Le projet se conserve dans son format Premiere natif. Les XML sont des fichiers d’échange. Les deux utilisent les médias locaux. Si le projet change de machine, remettre les sources dans la même arborescence et relier les médias dans Premiere.

## Ordre de travail

1. **Fournir la voix.** Déposer les WAV nettoyés dans `media/clean/`. Conserver les noms et les fichiers source pour que les coupes restent rattachées aux rushs.
2. **Prémonter le son.** Faire une transcription locale avec des repères par mot et repérer les passages du script. Couper les faux départs, les répétitions et les pauses longues. Garder les raccords ambigus repérés dans la séquence pour la réécoute.
3. **Valider le son dans Premiere.** Importer [Voix-Premontage-Premiere.xml](montages/Voix-Premontage-Premiere.xml) via **Fichier → Importer**. Le fichier contient huit séquences audio séparées. Corriger les coupes et les pauses dans chacune, puis exporter la séquence entière en **WAV stéréo 48 kHz** avec le numéro de section dans le nom. Le WAV est la référence pour le calage. Exporter aussi un XML Final Cut Pro si les décisions de coupe dans les rushs doivent être conservées ou comparées.
4. **Caler l’image.** Repérer dans le WAV validé l’attaque des mots qui déclenchent un changement visuel. Associer chaque repère à une image de l’animation et contrôler la synchro à l’image près. Travailler à 25 i/s pour cet épisode. Pour laisser du temps à la voix, placer un arrêt sur une image stable avant un mouvement ou un fondu, puis jouer le mouvement à vitesse native ou accélérée.
5. **Reprendre le montage dans Premiere.** Importer le XML de montage avec ses clips séparés. Une fois les coupes retouchées dans Premiere, la séquence Premiere devient la référence. Pour corriger une illustration ensuite, exporter la séquence mise à jour si les repères ont bougé. Livrer le nouveau passage comme un média à remplacer ou comme un plan à poser sur la durée concernée.

Les limites des huit prises et les coupes sont dans [Coupes-Voix.json](montages/Coupes-Voix.json) et [Sections.csv](montages/Sections.csv). Le test Toom conserve les repères voix–image dans [Plan-Toom.json](montages/Plan-Toom.json), les plages en images dans [Calage-Toom.json](montages/Calage-Toom.json) et les timecodes lisibles dans [Reperes-Toom.csv](montages/Reperes-Toom.csv).

## Correction validée pour le XML vidéo

Dans le premier XML, les valeurs `in` et `out` étaient des numéros d’images de la source à 25 i/s. Le XML appliquait en plus un effet `timeremap`. La sauvegarde du projet importé montre que Premiere a multiplié les points source par la vitesse. Avec un point d’entrée à l’image 60 et une vitesse de 280,488 %, le clip commençait à l’image 169. Les coupes sans accélération reprenaient au bon endroit, d’où les sauts apparents en arrière.

Pour le transfert, calculer le choix de l’image dans le média **avant** l’import. Pour chaque clip animé, répartir linéairement les images source sur sa durée de montage. Pour un arrêt, répéter l’image choisie pendant sa durée. Les clips XML pointent vers des intervalles de ce média à **100 %**, avec exactement autant d’images entre `in/out` qu’entre `start/end`. Le XML de transfert ne contient aucun effet de remappage temporel. Les PNG complets et le plan de calage permettent de refaire les vitesses. Dans Premiere, les clips sont séparés et leurs coupes sont modifiables.

Le [montage Toom corrigé](montages/Toom-Montage-Premiere.xml) a été importé et lu avec le calage attendu. Il utilise un média vidéo de 4 867 images en 1920 × 1080 à 25 i/s et 69 clips à vitesse native.

## Régénérer les exports

Depuis la racine du dépôt, après avoir replacé les WAV dans `media/clean/` :

```powershell
python premiere/outils/exporter-voix.py
```

Le XML des voix est écrit dans `premiere/montages/`. Pour exporter vers un autre dossier, utiliser `--sortie`.

Pour régénérer le montage Toom à partir de la scène, utiliser un dossier de rendu vide :

```powershell
npm run render -- --scene toom-partie-1 --fps 25 --output output/montage/toom/toom-png
python premiere/outils/conformer-toom.py output/montage/toom/toom-png
```

Ce script utilise FFmpeg et écrit le MP4 calé et le XML relié dans `output/montage/toom/`. Si le MP4 calé est déjà présent, `python premiere/outils/conformer-toom.py --xml-seulement` régénère ses liens sans réencoder. Les XML versionnés utilisent les chemins absolus du poste d’origine. La régénération ou la commande **Lier le média** dans Premiere permet de rétablir les chemins sous un autre emplacement.

L’outil `transcrire.py` utilise Faster Whisper et FFmpeg en local. Il reçoit un WAV, un dossier de modèle déjà téléchargé via `--modele` et un chemin JSON via `--out`. L’option `--dependances` permet de réutiliser les bibliothèques installées dans un dossier pip isolé. Les transcriptions guident le prémontage et restent dans les fichiers de travail locaux.
