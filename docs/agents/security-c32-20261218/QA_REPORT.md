# C32 — 18 décembre 2026

QA32 indépendant, PASS ciblé au deuxième cycle. Cycle 1 en échec sur les mots de passe avec ponctuation, les jetons génériques et le préfixe NUL. Correction du scanner et vérification indépendante sur données synthétiques, index distinct du disque, source, dist, backend et Functions ignorés, sortie sans valeur, refus des liens, mode sans préflight. Restauration locale avec sudo simulé et sauvegarde 0600. Aucune publication.

- node scripts/testSecretGate.mjs et ESLint des deux scripts Node réussis. git diff --check et bash -n des deux scripts de déploiement réussis.
- npm run test:deploy (19 contrôles et affichage), npm run test:backend-package, git hook run pre-commit et node scripts/checkSecrets.mjs --repo --functions dist réussis.
- bash scripts/deploy-nutrition-only.sh --check retourne 1 comme attendu. Ancien paquet local contenant une valeur de géocodage locale. Reconstruire et requalifier le paquet sans secret avant publication. Ne pas modifier les sommes de contrôle pour forcer le passage.
- Hook actif sur cette copie. Sur une nouvelle copie sans hook préexistant, activer avec git config --local core.hooksPath .githooks. Le déploiement contrôle les fichiers indépendamment du hook.
- Les motifs et les comparaisons locales ne couvrent pas tous les formats, encodages ou archives imbriquées. Pas de rotation, réécriture historique, contrôle des consoles ou essai de restauration en production. Sauvegardes protégées par permissions, non chiffrées par ce script.
