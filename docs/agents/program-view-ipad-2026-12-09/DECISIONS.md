# Décisions

Retirer les deux étages de préchargement manuel et les helpers créant des médias détachés. Images lazy native avec dimensions existantes et decoding async. Vidéos preload none, lecture uniquement dans viewport visible ; pause arrière-plan/pagehide ; reprise pageshow/visibilitychange ; nettoyage complet. Pas virtualisation des cartes ou textes, pas polling/requête Firestore ajoutée. PDF inchangé. Pas déploiement.
