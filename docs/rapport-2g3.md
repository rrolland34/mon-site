# Lot 2G.3 — Forme canonique et équations bicarrées

Départ vérifié sur main propre, 119c94366a5ea518a30874c4221658db282b3c31,
28 commits devant origin/main. Le lot reste limité au moteur, à la présentation,
à la documentation et aux tests. Aucun changement de série, de modèle DNB,
de menu, de générateur ou de charte PDF.

## Choix et fichiers

- `core/algebraTransformations.js` ajoute la méthode autonome `complete-square`.
  La forme retenue a(x+h)²+k simplifie les signes et permet à 2D d’isoler
  directement le carré. Les coefficients sont des rationnels exacts.
- `core/polynomialEquation.js` étend le parcours 2G.2 par deux autorisations
  indépendantes, `completeSquare` et `biquadratic`, désactivées par défaut.
  Ce choix préserve les quatre stratégies et les refus historiques.
  Aucun budget étendu. Chaque sous-équation partage le compteur du parcours.
  Un deuxième appel à 2F sur le trinôme canonique est possible après absence
  de plan en factorisation imposée. Sur A, les deux preuves concordent.
- `exercices/algebraPresentation.js` permet de nommer la lettre dans les
  fragments de la preuve auxiliaire. `exercices/polynomialEquationPresentation.js`
  présente X, sa condition de signe, les rejets et les retours. Le choix
  interne t ou u évite une collision due à la normalisation des majuscules.
  La correction statique reprend toutes les étapes progressives.
- `tests/fixtures/canonicalEquation.mjs`, `tests/canonicalEquation.test.mjs`
  et `tests/canonicalEquationBrowser.test.mjs` portent les attentes, campagnes
  et contrôles de rendu. Le correcteur existant compare déjà les ensembles
  exacts et distingue les limites techniques. Il est réutilisé sans changement.
- `docs/moteur-algebrique.md` décrit les [options et limites](moteur-algebrique.md#2g3--forme-canonique-et-changement-dinconnue).
  `docs/rapport-2g3.md` consigne la qualification.

## Témoins et vérifications indépendantes

Résultats observés en auto avec les deux autorisations. La colonne centrale
donne une réduction indépendante qui détermine toutes les racines réelles.
Pour les bicarrées, X=x² impose X≥0. Chaque valeur positive donne deux
racines opposées, zéro une seule. Les valeurs négatives sont éliminées.

| Cas | Contrôle indépendant | Résultat du moteur |
|---|---|---|
| A | (x+4)(x−1)=0 | −4 et 1 |
| B | soustraction de 2x+4, puis A | −4 et 1 |
| C | 2(x−1)(x−3)=0 | 1 et 3 |
| D | opposé de C | 1 et 3 |
| E | (2x+3)²=0 | −3/2 |
| F | (x+1)²=−4 | ∅ |
| G | (x+1)²=2 | −1±√2 |
| H | (4x+3)²=17 | (−3±√17)/4 |
| I | (x−1)(x−2)=0 après multiplication par 2 | 1 et 2 |
| J | (2x−1)(x+1)=0 après multiplication par 4 | −1 et 1/2 |
| K | x(x−5)=0 | 0 et 5 |
| L | annulation structurelle du cube, puis A après transposition | −4 et 1 |
| M | (X−1)(X−4)=0 | −2, −1, 1, 2 |
| N | (X+2)(X−1)=0 | −1 et 1 |
| O | X(X−4)=0 | −2, 0, 2 |
| P | (X−2)²=0 | −√2 et √2 |
| Q | (X+1)(X+4)=0 | ∅ |
| R | X=2±√2 | limit, NESTED_RADICAL_LIMIT |
| S | puissance nulle, voie structurelle en auto | 0 |
| T | M multiplié par 2 | −2, −1, 1, 2 |
| U | opposé de M | −2, −1, 1, 2 |
| V | moitié de M | −2, −1, 1, 2 |
| W | X=−2±√2, deux valeurs négatives car 2<4 | ∅ |
| X | X=3±2√2=(√2±1)² | limit, NESTED_RADICAL_LIMIT |
| Y | terme cubique non nul | unsupported, NO_ROUTE |
| Z | facteur x−1 et M, 1 déjà présent | −2, −1, 1, 2 |

R a quatre racines ±√(2±√2). Si 2±√2 était le carré de u+v√2
avec u et v rationnels, sa norme 2 serait le carré rationnel (u²−2v²)².
Le terme irrationnel impose ici le corps de √2. En revanche les quatre
racines de X, ±(√2−1) et ±(√2+1), sont représentables. 2D ne sait extraire
que la racine d’un rationnel. Le même diagnostic opérationnel couvre les
deux cas sans affirmer une impossibilité pour X. Aucun ensemble partiel livré.

Le témoin S de 2G.2 reste refusé sans activation. Avec la forme canonique,
(x−1)(x²+3x−4)=0 donne −4 et 1. Les autres contrôles incluent le degré
abaissé, la transposition, une somme commune de degré 128, une entrée
invalide éliminable en apparence, les signes et fractions, un carré visible,
une limite récursive et le seuil 100 000 000 puis 100 000 001 de 2D.

## Qualification exécutée

- 31 tests Node propres au lot. Sur les succès A à Z, contrôle des transitions
  et des ensembles complets, du correcteur et des sources MathJax dans les
  deux styles. Vérifications supplémentaires des traces, options interdites,
  modes de factorisation, budget partagé, déduplication, import sans tirage,
  diagnostic T2 SOLUTION_LENGTH_LIMIT et encadrement unique.
- Dans ces tests, 165 trinômes construits sous la forme a((x−h)²−r)
  avec h entier de −5 à 5 et a parmi −3, 1, 2. Les cinq valeurs de r
  donnent 66 cas à deux racines entières distinctes (r=1 ou 9),
  33 racines doubles (0), 33 paires irrationnelles (2) et 33 ensembles
  vides (−1). Les attentes proviennent du centre et de l’écart prescrits.
  Les 21 bicarrées (X−u)(X−v) couvrent toutes les paires non ordonnées
  avec répétition parmi −3, −1, 0, 1, 4, 9. Table indépendante des
  antécédents et réunion ordonnée. Les 186 comparaisons passent.
- 212 tests historiques ciblés réussis sous Node 24, dont les deux
  qualifications navigateur 2G.1 et 2G.2. Sélection linearEquation,
  zeroProductEquation, squareEquation, algebraExact, algebraTransformations,
  algebraStrategies, algebraFactorization, evaluationResult, validationLimits,
  dnbCustomPilots, factorExtensions, algebraExpression, algebraFactorGenerator,
  polynomialEquation, recursiveEquation et les deux tests navigateur associés
  à ces derniers. Même filtre `--test-skip-pattern="10 000|campagne DNB|chaque rang"`.
  Aucune empreinte modifiée.
- Un test Chromium 2G.3 réussi via Playwright et Chrome, protocole partagé
  qualifyEquations. Témoins I, H, D, F, M, N, W et Z, Réponse et Diaporama,
  320, 375 et 1440 px, détaillé et concis, soit 96 présentations. Contrôles
  MathJax, progression, alignements, lignes de base, couleurs et largeur.
  Corrigé et Archives dans chaque style, quatre PDF A4 de 7 pages en
  détaillé et 6 en concis. Les huit questions et conclusions figurent dans
  chacun. Relecture ciblée de H et N à 320 px, du Corrigé détaillé pages
  1, 4 et 7 et des Archives concises page 3. Les fractions et les ensembles
  restent lisibles, avec repli des longues expressions sur mobile.
  Un contrôle complémentaire par pdftotext a émis des avertissements d’accès
  au cache MiKTeX dans le bac à sable. L’extraction du texte, la lecture
  des dimensions et le rendu des pages par Poppler ont abouti.
  Fichiers temporaires hors dépôt et hors OneDrive. Aucune copie du dépôt.
- Total de 244 tests réussis, aucun échec ni test ignoré dans la sélection.
  `git diff --check` sans erreur, avertissements Git de conversion LF/CRLF.

## Limites et arrêt

Pas de résolution générale en degré supérieur, de décomposition générale
des radicaux imbriqués ni de factorisation à coefficients irrationnels.
La recherche ne parcourt pas toutes les méthodes possibles. La qualification
visuelle porte sur les témoins choisis. Aucun changement d’architecture
imprévu ni régression détectée dans la sélection. Campagne générale et audit
transversal hors périmètre. Aucun commit, push ou déploiement.
Validation humaine attendue.
