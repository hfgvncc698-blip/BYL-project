# Vérification ciblée
git diff --check, node_modules/.bin/eslint src/styles/mobileDock.js et npm run build réussis.
Test local node /private/tmp/byl-iphone-dock.cjs sur éléments isolés dans Chrome, via Emulation.setSafeAreaInsetsOverride. Les six mesures CSS passent. Pour une zone basse de 34 px, les positions iPhone passent de 34 et 130 à 19 et 115 px. Avec 0 et 21 px, minimum de 8 et 104 px. iPad, Android et ordinateur inchangés. Aucun style de taille modifié. Pas de test sur iPhone physique ni de déploiement.
