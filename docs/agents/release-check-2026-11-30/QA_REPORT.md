# Vérification avant déploiement — 30 novembre 2026

## Verdict
PASS pour les contrôles locaux exécutés. La recette navigateur complète avec sauvegarde sous session client et les services de production ne sont pas certifiés par ces tests. Aucun déploiement réalisé.

## Résultats
- npm run build : PASS, budgets respectés. CoachDashboard 69,7/70 KiB, Clientdashboard 34,7/35 KiB, SessionPlayer 37,4/38 KiB : marge faible.
- npm run lint : 0 erreur, 56 avertissements. Lint des deux scripts corrigés : 0 erreur/avertissement.
- npm run test:release-regressions : PASS (QA indépendant).
- npm run test:deploy : PASS, 19 protections ; ne publie rien.
- npm run test:smoke : PASS, 53 contrôles après correction de l’attente fontWeight 900 vers 600 validé. Repassé indépendamment par QA.
- testCoachCalendarLiveSync.mjs : PASS après mise à jour du harnais obsolète, revue indépendante. Source applicative inchangée. Ne prouve pas la déduplication de requêtes simultanées dans fetchData.
- Tests builder : Publication, Tempo, SaveConfirmation, InteractionCaching, AssignmentContext, Responsiveness, CardioOptions : PASS.
- npm run test:nutrition : PASS, 1474 scénarios, audit 7 langues/656 clés, partage, dossiers et PDF.
- npm run test:nutrition-daily-log : PASS.
- Tests player-timer-editing et player-builder-sync : PASS.
- Règles Firestore : 83 cas PASS ; création training/warmup/cooldown/ergometre PASS, rejets attendus compris.
- Commande npm test:security-rules initiale échouée faute Java sur PATH. Repli sur émulateur déjà actif : FIRESTORE_EMULATOR_HOST=127.0.0.1:8180 node scripts/testFirestoreRules.cjs puis testExerciseCreationRules.cjs, projet isolé demo-byl-security. Aucun service réel.
- Persistance repas : sonde SDK client fictif sur demo-byl-performance, écriture acquittée et relecture serveur en 31 ms, timestamp confirmé ; fixtures nettoyées. La cause exacte de l’ancien blocage navigateur reste non démontrée ; la session utilisée était coach, non représentative de l’écriture client.
- QA backend/functions : testEmailPrivacy.cjs et testAdminTemplateSend.cjs PASS ; syntaxe functions/index.js et backend/routes/adminEmails.js PASS. Diff observé : retrait des pixels de suivi et route GIF historique inerte.

## Limites de livraison
L’arbre contient 164 fichiers suivis modifiés au départ, plus des fichiers nouveaux nécessaires. Livrer uniquement les fichiers déjà suivis serait insuffisant. Ce contrôle ne crée ni commit ni artefact de version immuable.
Le frontend, le backend et les functions sont des cibles distinctes : publier uniquement le frontend ne publie pas le retrait des pixels email côté serveur. Aucun déploiement serveur implicite.
Pas de test de paiement réel, délivrabilité SMTP, services distants ni mesure Firebase production. Les budgets sont des tailles de bundle, pas une mesure complète des temps d’interaction.
La sauvegarde repas hors connexion peut rester en attente : persist attend setDoc sans délai. Pas de modification métier ajoutée dans cette mission.

## Preuves locales
/tmp/byl-release-build.log, /tmp/byl-release-lint.log, /tmp/byl-release-rules-direct.log, /tmp/byl-release-nutrition.log, /tmp/byl-release-player.log, /tmp/byl-qa-release-regressions.log, /tmp/byl-qa-deploy.log, /tmp/byl-qa-smoke-final.log.

## Modifications de cette mission
Deux scripts de test uniquement : testCoachCalendarLiveSync.mjs et attente typographique de smokeCriticalFlows.mjs ; aucun fichier applicatif modifié. Documents de mission et empreintes de départ conservés ici.
