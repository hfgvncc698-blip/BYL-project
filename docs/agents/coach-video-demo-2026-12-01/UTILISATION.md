# Ouvrir la démonstration

Adresse : http://127.0.0.1:5180/coach-dashboard

Connexion automatique au coach Alexandre Martin dans cette copie isolée. Douze clients, six bilans nutrition, quatre programmes et planning rempli. Identités et données entièrement inventées, sans mention « fictif » dans les noms affichés.

Pour relancer depuis le dossier BYL-project :

```sh
node scripts/runCoachVideoDemo.cjs --start
```

Garder le terminal ouvert pendant la présentation. Ctrl+C arrête cette démo. Le lancement reconstruit les données de départ ; les changements interactifs ne sont pas conservés après arrêt des émulateurs.

Le lien fonctionne sur ce Mac uniquement. Aucun déploiement, email réel ou paiement. Les photos d’exercices sont servies localement ; les intégrations externes restent désactivées.

## Montrer les résultats et le comparateur

La partie sport contient désormais 54 séances terminées détaillées sur six clients. Chaque séance a trois passages avec évolution des répétitions, charges ou durées.

Exemple : ouvrir http://127.0.0.1:5180/clients/video-client-01 puis « Séances et résultats », « Semaine 3 », « Full body A — Fondations » et « Comparer cette séance ». Les dates peuvent être changées dans le comparateur. Les programmes restent consultables via « Voir le programme ».

Pour réimporter uniquement la partie sport dans les émulateurs démarrés :
```sh
GCLOUD_PROJECT=demo-byl-video GOOGLE_CLOUD_PROJECT=demo-byl-video FIRESTORE_EMULATOR_HOST=127.0.0.1:8186 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9196 node scripts/seedCoachVideoDemo.cjs --apply --sport-only
```
Cette commande remplace les programmes et résultats de présentation, sans toucher aux bilans nutrition, au planning ni aux profils.

## V3 — programmes illustrés

Les programmes utilisent les exercices des catalogues BYL et les images locales correspondantes. Musculation : deux exercices d’échauffement, cinq de corps de séance, un bonus et deux de retour au calme. Cardio adapté avec trois blocs principaux. Les 54 historiques et le comparateur ont été reconstruits sur ces exercices.

Aperçu : http://127.0.0.1:5180/clients/video-client-06/programmes/video-plan

Le staging média est sous media/ dans ce dossier. Le runner le copie automatiquement au démarrage ; rester sur l’adresse 127.0.0.1:5180 pour les photos locales. Pour reconstruire le staging depuis les dossiers sélectionnés de Téléchargements : node scripts/prepareCoachVideoDemoMedia.cjs --apply. Le seed n’a pas besoin de Téléchargements lors du démarrage isolé.

## Catalogue actuel — 2 décembre 2026

La banque reprend 642 définitions du catalogue commun courant (quatre propositions en attente exclues), en plus d’un exercice déjà préparé conservé : 643 documents au total. 573 exercices importés disposent d’une photo locale ; 69 n’ont pas d’image source valide. Les programmes, clients, bilans et historiques existants restent inchangés.

Snapshot hors ligne : `demo-catalogue.local/` à la racine du dépôt, ignoré par Git. Conserver ce dossier sur ce Mac : le runner le recharge au prochain lancement, sans accès à la production. Les modifications interactives aux autres données restent réinitialisées lors du redémarrage, comme précédemment. Pour voir la nouvelle banque dans un onglet déjà ouvert, actualiser la page.

## Création automatique fonctionnelle et reprise — 2 décembre

Dans Nouveau → Nouveau programme guidé, le questionnaire utilise maintenant le vrai moteur avec la banque importée. Actualiser une fois les anciens onglets après cette relance pour renouveler la session.

La démo reste ouverte sur http://127.0.0.1:5180. Un programme « Prise de masse — 3x/Sem » créé par le questionnaire est disponible. Les envois réels et paiements restent désactivés ; tous les parcours ne sont pas certifiés.

Pour reprendre la sauvegarde finale D5, après arrêt du serveur actuel :
```sh
node scripts/runCoachVideoDemo.cjs --start --resume=/Users/tommarie/Projects/BYL-project/demo-state.local/d5-final --snapshot=/private/var/folders/0t/nx0c3r6n3c9bglv1xfdt42040000gn/T/byl-video-DJ1OIk
```
Cette commande conserve l’état sauvegardé, sans seed. Garder les dossiers export et snapshot. Les modifications postérieures nécessitent un nouvel export Auth+Firestore et un nouveau checkpoint vérifié ; elles ne sont pas automatiquement sauvegardées. La commande simple --start ci-dessus reconstruit toujours la démo initiale.

## Espace client — Léa Moreau (D7)

Ouvrir http://127.0.0.1:5180/user-dashboard. Pour se connecter depuis un autre navigateur : /login, `lea.moreau@example.test`, mot de passe local `BylVideo-Local-2026!`. Ces identifiants concernent uniquement la démo isolée.

Programme illustré de trois séances, neuf historiques, quatre mesures, trois rendez-vous à venir ; bilan nutrition partagé, menu de sept jours et journal sur trois journées. Aucun libellé fictif dans les écrans. Les données sport et les modifications existantes ont été conservées.

Sauvegarde complète actuelle : `demo-state.local/d7-final` (13 comptes). Pour reprendre après arrêt, utiliser la commande de reprise D5 ci-dessus en remplaçant `d5-final` par `d7-final`. Ne pas relancer un seed pour reprendre.

Limite observée : un onglet en double a rencontré un timeout de chargement du dossier. L’onglet final a été vérifié avec programme et nutrition présents après aller-retour. La fiabilité multionglet n’est pas certifiée. Les intégrations externes restent désactivées.

## Conversation client — D8
La messagerie de Léa contient désormais sept messages échangés avec Alexandre Martin sur les séances et le suivi nutrition. Conversation ouverte dans l’onglet client. Dernière sauvegarde : `demo-state.local/d8-final` ; remplacer le dossier de reprise précédent par celui-ci.

## Parcours vidéo club — préparation D9

Ordre conseillé après recette :
1. Tableau de bord : équipe, activité, capacités et rendez-vous.
2. Pros du club : trois profils et leurs clients référents.
3. Clients : choisir le client fil conducteur disposant du sport et de la nutrition.
4. Programme : ouvrir une séance illustrée puis ses résultats et mesures.
5. Nutrition : consulter le bilan préparé.
6. Calendrier : montrer un rendez-vous individuel et un cours collectif avec participants.
7. Discussions du club : ouvrir les échanges avec un professionnel puis un client.
8. Objectifs et statistiques : montrer le suivi d’activité et les exports disponibles.

Les comptes antérieurs restent séparés. Aucune présentation d’abonnement, de dette ou d’action externe réelle n’est prévue. Le parcours sera déclaré prêt uniquement après recette.

## Club Atelier Mouvement — D9 prêt

Accès : http://127.0.0.1:5180/club-dashboard ; connexion http://127.0.0.1:5180/login avec `video-club-owner@example.test` / `Atelier2026!` (identifiants locaux uniquement). Responsable : Adrien Delcourt. Coachs Camille Laurent, Hugo Bernard, Sarah Petit.

12 clients avec programmes affectés, 4 modèles illustrés (16 programmes dans la vue consolidée), 99 historiques, 48 mesures, 2 bilans nutrition, 24 rendez-vous individuels et 4 cours collectifs, 6 conversations/24 messages. Inès Lefort est le fil conducteur sport + nutrition + conversation. Aucun contrat d’abonnement ni impayé créé.

Autres connexions locales : `video-club-coach-01@example.test` (Camille), `video-club-coach-02@example.test` (Hugo), `video-club-coach-03@example.test` (Sarah), `video-club-account-11@example.test` (Inès), même mot de passe local `Atelier2026!`. Tous les comptes restent fictifs sans libellé fictif dans les écrans.

Dernière sauvegarde : `demo-state.local/d9-final`, 29 comptes. Reprise avec commande documentée plus haut en remplaçant le dossier export par d9-final ; ne pas relancer le seed global. Les e-mails, paiements, connexion agenda externe et upload Storage restent indisponibles dans cette démo locale. Le panneau détaillé des impayés reste exclu (503), aucune dette n’a été créée.

### Offres et priorités Atelier Mouvement (D11)
Le tableau de bord local affiche huit tâches à traiter. Le catalogue contient Coaching individuel — 10 séances (390 €), Cours collectifs — 10 séances (150 €), et Bilan nutrition (75 €), tous à paiement unique. Les trois nouveaux dossiers permettent de montrer un pack payé, un règlement partiel et un règlement à confirmer, trois clients sans programme, deux suivis nutrition à compléter et un référent à attribuer. Sauvegarde locale de reprise : demo-state.local/d11-final. Aucune transaction externe ni relance email réelle n’est activée.

### Packs entamés et calendrier (D12)
Marion Boucher : coaching individuel10séances ; Bastien Faure : courscollectifs10séances. Chacun a une présence le2décembre2026 puis réservations les3et7décembre (Marion18h, Bastien19h, heureParis). Au3décavant18h :1utilisée,9restantes,2réservées,7disponibles. Ouvrir le cours19h dans calendrier pour voir le packBastien ; ficheMarion > Offresetpacks pour solde/historique. Données de démonstration sauvegardées dans demo-state.local/d12-final.

D13 : ouvrir le rendez-vous individuel de Marion dans le calendrier affiche maintenant le pack,9/10restantes,2réservées7disponibles directement sous le titre. Soldeactuel lu à chaqueouverture, mêmescalculsserveur queficheclient.
