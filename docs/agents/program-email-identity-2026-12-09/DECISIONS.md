# Décisions V1

Cause confirmée : identifiant accentué mal décodé dans event.params ; variante de transport inexistante, fiche canonique existante avec email. Trigger actif, notification ignorée avant tentative SMTP. Utiliser snapshot.ref et parent parent (chemin canonique payload Firestore) pour identité, lecture, journal et suspension éventuelle. Ne pas deviner/reconvertir un UID ni chercher un autre client par email. Vérifier clients racine/programmes. Préférences et idempotence inchangées.

Empreintes avant : functions/index.js 5dae6de13a3beaab63124b6638e70ef0591b49d8edef22d326a30b936008d869 ; auditWorkflowsNotifications.cjs b45973dbf036d2683060da05197c80a53ea08bbd98b44c5ca964d682946ebe9e.
