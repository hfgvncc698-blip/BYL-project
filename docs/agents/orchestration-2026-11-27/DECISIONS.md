# DECISIONS

## ORCH-D01 — version 1 — acceptée avec conditions vérifiables

Proposition : intégrer la pièce dans AGENTS racine ; réutiliser UI_DIRECTION ; ajouter INDEX, inventaire architecture et registre ; quatre profils natifs standalone ; limite trois enfants. Root implémente, reviewers indépendants en lecture seule.

Alternatives : DESIGN_SYSTEM.md doublon rejeté ; configuration globale rejetée (périmètre BYL uniquement) ; forcer quatre enfants rejeté (capacité réelle) ; annoncer autochargement par présence TOML rejeté.

Avis reçus : architecte ACCORD SOUS CONDITIONS ; designer ACCORD ; QA ACCORD SOUS CONDITIONS ; développeur configuration/root ACCORD (faisabilité contrôlée, pas auto-validation QA).

Conditions : conserver historique visuel avec encadré sourcé ; ne copier aucune capture personnelle ; comparaison finale ensemble ET hashes applicatifs ; distinction parse/configuration/communication/autoactivation ; héritage modèles et permissions ; propriétaire unique ; transferts explicites entre worktrees. Ces conditions sont les critères de QA, pas des objections ouvertes.

Arbitrage : aucune objection bloquante restante au lancement de l’écriture. Aucun lot de refonte n’est autorisé. Réception v1 confirmée par les trois agents avant réalisation. Tous les fichiers/tâches PLAN sont affectés. Si le format natif est refusé par le CLI ou le filesystem, documenter BLOCKED pour ce volet et utiliser délégation explicite sans prétendre l’activer.

## Clôture ORCH-D01 v1

Conditions documentaires et de préservation validées par QA indépendant. Architecte/designer PASS ; développeur dédié vague2 ACCORD après lecture et échange direct avec QA. Configuration enregistrée, concertation réelle vérifiée. Découverte native automatique/activation à chaud NON VÉRIFIÉE et explicitement non annoncée. Aucune nouvelle décision graphique ni autorisation de refonte.
