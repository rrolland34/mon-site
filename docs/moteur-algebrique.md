# Moteur algébrique — calcul exact, formes et transformations (2E.5)

Le point d’entrée reste [algebraValidator.js](../core/validators/algebraValidator.js).
Le correcteur appelle `validateAlgebra` avec une saisie, une ou plusieurs références,
une forme et éventuellement une tolérance. Le résultat conserve les propriétés
`valid` et `errorCode`. Une référence invalide est ignorée. La saisie est
convertie une fois avant le parcours des références.

## Arbre syntaxique public

`parseAlgebraExpression(input)` analyse la syntaxe et peut lever une exception.
Il laisse le contrôle du domaine polynomial à `astToExactPolynomial`. Cette séparation
permet aux validateurs d’aires et de calculs numériques de parcourir le même
arbre avec leurs propres règles. Une division par zéro est syntaxiquement
analysable mais sa conversion en polynôme échoue.

| Type | Propriétés |
|---|---|
| number | value de type Number, lexeme de type chaîne non énumérable |
| variable | name, lettre latine en minuscule |
| parentheses | expression |
| unaryPlus, unaryMinus | operand |
| add, subtract | left, right |
| multiply, divide | left, right, implicit (toujours faux pour divide) |
| power | base, exponent |

Le lexème conserve les chiffres, les zéros et le séparateur initial (point,
virgule ou `{,}`) après retrait des espaces et normalisation des commandes
reconnues. Le signe est un nœud distinct. Par exemple, `−02,50x` contient
un nombre de valeur 2,5 et de lexème `02,50`. Le lexème est en lecture seule.
Une copie JSON ou par décomposition d’objet perd cette métadonnée.
La conversion refuse tout nœud numérique sans lexème, même entier. Après
arrondi, un entier apparent peut provenir de `1.00000000000000001`. Pour un
arbre manuel, fournir le lexème décimal non signé et sa valeur Number cohérente.
Pour archiver un arbre, conserver la source et la réanalyser. Le lexème est
la seule source des chiffres du coefficient. Un argument JavaScript de type
Number est admis en calcul exact uniquement pour les entiers sûrs. Fournir
les autres nombres sous forme de chaînes décimales. L’analyse conserve
l’évaluation numérique historique des Number et marque les arbres issus
d’arguments potentiellement arrondis pour empêcher leur conversion exacte.

Les puissances sont associées à droite et prioritaires sur le signe unaire.
Les produits explicites, implicites et quotients sont associés à gauche
au même niveau. Ainsi `1/2x` désigne `(1/2)x`. Les formes `.5`, `2.`,
les exposants Unicode de ⁰ à ⁹, les fractions TeX simples et les parenthèses sont conservés.
La normalisation de U+2212 est partagée avec le correcteur. Les espaces TeX
`\,` sont supprimés avant lecture des virgules décimales.

## Représentations et fonctions publiques

- `astToExactPolynomial(ast)` produit une Map. La clé vide désigne la constante,
  les autres clés trient les lettres et cumulent les exposants. Ainsi `yx` et
  `xy` donnent `x^1*y^1`. Chaque valeur est un couple
  `{ numerator: bigint, denominator: bigint }` irréductible à dénominateur
  positif. Le zéro rationnel se réduit à 0/1 et disparaît de la Map. Le
  polynôme nul est la Map vide, y compris pour un exposant calculé nul.
- `serializeExactPolynomial(map)` renvoie des triplets de chaînes triés par
  clé. Par exemple `JSON.stringify` donne `[["","-1","2"],["x^1","2","3"]]`
  pour `2x/3-0,5`. Les BigInt ne passent jamais par Number dans ce format.
- `astToPolynomial(ast)` projette le même calcul vers la Map historique de
  Number, avec la clé constante pour le littéral zéro. Les grands entiers et
  fractions peuvent y être arrondis. Cette vue ne sert à aucun verdict.
- `areAlgebraExpressionsSymbolicallyEquivalent(a,b)` et `validateAlgebra`
  comparent les clés et les deux entiers de chaque coefficient. L’option
  historique `tolerance` reste transmissible et sans effet sur ces verdicts.
  `evaluateAlgebraAst` et la comparaison numérique historique restent distincts.

Les opérations restent internes au validateur. Le lecteur `readExactDecimal`
reçoit un point et des chiffres des deux côtés si nécessaire, après retrait
des zéros superflus. Dans `rationalArithmetic.js`, `addRational` réduit déjà
la somme. Chaque produit de `multiplyRational` est explicitement réduit avant
contrôle et accumulation. L’inversion préserve la réduction et normalise le
signe. Un quotient exige un dénominateur devenu constant non nul, même si
le numérateur est nul. Ainsi `x/(x-x+2)` est admis et `x²/x` refusé.
L’exposant est converti en Number seulement après vérification de son
intégralité et de ses bornes. Le contrôle de forme continue à parcourir
l’arbre. Les tests de PGCD et de carrés entiers utilisent désormais BigInt,
sans extension aux carrés fractionnaires.

## Plafonds techniques

Ces plafonds sont indépendants des réglages de difficulté des générateurs.
Ils s’appliquent séparément à la saisie et à chaque référence.

| Contrôle | Plafond inclus | Justification |
|---|---:|---|
| Entrée brute | 4 096 unités UTF-16 | Même ordre de grandeur que calculationExpressionValidator, avant les remplacements |
| Jetons | 2 048 | Permet 1 024 opérandes séparés par des opérateurs et borne les allocations pour les produits implicites |
| Profondeur | 128 arêtes depuis la racine | Même profondeur que le validateur de calcul, contrôlée pendant la descente puis sur les chaînes construites par boucle |
| Exposant | 128 par puissance et par lettre d’un monôme | Permet les hauts degrés scolaires et bloque aussi le cumul par produits et puissances imbriquées |
| Monômes | 512 clés par polynôme intermédiaire | Permet les 165 termes de (a+b+c+d)^8 et borne la mémoire avant même les annulations |
| Travail | 20 000 unités par conversion | Permet les 496 termes de (x+y+z)^30 mais refuse deux tels développements dans une même expression |
| Numérateur absolu et dénominateur | 2¹⁰²³ − 1 chacun | Jusqu’à 308 chiffres, conversion finie pour la projection historique et taille bornée avant chaque opération |
| Travail rationnel | 80 000 unités par conversion | Pénalise les opérations répétées sur de grands entiers tout en laissant passer le budget polynomial usuel |

Une addition ou multiplication de coefficients coûte le produit des tailles
de ses opérandes, mesurées en blocs de 64 bits sur le plus grand des deux
entiers en valeur absolue. Un couple de monômes entraîne au plus un produit
et une accumulation. Avec des coefficients sur 64 bits, même 20 000 couples
restent sous le budget. Les produits bruts sont bornés à 2 046 bits et les
sommes croisées à 2 047 avant réduction. Pour la lecture initiale, le lecteur
décimal partagé accepte 1 024 caractères après normalisation, dont au plus
1 022 décimales ici. Les dépassements sont contrôlés même quand une opération
ultérieure annulerait le résultat. Les limites de Number à l’analyse restent
nécessaires pour les consommateurs de `value`.

Chaque visite d’un nœud et chaque itération de puissance coûtent une unité.
Une addition coûte la somme des tailles des deux opérandes, une mise à
l’échelle coûte la taille du polynôme et un produit coûte le nombre de
couples de monômes. La soustraction inclut le changement de signe.
La dépense est contrôlée avant les boucles. Il s’agit d’un budget de calcul,
sans garantie de durée en millisecondes. Les contrôles de forme peuvent
lancer des conversions distinctes. Pour la réduction, les clés déjà obtenues
sont réutilisées dans une WeakMap locale à la validation.

## Verdicts et limites

- Le point ou la virgule sans chiffre, les séparateurs répétés, les nombres
  non finis et les littéraux non nuls convertis en zéro sont refusés.
- Les dénominateurs nuls, y compris après annulation, et la puissance zéro
  du polynôme nul sont refusés. La convention polynomiale x^0 = 1 demeure.
- Les dépassements lèvent une erreur interne contrôlée. La comparaison
  symbolique renvoie faux. Le validateur renvoie INVALID_ALGEBRA_EXPRESSION
  pour une saisie impossible à analyser ou convertir. Cela inclut les
  quotients littéraux et les exposants hors domaine auparavant classés
  WRONG_ALGEBRA_VALUE. Un polynôme valide différent garde ce dernier code.
- Les six formes equivalent, developed, reduced, developedAndReduced,
  factorized et fullyFactorized conservent leurs critères. Les écritures
  x*x, les facteurs neutres, les termes nuls et les fractions relèvent des nouvelles exigences optionnelles. Les
  factorisations artificielles restent à traiter ultérieurement.
- Le chemin polynomial ne comporte aucun seuil de suppression ni tolérance.
  Les expressions `1/3` et `0,333333333` donnent des coefficients distincts.
- Les racines, les fractions rationnelles générales et une syntaxe de fonctions
  restent hors du domaine. Une suite de lettres représente un produit.

## Comparaison numérique historique

La recherche des références au commit d304dc6 trouve uniquement la déclaration
de `areAlgebraExpressionsEquivalent`. Cette fonction publique reste disponible.
Elle teste huit valeurs de x (−5, −3, −1, 0, 1, 2, 4, 7) avec y = x+2,
a = x−1 et b = 2x+1. Une variable manquante provoque un refus. Les paires
non finies sont ignorées et au moins une paire finie doit désormais être
comparée. Les corrélations peuvent faire accepter y et x+2. Des polynômes
différents peuvent aussi coïncider en tous les points testés.
Aucun chemin de validation symbolique ne se replie sur cet échantillonnage.

## Vérification ciblée

```powershell
node --test tests/algebraValidator.test.mjs tests/algebraExact.test.mjs tests/algebraForm.test.mjs
node --test tests/calculationExpression.test.mjs tests/mathMinus.test.mjs tests/antillesArea.test.mjs tests/polynesieDiskArea.test.mjs tests/dnbZeroOneProAnswers.test.mjs tests/dnbTraining01.test.mjs
node --test tests/dnbReference1.test.mjs tests/dnbReference2.test.mjs
```

Le seul TODO restant concerne la factorisation du lot 2F, sans
imposer leurs verdicts actuels comme conditions de compatibilité.

## Qualification du lot 2E.2

Sous Node 24.24.0, les dix fichiers ci-dessus ont donné 121 réussites,
aucun échec et deux TODO. L’import isolé du validateur a également été
contrôlé avec un `Math.random` qui lève une exception. Les 48 graines du
test de propriétés couvrent les lois de l’anneau et le produit non nul.
Pour deux formes linéaires de dénominateurs 5 et 7, le témoin calcule
directement les trois coefficients au dénominateur 35 puis simplifie par
5 et 7 indépendamment du moteur.

Le correcteur transmet la forme des questions DNB et des QCM. Le validateur
de calcul, les modules Antilles (aire), Polynésie (disque) et sujet zéro
professionnel n° 1 utilisent seulement l’analyseur et leurs propres parcours.
Les séries correspondantes gardent leurs règles et leurs données.

Comparaison de `valid` et `errorCode` avec le validateur lu en mémoire depuis
`0bd9e99` par `git show`. Aucun écart sur les 18 couples du test 2E.1
(dont les neuf couples de référence) dans les six formes, ni sur les cinq
réponses de référence Q11 à Q15 de `test_qcm_latex.js`. Ces 113 cas sont
une reconstitution. Aucune liste autonome retrouvée dans le dépôt ne permet
de certifier l’identité des cinq compléments avec la campagne précédente.
Un contrôle complémentaire des 20 propositions de ces QCM et de 10 réponses
algébriques des séries DNB n’a révélé aucun écart.

Les [143 cas figés](../tests/fixtures/algebra-2e1.json) enregistrent la source,
la saisie, les réponses, la forme et le verdict de 0bd9e99. Le test
`algebraExact.test.mjs` les rejoue dans le validateur et le correcteur sans
Git ni génération. Aucun des 143 verdicts ne change en 2E.2. Pour une
évolution pédagogique validée, conserver `reference` et ajouter au seul cas
concerné un objet `evolution` avec `lot`, `reason` et `expected` (nouveau
couple valid/errorCode). Les anomalies des deux TODO restent hors des
exigences de compatibilité.

Le contrôle complémentaire des formes a révélé un faux refus hors corpus.
La clé structurelle de réduction utilise désormais le rationnel normalisé
du lexème. Dans `2(x+1)+3(x+1.00000000000000001)`, les facteurs sont distincts,
alors que la variante avec `1,00` conserve le verdict NOT_REDUCED.
Les seuils d’exposant sont vérifiés sur les entiers exacts. Le minimum des
exposants et le calcul de la taille initiale pour la racine entière ne
manipulent que de petits entiers représentables exactement.

Hors de cette comparaison, quatre approximations acceptées en 2E.1 donnent
maintenant WRONG_ALGEBRA_VALUE. Il s’agit du tiers tronqué à neuf décimales,
de l’ajout de 10⁻¹⁰ à `x+1`, de la différence entre `0,1` et
`0,10000000000000001` et du terme `0,0000000000001x` comparé à zéro.
Les chaînes `9007199254740992` et `9007199254740993` passent du refus de
domaine à deux valeurs admises distinctes. Les quatre anciens témoins de
dépassement de Number sont repris en acceptation dans le nouveau test.
L’exposant de `x^(1-1)` est désormais reconnu comme nul, tandis que
`x^1.00000000000000001` est rejeté comme non entier. Le refus de `y = x+2`
et celui de la division par `0,1+0,2-0,3` restent inchangés.

### Durées indicatives par validation, en millisecondes

Médiane de cinq séries après une série de chauffe, ordre des moteurs alterné,
hors campagne de tests. Chaque appel comprend l’analyse et la comparaison
en forme equivalent. Les trois derniers cas ont pour référence zéro.

| Saisie | Appels par série | 2E.1 | 2E.2 |
|---|---:|---:|---:|
| 3(x+2) face à 3x+6 | 1 000 | 0,037 | 0,050 |
| (x/2+1)² face à x²/4+x+1 | 500 | 0,048 | 0,063 |
| (x+y)³ face à son développement | 300 | 0,121 | 0,140 |
| (a+b+c+d)^8, 165 termes | 8 | 5,64 | 5,99 |
| (x+y+z)^30, 496 termes | 1 | 63,82 | 67,25 |
| (a+b+c+d+e)^9, refus au plafond des monômes | 3 | 25,87 | 30,53 |

Ces temps dépendent de la machine. Les grands développements synchrones
peuvent encore prendre plusieurs dizaines de millisecondes. Aucun temps
de rendu dans le lecteur ne se déduit de ces mesures Node.

## 2E.3 — Exigences pédagogiques facultatives

Pour un nouveau modèle, définir par exemple la règle suivante.

```js
const answerRule = {
  type: "algebra",
  form: "equivalent",
  requireDeveloped: false,
  requireReduced: true,
  requireIrreducibleCoefficients: true
};
```

Les trois booléens valent chacun `false` par défaut. Ils sont aussi disponibles
directement dans `validateAlgebra({ userInput, validAnswers, ...answerRule })`.
Les huit combinaisons sont possibles. La règle ci-dessus accepte `3(x+2)`
et `(1/2)x`, chacun face à sa propre référence équivalente. Elle refuse
`3(x+x+2)` et `3x/6` pour des raisons différentes.

### Ordre des contrôles

1. Analyser la saisie et comparer exactement son polynôme à au moins une
   référence. Une saisie hors domaine donne `INVALID_ALGEBRA_EXPRESSION`.
   Une valeur différente donne `WRONG_ALGEBRA_VALUE`, même si sa forme est incorrecte.
2. Appliquer la forme historique, inchangée. Les valeurs possibles sont
   `equivalent` (défaut), `developed`, `reduced`, `developedAndReduced`,
   `factorized` et `fullyFactorized`.
3. Appliquer, dans l’ordre du tableau, les exigences activées à la saisie
   uniquement. Le premier échec détermine le diagnostic.

| Option | Critère | Diagnostic |
|---|---|---|
| `requireDeveloped` | Aucune somme à distribuer | `NOT_DEVELOPED` |
| `requireReduced` | Simplifications locales effectuées à chaque niveau | `NOT_REDUCED` |
| `requireIrreducibleCoefficients` | Aucun facteur commun à simplifier dans un coefficient fractionnaire | `NOT_IRREDUCIBLE_COEFFICIENTS` |

Les options s’ajoutent aux contraintes historiques. Une valeur fausse ne
désactive jamais une contrainte de `form`. Pour bénéficier exclusivement des
nouveaux critères, garder `equivalent`. En particulier, `form: "reduced"`
refuse déjà `(1/2)x` et accepte `x*x`. Combiner une factorisation imposée et
un développement peut rendre la consigne impossible. Le moteur ne teste pas
l’existence d’une réponse satisfaisant toutes les contraintes.

Le correcteur transmet ces options depuis `answerRule`, ou depuis
`qcmAnswerRule` si cette règle remplace la précédente en QCM. Le mode mixte
réutilise ces deux chemins. Pour les trois diagnostics ci-dessus avec une
option active, le message précise le travail restant et `showCorrectAnswer`
vaut `false`. Les exercices sans option conservent leurs messages et verdicts.

### Analyse de la forme saisie

[algebraForm.js](../core/validators/algebraForm.js) parcourt l’arbre existant.
La conversion exacte conserve temporairement dans une WeakMap les valeurs
constantes et les clés exactes des variables, sommes et bases de puissance.
Ces clés comparent par exemple `1+x` et `x+1,00` à égalité, tout en distinguant
`x+1,00000000000000001`. Aucun tirage, nouvel analyseur ou second calcul
polynomial. La structure publique de l’arbre et les plafonds restent inchangés.

- **Développement.** Les parenthèses seules sont transparentes. Une somme
  multipliée, divisée au numérateur, précédée d’un moins ou élevée à une
  puissance supérieure à un demande une distribution. Ainsi `-(x+2)`,
  `x-(y-z)` et `(x+2)/3` échouent. `((x+2))`, `x/3+2/3`, `x*x` et
  `3x+2x+6` passent. Les puissances zéro et un relèvent de la réduction.
- **Sommes.** Regrouper les termes de même partie littérale, indépendamment
  du signe et du coefficient extérieur. L’ordre des termes et des variables
  est libre. `xy+yx`, `3x-3x` et `2(x+1)+3(1+x)` échouent. Les sommes
  utilisées comme facteurs restent groupées. `3(x+2)` et `-(x+2)` passent.
- **Produits.** Comparer les bases dans chaque produit, y compris sous les
  puissances. `x²x³`, `(x+2)(x+2)`, `2*3(x+2)` et `x*x(x+2)` échouent.
  `x^5`, `(x+2)^2` et `x(x+2)` passent. Chaque suite contiguë de chiffres en exposant forme un seul entier.
  Ainsi `x²³` signifie `x^23`, et `x²y³` signifie `x^2*y^3`. La priorité
  des puissances reste inchangée. Le plafond admet `x¹²⁸` et exclut `x¹²⁹`.
  Les exposants négatifs ou fractionnaires restent hors domaine. Les filtres
  propres aux exercices peuvent restreindre les caractères admis avant analyse.
- **Signes et opérations.** Refuser les termes nuls, les facteurs zéro ou
  unité, les divisions par ±1, les signes doubles, le plus unaire, les
  puissances numériques à calculer, triviales ou imbriquées. Le champ
  `implicit` distingue `3*x` de `3x`. Le séparateur peut rester devant un
  nombre ou un signe non parenthésé, par exemple dans `x²*3` où sa suppression
  changerait l’exposant. Le calcul numérique `2*3` reste à effectuer.
- **Fractions.** Un seul numérateur numérique et un seul dénominateur
  suffisent pour écrire un coefficient. `x/2`, `(1/2)x`, `0,5x`, `3x/6`
  et `(3/6)x` passent développement et réduction. Les deux derniers échouent
  au contrôle supplémentaire du PGCD. À chaque division, un dénominateur
  négatif fait échouer la réduction. Ainsi `x/(-2)` et `(-x)/(-2)` sont
  irréductibles mais non réduits. `-x/2` et `(-x)/2` passent les deux critères.
  `3x/(-6)` échoue aux deux et `-3x/6` échoue uniquement au PGCD. Les quotients imbriqués restent à
  réduire. Un coefficient nul ou unité dans un produit est traité comme
  tel même s’il est écrit `(0/4)x` ou `(4/4)x`.
- **PGCD.** Dans chaque produit comportant une division, conserver séparément
  les facteurs du haut et du bas, inverser ceux d’un diviseur et comparer
  les paires croisées en BigInt. Aucune multiplication de grands entiers
  supplémentaire. Le PGCD ignore la position du signe. `-2x/3` et `2x/(-3)`
  passent, `4x/(-6)` échoue. Le PGCD seul accepte `0/1`, `x/1` et `1/(2/3)`,
  mais refuse `0/4`, `4/4` et `(2/3)/(4/5)`. Un décimal est pris à sa valeur
  exacte, sans pénaliser ses zéros finaux.

### Portée et bilan

Le contrôle ne cherche ni la forme la plus courte ni une factorisation
cachée. `x²+2x+1` est réduit. Le PGCD porte sur les facteurs numériques
écrits dans le produit. Il ne cherche pas à extraire un facteur commun
d’une somme littérale comme `(2x+4)/2`. L’ordre des facteurs ne fait pas l’objet d’options typographiques.
Les choix sur les signes, les puissances numériques et les fractions
imbriquées sont des conventions de réduction pour les nouveaux modèles.

Sous Node 24.24.0, les onze fichiers de la vérification ciblée donnent
133 réussites, aucun échec et un TODO pour 2F. La suite dédiée rejoue les
143 références originales avec les trois options désactivées. Aucun verdict
ne change. Une simulation séparée substitue les options correspondantes aux
trois formes historiques de développement et de réduction. Seul `3*x+6`,
référence QCM en `developedAndReduced`, passe de l’acceptation à `NOT_REDUCED`.
La proposition `3x+6` reste correcte. Aucune série n’est migrée.

## 2E.4 — Transformations pédagogiques

### Utilisation et contrats

```js
import { transformAlgebra, verifyAlgebraSteps } from '../core/algebraTransformations.js';
import { algebraPresentation } from '../exercices/algebraPresentation.js';

const steps = transformAlgebra('(2x+3)(x-4)');
const view = algebraPresentation(steps, {
  correctionStyle: 'concise',
  showIdentityFormula: true,
  highlightTransformations: true
});
```

- [Construction et vérification](../core/algebraTransformations.js). `transformAlgebra(input, options)` reçoit une
  chaîne ou un AST issu de l'analyseur, et renvoie un tableau non vide. Le premier
  élément contient l'entrée et le dernier le résultat. Un calcul déjà réduit peut
  tenir en une ligne. Traiter les arbres comme immuables, plusieurs étapes partagent
  des nœuds. Conserver la source pour la persistance, une copie JSON perdrait
  les lexèmes et les références de mise en évidence.
- Chaque étape contient `ast` (expression entière), `kind`, `essential` (retenue
  en concis), `focus` (références aux sous-arbres à signaler) et `changes`
  (transformations locales simultanées). Une distribution fournit `raw` et
  `result`, une identité ajoute `formula` et `operands`. Le rappel générique
  n'entre jamais dans la comparaison polynomiale.
- `method: "auto"` utilise les identités reconnues. `"distribute"` impose les
  produits croisés, y compris pour un carré. Les conjugués sont reconnus par
  leur structure signée, y compris en ordre inverse. Deux écritures différentes
  d'un même coefficient peuvent conduire à la double distributivité.
- `path` est une suite de propriétés de l'AST, vide par défaut.
  `transformAlgebra("x+(3(x+1))", { path: ["right","expression"] })`
  donne localement `x+(3x+3)`. Réinjecter `steps.at(-1).ast` dans un nouvel
  appel sans chemin pour obtenir `4x+3`. Recalculer les chemins sur le nouvel
  arbre. Pour assembler deux parcours, omettre la seconde entrée déjà présente.
- `verifyAlgebraSteps(steps, { developed, reduced, irreducible })` compare
  les sérialisations exactes de chaque polynôme à celles du précédent et du
  premier. Les trois exigences valent vrai par défaut. La fonction renvoie
  les trois indicateurs de forme de l'AST final. Pour un chemin, le moteur
  contrôle toute la chaîne en contexte et répète les contrôles sur le
  sous-arbre seul, forme finale incluse. Cela couvre aussi un facteur extérieur
  nul. Le reste de l'expression peut attendre une autre transformation.
  Le nouvel export `inspectAlgebraAstForm` de
  [algebraValidator.js](../core/validators/algebraValidator.js) alimente
  directement l'inspection 2E.3 avec la même conversion exacte. Les contrats
  de saisie et de validation des réponses restent inchangés.
- [Présentation](../exercices/algebraPresentation.js). `algebraPresentation(steps, options)`
  produit `styles` à joindre à l'énoncé, `correction` pour la réponse et
  l'impression, `correctionMode` et `progressiveCorrection` au format
  `kind: "steps"`. Les scènes contiennent chacune un bloc MathJax. Les lignes
  sont communes aux trois usages. La présentation suppose des étapes issues
  du moteur. Les tests emploient [ce raccordement](../tests/fixtures/algebraTransformations.mjs)
  uniquement dans la sonde du lecteur.

### Déroulement

Les passages partent des branches les plus profondes et traitent ensemble les
branches disjointes. Le moteur décompose une somme en termes signés, conserve
les produits comme unités et distribue entre listes de termes. Il peut aussi
distribuer la division d'une somme par un scalaire. Les carrés de binômes et
les produits de conjugués disposent de leurs propres constructions. Chaque
produit obtenu est calculé séparément par le convertisseur exact existant.
La réduction utilise ses clés de monômes pour regrouper les coefficients et
son polynôme complet pour reconstruire les résultats. Elle simplifie ainsi
produits, signes, puissances, éléments neutres, zéros et annulations.

| Étape | Rôle |
|---|---|
| initial | Expression de départ |
| expand | Distributivité explicite ou substitution dans une identité |
| products | Produits calculés avant regroupement |
| unbracket | Suppression de parenthèses et propagation des signes |
| group | Rapprochement des termes semblables |
| coefficients | Sommes des coefficients, y compris les unités implicites |
| reduce | Résultat canonique |

Le contrôle exact détecte une rupture d'égalité. La pertinence de l'ordre,
des rappels et des regroupements relève des règles de construction et des
tests de séquences. Le vérificateur seul ne prouve pas l'intérêt d'une ligne.

### Choix de présentation à valider

- `correctionStyle` vaut `detailed` par défaut. La réduction isolée montre
  les regroupements et les calculs des coefficients. Après développement,
  on passe directement des produits calculés et des éventuels changements
  de signes au résultat réduit. Le mode `concise` conserve les suppressions
  de parenthèses portant sur des sommes, les produits calculés et le résultat.
- `showIdentityFormula` vaut vrai. Un rappel par identité distincte et par
  passage est présenté avant le bloc des calculs, même en concis. Deux identités différentes
  dans le même passage donnent deux rappels. Désactiver cette option conserve
  la substitution détaillée.
- `highlightTransformations` vaut vrai. Le rendu parcourt les nœuds signalés,
  y compris les signes soustractifs associés. Les coefficients regroupés,
  les opérandes des identités et les produits concernés utilisent le rouge
  doux du lecteur et la variable commune d'export. Le corps des lignes est
  blanc dans le lecteur sombre et sombre sur papier. Sans mise en évidence
  les calculs restent complets. Les trois réglages sont indépendants.
- La lettre de travail est A. Le lecteur centre l’expression et le bloc de correction.
  Les égalités gardent un bord gauche commun dans le bloc grâce à
  `formatEqualityChain` et `equalityWrapStyles`. Le repli est possible entre
  termes, aussi à l'intérieur des parenthèses. Les fractions et les produits
  élémentaires restent insécables. Deux rendus consécutifs identiques avant
  coloration ne produisent qu'une ligne.
- Le résultat suit le degré total décroissant, puis l'ordre de première
  rencontre à degré égal. Les lettres d'un monôme suivent la clé canonique.
  Aucun ordre n'est imposé à l'élève.
- Les lexèmes initiaux conservent leurs chiffres. En présence d'au moins
  un décimal dans la branche traitée, y compris dans une entrée mixte, les
  résultats décimaux exacts jusqu'à 32 places utilisent la virgule française.
  Sinon, les coefficients non entiers restent des fractions irréductibles
  à dénominateur positif. Aucun arrondi. Le passage par Number dans l'AST
  reste celui de l'analyseur, les calculs reposent sur les lexèmes et BigInt.

### Exemples

| Calcul | Détaillé | Concis |
|---|---|---|
| Réduction | 3x + 5 + 2x − 7 → 3x + 2x + 5 − 7 → (3 + 2)x + (5 − 7) → 5x − 2 | 3x + 5 + 2x − 7 → 5x − 2 |
| Parenthèses | 5x − (2x − 3) → 5x − 2x + 3 → (5 − 2)x + 3 → 3x + 3 | 5x − (2x − 3) → 5x − 2x + 3 → 3x + 3 |
| Double distributivité | (2x + 3)(x − 4) → 2x × x + 2x × (−4) + 3 × x + 3 × (−4) → 2x² − 8x + 3x − 12 → 2x² − 5x − 12 | (2x + 3)(x − 4) → 2x² − 8x + 3x − 12 → 2x² − 5x − 12 |
| Carré | (3x − 4)² → (3x)² − 2 × 3x × 4 + 4² → 9x² − 24x + 16 | (3x − 4)² → 9x² − 24x + 16 |

Le rappel éventuel du carré d'une différence figure à part entre l'entrée
et la première transformation.

### Bornes et réutilisation

Les plafonds de l'analyseur et du calcul exact continuent à s'appliquer.
Le moteur ajoute 1 024 nœuds et 120 niveaux par arbre, 64 produits par
distribution, 32 étapes entrée comprise (`maxSteps` peut abaisser ce nombre).
Il refuse les retours à une structure déjà rencontrée et les puissances de
sommes autres que les exposants littéraux 0, 1 et 2. Les erreurs remontent
à l'appelant sans résultat partiel, notamment `TRANSFORMATION_SIZE`,
`TRANSFORMATION_PRODUCTS`, `TRANSFORMATION_STEPS`, `TRANSFORMATION_CYCLE`,
`UNSUPPORTED_SUM_POWER`, `NOT_EQUIVALENT_STEP` et `INVALID_FINAL_FORM`.
Une limite de calcul ne garantit pas la lisibilité d'un monôme très long.
Les futurs modèles devront borner aussi leurs données pour la largeur utile.

Le lot 2E.5 définit des entrées et sélectionne les méthodes. Les lots
2F et 2G pourront reprendre les sous-arbres, les étapes et la comparaison
exacte, en adaptant les objectifs de forme. Aucune factorisation constructive,
résolution d'équation composée, série publique ou intégration DNB dans ce lot.

### Qualification locale

- [Tests mathématiques et sources MathJax](../tests/algebraTransformations.test.mjs)
  avec références explicites et 250 produits affines de graine 20261219.
  Les huit présentations sont contrôlées sans tirage. Les 143 verdicts
  historiques sont rejoués par les suites existantes.
- [Test Chromium](../tests/algebraTransformationsBrowser.test.mjs) avec les
  variables Playwright de tests/README.md. Définir `ALGEBRA_OUTPUT` sur un
  dossier local hors synchronisation pour conserver les captures et PDF.
  Les indices 0 à 3 correspondent au mode détaillé et 4 à 7 au mode concis.
  Dans chaque groupe, les couples (rappel, couleur) sont (oui, oui),
  (oui, non), (non, oui), (non, non). Les 12 témoins passent par les modes
  Réponse et Diaporama à 320, 375 et 1 440 px et par les deux exports corrigés.
- Durées indicatives sous Node 24.24.0, médiane de cinq séries de 200 appels
  après une série de chauffe. La construction inclut analyse et vérification.
  La présentation détaillée est mesurée séparément sur les étapes en mémoire,
  hors composition MathJax et navigateur.

| Entrée | Construction (ms) | Présentation (ms) |
|---|---:|---:|
| 3x+5+2x−7 | 0,499 | 0,058 |
| −3(2x−5) | 0,470 | 0,042 |
| (x/2+3)² | 0,675 | 0,066 |
| 3(x+2)−(2x−1)(x+4) | 1,003 | 0,099 |
| (x+2)²−(x−2)² | 0,812 | 0,087 |

## 2E.5 — Calcul littéral

La [fiche du générateur et du registre DNB](generateur-calcul-litteral.md) précise les paramètres,
les limites des patrons, les profils et les mesures de qualification. Le module
[algebraExpression.js](../exercices/generators/algebraExpression.js) construit des sources,
vérifie la tâche sur la forme initiale et appelle le moteur. L’export `signedAlgebraTerms` expose
la décomposition déjà utilisée en réduction. La comparaison des clés non nulles avant et après
regroupement distingue une annulation d’un produit initialement nul. La présentation réutilise
les fragments MathJax du moteur pour les propositions. La fin de la chaîne peut être avancée
aux produits calculés pour un développement seul, après contrôle de la forme demandée.

La nature du calcul, la tâche et le parcours de correction restent séparés. Par exemple,
(x+3)²−x² donne 6x+9 par développement puis réduction. Une stratégie ultérieure pourrait
intercaler une différence de carrés et la réduction des facteurs. Pour (x+1)(x+2)−(x+1)x,
la voie actuelle donne 2x+2. Une mise en facteur intermédiaire pourrait conduire à 2(x+1)
avant un développement éventuel. Le futur parcours devra réutiliser les étapes vérifiées
dans leur contexte et respecter la forme visée. Aucune API de factorisation ou d’équation
composée n’est introduite ici.
