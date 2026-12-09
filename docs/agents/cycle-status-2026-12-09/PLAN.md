# Correction des statuts de cycles

Référence : ccc4d7250690c11558f5bcff81a01101b992093b, branche codex/firebase-performance-audit, arbre initial propre. Worktree principal ; ancien worktree coach-pilot prunable, inchangé. Empreintes : BASELINE.sha256.

Demande : clôturer les cycles achevés, afficher le nouveau cycle courant, clôturer un précédent même incomplet dès le démarrage effectif d'une séance d'un cycle ultérieur. Ne pas inventer de validations ni clôturer sur la seule date passée.

Périmètre : logique de progression et tests fictifs ; aucune refonte, donnée réelle, règle d'accès, dépendance, publication ou déploiement. Concertation architecte/développeur/QA pour la transition ; pas de designer car aucun changement graphique prévu.

Acceptation : rattrapage multi-cycle, début de séance partielle, absence de progression sur simple consultation/assignation future, conservation historique et brouillons, idempotence et cohérence coach/client/serveur.
