# C31 — Recherche locale de secrets BYL, 18 décembre 2026

Référence c5eec2b402a54aaad8922dcf5d68769a8c416532 sur codex/firebase-performance-audit. Arbre initial propre. Orchestrateur chargé de la vérification, QA indépendant qa30. Revue ciblée pour le correctif isolé du verrou npm et audit en lecture seule des accès.

## C30 — PASS sur le contrôle npm ciblé

- npm --prefix backend audit --omit=dev --audit-level=moderate a détecté une vulnérabilité modérée. Après mise à jour de semver 7.7.2 vers 7.8.6 dans backend/package-lock.json, même commande sans vulnérabilité signalée.
- npm run test:backend-package, bash -n deploy.sh, contrôle JWT synthétique et git diff --check réussis. Revue indépendante favorable.

## C31 — FAIL sur la confidentialité historique

- Gitleaks 8.24.3 avec masquage intégral, arbre suivi, dist et historique Git local toutes références. Les alertes incluent des faux positifs et la configuration web Firebase publique.
- git log --all et comparaison en mémoire sans affichage des valeurs. Ancien .env contenant ADMIN_SEARCH_KEY encore identique localement et VITE_GEOCODING_KEY. Des liens historiques Firebase Storage contiennent des jetons. Révocation et usage en production inconnus.
- Comparaison des valeurs sensibles connues et recherche de motifs de clés privées dans les fichiers de moins de 12 Mo. Aucune correspondance parmi 2457 fichiers suivis, 1029 fichiers dist, 103 fichiers du paquet backend reproduit localement et 1008 entrées de l’archive de référence graphique. Seuls des modèles .env.example détectés par nom dans les fichiers suivis et le paquet.
- Revue indépendante défavorable sur les protections. Les exclusions Git et tar actuelles ne couvrent pas toutes les variantes .env et clés privées. La sauvegarde distante de restauration peut inclure les secrets du serveur. Vérifier ses permissions et son stockage avant toute modification du mécanisme de restauration.
- Priorités proposées au propriétaire des accès : remplacer les clés exposées, vérifier les journaux et liens privés, renforcer les exclusions. Aucune action sur la production, aucune réécriture Git. Aucune vérification des consoles, des copies distantes ou de la validité des clés. Les scans locaux ne prouvent pas une absence absolue de secrets.
