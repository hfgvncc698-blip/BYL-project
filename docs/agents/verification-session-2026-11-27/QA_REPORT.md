# Vérification multi-agents BYL — 27 novembre 2026

**Verdict final : PASS pour le périmètre testé.** Contrôle indépendant réalisé par `/root/session_qa`, sans écriture par ce spécialiste. Aucune refonte graphique entreprise.

## Découverte native et chargement des profils

AGENTS.md et docs/agents/INDEX.md ont été lus. Les quatre profils TOML existants sont valides : byl_architect, byl_designer, byl_developer et byl_qa. Le diagnostic natif expose leurs noms et descriptions dans les rôles disponibles : voir `native-discovery.json`.

Une exécution native CLI a lancé les quatre rôles par `agent_type`, successivement, avec `fork_turns: none`, sans imposer de modèle. Le QA a lu directement le journal parent et les quatre journaux enfants désignés par `native-trace-proof.json`. Il a vérifié la filiation, le rôle et la présence intégrale des instructions respectives des TOML dans les messages developer. Ces instructions ne provenaient pas d’une recopie dans la tâche. Les enfants n’ont appelé aucun outil. Chaque enfant a terminé avant le lancement suivant.

Le premier essai éphémère était insuffisant pour prouver indépendamment le chargement : le QA avait rendu BLOCKED. Le second essai conserve les traces nécessaires et lève ce blocage. Le premier résultat reste documenté dans NATIVE_ROLE_LOAD.md et TASKS.md.

Portée technique : Codex CLI 0.171.0-alpha.13, dans ce projet sur cette machine. Les journaux bruts restent dans le stockage local de Codex ; le dossier de vérification contient uniquement les éléments techniques sélectionnés et leurs chemins.

## Disponibilité des skills Apple

Apple HIG et Apple Design figurent dans le catalogue natif et leurs SKILL.md sont accessibles. Le spécialiste design les a effectivement lus, avec les références HIG boutons/mouvement et les sections pertinentes d’Apple Design. Chemins et empreintes dans `profiles-and-skills.json`. Disponibilité et lecture vérifiées ; aucune conformité graphique du produit n’est certifiée ici.

## Concertation et transmission au QA

Cas fictif FICT-DASH-01 : rendre toute la carte Nutrition cliquable, ajouter un rebond et rafraîchir le compteur toutes les cinq secondes.

Les spécialistes ont réellement formulé des objections : confusion consultation/création, contrôles imbriqués, accessibilité, mouvement injustifié et coûts de requêtes. Le développeur a précisé que stopPropagation seul ne résout pas une structure interactive invalide.

Alternative v1 acceptée : carte passive, titre/flèche pour consulter, bouton + distinct et nommé de 44 px, feedback de fond/soulignement/focus ; aucune animation de rebond ni nouvelle interrogation périodique des données. Les conditions de future recette sont consignées dans DECISIONS.md.

Échanges directs bidirectionnels observés : architecte↔designer, architecte↔QA, designer↔QA et développeur↔QA. Les accords sont explicites et le QA a reçu les décisions communes et les avis des trois spécialistes. Voir CONCERTATION.md. Aucun accord n’autorise une implémentation dans cette mission.

## Limite d’agents et préservation du projet

Interventions par vagues, détaillées dans TASKS.md : au plus root et trois spécialistes. Pour le diagnostic CLI, un seul enfant à la fois et aucune concertation parallèle : root du chat, parent CLI et enfant natif, soit trois acteurs. La limitation temporaire du diagnostic n’a pas modifié la configuration persistante.

Le QA a recalculé l’ensemble et les empreintes des 925 fichiers applicatifs suivis par application-baseline.json : aucun ajout, retrait ni changement dans cet ensemble. Configuration .codex inchangée. Seuls les documents de cette vérification ont été écrits dans le projet. Aucun build, test fonctionnel, accès aux données réelles, déploiement ou changement applicatif.

## Limites du verdict

- Le sélecteur natif agent_type est vérifié dans le runtime CLI ; l’outil de délégation de ce chat ne l’expose pas. Les spécialistes de concertation ont donc lu explicitement leur profil. Cette distinction n’est pas assimilée à un autochargement dans le chat.
- Ce test ne garantit pas le comportement de toutes les versions, machines ou futures sessions.
- Le QA a contrôlé indépendamment les preuves et la préservation du projet. Aucun travail graphique n’ayant été réalisé, sa capacité à valider une réalisation graphique reste à exercer sur un futur lot autorisé.
- La preuve de conservation porte sur les 925 fichiers recensés, et ne prétend pas couvrir tous les fichiers possibles du dépôt.
