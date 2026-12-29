# C73 — Contrôles locaux

- node scripts/testGeolocationSessionLifecycle.mjs — 27 cas réussis, notamment préférence existante sans marqueur, permission indéterminée ou indisponible, reprise explicite, révocation, changement de compte, refus et rechargement.
- node sur scripts/testGeolocationBootstrap.mjs, scripts/testLocationPreference.mjs, scripts/testGeoVisitTracking.mjs et scripts/testPlayerSettingsLayout.mjs — réussis.
- git diff --check et ESLint ciblé sur les deux hooks et GeolocationBootstrap réussis.
- npm run build réussi, budgets respectés.
- Simulation des permissions, sans GPS réel ni Safari sur appareil. Aucun changement de permission du navigateur.
- QA73 PASS indépendant sur 27 cas, bootstrap, préférences, ESLint et diff. Pointillés retirés.
