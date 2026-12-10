# Recette provisoire
- node scripts/testGeolocationBootstrap.mjs : PASS, autorisation native seule, garde identité/consentement, aide bloquée et fermeture.
- node scripts/testGeolocationSessionLifecycle.mjs : PASS, 26 scénarios.
- node scripts/testLocationPreference.mjs : PASS, préférence isolée, purge et réactivation, traductions.
- npx eslint src/components/GeolocationBootstrap.jsx src/hooks/useGeolocation.js src/hooks/useLocationPreference.js src/utils/geolocationSession.js : PASS.
- npm run build : PASS ; budgets gzip respectés (initial 481,3 KiB / 490 KiB).
- QA indépendant cycle_qa : PASS ciblé. A exécuté Bootstrap, lifecycle (26), LocationPreference, GeoVisitTracking et git diff --check : tous PASS. Relecture confirme isolation session et garde RouteAnalyticsListener avant transmission. Build vérifié par root, non relancé par QA.
Limites : aucune permission ni position réelle demandée ; comportement natif iOS/Android/desktop non testé sur appareils. Le navigateur conserve autorité sur persistance du grant et blocage.
