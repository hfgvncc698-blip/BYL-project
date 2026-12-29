# C69 — Résultats

**FAIL pour la couverture complète. PASS pour la correction locale D1.** Base et empreintes initiales dans PLAN.md. Aucun changement de données, droits ou déploiement.

## Banque partagée

Lecture des champs techniques de training (393), warmup (35), cooldown (180), ergometre (38). Inventaire Storage sous Exercices/. Aucune donnée client. Les 646 lignes de catalogue.csv correspondent aux documents avant dédoublonnage.

- 2 810 références distinctes. Contrôle HTTP des URL renseignées, lecture SDK privilégiée pour 24 chemins seuls, comparaison des tailles et décodage intégral avec ffmpeg -v error -xerror -threads 1 -i INPUT -map 0:v:0 -f null -. Second passage avec accès aléatoire sur fichier temporaire privé pour 688 MP4 non lisibles en flux. Les 2 002 photos et 806 vidéos présentes sont décodables. Deux PNG absents pour T378. Les avertissements Node MaxListenersExceededWarning des flux SDK n’ont pas interrompu les lectures.
- 68 autres fiches ne contiennent que des adresses d’exemple. Les 58 PNG sans référence dans les fiches sont décodables, sans preuve suffisante pour les réattribuer.
- 577 fiches contiennent des médias lisibles, dont 403 avec vidéo. 575 ont au moins un média sélectionnable dans les quatre surfaces pour chaque préférence. Ce chiffre ne garantit ni l’identité du mouvement ni l’accès depuis chaque appareil.

## Comparaison

Extraction des fonctions du code local avec Node, pour chaque document et les deux préférences. Résolution simulée sur la liste des fichiers lisibles. Les colonnes de catalogue.csv comptent les candidats distincts après sélection et repli, pas les téléchargements effectués par un navigateur. Les photos intermédiaires sont exclues par les écrans sur 27 fiches. T353 et T334 ont une clé départ répétée.

| Surface | Fiches avec média | Dont vidéo |
| --- | ---: | ---: |
| Banque du builder | 576 | 403 |
| Player | 577 | 403 |
| Viewer client | 575 | 402 |
| Aperçu automatique après D1 | 577 | 403 |

- T384 est partagé par deux fiches, le dédoublonnage de la banque dépend de leur ordre. Le tableau reproduit l’ordre relevé. Le viewer client masque volontairement Crunch machine unilatéral et Leg Curl Debout. Gardes conservées.
- T379 a une substitution T031 dans la banque et l’aperçu automatique seulement. Vérification humaine du mouvement requise avant harmonisation.
- Quatre variantes Step-Up passent de zéro à deux photos et une vidéo par préférence dans l’aperçu automatique. Dans Chrome isolé à 390 × 780, test des composants ExerciseMediaPanel du viewer client et de l’aperçu compilés via Vite avec fichiers fictifs et accès simulé. Vidéo en lecture et deux photos décodées après changement rapide et réponse tardive de l'ancien exercice. Miniatures de sélection simplifiées dans le test. Pas de parcours exhaustif connecté, de vérification individuelle Safari ou de contrôle visuel des mouvements.

## Recette indépendante

QA69 confirme les gardes asynchrones et la non-persistance des URL d’affichage. git diff --check, ESLint ciblé et node scripts/testPreviewMedia.mjs, testPreviewReplacement.mjs, testExercisePresentation.mjs, testStandingCalfMedia.mjs et testPlayerExerciseEditing.mjs réussis. npm run build réussi par l’orchestrateur, budgets respectés.
