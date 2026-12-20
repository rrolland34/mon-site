# Équations se ramenant à un carré · lot 2D

`createSquareEquationGenerator(options)` dans `exercices/generators/squareEquation.js` renvoie une fonction de `random` (valeurs dans [0,1[). Sa méthode `drawData(random)` renvoie les données sérialisées, sans présentation ni mélange des choix. Pour comparer des configurations, utiliser le même flux de graines avec cette méthode. La production de questions complètes consomme aussi des tirages pour les permutations et le QCM.

## Paramètres et conventions

On isole le carré dans **a(bx+c)²+d=e**, avec k=(e−d)/a. Le générateur choisit k et en déduit e. Les lettres a et b désignent ici les coefficients extérieur et intérieur.

| equationTypes | Forme |
|---|---|
| simple-square (défaut) | x²=k |
| scaled-square | ax²=e |
| shifted-square | ax²+d=e |
| translated-square | (x+c)²=k |
| affine-square | (bx+c)²=k |
| general-square | a(bx+c)²+d=e |

- `equationTypes` et `radicandTypes` acceptent un nom, une liste ou `all`. Pour les radicandes, `all` (défaut) choisit parmi les catégories réalisables de chaque famille. Toute famille demandée et toute catégorie explicitement sélectionnée doivent être réalisables ensemble. `familyWeights` et `radicandWeights` sont facultatifs, avec un poids entier positif par clé sélectionnée. Sans poids, chaque choix du niveau est équiprobable.
- Les catégories entières positives sont `perfect-square`, `square-free` et `simplifiable` selon que √k est entier, vaut √d ou vaut m√d avec m>1 et d>1 sans facteur carré. Pour k positif non entier réduit, `rational-square` indique une racine rationnelle et `rational-surd` une racine v√d irrationnelle. Les catégories `negative` et `zero` couvrent tous les k négatifs et nuls.
- `coefficientRange` vaut [0,C], `factorRange` reprend ce réglage pour b, `constantRange` vaut [0,T] pour c et d. Les bornes inclusives portent sur les valeurs absolues des termes libres. Les coefficients multiplicatifs restent non nuls. `allowTrivialTerms` (faux) permet 1 comme coefficient explicite et 0 comme décalage. Ils disparaissent au rendu. Les valeurs structurelles implicites restent fixes.
- `allowNegativeCoefficients`, `allowDecimalCoefficients` et `allowFractionalCoefficients` valent faux. Le signe concerne les paramètres libres, e peut être négatif. Les permissions d’écriture décimale ou fractionnaire s’appliquent aussi à e. Les fractions incluent les décimaux et le rendu décimal est prioritaire lorsqu’il est autorisé et exact.
- `radicandRange` vaut [−L²,L²]. `allowedRadicands` (absent) remplace le vocabulaire par une liste de 1 à 4 096 valeurs, chacune accessible dans au moins une famille. Les bornes et les listes acceptent entiers, décimaux et chaînes comme `"9/16"`. Les valeurs libres proviennent du vocabulaire fini du lot 2B (entiers, fractions usuelles et bornes), complété pour k par 9/16, 9/4, 4/9 et 8/9. Une plage ne représente donc pas tous les rationnels de l’intervalle.
- `solutionRange` vaut [−L,L]. `allowIntegerSolutions` et `allowIrrationalSolutions` valent vrai. `allowDecimalSolutions`, `allowNonTerminatingFractionSolutions`, `allowSingleSolution` et `allowNoSolution` valent faux. Chaque solution finale doit être autorisée. Une solution unique reste soumise à ces conditions. `requiredSolutionKinds` (liste vide) impose la présence de chaque nature indiquée parmi `integer`, `decimal` (non entier), `non-terminating` et `irrational`. Pour deux décimaux non entiers, désactiver entiers, irrationnels et fractions non décimales puis activer les décimaux. Pour au moins une fraction non décimale, l’autoriser et l’exiger dans cette liste.
- `allowedVariables` vaut `['x']` (lettres minuscules latines). `shuffleMembers` et `shuffleTerms` valent faux. `correctionStyle` vaut `detailed` (opérations de translation et quotients intermédiaires) ou `concise`. `simplifyRadicals` vaut vrai. Les racines rationnelles sont toujours calculées. Les branches restent simultanées, superposées sur petit écran. Les étapes alimentent aussi la correction complète et l’impression.
- `requireSimplifiedRadicals` et `requireIrreducible` valent faux. Ces contraintes concernent uniquement la saisie. Pour montrer le résultat demandé en validation stricte, associer la simplification du corrigé à l’exigence correspondante.

## Profils numériques

`calculationProfile` reprend les plafonds du lot 2B. Le carré de L borne les modules de k, ak et e. D borne les dénominateurs des coefficients, de k, ak et e. Les composantes rationnelles de chaque solution sont limitées en module à L et en dénominateur à H, même si leurs contributions se compensent. La valeur réelle est aussi bornée par L. Les bornes utilisateur s’intersectent avec ces limites. Un domaine vide provoque une RangeError.

| Profil | C | T | L | D | H | Décimales |
|---|---:|---:|---:|---:|---:|---:|
| mental | 6 | 36 | 10 | 12 | 6 | 1 |
| written-easy (défaut) | 9 | 60 | 15 | 24 | 9 | 2 |
| written-intermediate | 12 | 100 | 20 | 48 | 12 | 2 |
| written-hard | 16 | 160 | 30 | 100 | 18 | 2 |
| calculator | 20 | 250 | 40 | 200 | 25 | 2 |

## Calcul exact et saisie

Dans les deux styles, après isolation du carré, le corrigé montre les deux racines avant de les évaluer pour tout carré parfait strictement positif, y compris rationnel. Ainsi, pour x² = 64, on lit x = √64 ou x = −√64, puis x = 8 ou x = −8. Une racine laissée telle quelle apparaît sur une seule ligne de résolution. La conclusion encadre l’ensemble des solutions avec `boxedSolutionSet`, partagé avec le premier degré et les produits nuls.

L’aide à la saisie conserve « Séparer les solutions par un point-virgule. ». La syntaxe `sqrt(...)` reste acceptée sans être affichée dans cette aide.

Les six familles utilisent la consigne « Résoudre l’équation. ». Le clavier partagé du lecteur propose les touches √ et point-virgule en réponse directe. La touche √ insère `√()` ou entoure la sélection, puis place le curseur avant la parenthèse fermante. Pour une équation sans solution, l’aide propose « aucune solution », le QCM affiche « Aucune solution » et le corrigé se termine par la conclusion encadrée `S = ∅`.

`core/quadraticSurdArithmetic.js` représente u+v√d par deux rationnels réduits et un entier positif sans facteur carré. Un rationnel a v=0 et d=1. Pour √(n/m), on extrait les carrés de nm puis on divise par m. Le produit nm après réduction est limité à 100 000 000. La sérialisation donne une chaîne exacte avec dénominateur commun. La comparaison contrôle les signes avant élévation au carré. La division utilise le conjugué. Des corps quadratiques différents ne se combinent que pour les produits et quotients de radicaux purs. Une somme comme √2+√3 est refusée dès cette étape, même si une opération ultérieure pouvait la simplifier.

`core/surdSetAnswerRule.js` reprend les séparateurs du lot 2C. Exemples valides dans le contexte approprié : `-sqrt(8);sqrt(8)`, `x=2√2 ou x=-2√2`, `S={(-3-√7)/2;(-3+√7)/2}`, `∅`, `S=∅`, `aucune solution`, `pas de solution`. L’ordre et les répétitions sont sans effet. Une saisie vide reste invalide.

Employer +, −, *, ×, /, les parenthèses et la virgule ou le point décimal. La juxtaposition est permise devant une racine. Écrire `(1/2)√2` ou `√2/2` pour éviter `1/2√2`. Parenthéser les quotients successifs. Les deux signes de ± doivent être explicités séparément. Chaque radical strict doit porter sur un entier sans facteur carré supérieur à 1. Chaque quotient strict est contrôlé avant division, sur le PGCD des coefficients du numérateur ramenés au même dénominateur et du diviseur entier. Limites de 1 024 caractères, 12 éléments, 64 jetons par expression et 18 caractères par littéral numérique.

## Exemples hors DNB

```js
createSquareEquationGenerator({
  equationTypes: 'affine-square', coefficientRange: [2,2],
  constantRange: [3,3], allowedRadicands: [7], requireSimplifiedRadicals: true
});
createSquareEquationGenerator({
  equationTypes: ['translated-square','general-square'],
  allowNegativeCoefficients: true, allowSingleSolution: true, allowNoSolution: true,
  allowDecimalSolutions: true, allowNonTerminatingFractionSolutions: true,
  allowedRadicands: [-7,0,9,72], correctionStyle: 'concise'
});
```

## Banque et coût

`dnb.square-equation` complète Calcul littéral, Résolution d’une équation, en Générale uniquement. Le modèle garde x²=k, sans permutation, avec correction concise et radicaux laissés sous la racine. Deux profils équiprobables couvrent respectivement les entiers de 1 à 100 et de 1 à 144. Les poids sont 2, 1, 1 pour les carrés parfaits, les entiers sans facteur carré et les autres non-carrés. Les options `allowSingleSolution` et `allowNoSolution` valent toutes deux `false` dans cette configuration.

Sur 10 000 appels de drawData, graine 2026, 4 971 tirages mentaux et 5 029 posés faciles ont donné 4 990 carrés parfaits, 2 511 sans facteur carré et 2 499 simplifiables. Les 144 équations ont été rencontrées. Le petit domaine général testé couvre ses 32 constructions. Le tirage choisit successivement famille, catégorie, k puis couples (a,d) et (b,c) indépendants. Après 128 essais infructueux sur un couple, un index compact de tous les rangs admissibles permet le choix uniforme. Le seuil ne supprime aucune construction. Un filtre très restrictif peut imposer un parcours complet de chaque domaine de couples.

Mesure indicative locale avec `node --expose-gc --test tests/squareEquation.test.mjs`, hors rendu. Préparation et 10 000 tirages en 6,5 ms et 246 ms pour le DNB, 25 ms et 266 ms pour les six familles en profil calculatrice avec coefficients rationnels signés et k entre −100 et 150. Variations du tas après collecte d’environ 0,12 et 1,63 Mo, sensibles aux caches et à la charge de la machine.

Une seconde campagne, avec la même graine et 10 000 questions complètes du modèle DNB, obtient 4 934 tirages mentaux et 5 066 posés faciles. Les catégories comptent respectivement 5 101, 2 463 et 2 436 tirages. Les 100 et 144 valeurs possibles par profil sont toutes représentées. Les quatre ensembles de chaque QCM ont été comparés après normalisation exacte et les racines remises au carré. Le mélange des choix explique que le flux diffère de la campagne limitée aux données.
