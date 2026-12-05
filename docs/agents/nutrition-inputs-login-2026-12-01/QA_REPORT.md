# QA — PASS ciblé

Développeur, root et QA indépendant ont exécuté testNutritionMeasurementInputs : PASS. Le test exerce les handlers du composant via AST : virgule/point conservés pendant la frappe, valeur numérique avant blur, zéro, effacement, rejet de valeur infinie, 13 champs connectés. Vigilance : Aucune/None exclu sans altérer la sélection stockée, compteur des entrées rendues, liste non tronquée, sept langues couvertes.

Root : 53 smoke checks PASS, helpers shared-client PASS, lint ciblé sans erreur, build et budgets PASS, diff check PASS.

QA : testSharedClientFields également PASS ; Login contrôlé par diff et contraste des tokens réels : 14,20:1 au repos, 15,54 au survol, 11,78 à la pression. Surcharge nuit uniquement, logique de connexion inchangée.

Limite : les remises à zéro de saisie au changement d'unité/dossier sont vérifiées par intégration statique et handlers isolés, pas par parcours tactile navigateur de bout en bout. Aucun test sur données réelles, aucun déploiement.
