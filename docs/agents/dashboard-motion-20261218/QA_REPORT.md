# Vérification ciblée
- node /private/tmp/byl-motion.cjs sur extrait React et thème BYL dans Chrome isolé. Données fictives. Glissement aller et retour mesuré à 590 et 320 px, toucher et clavier, aria-pressed, largeur de sélection identique aux boutons. Remplissage jusqu’à 75 % en 1,25 s.
- Test réduit initial trop strict (0 s attendu), corrigé pour la convention du thème à 0,01 ms. Aucun mouvement actif lors du second contrôle. Pas de test sur iPhone physique.
- git diff --check, npm run build et npm run test:smoke réussis (53 contrôles). ESLint du composant sans erreur, quatre avertissements.
