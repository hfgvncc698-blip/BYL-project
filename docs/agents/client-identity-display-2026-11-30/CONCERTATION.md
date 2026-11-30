# Concertation

Architecte : confirme les priorités différentes entre admin (firstName/lastName) et clients (prenom/nom), plus les snapshots clientName du planning. Accord à une projection sans nouvelle lecture. Un autre writer de club est signalé, hors parcours observé ; pas d'élargissement ni migration automatique.

QA : accord sous conditions de préservation des titres personnalisés/groupes, vides explicites, ID client strict et dates indépendantes du fuseau. Requiert tests avec tableau client actualisé et événements anciens inchangés.

Développeur : aucun writer d'identité isolé trouvé dans les écrans admin cités ; l'édition de fiche passe par ClientView. Dashboard intégré et tests ciblés PASS.

Root : ajoute aussi projection des séances à venir et nom actuel dans l'habitude récurrente, car ces affichages conservaient leurs propres snapshots.
