# M1
- Développement, lot navigation mobile et Nouveau dans Navbar.jsx, ClientMobileNav.jsx, CoachMobileNav.jsx, ClubMobileNav.jsx et styles/mobileDock.js.
- Orchestration, transitions de page dans App.jsx et ui/RouteEntrance.jsx, menus, modales et boutons dans theme.js, essais ciblés.
- Architecture, UX et QA, revue indépendante du résultat.
Le contrôle de non-réouverture de Nouveau référençait un bloc clientQuota absent dès HEAD. Orchestration limite l’extraction à la fin de l’effet testé.
Après livraison du lot, reprise par orchestration de mobileDock.js pour couper explicitement la transition en mode réduit. Vérification du premier rendu suivant la sélection en mode sombre.
Lots intégrés localement. Validation sur appareils physiques et publication hors de cette intervention.
