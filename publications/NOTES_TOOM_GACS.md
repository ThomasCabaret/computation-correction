# Notes de lecture : Toom et Gács

Sélection initiale de cinq PDF accessibles publiquement, répartis entre les trois thèmes du projet. Les fichiers sont des copies intégrales, sans modification ; les versions téléchargées sont identifiées ci-dessous. Le fichier [sources.json](sources.json) conserve les URL, le nombre de pages, la taille et l’empreinte SHA-256 de chaque PDF. Les références réutilisables sont dans [references.bib](references.bib).

## 1. Mémoire de Toom

| Référence | PDF local | Version conservée |
|---|---|---|
| Péter Gács, **A new version of Toom’s proof** (2021) | [Lire le PDF](01-memoire-toom/Gacs_2021_A_new_version_of_Tooms_proof.pdf) — 13 pages | arXiv:2105.05968v1, 12 mai 2021 |
| Péter Gács, **Probabilistic cellular automata with Andrei Toom** (premier dépôt en 2023) | [Lire le PDF](01-memoire-toom/Gacs_2023_Probabilistic_cellular_automata_with_Andrei_Toom_revision_2024.pdf) — 17 pages | arXiv:2306.13226v3, 11 novembre 2024 |

La note de **2021** expose une preuve simplifiée de la stabilité de la règle de Toom et son application au calcul fiable. Elle couvre donc aussi le thème suivant. [Notice arXiv](https://arxiv.org/abs/2105.05968v1).

Le texte **2023/2024** fournit une introduction et une perspective historique sur les automates probabilistes, la règle de Toom, les îlots d’erreurs et la stabilité. C’est le point d’entrée le plus progressif de cette sélection. [Notice arXiv](https://arxiv.org/abs/2306.13226v3).

**Référence historique identifiée, mais non téléchargée :** Andrei L. Toom, *Stable and attractive trajectories in multicomponent systems*, dans *Multicomponent Random Systems*, Advances in Probability and Related Topics, vol. 6, Marcel Dekker, 1980, p. 549–575. La traduction anglaise est issue d’un texte russe de 1978. Le lien `STABLE-E.PDF` de la sauvegarde de son site renvoie une erreur HTTP 404 ; aucun fichier vide ou de remplacement n’est inclus sous ce titre. [Référence MathSciNet](https://mathscinet.ams.org/mathscinet/relay-station?mr=599548), [bibliographie de l’auteur](https://cs-web.bu.edu/faculty/gacs/toomandre-com-backup/my-articles/engmat/index.html).

## 2. Calcul fiable : automate 1D simulé par des plans de Toom

| Référence | PDF local | Publication |
|---|---|---|
| Péter Gács et John Reif, **A Simple Three-Dimensional Real-Time Reliable Cellular Array** (1988) | [Lire le PDF](02-calcul-3d/Gacs_Reif_1988_A_simple_three-dimensional_real-time_reliable_cellular_array.pdf) — 23 pages | *Journal of Computer and System Sciences* 36, p. 125–147 |

C’est la référence centrale pour notre représentation : un automate 1D, pouvant simuler une machine de Turing universelle, est simulé de façon fiable dans un milieu 3D. L’encodage répète chaque symbole dans une tranche bidimensionnelle ; la correction et le calcul utilisent des directions distinctes. [DOI](https://doi.org/10.1016/0022-0000(88)90024-4), [PDF proposé par Gács](https://cs-web.bu.edu/faculty/gacs/papers/Gacs-Reif88.pdf).

En complément, la note **Gács 2021** du premier dossier reformule aussi cette construction avec le voisinage nord–centre–est. Elle est conservée une seule fois pour éviter de dupliquer le même document.

## 3. Automates 1D à colonies et hiérarchie autoréparatrice

| Référence | PDF local | Publication et version |
|---|---|---|
| Péter Gács, **Reliable Computation with Cellular Automata** (1986) | [Lire le PDF](03-colonies-1d/Gacs_1986_Reliable_computation_with_cellular_automata.pdf) — 64 pages | *Journal of Computer and System Sciences* 32(1), p. 15–78 ; article de revue original |
| Péter Gács, **Reliable Cellular Automata with Self-Organization** (2001) | [Lire le PDF](03-colonies-1d/Gacs_2001_Self-organization_revision_2024.pdf) — 231 pages | Article de 2001 ; copie téléchargée : version corrigée et renforcée, arXiv:math/0003117v2, déposée le 25 janvier 2024 |

**1986 — le précurseur.** Construction d’un automate unidimensionnel capable de calculer de façon fiable avec des composants faillibles ; l’organisation qui assure la correction doit elle-même se réparer. [DOI](https://doi.org/10.1016/0022-0000(86)90002-4), [copie sur le site de Gács](https://cs-web.bu.edu/faculty/gacs/papers/GacsReliableCA86.pdf).

**2001 — le texte correspondant aux colonies imbriquées.** Des blocs de cellules simulent des cellules à une échelle supérieure ; celles-ci sont à leur tour organisées en blocs. La hiérarchie et son organisation doivent résister aux fautes. Le papier traite aussi de l’asynchronisme et de l’auto-organisation. Publication d’origine : *Journal of Statistical Physics* **103**(1–2), p. **45–267**. [DOI de l’article de 2001](https://doi.org/10.1023/A:1004823720305), [notice de la révision arXiv](https://arxiv.org/abs/math/0003117v2).

La **révision 2024 n’est pas le fac-similé de l’article publié en 2001**. L’auteur la présente explicitement comme corrigée et renforcée. Le nom du fichier et le manifeste préservent cette distinction ; ses **231 pages** sont la pagination de cette révision, et non les pages 45–267 du journal.

Pour retrouver directement les notions évoquées dans la conversation, dans le PDF de 231 pages :

- **§ 1.2, “Hierarchical constructions”, p. 6** : pourquoi introduire une hiérarchie en dimension 1.
- **§ 4.1, “Colonies”, p. 25** : définition d’une colonie comme segment de cellules coopérantes.
- **§ 5, “Hierarchy”, p. 40** : organisation en niveaux.
- **§ 12.2, “A colony work period”, p. 116** : période de travail d’une colonie.

## Ordre de lecture proposé

1. La synthèse **Gács 2023/2024** pour situer Toom et les automates bruités.
2. **Gács 2021** pour la règle de mémoire et la stabilité.
3. **Gács–Reif 1988** pour le passage de la mémoire 2D au calcul 3D.
4. **Gács 1986**, puis **Gács 2001, révision 2024**, pour passer à la hiérarchie autoréparatrice en dimension 1.

Les textes ont été sélectionnés à partir des [publications en ligne de Gács](https://www.cs.bu.edu/fac/gacs/recent-publ.html), des notices arXiv et des notices des revues. Les fichiers ont été ouverts comme PDF et leurs pages de titre vérifiées.
