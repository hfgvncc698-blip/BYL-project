# Essai 1 — éphémère, preuve initialement insuffisante

Les quatre appels natifs ont abouti, successivement, avec réception du résultat de chaque enfant avant le lancement suivant.

Paramètres réels communs : `fork_turns: "none"`, message fourni transmis à l’identique, aucun paramètre de modèle ni changement de permissions ou configuration.

| `agent_type` réel | `task_name` réel | Réception déclarée et réponse |
|---|---|---|
| `byl_architect` | `role_load_architect` | Instructions de rôle explicitement reçues. Responsabilités : cartographier dépendances et contrats ; proposer alternatives, impacts et critères testables. Exclusion : aucun changement métier. |
| `byl_designer` | `role_load_designer` | Instructions de rôle reçues. Responsabilités : vérifier direction UI, décisions et chemins des skills Apple ; distinguer préférences et hypothèses, proposer un pilote à validation humaine. Exclusion : aucune modification graphique sans mission explicite. |
| `byl_developer` | `role_load_developer` | Consignes présentes dans ses instructions. Responsabilités : modifier uniquement les fichiers attribués en préservant les invariants ; vérifier décisions et dépendances avant écriture, exécuter les tests ciblés. Exclusion : ne pas être QA de son propre travail. |
| `byl_qa` | `role_load_qa` | Instructions de rôle reçues. Responsabilités : contrôler indépendamment diffs, tests et empreintes ; rendre PASS/FAIL/BLOCKED avec preuves. Exclusion : ne pas corriger lui-même le lot à valider. |

Limite : ce diagnostic établit les **spawns natifs réels et les déclarations des enfants**, sans vérifier la provenance interne du chargement depuis les fichiers. Le développeur a explicitement signalé cette limite.

Aucun fichier lu ou écrit, aucune commande shell, aucun navigateur, MCP ou skill utilisé. Tous les enfants déclarent n’avoir utilisé aucun outil ; aucun sous-enfant lancé. Les appels et réponses restent consignés dans cette conversation. Aucune réunion de conception effectuée.

# Essai 2 — traces natives conservées

Les quatre spawns natifs ont réussi, successivement, avec attente du résultat avant le suivant.

Paramètres réellement utilisés : `fork_turns: "none"`, aucun modèle imposé, message exactement conforme à ta demande.

| `agent_type` réel | `task_name` réel | Réception déclarée |
|---|---|---|
| `byl_architect` | `role_load_architect` | Instructions de rôle reçues : architecte BYL |
| `byl_designer` | `role_load_designer` | Instructions de rôle reçues : designer UX/UI BYL |
| `byl_developer` | `role_load_developer` | Instructions chargées reçues : développeur BYL |
| `byl_qa` | `role_load_qa` | Instructions de rôle reçues : QA sécurité indépendant BYL |

Réponses obtenues :

- **Architecte** : cartographier dépendances et contrats avec versions ; proposer alternatives, impacts et critères testables avec confrontation interdisciplinaire. Exclusion : aucun changement métier.
- **Designer** : vérifier la direction UI et les références Apple avant application ; distinguer préférences validées et hypothèses, proposer un pilote à validation humaine. Exclusion : aucune modification graphique sans mission explicite.
- **Développeur** : modifier uniquement les fichiers attribués après validation des décisions et dépendances ; réutiliser composants et tokens, préserver les invariants et exécuter les tests ciblés. Exclusion : ne pas être QA de son propre travail.
- **QA** : contrôler indépendamment diffs, limites, tests et empreintes ; rendre PASS, FAIL ou BLOCKED avec preuves. Exclusion : ne pas corriger le lot à valider.

**Limite** : la réception des instructions est attestée par les réponses des enfants ; le mécanisme interne d’injection n’a pas été inspecté.

Aucun fichier, shell, navigateur, MCP ou sous-enfant utilisé. Aucune modification de modèle, permissions ou configuration. Les appels et réponses restent dans ce chat ; aucun fichier écrit, aucune réunion simulée.

Les traces de référence sont sélectionnées dans native-trace-proof.json. Aucun contenu brut de session ni identifiant de compte n’est copié dans le dépôt.
