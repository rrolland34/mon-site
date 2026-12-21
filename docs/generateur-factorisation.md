# Générateur de factorisation sur les rationnels

## Utilisation

```js
import { createAlgebraFactorizationGenerator } from './exercices/generators/algebraFactorization.js';

const produire = createAlgebraFactorizationGenerator({
  factorizationTypes: ['F2','F3'],
  factorizationWeights: { F2: 1, F3: 2 },
  calculationProfile: ['mental','written-easy'],
  allowedVariables: ['x','y'], variableCount: 2,
  termCount: [2,3], maxDegree: 4, maxIntermediateDegree: 4,
  correctionStyle: 'concise', requireMaximalLiteralFactor: true
});
const donnees = produire.drawData(random);
const question = produire(random);
```

Chaque appel consomme la source fournie, une fonction renvoyant une valeur dans
[0,1[. Repartir de la même graine pour obtenir les mêmes données dans les deux
appels. La question ajoute le brassage QCM. La fabrique, le registre et les
filtres ne tirent rien. Les champs de `sourceData` comprennent la famille,
le profil, l'expression, la réponse, la route, les degrés, les annulations et
le polynôme sérialisé. Les fonctions de règles et les témoins internes en
BigInt restent hors des données.

## Construction

Le registre local associe à chaque identifiant un constructeur et des critères
de route. `factorizationTypes` exporte les identifiants. Le premier choix
pondéré fixe la famille (F1 par défaut, poids positifs, 1 par défaut).
Le profil est ensuite uniforme dans la liste. Une tentative infructueuse
conserve ces deux choix. Les listes de magnitudes proviennent de 2E.5. Le
générateur combine des facteurs, réécrit leurs produits par le calcul exact
et laisse 2F.3 construire les étapes. Aucun catalogue de corrections.

| Famille | Construction et contrôle |
|---|---|
| F1 | Contenu numérique non unité, terme constant et puissances distinctes. |
| F2 | Monôme littéral commun et quotient primitif entier. La dernière valeur est choisie première avec le PGCD précédent. |
| F3 | Contenus numérique et littéral simultanés. Extraction combinée préférée, facteur signé imposable. |
| F4 | Binôme répété dans deux produits ou dans un carré et un produit. |
| F5 | Binôme et son opposé. Le rapport −1 doit figurer dans le plan. |
| F6 | Multiple entier d’un binôme et copie développée, éventuellement opposée et placée en tête. Regroupement obligatoire. |
| F7 | Décomposition additive de deux monômes de même facteur littéral, éventuellement avec élimination d’un degré supérieur. Réduction effective avant extraction. |
| F8, F9 | Carré d’une somme ou d’une différence, deux carrés et double produit. |
| F10 | Différence de carrés de monômes, constante admise. |
| F11, F12, F13 | Respectivement F10, F8 et F9 suivies d’une extraction de binôme commun. |
| F14 | Contenu multipliant une identité ou différence de puissances quatrièmes. Au moins deux règles appliquées dont une identité. |
| F15 | Deux produits partageant un binôme, avec monôme commun ou contenu du quotient. Au moins deux extractions. |
| F16 | Binôme proportionnel, rapport signé différent de 1 et −1 vérifié dans le plan. |

Les règles disponibles sont celles de [2F.3](moteur-algebrique.md).
Ajouter une technique au registre du moteur, son nom pédagogique si elle est
utilisée pour la complétude, puis les constructeurs qui la mobilisent. Une
famille ne définit pas la liste des réponses valables. Les AST et plans
restent réutilisables indépendamment du lecteur.

## Paramètres mathématiques

Les restrictions de construction ci-dessous décrivent les patrons classiques
de 2F.4. Voir les [extensions de 2F.4 bis](#diversité-mathématique-du-lot-2f4-bis)
pour les nouvelles répartitions et les permissions de coefficients.

- `allowedVariables` contient des lettres minuscules distinctes (défaut x).
  Tirage sans remise de `variableCount` lettres (1). F1 accepte jusqu’au
  nombre de termes moins un, F2 et F3 peuvent inclure toutes les lettres du
  monôme commun selon le degré. F7 est univariée. Les autres patrons utilisent
  une ou deux lettres. Pour deux lettres, le terme indépendant du premier
  monôme devient un monôme de la seconde lettre.
- `termCount` ne pilote que F1 à F3, entier ou liste, 2 par défaut. La limite
  de construction est 12 pour contenir la taille des chaînes. Les autres
  patrons ont leur arité propre. `maxDegree` vaut 4 (résultat réduit),
  `maxIntermediateDegree` vaut 5 (après développement avant réduction).
  F8 à F10 choisissent les puissances des bases jusqu’à la moitié du plus
  petit plafond. F11 à F13 emploient des bases linéaires.
- `shuffleTerms` et `shuffleFactors` sont désactivés par défaut. Ils
  permutent les termes libres et les produits explicites. Le développement
  canonique peut réordonner les termes, notamment pour F14. Le bloc identité
  précède le produit en F11 à F13 pour rester un sous-arbre accessible.
- `allowNegativeCoefficients` (vrai) pilote les signes libres. Les différences
  intrinsèques et oppositions de la famille restent possibles.
  `allowTermCancellation` (vrai) et `requireTermCancellation` (faux)
  concernent la disparition complète d’un monôme. En F7, l’imposer exige
  des signes libres et un degré intermédiaire au moins égal à 3.
  `allowTrivialTerms` autorise un résultat monomial. Les unités structurelles
  de la distributivité restent possibles. Zéro et constante ne fournissent
  aucune tâche de factorisation dans ces patrons. Les permissions
  `allowZeroResult` et `allowConstantResult` ne lèvent pas cette restriction.
- `coefficientRange` et `constantRange` sont des intervalles inclusifs
  d’amplitudes sources, par défaut [0,50] et [0,100]. Les tirages libres
  excluent zéro. Le second intervalle sert aussi pour le second membre des
  binômes homogènes et le dernier terme du quotient.
- Entiers par défaut. `allowDecimalCoefficients` et
  `allowFractionalCoefficients` enrichissent les listes de sources exactes.
  Pour limiter les produits de dénominateurs, trois fois sur quatre si
  possible, des bases entières accompagnent les autres tirages libres.
  Une tentative sur quatre conserve toutes les combinaisons sources. Le
  domaine entier primitif de F2 et le multiplicateur entier de F6 sont fixes.
  Le contenu rationnel vient de 2F.1 (PGCD des numérateurs absolus sur PPCM
  des dénominateurs). Les écritures intermédiaires peuvent être fractionnaires.
  Les coefficients quadratiques irrationnels nécessiteraient un autre domaine
  exact pour les opérations, l’égalité, le contenu et la reconnaissance des
  carrés. Aucune option ne les active.

Les cinq valeurs de `calculationProfile` utilisent les [bornes de 2E.5](generateur-calcul-litteral.md#nombres-et-coût).

| Profil | Coefficient | Constante | Dénominateur source | Amplitude intermédiaire | Dénominateur obtenu |
|---|---:|---:|---:|---:|---:|
| mental (défaut) | 5 | 10 | 4 | 50 | 16 |
| written-easy | 9 | 15 | 6 | 225 | 36 |
| written-intermediate | 12 | 25 | 12 | 625 | 144 |
| written-hard | 20 | 50 | 20 | 2 500 | 400 |
| calculator | 50 | 100 | 50 | 10 000 | 2 500 |

Les contrôles portent sur les polynômes des termes des étapes de développement
et de correction, y compris les facteurs du produit final. Ils ne mesurent
pas le temps de calcul d’un élève. F14 filtre les bases entières par les
bornes des carrés et puissances quatrièmes. F16 sélectionne un rapport entier
compatible avec le premier produit. Aucun produit cartésien global.

## Validation et correction

Les options de 2F.2 se passent à la racine. Seule `requireFactorized` est
active par défaut. La désactiver seule demande une écriture équivalente.
Les autres contraintes sont annoncées dans la consigne.

- `requiredCommonFactor` est une expression signée, par exemple `-2x`.
- `requireNonTrivialFactorization`, `requireMaximalNumericFactor`,
  `requireMaximalLiteralFactor` et `requirePositiveNumericFactor` sont indépendantes.
- `requireLinearFactors`, `minNonConstantFactors`, `maxNonConstantFactors`
  portent sur les facteurs non constants, avec multiplicité.
- `requireFullyFactorized` active la recherche de poursuite selon
  `factorSearch` (règles du moteur, maxWork, maxResults). Sa portée est
  relative aux techniques annoncées. Elle ne prouve aucune irréductibilité.
- `strategy` règle la planification (rules, preferred, required et budgets).
  L’objectif est fixé à factor. Les critères de route restent vérifiés après
  planification. F14 et F15 visent une suite complète pour le corrigé de
  référence. Seules les exigences de la consigne passent à la validation.

Les incompatibilités simples provoquent une RangeError. Les restrictions
croisées (par exemple facteur inaccessible, quotient incompatible avec le
degré, budget épuisé, modèle sans route admissible) peuvent échouer au
tirage. Après 96 tentatives, l’erreur contient la famille, le profil et les
motifs. Cette borne technique ne prouve pas l’impossibilité mathématique.
`onDraw` reçoit le nombre de tentatives et les rejets pour chaque succès.
Un plan incomplet, une limite ou une réponse non validée ne publie rien.

Le rendu réutilise `algebraPresentation` et ses options `correctionStyle`
(detailed ou concise), `highlightTransformations`, `factorHighlightMode`
(factor-and-operator ou factor-only), `showIdentityFormula` et
`showDistributivityFormula`. Les variantes de signe, d’omission ou de
coefficient du QCM passent par une comparaison des quatre polynômes exacts.
La question conserve l’ordre après mélange.

## Diversité mathématique du lot 2F.4 bis

Une seule option de compatibilité départage deux distributions possibles
pour une même configuration. Pour reprendre exactement une suite existante,
laisser les paramètres inchangés. Pour enrichir une configuration qui
fonctionnait déjà, demander `construction: 'extended'`. Par exemple, les
permissions décimales ou fractionnaires étaient déjà acceptées en F2 et F6.
Les activer seules garde donc le flux initial. `construction: 'classic'`
verrouille les anciens patrons. Sans option, l’extension est automatique
lorsqu’il faut dépasser leurs capacités en nombre de lettres, en arité de
F1 à F3 ou pour une annulation F7 au degré intermédiaire 2.

```js
const lettres = ['x','y','z','t','u','v'];
const rationnels = createAlgebraFactorizationGenerator({
  construction: 'extended', factorizationTypes: ['F2','F6','F16'],
  allowedVariables: lettres, variableCount: 2,
  allowFractionalCoefficients: true, calculationProfile: 'written-intermediate'
});
const reduction = createAlgebraFactorizationGenerator({
  factorizationTypes: 'F7', allowedVariables: lettres, variableCount: 3,
  termCount: 3, maxDegree: 4, maxIntermediateDegree: 5,
  requireTermCancellation: true
});
const identites = createAlgebraFactorizationGenerator({
  construction: 'extended', factorizationTypes: ['F11','F12','F13'],
  allowedVariables: lettres, variableCount: 6, maxDegree: 6, maxIntermediateDegree: 6
});
```

### Lettres et degrés des constructions étendues

Les noms de variables sont les 26 lettres latines minuscules de 2E.5. Le
générateur les permute sans remise, répartit celles demandées entre les
monômes et vérifie leur présence dans l’expression initiale. Un monôme peut
utiliser plusieurs lettres. Le tirage des tailles réserve assez de place aux
lettres restantes. Une fois les n lettres du monôme choisies, le degré total
D est tiré entre n et la capacité du monôme, bornes incluses. La fonction
`positiveExponents` tire ensuite une composition uniforme de D en n parts
strictement positives. Elle choisit n − 1 séparateurs parmi les positions
1 à D − 1 par échantillonnage de Floyd, les trie puis calcule les écarts
depuis 0 jusqu’à D. À chaque étape, une position déjà retenue est remplacée
par la nouvelle borne supérieure, encore libre. Le coût mémoire est O(n),
le temps O(n log n) avec le tri. Aucune liste de compositions n’est construite.

Avec une seule lettre ou D = n, la répartition est unique et ne consomme
aucun tirage supplémentaire. Pour D = 5 et n = 3, les six possibilités sont
(3,1,1), (1,3,1), (1,1,3), (2,2,1), (2,1,2) et (1,2,2). Cette uniformité
est conditionnelle au support et au degré avant qualification. Les rejets
peuvent modifier les fréquences observées. Les graines étendues peuvent
produire une autre suite qu’au premier complément. Le mode classique
conserve ses tirages. Le choix des lettres communes entre monômes et les
puissances pures de complément restent inchangés.
Le moteur contrôle ensuite les degrés réels. Une réduction ou une
annulation autorisée peut retirer des lettres du résultat.

Dans le tableau, d est le minimum des deux plafonds et m le nombre de
monômes visés avant décomposition. Les capacités sont celles des patrons
implémentés. Elles donnent des bornes nécessaires, sans garantir une
solution à toutes les contraintes croisées.

| Familles | Capacité en lettres et raison |
|---|---|
| F1 | m × d, avec un scalaire commun. Le quotient ne doit pas introduire de facteur littéral commun. |
| F2, F3, F7 | k + m(d − k), où 1 ≤ k < d réserve le facteur commun et laisse d − k par quotient. La liste de complément par puissances pures et constante garantit m ≤ 1 + n(d − k) pour n lettres. |
| F6 | 2d pour les deux monômes du binôme. Son multiplicateur est numérique. |
| F8 à F10, F14 | Deux bases de degré au plus ⌊d/2⌋ puisque chacune est élevée au carré. F14 étendue construit une identité sous contenu numérique, la variante en puissances quatrièmes reste disponible en classique. |
| F11 à F13 | Deux monômes de capacité k pour les bases, deux de capacité d − k pour le second facteur, avec 1 ≤ k ≤ ⌊d/2⌋. Capacité totale 2d. |
| F4, F5, F15, F16 | Deux monômes de capacité k et quatre de capacité d − k dans les deux partenaires, avec 1 ≤ k < d. Le facteur commun apparaît deux fois avec les mêmes lettres. |

La préparation conserve les répartitions compatibles. Une liste vide
déclenche une erreur de configuration. Le plafond de 12 termes concerne
la taille des sommes et la charge du planificateur. En F7 étendue,
`termCount` désigne le nombre de monômes réduits avant la décomposition
en termes semblables. Les termes ajoutés pour une annulation sont en plus.
Les puissances pures de complément évitent l’énumération de tous les
monômes mixtes. Le support n’est donc pas exhaustif.

### Coefficients et routes

- En F2 étendue, les coefficients du quotient suivent les permissions du
  profil. Le plan privilégie le facteur littéral. Le contenu numérique
  maximal est traité par le moteur quand il est demandé. Par exemple,
  pour 2x²/3 + 5x/7, x(2x/3 + 5/7) satisfait l’extraction littérale.
  Le contenu numérique est 1/21 et le résultat combiné est x(14x + 15)/21.
  La configuration classique conserve le quotient primitif entier.
- F6 tire son multiplicateur parmi les amplitudes non nulles autres que 1,
  y compris les rationnels permis. Les deux positions et les deux signes
  restent disponibles avec le mélange et les signes libres. La route doit
  comporter une étape de regroupement.
- F7 scinde des monômes en termes non nuls de même partie littérale.
  La réduction doit précéder l’extraction. Pour une annulation, deux
  termes opposés portent une clé absente du polynôme cible. Le générateur
  recontrôle la disparition de cette clé par le développement exact.
- F8 à F13 peuvent également utiliser un carré explicite de binôme pour
  la première base (une proposition sur huit avant qualification).
  Seule la reconnaissance existante de 2F.1 est mobilisée. En F11 à F13,
  l’identité puis le facteur composé doivent être les deux premières règles.
- F15 et F16 privilégient, trois propositions sur quatre, les coefficients
  entiers de base et des partenaires au plus égaux à la partie entière de
  la racine cubique de l’amplitude intermédiaire autorisée. Ce choix tient
  compte des trois scalaires susceptibles d’être multipliés. En l’absence
  de telles valeurs, la liste initiale est conservée. Le dernier quart
  maintient les tirages libres, y compris les grandes amplitudes.
  F15 privilégie un contenu dans le facteur partagé. En F16 les deux
  binômes sont construits depuis une base commune et deux échelles
  exactes, dont la seconde peut être 1. Le signe du premier multiple
  est libre. Les rapports 0, 1 et −1 sont exclus. Le plan peut choisir
  l’un des multiples comme facteur, avec le rapport inverse correspondant.
- Pour ces nouvelles corrections, la reconnaissance d’une identité à gauche
  d’une somme ou différence peut perdre ses parenthèses externes.
  À l’extraction, une addition suivie d’un produit à coefficient négatif
  devient une soustraction. Les notes explicatives et la mise en évidence
  initiale des signes restent présentes. La chaîne ajustée est revérifiée.
  `onPlan` est une sonde facultative réservée au contrôle des étapes.
  Les données sérialisées et les règles de validation ne dépendent pas de
  cette sonde.

Les configurations institutionnelles restent inchangées. Les mesures
figurent dans la [qualification complémentaire](rapport-2f4.md#lot-2f4-bis).

## Application DNB

Les identifiants portent le préfixe `dnb.algebra-factor-`. Les suffixes
`common-numeric`, `common-literal` et `common-mixed` sont partagés.
`sum-square`, `difference-square` et `difference-of-squares` relèvent du
profil Général. Une lettre, entiers, mental ou written-easy, degré 1 pour F1
et 2 pour les autres, style concis. Les autres familles restent hors banque.
Voir le [rapport de qualification](rapport-2f4.md).
