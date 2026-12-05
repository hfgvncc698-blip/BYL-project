# R1 — reprise du tableau de bord club
Correction ciblée, root développeur ; sync_qa indépendant, accord sous conditions reçu. HEAD 9283f80, branche codex/firebase-performance-audit, worktrees inventoriés ; changements préexistants conservés. Cause observée : fallback 429 avant summary ; attente persistante après reload. Requête locale sans authentification atteint serveur (401), ne prouve pas lecture authentifiée.
Décision : bouton GET manuel uniquement, verrou 30s et pendant requête ; serveur reste autoritaire ; succès seul efface échéance observée, conserve échéance concurrente. Pas de mutation ni quota modifié. Tests fictifs + lecture UI actuelle sans données modifiées.
Empreintes avant :
- src/pages/ClubDashboard.jsx: e5c088f7d39f065d86b90fce4edfe0ee167a251d0a4b8c5beb61f137cdb4cec8
- src/utils/api.js: c0227caa1b0c70cc6e95cbc80e90ea0a3f449ed71f58c92e02a05e55755bc23d
- src/utils/apiRateLimit.mjs: 80d103bea800f0a4f9402c37ebb3f46baa2e403c080ba17875ff7fbc85575a28
- scripts/testApiRateLimit.mjs: 8dcfc74f80f57da796fdff9a6d3d982a9748e5616353999a34d89966484e8ad6

QA R1 FAIL timer post-démontage ; root corrige par garde mounted avant création timer, lint/transport relancés PASS.

## R2 — préflight déploiement
HEAD initial 667dbf3 ; arbre propre initial. Petite correction traductions : deux textes club manquants complétés fr/en/it/es/de/ru/ar. Tests locaux complets lint/smoke/release-regressions/club/deploy/backend-package/footer-i18n/sport-engine/build PASS. Audit npm backend révèle websocket-driver critique et minimatch faible. Dry-run ignore-scripts propose seulement driver0.8.3, extensions0.3.0, minimatch11.0.10 ; semver parent driver>=0.5.1 compatible. Aucune modification majeure/package.json/serveur ou déploiement. QA indépendant sync_qa consulté avant correction lock. Hashes avant backend/package.json 0544ca53c5479388670bc10e58e30f898a0cd584000252dcc0840602fece635f ; package-lock f60c09ba15ec30ca3453f7e3d1df9e32da3cd6ceea2a4f1b2a96bc9518d29c72.
