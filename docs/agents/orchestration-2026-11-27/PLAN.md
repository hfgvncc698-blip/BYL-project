# PLAN — orchestration-2026-11-27

Objectif : intégrer le protocole fourni, conserver les références, démontrer échanges directs et contrôle indépendant. Aucune refonte ni modification application.

Référence : HEAD 5719c9cf31922dc50fa6ba1277fb0e9723bab05c ; branche codex/firebase-performance-audit ; un worktree ; 194 entrées git status au départ. Empreintes 925 fichiers applicatifs avant écriture : application-baseline.json (copie de /tmp/byl-orchestration-baseline.json ; contrôle de préservation, ne contient que chemins/hashes). La référence de fichiers de cette mission sera enregistrée dans QA_REPORT.

Root seul écrit : AGENTS.md, .codex/config.toml, .codex/agents/byl_*.toml, docs/ARCHITECTURE.md, docs/agents/**, encadré dans docs/UI_DIRECTION.md. Tous les reviewers sont lecture seule. Exclusions : application/src/assets, scripts métier, données, secrets, règles Firebase, paiements, Git/index/commits/branches, déploiement, configuration globale Codex.

Critères : couverture des obligations de la pièce ; absence de doublon design ; rôles nommés avec héritage permissions/modèles ; capacité réelle 4 actifs ; preuves des propositions/revues/messages/accusés ; QA indépendant ; syntaxe native contrôlée séparément du chargement à chaud ; ensemble et hashes applicatifs inchangés. Validation graphique hors périmètre.

Dépendances : ORCH-D01 v1 approuvée avec conditions avant écriture. Pas de branche nouvelle pour cette configuration documentaire sur branche codex existante sale ; aucun commit des changements antérieurs. Pour la future refonte, préparer l’isolation conformément à AGENTS avant développement.
