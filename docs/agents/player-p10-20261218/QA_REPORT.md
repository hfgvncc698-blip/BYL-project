# Recette P10 v2
- Chrome isolé et données fictives. node /private/tmp/p10qa.cjs, compteurs 43 → 3 → 40 → 43 puis recherche et zéro à 932 et 320 px. QA PASS, focus et valeurs accessibles conservés.
- node /private/tmp/byl-p10.cjs, champs à 320, 466 et 932 px, 400 px en réduction. UX PASS sur les trois captures. Test indépendant des bornes node /private/tmp/p10qa-boundary.cjs PASS après correction, régression couverte par scripts/testPlayerMetricSwipe.mjs.
- node scripts/testPlayerTranslations.mjs, 192 clés dans les sept langues, variables identiques sans repli. Tests individuels scripts/testPlayer*.mjs et scripts/testSessionResume.mjs réussis.
- npm run build, budgets respectés, SessionPlayer 37,9 Kio sur 38. npm run test:smoke, 53 réussites. ESLint ciblé sans erreur, deux avertissements préexistants dans Clients.jsx. git diff --check OK.
- Pas de contrôle sur appareil physique ou sur données réelles. Aucun déploiement.
