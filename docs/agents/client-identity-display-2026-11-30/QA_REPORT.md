# QA

PASS ciblé indépendant : noms canoniques/alias contradictoires, effacement explicite, recherche, projection sur tableau client actualisé, identité par ID strict (sans rapprochement par email), immutabilité des événements, titres personnalisés/groupes préservés.

`testClientIdentityDisplay.mjs` passé sous America/Los_Angeles et Asia/Tokyo par le QA. Dates françaises 23/07/1997, dates invalides et valeurs vides vérifiées. `testNutritionMobileCalendar.mjs` et `testCoachCalendarMatching.mjs` PASS indépendants. Développeur : apparence/calendrier hebdomadaire également PASS. Root : compatibilité lecture profil PASS et compilation avec budgets respectés.

Limite : projection après actualisation du tableau client testée, pas de notification admin→navigateur réelle de bout en bout. Aucune modification de données réelles. Une divergence éventuelle entre deux documents distincts doit être diagnostiquée sur le parcours concerné ; aucune migration spéculative.
