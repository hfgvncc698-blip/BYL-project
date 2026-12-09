# Décisions

Même helper visibleVideoPlayback pour les deux pages. Aucun changement de programme, Firestore, constructeur ou PDF. Images lazy, suppression préchargements en double et vidéo auto hors écran.

Mesure : composants MediaThumb/GifLikeLoopVideo/ExerciseMediaPanel réels extraits avant/après, sous React et Chakra en build production. Données/médias entièrement fictifs, aucune connexion Firebase. Wrapper de 24 cartes, 12 vidéos sélectionnées et 12 images, 3 médias par exercice ; préchargement historique parent reproduit. Chrome headless macOS fenêtre 540x900, 1.8 s installation puis 2.5 s défilement. 5 passages par variante, premier de chacune exclu pour échauffement ; 4 retenus, médianes. Build application parallèle seulement durant échauffement exclu. Mesure partielle des médias, pas temps complet app/API ni Safari/iPad réel.
