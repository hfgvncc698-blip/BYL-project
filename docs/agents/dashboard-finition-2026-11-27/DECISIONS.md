# Décisions v1 — accord des trois spécialistes

Composition actuelle, police/graisses/palette conservées ; aucune reprise du pilote rejeté. Lot unique applicatif CoachDashboard.jsx attribué à finish_developer.

1. Bandeau empilé jusqu’à lg, même ordre des informations.
2. Rail tablette conservé : cartes non rétractables et largeur bornée, scrollbar visible pour annoncer la suite. Alternative grille2colonnes proposée par QA écartée pour fidélité à la composition ; QA a explicitement accepté le rail avec ces conditions.
3. Boutons gris translucides dédiés cohérents : petits+, Ajouter une séance dans les trois états et Ajouter calendrier même fonction. Ne pas changer primary global.
4. Ligne séance à venir en bouton natif, mêmes handlers, focus visible.
5. Cibles44px widgets/Copilote/programmes ; état aria-expanded aux contrôles de dépliage.
6. Calendrier : nom accessible date complète via Intl et focus visible.
7. Badges clients autorisés à revenir à la ligne si manque de place.

Invariants bloquants QA : ne pas changer isMobileDashboard, les handlers métier, requêtes/lectures Firebase, cache, permissions, routes ni API. Aucun nouveau libellé visible. Root seul met à jour doc direction pour exceptions marque/menu. Preuves sur aperçu synthétique isolé, pas de données réelles. Tests ciblés et revue indépendante sur delta snapshots.
