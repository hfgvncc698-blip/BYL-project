# Plan

Corriger le format de naissance affiché et les noms client/planning obsolètes. Branche codex/firebase-performance-audit, base 533732527fcae80d6fb1f96e723a75b79d1d28a8 avec modifications locales de la mission shared-client-fields préservées. Correction de projection uniquement, pas de migration ni accès à des données réelles.

1. Diagnostiquer les sources et priorités d'alias avec architecte et QA.
2. Appliquer date localisée et nom canonique partagé.
3. Projeter les noms du calendrier et des séances à venir depuis le répertoire déjà autorisé.
4. Tests de fuseau, cache en mémoire, titres personnalisés et portée ; QA indépendant et compilation.
