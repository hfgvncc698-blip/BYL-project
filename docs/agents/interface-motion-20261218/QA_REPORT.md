# M1 v1
Chrome isolé, données fictives, composants réels et parcours simulés.
- node /private/tmp/byl-interface.cjs à 320, 590 et 1150 px. Mesures des entrées +12, -12, +12 px. Champ conservé, recherche et ancre sans rejeu, élément fixe stable. Appui 0,97, rotation du chevron sans rotation de l’icône gauche, ouverture et fermeture au clavier. Modale mobile sans cumul de zoom, zoom desktop, retour du focus, Drawer distinct. Mode réduit vérifié à 590 px.
- node /private/tmp/nav-m1.cjs et node /private/tmp/byl-night-nav.cjs. Profils coach, client et club à 320 et 590 px, alignement, RTL, rotation et retour du +, clavier, sélection instantanée en mode réduit. Contrôle du déclencheur desktop à 1024 px. Libellés coach proches à 320 px.
- npm run build passe. Chargement initial 482,5 sur 490 Kio gzip. npm run test:smoke (53), npm run test:release-regressions, git diff --check réussis. npm run lint sans erreur, 57 avertissements.
- Tests Node testDashboardQuickAction, testPendingNavigationSaves, testCycleSessionNavigation, testAdminClientNavigation réussis. La QA indépendante a aussi vérifié le branding et la géométrie du sélecteur. Le contrôle des actions rapides utilisait une borne disparue avant ce lot et passe avec la fin réelle de l’effet.
- Pas de test sur téléphone physique ni de déploiement. Essais navigateur sur montages temporaires, sans connexion réelle.
