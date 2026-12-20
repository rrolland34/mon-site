# Vérifications du site

Les adaptations strictes des comparaisons historiques après nettoyage des espaces
sont documentées dans [ce document](../docs/controles-historiques-espacement.md).
`historicalWhitespace.test.mjs` vérifie notamment le refus des mutations non autorisées.

## Tests Node

Depuis la racine du dépôt, avec une version récente de Node :

```powershell
node tests/run.mjs unit
```

Ce lanceur choisit les tests du premier niveau et écarte les tests navigateur.
Les fichiers `*.test.mjs` archivés dans les fixtures sont des témoins textuels,
pas des tests indépendants. Ne pas lancer récursivement ce répertoire de données.

## Tests Chromium

Installer Playwright dans l'environnement de développement ou renseigner
`PLAYWRIGHT_MODULE` avec son chemin de module. `CHROMIUM_TEST_EXECUTABLE` permet
de choisir Chrome/Chromium installé. Les tests qui utilisent un serveur HTTP
local doivent pouvoir l'ouvrir ; les tests MathJax récents servent les fichiers
par routage Playwright et utilisent MathJax fourni dans `assets/vendor/`.

```powershell
node --test tests/decimalOrderBrowser.test.mjs
node --test tests/antillesMathJaxBrowser.test.mjs
node tests/run.mjs browser
```

La dernière commande lance toutes les suites navigateur, y compris les anciennes
suites qui peuvent exiger des variables d'environnement propres à leur scénario.
Les résultats, captures, journaux et PDF sont écrits dans `output/`, exclu de Git.
Les témoins nécessaires sont conservés sous `tests/fixtures/` et sont versionnés.

## Conformité MathJax des contenus pédagogiques

Les tests du détecteur restent indépendants de la dette actuelle du catalogue.
Ils couvrent la prose HTML ou hybride, un contenu attendu disparu, le rendu des
figures, des blocs Scratch, des contrôles et les formules de tableur en Latin
Modern Mono.

```powershell
node --test tests/mathJaxConformity.test.mjs
node --test tests/mathJaxConformityBrowser.test.mjs
```

Les contrôles suivants qualifient les contenus réels. Le contrôle source
inspecte le HTML produit pour les graines de la fixture, sans Chromium. Le
contrôle navigateur passe par le lecteur à 320, 375 et 1 440 px et effectue la
comparaison avec le contenu attendu. Le contrôle PDF passe par les trois exports
réels, contrôle le DOM prêt à imprimer et vérifie le format A4 du PDF en mémoire.
Les suites existantes de pagination et de restitution des figures restent
complémentaires.

```powershell
node tests/helpers/checkMathJaxConformity.mjs source
node tests/helpers/checkMathJaxConformity.mjs browser
node tests/helpers/checkMathJaxConformity.mjs pdf
```

Ces commandes renvoient 1 lorsqu’elles constatent des écarts et 2 en cas
d’échec de la sonde navigateur ou d’export. Un contrôle sans écart renvoie 0.
Pour rejouer un sous-ensemble, utiliser `--suite perso`,
`--seed 17` et, pour le lecteur, `--width 320`. Les options sont répétables.
`--output` enregistre le rapport JSON dans un dossier choisi hors du dépôt et
des dossiers synchronisés. Son dossier parent doit déjà exister. Pour Chromium,
utiliser les mêmes variables Playwright que les autres suites.

La campagne globale couvre les parcours enregistrés dans `suites`. Les
contrôles source et Chromium incluent aussi les cas de `parameterCases`.
Pour vérifier ces variantes à l'impression et conserver les PDF témoins, lancer
en complément les commandes suivantes, avec un dossier hors du dépôt et des
dossiers synchronisés.

```powershell
node tests/helpers/checkMathJaxConformity.mjs pdf --suite variantes --suite tableur-vertical --seed 17 --seed 2026 --seed 98765 --output $rapport --save-pdfs
$env:GEOMETRY_MATHJAX_OUTPUT = Join-Path $rapport 'geometrie'
node --test --test-concurrency=1 tests/pythagorasMathJaxBrowser.test.mjs tests/trigonometryMathJaxBrowser.test.mjs
```

Le cas `tableur-vertical` force l'orientation verticale pour les dix modèles.
Pour le modèle `n`, le générateur reçoit `seeded(graine + n - 1)`. Le contrôle
PDF compare aussi les grilles natives et vérifie tous les codes de formule
présents via les glyphes effectivement rendus par Chromium. La matrice à dix
questions n'est pas soumise au contrat de deux pages des séries à cinq
questions. Les exercices géométriques autonomes ont des exports Sujet et
Correction, dont des scènes choisies pour Pythagore–trigonométrie.

Un résultat global à zéro vaut pour les parcours, branches, graines et
surfaces exercés. Conserver dans l'inventaire les cas encore à vérifier et les
preuves spécifiques nécessaires à leur qualification.

Pour ajouter un cas, enregistrer la route dans
[la fixture commune](fixtures/mathJaxCases.mjs), choisir des graines et fournir
une fabrique déterministe pour chaque branche pédagogique particulière.
Prévoir un témoin indépendant des éléments essentiels du contenu, puis lancer
le contrôle source ciblé. Rejouer le lecteur et les exports lorsque le
présentateur, les choix, un support ou la correction changent. Les exceptions
portent sur les éléments natifs eux-mêmes. Le marquage `spreadsheet` concerne
une série tableur et protège le code et la grille native sans exempter son
énoncé ni ses explications.

## Qualité typographique des expressions MathJax

```powershell
node --test tests/mathJaxTypographyBrowser.test.mjs
```

Cette suite complète la vérification des contenus pédagogiques. Elle mesure la
ligne de base des chiffres, lettres et opérateurs de même niveau et compare les
tailles utilisées dans le corps d'un calcul. Les numérateurs, dénominateurs et
scripts ne participent pas à la comparaison des lignes de base. Le test des
chaînes détermine les rangées à partir des boîtes des termes, indépendamment de
la ligne de base qu'il mesure. Il vérifie l'espace disponible avant un repli,
les débordements horizontaux et les ancêtres qui peuvent découper une chaîne.
La sonde contient des témoins avec fractions, exposants, indices et défauts
introduits volontairement.

La suite exerce à 320, 375 et 1 440 px les corrections de fractions et d'angles,
Amérique du Sud 2026, le sujet de référence n° 2, les puissances de 10 et les
produits de facteurs conjugués. La sonde mesure aussi les chiffres du radicande
sur la ligne de base et contrôle le repli entre les facteurs. Les Corrections et
les Archives sont mesurées avec les marges d'impression à la largeur utile A4,
y compris pour la banque personnalisée complète et les variantes de l’identité
remarquable. Pour vérifier aussi le fichier imprimé, définir
`MATHJAX_TYPOGRAPHY_OUTPUT` sur un dossier local hors dépôt et hors synchronisation,
puis lancer ce test avant le contrôle Python (dépendance `pdfplumber`).

```powershell
node --test --test-name-pattern 'largeur imprimable A4' tests/mathJaxTypographyBrowser.test.mjs
python tests/helpers/checkMathJaxTypographyPdfs.py $env:MATHJAX_TYPOGRAPHY_OUTPUT
```

Le contrôle Python vérifie la pagination du témoin A4 et compare le nombre de
glyphes MathJax par caractère et police au PDF de référence. L'ordre des glyphes
extraits peut changer avec un retour à la ligne. L'ordre des expressions est
contrôlé dans le DOM d'impression. Un changement de version de Chromium ou des
polices peut faire évoluer le témoin et demande une nouvelle comparaison visuelle.
Ces mesures ne couvrent ni la forme précise de l'encre ni sa superposition avec
du texte ou une figure. Examiner visuellement
des cas représentatifs et les ruptures de page, notamment les signes, les barres
de fraction, les exposants, les indices et les calculs proches d'une marge.

## Distribution de Q3

```powershell
node --test tests/decimalInterpolationDistribution.test.mjs
node tests/helpers/analyseDecimalInterpolation.mjs
```

La seconde commande refait les 10 000 tirages avant/après à partir du témoin
versionné et écrit ses statistiques dans `output/q3-intervalles/`.

## Contrôle des PDF

Les scripts `tests/helpers/check*Pdfs.py` et `checkLot*Exports.py` examinent les
PDF produits par les suites navigateur correspondantes. Ils utilisent notamment
`pdfplumber` et `pypdf` ; certains contrôles visuels demandent Poppler et Pillow.
Les exécuter après la génération des sorties du lot concerné.

## Catalogue de 6e

`sixiemeCatalog.test.mjs`, partagé avec les tests des séries de remédiation,
vérifie la présence de chaque série attendue (dont `ordre_nombres_decimaux`),
l'unicité des boutons, le registre des exercices et les destinations des liens.

## Calcul littéral 2E.5

La [fiche de qualification](../docs/generateur-calcul-litteral.md#reproduction) rassemble les commandes.
La suite `perso` couvre les neuf modèles via le registre. La suite `algebre` couvre les variantes
du générateur sans série publique. Les captures et exports restent hors du dépôt.

Après ajustements, la [qualification ciblée](../docs/generateur-calcul-litteral.md#ajustements-après-validation-humaine)
utilise `node --expose-gc tests/helpers/algebraAdjustmentCampaign.mjs` pour les trois distributions.
Le test `algebraExpressionBrowser.test.mjs` contrôle également le centrage, la stabilité des égalités
et les cadres des trois familles d’équations. Définir `ALGEBRA_OUTPUT` hors synchronisation pour les captures.
