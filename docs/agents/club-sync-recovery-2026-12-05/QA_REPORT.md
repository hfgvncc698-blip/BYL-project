# R1 — contrôles
- Root : ESLint ClubDashboard/api/apiRateLimit PASS ; git diff --check PASS.
- Transport fictif testApiManualRecovery : reprise GET, exclusion POST, serveur429, concurrence,403 PASS. Tests rate limit et pacing existants 8/8 PASS.
- QA indépendant sync_qa : 9/9 PASS ; détecte timer créé après démontage pendant requête. Corrigé par garde summaryMounted (setup/cleanup/finally). Revue indépendante post-correction PASS ; 9/9 tests relancés et diff-check PASS.
- Navigateur local existant : fallback reproduit après reload, puis tableau de bord et calendrier visibles après expiration/rechargement à chaud. Aucune donnée métier modifiée. Bouton manuel non exercé sur le compte réel (le blocage avait expiré) ; comportement transport testé en mémoire.
- Pas de build global, pas de déploiement. Changements préexistants de cadence/API/auth conservés.
