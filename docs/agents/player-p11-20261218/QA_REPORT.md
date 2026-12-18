# Recette P11
- node /private/tmp/p11v4.cjs sur données fictives dans Chrome. Même animation d’anneau à travers Suspense et la reprise, un statut accessible, palmier clair et sombre, réduction sans rotation. Aperçu /private/tmp/byl-seance.gif sur carte de démonstration simplifiée.
- QA indépendant, node /private/tmp/p11qa.cjs. Rotation dans les deux sens, changements rapides, panneau sortant inerte, zéro débordement à 360, 932 et 1280 px. Position sticky conservée.
- UX T5, réserve v1 sur le fondu trop long. PASS v2 après réduction à 100 ms de chaque côté de la bascule.
- npm run build réussi, SessionPlayer à 64 octets de son plafond gzip de 38 Kio. npm run test:smoke, 53 contrôles. Les 17 scripts testPlayer, testSessionResume et testGlobalLoading ont réussi sous node --experimental-vm-modules. ESLint ciblé et git diff --check réussis.
- Pas de test sur téléphone physique ni de séance réelle. Pas de déploiement.
QA v2 et v3 ont détecté une image de clignotement après remontée. V4 fondu CSS indépendant de la rotation Framer. node /private/tmp/p11qa-v4.cjs PASS 20/20 scénarios, opacité entrante sans recul, sticky, inert et réduction. Aperçu régénéré sur v4.
