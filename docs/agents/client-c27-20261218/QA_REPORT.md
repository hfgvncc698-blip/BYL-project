# C27 — PASS local sur le périmètre contrôlé

Audit des routes client dans App.jsx et composants associés. Accueil, programmes, cycles, statistiques, nutrition, journal, profil et paramètres ajustés. Packs redirige vers le profil. Barre client, transitions de route, graphiques, messagerie et player déjà équipés. Les détails d’exercice des deux vues de programme partagées utilisent aussi le palmier compact.

- Chrome local sur composants et extraits réels avec données fictives, via /private/tmp/c27.cjs. Préchargement réseau neutralisé. À 533 px le fond de navigation passe de 123,75 à 301,77 puis 371,25 px. À 360 px en RTL, 169 puis 47,44 puis 0 px. Onglets programmes et profil testés au clavier à 360, 390, 533 et 1150 px sans débordement. Mode réduit à 390 px, compteur final immédiat, remplissage désactivé. Vérification du contraste du sélecteur programme après correction du mode sombre. Pas de parcours authentifié exhaustif ou d’iPhone physique.
- Tests Node scripts/testClient{Journey,CycleTimeline,StatsLayout,WeekSessions,MobileCalendar,VisibleMetricsLot8A}.mjs réussis. L’assertion WeekSessions attendait un accès sans chaînage optionnel, décalage confirmé sur la référence initiale. Alignement sur le véritable appel sans modifier la sélection métier.
- ESLint ciblé JSX et test, git diff --check et npm run build réussis. Budgets respectés. Aucun déploiement.
