# Décisions
Contrat window=date:YYYY-MM-DD, clé unique caches/recentrage. Input date natif Jour précis, borné2000→aujourd’hui Europe/Paris. Serveur valide date calendrier réelle et passée, rejette400 avant lectures. Deux routes utilisent liste singleton du jour choisi ; fallback Firestore idem.
Champ day de la partition Firestore porté aux visites, priorité au jour enregistré pour éviter décalages fuseau. Réponses anciennes rejetées par contexte UID+période ; rendu masqué tant que contexte non chargé, remise à zéro données à changement et absence de rafraîchissement périodique pour date passée.

Complément utilisateur : dernière visite par ville privilégie horodatage visite réelle ; format date et heure existant. Ne pas utiliser heure du géocodage comme visite.
