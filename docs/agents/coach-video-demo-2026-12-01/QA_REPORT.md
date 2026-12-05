# QA

Verdict : PASS ciblé pour la démonstration locale, avec limites ci-dessous. QA indépendant : programs_finish_qa ; recette visuelle : root.

## Scripts et données

- Syntaxe Node, ESLint des deux scripts et git diff --check : PASS.
- 152 documents, 13 comptes synthétiques, 12 clients, 6 bilans, 4 programmes, 15 exercices, 24 événements dont 3 aujourd'hui.
- QA recalcule indépendamment les rations depuis les portions : six rations dans les fourchettes du moteur, énergie à moins de 3 kcal de la cible.
- 504 associations résolues par le véritable getMapEntry du composant menu : PASS. Correction du type numérique initial en chaîne.
- Réexécuter le seed ne réinitialise plus le mot de passe des comptes existants ; les documents de démonstration sont recréés. Aucune suppression globale.

## Isolation HTTP et fichiers

- Projet servi demo-byl-video ; Auth 9196, Firestore 8186, interface 5180.
- Configuration frontend observée en HTTP : aucune référence au projet de production.
- Accès /@fs au fichier AGENTS.md du dépôt : 403 ; chemins .env ne servent que le HTML de fallback, aucun fichier de configuration.
- Paiements, activation et routes non montées : 503 explicites. CSP et garde réseau serveur limités aux services locaux dédiés.
- Tentative de découverte metadata du SDK bloquée avant connexion externe par le garde réseau.
- Empreintes NutritionAssessmentEditor, Login et firebaseConfig identiques à celles du début de mission. Aucun fichier applicatif modifié.

## Navigateur

- Tableau de bord : Bonjour Alexandre, 12 clients, 6 patients nutrition, 4 programmes ; progression et planning présents.
- Bibliothèque et détail du programme Force & équilibre : 3 séances, exercices, séries, charges, repos et tempos lisibles.
- Constructeur : accès et champs présents après reconnexion suite au premier seed qui réinitialisait encore le mot de passe. Ce comportement du seed a été corrigé.
- Nutrition : six bilans validés, dossier Emma rempli, ration chiffrée, menu manuel 7 jours avec 12/12 associations et aliments affichés. Rechargement conserve les données.
- Erreur initiale de chargement main.jsx corrigée : résolution realpath macOS dans la whitelist Vite ; module et page servis en 200.
- Capture finale : dashboard.jpg. Onglet livré sur le tableau de bord.

## Limites

- Démo locale sur ce Mac, pas un site hébergé. Relancer le script recrée la base de présentation ; les changements interactifs ne constituent pas une sauvegarde durable.
- Pas de photos/vidéos d'exercices ; descriptions et paramètres disponibles.
- Envois email, paiements et intégrations externes indisponibles volontairement.
- Les menus CIQUAL sont renseignés, mais restent à relire dans l'interface : les valeurs des aliments détaillés diffèrent des valeurs génériques de ration. Les sept jours reprennent le même menu de base.
- Indicateur préexistant 4/6 repas dans la synthèse : dénominateur fixe de l'application ; quatre repas réellement remplis. Aucune modification applicative pour masquer cette limite.
- Pas de recette exhaustive de tous les formulaires, de partage ou d'export PDF ; pas de trace réseau navigateur exhaustive. Les contrôles effectués ne certifient pas un déploiement de production.

## Enrichissement sport — 1 décembre 2026 — PASS

- QA indépendant : 54 séances terminées, trois passages de chaque séance des six programmes assignés ; snapshots compatibles avec SessionComparator et cycleSessionComparison. 70 comparaisons entre exercices successifs avec écarts non vides. Volumes, durées et identifiants contrôlés.
- Filtre `--sport-only` testé sur faux Firestore et Auth interdisant tout appel : 79 écritures exclusivement programmes/exercices/historiques, aucun profil, utilisateur, planning ou bilan nutrition.
- Import réel terminé avec code 0 sur demo-byl-video, Firestore local 8186, Auth local 9196. Aucun accès production.
- Navigateur après rechargement : Léa Moreau affiche 9/12 séances et 75 %. Semaine 3, Full body A : séries renseignées, +1 kg/+1 répétition par rapport à la semaine précédente, gainage +1 seconde.
- Modal Comparer cette séance : trois dates disponibles ; tableau Avant/Maintenant/Δ rempli pour squat, développé haltères, rowing et gainage. Capture comparateur.jpg.
- Limites précédentes conservées ; les résultats sont simulés pour la présentation, pas des performances réelles.

## V3 — programmes illustrés complets — PASS ciblé

- Données : 24 exercices réels des quatre catalogues, 80 images utilisateur copiées localement. Chaque séance a échauffement, corps, bonus, retour au calme. Échauffement machine 300 s + mobilité 60 s ; corps musculation 5 exercices.
- QA indépendant : vrais lecteurs SessionPlayer/SessionComparator, 54 historiques et 176 comparaisons, indices section/globaux et identités PASS. HOME isolé PASS, manifeste absent échoue avant écritures. Filtre sport-only 88 écritures, aucun Auth/profil/nutrition/planning.
- Échec visuel initial des URL relatives corrigé par URL absolue strictement http://127.0.0.1:5180. QA a exécuté le vrai extracteur ProgramView : 80/80 photos acceptées pour 24 exercices et deux sexes, chemins conformes au manifeste.
- Root a inspecté les planches-contact homme/femme des 24 références : correspondance visuelle des mouvements vérifiée. 80/80 fichiers HTTP200 avec content-type image sur le serveur local.
- Import sport-only terminé code0, 88 documents, aucun redémarrage nécessaire : photos copiées dans snapshot local existant.
- Navigateur : programme Lucas Haut/Bas 4 séances, quatre sections visibles, 10/10 images chargées (complete et naturalWidth positifs), estimation 41min40. Capture programme-illustre.jpg.
- Historique Lucas semaine3 : 12/16 séances et résultats des dix exercices, deltas poids/répétitions/durées présents. Comparateur affiche les nouvelles références, le bonus et les étirements ; capture comparateur-v3.jpg.
- Empreintes NutritionAssessmentEditor/Login/firebaseConfig inchangées. Aucun fichier applicatif modifié par cette mission.
- Limites : images fixes, pas de vidéos ajoutées ; 81,35 Mo de médias originaux en staging local, pas de benchmark réseau mobile. Contrôle navigateur représentatif Lucas, couverture données sur les six clients. Aucune certification de déploiement.

## D4 — Import catalogue (2 décembre)

Import initial 642 définitions, 897 fichiers image, 573 exercices illustrables. Contrôles de sécurité indépendants PASS : destination émulateur fixe, sanitation, chemins/types/hashes médias, rejets adverses. Les 170 documents hors catalogue sont strictement inchangés avant/après, SHA256 3e46d611723eade51c9c2414d021e3b051d07ed5302f3b5124debdbf16579fb7 ; comparaison indépendante QA identique.

Première recette navigateur FAIL fonctionnel : recherche Squat retrouve les nouvelles définitions, mais ExerciseCard ne reconnaît que les clés depart/arrivee, pas primary. Correction en cours des clés sur preuve du catalogue source, sans modification de l’application ni invention de phase. Ne pas considérer les fichiers téléchargés comme preuve d’affichage.

### D4 — Correction et recette finale

Clés de phase corrigées sur correspondance avec les médias source, 1145 associations prouvées. Une image homme C175 ambiguë retirée, image femme valide conservée avec fallback existant. SHA manifeste final 888e0c076ebd3a9f1c6eb38b6d8be8167f5e8da8e56b62230944a2dcd6111f0a. Réimport local exit 0. Total émulateur : 643 documents (642 importés + 1 existant conservé). 573 des exercices importés illustrés, 69 sans source image valide.

Recette navigateur réelle : recherche « Hack Squat » retrouve trois variantes illustrées ; fiche détaillée ouverte, photo de départ chargée (largeur naturelle 1024 px), consignes présentes. Fermeture puis réinitialisation de la recherche. Échantillon banque : 18 images chargées, zéro cassée. Captures /tmp/byl-bank-catalogue-detail.png et /tmp/byl-bank-catalogue-final.png.

Empreinte finale hors catalogue : 170 documents, SHA256 identique 3e46d611723eade51c9c2414d021e3b051d07ed5302f3b5124debdbf16579fb7. Preuves avant/après /private/tmp/byl-demo-before-catalogue.json et /private/tmp/byl-demo-after-catalogue-final.json.

Tests ciblés : node --check scripts ; node scripts/testCoachVideoDemoCatalogue.cjs --stage=/Users/tommarie/Projects/BYL-project/demo-catalogue.local. Garde-fous et consommateur réel ExerciseCard vérifiés. Aucune modification frontend, build non requis. Redémarrage complet non effectué afin de préserver les données actives ; branche de restauration hors ligne du runner revue indépendamment. Aucun déploiement, aucun email.

Verdict final logo_qa : PASS ciblé. Empreintes avant/final comparées byte à byte, captures inspectées indépendamment, tests du consommateur réel et intégrité des médias confirmés. Limites ci-dessus conservées.

## D5 — Génération automatique réelle — PASS ciblé (2 décembre)

Cause : le runner de démonstration ne montait pas le routeur de génération. Le vrai routeur programmes est désormais monté après les lectures coach, avec ses contrôles auth, autorisations et quotas. Les quatre catalogues JSON nécessaires au moteur sont copiés dans le snapshot. Aucun changement métier de production.

Tests développeur : syntaxe, tests de reprise (fichiers absents/corrompus, symlinks, mauvais projet), test:sport-engine 9936 combinaisons et contrôles durées/langues PASS. Revue indépendante logo_qa PASS.

Préservation : export Auth+Firestore avant arrêt, vérification du checkpoint avant reprise sans seed ni import catalogue. QA a comparé les exports : aucun ancien enregistrement Firestore modifié ou supprimé ; un marqueur messagingRevocations ajouté à la reconnexion explique 813→814 documents. Les 13 comptes et leurs identités, hashes de mots de passe et claims sont préservés. Import Auth réinitialise les dates de validité : rechargement du navigateur nécessaire.

Recette navigateur root : questionnaire Homme, Intermédiaire, Prise de masse, trois séances de 60 min, salle complète, aucune douleur. Création réussie, programme conservé après rechargement. Trois séances ouvertes (10/9/10 exercices), quatre sections chacune. Sur séance1, 9 images présentes et toutes chargées ; le dixième exercice est sans image valide dans le catalogue source (limite D4). Lecteur séance3 ouvert avec photo, consignes et paramètres. Programme laissé ouvert. POST génération sans authentification : 401. Refus403 pour autre client et exécution complète d’une séance non testés. Pas de certification exhaustive de tous les parcours.

Sauvegarde finale locale : demo-state.local/d5-final, vérifiée, 13 comptes, inventaire SHA256 7a23b37804ae758b9f6322bbe671b28aa89e9be4da0b94067ed1ace1b73ff853. Données fictives uniquement, aucun email, paiement ou déploiement.

## D6 — Diagnostic calendrier (2 décembre)

Signalement utilisateur : calendrier non fonctionnel, action exacte à préciser. Aucun changement de code. Recette root sur démo locale : calendrier chargé au défilement, séances existantes visibles ; ajout d’une séance fictive Léa Moreau le 3 décembre à 17h, sans email, toast de succès et événement visible ; modification vers17h30 réussie, reflétée dans calendrier et séances à venir. Rendez-vous de démonstration conservé. Pas de suppression ni de redémarrage.

Diagnostic architecte lecture seule : Connecter le calendrier utilise ensureCoachCalendarSubscription via Firebase Functions europe-west1 ; la démo émule Auth et Firestore mais pas Functions. Cette intégration externe n’est pas opérationnelle dans la démo, indépendamment de l’ajout/modification locaux testés. Pas d’activation ni de contournement des accès. Clarification demandée à l’utilisateur pour identifier son action exacte ; ne pas annoncer une correction du problème signalé.

## D7 — Espace client, recette initiale

Compte existant Léa connecté par login standard, rôle particulier et lien client inchangés. Programme illustré : trois séances, dix images sur dix chargées pour Full body A, progression9/12 (75%). Statistiques : quatre points de poids accessibles.

Fixture D7 appliquée après GO QA : quatre créations (bilan dédié partagé et trois journaux), deux champs de chaque profil fusionnés. Empreinte hors scope avant/après832documents strictement identique f1cab27f4f0b00fb788fbe7a4b0383f32a7f5f639b93a7373c7e86111fa2ea49, comparée indépendamment QA. Aucun historique, mesure, programme ou compteAuth modifié.

UI : suivi nutrition,1959kcal, menu sept jours et journal. Aujourd’hui418kcal/1959 et petit-déjeuner4/4 ; veille1959/1959 et repas cochés. Corrections d’unités menu en cours ; journal affiche déjà g/ml. Pas de nouvelle validation de séance, connexion calendrier externe non testée et reste indisponible (D6).

### Clôture D7 — 2 décembre 2026
- Patch unités appliqué : 112 entrées, seul `clientShare.snapshot.menuDays` modifié après assertion du bilan entier. Recette réelle : 68,2 g / 208 g et ml visibles.
- QA indépendant logo_qa : PASS ciblé fixtures/tests/préservation ; pas de certification de fiabilité globale.
- Retour nutrition → accueil confirmé par root : Léa, progression 75 %, 9/12, 3 événements, journal 418/1959 kcal. Capture locale `/private/tmp/byl-d7-client-final.png`.
- Réserve : timeout API my-followups dans un onglet supplémentaire ; cet échec masque le sport jusqu’à un nouveau chargement. Architecte : endpoints locaux répondent en moins de 2 ms au contrôle, pas de preuve de perte de données. Doublon fermé ; onglet final fonctionnel. Pas de correction runtime dans ce lot fixture.
- Export Auth+Firestore `demo-state.local/d7-final` : vérifié, 13 comptes, SHA b7f2942f371a73c8759da46a2868def7d34fb0f1e2e8a75443e062c10bd12e53.
- Aucun push, déploiement, email ni mutation de production.

### D8 — Conversation Léa / Alexandre
QA script : GO après revue et tests VM dry-run 0 écriture, apply 8 créations, conversation existante refusée. Apply réel exit0 : 1 conversation + 7 messages. Hors périmètre : 840 documents, empreinte avant/après identique 334d380c13155f73d119ef019e24b21535e1b46073b8e08df7e42aae29fcf7fc. UI root : Alexandre Martin, 7 messages visibles de 09:15 à 09:33, champ de réponse disponible. Aucun email réel. Export d8-final créé.

### D9 — recette club
- TestClubVideoDemo exécuté par développeur et QA indépendant : PASS. Guard exact, références isolées, programmes illustrés, calcul nutrition, schémas planning/messagerie, refus collisions/états partiels, relance préserve les éditions.
- Apply306documents/16comptes exit0 ; patch ciblé14documents ensuite pour progression75% et titre Mobilité et respiration. Fingerprint final c2ec00c1aa6f44ec85b45fd473a97dda6163da3715996d6dea1065310a89ddf7.
- 848documents préexistants inchangés par comparaison individuelle. Auth13→29 : seul lastRefreshAt de Léa varie (session navigateur), identités/mots de passe/claims inchangés.
- QA API réel : summary200 3pros/12clients/16programmes/2bilans/28RDV ; directory15contacts ; 6threads/24messages200 ; calendar-period19RDV du1au9déc ; Léa refus403 sursummary,directory,threadclient11.
- UI root : propriétaire connecté ; équipe/référents ; listeclients75% ; ficheglobaleInès75%6/8 ; programme8photos chargées et4sections ; bilancomplet ; conversation4messages ; dashboarddesktop etmobile390×844. Captures /private/tmp/byl-d9-dashboard-desktop.png, byl-d9-dashboard-mobile.png, byl-d9-messaging.png.
- Limites : pascertificationintégraleapp ni testsdestructifs ; paiements/emailsréels/agendaexternes/Storageexclus. Onglet supplémentaire lent aprèschangementcompte ; doublonfermé, ongletexistantfonctionnel etconservé. Aucun redémarrage, push ou déploiement.
- Verdict final indépendant D9 : PASS ciblé, transmis par logo_qa après inspection des captures ordinateur, mobile et messagerie et des contrôles API ci-dessus. Designer club_demo_design : ACCORD sans blocage. Réserve visuelle mineure : le bouton flottant couvre légèrement une zone de carte sur mobile, sans masquer le libellé ni le chiffre ; aucune refonte ajoutée à ce lot de données.
- Sauvegarde finale locale d9-final vérifiée : 29 comptes, empreinte 2719b3d35f85ddc70e1709e671fc2d23738f1ed7fd1202d0a3ed9258ba60262a. Espace club ouvert pour validation utilisateur et enregistrement vidéo.

### D10 — gestion des participants
- API locale annuaire : HTTP 200, 12 clients, 26 ms. Ajout Thomas via navigateur et réouverture : 5/10 persisté.
- Correction ciblée : inscrits d'abord ; liste à défilement unique ; réglages après participants ; pas de rechargement au focus pendant édition ; requêtes concurrentes dédupliquées ; nettoyage des listes au changement de contexte.
- ESLint fichiers ciblés PASS ; node scripts/testClubGroupClass.cjs PASS.
- QA logo_qa indépendant : PASS ciblé code et tests. Exécution du bloc effet réel : charge une fois le modal, ignore réponse obsolète, termine chargement en erreur, déduplique focus/timer, vide ancien contexte. Capacité et FIFO testés. Aucun contrat serveur/permission modifié. Annuaire volumineux non testé.
- Recette finale navigateur : les 12 clients apparaissent, inscrits triés en premier ; retrait Thomas, sauvegarde puis réouverture retourne 4/10. Aucun email envoyé. État de réservation initial restauré. Version corrigée copiée dans le snapshot local actif sans redémarrage ni réinitialisation des comptes.

### D11 — offres, packs et priorités du club
- Trois offres à paiement unique et trois nouveaux dossiers ajoutés ; 27 documents créés, aucun compte Auth supplémentaire. Application locale seulement.
- Tests testClubVideoOffersDemo.cjs, testCoachVideoDemoBillingGuard.cjs et syntaxe runtime : PASS. QA indépendant : garde environnement, refus collisions, idempotence et schémas validés.
- QA API réel : catalogue 3 offres, 2 règlements à vérifier, summary 15 clients ; dossiers/packs/contrats accessibles au propriétaire ; 5 routes refusées403 à un client extérieur. Relance email non explicitement désactivée et Stripe refusés503 sans modification de contrat.
- Recette UI root : 8 priorités (3 sans programme, 2 nutrition à finaliser, 1 référent, 2 règlements). Catalogue et modal attribution ouverts ; dossier administratif, pack 10/10 et fiche globale accessibles ; bilan prérempli ouvert. Aucune priorité consommée par la recette. Le bilan reste un dossier à compléter ; certains champs optionnels ne sont pas renseignés.
- Conservation indépendante : exports d11-runtime et d11-applied comparés en lecture seule. Zéro suppression, 28 ajouts =27 D11 + révocation de messagerie liée à la reconnexion. Programmes, cours et bilans préexistants identiques octet par octet. Deux profils démo diffèrent uniquement sur settings ; origine exacte non confirmée, aucune égalité intégrale revendiquée sur ces réglages.
- Sauvegarde d11-final vérifiée : 29 comptes, SHA256 0abc97f19536d90659c30bc4faee08d11101afe2b1c5a0e7a564b816cee46c87. Serveur local conservé et tableau de bord ouvert.
- Verdict : PASS ciblé fixtures/API et parcours consultés. Pas de paiement, email, push ou déploiement réel ; pas de certification exhaustive de l’application.

### D12 — calendrier des packs entamés, 3 décembre2026
- Root : testClubVideoPackCalendar.cjs PASS ; node --check et git diff --check PASS ; dryrun réel13docs puis apply13creates exit0.
- QA logo_qa indépendant : GO avant apply, tests mauvaisenvironnement/collision/dryrun/idempotence/étatpartiel PASS. Recette API réelle /private/tmp/byl-d12-api-qa.cjs PASS : deux packs chacun1utilisée/9restantes/2réservées/7disponibles, historique1 et uncovered0, six événements3sport+3group, outsider403. Aucun POST métier QA.
- Conservation root :1182documentspréexistants comparés par hash avant/après, zéro modification/suppression ;13ajouts exactement. Empreintes /private/tmp/byl-d12-before.json.paths et byl-d12-after.json.paths.
- UI : calendrier montre séances2décvalidées et3décàvenir ; cours3déc19h affiche Bastien9/10 restantes ; fiche MarionOffresetpacks9/10restantes,2réservées,7disponibles. Aucun enregistrement UI effectué. Septdéc vérifié parAPI (hors semaine UI affichée).
- Backup d12-final créé. Pas de modificationapp/paiement/pack/Auth, aucun email/push/déploiement. Dates fixes pour tournage ; les collectifs évoluent naturellement avec leur date et présence.

### D13 — affichage pack individuel dans rendez-vous
- Développeur5fichiers, revue indépendante logo_qa PASS. Tests helper/contextcancel/timeout20s/403/filtreParis/zero/whitelistfinancière/7langues : node scripts/testClubAppointmentPacks.mjs PASS root etQA ; lint ciblé PASS développeur.
- Root npx vite build --outDir /private/tmp/byl-d13-build : PASS (avertissement chunks>500kB, aucune erreur). Budget/SEO buildcomplet nonrelancés.
- Source copiée au snapshot démo après vérification hashesavant identiques. Aucun redémarrage ni mutation donnée.
- UI réelle823x775 : Marion3déc18h affiche nompack9/10,2réservées7disponibles souscartouchetitre ; capture examinée lisiblemodeclair. Fermeture puis Alice affiche horspack sans donnéesMarion ; réouvertureMarion9/10/2/7 correcte. DialogueMarion laisséouvert. Aucun saveUI.
- Mode sombre nonrecetté visuellement dans ce lot ; tokenssurfaces/textesexistantsréutilisés. Routecoachindividuel nonexposée actuellement, supporthelperseulement. Adminpreviewencartmasqué conformepermissionsserveur. Pasdemutationpaiement/session/permissions, paspush/déploiement.

### D14 — résumé survol des packs
- Unique fichier ClubCalendarEventPreview.jsx : solde des packs individuels/nutrition préchargés, strict clientId, helperD13 filtre type/validitéParis. Aucun nouvelappelréseau ; renducollectif et handlerssurvol/focus inchangés.
- QAlogo_qa indépendant : ACCORDconception puisPASSdiff ; testClubAppointmentPacks.mjs rerunPASS. Root testshelper+eslintpreview+gitdiffcheckPASS.
- Snapshotdémo copié après hashavantassert. Recette réelle focusclavier sansclic sur coachingMarion : tooltip affiche nompack9/10restantes,2réservées7disponibles. Capture823x775modeclair examinée lisible. Survolpointeur nonémulé directement (APIhover nonexposée), mêmecontenu ethandlersurvolpréexistant préservés. Pasdenouvellecompilationcomplète pour cetajout JSXisolé aprèsbuildD13PASS.

### D15 — validation
PASS revue indépendante logo_qa : lien accessible, propriétaire même club, exclusion coach/admin, client encodé, onglet 3 whitelist, clé réactive, vue globale prioritaire. ESLint des trois fichiers PASS ; node scripts/testClubAppointmentPacks.mjs PASS root et QA (régression D13). Navigateur local : clic rendez-vous → lien pack → bon client, Offres et packs sélectionné ; 9/10, 2 réservées, 7 disponibles. Historique déplié : séance passée visible. Attribuer un pack ouvre le formulaire avec offres ; fermé sans attribution ni écriture. Trois fichiers synchronisés après comparaison des empreintes. Aucun déploiement. Build global et matrice des rôles en navigateur non relancés pour ce changement ciblé ; permissions contrôlées par revue.
