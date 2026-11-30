# QA — Synchronisation des champs client

## Verdict

PASS ciblé après une boucle de correction indépendante. Le QA n'a modifié aucun fichier applicatif. Aucun déploiement, push, merge, compte réel modifié ni e-mail envoyé.

## Réalisation contrôlée

- Les huit champs partagent une normalisation et une lecture canonique ; vide explicite et zéro ne sont pas confondus avec une absence.
- Sept champs hors email : modifications intentionnelles, comparaison de la référence par champ, transaction client et utilisateur lié ; changements disjoints conservés, conflit du même champ explicite.
- Nutrition : profil courant séparé du bilan brut historique, listener client ciblé remplaçant le chargement ponctuel ; pas de copie d'ancien bilan vers le profil à l'ouverture, ni nouvelle mesure à la simple visite.
- E-mail coach/nutrition : action explicite, opération serveur récupérable et reçu protégé. Reprise visible après rechargement et adresse attendue conservée. Jamais d'email dans l'autosauvegarde.
- Profil personnel : sept champs différenciés et miroirs en transaction ; parcours distinct de vérification email conservé. Ancien email du formulaire exclu des sauvegardes de profil.
- Résumé corporel : taille/poids courants prioritaires, effacement explicite respecté ; historique et courbes conservés.

## Preuves

Root et QA ont exécuté indépendamment les quatre suites :
- `node scripts/testSharedClientFields.mjs`
- `node scripts/testSharedClientProfileWrites.mjs`
- `node scripts/testSharedClientSave.mjs`
- `node scripts/testSelfClientProfileWrites.mjs`

Toutes PASS : normalisation, valeurs vides et zéro, champs disjoints, conflit, miroir UID différent, liaison étrangère refusée, absence d'email autosauvé, interruption après Auth puis reprise, cible email déjà présente et référence reçue conservée, ancien email exclu du profil personnel.

QA a exécuté les transactions concurrentes sur Firestore émulateur via `testSharedClientProfileWritesEmulator.mjs` (projet démo isolé, Auth simulée). Il a aussi testé les règles réelles : lecture/création/suppression des reçus email refusées aux clients, coachs, administrateurs authentifiés et anonymes. Nettoyage des fixtures confirmé.

Root : build final PASS avec tous les budgets respectés ; `test:release-regressions` PASS ; `test:smoke` 53 contrôles PASS ; `test:deploy` 19 protections PASS (test de contrat uniquement, aucun déploiement). Tests de compatibilité profil, ancien PATCH et lecture existante PASS. ESLint ciblé sans erreur ; deux avertissements préexistants d'imports inutilisés dans Clients. `git diff --check` PASS.

## Corrections issues du QA

1. Invalidation des réponses tardives de récupération à la fermeture ou au changement de contexte ; référence email issue du reçu, même si la cible figure déjà sur le profil.
2. Suppression des écritures email obsolètes dans le formulaire personnel lors d'un changement des sept autres champs.
3. Vérification du verrouillage des champs pendant sauvegarde ; modales coach verrouillées aussi.

QA final : PASS ciblé, objections levées.

## Limites

Aucun parcours navigateur de bout en bout réalisé pour ce lot, ni test en production. Les transactions Auth et Firestore ne sont pas atomiques entre services : le reçu permet une reprise explicite, mais les opérations Auth externes restent une limite de concurrence. Deux reprises simultanées du même reçu peuvent répéter une mise à jour Auth idempotente.

Le QA a également exécuté une transaction via le SDK Firebase client authentifié sous les règles du dépôt, sur un projet démo isolé : sept champs sauvegardés entre deux documents avec UID distinct, email et rôle préservés, nettoyage confirmé. Les règles n'ont pas été modifiées. Cela ne remplace pas un parcours navigateur complet.

Coût : un listener direct client remplace une lecture ponctuelle dans le bilan ; une lecture bornée de récupération email est faite à l'ouverture des éditeurs et lors d'une confirmation email. Aucun polling ni lecture globale. La sauvegarde personnelle lit les deux documents ciblés pour comparer avant écriture. Les budgets de bundles passent ; pas de mesure terrain des lectures réseau.

Dernière clôture QA : fusion du verrouillage textarea et nettoyage des variables inutilisées vérifiés indépendamment, ESLint ciblé PASS. Build final relancé après ces corrections : PASS.

## Correction du garde de déploiement — 30 novembre, après signalement

Le smoke attendait encore littéralement `const batch = writeBatch(db)` dans ProfilePageClient, alors que le chemin utilisait désormais saveSelfClientProfile/runTransaction. Le garde a été adapté à l'appel effectif et exige l'invalidation du cache avant et après. Il invoque aussi le test comportemental self-profile (deux identités, CAS, liaison, vide/zéro, email récent préservé). Aucune modification applicative ni suppression de protection.

QA indépendant : smoke 53/53 PASS, lint PASS. Root a relancé toutes les suites de précontrôle appelées par deploy.sh : smoke, release-regressions, club, deploy (19 protections), backend-package, footer-i18n et sport-engine — toutes PASS. Aucun lancement de deploy.sh ni déploiement effectué.
