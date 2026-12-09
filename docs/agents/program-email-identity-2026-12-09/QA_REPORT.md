# Vérification

Diagnostic réel lecture seule : préférences actives, pas marqueur notification, log skip email missing sur ID accentué mal décodé, fiche canonique email présent et variante erronée inexistante. Aucun secret affiché, aucun email envoyé.

14 scénarios fictifs auditWorkflowsNotifications PASS : identité unicode canonique malgré params altérés, mauvais chemin refusé, anti-doublon, noNotify, préférences, suspension, SMTP simulé et nutrition. Harnais require manquant réparé. node --check functions/index.js et git diff --check PASS. QA finale en attente. Aucun déploiement.

QA indépendant PASS : 14 scénarios réexécutés, node --check et diff --check PASS ; identité et chemin canonique revus. Événement Eventarc/SMTP réel non rejoué.
