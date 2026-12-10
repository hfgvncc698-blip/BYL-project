# Recette provisoire
PASS testAdminGeoExactDay.mjs : dates réelles/bissextiles/futures, jours calculés dans deux routes et fallback, clé cache et guards. PASS testAdminCityTable.mjs et testAdminGeoInteraction.mjs. Lint frontend PASS. Build final PASS après ajout dernière visite. Aucun accès aux données réelles par tests synthétiques. QA cycle_qa indépendant : PASS ciblé, quatre scripts date/dernière visite/tableau/interactions et diff --check réussis. Parcours navigateur non testé par QA.

## Dernière visite par ville
Demande complémentaire utilisateur : cellule vide pour ville récemment nommée. Correction privilégie timestamp réel des recentVisitors de période, dernière valeur par ville ; agrégats en fallback, aucune mutation données. testAdminCityLastVisit.mjs PASS : dernier timestamp réel, jour/fuseau, historique agrégat fallback.
