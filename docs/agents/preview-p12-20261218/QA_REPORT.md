# P12 v1 — PASS ciblé
- QA12 a détecté le fond blanc en PWA sombre. Correction de la spécificité puis nouvel essai Chrome isolé réussi avec qa12boot.cjs temporaire, relance à 12 s simulées et retrait sur contenu.
- Chrome sur données fictives avec p12.cjs et p12preview.cjs temporaires. Continuité pendant la restauration, thème sombre, mouvement réduit, 390 et 932 px, RTL/LTR, inversions rapides, ouverture, Échap et retour du focus vérifiés. UX12 valide les captures avec réserve sur la proximité des fonds des onglets sombres.
- npm run build réussi après intégration, budgets gzip respectés. npm run test:smoke 53/53. node --experimental-vm-modules scripts/testGlobalLoading.mjs et node scripts/testVisibleVideoPlayback.mjs réussis. node scripts/testPaymentReturn.mjs et node scripts/testPaymentReturnI18n.mjs réussis. git diff --check propre. ESLint ciblé sans erreur, quatre avertissements préexistants dans CoachDashboard.
- Pas de test sur iPhone physique ni de parcours authentifié complet. Validation visuelle utilisateur en attente. Aucun déploiement.

D2 v2 — Chrome fictif p12slow.cjs à 390, 549 et 932 px, durée, mouvement réduit, clavier et focus OK. ESLint ciblé, git diff --check et npm run build avec budgets OK.

D2 v3 — Chrome isolé p14.cjs sur contenu fictif 320, 390, 549, 932 px. Marges, hauteur, défilement, clavier, focus, RTL, animation et réduction OK. ESLint ciblé, diff et build avec budgets OK.

D1 v2 — Chrome fictif p16.cjs, seul palmier visible, nom accessible et mouvement réduit OK. ESLint ciblé, git diff --check, npm run build et npm run test:smoke (53/53) réussis.
