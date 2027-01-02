# Montage de l’épisode dans Premiere Pro

| Emplacement | Contenu |
|---|---|
| `media/` | Rushs locaux. WAV de travail dans `media/clean/` et copie avant nivellement dans `media/sauvegarde-voix-avant-gain/`. |
| `output/montage/` | Transcriptions de travail, médias calés, aperçus et autres rendus locaux. |
| `premiere/` | Projet [EpCorrectionComputation.prproj](EpCorrectionComputation.prproj), XML, points de coupe, repères et outils versionnés. |

Git ignore `media/`, `output/` et les dossiers de cache, d’aperçus et de sauvegarde automatique Adobe. Le projet se conserve dans son format Premiere natif. Les XML sont des fichiers d’échange. Les deux utilisent les médias locaux. Si le projet change de machine, remettre les sources dans la même arborescence et relier les médias dans Premiere.

## Ordre de travail

1. **Fournir la voix.** Déposer les WAV nettoyés dans `media/clean/`. Conserver les noms et les fichiers source pour que les coupes restent rattachées aux rushs.
2. **Prémonter le son.** Faire une transcription locale avec des repères par mot et repérer les passages du script. Couper les faux départs, les répétitions et les pauses longues. Garder les raccords ambigus repérés dans la séquence pour la réécoute.
3. **Valider le son dans Premiere.** Importer [Voix-Premontage-Premiere.xml](montages/Voix-Premontage-Premiere.xml) via **Fichier → Importer**. Le fichier contient huit séquences audio séparées. Corriger les coupes et les pauses dans chacune, puis exporter la séquence corrigée en **XML Final Cut Pro**. Avec le WAV source, cet XML fournit les coupes et le temps de montage. Un **WAV stéréo 48 kHz de la séquence entière** est aussi utilisable comme référence et permet de transmettre les effets audio déjà rendus.
4. **Caler l’image.** Repérer dans la voix validée l’attaque des mots qui déclenchent un changement visuel. Associer chaque repère à une image de l’animation et contrôler la synchro à l’image près. Travailler à 25 i/s pour cet épisode. Pour laisser du temps à la voix, placer un arrêt sur une image stable avant un mouvement ou un fondu, puis jouer le mouvement à vitesse native ou accélérée.
5. **Reprendre le montage dans Premiere.** Importer le XML de montage avec ses clips séparés. Une fois les coupes retouchées dans Premiere, la séquence Premiere devient la référence. Pour corriger une illustration ensuite, exporter la séquence mise à jour si les repères ont bougé. Livrer le nouveau passage comme un média à remplacer ou comme un plan à poser sur la durée concernée.

Les limites du prémontage sont dans [Coupes-Voix.json](montages/Coupes-Voix.json) et [Sections.csv](montages/Sections.csv). Les huit XML numérotés à la racine de `premiere/` contiennent les coupes voix corrigées. Dans `premiere/montages/`, chaque section a un `Plan-*.json` pour les repères voix–image, un `Calage-*.json` pour les plages exactes et les arrêts sur image, un `Reperes-*.csv` pour la lecture et un XML d’import.

L’import XML crée une séquence dans le projet Premiere. Si les coupes ou les placements changent, réimporter le XML puis reporter la piste vidéo dans la séquence imbriquée existante. Pour une retouche visuelle avec le même calage, la même durée et la même cadence, utiliser **Remplacer le métrage** sur le média dans le panneau Projet pour conserver les coupes.

## Correction validée pour le XML vidéo

Dans le premier XML, les valeurs `in` et `out` étaient des numéros d’images de la source à 25 i/s. Le XML appliquait en plus un effet `timeremap`. La sauvegarde du projet importé montre que Premiere a multiplié les points source par la vitesse. Avec un point d’entrée à l’image 60 et une vitesse de 280,488 %, le clip commençait à l’image 169. Les coupes sans accélération reprenaient au bon endroit, d’où les sauts apparents en arrière.

Pour le transfert, calculer le choix de l’image dans le média **avant** l’import. Pour chaque clip animé, répartir linéairement les images source sur sa durée de montage. Pour un arrêt, répéter l’image choisie pendant sa durée. Les clips XML pointent vers des intervalles de ce média à **100 %**, avec exactement autant d’images entre `in/out` qu’entre `start/end`. Le XML de transfert ne contient aucun effet de remappage temporel. Les PNG complets et le plan de calage permettent de refaire les vitesses. Dans Premiere, les clips sont séparés et leurs coupes sont modifiables.

La méthode a été validée à l’import du montage Toom dans Premiere. Les huit montages utilisent ce format à 25 i/s et reprennent les coupes des XML de voix corrigés.

## Reconstituer les huit médias du projet

Replacer les quatre WAV stéréo PCM 16 bits à 48 kHz dans `media/clean/`, avec les noms du projet Premiere. Pour retrouver le niveau de la dernière version, utiliser les WAV déjà traités ou appliquer le nivellement ci-dessous aux WAV nettoyés avant gain. Le nettoyage initial a été fourni en amont et demande les WAV correspondants.

Installer les dépendances JavaScript avec `npm ci`. Le rendu nécessite Python, FFmpeg dans le PATH et Chrome ou Edge. Depuis la racine du dépôt, lancer les plans dans cet ordre pour réutiliser les rendus des scènes qui reviennent en flashback.

```powershell
$plans = @(
  "Introduction", "Toom", "Du-bit-au-volume", "Von-Neumann", "Densite-information",
  "Gacs-et-les-colonies", "Soldats-en-marche", "Conclusion-cerveau"
)
foreach ($nom in $plans) {
  python premiere/outils/monter-section.py "premiere/montages/Plan-$nom.json" --calage-enregistre
  if ($LASTEXITCODE -ne 0) { throw "Échec de la régénération de $nom" }
}
```

Le mode `--calage-enregistre` recrée les MP4 1080p dans `output/montage/` à partir des clips et des images retenus dans les calages versionnés. Il vérifie les coupes dans les XML pour pouvoir réutiliser le projet Premiere. La vignette de Shannon est dans [premiere/assets](assets/). Sur un autre poste, utiliser **Lier le média** si Premiere demande de retrouver les WAV ou les MP4.

## Nivellement des voix

Sur les quatre WAV nettoyés avant gain, lancer `python premiere/outils/niveler-voix.py` avec NumPy, SciPy et FFmpeg installés. L’outil sauvegarde les WAV dans `media/sauvegarde-voix-avant-gain/` avant de travailler. Il calcule un gain lissé sur environ cinq secondes, vise −16 LUFS et limite les crêtes vraies à −3 dBTP. Il vérifie le nombre d’échantillons avant de remplacer les WAV à leur chemin d’origine. Les [mesures de la passe validée](montages/Niveaux-Voix.json) permettent de vérifier une reconstruction.

## Refaire un prémontage ou un calage

Pour refaire le prémontage voix, lancer `python premiere/outils/exporter-voix.py`. Le XML est écrit dans `premiere/montages/`. L’option `--sortie` permet d’écrire ailleurs.

Pour modifier un calage, lancer `monter-section.py` avec le plan voulu. L’outil recalcule les positions à partir de la voix, écrit les nouveaux repères et le XML dans `premiere/montages/`, et exporte le MP4 et l’aperçu 720p dans `output/montage/`. Pour Toom, `--cache-png` peut réutiliser un rendu antérieur et régénérer les plages modifiées déclarées dans le plan.

L’outil `transcrire.py` utilise Faster Whisper et FFmpeg en local. Il reçoit un WAV, un dossier de modèle déjà téléchargé via `--modele` et un chemin JSON via `--out`. L’option `--dependances` permet de réutiliser les bibliothèques installées dans un dossier pip isolé. Les transcriptions guident le prémontage et restent dans les fichiers de travail locaux.
