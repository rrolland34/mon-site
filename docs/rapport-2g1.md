# Lot 2G.1 — Résolution affine généralisée

## État initial et périmètre

Arbre propre avant intervention, HEAD 1fabb4b. Le rapport 2F.4 versionné
inclut 2F.4 bis et son dernier complément sur les exposants. Aucun changement
de série, de modèle DNB, de données pédagogiques ou de test historique.
Les témoins ne sont accessibles que depuis les tests.

## Décisions

Le [contrat des interfaces](moteur-algebrique.md#2g1--équations-polynomiales-à-une-inconnue-réelle)
sépare analyse, reconnaissance, choix du parcours, transformations, résolution
et présentation. La projection polynomiale exacte sert au diagnostic, sans
remplacer les AST initiaux. Le seul parcours actif accepte une différence de
degré au plus un, zéro compris. Les développements utilisent 2E. Les puissances
de sommes se décomposent en carré et produits successifs. Les étapes associées
aux opérations sur les deux membres vérifient également le facteur appliqué à
leur différence. La résolution finale passe par solveLinearEquation de 2B.

La règle de réponse commune utilise les ensembles de 2C, les nombres de 2D
et les trois verdicts de T2. Le rendu de 2G.1 se limite aux solutions
rationnelles, au vide et aux réels. Les deux seules adaptations des modules
historiques exposent les fragments et formules de algebraPresentation.js et
le constructeur de classes MathJax de linearEquationPresentation.js.

## Vérification indépendante

Vérification algébrique indépendante avec Δ égal au premier membre moins le second.
La ligne H utilise six fois la différence pour éliminer les dénominateurs.

| Témoin | Expression à annuler | Résultat attendu et observé |
|---|---|---|
| A | 3x − 15 | {5} |
| B | x + 8 | {−8} |
| C | 5x − 10 | {2} |
| D | 6x − 12 | {2} |
| E | −1 | ∅ |
| F | 0 | ℝ |
| G | −4x − 8 | {−2} |
| H | 3(x + 1) − 2(2x − 3) = 9 − x | {9} |
| I | −5x − 5 | {−1} |
| J | 0 | ℝ |
| K | −1 | ∅ |
| L | x² + 3x − 4 | unsupported, sans solutions annoncées |

La campagne construit P(t) + a(t − r) = P(t), avec P(t) = tⁿ + 4t,
n dans {2, 3, 5}, a dans {−7, −2, 1, 3, 11} et r entier de −12 à 12.
Comme a est non nul, la réponse indépendante est toujours {r}. Les 375 cas
passent sans tirage aléatoire.

## Qualification exécutée

- 17 tests Node dans `tests/polynomialEquation.test.mjs`, dont la campagne,
  les étapes falsifiées, les statuts techniques, checkAnswerSmart, les deux
  styles et sourceManifest/sourceIssues pour chaque étape.
- 135 tests historiques réussis dans linearEquation, zeroProductEquation,
  squareEquation, algebraExact, algebraTransformations, algebraStrategies,
  algebraFactorization, evaluationResult, validationLimits, dnbCustomPilots
  et factorExtensions. Filtre Node `--test-skip-pattern="10 000|campagne DNB|chaque rang"`
  pour écarter les campagnes lourdes.
- 30 autres tests historiques réussis dans algebraExpression et
  algebraFactorGenerator. Les empreintes vérifiées par ces suites, notamment
  celles des quatorze générateurs et des modèles de calcul littéral, restent
  identiques. Aucune référence actualisée.
- `tests/polynomialEquationBrowser.test.mjs` réussi avec Playwright et Chrome.
  B, D, E, F, G et H en Réponse et Diaporama à 320, 375 et 1440 px, dans
  les deux styles. Progression en Diaporama, contenu MathJax, alignement,
  tailles, lignes de base, couleurs et débordements vérifiés. Quatre PDF A4
  produits (Corrigé et Archives dans les deux styles). Contrôle du DOM
  imprimé et des MediaBox, examen visuel du cube sur mobile et de la
  première page du corrigé détaillé. Pas de relecture visuelle exhaustive.
  Le contrôle initial a révélé un débordement de 16 px sur H à 320 px et
  un calcul entièrement rouge à l'impression. Les styles locaux réservent
  10 px de marge mobile de chaque côté et distinguent les termes en rouge
  du reste du calcul imprimé en noir.
- `git diff --check` sans erreur. Aucune copie de dépôt. Captures et PDF
  temporaires dans le dossier local contrôlé par mathJaxOutputDirectory.

## Limites et suites

Les budgets polynomiaux de 2E s'appliquent aussi aux vérifications.
Chaque membre dispose d'un parcours 2E borné à 32 étapes avec détection
des cycles, précédé au besoin d'une décomposition de puissances.
Les arbres de transformation sont limités à 1 024 nœuds et 120 niveaux,
les distributions à 64 produits par opération. La phase affine ajoute au
plus quatre étapes sans boucle de recherche. Une identité telle que
(x + 1)⁸ = (x + 1)⁸ peut donc atteindre une limite de développement,
même si sa différence exacte est nulle. Dans ce cas aucun résultat partiel
n'est livré. La qualification mobile ne garantit pas la tenue d'une
fraction arbitrairement longue.

Les futurs parcours pourront examiner initial avant tout développement
pour 2G.2, ou utiliser delta pour 2G.3. Aucune stratégie de factorisation,
récursion de produits, forme canonique ou équation bicarrée ajoutée.
La qualification générale, les générateurs et l'audit transversal restent
hors de ce lot. Validation humaine attendue.
