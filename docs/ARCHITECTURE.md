# Architecture BYL — inventaire de coordination

Vérifié le 27 novembre 2026 sur HEAD `5719c9cf31922dc50fa6ba1277fb0e9723bab05c` avec modifications locales non commitées. Inventaire, pas audit exhaustif des contrats.

| Zone | Entrées / références | Versions déclarées |
| --- | --- | --- |
| Frontend | src/main.jsx, src/App.jsx, src/pages/, src/components/ | React ^18.3.1, Chakra ^2.10.6, Vite ^8.2.0 |
| Thème | src/theme.js, src/styles/appTheme.js, src/styles/typography.js, src/styles/actionPalette.js, src/components/ui/AppPrimitives.jsx | décisions dans UI_DIRECTION.md |
| Client Firebase | src/firebase.js | firebase 12.13.0 |
| API | backend/app.js, backend/routes/, backend/package.json | Express ^5.1.0, firebase-admin ^13.10.0, Stripe ^18.2.1 |
| Functions | functions/index.js, functions/package.json | Express ^4.21.2, firebase-admin ^13.10.0, firebase-functions ^7.0.3, Stripe ^14.25.0 |
| Outillage racine | package.json, scripts/ | firebase-admin ^14.2.0, Stripe ^19.2.0 ; ne pas confondre avec les packages serveur |
| Traductions | src/i18n/index.js, src/i18n/locales/ | fr/en/it/es/de/ru/ar ; bundles complémentaires fusionnés |
| Sécurité et hébergement | firebase.json, firestore.rules, storage.rules | modifications exclues d’une refonte visuelle |

Dépendances de travail : valider tokens/composants partagés avant les pages ; vérifier les contrats API et droits avant tout lot transversal ; QA distinct après intégration. Les worktrees ne partagent pas automatiquement les modifications.

Les diagnostics spécialisés restent dans COACH_DASHBOARD_PERFORMANCE.md, measurement-references.md, program-size-safety.md, club-messaging.md, subscription-cycle-backend.md et les audits de domaine. Les noms ci-dessus sont des chemins relatifs à docs/ ; ne pas recopier leurs conclusions sans relecture.
