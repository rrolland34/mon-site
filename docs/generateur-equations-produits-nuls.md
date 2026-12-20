# Générateur d’équations produits nuls

Le modèle `dnb.zero-product-equation` appartient à **Calcul littéral**, sous **Résolution d’une équation**. Il travaille la propriété du produit nul sur un produit déjà présenté sous forme factorisée.

Les [ressources d’application du cycle 4](https://eduscol.education.gouv.fr/sites/default/files/document/exemple-mise-en-oeuvre-c4-mathematiques0pdf-126080.pdf#page=22) donnent explicitement l’exemple de deux facteurs affines. Le [nouveau programme](https://www.education.gouv.fr/bo/2026/Hebdo10/MENE2602912A) entre en vigueur en troisième à la rentrée 2028. La [liste indicative 2026](https://www.education.gouv.fr/sites/default/files/2025-10/dnb-2026-liste-indicative-d-automatismes-susceptibles-d-tre-mobilis-s-lors-de-l-preuve-crite-de-math-matiques-s-ries-g-n-rale-et-professionnelle--442401.pdf) est commune aux deux séries et cite la résolution d’équations du premier degré. Le modèle de produit nul est un choix pédagogique pour la seule série Générale. Les sujets de la série Professionnelle sont adaptés à leurs publics selon les [modalités officielles](https://eduscol.education.gouv.fr/5607/les-epreuves-du-dnb?menu_id=848).

## Utilisation

```js
import { createZeroProductEquationGenerator } from '../exercices/generators/zeroProductEquation.js';

const generate = createZeroProductEquationGenerator({
  equationTypes: 'factor-x',
  allowedSolutions: [0, '-5/2'],
  coefficientRange: [2, 2],
  allowDecimalSolution: true,
  correctionStyle: 'concise'
});
const data = generate.drawData(random);
const question = generate(random);
```

Le générateur accepte une fonction `random` qui renvoie un nombre dans `[0, 1[`. À état aléatoire identique, la première méthode renvoie les mêmes données que `question.sourceData`. Les données contiennent les facteurs dans l’ordre affiché, leurs racines dans le même ordre, les solutions distinctes ordonnées et le nombre de facteurs affichés. Les rationnels sont sérialisés comme entiers ou fractions irréductibles.

| Famille | Deux facteurs | Troisième facteur |
|---|---|---|
| `two-simple` | `(x+a)(x+b)`, constantes non nulles | Affine libre |
| `one-affine` | `(ax+b)(x+c)`, constantes non nulles | Affine libre |
| `two-affines` | `(ax+b)(cx+d)`, constantes non nulles | Affine libre |
| `factor-x` | `x(ax+b)`, avec `b ≠ 0` | Affine libre. Le deuxième facteur peut aussi avoir une constante nulle. |
| `factor-ax` | `ax(bx+c)`, avec `c ≠ 0` | Affine libre. Le deuxième facteur peut aussi avoir une constante nulle. |
| `proportional` | Deux expressions de coefficients différents et de même racine | Affine libre, avec ou sans cette racine commune |
| `square` | Un facteur affine élevé au carré, soit deux facteurs mathématiques et un seul affiché | Incompatible avec trois facteurs |

Un coefficient explicite dans un rôle de type `ax` ou `ax+b` est différent de 0 et de +1. Un rôle affine libre peut avoir un coefficient implicite +1 ou un coefficient explicite, et une constante éventuellement nulle. Les rôles à coefficient implicite +1 sont fixés par construction et ne dépendent pas de `coefficientRange`. Les bornes des constantes s’appliquent aussi aux constantes nulles des monômes.

## Paramètres

| Paramètre | Défaut et effet |
|---|---|
| `equationTypes`, `familyWeights` | `'two-simple'`. Une famille ou une liste de familles. Poids égaux par défaut. Les poids explicites sont des entiers strictement positifs, un par famille sélectionnée. |
| `factorCount`, `solutionCount` | Deux facteurs par défaut. Le générateur propose actuellement deux ou trois facteurs. Sans nombre de solutions fixé, les nombres réalisables sont équiprobables au sein de chaque famille. |
| `coefficientRange`, `constantRange` | Magnitudes inclusives `[1, maximum du profil]` et `[0, maximum du profil]`. Les coefficients explicites sont pris dans le vocabulaire rationnel du lot 2B. Les constantes se déduisent exactement des racines et peuvent être extérieures à ce vocabulaire. |
| `solutionRange`, `allowedSolutions` | Intervalle signé du profil par défaut. Une liste de rationnels exacte peut remplacer le vocabulaire habituel. Chaque valeur de cette liste doit figurer dans au moins un produit admissible. |
| `allowedVariables` | `['x']`. Liste non vide de lettres minuscules d’un caractère. |
| `allowNegativeCoefficients` | `false`. Contrôle les signes des coefficients et des constantes. |
| `allowDecimalCoefficients`, `allowFractionalCoefficients` | `false`, `false`. Contrôlent les formes autorisées des coefficients et des constantes. Si les deux sont actives, les décimales finies courtes sont préférées à l’affichage. |
| `allowNegativeSolution`, `allowZeroSolution` | `true`, `true`. Autorisations indépendantes. Les familles `factor-x` et `factor-ax` imposent zéro. Pour imposer des racines non nulles, régler `allowZeroSolution: false` et choisir une famille compatible. |
| `allowIntegerSolution`, `allowDecimalSolution`, `allowNonTerminatingFractionSolution` | `true`, `false`, `false`. Une racine décimale est finie et non entière. |
| `requiredSolutionKinds` | `[]`. Imposer la présence de chaque nature listée parmi `integer`, `decimal`, `non-terminating`. Ainsi on peut garantir trois natures différentes ou un mélange d’entiers et de fractions. |
| `allowRepeatedRoot` | `true`. À `false`, chaque facteur doit apporter une racine distincte. Un carré et des facteurs proportionnels deviennent incompatibles. |
| `shuffleFactors`, `shuffleTerms` | `false`, `false`. Mélange uniforme des positions des facteurs et permutation indépendante des termes binomiaux. Un carré conserve la même écriture pour ses deux copies. |
| `requireIrreducible` | `false`. À `true`, la consigne directe demande un entier ou une fraction irréductible pour chaque valeur. |
| `calculationProfile`, `correctionStyle` | `written-easy`, `detailed`. Style synthétique disponible via `concise`. |

La fabrique refuse dès la préparation les familles sans témoin. La liste de familles sélectionnée garde donc ses pondérations. Les contraintes portent sur les rôles mathématiques avant permutation. Ce lot pilote les facteurs par famille, par domaines communs et par contraintes de racines. Un futur réglage par rôle pourrait étendre ces domaines sans exposer de dépendance à l’ordre d’affichage.

## Calcul, validation et correction

Les primitives rationnelles `BigInt` et le solveur affine du [lot 2B](generateur-equations-premier-degre.md) sont partagés. Pour une racine `r` et un coefficient choisi `a ≠ 0`, la construction fixe exactement `b = −a × r`. Le solveur indépendant de la présentation détermine ensuite la racine de chaque facteur avec la résolution affine existante. Il trie et déduplique les rationnels réduits pour former l’ensemble des solutions. La liste des racines par facteur conserve les multiplicités. Des facteurs proportionnels peuvent être distincts tout en apportant la même racine.

Les cinq profils `mental`, `written-easy`, `written-intermediate`, `written-hard` et `calculator` utilisent les plafonds de coefficient, constante, dénominateur, racine et division brute du lot 2B. Les deux valeurs entières du quotient avant réduction sont chacune bornées par `⌊2 × plafond de division / factorCount⌋`. Ce budget par facteur limite la charge cumulée sans exclure les produits à trois facteurs simples du calcul mental. La forme de la réponse reste indépendante de la charge numérique.

Les corrections statique et progressive assemblent les mêmes étapes. Après l’équation et la propriété du produit nul, chaque étape affiche une ligne avec toutes les branches séparées par « ou ». Les étapes affines sont synchronisées par rang. Lorsqu’une branche est résolue, sa dernière égalité est répétée jusqu’à la fin des autres branches. Les signes égal et les séparateurs sont alignés. Quand la largeur utile est insuffisante, les branches d’une même ligne se replient verticalement avec leurs séparateurs. Le carré ramène l’annulation à une seule branche. Les deux styles utilisent les mêmes transformations affines. `detailed` montre les opérations sur les deux membres et `concise` les synthétise. L’ensemble final affiche une seule fois chaque racine commune.

La dernière étape encadre l’ensemble des solutions avec la fonction commune `boxedSolutionSet`, y compris quand plusieurs facteurs conduisent à la même solution. Le même bloc conclut les corrections statiques, progressives et imprimées.

Le champ direct accepte l’ordre libre et les écritures rationnelles exactes. L’aide sur le point-virgule est affichée uniquement avec le champ direct en mode Réponse, y compris pour les questions directes en Mixte. Les énoncés du Diaporama, des QCM et des exports papier utilisent la consigne mathématique. Exemples pour une inconnue `x` et des racines 0 et −5/2 : `0 ; -5/2`, `-5/2 ; 0`, `0 ; -2,5`, `x=0 ou x=-5/2`, `S={0 ; -5/2}`. La virgule sert aux décimales et le point-virgule sépare les valeurs. Les écritures avec égalité doivent utiliser la lettre de l’énoncé. Les répétitions exactes sont dédupliquées, après contrôle de la forme de chacune des saisies. Une valeur manquante, supplémentaire ou approchée fait échouer la validation. Le validateur historique d’ensembles d’entiers conserve sa grammaire et son refus des doublons.

Chaque QCM propose quatre ensembles distincts. Il privilégie l’oubli de zéro, l’oubli d’une autre solution, l’erreur de signe, l’inversion et l’oubli de la division. L’ajout d’une valeur erronée complète les propositions si nécessaire. Le moteur du catalogue mélange les identifiants une fois et conserve l’ordre dans la question et ses exports.

## Distribution et coût

Le tirage choisit d’abord la famille suivant ses poids, puis uniformément un nombre de solutions distinctes réalisable. À ce nombre fixé, toutes les affectations admissibles de racines aux positions ont le même poids. Les positions ayant une racine commune forment un groupe. Les tailles des domaines, leurs intersections et les exclusions des racines déjà choisies permettent de compter les prolongements sans construire le produit cartésien. Les coefficients sont ensuite tirés uniformément dans les domaines compatibles de chaque position. Pour une paire proportionnelle, le deuxième choix exclut le coefficient du premier. Pour un carré, le même facteur est répété.

Cette hiérarchie rend chaque construction admissible accessible. Les produits n’ont pas tous la même probabilité globale, puisque les familles, les nombres de racines et les coefficients sont tirés à différents niveaux. La préparation est déterministe et sans aléa. Les bornes numériques, le vocabulaire et les rôles pédagogiques définissent l’espace de départ. Le tirage n’introduit aucun plafond de diversité et n’utilise pas de boucle de rejet. Les partitions sont explicites pour deux et trois facteurs. Avec trois groupes et `R` racines, le comptage est linéaire en `R` par répartition de natures. Après choix de la première racine, le produit des effectifs des deux domaines restants est diminué du nombre de racines qui seraient choisies dans les deux à la fois. Le coût de stockage porte principalement sur les domaines des facteurs pour chaque racine.

Pour ajouter une famille, déclarer ses rôles et les contraintes de racines communes ou de répétition, puis comparer un petit domaine à une référence exhaustive indépendante. Les fonctions mathématiques prennent déjà une liste de facteurs. Étendre le générateur au-delà de trois facteurs demanderait un comptage des affectations adapté, ainsi qu’une vérification de la longueur des énoncés, des propositions et des corrections sur mobile et sur A4.

## Configuration et étude DNB

La banque compte **120** entrées en Générale (107 fixes + 13 modèles), **57** en Professionnelle (46 fixes + 11 modèles) et **166** pour les deux profils réunis (153 fixes + 13 modèles distincts).

La configuration DNB utilise deux facteurs, deux racines distinctes, des coefficients entiers de magnitude 1 à 6 et des constantes de magnitude 0 à 15. Le domaine de racines contient des entiers entre −7 et 7, quatre décimaux non entiers et deux fractions non décimales. Le profil est choisi à parts égales entre calcul mental et calcul posé facile. Le style est synthétique. Les familles à racine commune, le carré et les produits de trois facteurs restent disponibles hors de cette configuration.

| Famille | Poids | Sur 10 000, graine 2026 | Structures admissibles exhaustives |
|---|---:|---:|---:|
| Deux facteurs simples | 20 % | 2 020 | 66 |
| Un facteur affine | 20 % | 2 009 | 1 304 |
| Deux facteurs affines | 20 % | 2 073 | 6 274 |
| Facteur `x` | 25 % | 2 384 | 116 |
| Facteur `ax` | 15 % | 1 514 | 1 276 |

Sur les 20 000 occurrences de racines, 16 658 sont entières, 2 249 décimales et 1 093 non décimales. Les signes se répartissent en 8 109 positives, 7 993 négatives et 3 898 nulles. Zéro figure dans 38,98 % des exercices pour une probabilité configurée de 40 %. Le calcul mental apparaît 5 007 fois et le calcul posé facile 4 993 fois. Sur les 20 000 facteurs, 13 522 coefficients sont positifs et 6 478 négatifs. Les constantes sont positives 8 061 fois, négatives 8 041 fois et nulles 3 898 fois.

Le recensement indépendant donne **9 036 structures admissibles** à permutation des facteurs près. L’échantillon en observe **3 615**, soit **63,85 %** de répétitions après la première apparition de chaque structure. Il contient **171** ensembles de solutions. Deux produits peuvent avoir les mêmes racines tout en faisant résoudre des facteurs différents. Les permutations, l’ordre des termes et le choix d’une lettre ne contribuent à aucun de ces décomptes.

Deux campagnes séparées à trois facteurs, avec coefficients rationnels et profil posé facile, ont également exécuté 10 000 tirages chacune. La famille avec facteur `x` donne respectivement 3 243, 3 389 et 3 368 produits à une, deux et trois racines, pour 7 453 structures. La famille proportionnelle donne 4 988 produits à une racine et 5 012 à deux racines, pour 9 936 structures.

## Mesures locales

Médianes de sept mesures Node 24, avec 48 fabriques retenues par mesure et collecte forcée avant la lecture du tas. Les temps sont indicatifs et ont été mesurés pendant les campagnes de vérification. La colonne de tirage mesure uniquement `drawData`.

| Configuration | Préparation par fabrique | Tas retenu par fabrique | 10 000 tirages |
|---|---:|---:|---:|
| Cinq familles DNB, calcul mental | 11 ms | 48 Kio | 1,57 s |
| Trois facteurs rationnels avec facteur `x`, posé facile | 22 ms | 243 Kio | 1,51 s |
| Trois facteurs rationnels avec paire proportionnelle, posé facile | 8 ms | 239 Kio | 0,82 s |
| Trois facteurs, deux affines et un affine libre, calculatrice, magnitude des coefficients de 1/5 à 20 | 19 ms | 1,22 Mio | 0,99 s |

Le niveau de coût dépend des domaines de départ et du nombre de racines admissibles. Une liste explicite très large peut encore alourdir la préparation. Les placements de racines et les choix de coefficients sont calculés dans des domaines locaux, sans cache global partagé entre configurations.

## Vérifications

Les témoins indépendants font varier les racines, les signes et les coefficients sur six petits domaines, puis comparent l’ensemble observé au produit cartésien de référence. Les tests contrôlent aussi les cinq profils, l’exactitude rationnelle, les configurations impossibles, les multiplicités, la séparation entre validation et forme, et l’unicité de la bonne réponse en QCM.

La campagne MathJax a vérifié 1 060 surfaces à la source, 6 981 surfaces dans Chromium à 320, 375 et 1 440 px et 2 568 surfaces imprimées, sans écart. Elle couvre Direct, QCM et Mixte ainsi que les corrections statiques et progressives. Les 54 PDF A4 Sujet, Correction et Archives totalisent 343 pages. L’extraction vérifie les pages non vides et la numérotation complète dans l’ordre prévu. Neuf PDF d’une session intégrée vérifient également la fidélité aux questions et à l’ordre des propositions QCM de la session.

Les douze modèles précédents, les trois entraînements et les questions fixes correspondent à leurs témoins. Les empreintes des 10 000 tirages de chacun des lots 2A et 2B sont identiques, avec respectivement 80 000 et 90 000 appels aléatoires.

La suite Node complète de la version initiale du lot 2C a réussi 1 245 tests sur 1 272. L’ensemble des 27 noms d’échecs est strictement identique à la référence du lot 2B.

Après les ajustements pédagogiques, le contrôle Node ciblé a réussi 14 tests. Sur 10 000 tirages de graine 2026, l’empreinte des données, réponses et propositions QCM du modèle produit nul est identique au témoin, avec 130 000 appels aléatoires. Le HTML de l’énoncé et de la correction a évolué. Les douze modèles précédents correspondent également à leurs témoins.

Les contrôles après ajustement ont relevé zéro écart sur 1 289 surfaces à la source, 8 010 surfaces Chromium à 320, 375 et 1 440 px et 2 568 surfaces dans 54 PDF A4. Le témoin typographique vérifie la présence de l’aide en saisie directe, son absence en Diaporama, en QCM et en impression, l’alignement des branches, leur repli et la révélation d’une ligne à la fois.
