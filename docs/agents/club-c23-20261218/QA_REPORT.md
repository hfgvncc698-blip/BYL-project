# C23 — Présence de Mes espaces

Revue ciblée d’affichage, ed03f68, codex/firebase-performance-audit. Aucun changement de contrat, de permissions ou de données. Le compte admin en vue coach ne conserve plus un lien permanent. Le raccourci de création reste dans les paramètres du membre d’un seul club.

La vérification utilise le GET existant à l’ouverture du menu, du profil ou des paramètres et au retour au premier plan sur ces surfaces. Une seule requête simultanée pour les liens, aucun polling. Seuls le compte des invitations, les échéances et les indicateurs nécessaires au rendu restent en mémoire, avec invalidation au changement de session. Le test Chrome isolé node /private/tmp/c23.cjs avec données fictives confirme acceptation, refus, absence de pastille après réponse, expiration, espace suspendu, raccourci de création et verrouillage de session. Les aperçus juxtaposent le fragment de menu et la page. Ni compte réel ni déploiement.

ESLint ciblé, git diff --check et npm run build avec budgets réussis. Empreintes avant intervention
427e15c150c3af69854191dd1bd946ef1ff93d75ca514ce0571eb7c7899225d1  src/components/Navbar.jsx
d97d6975f06de00b6fc733eebf14f148c192e2d6a83c71d043617c4491c27ac5  src/pages/CoachSpaces.jsx
1dcbb5be82b5a65685e699a85ccd2441496434a22ffef6d0afc763461c2d2598  src/pages/ProfilePageCoach.jsx
b3010bd4a387ccbc305f12634e01ed50b0a3c890534e79d68f23b696c995dbfe  src/pages/SettingsPageCoach.jsx
baa2df9cb4b4b77ce5e87b07269feb6a51cdf4f67ce4160850c91d83f6632a59  src/App.jsx
