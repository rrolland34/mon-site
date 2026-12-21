# Moteur algébrique — calcul exact, formes et transformations (2E.5)

Le point d’entrée reste [algebraValidator.js](../core/validators/algebraValidator.js).
Le correcteur appelle `validateAlgebra` avec une saisie, une ou plusieurs références,
une forme et éventuellement une tolérance. Le résultat conserve les propriétés
`valid` et `errorCode`. La saisie est convertie une fois avant le parcours
des références. Depuis T2.B, une référence inexploitable laisse l'équivalence
indéterminée si aucune autre référence ne convient. Une exigence de forme
indépendante peut encore être réfutée. Voir le [contrat](evaluation-resultats.md).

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
  WRONG_ALGEBRA_VALUE. Un polynôme valide différent de toutes les références
  évaluées sans incident garde ce dernier code. Le code historique seul ne
  suffit jamais pour noter. Une protection technique déclenche
  `indeterminate: true` et le diagnostic conserve la cause exacte. La fonction
  booléenne de comparaison ne permet pas de distinguer ces cas.
- Les six formes equivalent, developed, reduced, developedAndReduced,
  factorized et fullyFactorized conservent leurs critères. Les écritures
  x*x, les facteurs neutres, les termes nuls et les fractions relèvent des nouvelles exigences optionnelles. Les
  factorisations artificielles sont traitées sur demande en 2F.2.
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

Le TODO de factorisation a été remplacé en 2F.2 par un test comparant
les deux politiques sur les mêmes saisies.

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

## 2F.1 — Factorisation constructive sur ℚ

Le [module de factorisation](../core/algebraFactorization.js) propose des étapes alternatives.
Il ne choisit aucun parcours. Il ne fait partie ni du correcteur ni du registre DNB.

### Audit ciblé et réutilisation

Dans le validateur, `getPolynomialCommonFactor` écarte les fractions et les polynômes
à moins de deux termes. Les tests historiques de carrés utilisent une racine entière
positive et produisent des verdicts. Ces critères restent inchangés. Dans `algebraForm.js`,
les clés de facteurs servent à contrôler la forme et « irréductible » concerne les
fractions. Elles ne fournissent ni le rapport entre deux facteurs ni les quotients.

Le validateur expose désormais `createMonomialKey`, `parseMonomialKey`,
`positiveIntegerRoot` (rationnel entier strictement positif, résultat BigInt ou null)
et `checkedCoefficient`. Le lot 2E.4 partage ses constructeurs et contrôles via
`algebraNodes` et la sélection non destructive via `algebraFocus(input, path)`
qui renvoie `{initial, target, replace}`. Le parseur et le développement exact
restent uniques. Les signatures comparent les coefficients réduits, sans tolérance.

### Contrat public

Les entrées sont des chaînes ou des AST du lot 2E. Les nombres rationnels sont
des couples `{numerator, denominator}` de BigInt, dénominateur positif.

- `algebraContent(input)` renvoie `{kind, content, parts}`. Pour le zéro, le
  contenu est null et la liste vide. Pour une constante non nulle, un monôme ou un
  polynôme (`constant`, `monomial`, `polynomial`), le contenu donne `numeric`
  et `powers`. Le PGCD des numérateurs absolus divisé par le PPCM des dénominateurs
  donne un contenu positif. Après division, chaque coefficient est entier et pour
  tout premier, au moins un coefficient a valuation nulle, par minimalité de la
  valuation initiale réalisée par le contenu. Les puissances prennent le minimum
  par lettre, zéro en cas d’absence. Les signes restent dans le quotient.
  Chaque partie non unitaire donne `{kind, numeric, powers, factor, quotient}`,
  les deux derniers champs étant des AST. Les variantes sont `numeric`, `literal`
  et `combined` si les deux contributions existent. Par exemple −5x⁴ donne
  5x⁴ et −1 pour la dernière variante. Une unité ne crée aucune partie.
- `algebraFactorRatio(left, right)` renvoie k tel que gauche = k × droite, ou
  null si un membre est nul, si les supports diffèrent ou si les rapports
  ne sont pas tous identiques. Ainsi (3−x)/(x−3) donne −1 au sens polynomial.
- `factorAlgebra(input, {path, rules, maxWork, maxResults})` accepte des options
  facultatives. La réponse contient `status` et `steps`. Chaque alternative
  possède `kind` (identifiant de règle), `ast` (expression entière), `essential`,
  `focus` et une entrée de `changes` avec `source`, `result`, `match` et `path`.
  La source et le résultat y sont locaux. Les sous-arbres partagés sont à traiter
  en lecture seule. La liste est un choix de possibilités, jamais une séquence.
  Une égalité est contrôlée localement puis dans son contexte, même sous un
  multiplicateur nul. Un résultat faux déclenche `NOT_EQUIVALENT_FACTOR`.

### Règles et portée

| Identifiant | Condition et objets reconnus | Construction |
| --- | --- | --- |
| content | Somme dont le polynôme a au moins deux monômes, parties ci-dessus | Facteur × quotient |
| difference-of-squares | Deux termes signés de sens contraires, racines A et B | (A−B)(A+B) |
| square-of-sum | Trois termes dont deux carrés et un terme croisé exactement égal à 2AB | (A+B)² |
| square-of-difference | Même recherche avec −2AB | (A−B)² |
| common-expression | Facteur composé apparent dans chaque groupe, à un scalaire non nul près | Facteur × somme des restes ajustés |

La reconnaissance des carrés lit directement les bases de puissances d’exposant 2
ou prend les racines entières exactes du numérateur et du dénominateur d’un
monôme positif à exposants pairs. Les trois couples possibles du trinôme sont
testés. Les sommes signées sont aplaties, les produits et les puissances restent
opaques à cette étape. Aucune racine polynomiale générale n’est recherchée.
Le contrôle polynomial reste obligatoire même si la structure suffit à identifier A et B.

La règle composée essaie la paire explicitement parenthésée, les termes signés,
puis au plus deux partitions isolant le premier ou le dernier terme (placé en tête).
Elle conserve `groups`, explore les deux côtés des produits, les produits composés
entiers et une copie de la base des puissances. Elle retient la première correspondance
par groupe pour chaque candidat du premier groupe. Le rapport `ratios[i]` multiplie
le reste de la coupe, avec le signe porté éventuellement par ce reste.
`rests` conserve ainsi les coefficients implicites. Une extraction supplémentaire
du contenu de la somme des restes est signalée par `extra`. Les autres facteurs
peuvent être traités par un nouvel appel sur le quotient. Aucune énumération
des sous-ensembles ni division générale de polynômes n’est effectuée.

### Composition et extension

```js
const first = factorAlgebra('12x^2-27').steps.find(s => s.kind === 'content');
const next = factorAlgebra(first.ast, { path: ['right', 'expression'] })
  .steps.find(s => s.kind === 'difference-of-squares');
```

On obtient 3(4x²−9) puis 3(2x−3)(2x+3). Sur x⁴−16, reprendre le facteur gauche.
Sur x²−9+(x−3)(2x+5), appliquer l’identité à `['left']`, puis extraire à la racine
et appeler `transformAlgebra` sur le quotient. Pour vérifier une chaîne choisie,
inclure l’état initial et passer à `verifyAlgebraSteps` les trois objectifs de
forme désactivés pour une fin factorisée. Ce contrôle rejette les cycles.
Le moteur ne réapplique jamais automatiquement une transformation inverse.

Pour ajouter une règle, passer `rules: [...factorRules, rule]`. L’objet fournit
un `id` unique, un itérateur `*recognize(context)` produisant un objet par
construction admissible, et `build(match, context)` qui retourne un AST local.
Le contexte contient `target`, le polynôme `p`, les `terms` signés, `domain` (Q)
et `spend()`. Les extensions sont du code de confiance, pur, avec des boucles
bornées appelant `spend()`. Le moteur ne peut interrompre une fonction externe
qui ne rend pas la main. Aucun registre global mutable n’est requis.

### Bornes et suites

Les budgets polynomiaux de 2E s’appliquent à chaque conversion. Limite de 1 024
nœuds et profondeur 120 par transformation. Au plus 32 règles, 512 unités de
recherche par défaut (maximum 2 048, débitées par règle, coupe visitée, comparaison
de coupes et proposition), 16 résultats distincts par défaut (maximum 32).
`found` et `none` décrivent seulement les règles essayées. `limited` fournit
`reason` et les résultats déjà vérifiés. Les options et expressions invalides
lèvent une erreur. Les deux fonctions de calcul direct propagent les limites.
Aucun statut ne démontre l’irréductibilité.

En 2F.2, contrôler séparément l’égalité, la forme saisie, le nombre et le degré
des facteurs non constants, puis la complétude relativement aux techniques
autorisées. Ainsi 6(2x²−3x) et 4(3x²−4,5x) sont valides sans suffire à une
consigne de produit de facteurs du premier degré. Garder les verdicts historiques
par défaut. Réserver les stratégies et les corrections à 2F.3, les configurations
à 2F.4 et la résolution d’équations à 2G.

Les cubes et les trinômes à racines pourraient ajouter des règles. Pour ℤ, il
faudrait contrôler la divisibilité et les unités. Pour les irrationnels quadratiques,
il faudrait adapter les opérations, les tests de zéro, les signatures, les racines,
les budgets et la reconstruction des coefficients du moteur polynomial. Le module
2D travaille avec des radicandes bornés et des extensions compatibles. Il ne suffit
pas pour un domaine réel général. Ainsi x²−3 ne donne aucune différence de carrés
sur ℚ dans cette recherche. La résolution par racines ou produit nul reste future.

### Mesures locales

Node 24.24.0, chaînes en entrée, options par défaut, 50 appels de chauffe puis
300 appels chronométrés par cas, vérification comprise. Temps en millisecondes.

| Expression | Propositions | Médiane | 95e centile |
| --- | ---: | ---: | ---: |
| 18x³y²−12x²y⁴+30x⁴y | 3 | 1,280 | 2,422 |
| (x+2)²−(2x−1)² | 1 | 0,397 | 0,631 |
| 4(2x+3)−2x−3 | 2 | 0,379 | 0,693 |
| 6x(x+2)+9x²(x+2) | 7 | 0,851 | 1,327 |
| x²−3 | 0 | 0,055 | 0,132 |

Rejouer les témoins et les 96 graines avec `node --test tests/algebraFactorization.test.mjs`.

## 2F.2 — Exigences de forme factorisée

La consigne doit annoncer chaque condition de refus. Dans les deux exemples
suivants, la référence peut être développée, factorisée autrement ou donnée
par une liste de réponses équivalentes. Seule la saisie détermine la forme.

```js
const parTroisX = {
  type: 'algebra', form: 'equivalent', requiredCommonFactor: '3x'
};
const produit = {
  type: 'algebra', form: 'equivalent', requireLinearFactors: true,
  minNonConstantFactors: 2, requireReduced: true
};
```

### Contrats et ordre de décision

Le parseur et le calcul exact restent prioritaires. Une saisie inexploitable
donne `INVALID_ALGEBRA_EXPRESSION`, une valeur différente `WRONG_ALGEBRA_VALUE`.
Après égalité avec une référence, le filtre historique `form` s'applique en
premier. Les règles 2F.2 s'ajoutent ensuite, avant les contrôles 2E.3.
Pour éviter une double contrainte, privilégier `form: "equivalent"`.

Le mode historique `factorized` cherche un produit avec facteur additif ou
une puissance de somme d'exposant littéral entier ≥ 2. Il traverse les signes,
mais le signe moins seul ne crée pas de produit. Il admet les facteurs neutres
et ne demande aucune extraction maximale. `fullyFactorized` inspecte ensuite
les sommes des facteurs et bases, avec PGCD entier, lettres communes et carrés
entiers. Il ne consulte pas le registre constructif et conserve son diagnostic
`NOT_FULLY_FACTORIZED`. Aucun consommateur historique ne migre automatiquement.

Tous les nouveaux booléens valent faux par défaut. Les bornes, le facteur
imposé et les options de recherche sont absents par défaut. Chaque ligne
ci-dessous implique la présence d'un produit visible. Seules les bornes,
utilisées isolément, peuvent s'appliquer à une expression quelconque.

| Consigne proposée | Options à activer | Premier diagnostic spécifique possible |
| --- | --- | --- |
| Factoriser l'expression. | `requireFactorized` | `NOT_FACTORIZED` |
| Factoriser sans se limiter à une multiplication par 1 ou −1. | `requireNonTrivialFactorization` | `TRIVIAL_FACTORIZATION` |
| Extraire le contenu numérique maximal, au signe près. | `requireMaximalNumericFactor` | `NOT_MAXIMAL_NUMERIC_FACTOR` |
| Factoriser en extrayant le plus grand facteur entier positif commun (coefficients entiers). | précédent et `requirePositiveNumericFactor` | `NEGATIVE_NUMERIC_FACTOR` pour le signe |
| Extraire le facteur littéral commun maximal. | `requireMaximalLiteralFactor` | `NOT_MAXIMAL_LITERAL_FACTOR` |
| Factoriser par x. | `requiredCommonFactor: 'x'` | `MISSING_COMMON_FACTOR` |
| Factoriser et réduire les facteurs obtenus. | `requireFactorized` et `requireReduced` | `NOT_REDUCED` |
| Factoriser sous forme d'un produit de facteurs du premier degré, éventuellement multiplié par une constante. | `requireLinearFactors` | `NON_LINEAR_FACTOR` |
| Factoriser le plus possible avec les techniques indiquées. | `requireFullyFactorized` | `FACTORIZATION_CAN_CONTINUE` |

L'absence de produit donne d'abord `NOT_FACTORIZED`. Les contrôles suivent
ensuite l'ordre non-trivialité, contenu numérique, lettres, signe, facteur
imposé, bornes inclusives (`WRONG_FACTOR_COUNT`), degrés, complétude.
Les exigences de développement, réduction et fractions irréductibles gardent
leurs codes 2E.3, dans cet ordre. Ainsi `(2x+3)(2x+3)` peut être complet
et échouer sur la réduction. `(4/18)x(3x+2)` peut avoir le bon contenu et
échouer sur `requireIrreducibleCoefficients`. Un produit de monômes peut
être développé et factorisé à la fois. Un produit avec somme à distribuer
échoue sur `requireDeveloped`. Vérifier la faisabilité sur chaque modèle.

### Lecture du produit

[inspectFactorization](../core/validators/algebraFactorForm.js) accepte une
chaîne ou un AST exact. La descente traverse parenthèses, signes, produits
explicites et implicites, bases de puissances avec multiplicité et numérateurs.
Une somme entière reste atomique. Un produit, un moins unaire extérieur ou
une puissance entière ≥ 2 marque la forme visible. Le plus unaire, la puissance
1 et une division isolée ne suffisent pas. Un dénominateur constant non nul
contribue par son inverse. Le moteur rejette les dénominateurs non constants.
Un produit déjà présent est admis sans comparaison de méthode.
Ainsi `(4x+6)/2` échoue avec `requireFactorized` seul, tandis que
`(1/2)(4x+6)` présente un produit. Dans `x(2x+3)/2`, le produit reste
visible au numérateur, comme dans les écritures `(x/2)(2x+3)` et
`x((2x+3)/2)` où la division porte sur un facteur.

Zéro et constantes ont un compte nul et aucune forme factorisée admise.
Pour les monômes, `x` est un atome, `-x` un produit trivial, `2x`, `xy` et
`x²` des produits non triviaux. La non-trivialité demande deux facteurs
non constants avec multiplicité ou un scalaire global distinct de ±1.
Ainsi `2(1/2)(12x²-18x)` reste trivial et `(1/2)(12x+24)` est admis.
Cette convention pédagogique diffère de la notion d'unité dans ℚ[X].

Le champ `numeric` est le produit rationnel signé des constantes extérieures,
signes unaires compris. Un signe dans une somme reste interne. La comparaison
avec le contenu positif (PGCD des numérateurs absolus sur PPCM des dénominateurs)
porte sur la valeur absolue. La positivité concerne uniquement ce scalaire.
Le champ `powers` additionne les exposants des lettres visibles, comparés
aux minima du polynôme exact. Un contenu unitaire ou une partie littérale vide
satisfont le maximum correspondant si l'extraction vaut respectivement ±1
ou le monôme 1. Les deux tests sont indépendants.

`factors` conserve les atomes non constants avec leur AST, polynôme, degré total
(maximum des sommes d'exposants) et multiplicité. `count` additionne les
multiplicités. `classes` regroupe par quotient rationnel non nul exact.
Pour `3x(x+2)²`, le compte vaut 3 et les deux classes ont pour multiplicités
1 et 2. Aucune conclusion sur les racines ne découle du seul compte.
`minNonConstantFactors` et `maxNonConstantFactors` sont indépendants du degré.
Avec des facteurs linéaires, le compte est nécessairement le degré total.

### Facteur demandé et recherche bornée

`requiredCommonFactor` est une chaîne polynomiale non nulle autre que ±1.
Un sous-produit visible doit lui être exactement égal, signe compris. Permutations,
écritures équivalentes des atomes et décompositions supplémentaires sont
admises, y compris à l'intérieur d'une puissance. Le coefficient nécessaire
doit lui-même être disponible parmi les sous-produits numériques visibles.
Ainsi `3x` se retrouve dans `(2x+3)3x`, mais pas dans `x(6x+9)`. Un 6 isolé
ne fournit pas un 3. Un quotient constant forme un seul scalaire.
`-(4x+6)(x+6)` ne montre pas `2x+3` sans facteur 1/2 disponible.
Chaque moins unaire reste attaché à son opérande pour cette recherche.
Ainsi `-3x(-2x-3)` montre `-3x` et échoue pour `3x`, comme `-(3x)(-2x-3)`.
Dans `(-2x-3)(4-x)`, aucun facteur ne vaut `2x+3`. En revanche, `3+2x`
convient. Le correcteur ne déplace aucun signe et ne découpe aucun scalaire
pour obtenir la valeur demandée. Un refus donne `MISSING_COMMON_FACTOR`
après confirmation de l'équivalence. Le contenu maximal reste comparé en
valeur absolue et la positivité porte toujours sur le scalaire global.

La recherche teste les atomes puis les combinaisons par degré, avec un budget
partagé de 2 048 extensions de produits et combinaisons scalaires, profondeur
maximale 128, en plus des plafonds polynomiaux. Une limite peut empêcher de
reconnaître un sous-produit tardif. Le test ne se replie jamais sur une
division du polynôme global.

### Complétude et limites

Chaque atome non constant, y compris la base d'une puissance, est soumis
à `factorAlgebra` une fois par occurrence structurelle. Par défaut toutes
les règles de `factorRules` sont actives. Exemple de sélection locale en JS :

```js
const options = {
  requireFullyFactorized: true,
  factorSearch: {
    rules: factorRules.filter(r => r.id === 'content' || r.id === 'difference-of-squares'),
    maxWork: 512, maxResults: 16
  }
};
```

Le registre contient des fonctions à conserver côté moteur. Pour une extension,
passer `rules: [...factorRules, nouvelleRegle]` avec le contrat 2F.1.
Chaque résultat vérifié doit augmenter le nombre de facteurs non constants
ou extraire exactement le contenu numérique non unitaire de l'atome.
Un simple changement de signe, une réécriture ou un transfert arbitraire de
coefficient n'établit aucun progrès. La réduction n'est pas forcée.
Une étape pertinente suffit à établir l'incomplétude, même si d'autres
recherches sont limitées. Sans témoin de progrès, `none` ou `found` sans
progrès permettent de conclure seulement pour ces règles et cette écriture.
Ainsi `2(x²+5x+6)` peut être complet ici malgré la décomposition du trinôme
en `(x+2)(x+3)`. Aucune preuve d'irréductibilité sur ℚ n'est produite.

Une limite sans témoin donne `FACTORIZATION_UNDETERMINED`. Une option
invalide donne `INVALID_FACTORIZATION_REQUIREMENTS` après équivalence.
Sont contrôlés les types booléens, bornes entières sûres positives ou nulles
et ordonnées, incompatibilité d'un maximum nul avec un produit exigé,
facteur demandé et options de recherche. Ces dernières exigent la complétude,
un registre non vide valide et les plafonds 2F.1 (travail 1 à 2 048,
résultats 1 à 32 par atome). Le contrôle ne résout pas la satisfaisabilité
générale d'une consigne sur les données du générateur.

Dans ces deux cas, `indeterminate: true` accompagne `valid: false` puis
`correct: false`. Le correcteur indique l'équivalence et masque la réponse.
T2.A a introduit la neutralisation dans le lecteur. T2.B distingue une
sélection de sous-produit interrompue de la recherche de factorisation
complète. Les deux conservent l'égalité polynomiale déjà établie.

### Qualification

La suite `tests/algebraFactorForm.test.mjs` ajoute les témoins, les diagnostics,
les recherches limitées, l'extension locale et 64 graines indépendantes.
Pour 2F.3, utiliser les étapes vérifiées et leur zone de travail pour préparer
les corrections, sans imposer leur chemin au validateur. Conserver les
branches alternatives et signaler les limites sans affirmer l'irréductibilité.

## 2F.3 — Stratégies de calcul

Le point d'entrée de `core/algebraStrategies.js` accepte une chaîne ou un AST.
Exemple d'utilisation hors catalogue, avec la présentation de
`exercices/algebraPresentation.js` importée séparément.

```js
const result = planAlgebra('(4x-3)(2x+1)-(4x-3)²', {
  goal: 'factor',
  preferred: 'common-expression',
  requirements: { requireFullyFactorized: true }
});
if (result.status === 'found') {
  const view = algebraPresentation(result.steps, {
    label: 'D', correctionStyle: 'detailed', factorHighlightMode: 'factor-only'
  });
}
```

### Objectifs et choix de méthode

- `factor` (défaut) cherche une transformation menant à un produit visible.
  Le premier résultat satisfaisant suffit. `requirements` reprend les exigences
  de 2F.2, notamment `requiredCommonFactor` signé, `requireMaximalNumericFactor`,
  `requireMaximalLiteralFactor`, `requireLinearFactors`, `requireFullyFactorized`
  et les bornes du nombre de facteurs. `requireReduced` demande en plus la
  forme réduite de 2E.3. Les quotients de référence sont normalement réduits
  même si le correcteur accepte d'autres formes. Un monôme demandé peut être
  un diviseur strict du contenu avec quotient numérique entier.
- `simplify` et `develop` ont ici la même cible polynomiale développée et
  réduite, à coefficients irréductibles. Par défaut ils emploient directement
  `transformAlgebra` avec `method` égal à `auto` ou `distribute`. Choisir
  `preferred: 'factor'` pour essayer d'abord la factorisation intermédiaire,
  ou `required: 'factor'` pour exclure le repli direct. `direct` sélectionne
  le développement seul. Les exigences de produit concernent uniquement
  la cible factorisée.
- `rules` est le registre autorisé de 2F.1, également utilisé par le contrôle
  de complétude. Un identifiant de règle ou une variante du contenu
  (`numeric`, `literal`, `combined`) dans `required` filtre la première
  factorisation. `preferred` réordonne les candidats. Une réduction préalable
  reste possible. L'ordre usuel favorise le facteur apparent, les identités
  puis le contenu combiné. Les rapports entiers évitent des fractions inutiles.
  La méthode ne fait pas partie des exigences du validateur de réponses.

### Composition et limites

Chaque nœud de recherche est un AST. La recherche en profondeur considère
les sommes, leurs sous-sommes syntaxiques, les facteurs d'un produit et les
bases des puissances. `algebraFocus` réinsère les résultats locaux. Les
variantes de regroupement de 2F.1 sont activées par `alternatives` pour le
planificateur uniquement. Elles permettent notamment d'isoler un produit
au milieu d'une somme. Les sources et rapports exacts donnent les égalités
auxiliaires. La réduction des quotients utilise le polynôme rationnel exact.
Le passage éventuel au développement est terminal. Les cycles sont détectés
sur la structure des AST. `verifyAlgebraSteps` recontrôle toute chaîne retenue.

`found` fournit `steps` et `route` (identifiants des factorisations).
`none` indique l'absence de chemin dans cette exploration, sans preuve
d'irréductibilité générale. `limited` expose `reason` et préserve notamment
les diagnostics indéterminés de 2F.2. Les deux derniers statuts ne livrent
aucune correction. Limites par défaut et plafonds respectifs en nombre
d'états `maxStates` 64/256, en lignes mathématiques `maxSteps` 32/32,
en travail par appel `maxWork` 512/2048 et en résultats locaux `maxResults`
16/32. Le nombre de sites explorés est borné à quatre fois `maxStates`.
La complétude est celle du contrôle 2F.2 sur les facteurs restants avec le
registre choisi. Les regroupements ne parcourent pas toutes les partitions
possibles. Aucun calcul de racines générales ni recherche exhaustive de
diviseurs composés.

Pour ajouter une technique, passer une règle locale `{id, recognize, build}`
au registre. Vérifier ses préconditions sur chaque sous-expression et appeler
`spend()` dans les boucles coûteuses. Un résultat ordinaire constitue une
étape essentielle. Les témoins `factor` et `quotient` permettent de détailler
une extraction. Le champ facultatif `identity` des règles d'identité indique
la formule de 2E.4 à inverser. Un assistant de saisie libre pourra demander
plusieurs plans indépendants pour un même AST et comparer leurs routes,
sans changer l'évaluation ni consommer de tirage.

### Présentation

Les lignes conservent l'AST, le chemin des changements, les produits à
marquer, les notes et le caractère essentiel de l'étape. Le style `concise`
filtre les détails du style `detailed` par défaut. La lettre `label` vaut A
par défaut et peut être vide. Son espace est réservé par un fantôme MathJax.
Le cadre est un contour CSS du groupe MathJax final, ce qui autorise le
repli entre facteurs sur téléphone. Les étapes progressives et la correction
statique proviennent des mêmes blocs. Les anciens appels sans stratégie
conservent leurs conventions.

Avec `highlightTransformations` actif par défaut, `factor-and-operator`
colore le facteur et la multiplication, `factor-only` s'arrête au facteur.
La valeur false désactive les deux marquages. Les classes reprennent les
couleurs écran et impression du site. `showIdentityFormula` reste actif
par défaut. `showDistributivityFormula` est désactivé par défaut pour
éviter un rappel systématique. Il adapte le signe aux deux quotients.
Les rappels distincts précèdent le calcul.

Les exemples techniques restent dans `tests/fixtures/algebraStrategies.mjs`.
Exécuter `node --test tests/algebraStrategies.test.mjs` puis, avec Playwright
et Chrome configurés comme pour 2E.4, `node --test tests/algebraTransformationsBrowser.test.mjs`.
Le dossier facultatif `ALGEBRA_OUTPUT` doit être local et hors synchronisation.

### Reconnaissance détaillée et lecture mobile

La fonction `identityTerms` de 2E.4 est utilisée dans les deux sens.
À partir des bases reconnues, l'étape facultative `recognize-identity`
reconstruit les carrés et le double produit avant l'application de la règle.
La comparaison structurelle conserve les multiplications explicites et
ignore les parenthèses de groupement ainsi que l'association des produits.
Les bases colorées ont des références propres pour éviter de marquer un
autre facteur issu de la même identité. La vérification exacte porte sur
la chaîne entière, même si le style concis masque cette étape.
Le rappel de formule reste indépendant du marquage des opérandes.

À 480 px et moins, le retour de correction des stratégies utilise la largeur
de la fenêtre moins 20 px. Le corps de base des calculs varie entre 20 et
25 px. Les petits binômes et les paires de termes courts restent groupés.
La règle de largeur et de taille est réservée à l'écran. Le cadre final et
la mesure des scènes progressives restent ceux du lot initial.

## 2G.1 — Équations polynomiales à une inconnue réelle

Dans [polynomialEquation.js](../core/polynomialEquation.js), appeler
`solveEquation('(x+3)^2-x^2','21')` avec deux chaînes dans la syntaxe 2E.
La lettre est inférée, avec x par défaut pour deux constantes. Les coefficients
sont rationnels. Un dénominateur ou un exposant contenant une lettre est
refusé, même si une simplification pouvait faire disparaître cette lettre.

| Statut | Contenu |
|---|---|
| `solved` | `analysis`, `structure`, `trace`, `solutions` complet |
| `unsupported` | `analysis`, `structure` polynomiale hors des règles actives |
| `limit` | `code` du plafond technique atteint |
| `invalid` | `code` de syntaxe ou de domaine |

Les erreurs internes inattendues remontent à l'appelant. Les fonctions de
bas niveau lèvent des exceptions sur les opérations interdites.

- `analyzeEquation(left,right)` garde les deux AST dans `initial`, la lettre
  dans `variable` et la Map exacte de gauche moins droite dans `delta`.
  `recognizeEquation(analysis)` distingue constant, affine et polynomial.
  La reconnaissance précède le choix du parcours pédagogique. Les deux
  arbres restent disponibles pour de futures stratégies structurelles.
- `transformMembers(initial,side)` produit une suite d'étapes 2E sur left,
  right ou both (défaut). Chaque préfixe permet de s'arrêter après une
  suppression de parenthèses, un développement ou une réduction.
- `operateEquation(initial,kind,expression)` construit une étape add,
  subtract, multiply ou divide. Les deux dernières exigent une constante
  rationnelle non nulle. Chaque étape contient before, after, kind,
  operand et multiplier, ainsi que side et change pour les étapes 2E.
  `verifyEquationStep(step)` contrôle chaque membre et l'identité exacte
  Δ après = multiplier × Δ avant. Le multiplicateur vaut 1 pour l'addition,
  la soustraction et les transformations internes, et 1/c pour la division par c.
- La transposition annule les termes supérieurs communs, la pente droite
  et la constante gauche. Le solveur 2B traite les membres obtenus.
  Si la pente est nulle, la constante décide entre identité et contradiction.

Le contrat de [solutionSet.js](../core/solutionSet.js) distingue
`{kind:'real'}`, `{kind:'empty'}` et `{kind:'finite',values}`. Le tableau
non vide contient des valeurs exactes de 2D, y compris les rationnels via
`fromRational`. `solutionSetKey(solutions)` fournit la référence de réponse.
`createSolutionSetAnswerRule(variable)` utilise les lecteurs 2C et 2D et le
contrat T2. Seule cette règle d'ensemble ajoute R, ℝ et `\mathbb{R}`,
avec ou sans préfixe S=. Les règles historiques restent inchangées.

`equationPresentation(result,options)` dans
[la présentation](../exercices/polynomialEquationPresentation.js) prend
un résultat résolu de 2G.1 et rend styles, correction, correctionMode et
progressiveCorrection. Options effectives : `correctionStyle` (detailed ou
concise), `highlightTransformations` et `showIdentityFormula` (vrais par défaut).
Voir [la qualification et les limites](rapport-2g1.md).

## 2G.2 — Stratégies de résolution sur les réels

```js
import { solveEquation } from '../core/polynomialEquation.js';
import { factorRules } from '../core/algebraFactorization.js';

const result = solveEquation('9x²-25','0',{
  resolutionStrategy:'both',
  rules:factorRules.filter(rule=>rule.id==='difference-of-squares')
});
```

Sans `resolutionStrategy`, le contrat affine 2G.1 reste inchangé. Pour les
nouveaux appels, utiliser explicitement `auto` si la méthode est libre.
Les options de recherche s'appliquent au parcours 2G.2 uniquement.

| Stratégie | Décision |
|---|---|
| `direct` | Annuler les termes communs, puis résoudre une constante, une équation affine ou un carré isolable. Aucun appel à 2F. |
| `factorization` | Exiger un produit ou une puissance positive, déjà présent ou obtenu par 2F. Conserver cette exigence après retrait d'un scalaire. Dans les branches, privilégier 2F avant un carré direct et permettre 2B. |
| `auto` | Exploiter les produits et puissances déjà à zéro, puis les cas directs, puis le planificateur. |
| `both` | Exécuter séparément les deux méthodes imposées. Conserver les deux diagnostics dans `attempts`, les succès dans `methods` et vérifier leurs clés exactes. |

Une méthode imposée indisponible donne `unsupported` avec `NO_ROUTE`.
Un plafond atteint donne `limit`, une entrée ou option invalide donne
`invalid`. Avec `both`, un seul succès suffit et la correction indique
l'indisponibilité ou la limite de l'autre parcours. Sans succès, une limite
prime sur une absence de parcours. Une divergence lève `DIVERGENT_METHODS`.
Le paramètre `rules` accepte un sous-ensemble sans doublons des objets de
`factorRules` de 2F. Le tableau vide désactive les nouvelles factorisations.
La lecture d'un produit existant reste possible.

### Arbre de preuve et budgets

Chaque succès contient `analysis.initial`, `analysis.variable`, `strategy`,
`structure`, `trace` et `solutions`. La projection `delta` reste disponible
via `analyzeEquation` pour les clients qui la demandent. La trace est locale
à chaque équation. Les nœuds `product`, `powerZero` et `scale` portent des
sous-équations dans `branches`. Le nœud `square` conserve la base affine,
le second membre isolé, ses racines et les solutions dans l'ordre des branches.

1. Contrôler les deux arbres entiers, y compris les dénominateurs et
   exposants constants, avant toute élimination. Pour un exposant nul,
   contrôler aussi la base selon la convention de 2E sur 0⁰.
2. Apparier les termes signés structurellement identiques avec multiplicité.
   `verifyEquationStep` reconstitue cette suppression pour `cancel`.
   Elle équivaut à soustraire la même somme de chaque membre.
3. Lire les deux enfants d'un produit, la base d'une puissance positive
   ou le numérateur d'une division autorisée. Omettre seulement les facteurs
   numériques démontrés non nuls. Ces appels descendent dans l'arbre.
4. Si nécessaire, projeter la différence. Identifier un carré de la lettre
   ou une base affine déjà élevée au carré dont la soustraction pondérée
   laisse une constante. Vérifier la transposition et la division non nulle,
   puis appliquer les trois cas de signe et les opérations exactes de 2D.
5. Pour factoriser, transposer puis demander un plan 2F sur l'expression
   conservée. Le planificateur peut réduire avant extraction. Chaque étape
   est vérifiée par 2F et par équivalence des membres dans 2G. Un produit
   de facteurs non constants abaisse le degré de chaque branche non nulle.
   Une extraction numérique seule doit encore conduire à un parcours utile.

Chaque méthode dispose de `maxNodes` (128 par défaut et au maximum, minimum 1)
partagé entre tous ses appels, racine comprise. `maxDepth` borne la profondeur
de 0 à 24 (défaut 24, racine à 0). La répétition d'une paire d'arbres sur la
pile active donne `RESOLUTION_CYCLE`, un dépassement donne `RESOLUTION_BUDGET`.
Les limites de 2E et 2F demeurent locales à chaque opération ou plan
(64 états, 32 étapes, recherche de 512 unités et 16 résultats par sondage).
Les deux tentatives de `both` ont des compteurs indépendants.

### Réunion et présentation

`unionSolutionSets(...sets)` dans `core/solutionSet.js` reçoit les ensembles
2G.1 de valeurs normalisées par 2D. Le vide est neutre et ℝ absorbant.
Le tri et le dédoublonnage emploient `compare` de 2D, qui compare aussi deux
radicaux différents par leurs signes puis leurs carrés exacts. Aucun repli
flottant. Une valeur hors domaine ne donne pas lieu à un tri approximatif.
Une branche non résolue empêche toute conclusion finie ou vide. Une preuve
de ℝ suffit à elle seule et seule cette branche est alors présentée.

`equationPresentation` conserve les options 2G.1, le déroulé vertical et
l'encadrement unique. Les rappels sont mutualisés et les ensembles longs
peuvent revenir à la ligne entre deux solutions. Voir le
[rapport de qualification 2G.2](rapport-2g2.md).

## 2G.3 — Forme canonique et changement d’inconnue

### API et activation

```js
import { transformAlgebra } from '../core/algebraTransformations.js';
import { solveEquation } from '../core/polynomialEquation.js';

const steps = transformAlgebra('2x²+3x-1', {method:'complete-square'});
const canonicalAst = steps.at(-1).ast;
const options = {resolutionStrategy:'auto', completeSquare:true, biquadratic:true};
const result = solveEquation('(x-1)(x^4-5x²+4)', '0', options);
const comparison = solveEquation('x²+3x-4', '0', {...options, resolutionStrategy:'both'});
```

La méthode 2E `complete-square` accepte une chaîne ou un AST, éventuellement
avec `path` et `maxSteps` (32 par défaut). Le sous-arbre choisi doit être un
polynôme univarié de degré exactement deux, dans le domaine de 2E. Un autre
degré entraîne `EXPECTED_QUADRATIC`. Les dénominateurs et exposants doivent
être constants sans lettre. Le calcul rationnel construit a(x+h)²+k avec
h=b/(2a) et k=c−ah². La signature polynomiale locale est contrôlée même
sous un facteur nul, puis la trace entière est vérifiée sans exiger une
forme développée. Une cible déjà identique conserve la seule étape initiale.
Le résultat peut être fourni à `planAlgebra` selon les règles rationnelles de 2F.

Dans `solveEquation`, les deux options booléennes valent **false** par défaut.
Elles requièrent un parcours explicite via `resolutionStrategy`. Sans cette
clé, le parcours 2G.1 reste inchangé. Les autorisations se transmettent aux
branches. `completeSquare` permet de construire un carré absent de l’écriture
initiale. Un carré déjà isolable appartient toujours à 2G.2. `biquadratic`
permet de changer d’inconnue indépendamment des moyens de résoudre le trinôme
auxiliaire. Une autorisation ne garantit donc pas un succès.

| Parcours | Effet des autorisations |
|---|---|
| direct | Après les cas directs historiques, autorise les deux nouvelles réductions. Aucun appel à 2F, y compris pour l’auxiliaire. |
| auto | Conserve d’abord les produits et puissances à zéro et les carrés visibles. Essaie ensuite la réduction autorisée correspondant au degré, sinon le plan 2F. L’auxiliaire suit la même politique. |
| factorization | Le produit ou la puissance reste obligatoire à la racine, même après retrait d’un scalaire. Si 2F ne trouve aucun plan sur un trinôme, il peut réessayer sur sa forme canonique avec les mêmes règles. Les branches libérées de cette obligation peuvent aussi employer les nouvelles réductions. |
| both | Compare les succès de direct et factorization par clé exacte et conserve les deux diagnostics selon 2G.2. |

La reconnaissance interne vérifie le support {2n,n,0} avec coefficient
dominant non nul. Seul n=2 déclenche une substitution. Le passage à zéro
utilise la différence exacte après annulation structurelle. L’équation
auxiliaire est vérifiée par reconstruction du polynôme en la lettre initiale.
Le parseur normalise la casse. La lettre interne est t (u si t est déjà
utilisée), affichée X dans la preuve. Le nœud `biquadratic` contient
`auxiliary`, `rejected` (valeurs strictement négatives), `returns` (preuves
pour les valeurs admissibles) et la réunion finale en l’inconnue initiale.
Le signe est calculé par `surdSign` avant toute extraction. Zéro donne une
seule solution. Un auxiliaire sans solution ou sans valeur admissible donne ∅.

### Limites et présentation

Les budgets 2G.2 restent inchangés. L’auxiliaire et chaque retour coûtent
une visite à la profondeur suivante, en plus de leurs propres descendants.
Les vérifications et plans gardent leurs plafonds locaux. Une réduction
choisie peut échouer sans recherche exhaustive d’autres écritures.
`unsupported/NO_ROUTE` distingue une voie absente de `limit` (budget ou
domaine exact). L’échec d’une branche ne produit aucune réunion partielle,
sous réserve de la preuve absorbante de ℝ de 2G.2.

2D extrait les racines des rationnels réduits positifs ou nuls p/q avec
pq ≤ 100 000 000. Une valeur auxiliaire positive irrationnelle produit
`limit/NESTED_RADICAL_LIMIT`, même si une simplification mathématique existe.
Les nombres u+v√d restent comparables exactement. La factorisation reste sur ℚ.
Le correcteur `createSolutionSetAnswerRule` ne reçoit que les ensembles
complets. Ses limites techniques conservent le verdict T2 `indeterminate`.

Le rendu vertical partage la trace entre progression et correction statique.
`correctionStyle`, `highlightTransformations` et `showIdentityFormula` gardent
leurs valeurs par défaut. Les rappels propres au lot apparaissent en style
détaillé si activés. Seul le résultat final est encadré.
Voir le [rapport 2G.3](rapport-2g3.md).
