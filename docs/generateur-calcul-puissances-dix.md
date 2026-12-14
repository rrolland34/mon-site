# Sommes et différences de termes en puissances de 10

La Q2 du sujet de référence DNB de septembre 2026 propose le calcul
`3,1 × 10² − 5 × 10 + 2,1 × 10⁻¹ = 310 − 50 + 0,21 = 260,21`.
Le générateur travaille le déplacement de la virgule, les signes et le calcul
de la valeur numérique de l’expression. Cette compétence relève des automatismes
sur les nombres décimaux et les puissances de 10 du cycle 4. Le programme publié
en mars 2026 entre en vigueur en 5e à la rentrée 2026, en 4e à la rentrée 2027 et
en 3e à la rentrée 2028. Le réglage DNB vise une résolution sans calculatrice.
[Programme de mathématiques du cycle 4, BO du 5 mars 2026](https://www.education.gouv.fr/bo/2026/Hebdo10/MENE2602912A)

## Utilisation

`createPowerOfTenExpressionGenerator(options)` prépare les listes compatibles et
vérifie leur faisabilité sans consommer d’aléa. La fabrique obtenue prend la
fonction aléatoire du moteur. Sa méthode `drawData(random)` produit les données
mathématiques sérialisables. Chaque terme indique un coefficient signé en
chaîne décimale, un exposant, son opération et sa valeur avant application de
l’opération. Le résultat est une chaîne décimale exacte. Les indicateurs
`overlap` et `fallback` servent aux contrôles de génération.

| Paramètre | Valeur par défaut et effet |
|---|---|
| `termCount` | `[2, 3, 4]`, borné à deux ou trois termes pour le Calcul mental. Accepte un entier ou une liste de tailles compatibles. |
| `exponentRange` | Intervalle inclusif du profil. Accepte `[min, max]` ou `{ min, max }`. |
| `allowedExponents` | Tous les exposants du profil dans l’intervalle demandé. Une liste explicite restreint cette sélection. |
| `coefficientRange` | Valeurs absolues de 1 au plafond du profil. Intervalle inclusif, avec bornes décimales françaises ou canoniques. Utiliser des chaînes pour spécifier exactement les bornes décimales. Les coefficients sont non nuls. |
| `coefficientDecimalPlaces` | Tous les nombres de décimales du profil, de 0 au maximum. Accepte un entier ou une liste. Les décimales sont comptées après suppression des zéros finaux. |
| `allowedOperations` | `["add", "subtract"]`. Chaque signe d’opération est choisi séparément. |
| `allowNegativeCoefficients` | `false`. Autorise les coefficients négatifs à `true`. |
| `allowRepeatedExponents` | `false`. À `true`, un exposant peut être répété. Les expressions à exposants distincts restent possibles. |
| `allowNegativeResult` | `false`. Contrôle le signe du résultat après le calcul. |
| `allowZeroResult` | `false`. Autorise le résultat nul indépendamment des annulations entre termes. |
| `allowIntegerResult` | `true`. Autorise les résultats entiers non nuls. Le cas de zéro relève de `allowZeroResult`. |
| `allowTrivialCancellation` | `false`. Exclut deux contributions opposées de même valeur exacte, même si leurs coefficients ou exposants diffèrent. |
| `requireCanonicalDecimal` | `false`. Accepte les zéros finaux. À `true`, applique le contrôle canonique du site, avec une consigne adaptée. |
| `showZeroExponent` | `false`. À `true`, affiche explicitement la puissance d’exposant 0. |
| `showOneExponent` | `false`. À `true`, affiche explicitement la puissance d’exposant 1. |
| `simplifySigns` | `true`. Combine le signe de l’opération et celui du coefficient à l’affichage. À `false`, conserve les parenthèses autour d’un terme négatif suivant une opération et montre la simplification des signes dans la correction lorsqu’elle change l’écriture. |
| `calculationProfile` | `"written-easy"`. Ses plafonds se combinent avec les contraintes demandées. |

Une taille ou une précision incompatible avec le profil est signalée. Les
bornes de coefficients et d’exposants restreignent les valeurs admissibles à
l’intérieur des limites du profil. La précision disponible pour un coefficient
dépend aussi de l’exposant, afin de borner les décimales du terme obtenu.

Les combinaisons d’exposants sont d’abord préparées comme des listes ordonnées
par valeur, puis l’ordre des termes est mélangé au tirage. Les précisions
disponibles sont échantillonnées avant les coefficients. Un tirage complet peut
être écarté par les contraintes de signe, de résultat, d’annulation ou de
colonnes occupées. Chaque taille sélectionnée dispose d’un témoin exact ou
déclenche une erreur de configuration. Après 64 tentatives au plus, la
fabrique peut utiliser le témoin compatible préparé pour cette taille.

## Profils de calcul

| Profil | Termes max. | Exposants | Écart max. | Décimales du coefficient | Coefficient max. | Chiffres entiers du terme | Décimales du terme et du résultat | Chiffres entiers du résultat | Colonnes superposées max. |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| Calcul mental (`mental`) | 3 | −2 à 2 | 3 | 1 | 9 | 3 | 2 | 4 | 2 |
| Calcul posé facile (`written-easy`) | 4 | −3 à 3 | 5 | 2 | 10 | 4 | 4 | 5 | 4 |
| Calcul posé intermédiaire (`written-intermediate`) | 4 | −4 à 4 | 7 | 2 | 20 | 6 | 6 | 7 | 6 |
| Calcul posé difficile (`written-hard`) | 4 | −5 à 5 | 9 | 2 | 50 | 7 | 7 | 8 | 8 |
| Calculatrice (`calculator`) | 4 | −6 à 6 | 12 | 3 | 25 | 8 | 9 | 9 | 17 |

Une colonne superposée contient des chiffres non nuls dans au moins deux
termes une fois les virgules alignées. Ce plafond borne le travail à
l’alignement et les occasions de retenue ou d’emprunt. Des retenues peuvent
aussi se propager à des colonnes voisines. Les paramètres de signe et
d’opération permettent d’ajuster séparément la difficulté liée aux signes.
Les bornes de valeur des termes et du résultat s’appliquent en valeur absolue.

## Configuration initiale proposée pour le DNB

`dnb.power-of-ten-expression` appartient à **Calcul numérique → Puissances**.
Le même modèle est disponible en Général et en Professionnel et ne compte
qu’une fois dans le réservoir commun.

Les profils Calcul mental et Calcul posé facile sont choisis à parts égales.
Le premier choisit entre deux et trois termes. Le second choisit entre deux,
trois et quatre termes. Les exposants demandés sont compris entre −3 et 3
et les coefficients entre 1 et 9,99, avec les bornes plus étroites du Calcul
mental. Addition et soustraction sont disponibles. Les coefficients négatifs
et les résultats négatifs ou entiers sont autorisés. Le résultat nul et les
annulations triviales sont exclus. La consigne demande l’écriture décimale
et le correcteur accepte les zéros finaux.

Le registre active explicitement `simplifySigns`. Par exemple,
`6,8 × 10⁻¹ + 4,4 − 7,7 × 10² = 0,68 + 4,4 − 770 = −764,92`.

Pour 25 % des questions, le registre choisit une configuration qui autorise
des exposants répétés. Ce réglage donne une possibilité de
répétition sans l’imposer. Sur 10 000 questions avec la graine `20261214`,
la répétition est observée dans 13,55 % des questions, dont 13,18 % en Calcul
mental et 13,92 % en Calcul posé facile. Le témoin de repli n’a servi sur
aucun de ces tirages.

## Calcul, validation et rendu

Les termes et leur somme sont calculés dans des unités décimales communes
en `BigInt`. Le rendu réutilise la conversion rationnelle exacte et le
formatage de chaîne d’égalités. Pour les distracteurs, le déplacement de la
virgule, l’exposant opposé, l’erreur de signe et l’oubli d’un terme produisent
des écarts exacts. La conversion décimale canonique permet d’éliminer les
doublons de valeur avant le mélange des réponses.

La validation mutualisée combine les contrôles de forme décimale du site et
la comparaison rationnelle exacte. Elle refuse les fractions, les unités,
les expressions laissées en calcul et la notation scientifique. Un entier
autorisé s’écrit par exemple `22`, ou `22,0` lorsque les zéros finaux sont
acceptés.

La correction montre l’expression, la simplification des signes si elle
change l’écriture, la somme des valeurs décimales et le résultat. Les
étapes identiques sont omises. La chaîne tient sur une ligne si la largeur le permet. Dans le
lecteur et à l’impression, les retours se font aux égalités, et entre deux
termes d’une somme si une seule étape dépasse la largeur.

Le moteur conserve l’ordre et les données de la session, y compris les
propositions de QCM et les corrections. **Recommencer** renouvelle le tirage
de chaque modèle sélectionné. **Nouvelle série** renouvelle la sélection.
