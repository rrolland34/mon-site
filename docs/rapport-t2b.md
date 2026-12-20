# T2.B — Qualification des limites techniques des validateurs

## État et décision attendue

Départ propre sur main, daf94531ae2dbfc8df56322819b2983021442792, 24 commits
devant origin/main. Le lot reste à valider. Une empreinte de fonctions M1
diverge. Aucun témoin, aucune assertion historique ni configuration pédagogique
n'a été modifié. Aucun commit, push ou déploiement.

## Inventaire et arbitrages

| Condition | Avant T2.B | Après T2.B |
| --- | --- | --- |
| Longueur 4 096, jetons 2 048, profondeur 128, littéral décimal hors plage, entrée Number déjà arrondie | Expression algébrique invalide | Indéterminé, exact-limit. Les codes internes identifient le plafond |
| COEFFICIENT_LIMIT, MONOMIAL_LIMIT, EXPONENT_LIMIT | INVALID_ALGEBRA_EXPRESSION et erreur | Même code historique, indéterminé. Bornes 2¹⁰²³ − 1, 512 et 128 inchangées |
| POLYNOMIAL_WORK_LIMIT et RATIONAL_WORK_LIMIT | Même refus | Indéterminé au-delà de 20 000 et 80 000 unités |
| Syntaxe fautive, quotient nul au dénominateur, 0⁰, quotient littéral ou exposant hors grammaire polynomiale | Incorrect | Inchangé. Le plafond technique d'un exposant entier admissible reste distinct |
| Référence algébrique invalide ou non calculable | Ignorée, risque de WRONG_ALGEBRA_VALUE | reference-invalid ou reference-limit si aucune égalité établie. Une forme réfutée reste éliminatoire |
| Forme inconnue ou options non booléennes, budget de recherche nul | Erreur ou option implicitement vraie, budget déjà neutralisé | configuration. Une non-équivalence déjà prouvée reste décisive |
| Recherche de complétude, travail ou résultats épuisés, taille de transformation | Indéterminé générique | search-limit et cause du moteur. Un témoin de poursuite reste décisif |
| COMMON_FACTOR_LIMIT | Indéterminé générique | factor-selection-limit. Le contrôle des autres exigences continue |
| Erreur inattendue de sélection ou de règle locale | Certains RangeError assimilés à une limite | Propagation des erreurs inconnues au lecteur, journalisation et neutralisation T2.A |
| Calcul structuré | Dépassement assimilé à une expression invalide ou configuration invalide | Indéterminé sur borne interne. Comparaison exacte des littéraux et contrôle exact du zéro au dénominateur. Un modèle techniquement inaccessible ne bloque pas un autre modèle reconnu |
| Modèle de calcul interdit, liste vide ou plus de 64 modèles | Configuration invalide | Inchangé. Le contrat historique impose une liste de modèles licites |
| NUMERATOR_TOO_LARGE | Incorrect | Inchangé. Le numérateur à un chiffre fait partie de la forme demandée pour la décomposition développée. La fraction propre de l'autre décomposition a une règle distincte |
| Réponse rationnelle exacte et équations linéaires | Lecture nulle assimilée à une erreur | Indéterminé sur longueur 1 024 et puissance de dix hors borne 1 000 dans la lecture rationnelle. Les filtres de forme restent propres aux règles |
| Ensembles rationnels et quadratiques | Lecture nulle assimilée à une erreur | Indéterminé pour longueur 1 024, plus de 12 termes quadratiques, 64 jetons par expression, 18 caractères par littéral, radicande réduit de produit numérateur × dénominateur supérieur à 10⁸ ou radicaux indépendants non représentables |
| Racine négative, division par zéro, fraction non irréductible quand exigée | Incorrect | Inchangé. Les lecteurs bas niveau conservent leur API nullable |
| Entiers distincts | Référence non sûre neutralisée, saisie non sûre refusée | Inchangé. Un entier hors plage sûre est différent de tous les entiers sûrs de la référence |
| Valeurs numériques, puissances, notation scientifique et conversions de grandeurs | Refus ou arrondi à zéro possible hors plage | numeric-limit sur dépassement ou perte du résultat non nul détectée. Unité imposée erronée et coefficient scientifique hors intervalle restent éliminatoires |
| Alternatives numériques, mesures, probabilité, symboles textuels et réponses exactes | Certaines références non lues étaient ignorées | Une alternative vérifiée suffit. Une référence non exploitable empêche de conclure par défaut à une erreur. La comparaison symbolique textuelle reste une comparaison de chaînes normalisées |
| Règles personnalisées | Contrat T2.A | Adaptation des règles exactes et des règles locales décimales et de probabilité. Aucun verdict déduit d'un texte |

Les codes et faits sont décrits dans [le contrat](evaluation-resultats.md).
Le lecteur et le score n'ont pas changé. La recherche QCM retient uniquement
un choix dont la validation a réussi. Le lecteur réutilise la soumission.
Aucune comparaison approchée ajoutée au calcul exact.

## Témoins et qualification

- 12x² − 27 et 3(4x² − 9) avec maxWork égal à 1 donnent une égalité
  prouvée et une forme indéterminée. Le budget usuel montre la possibilité
  de poursuivre et admet 3(2x − 3)(2x + 3).
- Pour z^8, le produit z^8(x+1) fournit un témoin, abcdefgh épuise les
  possibilités sans succès, abcdefghijklmnop atteint la borne de 2 048
  extensions. Une borne de trois facteurs non constants établit néanmoins
  l'échec du dernier produit. Aucun nouveau critère de divisibilité.
- Les sept tests de validationLimits couvrent entre autres les deux côtés
  et la valeur exacte des huit seuils de longueur, jetons, profondeur,
  exposant, coefficient, monômes et travail polynomial et rationnel.
  Les budgets sont atteints par construction, sans modifier le moteur.
- Les 143 verdicts algébriques historiques et leurs codes passent.
  Les tests T2.A couvrent la conservation du résultat, l'historique, les
  27 combinaisons champs/groupe, les absences, les incidents et les bilans.
- Chromium avec Playwright et Chrome local, evaluationBrowser.test.mjs,
  réussi sans test ignoré à 320, 375 et 1 440 px. Le nouveau cas 2^129-2^129
  conserve EXPONENT_LIMIT dans la session, la rétroaction neutre et 4 / 4.
  Le cas de recherche limitée, le bilan non calculable et le mixte restent testés.
- Contrôle source checkMathJaxConformity.mjs sur algebre et tableur-vertical
  puis g1, p1, equations-lineaires, equations-carrees et equations-produits-nuls.
  1 836 + 2 404 observations sans anomalie. Aucun changement de présentation
  ni de référence exportée observé. Pas de campagne PDF étendue.
- git diff --check sans erreur.

### Comparaison générale

Copies dans le dossier temporaire Windows hors synchronisation. Deux essais
préliminaires écartés pour les différences de fins de ligne de git archive
puis le caractère # du chemin temporaire isolé qui rompait trois imports URL.
Le témoin retenu utilise les fichiers de travail et les versions HEAD des
fichiers déjà touchés, avec leurs fins de ligne locales.

| node tests/run.mjs unit | Total | Réussis | Échecs | Ignorés | Durée |
| --- | ---: | ---: | ---: | ---: | ---: |
| Témoin T2.A | 1 399 | 1 374 | 25 | 0 | 161,30 s |
| T2.B final | 1 406 | 1 380 | 26 | 0 | 175,57 s |

Comparaison des emplacements et des messages d'assertion avant la pile.
Les 25 échecs T2.A sont retrouvés, tous liés aux empreintes et comparaisons
de sources. 24 diagnostics identiques. La liste de coordinatesCorrection
s'enrichit des validateurs area, calculationExpression, length, power,
probability, scientificNotation, speed et symbolicExact.

**Écart nouveau soumis à validation humaine.** dnbGeneratorModels.test.mjs
ligne 250 inclut String(fonction) dans l'empreinte M1. Le test s'arrête sur
01. Un calcul indépendant avec la même projection confirme aussi l'écart
sur 01_pro. Préfixes attendus et observés respectivement 804fcb79 → 1729496a
et e1d01ea6 → a1daae8b. Les fonctions concernées sont celles des questions
1, 2 et 4 en général, 2, 3 et 5 en professionnel. Leurs corps transmettent
désormais les indéterminations. Les masquer ou reconduire les anciens
booléens ferait perdre la valeur du témoin ou du diagnostic.

Contrôle complémentaire sur 0, 17, 2026, 1234, 3456, 98765 et 4294967295
pour chaque profil, en important drawSession et getCorrectQCMAnswer des
deux arbres. Égalité stricte de JSON.stringify(questions), figures et
corrections comprises, des cinq mixedRandom() suivants par session et des
126 références QCM. Cette comparaison ne remplace pas l'empreinte M1.
Aucune actualisation des empreintes. La campagne reste rouge.

## Performances

Node 24.24.0, Windows, commande node tests/validationLimits.bench.mjs.
Médiane de cinq lots après un lot de chauffe par scénario. Temps moyen par
appel de checkAnswerSmart, hors DOM, génération, rendu et export.

| Chemin | Appels par lot | ms par appel |
| --- | ---: | ---: |
| 3(x+2) et 3x+6 | 1 000 | 0,0621 |
| EXPONENT_LIMIT | 1 000 | 0,0331 |
| FACTOR_WORK_LIMIT | 100 | 0,3004 |
| COMMON_FACTOR_LIMIT | 3 | 78,0175 |
| POLYNOMIAL_WORK_LIMIT | 3 | 116,9597 |
| RATIONAL_WORK_LIMIT | 3 | 23,2688 |

Mesure indicative pendant la qualification locale. Les budgets bornent des
opérations, sans garantie de temps mural. Les cas combinatoires restent
sensiblement plus coûteux que les réponses usuelles.

## Fichiers et limites résiduelles

- Dans core, algebraFactorization.js, answerParser.js, correcteur.js,
  exactRationalAnswerRule.js, proofRational.js, quadraticSurdArithmetic.js,
  rationalSetAnswerRule.js et surdSetAnswerRule.js.
- Dans core/validators, algebraFactorForm.js, algebraValidator.js,
  calculationExpressionValidator.js, areaValidator.js, lengthValidator.js,
  volumeValidator.js, speedValidator.js, powerValidator.js,
  scientificNotationValidator.js, probabilityValidator.js et symbolicExactValidator.js.
- Validateurs locaux dans exercices/dnb/automatismes_dnb_entrainement_01.js
  et exercices/generators/dnbProfessionalTrainingQuestions.js. Aucun tirage,
  réglage DNB, énoncé ou corrigé modifié.
- Dans tests, evaluationBrowser.test.mjs, validationLimits.test.mjs et
  validationLimits.bench.mjs. AGENTS.md, docs/evaluation-resultats.md,
  docs/moteur-algebrique.md et le présent rapport.
- Examinés et conservés notamment answerEvaluation, evaluationResult,
  decompositionValidator et integerSetValidator. Les preuves guidées
  ont une validation distincte du contrat de notation des automatismes.
  Les comparaisons numériques historiques gardent leurs tolérances et
  les arrondis finis de Number ne sont pas tous détectables. Une règle
  tierce qui renvoie uniquement false ne donne aucune cause exploitable.
  Les tests n'épuisent pas toutes les combinaisons de formes et de limites.
  Aucun changement de domaine, de budget ou de méthode pédagogique.
