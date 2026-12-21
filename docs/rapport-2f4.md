# Lot 2F.4 — Rapport de qualification

## État et décision

Départ vérifié sur main propre à e84f140a958a75778614bd898202d9e60618aa38,
25 commits devant origin/main. Lot soumis à validation humaine. Aucun
commit, push ou déploiement. Aucun travail sur 2G, les questions officielles
ou la classification des anciens modèles.

Le [contrat du générateur](generateur-factorisation.md) précise les familles,
les paramètres, les incompatibilités et les extensions. Le moteur de calcul,
les validateurs, le score, les règles de neutralisation et le moteur PDF
sont inchangés.

| Sélection DNB | Fixes | Aléatoires | Total |
|---|---:|---:|---:|
| Général | 107 | 29 | 136 |
| Professionnel | 46 | 17 | 63 |
| Ensemble dédupliqué | 153 | 29 | 182 |

Les trois extractions simples sont partagées. Les trois identités sont
réservées au Général. La banque demande de factoriser sans imposer
l’extraction maximale. Les familles F4 à F7 et F11 à F16 sont accessibles
par fabrique. Elles ne sont pas ajoutées aux automatismes DNB.

## Changements

- `exercices/generators/algebraFactorization.js` ajoute les constructeurs,
  la sélection, la qualification, les distracteurs et la composition des
  questions. Le planificateur contrôle chaque égalité. La réponse relue est
  en outre contrôlée contre l’expression initiale par le validateur public.
- `exercices/generators/algebraExpression.js` expose les listes de valeurs,
  les bornes en lecture seule et les utilitaires de texte et de présentation.
  `exercices/generators/dnbCustomQuestionGenerators.js` ajoute six modèles
  à la fin du registre.
- `exercices/algebraPresentation.js` applique à la mesure cachée le corps
  mobile des stratégies. À 320 px la mesure utilisait 12,8 px pour une ligne
  affichée à 20 px. Sur F1, le cadre mesurait trop peu et le facteur sortait
  à droite. Les consommateurs hors stratégie conservent leurs styles.
- `tests/algebraFactorGenerator.test.mjs`, `tests/helpers/factorCampaign.mjs`
  et `tests/fixtures/mathJaxCases.mjs` ajoutent les témoins, mesures et branches.
  `tests/algebraExpressionBrowser.test.mjs` mesure les étapes et capture les
  corrections. Le signe égal final est recherché dans la ligne entière car
  il précède le groupe encadré.
- `tests/dnbCustomPilots.test.mjs` et `tests/dnbCustomPilotsBrowser.test.mjs`
  vérifient les décomptes, les identifiants et les parcours actualisés.
  La lecture de la référence QCM dans le navigateur préserve les fonctions
  de validation que la sérialisation Playwright perdait.
- `AGENTS.md`, `docs/generateur-factorisation.md` et le présent
  `docs/rapport-2f4.md` décrivent le principe d’extension et les résultats.

## Qualification mathématique

20 tests dédiés réussis. Les exemples compris dans les témoins 2F.3 sont
réutilisés et complétés par les exemples manquants de 2F.4. Les égalités
des exemples sont comparées aux polynômes attendus indépendants. Les tests
sur tirage vérifient notamment l’unicité des choix, l’acceptation de la
réponse, le signe imposé, les paramètres de présentation, trois lettres,
les cinq profils, les limites et la forme non maximale autorisée.

Campagne principale en profil mental, x seul, permutations actives,
graines 24500 à 24515. 2 000 succès par famille, 32 000 questions et
128 000 propositions relues. Aucune interruption de tirage et aucune
recherche signalée limitée. Contrôle séparé des poids 1 et 3 sur 800
tirages avec la graine 2026, 211 F1 et 589 F8.

Les structures comptent les routes et les monômes signés sans amplitude.
Les polynômes distinguent les valeurs numériques exactes. Les écritures
comptent les chaînes initiales distinctes. Le pourcentage de répétition
compte les occurrences au-delà du premier exemplaire de chaque polynôme.
Les rejets sont rapportés au nombre de tentatives. La colonne « Sans plan »
est incluse dans les rejets. Les temps moyens en ms séparent la création
de la question complète et la contre-vérification de la réponse et des
quatre choix.

| Type | Structures | Polynômes | Écritures | Répétition % | Rejets | Rejet % | Sans plan | Création | Vérification |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| F1 | 8 | 1052 | 1398 | 47,40 | 0 | 0,00 | 0 | 2,23 | 0,28 |
| F2 | 6 | 210 | 410 | 89,50 | 0 | 0,00 | 0 | 6,44 | 0,65 |
| F3 | 6 | 883 | 1268 | 55,85 | 0 | 0,00 | 0 | 9,15 | 0,99 |
| F4 | 19 | 1799 | 1984 | 10,05 | 2217 | 52,57 | 11 | 13,14 | 0,67 |
| F5 | 21 | 1842 | 2000 | 7,90 | 2163 | 51,96 | 0 | 12,01 | 0,58 |
| F6 | 4 | 401 | 1416 | 79,95 | 259 | 11,47 | 200 | 6,22 | 0,42 |
| F7 | 2 | 79 | 1950 | 96,05 | 26 | 1,28 | 0 | 13,05 | 0,72 |
| F8 | 2 | 64 | 381 | 96,80 | 1129 | 36,08 | 0 | 4,58 | 0,44 |
| F9 | 2 | 64 | 383 | 96,80 | 1103 | 35,55 | 0 | 4,75 | 0,41 |
| F10 | 2 | 70 | 140 | 96,50 | 877 | 30,48 | 0 | 2,54 | 0,32 |
| F11 | 13 | 1585 | 1921 | 20,75 | 1798 | 47,34 | 7 | 7,03 | 0,29 |
| F12 | 13 | 1519 | 1957 | 24,05 | 2258 | 53,03 | 7 | 7,15 | 0,25 |
| F13 | 14 | 1516 | 1961 | 24,20 | 2208 | 52,47 | 1 | 10,18 | 0,35 |
| F14 | 11 | 287 | 291 | 85,65 | 1079 | 35,04 | 0 | 8,23 | 0,52 |
| F15 | 44 | 1677 | 1986 | 16,15 | 5553 | 73,52 | 21 | 20,97 | 0,53 |
| F16 | 19 | 1930 | 2000 | 3,50 | 6980 | 77,73 | 0 | 11,43 | 0,56 |

Les durées cumulées sont de 278,2 s et 15,9 s respectivement. Mesures
indicatives sous Windows avec d’autres tests en cours. Maximum observé de
267 Mio de mémoire résidente du processus Node en fin de famille, sans
isolation du coût propre au générateur. F7 a été rejouée séparément après
suppression des coefficients 1 écrits devant une lettre.

### Rejets et limites

- Sur la première campagne, la relecture a détecté des facteurs négatifs mal
  concaténés, par exemple (x−3)−4x au lieu de (x−3)(−4x). Ils étaient écartés.
  La sérialisation parenthèse désormais ce facteur. Aucune divergence de
  réponse observée sur la campagne finale.
- F2 sélectionne directement un dernier coefficient compatible avec le PGCD.
  Sur F14, le filtrage préalable des carrés et des puissances quatrièmes
  a ramené les rejets de 8 433 à 1 079 pour 2 000 succès.
- F15 écarte 4 366 dépassements, 1 166 routes sans seconde extraction et
  21 candidats sans plan. En F16, 5 575 couples ne permettent aucun rapport
  entier du profil, 1 369 dépassent les bornes et 36 plans utilisent un autre
  rapport. Le coût reste élevé malgré le filtrage (4,49 tentatives par succès
  en F16). En F6, les 200 absences de plan signalent notamment les limites
  des regroupements disponibles.
- Campagne supplémentaire de 192 questions sur les deux permissions de
  coefficients, graines 1 par famille, profil écrit intermédiaire et deux
  variables quand le patron le permet. Maximum observé de 15 tentatives,
  sur F11 fractionnaire. F11 compte cinq absences de plan dans chaque
  configuration. F2 reste primitive entière. Ces contrôles échantillonnent
  les configurations difficiles, sans couvrir leur produit cartésien.
- Les répétitions sont importantes sur les petites identités et sur F7.
  La diversité des décompositions de F7 ne doit pas être interprétée comme
  autant de résultats mathématiques différents. Aucune garantie de tirage
  sans répétition. La borne des 96 essais et la couverture non exhaustive
  des regroupements restent des limites techniques.

## Non-régression et rendu

Le témoin local T2.B compte 1 406 tests dont 1 380 réussis et 26 échecs.
La campagne générale avec le lot compte 1 426 tests, 1 400 réussis et
26 échecs en 287,71 s lors de la dernière exécution. Le bloc des diagnostics après « failing tests » est identique
après retrait des durées. Les 25 divergences historiques et celle de M1
sont conservées. Les 143 verdicts historiques avec leurs codes, les contrôles
T2.A et T2.B, l’import sans tirage, les empreintes des modèles précédents
et les vérifications de déduplication passent. Aucune empreinte actualisée.

- Conformité MathJax des suites factorisation et perso, 2 772 observations
  sources sur trois graines, 5 874 observations Chromium et 2 052 observations
  PDF sur la graine 17. Aucun défaut signalé. Les comptages dépendent des
  étapes et de la graine. Les 18 PDF représentent 193 pages A4 contrôlées
  par lecture des boîtes de page (595 × 842 points arrondis).
- Les modes Direct, QCM et Mixte, Réponse et Diaporama ont été parcourus à
  320, 375 et 1 440 px. Le contrôle 2F.4 mesure les positions des égalités
  des deux styles pour les seize familles, les cadres et la typographie.
  Le contrôle historique 2F.3 passe pour le lecteur, la progression, les
  corrigés et Archives. Examen visuel ciblé des captures F1, F4, F5, F6,
  F11, F14, F15 et F16 et des pages de corrigé et d’Archives.
- Deux échecs du test DNB étendu ont été reproduits sur HEAD dans une copie
  hors synchronisation. La référence de q2 était perdue lors du transfert
  vers Node. La lecture dans le navigateur corrige le test de redémarrage.
  L’extraction par pdftotext ne retrouvait pas le libellé Scratch en Archives.
  Le second lecteur déjà prévu par la suite, pypdf 6.21.4, valide les neuf
  PDF A4 de session, leur ordre, les corrections et la pagination. Les
  redémarrages et Nouvelle série passent. Le résultat avec pdftotext reste
  dépendant de l’outil d’extraction.

## Reproduction

Configurer Playwright et Chrome comme dans `tests/README.md`. Définir
`ALGEBRA_OUTPUT` et `DNB_CUSTOM_PDF_OUTPUT` hors synchronisation et
`DNB_CUSTOM_PDF_PYTHON` vers un Python avec pypdf.

```text
node --test tests/algebraFactorGenerator.test.mjs
node tests/helpers/factorCampaign.mjs 2000
node tests/run.mjs unit
node tests/helpers/checkMathJaxConformity.mjs source --suite factorisation --suite perso
node tests/helpers/checkMathJaxConformity.mjs browser --suite factorisation --suite perso --seed 17
node tests/helpers/checkMathJaxConformity.mjs pdf --suite factorisation --suite perso --seed 17 --save-pdfs --output <répertoire-local>
node --test tests/algebraExpressionBrowser.test.mjs
node --test --test-name-pattern 2F.3 tests/algebraTransformationsBrowser.test.mjs
node --test tests/dnbCustomPilotsBrowser.test.mjs
git diff --check
```

Le contrôle final `git diff --check` est sans erreur. Les trois tests de
`algebraExpressionBrowser` sont réussis. Après le dernier ajustement de
notation F7, les 20 tests dédiés et les contrôles de la suite factorisation
sur la graine 17 ont été rejoués (546 observations source et 1 056 en PDF,
neuf fichiers régénérés, aucune anomalie détectée).

Les artefacts locaux sont conservés hors dépôt. Les contrôles de rendu
restent représentatifs. Ils ne garantissent pas la lisibilité de toutes les
expressions permises par des paramètres extrêmes.

## Lot 2F.4 bis

### Périmètre et témoin

État initial vérifié à e84f140a958a75778614bd898202d9e60618aa38 sur main,
25 commits d’avance, lot 2F.4 présent dans l’arbre de travail. Les résultats
ci-dessus restent ceux de la qualification initiale.

Avant modification du générateur, `tests/helpers/factorFingerprints.mjs`
a enregistré les empreintes des six modèles DNB et de trois configurations
par famille (défaut, deux mélanges, fractions en écrit intermédiaire avec
deux lettres quand admises). Les graines 1, 17, 2026 et 98765 donnent
216 questions. La comparaison porte sur la question sérialisée entière,
dont les données, réponses, règles, choix dans leur ordre, corrections
statiques et progressives, ainsi que chaque valeur aléatoire consommée.
Les six empreintes individuelles et l’empreinte globale sont identiques.
Aucun écart typographique sur ce témoin. Les décomptes des banques
restent 136, 63 et 182. Les empreintes antérieures sont intactes.

### Fichiers et décisions

- `exercices/generators/algebraFactorization.js` ajoute les répartitions
  de lettres selon le degré, les extractions avec coefficients rationnels,
  les réductions multivariées, les identités de degré supérieur et les
  deux multiples de F16. Les ajustements locaux de présentation sont
  vérifiés exactement après transformation. Voir les [paramètres et
  limites](generateur-factorisation.md#diversité-mathématique-du-lot-2f4-bis).
- `tests/factorExtensions.test.mjs`, `tests/helpers/factorFingerprints.mjs`,
  `tests/fixtures/factorExtensions.mjs` et
  `tests/helpers/factorExtensionCampaign.mjs` ajoutent les témoins
  indépendants, les configurations et la campagne.
- `tests/fixtures/mathJaxCases.mjs` et `tests/algebraExpressionBrowser.test.mjs`
  étendent le contrôle de conformité et de typographie aux nouveaux cas.
- `docs/generateur-factorisation.md` et `docs/rapport-2f4.md` décrivent le
  complément. Aucun changement dans les profils, les budgets, le moteur
  partagé, le lecteur, les validateurs ni les configurations DNB.

Le réglage `construction: 'extended'` permet de distinguer des demandes
qui employaient déjà les mêmes permissions et degrés en 2F.4. Sans ce choix,
modifier leur distribution changerait leurs tirages. Les configurations
hors capacité historique décrites dans le contrat basculent automatiquement.

### Mesures complémentaires

300 questions par ligne. Les lignes 41 et 42 sont les témoins classiques.
Les 44 autres configurations représentent 13 200 questions étendues et
52 800 propositions QCM. Chaque plan est revérifié, la réponse est validée
avec sa règle et les quatre polynômes doivent être distincts et contenir
la référence. Aucune interruption après 96 tentatives, aucune limite
technique signalée. Maximum observé de 16 tentatives en étendu. Les
7 517 rejets étendus comprennent 409 constructions, 6 536 dépassements
de bornes ou contraintes des données, 97 dépassements intermédiaires,
350 absences de plan, 60 routes inadaptées et 65 rapports écartés.
Les temps cumulés de création et de vérification sont de 190,14 s et
22,77 s. Préparation mesurée au plus à 8,03 ms et mémoire résidente
échantillonnée en fin de ligne au plus à 235 Mio pour le processus Node.
Mesures locales sensibles aux autres tests exécutés en parallèle.

Les graines commencent à 24500 pour F1 et augmentent de 1 par famille.
Profil mental, deux mélanges actifs, entiers et plafonds 4 et 5 par défaut.
d6, d8 et d26 règlent les deux plafonds à la valeur indiquée.
La colonne S compte les signatures de route, degrés totaux et signes.
N compte les jeux de degrés et coefficients exacts sans les noms de
lettres. Ces deux indicateurs agrègent certaines structures différentes.
P compte les polynômes exacts avec lettres, E les écritures initiales.
R compte les candidats rejetés, le pourcentage utilise le nombre de
tentatives. SP compte les absences de plan incluses dans R. Les deux
temps moyens sont en ms.

| ID | Type | Lettres | Cas | S | N | P | E | R | Rejet % | SP | Création | Vérification |
|---:|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | F1 | 4 | d4 | 24 | 272 | 297 | 298 | 162 | 35,06 | 0 | 4,28 | 0,86 |
| 1 | F2 | 4 | d4 | 15 | 158 | 296 | 297 | 0 | 0,00 | 0 | 3,45 | 0,66 |
| 2 | F3 | 4 | d4 | 16 | 241 | 297 | 298 | 0 | 0,00 | 0 | 3,95 | 0,72 |
| 3 | F4 | 4 | d4 | 188 | 300 | 300 | 300 | 182 | 37,76 | 1 | 9,78 | 1,22 |
| 4 | F5 | 4 | d4 | 192 | 300 | 300 | 300 | 186 | 38,27 | 0 | 11,10 | 1,34 |
| 5 | F6 | 4 | d4 | 35 | 280 | 291 | 300 | 30 | 9,09 | 24 | 7,51 | 1,08 |
| 6 | F7 | 4 | d4 | 16 | 237 | 298 | 300 | 1 | 0,33 | 0 | 9,43 | 0,97 |
| 7 | F8 | 4 | d4 | 3 | 41 | 117 | 261 | 202 | 40,24 | 0 | 7,83 | 1,02 |
| 8 | F9 | 4 | d4 | 2 | 44 | 127 | 251 | 171 | 36,31 | 0 | 7,69 | 1,03 |
| 9 | F10 | 4 | d4 | 3 | 49 | 177 | 234 | 172 | 36,44 | 19 | 5,74 | 1,02 |
| 10 | F11 | 4 | d4 | 99 | 300 | 300 | 300 | 436 | 59,24 | 103 | 21,78 | 1,78 |
| 11 | F12 | 4 | d4 | 125 | 299 | 300 | 300 | 268 | 47,18 | 0 | 17,14 | 1,89 |
| 12 | F13 | 4 | d4 | 86 | 300 | 300 | 300 | 293 | 49,41 | 0 | 16,78 | 1,78 |
| 13 | F14 | 4 | d4 | 6 | 100 | 242 | 242 | 291 | 49,24 | 0 | 13,97 | 1,67 |
| 14 | F15 | 4 | d4 | 189 | 300 | 300 | 300 | 118 | 28,23 | 0 | 16,36 | 1,84 |
| 15 | F16 | 4 | d4 | 190 | 300 | 300 | 300 | 165 | 35,48 | 0 | 11,42 | 1,45 |
| 16 | F2 | 1 | fractions | 18 | 300 | 300 | 300 | 0 | 0,00 | 0 | 3,21 | 0,62 |
| 17 | F2 | 2 | décimaux | 22 | 276 | 294 | 296 | 0 | 0,00 | 0 | 3,89 | 0,75 |
| 18 | F2 | 3 | fractions, contenu maximal | 19 | 295 | 300 | 300 | 27 | 8,26 | 0 | 4,87 | 0,88 |
| 19 | F6 | 1 | fractions | 21 | 300 | 300 | 300 | 3 | 0,99 | 0 | 5,09 | 0,76 |
| 20 | F6 | 2 | décimaux | 47 | 299 | 299 | 300 | 14 | 4,46 | 5 | 7,32 | 1,11 |
| 21 | F7 | 2 | fractions, sans annulation | 23 | 298 | 300 | 300 | 38 | 11,24 | 0 | 10,81 | 1,18 |
| 22 | F7 | 3 | décimaux, annulation | 20 | 287 | 300 | 300 | 3 | 0,99 | 0 | 15,65 | 1,24 |
| 23 | F7 | 5 | 3 termes, d6 | 111 | 299 | 300 | 300 | 0 | 0,00 | 0 | 24,58 | 2,05 |
| 24 | F8 | 6 | d6 | 3 | 44 | 220 | 280 | 236 | 44,03 | 0 | 14,27 | 1,79 |
| 25 | F9 | 6 | d6 | 2 | 43 | 213 | 283 | 199 | 39,88 | 0 | 14,47 | 1,83 |
| 26 | F10 | 6 | d6 | 3 | 49 | 247 | 276 | 159 | 34,64 | 7 | 8,48 | 1,61 |
| 27 | F11 | 6 | d6 | 154 | 300 | 300 | 300 | 385 | 56,20 | 114 | 43,58 | 3,58 |
| 28 | F12 | 6 | d6 | 211 | 300 | 300 | 300 | 237 | 44,13 | 0 | 36,81 | 4,10 |
| 29 | F13 | 6 | d6 | 160 | 300 | 300 | 300 | 246 | 45,05 | 0 | 28,30 | 3,24 |
| 30 | F11 | 1 | d6 | 28 | 294 | 294 | 297 | 313 | 51,06 | 0 | 11,84 | 1,31 |
| 31 | F11 | 2 | décimaux, d6 | 95 | 300 | 300 | 300 | 376 | 55,62 | 68 | 26,70 | 2,34 |
| 32 | F12 | 1 | d6 | 34 | 291 | 291 | 300 | 323 | 51,85 | 0 | 13,68 | 1,38 |
| 33 | F12 | 2 | décimaux, d6 | 106 | 300 | 300 | 300 | 256 | 46,04 | 0 | 15,20 | 1,66 |
| 34 | F13 | 1 | d6 | 36 | 297 | 297 | 300 | 344 | 53,42 | 0 | 10,14 | 1,03 |
| 35 | F13 | 2 | décimaux, d6 | 84 | 300 | 300 | 300 | 265 | 46,90 | 0 | 13,76 | 1,47 |
| 36 | F4 | 7 | d6 | 257 | 300 | 300 | 300 | 177 | 37,11 | 0 | 16,42 | 2,10 |
| 37 | F16 | 1 | d4 | 40 | 295 | 295 | 300 | 236 | 44,03 | 0 | 8,47 | 0,95 |
| 38 | F16 | 2 | décimaux | 97 | 300 | 300 | 300 | 136 | 31,19 | 0 | 9,74 | 1,18 |
| 39 | F16 | 3 | fractions | 168 | 300 | 300 | 300 | 175 | 36,84 | 0 | 16,53 | 1,78 |
| 40 | F16 | 6 | d6 | 262 | 300 | 300 | 300 | 130 | 30,23 | 0 | 18,94 | 2,49 |
| 41 | F16 | 1 | classique | 18 | 298 | 298 | 300 | 1112 | 78,75 | 0 | 9,03 | 0,98 |
| 42 | F16 | 1 | classique d2 | 18 | 298 | 298 | 300 | 1112 | 78,75 | 0 | 8,61 | 1,00 |
| 43 | F16 | 1 | d2 | 18 | 296 | 296 | 300 | 241 | 44,55 | 0 | 8,34 | 0,99 |
| 44 | F10 | 26 | d26 | 4 | 47 | 300 | 300 | 173 | 36,58 | 9 | 41,38 | 7,74 |
| 45 | F4 | 26 | d8 | 71 | 300 | 300 | 300 | 148 | 33,04 | 0 | 33,08 | 4,40 |

### Interprétation et réserves

- F16, lignes 41 et 37, le taux de rejet descend de 78,75 % à 44,03 %.
  Les signatures de degrés et signes passent de 18 à 40. On observe
  298 puis 295 polynômes distincts. À degré 2 pour les deux constructions,
  le taux descend de 78,75 % à 44,55 %, avec 18 signatures dans les deux cas
  et 298 puis 296 polynômes. Le gain concerne surtout les rejets.
  La diversité numérique ne progresse pas systématiquement sur 300 tirages.
- F15 à quatre lettres a d’abord nécessité 1 838 rejets pour 300 questions.
  La pondération des produits à contenu connu a ramené ce nombre à 118
  et le maximum de tentatives de 52 à 5. Les polynômes distincts passent
  de 299 à 300, les signatures de degrés et signes de 200 à 189.
  Le quart de tirages libres garde accessibles les autres combinaisons.
- F11 reste sensible à l’ordre des termes et au regroupement, notamment
  avec six lettres (114 absences de plan). Une absence de plan entraîne
  le rejet du candidat, sans conclusion d’irréductibilité.
- Les deux essais à 26 lettres sont mathématiques. En F10, les 300
  polynômes correspondent à seulement 47 signatures numériques et quatre
  signatures de degrés et signes. Les permutations ne suffisent donc pas
  à établir une grande variété pédagogique. Aucun engagement de lisibilité
  sur téléphone pour toutes les configurations extrêmes.

### Vérifications exécutées

- 129 tests ciblés réussis, sans échec ni test ignoré. Ils comprennent
  les 20 tests de 2F.4, les 21 nouveaux tests, les 143 verdicts historiques
  avec leurs codes, les stratégies, la factorisation, les exigences,
  les pilotes DNB, l’évaluation et la neutralisation T2.A et T2.B.
- 3 582 observations de sources MathJax pour les trois suites sur les
  trois graines. Sur la nouvelle suite, 1 602 observations Chromium à
  320, 375 et 1 440 px et 462 observations PDF sur la graine 17.
  Aucun défaut signalé. Le test de stabilité a vérifié les égalités, les
  cadres, la typographie et les corrections progressives des 14 cas.
  42 captures et neuf PDF (62 pages A4 contrôlées à 595 × 842 points
  arrondis) hors dépôt. Examen visuel ciblé à 320 px en F2, F7, F12 et F16,
  et d’une page de corrigé F12 et F13.
- La campagne générale de 2F.4, les 32 000 tirages et les 193 pages
  historiques ne sont pas rejoués dans ce complément. Le seul code de
  production modifié est le générateur. Aucune modification du moteur
  partagé ni des configurations institutionnelles. Les empreintes, les
  tests des consommateurs concernés et les contrôles de rendu ciblés
  couvrent cette intervention. Refaire la campagne générale avant une
  publication importante. Les 26 échecs du témoin initial ne sont pas
  recomptés ici.

### Reproduction du complément

Même environnement Node et Chromium que pour 2F.4. Le script de campagne
accepte après le nombre de tirages une liste facultative d’identifiants
de lignes. Les mesures de la ligne 14 ont été reprises après optimisation.

```text
node --test --test-concurrency=2 tests/algebraFactorGenerator.test.mjs tests/factorExtensions.test.mjs tests/algebraExact.test.mjs tests/algebraStrategies.test.mjs tests/algebraFactorForm.test.mjs tests/algebraFactorization.test.mjs tests/dnbCustomPilots.test.mjs tests/evaluationResult.test.mjs tests/validationLimits.test.mjs tests/evaluationBrowser.test.mjs
node tests/helpers/factorExtensionCampaign.mjs 300
node tests/helpers/checkMathJaxConformity.mjs source --suite factorisation-bis --suite factorisation --suite perso
node --test --test-name-pattern "2F.4 bis" tests/algebraExpressionBrowser.test.mjs
node tests/helpers/checkMathJaxConformity.mjs browser --suite factorisation-bis --seed 17
node tests/helpers/checkMathJaxConformity.mjs pdf --suite factorisation-bis --seed 17 --save-pdfs --output <répertoire-local>
git diff --check
```

Aucun commit, push ni déploiement. Lot 2G non commencé. Validation
pédagogique humaine attendue.

## Dernier complément de 2F.4 bis — répartition des exposants

### Modification et périmètre

Dans `exercices/generators/algebraFactorization.js`, la construction étendue
répartit le degré total entre les lettres du monôme par tirage uniforme
de séparateurs sans remise. Le [contrat](generateur-factorisation.md#lettres-et-degrés-des-constructions-étendues)
décrit la méthode. Aucun nouveau paramètre. Les constructions classiques,
le moteur, les profils, les budgets, la validation et les modèles DNB sont
inchangés. Aucun changement dans les mécanismes du lecteur ou des PDF.

`tests/factorExtensions.test.mjs` ajoute six contrôles. Les 27 tests du
fichier passent, dont les empreintes des 216 questions historiques et des
six modèles DNB. Les 12 chemins équiprobables pour trois lettres au degré
5 produisent chacun des six triplets exactement deux fois. Les essais
de reproductibilité et de conservation du degré couvrent de 1 à 26
lettres et tous les degrés entre la taille du support et 128.

Les trois égalités proposées ont été vérifiées indépendamment à chaque
étape du plan, ainsi que l’acceptation des réponses et les degrés 10, 7
et 8 respectivement.

- 36x⁴y⁶ − 25z⁶t⁴ = (6x²y³ − 5z³t²)(6x²y³ + 5z³t²)
- 12x³y⁴ + 18x²y⁵ = 6x²y⁴(2x + 3y)
- 4x⁴y² + 12x²y³z² + 9y⁴z⁴ = (2x²y + 3y²z²)²

Le contrôle de ces exemples par le moteur est distinct des témoins produits
par la fabrique. La répartition s’effectue à support fixé. En particulier
les deux bases de F8 continuent à recevoir des groupes de lettres disjoints.
Le troisième exemple, qui partage y entre les bases, est donc vérifié par
le planificateur sans être un tirage de ce patron. Aucun exemple n’est
codé en dur dans le générateur.

### Campagne ciblée

`tests/helpers/factorExtensionCampaign.mjs` ajoute les lignes 46 à 48 au
profil écrit facile, plafonds 10. Les références de ces trois lignes ont
été relevées avant modification. Les autres références viennent de la
campagne précédente. Les mêmes graines sont utilisées pour les deux
mesures. Chaque ligne représente 300 questions, soit 6 600 questions et
26 400 propositions distinctes au sein de leurs QCM. Le contrôle relit
les quatre polynômes, la réponse avec sa règle et les étapes exactes.

Les colonnes indiquent avant → après. La structure comprend la route,
les clés des monômes avec leurs exposants et leurs signes, sans amplitude.
Elle dépend donc aussi du nom des lettres. N et P ont les mêmes définitions
que dans le premier complément. SP compte les absences de plan après
modification.

| ID | Type | Lettres | Rejet % | Structures | N | P | SP |
|---:|---|---:|---:|---:|---:|---:|---:|
| 0 | F1 | 4 | 35,06 → 38,90 | 191 → 187 | 272 → 273 | 297 → 296 | 0 |
| 1 | F2 | 4 | 0,00 → 0,00 | 214 → 212 | 158 → 159 | 296 → 296 | 0 |
| 2 | F3 | 4 | 0,00 → 0,00 | 213 → 222 | 241 → 235 | 297 → 300 | 0 |
| 3 | F4 | 4 | 37,76 → 39,15 | 296 → 294 | 300 → 300 | 300 → 300 | 1 |
| 4 | F5 | 4 | 38,27 → 41,41 | 289 → 291 | 300 → 300 | 300 → 300 | 0 |
| 5 | F6 | 4 | 9,09 → 9,64 | 173 → 169 | 280 → 284 | 291 → 294 | 23 |
| 6 | F7 | 4 | 0,33 → 0,33 | 210 → 213 | 237 → 231 | 298 → 298 | 0 |
| 7 | F8 | 4 | 40,24 → 40,24 | 9 → 9 | 41 → 41 | 117 → 117 | 0 |
| 8 | F9 | 4 | 36,31 → 36,31 | 9 → 9 | 44 → 44 | 127 → 127 | 0 |
| 9 | F10 | 4 | 36,44 → 36,44 | 15 → 15 | 49 → 49 | 177 → 177 | 19 |
| 10 | F11 | 4 | 59,24 → 58,62 | 260 → 263 | 300 → 300 | 300 → 300 | 99 |
| 11 | F12 | 4 | 47,18 → 44,85 | 272 → 260 | 299 → 299 | 300 → 300 | 0 |
| 12 | F13 | 4 | 49,41 → 48,89 | 249 → 269 | 300 → 297 | 300 → 300 | 0 |
| 13 | F14 | 4 | 49,24 → 49,24 | 21 → 21 | 100 → 100 | 242 → 242 | 0 |
| 14 | F15 | 4 | 28,23 → 26,47 | 296 → 294 | 300 → 299 | 300 → 300 | 0 |
| 15 | F16 | 4 | 35,48 → 33,04 | 294 → 297 | 300 → 300 | 300 → 300 | 0 |
| 23 | F7 | 5 | 0,00 → 0,00 | 298 → 298 | 299 → 297 | 300 → 300 | 0 |
| 36 | F4 | 7 | 37,11 → 37,24 | 300 → 300 | 300 → 300 | 300 → 300 | 0 |
| 40 | F16 | 6 | 30,23 → 27,71 | 300 → 300 | 300 → 300 | 300 → 300 | 0 |
| 46 | F10 | 4 | 4,76 → 4,46 | 188 → 189 | 283 → 283 | 295 → 295 | 13 |
| 47 | F3 | 2 | 0,00 → 0,00 | 268 → 273 | 297 → 299 | 300 → 300 | 0 |
| 48 | F8 | 3 | 6,83 → 6,83 | 119 → 133 | 277 → 283 | 291 → 297 | 0 |

Les 3 006 rejets comprennent 267 constructions, 2 550 contraintes de
données, 155 absences de plan, 27 routes, 6 rapports et un cas dégénéré.
Aucun épuisement des 96 essais ni limite technique signalée. Le maximum
observé est de 16 tentatives. La hausse de diversité est visible notamment
en F8 au degré 10. Les résultats restent stables lorsque les lettres
occupent déjà toute la capacité des bases, par exemple F8 à quatre lettres
au degré 4. En F1 les rejets augmentent et en F12 le nombre de structures
observées diminue. La répartition uniforme des exposants avant qualification
ne garantit aucune hausse sur un échantillon fini après filtrage.

### Rendu et reproduction

`tests/fixtures/mathJaxCases.mjs` enregistre trois témoins issus des
tirages F10, F3 et F8. `tests/algebraExpressionBrowser.test.mjs` contrôle
leur typographie et les étapes à 320, 375 et 1 440 px. Les deux parcours
Chromium (bis et exposants) passent. Les contrôles mutualisés ont relevé
3 736 observations de sources sur quatre suites, 318 observations lecteur
et 105 observations PDF sur les trois nouveaux témoins, sans anomalie.
Les neuf PDF ciblés représentent 13 pages A4. Examen visuel des trois
captures à 320 px et de la page du corrigé direct. Les fichiers de
qualification restent hors dépôt.

```text
node --test tests/factorExtensions.test.mjs
node tests/helpers/factorExtensionCampaign.mjs 300 0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 23 36 40 46 47 48
node tests/helpers/checkMathJaxConformity.mjs source --suite exposants --suite factorisation-bis --suite factorisation --suite perso
node --test --test-name-pattern "Exposants|2F.4 bis" tests/algebraExpressionBrowser.test.mjs
node tests/helpers/checkMathJaxConformity.mjs browser --suite exposants --seed 17
node tests/helpers/checkMathJaxConformity.mjs pdf --suite exposants --seed 17 --save-pdfs --output <répertoire-local>
node tests/run.mjs unit
git diff --check
```

### Bilan général final

La commande `node tests/run.mjs unit` a exécuté 1 453 tests en 194,44 s.
1 427 réussites, 26 échecs et aucun test ignoré. Après retrait des seules
durées, le bloc entier des diagnostics d’échec est identique à celui du
témoin T2.B, divergence M1 comprise. Les 143 verdicts algébriques et les
empreintes classiques et DNB passent. Aucun nouvel échec. Aucun témoin
historique ni aucune assertion historique n’a été modifié pour cette comparaison.

`git diff --check` sans erreur. Aucun commit, push ni déploiement.
2G non commencé. Validation humaine définitive attendue.
