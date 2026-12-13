# Addition et soustraction de fractions

La Q1 du sujet de référence DNB de septembre 2026 propose de calculer
\(3/5 - 1/4\) et d'écrire le résultat sous forme irréductible. Le même module
couvre les sommes et les différences de fractions, y compris les dénominateurs
égaux et les situations avec des nombres négatifs. Le choix du PPCM, la
transformation de signes et la simplification sont mobilisés selon les données.
Ce paramétrage permet de travailler progressivement les automatismes sur les
fractions du [programme de mathématiques du cycle 4, BO du 5 mars 2026](https://www.education.gouv.fr/bo/2026/Hebdo10/MENE2602912A).

## Utilisation

`createFractionSumGenerator(options)` prépare les combinaisons faisables sans
consommer de tirage. La fabrique obtenue prend la fonction aléatoire du moteur.
Sa méthode `drawData(random)` produit les données mathématiques exactes en
`BigInt`, les coefficients multiplicateurs, la fraction au dénominateur commun
et le résultat réduit. La fabrication de la question complète ajoute le rendu,
la validation et le QCM. La question expose une version sérialisable des
données dans `sourceData`.

| Paramètre | Valeur par défaut et effet |
| --- | --- |
| `allowedOperations` | `["add", "subtract"]`. Liste non vide. |
| `denominatorRelations` | Les quatre relations définies ci-dessous. Sélection possible par liste. |
| `allowedDenominators` | Tous les entiers de 2 au maximum du profil. Accepte une liste explicite ou un intervalle inclusif `{ min, max }`. Le dénominateur 1 est possible sur demande. |
| `maxLCM` | PPCM maximal du profil. Un entier positif peut abaisser ce plafond. |
| `numeratorRange` | Valeurs absolues de 1 au maximum du profil. Intervalle inclusif `[min, max]` ou `{ min, max }`. Inclure 0 autorise une fraction initiale nulle si les autres réglages le permettent. |
| `irreducibleOperands` | `true`. À `false`, les opérandes réductibles et irréductibles sont possibles. Un opérande nul irréductible doit avoir 1 pour dénominateur. |
| `allowImproperFractions` | `false`. Les valeurs absolues des opérandes peuvent atteindre 1. `true` autorise aussi les valeurs strictement supérieures à 1. |
| `allowNegativeOperands` | `false`. Le seul motif de signes autorisé est alors `++`. |
| `signPatterns` | `["++"]`, ou les quatre motifs `++`, `+-`, `-+`, `--` si les opérandes négatifs sont activés. Un opérande nul relève du signe `+`. |
| `allowNegativeResult` | `false`. Ce réglage est indépendant du signe des opérandes. |
| `allowZeroResult` | `false`. Ce réglage autorise explicitement le résultat nul. |
| `allowIntegerResult` | `true`. Autorise un résultat entier non nul et l'écriture entière. Si seul le zéro est autorisé, la réponse reste fractionnaire (`0/1` et formes équivalentes selon la validation). |
| `requireSimplification` | `false`. À `true`, le PGCD du numérateur brut et du PPCM doit être supérieur à 1. Ce réglage agit sur le tirage. |
| `requireIrreducible` | `true`. Ce réglage agit sur la saisie et la formulation de la consigne. Les distracteurs sont toujours de valeurs différentes. |
| `calculationProfile` | `written-easy`. S'applique avec tous les autres réglages. |

`equal` désigne des dénominateurs égaux. `multiple` désigne deux
dénominateurs distincts dont l'un divise l'autre. `coprime` désigne des
dénominateurs premiers entre eux, hors des deux premiers cas.
`non-coprime` désigne des dénominateurs de PGCD supérieur à 1, sans
multiplicité. Les quatre catégories sont disjointes, y compris lorsque 1
est autorisé.

Le tirage choisit une opération, une relation, des signes et une paire
ordonnée de dénominateurs parmi les combinaisons faisables, puis des
numérateurs compatibles. La préparation rejette une opération, une relation
ou un motif explicite sans aucun tirage possible. Chaque combinaison du
produit cartésien des paramètres peut avoir sa propre faisabilité. Les
limites du profil s'appliquent même lorsqu'une liste ou un intervalle plus
large est fourni.

La consigne suit les options de forme. Pour un résultat entier égal à 2,
`2` et `2/1` sont valides. `4/2` et `8/4` le sont également lorsque
l'irréductibilité est facultative. Une valeur fractionnaire est attendue
sous forme de fraction, par exemple `1/2` pour un résultat de 0,5.
Le correcteur mutualisé conserve les contrôles de saisie existants ainsi
que la normalisation du signe moins.

## Profils de calcul

Les limites portent sur les valeurs absolues des numérateurs. Le coefficient
multiplie un numérateur pour le ramener au PPCM. Le facteur de simplification
s'applique aux résultats strictement fractionnaires. Le calcul d'un entier
est déjà borné par le PPCM et le numérateur brut.

| Profil | Dénominateur | Numérateur initial | PPCM | Coefficient | Numérateur ramené au PPCM | Numérateur brut | Facteur de simplification |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Calcul mental (`mental`) | 9 | 8 | 12 | 3 | 18 | 24 | 6 |
| Calcul posé facile (`written-easy`) | 12 | 10 | 30 | 5 | 35 | 50 | 12 |
| Calcul posé intermédiaire (`written-intermediate`) | 16 | 14 | 60 | 8 | 80 | 120 | 24 |
| Calcul posé difficile (`written-hard`) | 22 | 20 | 132 | 12 | 180 | 250 | 60 |
| Calculatrice (`calculator`) | 30 | 30 | 400 | 25 | 600 | 900 | 400 |

Par exemple, la paire 7 et 11 dépasse les limites du calcul posé facile
par son PPCM (77) et ses coefficients (11 et 7). Les réglages de signe,
de relation et de forme peuvent resserrer chacun des profils.

## Configuration initiale du DNB

| Identifiant permanent | Domaine | Sous-domaine | Opération |
| --- | --- | --- | --- |
| `dnb.fraction-addition` | Calcul numérique | Addition de fractions | Addition |
| `dnb.fraction-subtraction` | Calcul numérique | Soustraction de fractions | Soustraction |

Chaque modèle est partagé par les profils Général et Professionnel. Le profil
de calcul est choisi avec la même probabilité entre Calcul mental et Calcul
posé facile à chaque génération de données. Le registre conserve Calcul posé
facile comme profil de référence et expose les deux profils admissibles.
Les opérandes sont irréductibles et non nuls. Les deux modèles DNB activent
`allowImproperFractions` pour autoriser des opérandes de valeur absolue
supérieure à 1 dans les limites numériques du profil tiré.
Les quatre relations et les quatre configurations de signes sont
possibles dans la limite du profil de calcul. Le résultat peut être positif
ou négatif, fractionnaire ou entier, et doit être non nul. La réponse doit
être irréductible ou entière. La simplification est possible selon le
tirage.

Le moteur conserve les données, l'ordre des propositions et la correction
pour la session et ses exports. **Recommencer** renouvelle les données des
modèles déjà sélectionnés. **Nouvelle série** relance la sélection.

## Exemples de corrections

| Situation | Chaîne d'égalités après « Réponse : » |
| --- | --- |
| Dénominateurs égaux | \(1/4 + 1/4 = 2/4 = 1/2\) |
| Second opérande négatif et dénominateurs multiples | \(1/3 - (-1/6) = 1/3 + 1/6 = 2/6 + 1/6 = 3/6 = 1/2\) |
| Dénominateurs premiers entre eux | \(3/5 - 1/4 = 12/20 - 5/20 = 7/20\) |
| Diviseur commun sans multiplicité | \(5/8 + 7/12 = 15/24 + 14/24 = 29/24\) |
| Résultat entier | \(1/3 + 2/3 = 3/3 = 1\) |

Le module réutilise le PGCD, la réduction et la comparaison rationnelles,
`createExactRationalAnswerRule`, les validateurs de forme et le rendu des
chaînes d'égalités. La correction est composée dans un bloc MathJax et
peut se replier aux signes d'égalité sur petit écran. Le QCM utilise des
erreurs usuelles, vérifie l'unicité des valeurs exactes et complète au
besoin les choix avec des numérateurs voisins au dénominateur commun.
