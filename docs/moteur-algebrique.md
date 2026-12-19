# Moteur algébrique — contrat et protections du lot 2E.1

Le point d’entrée reste [algebraValidator.js](../core/validators/algebraValidator.js).
Le correcteur appelle `validateAlgebra` avec une saisie, une ou plusieurs références,
une forme et éventuellement une tolérance. Le résultat conserve les propriétés
`valid` et `errorCode`. Une référence invalide est ignorée. La saisie est
convertie une fois avant le parcours des références.

## Arbre syntaxique public

`parseAlgebraExpression(input)` analyse la syntaxe et peut lever une exception.
Il laisse le contrôle du domaine polynomial à `astToPolynomial`. Cette séparation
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
Le lot 2E.2 devra lire le lexème sur l’arbre original avant tout arrondi
et définir la prise en charge des arbres construits sans lexème.

Les puissances sont associées à droite et prioritaires sur le signe unaire.
Les produits explicites, implicites et quotients sont associés à gauche
au même niveau. Ainsi `1/2x` désigne `(1/2)x`. Les formes `.5`, `2.`,
les exposants ² et ³, les fractions TeX simples et les parenthèses sont conservés.
La normalisation de U+2212 est partagée avec le correcteur. Les espaces TeX
`\,` sont désormais supprimés avant lecture des virgules décimales.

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
| Coefficients | Valeur absolue au plus égale à 9 007 199 254 740 991 | Borne des entiers sûrs de Number, appliquée aussi aux facteurs d’échelle, produits et sommes intermédiaires |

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
  x*x, les facteurs neutres, les termes nuls, les fractions et les
  factorisations artificielles restent à traiter ultérieurement.
- Les calculs utilisent encore Number. Le nettoyage interne à 10⁻¹² et la
  comparaison par défaut à 10⁻⁹ peuvent effacer de petits termes ou accepter
  des approximations. Le plafond des coefficients ne supprime pas les
  arrondis. Aucun calcul rationnel exact n’est introduit ici.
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
node --test tests/algebraValidator.test.mjs
node --test tests/calculationExpression.test.mjs tests/mathMinus.test.mjs tests/antillesArea.test.mjs tests/polynesieDiskArea.test.mjs tests/dnbZeroOneProAnswers.test.mjs tests/dnbTraining01.test.mjs
```

Les deux entrées TODO identifient les anomalies de forme reportées, sans
imposer leurs verdicts actuels comme conditions de compatibilité.
