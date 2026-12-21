# AGENTS.md — Mon site de maths

## 1. Présentation du projet

`mon_site` est un site pédagogique de mathématiques destiné principalement aux élèves de collège.

Il comprend notamment :
- Des automatismes et questions flash.
- Des exercices interactifs.
- Des séries de préparation au DNB.
- Des exercices de géométrie avec démonstrations.
- Des corrections progressives.
- Des exports PDF pour les élèves et les enseignants.

Le site utilise principalement HTML, CSS et JavaScript, avec MathJax pour l'affichage des mathématiques.

**Objectif prioritaire :** préserver la rigueur mathématique, la clarté pédagogique et la fiabilité des exercices.

## 2. Périmètre et sécurité

- Travailler uniquement dans le dépôt demandé.
- Ne jamais modifier le dépôt indépendant `evaluations-nationales` depuis `mon_site`.
- Ne pas effectuer de commit, de push ou de déploiement sans demande explicite.
- Ne pas supprimer de fichiers ou refactoriser des modules sans nécessité démontrée.
- Préserver les fonctionnalités existantes.
- Limiter les modifications au périmètre du chantier demandé.
- Ne pas modifier les données pédagogiques sans autorisation.

Avant toute intervention, examiner les fichiers concernés et leurs dépendances.

## 3. Conventions mathématiques

### 3.1. Affichage intégral en MathJax

L'intégralité du contenu pédagogique des questions doit être composée en MathJax, et non uniquement les expressions mathématiques.

Cette règle concerne :

Les énoncés complets, y compris les phrases et les consignes.

Les propositions des QCM, y compris les propositions textuelles.

Les libellés pédagogiques associés aux contrôles de réponse.

Les corrections statiques.

Les corrections progressives.

Les explications et les démonstrations mathématiques.

Utiliser \text{...} pour les parties textuelles au sein des expressions MathJax.

Privilégier un bloc MathJax unique pour chaque énoncé, proposition ou étape de correction, en permettant un retour naturel à la ligne.

Ne pas juxtaposer du texte HTML et des fragments MathJax pour constituer une même phrase pédagogique.

Conventions :

Utiliser String.raw lorsque cela facilite l'écriture des expressions TeX en JavaScript.

Privilégier \dfrac pour les fractions.

Utiliser {,} pour les virgules décimales dans les expressions mathématiques.

Respecter les espaces des milliers.

Conserver les zéros significatifs lorsqu'ils présentent un intérêt pédagogique.

Respecter les conventions typographiques mathématiques.

Ne pas afficher de commandes TeX brutes.

Garantir une typographie homogène entre le texte et les expressions mathématiques.

Préserver la lisibilité et le retour à la ligne sur les petits écrans.

Les éléments structurels HTML, les figures SVG, les blocs Scratch, les tableaux, les contrôles interactifs, les boutons, les champs de saisie et les messages généraux de l'interface conservent leurs mécanismes de rendu appropriés.

Cette exception ne dispense pas de composer en MathJax les contenus pédagogiques textuels et mathématiques associés à ces éléments, lorsque cela est techniquement applicable.

Réutiliser en priorité les mécanismes de présentation MathJax déjà établis lors du chantier d'harmonisation des automatismes.

Toute création ou adaptation d'un générateur doit faire l'objet d'une vérification explicite de la conformité à cette règle, dans le lecteur et dans les exports PDF.

La seule présence d'éléments MathJax dans un énoncé ne constitue pas une preuve de conformité.

#### Exception spécifique aux séries tableur

Les formules de tableur doivent conserver leur rendu spécifique en police Latin Modern Mono, qu'elles apparaissent dans les énoncés, les propositions QCM ou les corrections.

Ne pas convertir les formules de tableur, les cellules et les tableaux natifs en MathJax.

Les énoncés, les consignes, les explications et les expressions mathématiques accompagnant ces éléments restent intégralement composés en MathJax.

Préserver les mécanismes de rendu et les réglages typographiques spécifiques aux séries tableur, dans le lecteur comme dans les exports PDF.

Les tests automatisés de conformité MathJax doivent prendre explicitement en compte cette exception et ne pas signaler ces contenus comme des anomalies.

### 3.2. Rigueur mathématique

- Vérifier systématiquement les calculs, les résultats et les démonstrations.
- Respecter les conventions mathématiques enseignées au collège.
- Ne pas confondre égalité mathématique et équivalence de chaînes de caractères.
- Préserver les unités et leur éventuelle exigence dans les réponses.
- Ne pas simplifier une expression si cela change son interprétation.

Pour les formules de tableur, éviter les écritures dont les priorités opératoires diffèrent entre les mathématiques, Excel et LibreOffice Calc.

### 3.3. Conclusion des résolutions d’équations

Dans tout générateur d’équations, y compris les futurs générateurs du lot 2G,
conclure la résolution par l’ensemble des solutions systématiquement encadré
en MathJax avec `\boxed{S=...}`. Cette convention vaut pour l’ensemble vide, une ou
plusieurs solutions, rationnelles ou irrationnelles exactes, en correction
détaillée ou concise, progressive, statique et imprimée.

### 3.4. Stratégies de factorisation

Arrêter la correction à la forme demandée et encadrer uniquement ce résultat.
Une méthode de référence ne restreint pas les réponses acceptées. Distinguer une
méthode préférée d’une méthode imposée. En cas de recherche interrompue, ne pas
conclure à la complétude.

En correction détaillée, rendre visibles le facteur commun et ses quotients,
y compris le facteur 1 utile. Expliciter les changements de signe et conserver
les étapes décisives en style concis. Présenter les rappels hors du calcul.
Limiter le surlignage au facteur commun, parenthèses comprises, et éventuellement
au signe de multiplication associé. Désactiver la couleur conserve le calcul.

## 4. Génération des exercices

- Préserver les graines aléatoires reproductibles.
- Ne pas modifier inutilement les bornes et distributions des générateurs.
- Conserver les réponses attendues et les règles de validation.
- Vérifier les questions générées sur plusieurs graines.
- Contrôler les cas limites et les erreurs de forme.
- Ne pas modifier la difficulté pédagogique sans demande explicite.

Les propositions QCM peuvent être mélangées, mais leur ordre doit rester stable pendant une même question.

### 4.1. Isolation des modules d'exercices

**Un exercice = un module indépendant.**

- L'import d'un module d'exercice ne doit jamais déclencher la génération de questions aléatoires.
- Aucun appel à `Math.random()` ni à une fonction consommant des tirages aléatoires ne doit être exécuté lors de l'import, y compris dans les initialisations du module.
- Générer les questions de manière différée, lorsque le moteur en a effectivement besoin pour la série sélectionnée, ou lors d'une régénération explicite.
- La simple importation, l'enregistrement dans le catalogue et la lecture des métadonnées d'un exercice ne doivent pas modifier l'état aléatoire global.
- L'ajout d'une série ne doit pas perturber les résultats reproductibles des autres séries.
- Lors de l'ajout d'un module, prévoir un test vérifiant l'absence de consommation aléatoire à l'import et, si nécessaire, un test d'isolation par rapport aux autres séries.

L'utilisation de `Math.random()` dans les fonctions de génération reste autorisée : c'est son exécution prématurée lors de l'import qui est interdite.

**Charger un exercice ne doit jamais modifier le comportement d'un autre exercice.**

### 4.2. Paramètres de génération, de validation et de présentation

Distinguer systématiquement les paramètres qui déterminent les données mathématiques,
les exigences de validation des réponses et la présentation des énoncés et des corrections.
Prévoir des réglages indépendants lorsque cela présente un intérêt pédagogique.

La consigne, les propositions du QCM et les corrections doivent respecter les paramètres
retenus. Par exemple, exiger une fraction irréductible à la saisie et choisir des données
pour lesquelles le calcul nécessite effectivement une simplification sont deux réglages
distincts, l'un de validation et l'autre de génération.

### 4.3. Justesse mathématique et forme de la réponse

Toute exigence pédagogique supplémentaire susceptible d'entraîner le refus d'une
réponse mathématiquement correcte doit être explicitée dans la consigne. Le correcteur
doit distinguer une erreur mathématique du non-respect d'une exigence de forme ou de méthode.

Un même générateur
doit pouvoir servir avec des exigences de forme différentes, selon la consigne :

- Exiger une fraction irréductible ou accepter toute fraction équivalente.
- Exiger une écriture décimale canonique ou accepter les zéros inutiles.
- Imposer une unité ou accepter les unités équivalentes.
- Exiger une forme algébrique donnée ou accepter les expressions équivalentes.

Réutiliser en priorité les validateurs et les réglages de validation existants.
Ne créer un validateur que si aucun mécanisme équivalent n'existe.

### 4.4. Mutualisation et profils DNB

Distinguer les modèles pédagogiques proposés dans le catalogue des modules qui les
produisent. Un même module indépendant peut alimenter plusieurs modèles, séries et
niveaux scolaires. Mutualiser les générateurs lorsque leurs différences peuvent être
exprimées par des paramètres.

Lorsqu'un modèle convient aux profils Général et Professionnel, utiliser le même
générateur et les mêmes paramètres pour les deux profils. Réserver les configurations
distinctes aux besoins pédagogiques identifiés.

### 4.5. Compatibilité des paramètres

L'ajout d'un paramètre, notamment par sa valeur par défaut, doit préserver le comportement
des questions et des séries existantes. Toute évolution d'un générateur ou d'un validateur
partagé doit être couverte par des tests de non-régression adaptés.

### 4.6. Généralisation des modèles issus des sujets officiels

Partir des questions officielles pour identifier les compétences mathématiques à
travailler. Concevoir les générateurs au-delà de la structure exacte et des
caractéristiques numériques de la question d'origine.

Prévoir dès la conception des paramètres qui permettent d'activer ou de désactiver
les extensions mathématiques et pédagogiques utiles. Ces réglages doivent permettre
d'adapter un même générateur aux séries, aux niveaux scolaires et aux objectifs visés
tout en maîtrisant précisément la difficulté des questions produites.

Choisir les extensions en fonction des programmes scolaires, des compétences
travaillées et des conditions de passation. Pour les automatismes du DNB, les
questions produites doivent être réalisables sans calculatrice. Écarter les
généralisations qui complexifient le code sans bénéfice pédagogique identifié.

### 4.7. Référentiels pédagogiques

S'appuyer sur les sujets officiels du DNB et sur les programmes de mathématiques
en vigueur. Prendre aussi en compte les nouveaux programmes dont la mise en
application est progressive, selon le calendrier applicable à chaque niveau.
Distinguer les automatismes des objectifs d'apprentissage propres à chaque
niveau scolaire.

Prévoir une progression pédagogique par paramétrage en réutilisant les modules
existants lorsque cela est possible.

Une évolution des programmes ne déclenche aucune modification automatique des
séries existantes ou de leur classification. Toute modification de cette nature
requiert une validation pédagogique préalable.

#### Indépendance des générateurs vis-à-vis des évolutions institutionnelles

Le site est un outil pédagogique pérenne. Son développement s’inscrit au-delà
de chaque session du DNB et de chaque version des programmes scolaires.
Définir les capacités des générateurs selon la cohérence mathématique,
l’intérêt pédagogique et les possibilités de progression des élèves. Prendre
les sujets officiels comme points de départ et sources d’inspiration pour
généraliser les modèles au-delà des situations évaluées.

Distinguer systématiquement trois niveaux.

1. Les capacités mathématiques intrinsèques des générateurs.
2. Les configurations pédagogiques adaptées aux niveaux, aux objectifs
   d’apprentissage et aux besoins des élèves.
3. Les configurations de préparation aux examens, éventuellement adaptées
   à une session particulière.

Les prescriptions institutionnelles peuvent guider les deux derniers
niveaux. Les capacités intrinsèques restent définies selon les critères
mathématiques et pédagogiques ci-dessus. Privilégier les adaptations par
paramétrage lors d’une évolution des programmes ou des modalités d’examen.
Toute suppression d’une famille d’exercices, d’un paramètre, d’une
fonctionnalité ou d’un mode de présentation demande une décision explicite.
Une notion retirée d’un programme peut rester disponible pour son intérêt
mathématique et pédagogique.

Distinguer les modalités pédagogiques d’entraînement des modalités
officielles d’évaluation.

- Un générateur d’équations peut proposer des familles au-delà des attendus
  d’une session particulière du DNB.
- Les modes QCM et Mixte conservent leur intérêt pédagogique même si un
  examen ne propose plus de QCM.
- Les générateurs de transformations géométriques peuvent conserver les
  rotations et les homothéties indépendamment de leur présence dans les
  programmes en vigueur.

Les choix de configurations pédagogiques et d’examen restent soumis à la
validation de l’enseignant.

### 4.8. Composition des générateurs

Les familles pédagogiques de génération ne constituent pas une liste fermée de
règles mathématiques. Une nouvelle technique de factorisation doit pouvoir
enrichir les stratégies et les générateurs sans reconstruire leur architecture.

Déclarer les règles mathématiques indépendamment des familles d’exercices.
Séparer leurs conditions d’application, les objets reconnus et la construction
des transformations de leur sélection pédagogique. L’ajout d’une règle doit
rester possible sans réécrire le moteur, le correcteur ou les générateurs.

Séparer la construction des objets mathématiques de leur présentation sous
forme de questions. Concevoir les traitements mathématiques comme des composants
combinables et les réutiliser entre générateurs. Par exemple, un générateur
d'équations doit pouvoir exploiter les composants de développement, de
réduction, de factorisation et d'identités remarquables.

Assembler les étapes de correction à partir des données et des résultats
intermédiaires des composants. Vérifier que leur combinaison conserve la
difficulté visée, l'exactitude des calculs et la reproductibilité des tirages.

### 4.9. Profils de calcul et maîtrise de la difficulté

Distinguer systématiquement la complexité mathématique de la question de celle
des calculs numériques qu'elle demande. Paramétrer ces deux dimensions
indépendamment lorsque la nature de la question le permet.

Pour les générateurs concernés, prévoir cinq profils de calcul :

- **Calcul mental** — calculs réalisables mentalement grâce aux automatismes
  et aux propriétés des nombres et des opérations.
- **Calcul posé facile** — opérations simples et peu nombreuses, avec des
  données numériques bien choisies.
- **Calcul posé intermédiaire** — opérations moins immédiates qui exigent une
  bonne maîtrise des techniques opératoires.
- **Calcul posé difficile** — opérations plus exigeantes, éventuellement en
  plusieurs étapes ou avec des décimaux, qui restent raisonnablement
  réalisables sans calculatrice.
- **Calculatrice** — données numériques moins contraintes, pouvant demander
  des calculs plus complexes ou des arrondis.

#### Règles de conception

- Utiliser des configurations paramétrables d'un même générateur. Retenir
  uniquement les profils pertinents pour la question. Une question sans calcul
  numérique peut se passer de profil de calcul.
- Définir les contraintes numériques selon la nature des opérations, le nombre
  d'étapes, le niveau des élèves et le temps imparti. Évaluer la difficulté
  d'après la taille et les propriétés des nombres, leurs relations, les
  simplifications possibles et les stratégies de calcul mobilisables.
- Tenir compte du calcul posé parmi les stratégies autorisées sans calculatrice.
- Permettre de sélectionner un ou plusieurs profils à la configuration d'une
  série. Assurer leur compatibilité avec les autres paramètres mathématiques
  et pédagogiques du générateur.
- Garder les profils extensibles afin de pouvoir les ajouter, les modifier ou
  les affiner sans refonte du moteur.
- Traiter les profils de calcul, les niveaux scolaires et les catégories DNB
  Général et Professionnel comme des réglages distincts.

#### Application aux automatismes du DNB

- Exclure les tirages nécessitant une calculatrice.
- Privilégier les profils « Calcul mental » et « Calcul posé facile ».
- Autoriser le profil « Calcul posé intermédiaire » lorsque la difficulté et
  la durée sont compatibles avec les conditions de l'épreuve.
- Réserver principalement le profil « Calcul posé difficile » aux séries
  thématiques et aux entraînements sans calculatrice plus approfondis.

#### Application progressive

Appliquer ces règles aux futurs générateurs et aux générateurs existants lors
de leur réutilisation ou de leur adaptation. L'introduction de ces profils ne
justifie pas à elle seule une refonte générale des générateurs existants.
Prévoir à terme leur utilisation comme critères de sélection dans les séries
personnalisées.

### 4.10. Diversité et coût de génération

- Préserver l’espace des configurations pédagogiquement admissibles lors des
  optimisations. Justifier, documenter et contrôler toute limitation de
  diversité. Indiquer sa portée et préciser si elle relève d’un choix
  pédagogique ou d’une contrainte d’implémentation.
- Privilégier les constructions directes et les indexations compactes qui
  permettent d’accéder à toutes les configurations admissibles lorsque le coût
  le permet. Choisir la méthode selon les besoins du générateur. L’exploration
  exhaustive est une possibilité, à évaluer selon le contexte.
- Pour un tirage hiérarchisé, préserver les pondérations pédagogiques des
  niveaux de choix indépendamment du nombre de constructions admissibles
  dans chaque branche.
- Pour un espace combinatoire important, vérifier conjointement la diversité,
  la couverture des valeurs admissibles, la reproductibilité, les temps de
  préparation et de tirage et la consommation mémoire. Mesurer séparément la
  diversité mathématique ou structurelle et la variation visuelle due, par
  exemple, aux permutations ou au choix d’une lettre.
- Appliquer ces contrôles aux nouveaux générateurs et aux générateurs lors des
  interventions qui touchent leur espace de tirage ou leurs performances.

### 4.11. Évaluation et neutralisation

Évaluer une seule fois la soumission et transmettre le résultat initial à la
rétroaction, aux corrections, à l’historique et au bilan. Distinguer l’état de
soumission, le déclencheur, le verdict et la contribution. Le statut canonique
est « correct », « incorrect » ou « indeterminate ». Conserver les diagnostics
structurés et les faits démontrés, sans les déduire du texte affiché.

Une incapacité technique à conclure ne pénalise jamais l’élève. Distinguer
les protections internes du moteur des limites pédagogiques explicitement
annoncées dans la consigne. Seules ces dernières peuvent justifier un refus
pour dépassement. Pour des
conditions cumulatives, une erreur certaine suffit à conclure à l’échec.
Sinon, une condition indéterminée neutralise la question entière. Conserver les
résultats individuels. Identifier indépendamment la référence QCM sans repli
positionnel. Signaler les incidents inattendus pour la maintenance.

Chaque question contribue au plus une fois. Retirer les indéterminations du
dénominateur historique sans modifier la progression ni le traitement des
absences. Annoncer leur nombre et afficher « Score non calculable » si le
dénominateur est nul. Réinitialiser la session à chaque redémarrage. Conserver
les données personnelles en mémoire uniquement, hors des exports. Voir
[le contrat du lecteur](docs/evaluation-resultats.md).

## 5. Modes de fonctionnement

Le site utilise notamment :
- Le mode Réponse.
- Le mode Diaporama.
- La saisie directe.
- Les QCM.
- Le mode Mixte.

Toute modification d'une série doit préserver les modes qui lui sont applicables.

Vérifier notamment :
- La validation des réponses.
- Le passage à la question suivante.
- La navigation clavier.
- Les scores et compteurs.
- Les corrections.
- L'historique des réponses.

En Diaporama, ne pas afficher de message d'évaluation lorsqu'aucune réponse n'est attendue.

## 6. Corrections progressives

Certaines séries de géométrie utilisent des corrections en plusieurs scènes.

Préserver :
- L'ordre pédagogique des étapes.
- Les figures et leurs propriétés géométriques.
- La distinction entre les étapes de démonstration et de calcul.
- Les transitions entre phases lorsqu'elles existent.
- Le comportement de `Entrée`, `Maj+Entrée` et `Flèche haut`.

Ne pas remplacer une correction progressive par une correction globale sans demande explicite.

Consulter `docs/corrections-multi-phases.md` lorsqu'il existe et que le chantier concerne ces exercices.

## 7. Figures mathématiques

- Conserver la géométrie et les proportions des figures.
- Ne pas modifier les couleurs ou les codages sans nécessité.
- Ne pas ajouter de propriétés géométriques non garanties par l'énoncé.
- Vérifier la correspondance entre la figure et la réponse attendue.
- Éviter les chevauchements entre labels, segments et annotations.
- Préserver les figures dans les corrections et les exports PDF.

Les figures schématiques ne doivent pas être transformées automatiquement en figures supposées exactes.

## 8. Exports PDF

Les exports PDF font partie des fonctionnalités essentielles du site.

Vérifier :
- Le format A4.
- Les titres et les identités des élèves.
- La présence des énoncés, figures et propositions QCM.
- Les espaces de réponse.
- Les corrections.
- La pagination.
- L'absence de débordement ou de contenu coupé.

Éviter de séparer un énoncé de ses propositions ou de sa figure entre deux pages lorsque cela nuit à la lecture.

Ne pas modifier le moteur général d'export pour corriger un problème local sans justification.

## 9. Interface et responsive

Le site doit rester utilisable sur ordinateur, tablette et téléphone.

Tester lorsque le chantier touche à la présentation :
- 320 px.
- 375 px.
- 1440 px.

Éviter les débordements horizontaux.

Ne pas réduire excessivement la taille des caractères pour masquer un problème de mise en page.

Privilégier des solutions CSS locales et réutilisables.

## 10. Tests et vérifications

Avant une modification importante :
1. Identifier le comportement existant.
2. Reproduire le problème si nécessaire.
3. Préserver un témoin avant modification.
4. Effectuer les changements ciblés.
5. Exécuter les tests pertinents.
6. Ajouter des tests de non-régression.
7. Vérifier les exports PDF si le rendu est concerné.

Utiliser des tests Node et Chromium lorsque cela est pertinent.

Placer toute copie temporaire du dépôt utilisée pour les tests dans un dossier non synchronisé, par exemple sous `%TEMP%` sur Windows. Vérifier que le chemin résolu est hors de OneDrive et de tout autre dossier synchronisé avant de créer la copie.

Ne jamais annoncer qu'un test a réussi s'il n'a pas réellement été exécuté.

Distinguer les erreurs nouvelles des anomalies préexistantes.

### 10.1. Contrôles automatisés de conformité MathJax

Toute création ou adaptation d'une série, d'un générateur ou d'un composant de présentation doit être accompagnée des contrôles automatisés de conformité MathJax pertinents.

Réutiliser les mécanismes de contrôle mutualisés documentés dans `tests/README.md`.

Lors de la création ou de l'adaptation d'un générateur :

- Enregistrer les modèles et les branches de présentation concernés dans les fixtures de conformité.
- Utiliser des graines reproductibles.
- Fournir des témoins indépendants des contenus pédagogiques attendus.
- Vérifier les énoncés, les consignes, les propositions, les libellés pédagogiques et les corrections statiques et progressives.
- Exécuter systématiquement le contrôle rapide des sources sur les contenus concernés.
- Exécuter les contrôles Chromium et PDF pertinents lorsque la présentation pédagogique est créée ou modifiée.
- Vérifier les consommateurs des composants partagés susceptibles d'être affectés.

Respecter strictement les exceptions définies dans la section 3.1, notamment le rendu spécifique des séries tableur en police Latin Modern Mono.

Ne jamais affaiblir les assertions, supprimer un contrôle ou ajouter une exception injustifiée dans le seul but de faire réussir les tests.

Toute modification du détecteur de conformité doit être accompagnée de tests vérifiant son efficacité sur des contenus conformes et non conformes.

Effectuer une campagne complète de conformité du catalogue avant toute publication importante.

Les tests automatisés complètent la validation mathématique, pédagogique et visuelle. Ils ne s'y substituent pas.

La conformité MathJax ne suffit pas à garantir la qualité typographique du rendu.
Pour tout nouveau générateur ou générateur adapté, exécuter les contrôles typographiques
pertinents dans le lecteur sur ordinateur et mobile, ainsi que dans les exports PDF
concernés, y compris les corrections et les Archives. Vérifier les lignes de base,
les tailles du corps des expressions, les retours à la ligne et l'intégralité des
calculs. Préserver la position et la taille propres aux exposants, aux indices et
aux termes des fractions. Une chaîne d'égalités tient sur une ligne lorsque la largeur
le permet, sans débordement ni coupure.

Tester les consommateurs concernés lorsqu'un composant partagé évolue. Examiner
visuellement des cas représentatifs, en particulier les expressions longues ou à
plusieurs niveaux et les changements de page à l'impression. Appliquer ces exigences
progressivement aux nouveaux développements et aux composants modifiés. Les séries
historiques sont concernées au fil des interventions sur leur présentation.

## 11. Organisation des chantiers

Privilégier des interventions limitées et cohérentes.

Pour l'harmonisation MathJax des automatismes, consulter les rapports et inventaires présents dans :

`output/audit-automatismes-mathjax/`

Ne pas reconvertir une série déjà harmonisée sans nécessité.

Mettre à jour l'inventaire après chaque lot.

Conserver les rapports utiles aux vérifications, sans publier inutilement les fichiers temporaires.

## 12. Compte rendu attendu

À la fin de chaque intervention, indiquer :
- Les fichiers modifiés.
- Les problèmes corrigés.
- Les choix techniques importants.
- Les tests réellement exécutés et leurs résultats.
- Les limites ou anomalies restantes.
- Les éventuelles modifications pédagogiques.

Ne pas effectuer de commit ni de push sans autorisation explicite.

**Principe général : une amélioration technique ne doit jamais dégrader la justesse mathématique, la compréhension des élèves ou le fonctionnement d'un exercice existant.**
