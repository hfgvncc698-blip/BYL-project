# PASS — import des médias Step-Up Poulie

24 fichiers importés : 16 PNG et 8 MP4 H264 (1,5 seconde chacun), 24 699 830 octets. Originaux Downloads inchangés. Quatre fiches training mises à jour atomiquement après vérification SHA256 des 24 téléchargements Storage. Les champs hors media/image_homme/image_femme/updatedAt sont identiques aux sauvegardes avant opération. Statut de validation inchangé.

Preuves : dry-run.json, before.json, uploaded.json, completed.json, probe.json. Script revu avant exécution SHA256 8d3cb44ebd160fc2be4f2d850f21ac84db083b1d9fd50f38a48a5c25fcb20c92. node --check PASS. QA indépendant stepup_media_qa : PASS, contrôle des 24 sources et des rapports, sans appel Firebase additionnel.

Navigateur authentifié localhost:5173/exercise-bank : les vidéos des quatre exercices exposent durée 1,5 seconde et largeur1920, sans erreur média. Vidéo principale readyState4. Photos départ/arrivée de la fiche principale chargées (naturalWidth1036), capture verification.jpg. La variante femme n'a pas été sélectionnée dans l'interface : ses 12 fichiers ont été vérifiés par téléchargement/hash et leur rattachement par relecture des quatre documents.

Limites : SDK Node25 a émis MaxListenersExceededWarning pendant les transferts, mais exécution exit0 et vérifications complètes réussies. Maintenance Admin autorisée, ne constitue pas un test des règles Firebase. Pas de changement de règles/ACL, pas de déploiement ni de fichier applicatif modifié. URLs de téléchargement Firebase à jeton résolues via le mécanisme existant ; jetons absents des rapports.
