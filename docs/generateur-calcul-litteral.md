# Calcul littéral et banque personnalisée DNB — 2E.5

## Contrat

```js
import { createAlgebraExpressionGenerator } from '../exercices/generators/algebraExpression.js';
const build = createAlgebraExpressionGenerator({
  expressionTypes: ['double-expansion', 'sum-square'],
  expressionWeights: { 'double-expansion': 2 },
  calculationProfile: ['mental', 'written-easy'],
  taskType: 'expandAndReduce'
});
const data = build.drawData(random);
const question = build(otherRandom);
```

Les deux appels consomment des tirages distincts. Avec deux sources initialisées à la même graine,
`question.sourceData` reproduit exactement `data`. La source est une fonction uniforme sur [0,1[.
La préparation vérifie déterministement la faisabilité de chaque couple famille/profil et de chaque règle
explicitement demandée. Le registre diffère cette préparation au premier appel du modèle.
Aucun tirage à l’import, au filtrage ou à la configuration.

Les données JSON contiennent la source analysable `expression`, la famille `expressionType`, le profil,
la règle éventuelle, une réponse réduite `answer`, les triplets exacts `polynomial`,
`cancelled` (clés disparues), `lostVariables`, `intermediateDegree`, `resultDegree`, `constant` et `zero`.
L’arbre avec ses lexèmes reste interne. La construction de la question réutilise les étapes vérifiées du
[moteur](moteur-algebrique.md), puis la présentation commune et le mélange de `createGeneratedQuestion`.
L’ordre est mémorisé par le lecteur. Les seules décisions de mise en page interviennent après le tirage.

## Domaine des patrons

Pour une ou deux lettres, chaque ligne désigne une famille de constructions. X est une puissance de la première lettre,
Y une seconde lettre si elle est sélectionnée. Les binômes sont de la forme aX ± b ou aX ± bY.
Le générateur explore un domaine scolaire fini de patrons. Il ne couvre pas toutes les écritures
équivalentes d’un polynôme.

| expressionTypes | Construction | termCount admissible |
|---|---|---|
| simplification | Règles ci-dessous | 2, ou 3 pour X × a × X |
| sum | Deux multiples de X, avec constantes ou multiples de Y. À deux lettres et quatre termes, une constante et un multiple de Y | 2 à 6, minimum 3 à deux lettres |
| product | Produit explicite de monômes, exposants indépendants | 2 |
| parentheses | Multiple de X suivi d’un binôme entre parenthèses avec + ou − | 3 |
| numeric-distributivity | Scalaire non unité devant ou après une somme | 2 à 4 |
| literal-distributivity | Monôme de degré 1 devant ou après une somme | 2 à 4 |
| two-distributions | Somme ou différence de deux produits simples, binômes à coefficient directeur 1 | 4 |
| double-expansion | Deux binômes, méthode distribute même pour les conjugués | 4 |
| sum-square, difference-square | Carré d’un binôme | 2 |
| conjugate-product | Un même binôme décliné avec les deux signes | 2 |
| composite | Carré moins carré du premier terme ou distributivité moins monôme (3), annulation totale (4), facteur commun (5), simple moins double distributivité (6) | 3 à 6 |

`termCount` accepte un entier ou une liste, sans filtre par défaut. On compte les termes des sommes
sources, une fois pour chaque binôme indépendant. Les facteurs extérieurs et exposants ne s’ajoutent
pas au compte. Pour un produit isolé ou une simplification élémentaire, le compte conventionnel est 2,
y compris pour une puissance. Dans la construction à annulation totale, le dernier produit numérique
est écrit explicitement pour ne pas imposer une constante construite hors des bornes d’entrée.

`simplificationTypes` accepte une règle ou une liste. Par défaut toutes les règles compatibles sont
équiprobables. Une règle demandée explicitement mais impossible provoque une erreur.
Les douze noms sont `multiplication-notation`, `unit-coefficient`, `zero-coefficient`, `neutral-element`,
`literal-product`, `repeated-factor`, `like-terms`, `sign-simplification`, `power-product`,
`monomial-product`, `power-one`, `power-zero`. Le produit de deux lettres distinctes demande
deux variables. Les puissances combinent 2 avec 2 ou 3 dans les bornes choisies.
Pour x⁰ l’énoncé précise que x est non nul. La règle polynomiale historique reste inchangée.

### À partir de trois lettres

La limite précédente venait des deux arguments x et y des constructeurs. Le nouveau parcours
utilise la liste des lettres tirées et les répartit par groupes dans les monômes. Les groupes
sont équilibrés, avec des patrons supplémentaires pour des variables communes. Le moteur exact
et ses plafonds ne changent pas. Une famille ne fabrique pas artificiellement une lettre absente.

- Les produits simples de lettres comportent n facteurs ou n+2 avec deux scalaires, donc au plus 28
  pour les 26 lettres. Les produits de monômes peuvent partager une lettre et porter une puissance.
- Les sommes comptent de 3 à 6 termes avec un groupe répété. Le patron à trois lettres peut
  notamment employer ab, ac et bc. Les parenthèses utilisent deux groupes dont un répété.
- Les distributivités simples répartissent les lettres dans 2 à 4 termes et réservent
  une lettre au facteur extérieur littéral. Les deux distributivités utilisent trois groupes.
  La double distributivité utilise quatre groupes, avec réemploi de la première lettre pour n=3.
- Les identités emploient deux monômes. Les compositions proposent un carré moins un carré,
  deux distributions ou un produit de binômes moins un produit élémentaire (3, 4 ou 5 termes).
- Les plafonds de degré s’appliquent aux groupes et à leurs produits. Ainsi (a+b)(c+d) demande
  un degré source de 1 et intermédiaire de 2. Un produit de quatre lettres demande au moins 4
  en intermédiaire. Les règles à une lettre, telles que la puissance zéro isolée, ne sont pas
  disponibles à plusieurs lettres. Les patrons ne prétendent pas énumérer toutes les répartitions
  possibles des exposants.

## Réglages et incompatibilités

- `expressionTypes` vaut `['sum']`. Les poids de `expressionWeights` valent 1 par défaut, doivent être
  finis et strictement positifs et portent sur les seules familles sélectionnées. Un profil ou une famille
  répétés sont refusés. Les profils sélectionnés sont équiprobables au sein de chaque famille.
- `allowedVariables` vaut `['x']`. Choix sans remise de `variableCount` lettres latines minuscules
  distinctes, 1 par défaut. Le maximum technique est 26, l’analyseur reconnaissant les seules lettres
  latines a à z sans distinction de casse. Le nombre demandé est celui des lettres effectivement
  présentes avant calcul. Les clés des triplets donnent les lettres restantes après réduction.
  Les tableaux de lettres sont dédupliqués avant tirage. Une famille impossible est signalée.
- `maxDegree` vaut 2 et borne le degré des monômes sources dans les facteurs et les sommes avant multiplication.
  `maxIntermediateDegree` vaut 5 et borne le degré total des contributions développées avant regroupement.
  Ces deux plafonds entiers vont de 1 à 128. Le degré structurel est filtré aussi avant génération.
  `resultDegreeRange` vaut [0,128] et borne le degré après réduction, extrémités incluses.
  Ainsi (x+3)²−x² admet les plafonds 1 et 2 et donne un résultat de degré 1.
- `allowConstantResult` et `allowZeroResult` valent vrai. Une constante non nulle a le degré 0.
  Le zéro a pour degré JSON `null` et dépend seulement du second drapeau pour le filtre de degré final.
- `allowTrivialTerms` vaut vrai. Il contrôle les patrons explicites 0x, 1x, x+0, x×1, (−1)×x et
  les puissances 0 ou 1. Un coefficient 1 implicite reste autorisé.
- `allowTermCancellation` vaut vrai, `requireTermCancellation` faux. Interdire et imposer simultanément
  une annulation est impossible. L’exigence sélectionne les patrons avec opposition construite puis
  vérifie la disparition complète d’au moins une clé de monôme non nulle avant regroupement.
  Les coïncidences des autres patrons sont aussi contrôlées quand les annulations sont interdites.
  Un terme déjà nul ne compte pas. Un produit de conjugués traité directement par identité n’écrit
  aucun terme croisé. Sa suppression implicite ne compte donc pas. Le même produit traité par double
  distributivité expose deux contributions opposées. La disparition d’une variable se mesure sur les
  contributions non nulles, indépendamment de la perte du degré dominant.
- `cancellationProbability` est facultatif. Un nombre entre 0 et 1 donne la probabilité de la branche
  avec annulation imposée. L’autre branche interdit les annulations, y compris accidentelles.
  Chaque branche de poids positif doit être faisable. Ce réglage requiert les deux drapeaux
  d’annulation à leurs valeurs par défaut. Sans lui, le choix habituel des patrons reste en vigueur.
- `shuffleTerms` et `shuffleFactors` valent faux. Ils activent des inversions de l’ordre des sommes,
  des termes de binômes et des facteurs pour les patrons concernés, sans permutation libre de tous les
  termes. Les règles élémentaires et l’ordre des identités restent structurés.
- `taskType` vaut `simplify` pour la simplification seule, `reduce` pour les familles sans distribution
  (parenthèses comprises), `expandAndReduce` sinon. Les deux premières consignes imposent la réduction,
  `expand` impose le développement, `expandAndReduce` impose les deux. Le correcteur utilise
  `form: "equivalent"` et les options indépendantes `requireReduced`, `requireDeveloped`,
  `requireIrreducibleCoefficients` (dernière désactivée par défaut). Les exigences supplémentaires sont
  annoncées. Désactiver une exigence de la tâche est refusé. Pour le développement seul, la correction
  s’arrête après les produits et la propagation des signes si la forme est développée.
  Les réponses réduites restent recevables. Une simple réduction n’est pas proposée pour une famille
  nécessitant une distribution. Une expression qui satisfait déjà la tâche est écartée.
- `correctionStyle` vaut `detailed` ou `concise` (défaut détaillé), `showIdentityFormula` et
  `highlightTransformations` valent vrai. La chaîne unique alimente les scènes, la correction statique,
  les Archives et le corrigé imprimé. Les distracteurs utilisent des suppressions ou inversions de
  contributions, des confusions d’opérations, de puissance et d’identité. Les collisions sont éliminées par
  comparaison polynomiale puis complétées avec des valeurs simples, notamment pour les cas nuls.

## Nombres et coût

Bornes inclusives. `calculationProfile` accepte un profil ou une liste, avec `mental` par défaut.
`coefficientRange` et `constantRange` bornent les valeurs absolues par deux entiers positifs ou nuls,
respectivement [0,50] et [0,100] par défaut, en intersection avec le profil.
Les tirages ordinaires excluent zéro. Les éléments structurels des règles et les coefficients implicites
des patrons moniques sont fixes. `allowNegativeCoefficients` vaut vrai et pilote les signes libres et les
patrons d’opposition. Les soustractions intrinsèques des identités ne sont pas des signes libres.

| Profil | Coefficient | Constante | Dénominateur source | Produit, carré ou coefficient réduit | Dénominateur obtenu | Décimales source |
|---|---:|---:|---:|---:|---:|---:|
| mental | 5 | 10 | 4 | 50 | 16 | 1 |
| written-easy | 9 | 15 | 6 | 225 | 36 | 1 |
| written-intermediate | 12 | 25 | 12 | 625 | 144 | 2 |
| written-hard | 20 | 50 | 20 | 2500 | 400 | 2 |
| calculator | 50 | 100 | 50 | 10000 | 2500 | 3 |

`allowDecimalCoefficients` et `allowFractionalCoefficients` valent faux. L’ancien domaine du premier
coefficient était suivi de listes réduites aux seuls entiers. Chaque emplacement libre, constantes
comprises, accède désormais à son domaine entier, fractionnaire et/ou décimal. Les plages par défaut
partent de zéro pour admettre les valeurs strictement comprises entre zéro et un. Les coefficients
liés par une identité ou une opposition construite réutilisent exactement la même valeur.
Les fractions sont réduites, les décimales sont des développements finis exacts du domaine
rationnel de la colonne source. Une même valeur peut être disponible dans les deux notations. Les bornes de produits et de
sommes s’appliquent aux contributions calculées et aux coefficients regroupés, y compris au double produit.
Elles ne mesurent pas chaque addition mentale partielle. Par exemple 8² est exclu en mental. Les décimales
produites suivent la politique exacte de 2E.4. Les contraintes ne remplacent pas le jugement sur la durée.

Les grilles sont des produits cartésiens de listes de valeurs et de signes. La préparation cherche un témoin,
sans conserver de liste d’expressions. Le choix famille, profil puis règle précède le choix du patron.
Les patrons sont permutés puis les rangs de chaque grille sont parcourus sans remise par Fisher-Yates
paresseux jusqu’au premier candidat admissible. Il n’y a ni quota d’essais ni liste tronquée.
Sur les domaines entiers usuels, la loi reste uniforme sur les rangs valides du patron.
Les grandes cardinalités et les tirages non entiers utilisent des rangs BigInt en bases mixtes,
avec une décision par emplacement. Chaque combinaison peut être la première proposition.
Si une proposition échoue, une proposition complémentaire privilégie les valeurs de même dénominateur
réduit que le premier coefficient, puis le parcours sans remise reprend. L’index des dénominateurs
est construit à la demande. Ce choix favorise les dénominateurs compatibles et ne garantit pas
l’équiprobabilité des écritures. Il n’exclut aucun tuple admissible. Le pire cas reste une visite
complète de la grille, la table de permutation ne mémorisant que les rangs déplacés.

## Registre DNB

Les identifiants ci-dessous portent le préfixe `dnb.algebra-`. Tous utilisent x, des entiers, les profils
mental et posé facile à parts égales, les signes libres, la correction concise, les rappels et la couleur.
Les trois modèles communs ont une seule entrée chacun. Les autres relèvent uniquement du Général.

| Suffixe | Profils | Tâche et paramètres particuliers |
|---|---|---|
| simplification | G et P | Simplifier, dix règles hors exposant zéro et deux lettres distinctes, degrés 2 puis 4 |
| reduction | G et P | Réduire une somme de 3 ou 4 termes, ordre variable, degré au plus 2 |
| parentheses | G | Supprimer les parenthèses et réduire, trois termes |
| numeric-distributivity | G et P | Développer, facteur numérique et binôme |
| literal-distributivity | G | Développer, facteur littéral et binôme |
| double-expansion | G | Développer et réduire deux binômes par produits croisés |
| sum-square | G | Développer et réduire le carré d’une somme |
| difference-square | G | Développer et réduire le carré d’une différence |
| conjugate-product | G | Développer et réduire par différence de carrés |

Hors les deux premières lignes, les degrés sont bornés à 1 puis 2. Les résultats constants et nuls
restent possibles sur les patrons qui les produisent. La banque contient 107 fixes et 23 modèles en
Général (130), 46 et 14 en Professionnel (60), 153 et 23 ensemble (176).
Aucun ajout au catalogue des séries publiques. Les modèles se sélectionnent dans Calcul littéral.

## Ajustements après validation humaine

### Rendu et conventions

Les énoncés utilisent la même expression initiale, même si un rappel précède désormais le calcul.
Dans le lecteur, les retours se centrent sous la consigne. Les calculs occupent la colonne centrale
d’une grille ajustée à la ligne la plus large. Les rappels occupent séparément toute la largeur.
Le style est limité aux classes algébriques et à l’écran. La présentation des corrections garde le
rouge doux #FF8A80. Les calculs imprimés gardent leur alignement de lecture et les rappels les précèdent.

En progression, le lecteur remplace chaque scène. La grille seule ne pouvait connaître la largeur
des autres lignes. Le lecteur transmet donc la suite au rendu d’une étape isolée. Uniquement pour
une ligne de calcul littéral, une règle invisible est composée dans la même passe MathJax puis
retirée après mesure. Elle exclut les rappels. La largeur en em est plafonnée par le conteneur.
Un demi-pixel de réserve évite un repli dû à la conversion de largeur. La correction complète
et la correction statique utilisent directement la grille. Le coût supplémentaire de composition
en progression dépend du nombre de lignes.

L’audit 2B à 2D a retrouvé deux constructions directes de S= dans les présentations du premier
degré et des produits nuls. Seules les équations carrées construisaient déjà le cadre en TeX.
Les trois présentations utilisent désormais `boxedSolutionSet` de `linearEquationPresentation.js`.
La conclusion est unique pour les scènes, la correction statique et les exports. La section 3.3
d’AGENTS.md généralise cette convention aux générateurs d’équations futurs. Les questions fixes,
les étapes intermédiaires, les saisies et les propositions restent inchangées.

### Mesures avant et après

Les deux séries de mesures ci-dessous repartent de la graine 20261220 pour chaque modèle.
Le témoin reprend la configuration entière précédente sans `cancellationProbability`.
Il diffère donc légèrement du tableau historique plus bas, qui enchaînait les modèles sur un seul flux.
Chaque case repose sur 10 000 questions complètes.

| Propriété | Avant | Après |
|---|---:|---:|
| Réduction, constante non nulle | 53,46 % | 9,56 % |
| Réduction, zéro | 1,20 % | 0,23 % |
| Réduction, au moins une annulation | 55,61 % | 9,79 % |
| Parenthèses, annulation | 53,85 % | 14,54 % |
| Double distributivité, annulation | 50,71 % | 10,20 % |
| Double distributivité, conjugués | 50,32 % | 4,14 % |
| Double distributivité, trinôme | 49,29 % | 89,80 % |

Les taux de branche sont respectivement 0,102 (légère compensation des résultats nuls), 0,15 et 0,10.
La décision porte sur une annulation vérifiée. En double distributivité entière, le générateur
peut aussi construire (ax+b)(cx−d) avec ad=bc, par division entière exacte et contrôle du domaine de d.
Cela conserve notamment les facteurs proportionnels sans imposer a=c. La mesure des conjugués
compare les deux coefficients directeurs et l’opposition des constantes des facteurs d’origine.
Le comptage des trinômes vérifie trois clés non nulles. Les 30 000 QCM après ajustement ont
quatre polynômes distincts et une seule valeur correcte.

| Modèle | Mental | Posé facile | Sources | Polynômes | Durée totale en s avec contrôles |
|---|---:|---:|---:|---:|---:|
| reduction | 4973 | 5027 | 8488 | 1751 | 18.07 |
| parentheses | 4978 | 5022 | 2146 | 399 | 12.11 |
| double-expansion | 4984 | 5016 | 7962 | 6554 | 29.84 |

### Coût du générateur étendu

Profil calculatrice, graine 20261220, 1 000 appels par ligne. Les cinq premières lignes utilisent la
double distributivité, la dernière une somme à cinq termes. Les colonnes de temps excluent le
ramasse-miettes forcé. Le temps de tirage inclut les relevés de diversité. Les signatures neutralisent
le nom des lettres par ordre de rencontre. La variation de tas après préparation peut être négative
si des allocations de la ligne précédente sont libérées. Le RSS concerne tout le processus Node.

| Configuration | Préparation ms | ms/tirage | Variation tas Mio | RSS final Mio | Sources | Signatures |
|---|---:|---:|---:|---:|---:|---:|
| 1 lettre, entiers | 1.03 | 0.613 | -0.04 | 87.8 | 990 | 990 |
| 4 lettres, entiers | 12.67 | 0.774 | -0.31 | 90.6 | 1000 | 1000 |
| 1 lettre, fractions | 46.53 | 1.206 | 3.78 | 125.0 | 1000 | 1000 |
| 1 lettre, décimaux | 60.98 | 0.775 | -4.96 | 123.5 | 1000 | 1000 |
| 4 lettres, fractions | 46.27 | 0.976 | 0.66 | 124.0 | 1000 | 1000 |
| 4 lettres, fractions et annulation | 47.65 | 0.753 | -0.21 | 124.4 | 1000 | 1000 |

Ces mesures ne garantissent pas la latence des intersections de filtres très rares. L’indexation
élimine le stockage du produit cartésien, pas le coût éventuel de sa visite dans un cas défavorable.
Les configurations à 26 lettres sont un contrôle de capacité mathématique. La lisibilité mobile
a été qualifiée jusqu’à quatre lettres. Un monôme très long reste insécable.

### Vérifications ciblées

- Les dix suites Node ont donné 122 réussites, dont les 143 verdicts historiques, les neuf capacités
  DNB, les contrôles du lecteur progressif et les témoins mathématiques. Le banc de test de progression
  reconstituait le contexte de main.js sans fournir la fonction existante resolveForcedQcm. L’injection
  de la vraie dépendance a corrigé deux échecs du mode Mixte sans modifier le lecteur pour ce cas.
- Sur 128 tirages par entrée à partir de la graine 17, les six autres modèles et les trois générateurs
  d’équations conservent leurs empreintes de données, réponses, règles, choix et nombres d’appels.
  Le test du hachage intégral historique vérifie puis retire exclusivement les nouveaux cadres 2B et 2C
  avant de comparer au témoin antérieur. Les modèles DNB restent à une lettre et à coefficients entiers.
- Les contrôles mutualisés des cinq suites ont relevé 4 410 observations de sources, 9 180 en
  Chromium et 3 081 pour les PDF, sans anomalie finale. Les trois modes et les deux présentations
  sont couverts à 320, 375 et 1 440 px. Les vérifications géométriques mesurent les centres et
  les abscisses des égalités. Elles contrôlent également la bordure réelle des conclusions CHTML.
  L’inspection visuelle porte sur un échantillon de captures et de pages A4.
- Productions locales hors synchronisation dans
  `C:/Users/rolla/AppData/Local/Temp/lot-2E5-ajustements-20261220/`.
  Les captures `question-*` et `feedback-*` montrent notamment le calcul composé (10),
  le rappel d’identité (24) et les quatre lettres (35). Les captures `equation-*` montrent
  successivement les conclusions du premier degré, du produit nul, de l’ensemble vide et des
  racines exactes (38 à 41). Les 45 PDF portent les préfixes des cinq suites.
- Pour rejouer la mesure courante, utiliser `node --expose-gc tests/helpers/algebraAdjustmentCampaign.mjs`.
  Ajouter `--before` pour retrouver le témoin entier sans pondération.
  Les suites MathJax ciblées sont `perso`, `algebre`, `equations-lineaires`, `equations-produits-nuls`
  et `equations-carrees`. Les productions historiques ci-dessous restent les témoins du premier passage.

### Fichiers des ajustements

- Présentation et progression dans `exercices/algebraPresentation.js`,
  `core/progressiveCorrectionPlayer.js` et `core/stepCorrectionRenderer.js`.
- Sous `exercices/generators/`, génération et registre dans `algebraExpression.js` et
  `dnbCustomQuestionGenerators.js`, cadres dans `linearEquationPresentation.js`,
  `zeroProductEquationPresentation.js` et `squareEquationPresentation.js`.
- Sous `tests/`, contrôles dans `algebraExpression.test.mjs`, `algebraExpressionBrowser.test.mjs`,
  `progressiveCorrections.test.mjs`, `fixtures/algebraTransformations.mjs`,
  `fixtures/mathJaxCases.mjs` et `helpers/algebraAdjustmentCampaign.mjs`.
- Convention et documentation dans `AGENTS.md`, `tests/README.md`, la présente fiche,
  `docs/moteur-algebrique.md` et les trois fiches `docs/generateur-equations-*.md`.

Les contrôles de présentation complémentaires ont aussi produit les seize PDF 2E.4 des huit
combinaisons de présentation. Aucun commit ni publication. Les modifications antérieures de
2E.5 restent dans le répertoire de travail sur main, à partir de b0a2391.

## Qualification initiale du 20 décembre 2026

Les chiffres, les indices et les commandes de cette section décrivent le premier passage avant ajustements.
Les indices DNB de la fixture étendue vont désormais de 38 à 46.

### Campagne de tirages

`node --expose-gc tests/helpers/algebraCampaign.mjs`, graine 20261220, générateur congruentiel des tests.
Une première question par entrée mesure le coût à froid (préparation différée comprise), puis
10 000 questions complètes par modèle. Les mesures de génération excluent les assertions externes
et incluent le rendu HTML, le QCM et les vérifications internes. Chaque modèle a donné 10 000 fois
sa famille et aucun autre type. Les 90 000 références et les quatre valeurs de chaque QCM ont été
réanalysées et comparées exactement. Aucune collision, aucune bonne réponse absente ou incorrecte.

| Modèle | Mental | Posé facile | Signe − | Annulation | Sources distinctes | Résultats distincts | Répétitions immédiates | Froid ms | ms/question |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| simplification | 5025 | 4975 | 2218 | 231 | 261 | 90 | 604 | 53.00 | 0.694 |
| reduction | 4986 | 5014 | 8707 | 5485 | 7396 | 1493 | 0 | 3.78 | 1.830 |
| parentheses | 5035 | 4965 | 10000 | 5365 | 1863 | 401 | 23 | 3.76 | 1.664 |
| numeric-distributivity | 4893 | 5107 | 7527 | 0 | 3260 | 2828 | 6 | 4.93 | 1.001 |
| literal-distributivity | 4959 | 5041 | 7542 | 0 | 3502 | 2968 | 2 | 2.31 | 0.875 |
| double-expansion | 5030 | 4970 | 8759 | 5080 | 4630 | 4155 | 32 | 3.15 | 1.168 |
| sum-square | 5016 | 4984 | 0 | 0 | 131 | 131 | 140 | 6.07 | 0.923 |
| difference-square | 4956 | 5044 | 10000 | 0 | 131 | 131 | 135 | 2.02 | 1.007 |
| conjugate-product | 4942 | 5058 | 10000 | 0 | 135 | 135 | 120 | 2.29 | 0.886 |

Le signe − mesure les expressions comportant au moins un signe négatif ou soustractif, y compris les
différences imposées par l’identité. Le complément à 10 000 du nombre de sources distinctes donne
toutes les répétitions après première apparition. Les résultats distincts sont des polynômes canoniques,
donc insensibles à l’ordre des termes. Deux tâches différentes peuvent cependant produire un même résultat.
Les dix règles de simplification comptent chacune entre 932 et 1 051 occurrences.

| Modèle | Nul | Degré 0 | Degré 1 | Degré 2 | Degré 4 |
|---|---:|---:|---:|---:|---:|
| simplification | 1270 | 0 | 4965 | 2714 | 1051 |
| reduction | 114 | 5290 | 2310 | 2286 | 0 |
| parentheses | 0 | 5365 | 4635 | 0 | 0 |
| numeric-distributivity | 0 | 0 | 10000 | 0 | 0 |
| literal-distributivity | 0 | 0 | 0 | 10000 | 0 |
| double-expansion | 0 | 0 | 0 | 10000 | 0 |
| sum-square | 0 | 0 | 0 | 10000 | 0 |
| difference-square | 0 | 0 | 0 | 10000 | 0 |
| conjugate-product | 0 | 0 | 0 | 10000 | 0 |

Les patrons à opposition construite et les autres patrons ont le même poids au sein d’un compte
et d’un degré. Cela explique la fréquence élevée de résultats constants en réduction et en suppression
de parenthèses. En double distributivité, les conjugués sont alors travaillés par les quatre produits.
À valider avec l’enseignant, ainsi que les répétitions en simplification, la place de x⁴ et la taille
des carrés du profil posé facile. Les trois identités ont un domaine plus étroit dû à la lettre unique,
aux entiers et aux bornes de calcul. Aucune troncature de liste.

### Configurations larges

Profil calculatrice, deux lettres parmi six, coefficients rationnels et décimaux activés, permutations,
degrés 3 puis 6, 1 000 appels à `drawData` par ligne. Le tas est mesuré après collecte, ensembles des
sources et des résultats compris. Une différence négative traduit une libération d’objets antérieurs.
Le plus grand RSS relevé après un modèle DNB était de 127.5 Mio pour le processus Node entier.
Ces mesures ponctuelles ne sont pas un maximum garanti. Des contrôles Chromium s’exécutaient en parallèle.

| Famille | Préparation ms | ms/tirage | Différence de tas en octets | Sources | Polynômes avec lettres |
|---|---:|---:|---:|---:|---:|
| double-expansion | 68.98 | 1.453 | 1499664 | 1000 | 1000 |
| composite | 41.71 | 1.474 | 255336 | 1000 | 800 |
| sum | 44.05 | 0.740 | -387352 | 1000 | 936 |

### Contrôles de non-régression et rendu

- Node 24.24.0, neuf fichiers ciblés, 128 réussites, aucun échec et le TODO antérieur du lot 2F.
  Les 143 verdicts historiques sont inchangés. Empreinte SHA-256 des 14 anciens modèles sur les graines
  17, 2026 et 98765, questions et nombre d’appels compris, relevée sur b0a2391 et rejouée à l’identique
  dans `tests/algebraExpression.test.mjs`. Les empreintes antérieures des dix premiers et des séries
  fixes sont conservées. Les neuf carrés sur [1,3]² sont confrontés à la formule entière indépendante.
- Un contrôle complémentaire de 1 440 générations a croisé les 12 familles, les cinq profils,
  une et deux variables et les deux écritures non entières activées, graine 843.
- Sept tests du véritable lecteur personnalisé ont vérifié le panneau, les trois modes de saisie,
  Réponse et Diaporama, l’historique, les scores, les touches, les corrections, Recommencer,
  Nouvelle série et les neuf PDF A4 (sujets, corrigés, Archives). Les questions, l’ordre des choix,
  la présence des identités et des zones de réponse et la numérotation sont contrôlés.
- Six tests Chromium de typographie et de transformations, dont les 32 variantes génériques et
  les neuf modèles. Les témoins physiques historiques T1 et 2A conservent leurs listes d’origine.
  Contrôle des chaînes, retours, couleurs et lignes de base à 320, 375 et 1 440 px et dans les deux
  versions corrigées à largeur imprimable. La sonde de test utilise le vrai lecteur sans publier de série.
- Conformité mutualisée des suites `perso` et `algebre`, 2 234 observations de sources pour les trois
  graines, 4 911 observations Chromium et 1 854 observations dans 18 exports pour la graine 17.
  Zéro anomalie finale. Le premier contrôle sur mobile a révélé un débordement des calculs génériques,
  puis des consignes et propositions. Le style local reprend les tailles DNB et les groupes MathJax
  repliables. Aucun changement du moteur d’export.
- Inspection visuelle par sondage sur les captures 320, 375 et 1 440 px et des pages PDF.
  Les captures de correction de la sonde en Réponse montrent le statut « Réponse non saisie ».
  Le parcours Diaporama vérifie séparément l’absence d’évaluation. La relecture pédagogique et
  l’inspection humaine des documents imprimés restent à faire.

### Reproduction

Configurer Playwright et Chromium selon [tests/README.md](../tests/README.md), puis définir
`ALGEBRA_OUTPUT` et `DNB_CUSTOM_PDF_OUTPUT` sur un dossier local hors synchronisation.
Les productions locales se trouvent sous `C:/Users/rolla/AppData/Local/Temp/lot-2E5-20261220/`.
Les fichiers `lecteur-LARGEUR-INDEX.png` portent les indices 1, 6, 10 et 23 pour les variantes
et 32 à 40 pour les neuf entrées du registre, dans l’ordre du tableau. Les PDF `pilotes-*`
viennent de l’écran de création DNB, les fichiers `algebre-17-*` et `perso-17-*` de la sonde.

```powershell
node --test --test-concurrency=2 tests/algebraValidator.test.mjs tests/algebraExact.test.mjs tests/algebraForm.test.mjs tests/algebraTransformations.test.mjs tests/algebraExpression.test.mjs tests/dnbGenerator.test.mjs tests/dnbGeneratorModels.test.mjs tests/dnbCustomPilots.test.mjs tests/mathJaxConformity.test.mjs
node --test tests/dnbCustomPilotsBrowser.test.mjs
node --test --test-concurrency=1 tests/mathJaxTypographyBrowser.test.mjs tests/algebraExpressionBrowser.test.mjs tests/algebraTransformationsBrowser.test.mjs
node tests/helpers/checkMathJaxConformity.mjs source --suite perso --suite algebre
node tests/helpers/checkMathJaxConformity.mjs browser --suite algebre --suite perso --seed 17 --output $env:ALGEBRA_OUTPUT
node tests/helpers/checkMathJaxConformity.mjs pdf --suite algebre --suite perso --output $env:ALGEBRA_OUTPUT --save-pdfs
node --expose-gc tests/helpers/algebraCampaign.mjs
```
