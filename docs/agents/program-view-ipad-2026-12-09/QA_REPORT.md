# Vérification

PASS node scripts/testVisibleVideoPlayback.mjs : visibilité, reprise, promise play tardive, pause hors écran, boucle visible, nettoyage listeners/observer, fallback sans IntersectionObserver. PASS testExercisePresentation, testProgramDisplayMetrics, testPlayerBuilderSync. Lint ciblé et diff check PASS. Build en cours.

Limite : aucun test matériel iPad/Safari Split View, aucune mesure mémoire GPU réelle. La disparition des textes et le blocage tactile ne sont pas reproduits ; la réduction de charge est vérifiée dans le code/tests, pas une preuve de résolution complète sur appareil. Aucun média/donnée réelle utilisé pour tests.

Compilation npm run build PASS ; tous budgets respectés. Pas de déploiement.
