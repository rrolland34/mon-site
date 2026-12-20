# Contrat d’évaluation du lecteur

Le lecteur des automatismes de questions_flash.html démarre dans main.js.
Le lecteur de preuves de exercise_player.html conserve sa validation des étapes et transmet le résultat de la réponse finale au même affichage.
Aucune page HTML du dépôt ne charge script.js comme lecteur des automatismes.

## Verdict et diagnostic

La frontière publique checkAnswerSmart conserve les propriétés historiques et
applique evaluationResult. Un validateur personnalisé peut renvoyer par exemple

~~~js
{
  status: "indeterminate",
  valid: false,
  diagnostic: { kind: "search-limit", code: "FACTORIZATION_UNDETERMINED" },
  facts: { equivalent: true, requiredForm: "indeterminate" }
}
~~~

Le statut fait autorité. Les adaptateurs acceptent aussi valid ou correct booléen,
avec indeterminate vrai si nécessaire. Un booléen faux seul désigne une erreur.
Un booléen vrai contredisant le verdict ou une sortie sans verdict exploitable
provoque une TypeError. Le correcteur appelé directement laisse remonter les
exceptions. À la frontière interactive, evaluateSafely les signale avec leur pile
dans la console, inscrit un diagnostic exception et neutralise la condition.
Une configuration invalide connue porte un diagnostic configuration. La recherche
incomplète de factorisation porte le diagnostic search-limit. Le texte de feedback
ne sert jamais à déduire l’équivalence mathématique.

Pour des champs cumulatifs, fieldResults et groupResult conservent les verdicts
locaux. La priorité est incorrect, puis indeterminate, puis correct. Un champ
manquant reste une condition non satisfaite. Une preuve locale d’équivalence
ne s’étend pas à la réponse entière.

En QCM, la référence est cherchée parmi les choix avec la règle du mode. Le
choix déjà évalué est réutilisé. Une proposition non établie ne reçoit pas de
marquage positif. En l’absence de liste et de règle, une référence qcmAnswer
explicitement fournie peut être imprimée. Aucun choix n’est déduit du rang.

## Qualification des limites internes (T2.B)

Le correcteur conserve le code historique au niveau de la réponse. Le couple
`diagnostic.kind` et `diagnostic.code` décrit la condition bloquante. Ainsi
`INVALID_ALGEBRA_EXPRESSION` peut accompagner une syntaxe fautive ou un
dépassement de budget. Utiliser exclusivement `status` pour noter.

| Catégorie | Interprétation |
| --- | --- |
| exact-limit | Une borne de lecture, de représentation ou de travail bloque le calcul exact. |
| numeric-limit | Une conversion numérique sort de la plage représentable. |
| factor-selection-limit | La recherche d'un sous-produit imposé n'a pas abouti dans le budget. |
| search-limit | La recherche de complétude est interrompue sans témoin décisif. |
| reference-invalid | Une alternative attendue est mal formée ou indéfinie. |
| reference-limit | Une protection empêche d'examiner une alternative. |
| configuration | Les paramètres sont incohérents ou un modèle structurel est interdit. |
| exception | Incident imprévu remonté à la frontière interactive et signalé en console. |

Une référence vérifiée suffit. Si aucune ne convient, une alternative
inexaminée interdit de déclarer une valeur fausse. Le contrôle indépendant
de la forme peut encore établir une erreur. Dans ce cas `referenceDiagnostic`
conserve la difficulté et `facts.equivalent` vaut `"indeterminate"`.
Après preuve d'égalité, une recherche inachevée conserve `equivalent: true`
et `requiredForm: "indeterminate"`. Le lecteur applique ensuite les règles
cumulatives et le traitement des absences de T2.A. Les causes techniques
ne sont pas des messages destinés à l'élève.

## Session et score

Chaque rang de passage possède une entrée en mémoire dans sessionEntries.
rawAnswer précède le nettoyage des champs ou la normalisation du LaTeX QCM.
normalizedAnswer correspond à l’entrée du lecteur, avant les traitements internes
propres au validateur. Le résultat initial, son diagnostic et ses faits sont conservés.

| Axe | Valeurs |
| --- | --- |
| submission | submitted, partial, absent, skipped |
| trigger | submit, timeout, skip |
| status | correct, incorrect, indeterminate ou null sans soumission |
| contribution | earned vaut 0 ou 1, counted indique la participation au dénominateur |

Un délai avec saisie en mode Réponse évalue la saisie. Une absence reste dans
le dénominateur initial. En Diaporama sans saisie, le lecteur garde la référence
pour la correction et affiche uniquement la fin du diaporama. Les anciens
historiques restent lisibles via leurs booléens et leurs réponses de référence.
Le lecteur ne reconstitue pas une note depuis les archives.

Pour N questions, C réussites et I indéterminations, D = N − I. Le résultat est
C/D si D est positif. Si D est nul, score vaut null et aucun taux n’est calculé.
Le compteur answeredCount reste indépendant. Les entrées de session sont
réinitialisées au démarrage et lors du renouvellement de la sélection DNB.
Aucune persistance ni transmission des saisies aux PDF n’est ajoutée.
