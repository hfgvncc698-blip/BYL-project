Contrôles locaux réussis
- node sur scripts/testPlayer*.mjs et scripts/testSessionResume.mjs, ESLint ciblé, git diff --check
- npm run build, SessionPlayer 38,0 Kio sur 38, puis npm run test:smoke (53 contrôles)
- node /private/tmp/byl-p7.cjs, composants isolés sur données fictives dans Chrome. 360 et 1150 px, changement dans les deux sens, centrage, retour du temps actualisé, contrôle des champs. 400 px avec mouvement réduit. Aperçu via /private/tmp/byl-preview7.cjs.
Pas de test sur téléphone physique ni de séance complète en conditions réelles.
