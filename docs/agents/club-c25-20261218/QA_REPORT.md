# C25 — Recette des invitations et espaces du coach

18 décembre 2026 · codex/firebase-performance-audit · ed03f68 · arbre local modifié avant recette.

**Verdict FAIL ciblé.** Tests seuls, sans modification applicative ni déploiement. Revue indépendante qaclub et reproduction par l’orchestrateur. Aucune donnée réelle.

## Contrôles réussis

- `node backend/tests/coachSpaces.cjs` et `node scripts/testClubDeparture.cjs` réussis. Vérification du destinataire, adresse non vérifiée, limite de places, refus, expiration, compte historique, séparation et départ.
- `firebase emulators:exec --config firebase.spaces-test.json --project demo-byl-coach-spaces --only auth,firestore,storage 'node scripts/testCoachSpacesEmulator.cjs && node scripts/testCoachSpaceSession.cjs'` avec Java 21. Isolation indépendant et deux clubs, écritures privées, concurrence, changement et retour de session, coupure des anciens accès Firestore, Storage et API réussis.
- Scénarios HTTP complémentaires avec le routeur Express et ces mêmes émulateurs, script local temporaire c25-api.cjs. Un seul courriel remis au transport simulé lors de deux invitations identiques, destinataire et lien de connexion conformes. Aucun membre avant acceptation. Autre destinataire refusé (403). Après acceptation, présence active dans la réponse summary?view=calendar, session de club ouverte par jeton personnalisé, profil indépendant intact. Nouvelle décision refusée (409). Refus sans adhésion, deuxième club, suspension, réactivation et suppression sans perte de l’autre espace réussis. Création d’un espace indépendant depuis un compte club historique, doublon refusé et jeton encore disponible après retrait. Invitation expirée rejetée (409).
- Chrome local, composants extraits avec réponses simulées, scripts temporaires c25-ui.cjs et c25-alert.cjs. Refus, acceptation, visibilité, expiration et verrouillage réussis. Pastille Menu vérifiée à 360, 816, 1050 et 1440 px, position, stabilité du bouton, plafond 9+ et disparition.
- `git diff --check` sans erreur.

## Écarts reproductibles

1. Charger la barre sans invitation, ajouter une invitation au jeu de données et garder la page visible. Aucune pastille après une seconde. Un événement visibilitychange simulant le retour affiche la pastille. Le hook ne reçoit aucun signal d’arrivée en continu. L’ouverture du menu déclenche aussi une lecture dans le code.
2. Inviter un coach indépendant puis lui attribuer un autre club comme propriétaire avant sa décision. GET coach-spaces renvoie encore une invitation. POST de la décision accept renvoie 200 au lieu du refus attendu selon la restriction à l’envoi. Reproduit en mémoire par qaclub puis par HTTP sur émulateurs. Dernier scénario en échec. Recontrôler le rôle à la consultation et à l’acceptation.

## Limites

Tests navigateur et serveur séparés. Aucune boîte mail réelle, aucun appareil physique, aucune production. Les scripts temporaires ne font pas partie de la suite versionnée. Pas de build complet pour cette recette ciblée.

Empreintes SHA-1 avant recette

- backend/routes/clubs.js df765eb47863c220b2fc292a5294f7781ab7125c
- backend/utils/coachSpaces.js 36607d11d8cc8ba53710926e8f3850184feaa122
- src/hooks/useCoachSpaces.js 01b190074739b42c902045050178360c40deff3c
- src/components/Navbar.jsx 3e057be8a58518c7dc028fab7a3bd46625864700
