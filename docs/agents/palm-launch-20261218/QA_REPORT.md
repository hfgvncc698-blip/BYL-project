# Vérification ciblée du lancement
- git diff --check, npm run build et npm run test:smoke réussis, budgets respectés et 53 contrôles critiques réussis.
- node /private/tmp/byl-palm-test.cjs dist/index.html dans Chrome isolé. HTML compilé, données fictives, rendu React simulé. Contrôle du mode installé clair et sombre, réduction des mouvements, maintien en attente et pendant la redirection vers le contenu, sortie au rendu, récupération et bouton Recharger à 12 s. Chargement classique préservé.
- Vérification visuelle au départ, à 500 et 1650 ms. Image initiale rendue à 1320 × 2868 pour le format portrait demandé. L’affichage natif avant réception du HTML dépend d’iOS et reste à vérifier sur appareil après déploiement.
