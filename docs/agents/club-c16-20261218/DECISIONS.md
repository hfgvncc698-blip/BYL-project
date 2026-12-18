# C16 v1 — Décision et concertation ed03f68
T1. UX propose le bandeau du jour, le prochain rendez-vous et les priorités avant les quatre raccourcis. Dev confirme la faisabilité dans showDashboard et la conservation des filtres, essais, création et import. QA relève que le total inclut aussi les alertes, et demande de distinguer suspension et zéro.
T2. ACCORD UX, dev et QA sur cette hiérarchie et sur le total séparé, la grille 2×2 mobile et le calendrier conservé.
T3. Pilote statique local sur données fictives, clair et sombre dès 360 px, sans troncature. Préférer deux cartes à trois colonnes concurrentes. Vérifier 5/8 et 3 restants, 5 priorités et une alerte. Aucun changement de route, ancre, rôle, données ou actions. Validation visuelle avant intégration.
## C16 v2 ed03f68 — Validation utilisateur sauf cercle
T1 UX recommande une barre horizontale de 8 px avant le total, dev le maintien de la source progress et du ratio neutre, QA la distinction entre zéro et suspension. T2 accords explicites des trois sur ces points et contrôles 0/5/8 sur 8, vide, suspendu, clavier, réduction de mouvement et largeurs dès 360 px. T3 adoption de la barre animée BYL, conservation des règles existantes. Lot isolé sur la branche courante, un seul propriétaire du JSX.

V2 intégration. Retenir les pictogrammes Material déjà partagés après dépassement de 9 octets sur le paquet client avec Feather. Aucune modification du budget. Le bouton du bandeau garde le total et précise le nombre d’alertes via la traduction existante. Calendrier et logique de traitement inchangés.
