# Surcoût matériel et durée de fonctionnement fiable

Vérification du 11 décembre 2026. Formulation retenue pour le plan :

> **Il existe des architectures pour lesquelles ajouter toujours la même quantité de composants suffit à multiplier chaque fois par dix la durée de fonctionnement fiable.**

On fixe la fonction de transition logique, le taux de bruit physique suffisamment faible et une probabilité de succès cible, par exemple 99 %. La durée désigne un nombre d'itérations logiques garanties sans erreur. Il s'agit d'une garantie constructive, pas d'une égalité exacte pour la durée moyenne, ni d'une borne optimale valable pour toutes les architectures.

## Ce qui est vérifié dans la construction

Dans la preuve du théorème 3.1 de [Pippenger, 1985](https://web.mit.edu/6.454/www/papers/pippenger.pdf), pages imprimées 34-35 (pages PDF 5-6), les fils deviennent des faisceaux de largeur m et chaque porte est remplacée par un module de taille O(m). Un faisceau est admissible s'il contient au plus une proportion theta = 3/512 de fils incorrects. Pour toute configuration admissible des entrées, la probabilité que la sortie du module quitte ce domaine est majorée par

    q(m) = 2 (e/4)^(m/512) = 2 exp(-a m),
    a = ln(4/e) / 512 > 0.

Ici e est le nombre d'Euler ; le paramètre de défaillance des portes choisi dans cette preuve est epsilon = 1/512. Les portes de restauration sont également faillibles. Le compresseur fonctionne pour tout ensemble d'erreurs d'entrée assez petit : on ne suppose pas que ces erreurs d'entrée soient indépendantes.

## Passage au calcul récurrent : conséquence de la propriété des modules

On réalise une fonction de transition fixée avec un nombre K de modules. On conserve les états sous forme de faisceaux et on inclut les délais, registres et rafraîchissements nécessaires dans le circuit synchrone. Les fautes physiques sont transitoires, avec des tirages indépendants à chaque utilisation ; leur loi reste la même dans le temps. Les entrées initiales sont admissibles.

La garantie précédente est uniforme sur les configurations admissibles. Conditionnellement à l'absence de sortie du domaine jusque-là, elle reste donc valable à l'itération suivante. Une borne de l'union donne

    P(au moins une sortie du domaine avant T itérations)
        <= K T q(m) <= 2 K T exp(-a m).

Cette déduction ne suppose pas l'indépendance des échecs logiques entre cycles. Une sortie du domaine n'est pas nécessairement irréversible ; la compter comme un échec fournit une garantie conservatrice.

Pour un budget d'échec eta fixé, il suffit donc de choisir

    m >= (ln T + ln(2K/eta)) / a.

À fonction fixée, le matériel est proportionnel à m, avec une constante propre à la construction. Ajouter environ ln(10)/a copies par faisceau permet de dimensionner la garantie pour dix fois plus d'itérations. La relation est exponentielle pour la borne de durée garantie ; la quantité ajoutée est constante dans cette famille, avec les arrondis et tailles admissibles de la réalisation.

La variante explicite de Pippenger construit ses compresseurs pour m carré parfait. Il ne faut donc pas interpréter la phrase comme une égalité porte par porte sur cette seule suite de tailles. Une variante probabiliste donne des compresseurs pour chaque largeur entière : choisir k permutations indépendantes des m indices, avec k impair constant. Chaque entrée et chaque sortie a exactement k arêtes, avec répétitions possibles. Pour un ensemble A d'au plus m/64 mauvaises entrées et un ensemble B de sorties dont tous les votes seraient mauvais, on majore la probabilité par 4^(-k|B|). En effet, on choisit pour chaque sortie au moins k/2 arêtes qui doivent venir de A ; pour chaque permutation, la probabilité des contraintes est majorée par (|A|/m) au nombre de contraintes, car les sources sont tirées sans remise. Les choix d'arêtes donnent au plus 2^(k|B|) possibilités. En sommant ensuite sur A et B, la probabilité qu'il existe plus de m/512 mauvaises sorties est au plus 4^m 4^(-k m/512), strictement inférieure à 1 si k > 512. Il existe donc un câblage approprié à chaque largeur ; le degré k est constant et le matériel croît linéairement avec m. C'est une variante d'existence, pas l'affirmation que le câblage existant s'agrandit sans être réorganisé.

## Pourquoi il faut conserver l'encodage

On réinjecte les faisceaux encodés, sans passer à chaque cycle par une sortie décodée sur un fil unique. La « coda » terminale du théorème 3.1 sert à une lecture finale ; elle n'appartient pas à la boucle. Son erreur résiduelle et son coût ne doivent pas être confondus avec le risque de sortie du domaine encodé. Si la base physique se limite aux portes binaires, les portes d'arité constante de la preuve sont décomposées en sous-circuits de taille constante et le taux de bruit admissible est abaissé en conséquence.

## Lien avec O(L log L)

Pour un circuit fini de L modules, la même borne d'union utilise L q(m). Choisir m de l'ordre de log L donne le surcoût O(L log L). Pour un circuit récurrent fixé, elle utilise plutôt K T q(m). La présentation proposée expose donc le même mécanisme constructif selon un autre paramètre. Le seul énoncé O(L log L), pris isolément, ne prouve pas une durée exponentielle en matériel réutilisé : la propriété uniforme des modules et l'adaptation récurrente sont nécessaires.

## Références et correction bibliographique

- Dobrushin et Ortyukov (1977), [Upper Bound on the Redundancy of Self-correcting Arrangements of Unreliable Functional Elements](https://www.mathnet.ru/eng/ppi1095).
- Pippenger (1985), [On Networks of Noisy Gates](04-circuits-restauration/Pippenger_1985_On_networks_of_noisy_gates.pdf), FOCS, 30-38 ; preuve du théorème 3.1. Le PDF MIT fourni correspond à ce texte.
- Pippenger (1990), [Developments in “The Synthesis of Reliable Organisms from Unreliable Components”](04-circuits-restauration/Pippenger_1990_Developments_in_the_synthesis_of_reliable_organisms.pdf), Proceedings of Symposia in Pure Mathematics, volume 50, 311-324. Cette synthèse a un titre différent ; elle est conservée séparément.
