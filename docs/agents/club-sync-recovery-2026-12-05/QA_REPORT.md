# R1 — contrôles
- Root : ESLint ClubDashboard/api/apiRateLimit PASS ; git diff --check PASS.
- Transport fictif testApiManualRecovery : reprise GET, exclusion POST, serveur429, concurrence,403 PASS. Tests rate limit et pacing existants 8/8 PASS.
- QA indépendant sync_qa : 9/9 PASS ; détecte timer créé après démontage pendant requête. Corrigé par garde summaryMounted (setup/cleanup/finally). Revue indépendante post-correction PASS ; 9/9 tests relancés et diff-check PASS.
- Navigateur local existant : fallback reproduit après reload, puis tableau de bord et calendrier visibles après expiration/rechargement à chaud. Aucune donnée métier modifiée. Bouton manuel non exercé sur le compte réel (le blocage avait expiré) ; comportement transport testé en mémoire.
- Pas de build global, pas de déploiement. Changements préexistants de cadence/API/auth conservés.

## R2 — préflight complet
Traductions1211entrées×7langues PASS. Lint (0erreurs,57warnings), smoke, release-regressions, club, deploy, backend-package, footer-i18n, sport-engine et build PASS ; logs /private/tmp/byl-preflight-*.log. Audit npm backend initial2vuln (1critical,1low) corrigé standard --ignore-scripts sansforce :0vuln. Diff lock limité3entrées, packagejson inchangé ; npm ls et chargement6modules horsconnexion PASS. Backend-package et deploy relancés aprèsfix PASS. HEAD utilisateur avancé à a1a7ca8 pendant travail (pas de commit root). Aucun déploiement. QA indépendant sync_qa PASS final : diff3entrées, packagejson inchangé, npm ls, require6modules, backend-package, deploy19/19 et diff-check relancés PASS. Audit0vulns exécuté root.
