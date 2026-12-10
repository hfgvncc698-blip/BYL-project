# Recette provisoire
PASS : testVisitCityResolver.cjs (cache, coalescence, file, deadline, consentement, absence données identité/adresse, pas fallback publique, rejet résultats tardifs).
PASS : testAdminCityTable.mjs (métriques PV/UV, périodes, déduplication, compteurs canoniques non doublés, CSP et tuiles).
PASS : testGeoVisitEnrichment.cjs, testLatestOpeningLocation.cjs, testAdminGeoInteraction.mjs, testGeoVisitTracking.mjs, testAdminVisitLocation.cjs.
PASS : npm run test:deploy (19 protections), npm run build (budgets respectés), lint ciblé frontend, node --check backend, diff --check.
Test fournisseur réel sur coordonnées publiques centre Paris, sans données client : OpenCage retourne Paris/FR. Aucune clé enregistrée dans ce rapport.
QA cycle_qa : PASS ciblé, sept scripts indépendants et diff --check réussis. Vérification navigateur root : 15 tuiles OpenStreetMap sur15 chargées sur carte existante, sans copie des positions/identités. Dernier ajout texte explicatif après build, lint repassé. Limites : fournisseur configuré nécessaire, résolution ville non garantie aux frontières ou si fournisseur indisponible ; historique affiché borné. Aucun déploiement.

Après activation API locale, actualisation demandée par utilisateur : tableau auparavant vide comporte une ligne ville, aucune alerte. Aucun nom, coordonnées ni identité copiés dans les preuves. Build final après texte explicatif : PASS.
