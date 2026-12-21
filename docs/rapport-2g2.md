# Lot 2G.2 — Résolution par factorisation et stratégies récursives

Départ sur main propre, 8916a4d20c65d9bf6923a00f523a29ed9d766d03,
27 commits d'avance sur origin/main. Aucun générateur, modèle DNB ou
changement de série. Les questions de qualification restent dans tests.

## Décisions

Le [contrat des stratégies](moteur-algebrique.md#2g2--stratégies-de-résolution-sur-les-réels)
décrit les options, statuts, preuves et budgets. Le choix explicite de
`resolutionStrategy` préserve les appels historiques à deux arguments,
y compris les témoins 2G.1 qui attendent une limite ou un refus. Le solveur
direct des configurations 2D reste intact.

- `core/polynomialEquation.js` orchestre la lecture structurelle, les étapes
  2E, les calculs 2B et 2D et les plans 2F. La récursion généralise le produit
  nul au-delà du domaine affine de 2C. Aucune division par l'inconnue.
- `core/solutionSet.js` réunit les valeurs exactes, avec le comparateur
  et la représentation normalisée de 2D.
- `exercices/polynomialEquationPresentation.js` compose les corrections
  progressives et statiques. `exercices/generators/squareEquationPresentation.js`
  expose uniquement la fonction existante de rendu des radicaux.
- `tests/fixtures/recursiveEquation.mjs`, `tests/recursiveEquation.test.mjs`
  et `tests/recursiveEquationBrowser.test.mjs` portent les nouveaux témoins.
  Le protocole de `tests/polynomialEquationBrowser.test.mjs` est mutualisé
  dans `tests/helpers/qualifyEquations.mjs` avec les mêmes assertions.

## Vérification indépendante

Les réductions suivantes donnent directement les ensembles attendus,
sans substitution des seules racines trouvées. Les résultats en mode
automatique correspondent aux 22 attentes, refus compris.

| Cas | Justification | Solutions |
|---|---|---|
| A | 4x(x−3) | {0 ; 3} |
| B | (x−2)(4x+6) | {−3/2 ; 2} |
| C | (3x−5)(3x+5) ou x² = 25/9 | {−5/3 ; 5/3} |
| D | (2x+3)² | {−3/2} |
| E | 2x(x−3)(x+3) | {−3 ; 0 ; 3} |
| F | 2x²−6x | {0 ; 3} |
| G | 4x² = 25 | {−5/2 ; 5/2} |
| H | (2x+3)² | {−3/2} |
| I | x(x²−2) | {−√2 ; 0 ; √2} |
| J | x² = 2 ou 9, ou 2x = −1 | {−3 ; −√2 ; −1/2 ; √2 ; 3} |
| K | x = 3 ou 2x = −1 | {−1/2 ; 3} |
| L | (x−2)³(x+2) | {−2 ; 2} |
| M | x²+1 strictement positif | {3} |
| N | facteur nul pour tout réel | ℝ |
| O | deux facteurs strictement positifs | ∅ |
| P | soustraction des deux termes identiques | ℝ |
| Q | 3x = 12 | {4} |
| R | x(x−1−2) | {0 ; 3} |
| S | à la main (x−1)²(x+4), donc −4 aussi | unsupported, aucun ensemble livré |
| T | (x+3)(8x−2+2x+5) | {−3 ; −3/10} |
| U | x² = 8 ou 2 | {−2√2 ; −√2 ; √2 ; 2√2} |
| V | les deux facteurs imposent x² = 8 | {−2√2 ; 2√2} |

Le parcours direct réussit C, G, N, P et Q. La factorisation réussit
tous les cas sauf P, Q et S. Les deux méthodes concordent sur C, G et N.
Sur C, auto isole le carré et la factorisation utilise les conjugués.
Les règles peuvent interdire cette dernière voie. Les tests distinguent
aussi méthode absente et seconde méthode interrompue.

## Qualification ciblée

Exécution finale commune avec Node 24, Playwright et Chrome, 212 tests
réussis, zéro échec et zéro test ignoré dans la sélection.

- 28 tests 2G.2. Contrôles de sources MathJax par étape dans les deux styles,
  comparaison des clés, vérification des traces, limites, import sans tirage,
  signes, règles et fractions. La campagne compose 54 produits à partir de
  r entier de −4 à 4, d'une multiplicité 1, 2 ou 7, avec ou sans ajout de
  (t+1)³² aux deux membres. Les autres facteurs imposent 1/2, ±√2, une
  répétition de r et un facteur strictement positif. Chaque itération
  vérifie aussi (t+3)(t−3) = r²−9 par développement, soit 9 valeurs de r
  et 5 seconds membres distincts.
- 182 tests historiques dans linearEquation, zeroProductEquation,
  squareEquation, algebraExact, algebraTransformations, algebraStrategies,
  algebraFactorization, evaluationResult, validationLimits, dnbCustomPilots,
  factorExtensions, algebraExpression, algebraFactorGenerator et
  polynomialEquation. Filtre `--test-skip-pattern="10 000|campagne DNB|chaque rang"`
  comme en 2G.1. Les empreintes couvertes sont inchangées.
- Deux tests navigateur, 2G.1 et 2G.2. En 2G.2, C, E, I, K, Q, T, J et U
  couvrent double méthode, récursion, puissance, annulation et ensembles
  mixtes ou longs. Réponse et Diaporama à 320, 375 et 1440 px, styles
  détaillé et concis. Progression, rendu MathJax, alignement, lignes de
  base, couleurs, largeur et format A4 contrôlés. Quatre PDF par lot,
  Corrigé et Archives dans les deux styles. Sorties temporaires hors dépôt.
  Relecture visuelle ciblée sur mobile et sur les premières pages détaillées.
  Le contrôle sur U a révélé un débordement de 7 px à 320 px, résolu par
  le retour à la ligne entre valeurs de 2C. Sur C, le titre occupait seul
  la première page. L'espacement local et un corps de 0,92 em dans les
  corrections imprimées permettent de conserver les deux méthodes ensemble.
  La charte générale d'export reste inchangée.

Le contrôle `git diff --check` est sans erreur. Git signale seulement la
conversion habituelle de LF en CRLF.

## Limites et suites

Les budgets sont partagés entre branches, avec 128 visites et 24 niveaux
par méthode au maximum. Une branche inachevée bloque toute réunion sauf
preuve de ℝ. La comparaison reste exacte pour les valeurs normalisées 2D.
Le produit du numérateur et du dénominateur du radicande réduit est borné
à 100 000 000. La recherche suit le premier plan proposé par 2F. Un refus
ne démontre donc aucune impossibilité mathématique. La validation visuelle
ne garantit pas la tenue d'une expression arbitrairement longue.

Pour 2G.3, les futurs parcours pourront exploiter la différence projetée
après simplification et réutiliser les branches et réunions. Aucune mise
sous forme canonique, substitution bicarrée ou méthode générale des trinômes
dans ce lot. Qualification complète réservée à 2G.4. Validation humaine attendue.
