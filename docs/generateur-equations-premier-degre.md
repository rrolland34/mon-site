# Générateur d’équations du premier degré

Le modèle `dnb.linear-equation` appartient au domaine **Calcul littéral**, sous **Résolution d’une équation**. Le point de départ est la Q5 du sujet de référence n° 1, `3x − 2 = 25`. Métropole série Professionnelle propose `2x + 3 = 15`, le sujet zéro n° 2 Professionnelle propose `3x − 2 = 4` et le sujet de référence n° 2 Général traite une équation avec une inconnue dans les deux membres. Les questions fixes conservent leurs données. [Sujet de référence n° 1](https://eduscol.education.gouv.fr/sites/default/files/document/dnb-sujet-de-reference-mathematiques-serie-generale-n01-129658.pdf)

## Utilisation et familles

```js
import { createLinearEquationGenerator } from '../exercices/generators/linearEquation.js';

const generate = createLinearEquationGenerator({
  equationTypes: ['affine', 'factored-both-sides'],
  allowedSolutions: ['5/4', '2/3'],
  allowDecimalSolution: true,
  allowNonTerminatingFractionSolution: true,
  allowedVariables: ['x', 't'],
  shuffleMembers: true,
  correctionStyle: 'detailed'
});

const question = generate(random);
```

`random` retourne une valeur dans `[0, 1[`. `generate.drawData(random)` produit les mêmes données initiales à graine identique. Les deux membres sérialisés suivent l’ordre affiché. Une fraction est conservée comme chaîne exacte `p/q`.

| Famille | Forme |
|---|---|
| `translation` | `x + b = c` |
| `scaling` | `ax = c` |
| `affine` | `ax + b = c` |
| `both-sides` | `ax + b = cx + d` |
| `factored` | `a(x + b) = c` |
| `factored-both-sides` | `a(x + b) = cx + d` |
| `distributed-both-sides` | `a(bx + c) + d = ex + f` |

Plusieurs familles sont équiprobables. Dans chaque famille, le générateur choisit uniformément une solution admissible, puis une équation de son catalogue pour cette solution. Les rôles à coefficient implicite 1 sont propres à la famille. Les coefficients d’inconnue explicites et les facteurs extérieurs sont non nuls. Le coefficient 1 est écarté lorsqu’il ramènerait une famille à la translation ou ferait disparaître le facteur extérieur. Les constantes additives sont non nulles par défaut. Un membre réduit à une constante peut valoir zéro.

## Paramètres

| Paramètre | Défaut et effet |
|---|---|
| `equationTypes` | `'affine'`. Identifiant ou liste parmi les familles ci-dessus. |
| `coefficientRange` | `[1, plafond du profil]`. Bornes exactes de magnitude des coefficients explicites de l’inconnue. |
| `factorRange` | `[1, plafond du profil]`. Bornes exactes de magnitude des facteurs extérieurs. |
| `constantRange` | `[0, plafond des constantes déterminées]`. Bornes de magnitude pour toutes les constantes. Les constantes libres ont en plus leur propre plafond. |
| `solutionRange` | `[-S, S]`, avec `S` donné par le profil. Intervalle signé. |
| `allowedSolutions` | Absent. Liste de valeurs exactes, par exemple `[5, -3, 0, '1,5', '-2,75', '2/3', '-5/7']`. |
| `allowedVariables` | `['x']`. Liste de lettres minuscules d’un caractère. |
| `allowNegativeCoefficients` | `false`. Autorise les signes négatifs pour coefficients, facteurs et constantes. |
| `allowDecimalCoefficients` | `false`. Autorise et affiche les décimaux non entiers dans la limite de décimales du profil. |
| `allowFractionalCoefficients` | `false`. Autorise les fractions. Avec l’option décimale, les écritures décimales courtes ont priorité. |
| `allowNegativeSolution`, `allowZeroSolution` | `true`, `true`. Contrôlent indépendamment le signe et la présence de zéro. |
| `allowIntegerSolution`, `allowDecimalSolution`, `allowNonTerminatingFractionSolution` | `true`, `false`, `false`. Une solution décimale est ici finie et non entière. |
| `allowTrivialTerms` | `false`. Autorise les constantes additives nulles et les facteurs ou coefficients simplifiables à 1. |
| `shuffleMembers`, `shuffleTerms` | `false`, `false`. Inversent à pile ou face les membres ou les deux termes d’une somme, y compris dans les parenthèses. |
| `requireIrreducible` | `false`. En mode strict, la consigne demande un entier ou une fraction irréductible. |
| `calculationProfile`, `correctionStyle` | `'written-easy'`, `'detailed'`. Le style `'concise'` utilise les mêmes transformations. |

Les bornes de magnitude sont inclusives et positives ou nulles. La grille des valeurs libres comprend les entiers de la plage, les extrémités exactes de la plage et un vocabulaire de fractions simples. Les paramètres de signe et de forme filtrent cette grille. Pour les solutions non imposées, le vocabulaire rationnel utilise des dénominateurs 2, 3, 4, 5, 7 et 10 avec de petits numérateurs. `allowedSolutions` donne accès à d’autres rationnels dans les limites du profil. Chaque solution explicitement demandée doit produire au moins une équation dans une famille sélectionnée. Chaque famille sélectionnée doit être réalisable. Une forme peut exclure certaines solutions dans une famille donnée, comme une solution fractionnaire dans `translation` avec des constantes entières.

## Profils calculatoires

| Profil | Coefficient / facteur | Constante libre / déterminée | Produit / réduit | Dénominateur intermédiaire | Quotient brut | Solution `S` / dénom. | Décimales des coefficients |
|---|---|---|---|---:|---:|---|---:|
| Mental | 6 / 4 | 9 / 36 | 36 / 48 | 12 | 72 | 10 / 6 | 1 |
| Posé facile | 9 / 5 | 12 / 60 | 60 / 90 | 24 | 144 | 15 / 9 | 2 |
| Posé intermédiaire | 12 / 6 | 15 / 100 | 100 / 150 | 48 | 360 | 20 / 12 | 2 |
| Posé difficile | 16 / 7 | 18 / 160 | 160 / 240 | 100 | 900 | 30 / 18 | 2 |
| Calculatrice | 20 / 8 | 20 / 250 | 240 / 400 | 200 | 2 000 | 40 / 25 | 2 |

Les plafonds de produit et de réduction s’appliquent après développement et après collecte des termes de `Ax = B`. Le quotient brut borne à la fois le numérateur et le dénominateur de `B/A` obtenus avant simplification. Deux termes simples à développer peuvent convenir au profil mental, comme `2(x + 3) = 10`. `3x = 2` admet la solution exacte `2/3` et peut également convenir. Les profils suivants ouvrent progressivement des produits, dénominateurs et divisions plus importants.

## Calcul et correction

Les questions fixes reconnues dans le catalogue utilisent notamment les règles `integer` et `symbolicExact`. L’expression de calcul littéral et le comparateur d’expressions du sujet zéro répondent à leurs propres contrats. Le générateur a besoin d’évaluer, de développer et de réduire des deux côtés avec une solution choisie. Il repart des primitives rationnelles, puis réutilise le lecteur progressif et le mélange QCM du catalogue.

[`core/linearEquationArithmetic.js`](../core/linearEquationArithmetic.js) manipule des sommes de termes de degré 0 ou 1 et de groupes multipliés par un facteur. Il réutilise les rationnels `BigInt` de `rationalArithmetic.js` pour développer, réduire, évaluer, calculer `A` et `B` et résoudre `Ax = B` exactement. Ces fonctions acceptent les mêmes objets rationnels pour toute expression affine structurée et pourront être réutilisées par un futur outil après analyse de la saisie.

Pour une solution cible `s` et un facteur extérieur fixé, [`linearEquationIndex.js`](../exercices/generators/linearEquationIndex.js) sépare les couples de coefficients, regroupés par différence `A`, des couples de constantes de gauche. Les couples qui donnent la même constante réduite `C` sont regroupés avec leur multiplicité, puis classés par résidu fractionnaire. La constante de droite est déterminée par `C + A × s`. Le premier groupe impose `A ≠ 0` et filtre le quotient brut. Un résidu détermine le dénominateur réduit de la constante de droite. Dans les résidus compatibles, des recherches dichotomiques et des cumuls pondérés sélectionnent les constantes dans les intervalles signés autorisés. Un éventuel zéro interdit est retiré avec toutes ses occurrences.

Chaque bande appartient à un facteur et une différence de coefficients. Son effectif est le produit du nombre de couples de coefficients par celui des couples de constantes compatibles. Les effectifs cumulés donnent une bijection entre les rangs contigus et les constructions admissibles. Dans la bande, le quotient et le reste du rang local retrouvent les deux couples. Les données de l’équation sont reconstruites seulement à ce moment. Les écritures initiales et les choix paramétriques distincts conservent leurs rangs, même s’ils produisent des membres réduits identiques.

La préparation valide chaque solution par existence d’une bande non vide, sans consommer d’aléa. Les structures communes par facteur et les index complets par solution sont construits lorsqu’ils sont nécessaires. Le cache des index est borné. Une éviction entraîne un nouveau calcul déterministe et laisse tous les rangs disponibles. `generate.countConstructions(famille, solution)` donne l’effectif indexé pour une solution admissible, ou zéro si elle est absente du catalogue. Une nouvelle famille s’ajoute en déclarant les rôles actifs et le constructeur du membre gauche dans `families`.

Par facteur, si `L` et `R` sont les tailles des domaines des coefficients gauche et droit, et `I` et `E` celles des constantes intérieure et extérieure, la construction commune examine `L×R` couples de coefficients et trie au plus `I×E` couples de constantes. L’index d’une solution examine chaque différence `A` distincte, réutilise les vues triées des constantes et compte par recherche dichotomique. Le stockage permanent porte sur ces deux catalogues partiels et les bandes en cache, sans produit cartésien entre les deux. Les recherches emploient des produits croisés sur entiers JavaScript seulement lorsqu’ils sont garantis exacts, et utilisent `BigInt` pour les bornes plus grandes.

[`linearEquationPresentation.js`](../exercices/generators/linearEquationPresentation.js) rend les étapes exactes produites par `linearEquationSteps`. Le style détaillé écrit les opérations communes sur les deux membres. Une division par une fraction est présentée comme une multiplication par son inverse. Le style synthétique regroupe directement les termes d’inconnue et les constantes. Les deux conservent le développement, la réduction et la simplification du quotient lorsque ces étapes apportent une information. Les lignes sont des équations séparées, avec les signes `=` alignés. Le lecteur progressif, la correction statique et les exports utilisent les mêmes lignes MathJax et concluent par l’ensemble des solutions, entre accolades et encadré par la fonction commune `boxedSolutionSet`, comme pour les équations produits nuls.

La première étape rappelle l’équation initiale. Un membre représenté par une constante nulle et un membre vide sont composés de la même façon avant la suppression des étapes visuellement identiques qui se suivent.

Avec `4x + 5 = 10`, le style détaillé affiche notamment `4x + 5 − 5 = 10 − 5`, puis `4x = 5`, puis la division des deux membres par 4. Le style synthétique affiche `4x = 10 − 5`, puis `4x = 5`. Les deux aboutissent à `x = 5/4`.

Le validateur exact existant compare la valeur du nombre seul ou du membre opposé à la lettre de l’énoncé. Il accepte `5/4`, `x = 5/4`, `5/4 = x`, `1,25` et `10/8` sans exigence de forme. Avec `requireIrreducible`, la vérification de forme réutilise `isExactFraction`. `0,6667` reste différent de `2/3`. Le QCM réemploie le constructeur commun. Il déduplique les valeurs réduites et privilégie des erreurs de regroupement, de développement, de division ou de signe. Des écarts d’une ou deux unités complètent les cas où plusieurs erreurs donnent la même valeur.

## Configuration DNB

La configuration commune aux deux séries utilise les formes `translation` et `scaling` chacune à 25 % et `affine` à 50 %. La pondération donne la moitié des tirages à la forme de la Q5, où deux opérations sont généralement utiles. Les profils `mental` et `written-easy` sont équiprobables. Les coefficients et constantes sont entiers. Les solutions entières vont de −8 à 9 dans une liste courte, complétée par des demis, un quart impropre et des tiers pour les deux familles qui comportent une division. La correction est synthétique. La liste indicative commune aux deux séries donne ces trois formes comme automatismes et l’épreuve se fait sans calculatrice dans la première partie. [Liste indicative 2026](https://www.education.gouv.fr/sites/default/files/2025-10/dnb-2026-liste-indicative-d-automatismes-susceptibles-d-tre-mobilis-s-lors-de-l-preuve-crite-de-math-matiques-s-ries-g-n-rale-et-professionnelle--442401.pdf) · [Modalités à compter de 2027](https://www.education.gouv.fr/bo/2026/Hebdo4/MENE2623228N)

| Banque | Questions fixes | Modèles aléatoires | Total |
|---|---:|---:|---:|
| Générale | 107 | 12 | 119 |
| Professionnelle | 46 | 11 | 57 |
| Deux profils réunis | 153 | 12 | 165 |

## Étude reproductible

La graine 2026 alimente un flux continu pour 10 000 questions du modèle DNB. Le contrôle résout chaque équation et vérifie l’unicité directement sur les données sérialisées. L’étude des sept familles hors configuration DNB couvre 2 100 tirages et des témoins des deux styles. La grille de test exerce aussi les cinq profils séparément.

| Diversité DNB | Préfixe de 16 | Index exhaustif |
|---|---:|---:|
| Constructions accessibles, en comptant les profils séparément | 1 598 | 10 934 |
| Équations initiales distinctes observées sur 10 000 tirages | 1 236 | 3 733 |
| Répétitions après la première occurrence | 87,64 % | 62,67 % |
| Fréquence maximale d’une équation | 48 | 46 |

Les 10 934 constructions indexées correspondent à 7 329 structures distinctes après déduplication entre profils. Les coefficients, facteurs, constantes et signes admissibles auparavant absents sont accessibles. Dans les 10 000 observations, la constante de droite `21` en translation posée facile est accessible mais n’a pas été tirée. Les familles, profils et solutions ont la même distribution qu’avant l’indexation.

| Témoin | Constructions paramétriques | Structures distinctes | Membres réduits distincts |
|---|---:|---:|---:|
| `affine`, solution 3 | 198 | 198 | 198 |
| `both-sides`, solution −2 | 2 308 | 1 752 | 1 752 |
| `factored`, solution 3 | 120 | 120 | 120 |
| `factored-both-sides`, solution 3 | 1 207 | 1 207 | 1 064 |
| `distributed-both-sides` entier, solution 2/3 | 1 404 | 1 404 | 155 |
| `distributed-both-sides` fractionnaire, solution 2/3 | 3 536 | 3 536 | 1 293 |

`tests/fixtures/equations-reference-exhaustive.json` provient de l’ancien parcours de l’audit exécuté sans plafond. Le test vérifie l’effectif et l’empreinte des membres originaux triés sur les six témoins et les six réglages DNB. Il parcourt tous les rangs et vérifie l’unicité exacte de la solution à chaque tirage.

## Performances de l’indexation

Pour les six réglages DNB sous Node, la préparation froide médiane passe de 26,8 ms avec le préfixe de seize à 9,3 ms avec l’index. Un catalogue exhaustif matérialisé prend 83,2 ms. Le tas JavaScript retenu après 10 000 tirages de données est respectivement de 1 008, 898 et 3 254 Kio. Ces tirages prennent 9,4, 37,0 et 12,6 ms. Dans Chromium, la génération de la première question du modèle passe de 26,8 ms avec le préfixe et 81,5 ms avec la matérialisation exhaustive à 10,7 ms avec l’index. Les 100 suivantes prennent environ 105 à 107 ms dans les trois cas.

Une configuration volontairement large de `distributed-both-sides` avec le profil calculatrice dépasse le milliard de constructions pour certaines solutions. La préparation froide de la fabrique prend 29 ms en médiane. Le premier index complet de la solution sondée `7/10` prend 2,89 s en médiane et le tas retenu atteint environ 114 Mio. Le catalogue matérialisé n’a pas été lancé pour cette taille. L’index reste exhaustif. Un futur usage interactif intensif de tels domaines pourrait justifier la préparation hors du fil de rendu ou le partage des catalogues partiels entre facteurs opposés dans les domaines symétriques.

### Cycle de vie des index

- La création de la fabrique vérifie la faisabilité des solutions et peut construire les structures communes de certains facteurs. Un tirage ou un appel à `countConstructions` construit l’index complet de la solution demandée si le cache ne le contient pas. Ce premier accès peut compléter les structures communes pour les facteurs qui restent à examiner.
- Chaque famille possède son propre cache d’index dans la fabrique. Il retient les quatre solutions les plus récemment utilisées pour `distributed-both-sides`, ou 32 au plus dans les autres familles. Un accès promeut son entrée. Une insertion à capacité atteinte évince la moins récemment utilisée. La nouvelle entrée est construite avant l’éviction et peut donc coexister temporairement avec les anciennes.
- Les structures communes déjà construites restent accessibles tant que la fabrique est référencée. Elles sont partagées entre les solutions de la famille. Par facteur, le cache conserve au plus 128 correspondances de résidus, avec éviction par ordre d’insertion. Le cache des vues triées évince les vues les moins récemment utilisées quand leur nombre total d’entrées dépasse six fois celui des constantes réduites distinctes du facteur. Ces bornes limitent des quantités d’objets et de références. L’empreinte en octets dépend des paramètres.
- Une nouvelle configuration crée une fabrique indépendante. Les index évincés et ceux d’une fabrique dont les références ont été abandonnées deviennent récupérables par le ramasse-miettes. Garder plusieurs fabriques actives additionne leurs coûts. Les questions déjà produites, y compris celles conservées pour les corrections, ne gardent pas leur fabrique en vie.
- Le registre DNB construit sa fabrique au premier tirage du modèle et la garde pendant la vie du module dans la page. Modifier les filtres de la banque ou créer une nouvelle série réutilise cette fabrique. Redémarrer une série repioche avec un nouveau tirage les modèles déjà sélectionnés et réutilise les mêmes caches. La configuration DNB utilise exclusivement les trois familles simples à coefficients entiers et les profils mental et posé facile. Elle ne construit aucune structure de la configuration rationnelle extrême. Les instances indépendantes partagent toutefois le même tas JavaScript lorsqu’elles coexistent dans une page.

Un contrôle ponctuel sous Node avec GC forcé sur la configuration extrême a trouvé environ 114 Mio de tas JavaScript supplémentaire après le premier tirage. Après six solutions distinctes, les mesures allaient de 114 à 133 Mio, avec environ 3,7 Mio supplémentaires dans les tampons `ArrayBuffer` comptabilisés séparément. La première solution, redemandée après éviction, a produit la même équation au même rang. Après abandon de la fabrique, une référence faible a confirmé sa collecte alors que huit questions générées restaient retenues. Le delta mesuré est revenu à environ 0,85 Mio de tas et à zéro pour les tampons. Il s’agit de relevés après GC, avec une seule fabrique, et non de maximas du processus ou de garanties sur le moment où le navigateur récupère la mémoire.

### Ajouter une famille

1. Donner un identifiant stable à la famille et déclarer ses rôles dans `families` (`factored`, `slope`, `inside`, `outside`, `rightSlope`). Fournir le constructeur du membre gauche dans la représentation affine existante.
2. Vérifier la décomposition en différence de coefficients `A`, constante réduite gauche `C` et constante droite `C + A × s`. Réutiliser les groupes par facteur, les conditions d’admissibilité et les cumuls. Si la forme d’un nouveau membre dépasse ces rôles, adapter explicitement la construction algébrique et le comptage avant de l’activer.
3. Vérifier la correspondance entre rangs et constructions sur des témoins indépendants de taille raisonnable. Contrôler l’unicité, la couverture des rôles et des signes, la reproductibilité et le coût mémoire et temporel. Un cache peut évincer une structure recalculable. Le nombre de rangs admissibles reste le même après éviction.
4. Ajouter les témoins MathJax aux branches de présentation et vérifier le lecteur, la correction progressive et les exports concernés. Un nouveau modèle DNB choisit explicitement les familles et leurs pondérations.

| Mesure | Effectifs |
|---|---|
| `translation` / `scaling` / `affine` | 2 485 / 2 490 / 5 025 |
| `mental` / `written-easy` | 5 029 / 4 971 |
| Positif / négatif / nul | 5 666 / 3 824 / 510 |
| Entier / décimal non entier / rationnel non décimal | 7 794 / 1 088 / 1 118 |

```powershell
node --test tests/linearEquation.test.mjs tests/dnbCustomPilots.test.mjs tests/differenceOfSquares.test.mjs
node tests/helpers/checkMathJaxConformity.mjs source --suite equations-lineaires --suite perso
node tests/helpers/checkMathJaxConformity.mjs browser --suite equations-lineaires --suite perso
node tests/helpers/checkMathJaxConformity.mjs pdf --suite equations-lineaires --seed 17 --seed 2026 --seed 98765
node --test tests/linearEquationTypographyBrowser.test.mjs tests/mathJaxTypographyBrowser.test.mjs
```

## Vérifications et périmètre

Les contrôles ciblés du générateur et du registre passent, dont le témoin SHA-256 des 10 000 tirages du lot 2A et les témoins des dix modèles antérieurs et des trois entraînements DNB. Les fichiers de sujets fixes sont conservés.

La suite Node complète après indexation compte 1 231 réussites sur 1 258 tests. Ses 27 échecs correspondent exactement, test par test, aux échecs historiques de `54c4ba5`.

Après indexation, la campagne MathJax compte 832 observations source, 5 469 observations Chromium à 320, 375 et 1 440 px et 54 PDF A4 sans écart. Elle couvre les sept variantes et le parcours de la banque personnalisée en Direct, QCM et Mixte, en Réponse et en Diaporama dans le lecteur. Les quatre tests typographiques historiques et le contrôle de l’alignement des équations passent. Les 27 PDF du témoin des équations ont sept questions en ordre, sans page vide. Des pages témoins du Sujet, de la Correction et des Archives ont été examinées visuellement. Les neuf exports de session du lecteur personnalisé avaient aussi été vérifiés avant l’indexation.

- Calcul exact dans `core/linearEquationArithmetic.js`.
- Génération, indexation, présentation et registre dans `exercices/generators/linearEquation.js`, `exercices/generators/linearEquationIndex.js`, `exercices/generators/linearEquationPresentation.js` et `exercices/generators/dnbCustomQuestionGenerators.js`.
- Vérifications dans `tests/linearEquation.test.mjs`, `tests/linearEquationTypographyBrowser.test.mjs`, `tests/dnbCustomPilots.test.mjs`, `tests/dnbCustomPilotsBrowser.test.mjs`, `tests/mathJaxTypographyBrowser.test.mjs` et `tests/fixtures/mathJaxCases.mjs`.
- Documentation dans ce guide et dans l’inventaire local de conformité.
