# Calcul numérique avec une identité remarquable

Le générateur entraîne à calculer un produit de deux facteurs conjugués à l’aide de
`(a + b)(a − b) = a² − b²`. Il est utilisable avec zéro, un ou deux termes radicaux.
Le modèle DNB porte l’identifiant `dnb.difference-of-squares-evaluation` dans le
domaine **Calcul numérique**, sous **Identité remarquable**. Ces libellés
reprennent ceux de la question 3 du [sujet fixe dans le dépôt](../exercices/dnb/sujet_de_reference_num_1_septembre_2026_gen.js).

## Utilisation

```js
import { createDifferenceOfSquaresGenerator } from '../exercices/generators/differenceOfSquares.js';

const generate = createDifferenceOfSquaresGenerator({
  radicalCount: [0, 1, 2],
  allowedRadicands: [2, 3, 5, 7],
  allowNegativeResult: true,
  calculationProfile: 'mental'
});

const question = generate(random);
```

`random` est la fonction de tirage injectée par le consommateur et retourne un
nombre dans `[0, 1[`. `generate.drawData(random)` donne accès au tirage mathématique.
Pour obtenir le même tirage avec ces deux entrées, repartir de la même graine.
Un appel à `generate` consomme ensuite les tirages nécessaires au mélange du QCM.

| Paramètre | Valeur par défaut et effet |
|---|---|
| `radicalCount` | `1`. Accepte `0`, `1`, `2` ou une liste de ces valeurs. Chaque valeur sélectionnée est équiprobable. |
| `radicalPosition` | `'either'`. Avec un seul radical, choix équiprobable parmi les positions admissibles. `'a'` et `'b'` imposent une position. |
| `coefficientRange` | `[1, maximum du profil]`. Les deux bornes sont inclusives. |
| `radicandRange` | `[2, maximum du profil]`. Les deux bornes sont inclusives. |
| `allowedRadicands` | Absent. Liste de radicandes explicites, utilisable à la place de `radicandRange`. Les doublons sont retirés. |
| `allowNegativeResult` | `false`. Avec `true`, les deux signes sont admis. |
| `allowZeroResult` | `false`. Avec `true`, deux termes de même carré sont admis, y compris deux écritures différentes du même nombre. |
| `shuffleFactors` | `true`. Donne aux deux ordres des facteurs la même probabilité. Les rôles de `a` et `b` sont conservés. |
| `allowPerfectSquareRadicands` | `false`. Avec `true`, les carrés parfaits demandés peuvent être affichés sous la racine. La valeur `1` est possible si elle est demandée explicitement. |
| `calculationProfile` | `'written-easy'`. Applique les plafonds ci-dessous aux données et aux opérations. |
| `integerTermRange` | Absent. Intervalle entier positif inclusif pour les termes entiers, commun ou par rôle `{ a, b }`. En mode ordinaire, un rôle sans réglage conserve le domaine historique de `coefficientRange`. |
| `allowedIntegerTerms` | Absent. Liste d’entiers positifs distincts après déduplication, commune ou par rôle. Remplace `integerTermRange` pour le rôle indiqué. |
| `integerSquareStrategy` | `'ordinary'`. Activer `'decimal'` avec le profil mental et au moins la configuration sans radical. Le domaine entier par défaut de cette configuration devient `[1, 12000]`, filtré par les familles de carrés faciles. |
| `integerSquareFamilies` | En stratégie décimale, `['usual', 'tens', 'hundreds', 'thousands']`. Accepte aussi `'ending-five'`. Liste commune ou par rôle. |
| `mentalSmallTermMax` | `10`. Entier de 1 à 10. Borne le petit terme lorsque la stratégie décimale élargit la différence admissible. |
| `statementForm` | `'explicit'`. `'numeric'` exige `radicalCount: 0` et deux facteurs d’au moins 2. `'mixed'` propose les deux formes avec la même probabilité sur les couples compatibles et la forme explicite sur les autres. |

Les coefficients et les radicandes sont des entiers strictement positifs. Les
domaines demandés sont intersectés avec les plafonds du profil. La préparation
lève une `RangeError` pour chaque nombre de radicaux demandé qui ne dispose
d’aucun couple admissible. Avec `'either'`, une seule position admissible suffit.

## Profils de calcul

| Profil | Coefficient `k` | Radicande `n` | Produit `k²n` | Valeur absolue de la différence | Choix de difficulté |
|---|---:|---:|---:|---:|---|
| `mental` | 10 | 9 | 100 | 100 | Carrés usuels, produits inférieurs ou égaux à 100 et soustraction mentale. |
| `written-easy` | 12 | 12 | 240 | 200 | Carrés jusqu’à 12² et produits courts. Une soustraction peut se poser rapidement. |
| `written-intermediate` | 20 | 20 | 750 | 600 | Carrés et multiplications plus variés, avec des résultats intermédiaires d’au plus trois chiffres pour une soustraction posée. |
| `written-hard` | 30 | 30 | 2 400 | 2 000 | Produits et différences pouvant atteindre quatre chiffres. Les trois opérations restent réalisables à la main. |
| `calculator` | 99 | 99 | 980 000 | 980 000 | Deux coefficients et deux radicandes à deux chiffres peuvent demander plusieurs opérations sur de grands entiers. |

Les mêmes plafonds s’appliquent à chaque terme. Par exemple, deux radicaux
de coefficient 1 donnent des carrés qui se lisent directement sous les racines.

### Carrés faciles et soustraction en calcul mental

`usual` accepte les entiers de 1 à 12. `tens`, `hundreds` et `thousands`
classent un entier selon ses zéros finaux (au moins trois pour `thousands`).
Le préfixe obtenu après retrait de la puissance de dix de la famille doit être
compris entre 1 et 12, avec un plafond global de 12 000. Ainsi 50 est admis et
370 est écarté car 37² est hors des carrés usuels. `ending-five` accepte de 15 à
95. Pour `10n + 5`, le carré s’obtient en juxtaposant `n(n + 1)` et `25`.

Le plafond ordinaire de différence reste 100. Au-delà, un terme rond doit être
associé à un petit terme d’au plus 10, dont le carré vaut au plus 100. La
soustraction revient à retrancher un petit carré d’un bloc de centaines, même
si l’emprunt traverse des zéros. Quand le grand terme finit par 5, le petit est
limité à 5. Son carré se retranche de la terminaison `25` sans emprunt vers les
centaines. Les réglages de signe et de résultat nul continuent de s’appliquer.
Quand la série inclut des radicaux, ces configurations emploient leurs limites
ordinaires de coefficients, radicandes et carrés.

| Profil | Exemple en forme explicite |
|---|---|
| Mental, stratégie décimale | `(1 000 + 5)(1 000 − 5) = 1 000² − 5² = 1 000 000 − 25 = 999 975` |
| Posé facile | `(12 + 3)(12 − 3) = 144 − 9 = 135` |
| Posé intermédiaire | `(20 + 11)(20 − 11) = 400 − 121 = 279` |
| Posé difficile | `(30 + 13)(30 − 13) = 900 − 169 = 731` |
| Calculatrice | `(90 + 7)(90 − 7) = 8 100 − 49 = 8 051` |

Pour fixer les rôles et proposer la forme numérique, utiliser par exemple
`{ radicalCount: 0, calculationProfile: 'mental', integerSquareStrategy: 'decimal', allowedIntegerTerms: { a: [50], b: [2] }, statementForm: 'numeric' }`.
La correction suit `48 × 52 = (50 − 2)(50 + 2) = 50² − 2² = 2 500 − 4 = 2 496`
si la différence vient en premier. La forme explicite affiche le produit de
conjugués dès l’énoncé. Le mélange décide de la présentation après le tirage
mathématique. L’indexation des couples emploie des intervalles de carrés
disjoints. Elle stocke les termes et les lignes d’index, sans construire la
liste cartésienne des couples.

## Calcul, affichage et validation

Les données de la question conservent les termes `a` et `b`, chacun avec son
`coefficient`, son `radicand` (`null` pour un entier) et son `square`. Les carrés
des termes `k√n` valent `k²n`. Tous les calculs des résultats et des distracteurs
sont des opérations exactes sur des entiers dans les limites de `Number`.
La construction des couples, la permutation visuelle des facteurs et la
présentation constituent des étapes distinctes. Les données restent sérialisables
en JSON dans `sourceData`.

Pour préparer le tirage, les carrés de `b` sont ordonnés. Pour chaque terme `a`,
le générateur indexe les intervalles admissibles dans cet ordre. Il tire ensuite
uniformément un couple dans la configuration retenue. La préparation ne consomme
aucun aléa et le tirage n’emploie ni boucle de rejet ni tirage de secours.

En saisie directe, `createExactRationalAnswerRule` compare exactement la valeur
de l’entier, du décimal ou de la fraction équivalente. Par exemple, `13`, `+13`,
`13,00` et `26/2` sont acceptés pour 13. Le QCM utilise `createGeneratedQuestion`
et les identifiants de `questionFactory.js`. Les distracteurs sont issus de la
somme des carrés, de l’inversion du signe, de l’oubli du carré du coefficient ou
d’une mauvaise application de l’identité. Le choix reste à quatre propositions
distinctes lorsque certains distracteurs coïncident.

L’énoncé et les propositions sont entièrement composés en MathJax. La correction
réunit le produit, la différence de carrés, la soustraction et le résultat dans
la chaîne existante d’`equalityChainPresentation.js`. L’énoncé peut se replier
entre la consigne et le produit. L’énoncé et la correction peuvent se replier
entre les deux facteurs quand la largeur l’exige.
Le coefficient 1 reste implicite devant une racine.

| Exemples de produits | Corrections |
|---|---|
| Calculer `(12 + 3)(12 − 3)`. | `(12 + 3)(12 − 3) = 12² − 3² = 144 − 9 = 135` |
| Calculer `(5 + 2√3)(5 − 2√3)`. | `(5 + 2√3)(5 − 2√3) = 5² − (2√3)² = 25 − 12 = 13` |
| Calculer `(2√3 − 5)(2√3 + 5)`. | `(2√3 − 5)(2√3 + 5) = (2√3)² − 5² = 12 − 25 = −13` |
| Calculer `(3√2 + √5)(3√2 − √5)`. | `(3√2 + √5)(3√2 − √5) = (3√2)² − (√5)² = 18 − 5 = 13` |
| Calculer `(2 + √4)(2 − √4)`. | `(2 + √4)(2 − √4) = 2² − (√4)² = 4 − 4 = 0` |

## Configuration DNB proposée

Le registre associe le modèle à la série **Générale**. La question 3 du sujet de
référence de cette série mobilise directement l’identité dans un calcul avec
une racine carrée. Le modèle propose aussi un calcul entier et un produit à deux
radicaux. Le choix entre `mental` et `written-easy` est équiprobable. Les
radicandes possibles sont 2, 3, 5 et 7. Le résultat peut être positif ou négatif.
Les carrés de coefficients restent dans la liste des carrés usuels jusqu’à 12².
Ces limites visent la première partie de 20 minutes sans calculatrice.
[Sujet de référence n° 1](https://eduscol.education.gouv.fr/sites/default/files/document/dnb-sujet-de-reference-mathematiques-serie-generale-n01-129658.pdf) ·
[Modalités de l’épreuve à compter de 2027](https://www.education.gouv.fr/bo/2026/Hebdo4/MENE2623228N)

L’activation en série **Professionnelle** demanderait un choix pédagogique
dédié. Éduscol publie ce sujet de référence pour la série générale et précise que
les sujets professionnels tiennent compte de la spécificité des classes
concernées. La liste indicative commune de 2026 mentionne les carrés usuels et
sert de repère pour les bornes de calcul. Le produit de conjugués avec racines
est attesté par le sujet de référence de la série générale. Le calendrier du
nouveau programme du cycle 4 prévoit son application en troisième à la rentrée 2028.
[Éduscol, séries du DNB](https://eduscol.education.gouv.fr/5607/les-epreuves-du-dnb) ·
[Liste indicative d’automatismes 2026](https://www.education.gouv.fr/sites/default/files/2025-10/dnb-2026-liste-indicative-d-automatismes-susceptibles-d-tre-mobilis-s-lors-de-l-preuve-crite-de-math-matiques-s-ries-g-n-rale-et-professionnelle--442401.pdf) ·
[Calendrier des programmes](https://www.education.gouv.fr/bo/2026/Hebdo10/MENE2602912A)

| Banque personnalisée | Questions fixes | Modèles aléatoires | Total |
|---|---:|---:|---:|
| Générale | 107 | 11 | 118 |
| Professionnelle | 46 | 10 | 56 |
| Deux profils réunis | 153 | 11 | 164 |

## Étude sur 10 000 tirages

`node --test tests/differenceOfSquares.test.mjs` rejoue le registre DNB avec
le flux déterministe de graine initiale `2026`. Chaque tirage inclut les choix
de profil, de configuration, de couple, d’ordre des facteurs et de QCM.

| Mesure | Effectif |
|---|---:|
| Aucun radical | 3 380 |
| Un radical dans `a` | 1 736 |
| Un radical dans `b` | 1 652 |
| Deux radicaux | 3 232 |
| Résultat positif | 4 940 |
| Résultat négatif | 5 060 |
| Résultat nul | 0 |
| Calcul mental | 4 934 |
| Calcul posé facile | 5 066 |
| Facteurs dans l’ordre somme, puis différence | 4 976 |
| Facteurs dans l’ordre différence, puis somme | 5 024 |
| Tirage de secours | 0 |
| Résultats distincts | 379 |

L’extension a été vérifiée contre une empreinte SHA-256 établie avant
modification. Elle couvre, pour chacun des 10 000 tirages, la question
sérialisée, les réponses, les choix QCM dans leur ordre, la correction et le
compteur cumulatif d’appels aléatoires. L’empreinte reste
`63736d2ef116c71f9edad9c042a61fac860df15dd9fe34746ed4a286a64083c6` et le
compteur final reste à 80 000 appels.

## Vérifications et fichiers

Pour l’extension entière, les 42 tests Node ciblés passent. La fixture
`difference-carres-entiers` contient les cinq calculs demandés, le produit
numérique `48 × 52` et un témoin typographique jusqu’à `11 990 × 12 010`.
Les contrôles ciblés totalisent 690 observations source, 4 302 observations
Chromium sans écart à 320, 375 et 1 440 px et 27 PDF A4 conformes sur trois
graines en Direct, QCM et Mixte. Les quatre tests typographiques passent.
L’extension modifie le générateur, ses tests Node, la fixture MathJax, le test
typographique, le présent guide et l’inventaire local. Les totaux ci-dessous
correspondent à la vérification initiale du lot 2A.

```powershell
node --test tests/differenceOfSquares.test.mjs tests/dnbCustomPilots.test.mjs
node tests/helpers/checkMathJaxConformity.mjs source --suite perso --suite difference-carres-variantes
node tests/helpers/checkMathJaxConformity.mjs browser --suite perso --suite difference-carres-variantes
node tests/helpers/checkMathJaxConformity.mjs pdf --suite perso --suite difference-carres-variantes --seed 17 --seed 2026 --seed 98765
node --test --test-concurrency=1 tests/mathJaxTypographyBrowser.test.mjs tests/dnbCustomPilotsBrowser.test.mjs
```

La campagne source élargie aux consommateurs des chaînes d’égalités relève
zéro écart sur 1 803 observations. La campagne Chromium ciblée relève zéro
écart sur 4 074 observations à 320, 375 et 1 440 px. Les 54 PDF A4 contrôlés
couvrent Sujet, Correction et Archives en Direct, QCM et Mixte sur trois graines.
Les quatre tests typographiques Chromium passent, y compris les mesures de
ligne de base, de repli et d’intégralité dans la largeur imprimable A4.
Le contrôle des fichiers imprimés retrouve les glyphes et la pagination des six
PDF témoins du lot T1. Il retrouve aussi les mêmes glyphes entre Correction et
Archives pour la banque personnalisée complète et pour les six variantes.

Le parcours DNB personnalisé passe dans ses six combinaisons de modes aux trois
largeurs. Les neuf exports de session conservent les questions et l’ordre des
choix QCM à l’impression. Les empreintes des dix modèles précédents et des trois
entraînements DNB correspondent aux témoins. Avant le commit, la suite Node
complète a été exécutée sur la version finale incluant l’extension. Elle compte
1 224 réussites sur 1 251 tests. La liste de ses 27 échecs est strictement
identique à celle du lot 2A avant extension. Ces mêmes échecs avaient été
reproduits sur la référence `bdcb56b`. Cette vérification a été exécutée dans le
dépôt, sans copie temporaire.

- Générateur et intégration dans [`differenceOfSquares.js`](../exercices/generators/differenceOfSquares.js), [`dnbCustomQuestionGenerators.js`](../exercices/generators/dnbCustomQuestionGenerators.js) et [`equalityChainPresentation.js`](../exercices/equalityChainPresentation.js).
- Tests des données et de la banque dans [`differenceOfSquares.test.mjs`](../tests/differenceOfSquares.test.mjs), [`dnbCustomPilots.test.mjs`](../tests/dnbCustomPilots.test.mjs) et [`dnbCustomPilotsBrowser.test.mjs`](../tests/dnbCustomPilotsBrowser.test.mjs).
- Fixture et contrôles visuels dans [`mathJaxCases.mjs`](../tests/fixtures/mathJaxCases.mjs), [`mathJaxTypography.mjs`](../tests/helpers/mathJaxTypography.mjs), [`mathJaxTypographyBrowser.test.mjs`](../tests/mathJaxTypographyBrowser.test.mjs) et [`tests/README.md`](../tests/README.md).
- Documentation du lot dans ce guide et dans l’[inventaire local de conformité](../output/audit-automatismes-mathjax/inventaire.md).
