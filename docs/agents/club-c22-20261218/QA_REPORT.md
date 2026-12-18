# C22 — Visibilité de Mes espaces

Revue ciblée sur ed03f68, codex/firebase-performance-audit. Correction isolée d’affichage dans le menu, le profil et les paramètres. Aucun droit modifié. Aperçu informatif uniquement pour la vue coach de l’administrateur. Aucun chargement de données métier dans cet aperçu.
Cinq cas de menu vérifiés par évaluation du tableau coachLinks dans Node. Test isolé sous Chrome avec données fictives via node /private/tmp/c22ux.cjs à 360 et 816 px, aperçu sans appel API et refus coach en sombre réussis. Build, budgets, ESLint ciblé, JSON des sept langues et git diff --check réussis. Aucun compte réel testé.

Empreintes avant changement
16716f1f0aa243bee1e09646b371d5402116fec35234a0ac9fbef03e47308762  src/components/Navbar.jsx
ea45c46290b3bf625fd9e0c16298139170e85d68263d7f9ee1ce4a830b7a5671  src/pages/CoachSpaces.jsx
e4abe6f94d574c5aef6388df80787091598fc817cafddbb9d22263558063bf6c  src/pages/ProfilePageCoach.jsx
0772ce13a9f926f2bef5c4b6fe4a1d3806384a8e2d4dc835eb9a69ded358e1c4  src/pages/SettingsPageCoach.jsx
2a53ebb382e2d4bfe07850d989c5de179ecd0e3661130d294fc4c9eb7653830b  src/i18n/locales/ar/common.json
1305aa25ae2af8deff8370e35f9aba69eeedb6c695c5ef7a21756ce0aa887a3c  src/i18n/locales/de/common.json
8fb700e83ecab34a2177f157ada136ea1140fb3f46e13bbf5d399c1aa12eab06  src/i18n/locales/en/common.json
2824c0522d0c565e89028fd0bae49744ab2d42171ce1d0282a81b131eeb19e01  src/i18n/locales/es/common.json
7c30449618ba354ea6ea132b2f4d8a145f676da9d23765bf0bd2a9856af5dcee  src/i18n/locales/fr/common.json
4ca82155c54584bdb47461d51b14ad284e81287d630a3f7cab292db445fc1ff5  src/i18n/locales/it/common.json
cf06a92daf3efc5ac52618544288ca11e0de22efb48a73f2dcc0eeabdd1eb272  src/i18n/locales/ru/common.json
