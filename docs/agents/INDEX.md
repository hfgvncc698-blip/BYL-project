# Coordination des agents BYL

## Sources canoniques

- Instructions : ../../AGENTS.md (intégration du fichier fourni sur demande explicite).
- Architecture : ../ARCHITECTURE.md. Design system : ../UI_DIRECTION.md, encadré État courant puis décisions finales. Ne pas créer DESIGN_SYSTEM.md en doublon.
- Audits existants : ../design-client-audit.md, ../design-coach-audit.md, ../design-public-audit.md, ../design-refonte-validation.md. Leurs résultats sont historiques, pas une certification permanente.
- Performance : ../COACH_DASHBOARD_PERFORMANCE.md, ../measurement-references.md ; scripts/checkPerformanceBudgets.mjs.
- Thème/composants : src/theme.js, src/styles/{appTheme,typography,actionPalette}.js, src/components/ui/AppPrimitives.jsx (chemins depuis la racine).

## Rôles et capacité

`.codex/agents/byl_architect.toml`, `byl_designer.toml`, `byl_developer.toml`, `byl_qa.toml` sont des profils distincts. Root orchestre. Trois enfants simultanés configurés ; quatre agents actifs au total observés dans cette session. Planifier les quatre spécialités par vagues si nécessaires ; root peut être développeur de configuration mais pas QA de sa propre réalisation. Aucun choix de modèle ni changement de permissions.

Les outils observés dans ce chat : collaboration.spawn_agent, send_message, followup_task, list_agents et wait_agent. Le sélecteur natif de profil n’est pas exposé dans spawn_agent ici : passer explicitement le rôle et ses consignes, et exiger un accusé. Les fichiers natifs sont pour les clients compatibles ; ne pas promettre leur activation à chaud. Référence officielle consultée le 27 novembre 2026 : https://learn.chatgpt.com/docs/agent-configuration/subagents ; CLI local 0.171.0-alpha.13.

## Skills installés sur ce poste

- /Users/tommarie/.codex/skills/apple-hig/SKILL.md
- /Users/tommarie/.codex/skills/apple-design/SKILL.md
- /Users/tommarie/.codex/skills/.system/openai-docs/SKILL.md (configuration Codex)

Chemins vérifiés ici, à redécouvrir sur une autre machine. Ne pas considérer leur contenu comme une permission supplémentaire.

## Contrat de mission

Créer un dossier d’identifiant unique avec PLAN.md, TASKS.md, DECISIONS.md, QA_REPORT.md et CONCERTATION.md. Propriétaire unique : root. Chaque tâche contient objectif, fichiers à lire, HEAD + état local/empreintes, fichiers autorisés, exclusions, dépendances, décisions/version, tests, livrables. Chaque retour contient lectures/modifications, décisions, commandes/résultats réels, risques/blocages et commit/diff.

Étapes : propositions indépendantes → revue croisée explicite → arbitrage et accusé de version → exécution des lots débloqués → recette indépendante et validation humaine requise pour la direction graphique/intégration finale. Avis : ACCORD / ACCORD SOUS CONDITIONS / OBJECTION ; recette : PASS / FAIL / BLOCKED. Au plus deux tours de résolution avant arbitrage humain. Aucun code tant que manque un spécialiste requis ou reste une objection bloquante. Documenter les tours même si transmis par root plutôt que directement.

Petite correction : exécution directe avec revue ciblée motivée. Architecture sensible : architecte en amont. Sécurité/données/paiements : QA sécurité obligatoire. Future refonte majeure : branche d’intégration codex/ et worktrees indépendants par lot ; reporter les changements non commités pertinents par patch/snapshot + empreintes et accuser réception, sans modifier main. Pas de push/merge/déploiement implicite.

## Tests disponibles (à choisir selon le lot)

- npm run build : compilation + budgets + artefacts SEO ; génère des fichiers, ne pas lancer pour une simple revue documentaire.
- npx eslint <fichiers> : lint ciblé ; scripts de domaine dans package.json.
- npm run test:loading ; npm run test:coach-loading ; npm run test:action-loading.
- npm run test:release-regressions ; npm run test:club ; npm run test:security-rules (émulateurs requis).
- Les scripts de paiement ou de données doivent être inspectés avant exécution. Jamais de tests sur les données réelles.

Mission de configuration : orchestration-2026-11-27/. Aucune refonte autorisée pendant cette mission.
