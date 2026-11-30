# QA_REPORT — ORCH-D01 v1 — terminé

## Verdict indépendant

QA `/root/orchestration_qa` : **PASS** pour instructions/documents, préservation applicative, syntaxe/configuration CLI et communication réelle. **NON VÉRIFIÉ** pour découverte/sélection automatique native et activation à chaud des profils. Aucun test graphique ou métier n’est revendiqué.

Implémenteur : root. Contrôleurs lecture seule : QA, architecte, designer. Développeur dédié en vague2 : accord de faisabilité indépendant, pas auteur du lot.

## Preuves exécutées par QA

| Contrôle | Résultat |
| --- | --- |
| Comparaison pièce fournie et AGENTS, lignes non vides normalisées | 0 ligne manquante ; AGENTS 14110 octets |
| `git ls-files -co --exclude-standard -z`, filtre ci-dessous, SHA-256 | baseline925 / actuel925 ; aucun ajout, suppression ou changement |
| `from pip._vendor import tomli`, parse des 5 TOML | PASS ; profils : name/description/developer_instructions ; config : agents.max_concurrent_threads_per_session=3 |
| Versions ARCHITECTURE vs trois package.json | cohérentes |
| `git diff --check` | exit0 |
| `codex app-server --strict-config --print-startup-config` | exit0 ; CLI0.171.0-alpha.13 ; sortie limitée à appServerVersion/configRequirements |
| Messages inter-agents | architecte↔designer, architecte↔QA, designer↔QA, développeur↔QA ; réponses et accusés explicites |

Filtre reproductible baseline : chemins existants sous src/, backend/routes/, functions/, scripts/ ou package.json, package-lock.json, firebase.json, firestore.rules, storage.rules, vite.config.js ; exclure les chemins contenant serviceaccount, secret, .env, node_modules (insensible à la casse) ; dédupliquer/trier puis SHA-256 du contenu. Il s’agit de925 fichiers applicatifs sélectionnés, pas d’une lecture de toutes les données du dépôt.

`application-baseline.json` conserve les empreintes de départ, `application-preservation.json` le résultat. `configuration-manifest.json` fige les fichiers de configuration et références revus, hors registres dont ce rapport. Aucun contenu applicatif, secret ou donnée client n’est copié dans ces preuves.

Architecte : PASS structure/documentation, dix chemins vérifiés et hashes925 recalculés. Designer : PASS fidélité documentaire, historique préservé et hashes925 recalculés. Développeur vague2 : ACCORD faisabilité et réception ORCH-D01v1, profil lu explicitement, échange direct QA avec accusé mutuel.

## Limites et incidents résolus

- Dossier .codex protégé en écriture par sandbox : premier essai refusé ; écriture ciblée demandée via mécanisme d’approbation et autorisée. Aucun changement de permissions ou config globale.
- `tomllib` absent de Python3.9 : parse effectué avec `pip._vendor.tomli` déjà installé ; aucune dépendance ajoutée.
- CLI avertit que les alias PATH ne peuvent être créés dans la sandbox, mais sort avec succès. Le contrôle ne lance ni tâche de modèle ni serveur applicatif.
- Téléchargement du manuel officiel impossible depuis shell (DNS). Format vérifié dans la documentation officielle via outil web : https://learn.chatgpt.com/docs/agent-configuration/subagents.
- Fichiers natifs validés syntaxiquement ; pas de preuve de découverte/sélection native. Le spawn disponible dans ce chat accepte une tâche, pas un sélecteur de profil : délégation explicite démontrée. Un nouveau contexte/client compatible pourra vérifier l’auto-découverte ; ne pas la présumer.
- Les consignes lecture seule ne constituent pas une sandbox autonome. Permissions héritées ; limite observée4 agents actifs dont root. Profils architecte/designer/développeur/QA utilisés par vagues.
- Arbre sale antérieur préservé ; aucun commit/push/merge/worktree ajouté ni déploiement.
- Builds/tests application/navigateur non exécutés dans cette mission car aucun fichier applicatif n’a changé. Les audits historiques ne sont pas une validation de cette mission.
- Prochaine refonte non commencée : requiert sa propre mission, concertation, isolation des lots, pilote et validation humaine de la direction graphique.
