# Lot 2F.3 — Rapport de qualification

## Périmètre et audit

État initial propre sur main, HEAD `e505f3be8797f49b87ae4f0cf4db842ea68c8773`,
22 commits d'avance sur origin/main. Le dépôt de travail contient uniquement
les changements du lot. Aucun commit, push ou déploiement.

Le lot 2E.4 fournit déjà le ciblage d'un sous-arbre, le développement direct,
le contrôle des cycles et la vérification des égalités. Le registre 2F.1
fournit les reconnaissances et constructions exactes. Il manquait la trace
des facteurs d'origine pour expliquer les rapports, le choix du premier
facteur dans une somme réordonnée et l'extraction d'un diviseur imposé.
Les validateurs de forme et le calcul rationnel restent inchangés.
Le rendu réutilise les fragments MathJax, la mesure des scènes progressives
et les couleurs écran et impression de 2E.4.

## Architecture et fichiers

- `core/algebraFactorization.js` enrichit les témoins, identifie les formules
  et propose des choix supplémentaires sur demande.
- `core/algebraStrategies.js` (nouveau) orchestre les règles, les étapes
  locales, la recherche bornée et la validation finale.
- `exercices/algebraPresentation.js` rend les mêmes étapes en version
  progressive ou statique. La couleur porte sur le facteur avec ou sans
  multiplication, ou est désactivée. Le cadre CSS entoure le groupe MathJax
  flexible afin que les facteurs puissent passer à la ligne.
- `tests/fixtures/algebraStrategies.mjs` et `tests/algebraStrategies.test.mjs`
  (nouveaux) contiennent les témoins techniques et les contrôles Node.
  `tests/algebraTransformationsBrowser.test.mjs` partage le parcours Chromium
  des deux lots.
- `AGENTS.md`, [documentation du moteur](moteur-algebrique.md#2f3--stratégies-de-calcul)
  et présent rapport (nouveau) précisent les conventions et l'API.

`planAlgebra` sépare `goal`, `rules`, `preferred`, `required` et
`requirements`. La préférence ordonne, l'obligation filtre. Le premier
produit satisfaisant arrête la branche. Les exigences de contenu maximal,
facteur signé, réduction, degré et complétude restent distinctes.
Pour simplifier ou développer, le développement direct reste le défaut.
Le plan peut factoriser d'abord, puis développer une seule fois.
Les rappels d'identité sont actifs par défaut et ceux de distributivité
sont facultatifs. Les options de présentation ne changent aucun AST.

## Résultats avant ajustements

La campagne ciblée compte **219 tests réussis**, aucun échec ni test ignoré
en 122,3 s. Les 143 verdicts de référence, codes compris, sont conservés.
Ce périmètre a été choisi pour les consommateurs concernés. Il ne constitue
pas une reprise à l'identique de la liste de 216 tests du lot précédent.

Commande avec Playwright et Chrome configurés localement

```powershell
node --test tests/algebra*.test.mjs tests/calculationExpression.test.mjs tests/mathMinus.test.mjs tests/antillesArea.test.mjs tests/polynesieDiskArea.test.mjs tests/dnbZeroOneProAnswers.test.mjs tests/dnbTraining01.test.mjs tests/dnbReference1.test.mjs tests/dnbReference2.test.mjs tests/differenceOfSquares.test.mjs tests/linearEquation.test.mjs
```

- 26 témoins, 32 configurations de rendu chacun, 64 graines indépendantes
  pour les extractions. Contrôles de signature exacte, formes attendues,
  portée du marquage, arrêt, limites, extension et détection de cycles.
- Chromium a parcouru 13 témoins techniques dans 8 configurations croisées,
  en Réponse et Diaporama à 320, 375 et 1 440 px, avec les corrections
  statiques et la progression. Les contrôles portent sur le contenu rendu,
  les débordements, la typographie et les couleurs. Les premières mesures
  sur mobile ont conduit à séparer les facteurs et à rendre le cadre flexible.
- 16 PDF A4 du lot, corrigés et Archives. Vérification du format, du rendu
  avant impression et des couleurs. Examen visuel ciblé des captures de D
  et des pages de corrigé contenant A à D. Les fichiers de contrôle restent
  hors dépôt, dans le dossier local temporaire mon-site-2f3.
- Node 24.24.0, une passe de chauffe puis 20 tours des 26 cas, soit 520
  mesures pendant la campagne. Planification médiane 2,96 ms, 95e centile
  12,30 ms. Production du balisage médiane 0,16 ms, 95e centile 0,63 ms.
  Ces mesures locales excluent la composition de MathJax dans le navigateur.
- `git diff --check` sans erreur. Avertissements de conversion LF vers CRLF
  dans la copie Windows.

## Ajustements après validation pédagogique

Le constructeur commun de `core/algebraTransformations.js` sert aussi à
`core/algebraStrategies.js` pour expliciter les carrés et le double produit.
Le contrôle des 26 chaînes concises contre le relevé précédent n'a détecté
aucun changement. Le relevé détaillé ci-dessous a été régénéré. Le marquage
des bases est local, y compris au second passage dans la différence de
carrés de x⁴ − 16.

Dans `exercices/algebraPresentation.js`, la largeur et la taille mobiles
s'appliquent aux corrections des stratégies jusqu'à 480 px. La présentation
de D complet à 320 px occupe 11 lignes de calcul au lieu de 18. Les coupures
subsistantes permettent de conserver les binômes et les signes de produit.
Le cadre CSS est conservé.

Les trois fichiers de tests du lot couvrent désormais aussi I, J, K,
les fractions et les identités successives. Les nouvelles captures et PDF
sont dans le dossier temporaire local mon-site-2f3-validation.

Campagne finale sur le même périmètre, 221 tests réussis en 180,8 s,
aucun échec ni test ignoré, 143 verdicts historiques préservés. Le contrôle
Chromium de 2F.3 porte sur 17 témoins en 8 configurations aux trois largeurs
et sur 16 PDF A4. La page 4 du corrigé détaillé réunit I, J et K.
La copie des opérandes préserve les propriétés non énumérables des nombres
après détection d'une perte de leur écriture exacte en cours de qualification.

## Réserves et suite

La recherche est bornée, sensible à la structure de saisie et au registre.
Elle ne garantit ni le chemin le plus court ni toutes les partitions de
termes. Un échec de recherche ne prouve pas l'irréductibilité. Les objectifs
de simplification et de développement aboutissent ici à la même forme.
Les mesures de typographie et l'inspection visuelle sont ciblées, sans
contrôle manuel de chaque page ou de chaque instant de révélation.

Avant 2F.4, valider les exemples, les niveaux d'étayage et les choix
d'arrêt avec l'enseignant. Retenir uniquement les plans aboutis et mesurer
la fréquence des limites sur les futurs tirages. Traiter le statut
indéterminé transversalement avant tout usage noté. Aucune série, donnée
pédagogique existante, configuration DNB ou règle de score modifiée.
Aucun générateur et aucune résolution d'équation ajoutés.

## Chaînes de référence

Relevé des blocs produits sans couleur ni rappel de formule.
Les égalités auxiliaires sont sur une ligne séparée. Le cadre du lecteur
est représenté ici par la dernière ligne de chaque calcul.

### A

Détaillée

~~~text
A=2x+3x²
=x × 2+x × 3x
=x × (2+3x)
=x(3x+2)
~~~
Concise

~~~text
A=2x+3x²
=x(3x+2)
~~~

### B

Détaillée

~~~text
B=4x²-20x
=4x × x-4x × 5
=4x × (x-5)
=4x(x-5)
~~~
Concise

~~~text
B=4x²-20x
=4x(x-5)
~~~

### C

Détaillée

~~~text
C=(x-1)²+(x-1)(2x-1)
=(x-1) × (x-1)+(x-1) × (2x-1)
=(x-1) × [(x-1)+(2x-1)]
=(x-1)(x-1+2x-1)
=(x-1)(3x-2)
~~~
Concise

~~~text
C=(x-1)²+(x-1)(2x-1)
=(x-1)(3x-2)
~~~

### D simple

Détaillée

~~~text
D=(4x-3)(2x+1)-(4x-3)²
=(4x-3) × (2x+1)-(4x-3) × (4x-3)
=(4x-3) × [(2x+1)-(4x-3)]
=(4x-3)(2x+1-4x+3)
=(4x-3)(-2x+4)
~~~
Concise

~~~text
D=(4x-3)(2x+1)-(4x-3)²
=(4x-3)(2x+1-4x+3)
=(4x-3)(-2x+4)
~~~

### D complète

Détaillée

~~~text
D=(4x-3)(2x+1)-(4x-3)²
=(4x-3) × (2x+1)-(4x-3) × (4x-3)
=(4x-3) × [(2x+1)-(4x-3)]
=(4x-3)(2x+1-4x+3)
=(4x-3)(-2x+4)
=(4x-3) × (-2)(x-2)
=-2(4x-3)(x-2)
~~~
Concise

~~~text
D=(4x-3)(2x+1)-(4x-3)²
=(4x-3)(2x+1-4x+3)
=(4x-3)(-2x+4)
=(4x-3) × (-2)(x-2)
=-2(4x-3)(x-2)
~~~

### E

Détaillée

~~~text
E=4(2x+3)+2x+3
=4(2x+3)+(2x+3)
=(2x+3) × 4+(2x+3) × 1
=(2x+3) × (4+1)
=5(2x+3)
~~~
Concise

~~~text
E=4(2x+3)+2x+3
=4(2x+3)+(2x+3)
=5(2x+3)
~~~

### F

Détaillée

~~~text
F=4(2x+3)-2x-3
=4(2x+3)-(2x+3)
=(2x+3) × 4-(2x+3) × 1
=(2x+3) × (4-1)
=3(2x+3)
~~~
Concise

~~~text
F=4(2x+3)-2x-3
=4(2x+3)-(2x+3)
=3(2x+3)
~~~

### G

Détaillée

~~~text
G=(2x+1)(x-3)+(3-x)(x+4)
    [3-x=-(x-3)]
=(x-3) × (2x+1)-(x-3) × (x+4)
=(x-3) × [(2x+1)-(x+4)]
=(x-3)(2x+1-x-4)
=(x-3)²
~~~
Concise

~~~text
G=(2x+1)(x-3)+(3-x)(x+4)
    [3-x=-(x-3)]
=(x-3)(2x+1-x-4)
=(x-3)²
~~~

### H

Détaillée

~~~text
H=(2x+6)(4x-1)+(x+3)(2x+5)
    [2x+6=2(x+3)]
=(x+3) × (2x+5)+(x+3) × 2 × (4x-1)
=(x+3) × [(2x+5)+2 × (4x-1)]
=(x+3)(2x+5+2 × (4x-1))
=(x+3)(10x+3)
~~~
Concise

~~~text
H=(2x+6)(4x-1)+(x+3)(2x+5)
    [2x+6=2(x+3)]
=(x+3)(10x+3)
~~~

### I

Détaillée

~~~text
I=9x⁴-25y²
=(3x²)²-(5y)²
=(3x²-5y)(3x²+5y)
~~~
Concise

~~~text
I=9x⁴-25y²
=(3x²-5y)(3x²+5y)
~~~

### J

Détaillée

~~~text
J=4x²+12xy+9y²
=(2x)²+2 × 2x × 3y+(3y)²
=(2x+3y)²
~~~
Concise

~~~text
J=4x²+12xy+9y²
=(2x+3y)²
~~~

### K

Détaillée

~~~text
K=x⁴-6x²+9
=(x²)²-2 × x² × 3+3²
=(x²-3)²
~~~
Concise

~~~text
K=x⁴-6x²+9
=(x²-3)²
~~~

### L

Détaillée

~~~text
L=(x+2)²-(2x-1)²
=((x+2)-(2x-1))((x+2)+(2x-1))
=(x+2-2x+1)(x+2+2x-1)
=(-x+3)(3x+1)
~~~
Concise

~~~text
L=(x+2)²-(2x-1)²
=((x+2)-(2x-1))((x+2)+(2x-1))
=(-x+3)(3x+1)
~~~

### M

Détaillée

~~~text
M=\dfracx²4-(1/9)
=((1/2)x)²-((1/3))²
=((1/2)x-(1/3))((1/2)x+(1/3))
~~~
Concise

~~~text
M=\dfracx²4-(1/9)
=((1/2)x-(1/3))((1/2)x+(1/3))
~~~

### N

Détaillée

~~~text
N=x²-9+(x-3)(2x+5)
=(x²-3²)+(x-3)(2x+5)
=(x-3)(x+3)+(x-3)(2x+5)
=(x-3) × (x+3)+(x-3) × (2x+5)
=(x-3) × [(x+3)+(2x+5)]
=(x-3)(x+3+2x+5)
=(x-3)(3x+8)
~~~
Concise

~~~text
N=x²-9+(x-3)(2x+5)
=(x-3)(x+3)+(x-3)(2x+5)
=(x-3)(3x+8)
~~~

### O

Détaillée

~~~text
O=x²-9-(x-3)(2x+5)
=(x²-3²)-(x-3)(2x+5)
=(x-3)(x+3)-(x-3)(2x+5)
=(x-3) × (x+3)-(x-3) × (2x+5)
=(x-3) × [(x+3)-(2x+5)]
=(x-3)(x+3-2x-5)
=(x-3)(-x-2)
=-(x-3)(x+2)
~~~
Concise

~~~text
O=x²-9-(x-3)(2x+5)
=(x-3)(x+3)-(x-3)(2x+5)
=(x-3)(x+3-2x-5)
=-(x-3)(x+2)
~~~

### P

Détaillée

~~~text
P=4x²+12x+9+(2x+3)(x-1)
=((2x)²+2 × 2x × 3+3²)+(2x+3)(x-1)
=(2x+3)²+(2x+3)(x-1)
=(2x+3) × (2x+3)+(2x+3) × (x-1)
=(2x+3) × [(2x+3)+(x-1)]
=(2x+3)(2x+3+x-1)
=(2x+3)(3x+2)
~~~
Concise

~~~text
P=4x²+12x+9+(2x+3)(x-1)
=(2x+3)²+(2x+3)(x-1)
=(2x+3)(3x+2)
~~~

### Q

Détaillée

~~~text
Q=x⁴-16
=(x²)²-4²
=(x²-4)(x²+4)
=(x²-2²)(x²+4)
=(x-2)(x+2)(x²+4)
~~~
Concise

~~~text
Q=x⁴-16
=(x²-4)(x²+4)
=(x-2)(x+2)(x²+4)
~~~

### R

Détaillée

~~~text
R=12x²-27
=3 × 4x²-3 × 9
=3 × (4x²-9)
=3(4x²-9)
=3((2x)²-3²)
=3(2x-3)(2x+3)
~~~
Concise

~~~text
R=12x²-27
=3(4x²-9)
=3(2x-3)(2x+3)
~~~

### S

Détaillée

~~~text
S=2x³+12x²+18x
=2x × x²+2x × 6x+2x × 9
=2x × (x²+6x+9)
=2x(x²+6x+9)
=2x(x²+2 × x × 3+3²)
=2x(x+3)²
~~~
Concise

~~~text
S=2x³+12x²+18x
=2x(x²+6x+9)
=2x(x+3)²
~~~

### T

Détaillée

~~~text
T=(x+3)²-x²
=((x+3)-x)((x+3)+x)
=(x+3-x)(x+3+x)
=3(2x+3)
=3 × 2x+3 × 3
=6x+9
~~~
Concise

~~~text
T=(x+3)²-x²
=((x+3)-x)((x+3)+x)
=3(2x+3)
=6x+9
~~~

### U

Détaillée

~~~text
U=(x+1)(x+2)-(x+1)x
=(x+1) × (x+2)-(x+1) × x
=(x+1) × [(x+2)-x]
=(x+1)(x+2-x)
=2(x+1)
=2 × x+2 × 1
=2x+2
~~~
Concise

~~~text
U=(x+1)(x+2)-(x+1)x
=2(x+1)
=2x+2
~~~

### V

Détaillée

~~~text
V=(2x+5)²-(2x-5)²
=((2x+5)-(2x-5))((2x+5)+(2x-5))
=(2x+5-2x+5)(2x+5+2x-5)
=10 × 4x
=40x
~~~
Concise

~~~text
V=(2x+5)²-(2x-5)²
=((2x+5)-(2x-5))((2x+5)+(2x-5))
=10 × 4x
=40x
~~~

### W

Détaillée

~~~text
W=(3x-7)(5x+12)-(3x-7)(5x+10)
=(3x-7) × (5x+12)-(3x-7) × (5x+10)
=(3x-7) × [(5x+12)-(5x+10)]
=(3x-7)(5x+12-5x-10)
=2(3x-7)
=2 × 3x+2 × (-7)
=6x-14
~~~
Concise

~~~text
W=(3x-7)(5x+12)-(3x-7)(5x+10)
=(3x-7)(5x+12-5x-10)
=2(3x-7)
=6x-14
~~~

### X

Détaillée

~~~text
X=2x+4(2x+3)+3
=4(2x+3)+(2x+3)
=(2x+3) × 4+(2x+3) × 1
=(2x+3) × (4+1)
=5(2x+3)
~~~
Concise

~~~text
X=2x+4(2x+3)+3
=4(2x+3)+(2x+3)
=5(2x+3)
~~~

### Y

Détaillée

~~~text
Y=-3+4(2x+3)-2x
=4(2x+3)-(3+2x)
=(2x+3) × 4-(2x+3) × 1
=(2x+3) × (4-1)
=3(2x+3)
~~~
Concise

~~~text
Y=-3+4(2x+3)-2x
=4(2x+3)-(3+2x)
=3(2x+3)
~~~
