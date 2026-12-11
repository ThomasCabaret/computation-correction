# Bibliographie — calcul fiable à partir de composants faillibles

**25 PDF locaux vérifiés**. Les références sont classées selon les cinq thèmes de la bibliographie fournie. Les cinq PDF de la sélection initiale sont conservés sans modification.

[Manifeste des sources et empreintes SHA-256](sources.json) · [Références BibTeX](references.bib) · [Notes de lecture initiales sur Toom et Gács](NOTES_TOOM_GACS.md)

[Vérification : surcoût matériel et durée de fonctionnement fiable](NOTES_SURCOUT_DUREE_VIE.md) : propriété des modules de Pippenger, adaptation au calcul récurrent et formulation retenue pour l'épisode.

Les liens **PDF local** ouvrent les fichiers téléchargés. Une notice en anglais peut proposer un PDF en russe : ces cinq cas sont signalés. Les prépublications, réimpressions et documents apparentés ne sont pas présentés comme des copies identiques aux éditions citées.

## 1. Gács : colonies imbriquées et autosimulation

| Référence | Fichier local | Version / précision |
|---|---|---|
| Péter Gács (1986). **Reliable Computation with Cellular Automata** — [source](https://doi.org/10.1016/0022-0000(86)90002-4) | [PDF local](03-colonies-1d/Gacs_1986_Reliable_computation_with_cellular_automata.pdf) — 64 p. | Article de revue, copie hébergée par l'auteur |
| Péter Gács (2001). **Reliable Cellular Automata with Self-Organization** — [source](https://arxiv.org/abs/math/0003117v2) | [PDF local](03-colonies-1d/Gacs_2001_Self-organization_revision_2024.pdf) — 231 p. | Version corrigée et renforcée, arXiv:math/0003117v2, déposée le 2024-01-25 ; impression du PDF le 2024-01-26 |
| Lawrence F. Gray (2001). **A Reader's Guide to Gacs's Positive Rates Paper** — [source](https://doi.org/10.1023/A:1004824203467) | **Non récupéré** | Lien PostScript de l’auteur : HTTP 403 ; autre hôte : certificat non vérifiable ; lien éditeur ne renvoyant pas un PDF accessible. |
| Atsushi Masumori, Lana Sinapayen, Takashi Ikegami (2024). **Simulation of Gacs' Automaton** — [source](https://arxiv.org/abs/2405.04060v1) | [PDF local](03-colonies-1d/Masumori_Sinapayen_Ikegami_2024_Simulation_of_Gacs_automaton.pdf) — 6 p. | arXiv:2405.04060v1, déposé le 7 mai 2024 |

La copie locale de Gács 2001 est la **révision corrigée et renforcée de 2024**, et non le fac-similé des pages 45–267 du journal. Les notes initiales donnent les repères de sections sur les colonies.

## 2. Von Neumann : circuits, multiplexage et restauration

| Référence | Fichier local | Version / précision |
|---|---|---|
| John von Neumann (1956). **Probabilistic Logics and the Synthesis of Reliable Organisms from Unreliable Components** — [source](https://fab.cba.mit.edu/classes/862.19/notes/computation/vonNeumann-1956.pdf) | [PDF local](04-circuits-restauration/Von_Neumann_1956_Probabilistic_logics.pdf) — 56 p. | Scan du texte de 1956, 56 pages ; conférences données en janvier 1952 |
| Edward F. Moore, Claude E. Shannon (1956). **Reliable Circuits Using Less Reliable Relays, Part I** — [source](https://doi.org/10.1016/0016-0032(56)90559-2) | [PDF local](04-circuits-restauration/Moore_Shannon_1956_Reliable_circuits_using_less_reliable_relays_Part_I.pdf) — 18 p. | Article original, J. Franklin Institute 262(3), 191–208 ; première partie uniquement |
| Edward F. Moore, Claude E. Shannon (1956). **Reliable Circuits Using Less Reliable Relays, Part II** — [source](https://doi.org/10.1016/0016-0032(56)90044-8) | [PDF local](04-circuits-restauration/Moore_Shannon_1956_Reliable_circuits_Part_II_reprint_1993.pdf) — 17 p. | Réimpression dans Claude Elwood Shannon: Collected Papers (1993), pages 814–830, extraite sans changement du contenu des pages |
| R. L. Dobrushin, S. I. Ortyukov (1977). **Lower Bound for the Redundancy of Self-Correcting Arrangements of Unreliable Functional Elements** — [source](https://www.mathnet.ru/eng/ppi1070) | [PDF local](04-circuits-restauration/Dobrushin_Ortyukov_1977_Lower_bound_redundancy_RU.pdf) — 8 p. | Article original en russe (Math-Net) ; le titre anglais est celui de la notice bibliographique |
| R. L. Dobrushin, S. I. Ortyukov (1977). **Upper Bound on the Redundancy of Self-Correcting Arrangements of Unreliable Functional Elements** — [source](https://www.mathnet.ru/eng/ppi1095) | [PDF local](04-circuits-restauration/Dobrushin_Ortyukov_1977_Upper_bound_redundancy_RU.pdf) — 21 p. | Article original en russe (Math-Net) ; le titre anglais est celui de la notice bibliographique |
| Nicholas Pippenger (1985). **On Networks of Noisy Gates** — [source](https://web.mit.edu/6.454/www/papers/pippenger.pdf) | [PDF local](04-circuits-restauration/Pippenger_1985_On_networks_of_noisy_gates.pdf) — 9 p. | FOCS 1985, pages 30–38 ; la bibliographie fournie indiquait 1990, mais le PDF cité est celui de 1985 |
| Nicholas Pippenger (1990). **Developments in “The Synthesis of Reliable Organisms from Unreliable Components”** — [source](https://web.stanford.edu/class/cs379c/archive/2012/suggested_reading_list/supplements/documents/PippengerSPM-90.pdf) | [PDF local](04-circuits-restauration/Pippenger_1990_Developments_in_the_synthesis_of_reliable_organisms.pdf) — 8 p. PDF | Synthèse, Proceedings of Symposia in Pure Mathematics, volume 50, pages 311–324 ; scan de doubles pages |

**Repères d’animation demandés pour von Neumann :** sections 9 et 10 (multiplexage, duplication, brassage et restauration), puis section 11 (topologie du brassage).

**Moore–Shannon :** les deux parties sont présentes. La seconde a été extraite des pages PDF 846–862 du recueil *Claude Elwood Shannon: Collected Papers* (1993), correspondant aux pages imprimées 814–830. Le contenu des pages est conservé ; le recueil complet temporaire n’est pas inclus.

**Correction bibliographique :** *On Networks of Noisy Gates* et le PDF MIT fourni correspondent à **FOCS 1985**, pages 30–38, DOI 10.1109/SFCS.1985.41. La date 1990 de la liste initiale ne correspond pas à ce fichier.

La synthèse de **1990**, ajoutée le 11 décembre 2026, porte le titre **Developments in “The Synthesis of Reliable Organisms from Unreliable Components”**. Elle ne constitue pas une seconde version homonyme du texte FOCS 1985.

## 3. Toom : mémoire stable et calcul cellulaire 3D

| Référence | Fichier local | Version / précision |
|---|---|---|
| N. B. Vasil'ev, M. B. Petrovskaya, I. I. Pyatetskii-Shapiro (1969). **Modelling of Voting with Random Error** — [source](https://www.mathnet.ru/eng/at10392) | [PDF local](01-memoire-toom/Vasilev_Petrovskaya_Pyatetskii_Shapiro_1969_Modelling_voting_random_error_RU.pdf) — 5 p. | Article original en russe (Math-Net) ; le titre anglais est celui de la notice bibliographique |
| Andrei L. Toom (1974). **Nonergodic Multidimensional System of Automata** — [source](https://www.mathnet.ru/eng/ppi1044) | [PDF local](01-memoire-toom/Toom_1974_Nonergodic_multidimensional_system_of_automata_RU.pdf) — 10 p. | Article original en russe (Math-Net) ; le titre anglais est celui de la notice bibliographique |
| Andrei L. Toom (1980). **Stable and Attractive Trajectories in Multicomponent Systems** — [source](https://mathscinet.ams.org/mathscinet/relay-station?mr=599548) | **Non récupéré** | Lien PDF de la sauvegarde du site de Toom : HTTP 404 ; pas de copie intégrale accessible trouvée. |
| Péter Gács, John Reif (1988). **A Simple Three-Dimensional Real-Time Reliable Cellular Array** — [source](https://doi.org/10.1016/0022-0000(88)90024-4) | [PDF local](02-calcul-3d/Gacs_Reif_1988_A_simple_three-dimensional_real-time_reliable_cellular_array.pdf) — 23 p. | Article de revue, copie hébergée par l'auteur |
| Péter Gács (2021). **A new version of Toom's proof** — [source](https://arxiv.org/abs/2105.05968v1) | [PDF local](01-memoire-toom/Gacs_2021_A_new_version_of_Tooms_proof.pdf) — 13 p. | arXiv:2105.05968v1, 2021-05-12 |
| Péter Gács (2023). **Probabilistic cellular automata with Andrei Toom** — [source](https://arxiv.org/abs/2306.13226v3) | [PDF local](01-memoire-toom/Gacs_2023_Probabilistic_cellular_automata_with_Andrei_Toom_revision_2024.pdf) — 17 p. | arXiv:2306.13226v3, 2024-11-11 |

La pagination de Toom 1980 varie selon les notices : **549–575** dans MathSciNet, **549–576** dans la bibliographie de l’auteur. Aucun PDF de ce chapitre n’a été récupéré. La synthèse Gács 2023/2024 est un complément déjà présent dans le dossier.

## 4. Seuils critiques du calcul faillible

| Référence | Fichier local | Version / précision |
|---|---|---|
| Nicholas Pippenger (1988). **Reliable Computation by Formulas in the Presence of Noise** — [source](https://doi.org/10.1109/18.2628) | **Non récupéré** | Notice institutionnelle trouvée, mais téléchargement du PDF : HTTP 403 ; pas de seconde copie accessible trouvée. |
| Bruce Hajek, Timothy Weller (1991). **On the Maximum Tolerable Noise for Reliable Computation by Formulas** — [source](https://doi.org/10.1109/18.75261) | [PDF local](05-seuils-critiques/Hajek_Weller_1991_Maximum_tolerable_noise.pdf) — 4 p. | Article de revue, copie hébergée par Bruce Hajek, 4 pages |
| William Evans, Nicholas Pippenger (1998). **On the Maximum Tolerable Noise for Reliable Computation by Formulas** — [source](https://doi.org/10.1109/18.669417) | [PDF local](05-seuils-critiques/Evans_Pippenger_1998_Maximum_tolerable_noise.pdf) — 17 p. | Prépublication sur le site de William Evans (17 pages), correspondant à l’article de 1998 |
| William S. Evans, Leonard J. Schulman (1999). **Signal Propagation and Noisy Circuits** — [source](https://users.cms.caltech.edu/~schulman/Papers/evansS99.pdf) | [PDF local](05-seuils-critiques/Evans_Schulman_1999_Signal_propagation_and_noisy_circuits.pdf) — 7 p. | Article de revue, copie hébergée par Leonard Schulman, 7 pages |
| Falk Unger (2008). **Noise Threshold for Universality of Two-Input Gates** — [source](https://ir.cwi.nl/pub/13657) | [PDF local](05-seuils-critiques/Unger_2008_Noise_threshold_two_input_gates.pdf) — 7 p. | Version de 7 pages déposée au CWI ; pagination différente des 6 pages de la revue |
| Yury Polyanskiy, Yihong Wu (2017). **Strong Data-Processing Inequalities for Channels and Bayesian Networks** — [publication](https://doi.org/10.1007/978-1-4939-7005-6_7), [arXiv](https://arxiv.org/abs/1508.06025v4) | [PDF local](05-seuils-critiques/Polyanskiy_Wu_2017_Strong_data_processing_inequalities_arxiv_2016.pdf) — 32 p. | Prépublication arXiv v4 du 28 juillet 2016 ; chapitre publié en 2017 dans Convexity and Concentration, volume 161, pages 211–249 |

**Ajout du 11 décembre 2026 :** Polyanskiy–Wu complète Evans–Schulman par l’étude des inégalités fortes de traitement des données dans les canaux et réseaux bayésiens. La date 2017 désigne la publication ; le fichier téléchargé est explicitement la version arXiv de 2016. Les autres références nommées dans les nouvelles notes figurent déjà dans cet index. Le brainstorming de plan reste à discuter séparément.

## 5. Données encodées, densité positive et graphes expanseurs

| Référence | Fichier local | Version / précision |
|---|---|---|
| M. G. Taylor (1968). **Reliable Information Storage in Memories Designed from Unreliable Components** — [source](https://doi.org/10.1002/j.1538-7305.1968.tb01087.x) | [PDF local](06-donnees-encodees/Taylor_1968_Reliable_information_storage.pdf) — 40 p. | Scan du BSTJ 47(10), 2299–2337 ; 40 pages PDF |
| M. G. Taylor (1968). **Reliable Computation in Computing Systems Designed from Unreliable Components** — [source](https://doi.org/10.1002/j.1538-7305.1968.tb01088.x) | [PDF local](06-donnees-encodees/Taylor_1968_Reliable_computation.pdf) — 28 p. | Scan du BSTJ 47(10), 2339–2366 ; 28 pages PDF |
| A. V. Kuznetsov (1973). **Information Storage in a Memory Assembled from Unreliable Components** — [source](https://www.mathnet.ru/eng/ppi913) | [PDF local](06-donnees-encodees/Kuznetsov_1973_Information_storage_RU.pdf) — 15 p. | Article original en russe (Math-Net) ; le titre anglais est celui de la notice bibliographique |
| Daniel A. Spielman (1996). **Highly Fault-Tolerant Parallel Computation** — [source](https://web.mit.edu/6.454/www/papers/focsfault.pdf) | [PDF local](06-donnees-encodees/Spielman_1996_Highly_fault_tolerant_parallel_computation.pdf) — 10 p. | Extended Abstract, prépublication MIT de 10 pages |
| Shashi Kiran Chilappagari, Bane Vasić (2007). **Fault Tolerant Memories Based on Expander Graphs** — [source](https://doi.org/10.1109/ITW.2007.4313061) | **Non récupéré** | PDF de la communication ITW : lien CiteSeerX HTTP 404. Prépublication longue apparentée conservée séparément sous son vrai titre. |
| Shashi Kiran Chilappagari, Bane Vasić (2007). **Reliable Memories Built from Unreliable Components Based on Expander Graphs** — [source](https://arxiv.org/abs/0705.0044v1) | [PDF local](06-donnees-encodees/Chilappagari_Vasic_2007_Reliable_memories_expander_graphs_arxiv.pdf) — 21 p. | Prépublication longue apparentée, arXiv:0705.0044v1 ; titre différent du papier ITW 2007 demandé |

**Taylor, calcul (1968) :** réserve de la bibliographie fournie à conserver à la lecture : corrections ultérieures concernant les opérations non linéaires.

**Chilappagari–Vasić :** le papier de conférence ITW 2007 demandé reste non récupéré. Le texte arXiv de 21 pages est une prépublication longue apparentée, sous un **autre titre** ; il est conservé séparément et ne remplace pas silencieusement le document demandé.

## Références sans PDF local

Gray 2001 ; Pippenger 1988 ; Toom 1980 ; communication ITW 2007 de Chilappagari–Vasić. Les sources et raisons d’échec sont conservées dans le manifeste. Aucun fichier HTML de blocage, fichier vide ou aperçu payant n’est enregistré comme article PDF.

## Vérification

Chaque PDF a été ouvert, ses pages comptées et sa page de titre inspectée visuellement. Les fichiers téléchargés sont conservés tels quels, sauf la seconde partie de Moore–Shannon, extraite explicitement d’un recueil. Les différences de pagination PDF / revue sont indiquées. Vérification initiale du dossier : 10 décembre 2026 ; ajouts Polyanskiy–Wu et Pippenger 1990 vérifiés le 11 décembre 2026.
