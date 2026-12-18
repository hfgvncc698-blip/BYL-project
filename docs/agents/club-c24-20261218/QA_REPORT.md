# C24 — Invitations sur le bouton Menu
Correction ciblée d’affichage sur ed03f68, codex/firebase-performance-audit. Aucun changement de droits ou de contrat. La lecture partagée des espaces démarre dès le montage de la navigation du coach pour alimenter le bouton fermé. Le retour au premier plan et l’ouverture du menu actualisent le compteur. Aucun polling.

Chrome sur éléments isolés avec données fictives, node /private/tmp/c24.cjs. À 360, 816, 1050 et 1440 px, une seule requête simulée avant ouverture, position en haut à droite, dimensions stables, disparition à zéro, affichage 9+ et expiration vérifiés. ESLint ciblé, git diff --check et npm run build réussis, budgets respectés. Aucun compte réel ni déploiement.
Empreintes avant intervention
72911d9d82025e9074c825e997925f5fbce22c88acd7822b92789722d9ba7d28  src/components/Navbar.jsx
5230137445b7a336bf8630027cf0635c42fa229d422d50ec8db921b901b6c7cf  src/components/CoachSpacesLink.jsx
fc1f065a99ccaaf7b5be9a290c997d42ce6c30770d9cee88c376a8c8561e6ef4  src/hooks/useCoachSpaces.js
