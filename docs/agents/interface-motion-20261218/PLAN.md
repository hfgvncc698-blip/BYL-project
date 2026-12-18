# Animation de la navigation et des commandes
Six interactions sans modification des parcours, des accès ni des dimensions. Contrôles mobile, desktop, clavier, RTL, réduit et budgets.
~~~
ed03f68ca608560434882ae75ba873b61b5ddfeb
/Users/tommarie/Projects/BYL-project  ed03f68 [codex/firebase-performance-audit]
/private/tmp/byl-coach-pilot-20261127 5719c9c [codex/coach-visual-pilot] prunable
## codex/firebase-performance-audit...origin/codex/firebase-performance-audit
 M index.html
 M scripts/smokeCriticalFlows.mjs
 M scripts/testSessionResume.mjs
 M src/components/Clientdashboard.jsx
 M src/components/CoachDashboard.jsx
 M src/components/SessionPlayer.jsx
 M src/components/client/ClientJourneyPage.jsx
 M src/styles/mobileDock.js
 M src/utils/sessionResume.js
?? docs/agents/calendar-actions-20261218/
?? docs/agents/dashboard-motion-20261218/
?? docs/agents/interface-motion-20261218/
?? docs/agents/iphone-dock-20261218/
?? docs/agents/palm-launch-20261218/
?? docs/agents/session-resume-20261218/
?? public/launch-palm-1320x2868.png
?? scripts/testPlayerCheckpoint.mjs
?? scripts/testPlayerCheckpointQueue.mjs
?? src/utils/playerCheckpoint.js
?? src/utils/playerCheckpointQueue.js
12619bfb9c10891d9a839797bb49a4dc5786b47886055a73be3bea33d2c1bf0e  src/App.jsx
1c1cefa278feef08e4114f4af29ea8eb616d37088fb12c1311fd653fee3e4bde  src/theme.js
8d87176a7b1883d93d3872c42216cb4be43ec9b524b31c32314596b99dd8b023  src/components/Navbar.jsx
20125c62a947dff94251e5857a37240660cb74ecf534a9f5219ce1d112a3d9b2  src/components/ClientMobileNav.jsx
d3afc457d5064ef0c492a1fa633ad05740adff70f9e69e9149fcc104addea6df  src/components/ClubMobileNav.jsx
5ee516f5417ae02aebc2db6ee37546d0229257587bf63da6515ee454cc0b0837  src/components/CoachMobileNav.jsx
68a85c6978c8d329fbf4d2a477c238c2b339a5513e9471d33006ce205d117175  src/styles/mobileDock.js
Absents au départ : src/components/ui/RouteEntrance.jsx et scripts/testInterfaceMotion.mjs
~~~
src/styles/interfaceMotion.css absent avant M1. La première mesure a montré que Chakra convertit scale et rotate en variables internes. Employer les propriétés CSS individuelles dans une feuille native pour préserver les transformations en place.
be034841c06c955a92b29fa7beb93973e8168ccddfeed6193c486c57dcf195bd  scripts/testDashboardQuickAction.mjs
11dcbd1dd3f27a182690c04e0eeb1b989d180894d016de76bd13a52e75d89e15  src/styles/mobileDock.js
