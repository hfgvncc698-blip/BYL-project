# Vérification

PASS node scripts/testViewPreferenceRefresh.mjs ; npx eslint src/AuthContext.jsx src/pages/Login.jsx ; git diff --check. Vérification VM sur code réel : admin sans préférence => coach ; choix admin explicite conservé ; routes admin/coach/client/club correctes. Aucun test de connexion réelle, aucun déploiement.
