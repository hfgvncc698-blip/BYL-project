# Recette

QA indépendant cycle_qa : PASS pour diff et tests ciblés V1.

Commandes exécutées indépendamment, toutes PASS :
- node scripts/testCycleStatus.mjs
- node scripts/testCurrentCoachProgram.mjs
- node scripts/testCycleActivityDates.mjs
- node scripts/testDashboardCycle.mjs
- node scripts/testCyclesToPrepare.mjs
- node functions/scripts/testTrainingCycleCompletion.cjs
- git diff --check (également exécuté root : PASS)

Développeur : les commandes ci-dessus et node scripts/testTrainingCycles.mjs, node scripts/testCycleValidationJourney.mjs passent. Lint ciblé PASS, node --check serveur PASS, npm run build PASS. Budgets PASS (initial 481.3/490 KiB, CoachDashboard 69.8/70 KiB). Avertissement de taille de chunks >500 kB, non bloquant. Nouveau testCycleStatus ajouté à test:release-regressions ; suite complète non exécutée, huit scripts ciblés exécutés.

Couverture : chaîne complète octobre/novembre/nouveau décembre sur fixtures, début partiel réel, édition avant début rejetée, résumé _lastSessionMs ne contourne plus l'historique explicite, pas de fausses validations, idempotence, historique, exclusions et mode indépendant, terminal tous clos. Aucun nouveau listener ni écriture au chargement.

Limites : navigateur et triggers déployés non vérifiés ; aucune donnée réelle consultée pour les tests ou modifiée. La projection frontend corrige les statuts localement ; la persistance serveur de la nouvelle règle nécessite un déploiement Functions, non effectué et non autorisé par cette mission.
