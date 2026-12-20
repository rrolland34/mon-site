# T2.A — Évaluations indéterminées

## Périmètre et état initial

Dépôt propre sur main, HEAD 79f963c3ce1a3eb988e53e83ef35092a53f72019,
23 commits devant origin/main. Le rapport d’audit T2 n’a pas été retrouvé
dans le dépôt. Le périmètre a été reconstitué à partir du cahier des charges
T2.A et des appels effectifs. Aucun générateur ni paramètre DNB modifié.

Les automatismes passent par questions_flash.html et main.js. Le lecteur
exercise_player.html partage la rétroaction finale, avec une validation des
preuves distincte. Aucune migration de script.js.

## Décisions

Le [contrat canonique](evaluation-resultats.md) décrit les adaptateurs, les
incidents, le cumul des conditions et les données de session. Les sorties
historiques correct et isCorrect restent disponibles. La notation et la
progression sont distinctes. Les champs et la règle de groupe conservent leurs
diagnostics, y compris si un autre champ suffit à établir un échec.

La rétroaction reprend la première évaluation. Les recherches indépendantes
de référence QCM réutilisent le verdict du choix soumis. Les factures en
saisie directe utilisent le diagnostic de formule déjà obtenu. Les formules
restent en Latin Modern Mono. La correction de référence reste distincte
du message neutre. La saisie graphique de l’horloge peut être validée par
son état même quand le champ texte est vide.

Le témoin 3(4x² − 9) pour 12x² − 27 avec maxWork égal à 1 établit
l’équivalence, mais laisse la forme indéterminée. La référence complète est
3(2x − 3)(2x + 3). Une limite de travail nulle est une configuration invalide.

| Réussites | Erreurs | Neutralisations | Affichage |
| ---: | ---: | ---: | --- |
| 3 | 2 | 0 | 3 / 5 |
| 3 | 1 | 1 | 3 / 4 et 1 question hors score |
| 4 | 0 | 1 | 4 / 4 et 1 question hors score, sans félicitations globales |
| 0 | 0 | 5 | Score non calculable et 5 questions hors score |

## Fichiers

- Contrat et calcul dans core/evaluationResult.js et core/sessionScore.js.
- Adaptateurs dans core/correcteur.js et core/answerEvaluation.js.
- Parcours dans main.js, exercise_player.html, core/answerHistory.js,
  core/answerFeedback.js, core/corrections.js, exercices/spreadsheetPresentation.js et style.css.
- Bilans dans core/sessionCompletion.js, core/correctionCompletion.js et core/finalScore.js.
- Scénarios dans tests/evaluationResult.test.mjs et tests/evaluationBrowser.test.mjs.
  Pilotage du lecteur dans tests/helpers/mathJaxBrowserProbe.mjs.
- Intégration des dépendances et assertions de session dans les tests
  answerLock, dnbPlayerFlow, formulesTableurFeedback, progressiveCorrections,
  questionDuration et timeDurations du dossier tests.
- Règles et documentation dans AGENTS.md, docs/evaluation-resultats.md et ce rapport.

## Qualification

- Campagne générale node tests/run.mjs unit en cours de chantier, 1 372 succès
  sur 1 397 en 198 s. Les 25 échecs concernent des empreintes ou des comparaisons
  de sources historiques. Ces mêmes tests échouent sur le témoin HEAD isolé
  sous le répertoire temporaire non synchronisé. Les listes de différences
  peuvent évoluer avec ce lot, notamment pour coordinatesCorrection. Les
  empreintes et les assertions n’ont pas été assouplies. La campagne globale
  reste rouge. Les dernières retouches ont été vérifiées par sélection ciblée.
- Sélection finale de 174 tests réussis, aucun ignoré, 12,84 s. Elle comprend
  evaluationBrowser, evaluationResult, answerLock, progressiveCorrections,
  dnbPlayerFlow, questionDuration, formulesTableurFeedback, tableurFactures
  et tableurFacturesProgressive, algebraExact, algebraFactorForm,
  answerFeedbackPresentation, timeDurations, exportStyles et mathJaxConformity.
  Les 143 verdicts algébriques et leurs codes sont conservés.
- Les contrôles incluent 27 combinaisons de deux champs et d’une règle de
  groupe, délai, double soumission, reprise, zéro, cases, points, QCM sans
  référence établie, mixte, anciennes entrées et confidentialité de l’Archive.
- Chromium aux largeurs 320, 375 et 1 440 px. Les quatre bilans et un cas
  personnalisé produisent 15 captures bilan-*.png. La sonde vérifie aussi la
  largeur de page. Le premier témoin de test avait un énoncé insécable,
  corrigé dans la sonde. La carte neutre et la référence ont des tailles adaptées.
- Contrôle mutualisé source sur algebre et tableur-vertical, 1 836 observations
  sans anomalie. Contrôle PDF des deux suites, graine 17, 18 documents et
  1 682 observations sans anomalie. Les deux tests algebraTransformationsBrowser
  ont aussi réussi pour 2E.4 et 2F.3, avec 32 PDF A4 de corrigés et Archives.
  Les fichiers de qualification sont hors dépôt, dans le dossier t2a joint.
- git diff --check sans erreur.

## Coût et limites

L’enregistrement est à accès direct par rang. Le bilan parcourt les entrées
une fois et la mémoire suit la taille des résultats conservés. Une mesure
locale sous Node 24.24.0 de 10 000 sessions synthétiques de 20 neutralisations
a pris 18,65 ms pour l’enregistrement et le bilan seuls. Ce chiffre exclut
validation, DOM et MathJax. La recherche QCM reste linéaire en nombre de choix.

Une exception du validateur reste observable dans la console et les tests.
Aucune classification supplémentaire des limites internes des autres
validateurs, réservée à T2.B. Aucun système de pondération ni stockage durable.
Validation humaine attendue avant toute suite.
