# Tests

PASS : testLocationPreference (harnais ancien cassé corrigé pour V2), testGeolocationSessionLifecycle (24 avant ajout régression one-shot), testGeoVisitTracking, testLatestOpeningLocation (3). ESLint fichiers changés et git diff --check PASS. Données fictives seulement. Build et QA finale en attente ; position réelle et navigateur non vérifiés.

25 tests lifecycle PASS avec régression retry one-shot après timeout. Tests préférence incluent isolation comptes et gating invitation (pas avant connexion/consentement, ni après refus), dismissal par session. QA a exécuté indépendamment les quatre scripts et diff check avec succès. Première compilation PASS, compilation finale après observations QA en cours. Aucun accès GPS réel ou test sur données réelles ; aucun déploiement.

Résultat final : QA indépendant PASS après corrections ; npm run build final PASS et budgets respectés. Limite traduction : finalité adminPurpose conserve le fallback français existant, comme carte paramètres.
