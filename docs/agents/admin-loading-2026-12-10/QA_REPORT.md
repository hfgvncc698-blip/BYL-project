# Résultats
- node scripts/testAdminLoading.mjs : PASS. Exécute vrais effets et helpers avec documents fictifs/promesses contrôlées ; lecture identité parallèle, rendu avant résolution détails, abandon des résultats après démontage, comptage sans historique, recherche équivalente à référence.
- node scripts/testAdminClientNavigation.mjs : PASS.
- node scripts/testAdminDiagnostics.mjs : PASS.
- node scripts/testAdminCoachDeletion.mjs : PASS.
- npx eslint src/pages/AdminClient.jsx src/pages/AdminCoach.jsx src/components/AdminDashboard.jsx : PASS.
- npm run build : PASS ; budgets respectés.
- git diff --check : PASS.
- QA indépendant cycle_qa : PASS ciblé. Relecture des trois diffs ; réexécution des quatre tests et diff --check réussie. Mesure indépendante recherche 288,9 → 15,8 ms. Limite existante non bloquante : badges du profil unifié affichent 0 pendant son analyse ; non modifiés par ce lot.

## Mesures comparées
Référence a1b8f1d. Deux lectures identité en série deviennent une vague parallèle. Les programmes/historiques quittent le chemin bloquant du rendu profil.
Fixture comptage 20 programmes : 20 requêtes sessions éliminées, nombre programmes inchangé ; affichage détaillé conserve ses 20 lectures nécessaires.
Dashboard : 2 agrégations réseau redondantes supprimées à chaque chargement.
Recherche VM synthétique 10 000 fiches / 100 termes : 282,3 ms avant → 18,4 ms après, index déjà construit. Mesure CPU locale, non délai réseau ni rendu iPad ; varie entre exécutions. Aucun seuil temporel fragile utilisé comme test.

## Limites
Pas de mesure navigateur/iPad ni réseau de production. Aucune donnée réelle utilisée. Lectures globales existantes restantes et latence Firebase peuvent encore peser. Aucun déploiement effectué.
