# Décisions v1

D1 — Copie temporaire réelle de BYL, port 5180, Firebase `demo-byl-video`, nouveaux ports loopback 8186/9196. Ne pas toucher aux serveurs existants 5173/5174. Architecte : accord ; QA : accord sous conditions d'isolation effective avant toute interaction.

D2 — Douze clients, coach Alexandre Martin, quatre programmes structurés, six bilans nutrition, planning et historique relatifs à la date courante. Identités synthétiques, adresses example.test. Sans mention « fictif » dans les libellés de l'application conformément à la demande. Développeur : proposition acceptée.

D3 — Pas d'emails, Stripe, Storage externe ou copie de credentials. Configuration Firebase remplacée uniquement dans la copie ; CSP locale ; routes indisponibles explicitement refusées, jamais faux succès. Seed limité à ses identifiants, vérification projet et émulateurs avant écriture ; simulation par défaut.

D4 — Aucun média d'exercice réel disponible dans le dépôt : exercices textuels complets, pas de fausse promesse de vidéos. Aucun changement du design ou des fichiers applicatifs du projet.

## Complément v2 — programmes et résultats détaillés

Demande utilisateur : exercices dans les programmes assignés, résultats détaillés des séances et comparateur exploitable. Référence HEAD inchangée ; empreinte du seed avant complément : 2a320d9447278afa2e6bea79f1c5217fc6308e2903e202bbed175bfd2a022af9.

D5 — Aligner id/programId/programmeId du programme assigné sur video-plan ; conserver le lien au modèle dans les champs source appropriés. Les programmes contiennent déjà des exercices, mais l'identifiant divergent et les historiques dépourvus de snapshots ne permettent pas tous les parcours attendus.

D6 — Trois passages de chaque séance, valeurs par série et snapshots dans le format du vrai SessionPlayer, compatibles avec SessionComparator et cycleSessionComparison. Chronologie cohérente sur trois semaines, progression plausible, charges nulles au poids du corps et durées cardio. Aucun appel de génération externe nécessaire : enrichissement déterministe des programmes existants.

Développeur : proposition validée. QA : ACCORD explicite avec tests des véritables consommateurs, cohérence temporelle et isolation locale obligatoire. Root : GO v2. Propriétaire du seed : builder_dev ; QA indépendant en lecture seule ; root vérifie dans le navigateur. Aucun changement applicatif.

## D7 — V3 programmes complets illustrés (1 décembre 2026)

Demande : exercices réels de bibliothèque, photos correspondantes, échauffement/corps/bonus/retour au calme et résultats progressifs. Sources identifiées : catalogues racine training.json, warmup.json, cooldown.json, ergometre.json utilisés par la génération automatique ; dossiers images utilisateur dans Téléchargements. Pas besoin d’accès production.

Accords : développeur propose environ 25 références réelles ; architecte valide staging local sans élargir CSP ; QA donne ACCORD SOUS CONDITIONS puis accord explicite aux sources locales. Objection critique QA : exercises non vide masque les sections dans le comparateur. Résolution : useSections true, quatre tableaux et aucun tableau plat non vide ; snapshots indices globaux et indices locaux de section. Médias copiés par manifeste allowlist, chemins réels confinés, pairing nom/image contrôlé, aucun accès arbitraire à Téléchargements.

Propriétaires : builder_dev seed seul ; audit_architect préparation médias et runner ; QA indépendant contrôle réel avant réimport ; root registres et intégration navigateur. Import sport-only préserve nutrition/profils/planning. Aucune modification applicative ni production.

Référence : HEAD b5fb01e7e7e2702e94ab4a36cf0c9a576d2e9e88 branche codex/firebase-performance-audit, modifications utilisateur préservées. SHA256 seed avant V3 0c29ddfb456eaee424faa440870f05c11a4905c708cde7a38327fd102f19289f ; runner 0cb090e227f1052552c0b8d2ee6b270d69dffcc9a10396087abc10890fc3878d.

### D7 compléments après recette

- Échauffement révisé : machine 5 minutes puis mobilité 1 minute, ciblé haut/bas/reprise.
- Objection root : HOME du runner est isolé ; seed ne doit pas relire Downloads. Corrigé : seed consomme le manifeste préparé, seul le script de préparation lit les dossiers source. QA retest HOME isolé PASS.
- Échec visuel détecté : ProgramView filtre les médias aux URL HTTP ; les chemins relatifs étaient ignorés. Correction limitée au seed : origine fixe http://127.0.0.1:5180, CSP inchangée, pas de modification applicative.
- Médias copiés dans le snapshot local déjà ouvert, sans redémarrage ni réinitialisation de la nutrition.

## D8 — décisions sport du Copilote

Demande : montrer aussi le sport dans la démo. Revue ciblée données, pas de modification applicative. Référence seed avant D8 SHA256 f56520bac8477bb7671c5b009ec0b7495a328417f7710ea548e47d82384e5796, HEAD/branche inchangés.

Développeur, QA et root constatent que difficultyNotes est forcé vide par le dashboard ; pas de faux retour douleur inopérant. Les cycles terminés ont un score56 inférieur aux six nutrition72, donc masqués par le top6. Choix : nouveau rendez-vous sport manqué (score96), nouvelle séance réellement partielle en_cours de Léa >24h (score74). L’ordre existant doit montrer deux sport et quatre nutrition, sans effacer les autres décisions.

QA accord sous conditions : --copilot-only strictement les deux nouveaux IDs, aucun Auth, préserver 54 validées/nutrition/programmes/photos/planning existant ; propriétaire coach démo, chronologie cohérente, snapshots partiels réellement bornés et pourcentage cohérent. Root valide. Développeur propriétaire seed uniquement ; QA indépendant contrôle avant import ; root registres/navigateur.

D8 ajustement chronologie : les essais utilisateur ont ajouté une validation récente à Léa. La séance partielle est donc attribuée à Nathan (video-client-04), sans modifier les essais. Lecture ciblée émulateur : dernière validation Nathan et Camille le 26/11 ; partielle Nathan le 29/11 cohérente.

### D8 arbitrage après contrôle navigateur

La première recette navigateur montre seulement Camille. Diagnostic développeur confirmé : le filtre completedEvents/coachVisibleSessionKeys retire les séances partielles avant le radar. Le test radar isolé était insuffisant ; le QA retire son GO fonctionnel initial. Aucun contournement par une fausse validation, aucune modification applicative. Choix final : deux rendez-vous sport manqués, Camille (Endurance régulière) et Nathan (Bouger en confiance), avec leurs vrais programmes de démonstration. Six décisions nutrition conservées. La file finale ajoute les nutrition au radar : elle doit contenir huit cartes, et non six. Le document partiel créé uniquement lors de D8 sera nettoyé dans l’émulateur, sans toucher aux historiques préexistants. QA donne son accord de principe et contrôle la nouvelle allowlist avant import.

D4 — Catalogue complet (2 décembre). Correction isolée des données de démonstration : reprendre catalogue actuel et images locales dans les quatre collections exercice, sans clients/Auth/programmes/séances. Pas de redémarrage ni seed global. QA accord sous conditions : garde projet demo-byl-video/127.0.0.1:8186 avant SDK, dry-run, champs exercices autorisés, médias sûrs, empreintes avant/après des données hors catalogue. Développeur enquête sources ; GO après proposition précise.

D4.1 — JSON locaux anciens et placeholders : lecture seule du catalogue source courant autorisée dans les quatre collections exercice, à l’exclusion de profils et données client. QA accord sous conditions : whitelist champs, aucun secret/log de token, médias des seules origines HTTPS observées et redirections contrôlées, taille/type/hash ; séparation explicite lecture source / écriture émulateur fixe. Conserver IDs existants pour programmes et empreintes hors catalogue.

D4.2 — Collision source T384 entre deux exercices : conserver T384 pour Crunch machine unilatéral et attribuer un alias déterministe demo-T384-hash au Gainage abdominal lesté, y compris data.id. Aucun des 170 documents hors catalogue ne référence T384 (contrôle émulateur). QA accord ciblé. Source jamais modifiée.

D4.3 — Persistance locale : garder le catalogue et médias sous demo-catalogue.local dans le dépôt (ignoré via *.local), puis réutiliser ce snapshot hors ligne au prochain lancement du runner, après le seed de départ. Le processus actif ne sera pas redémarré. Développeur autorisé runner/importeur ; QA revue ciblée du complément. Aucun accès production au lancement.

D4.4 — Conserver les photos locales existantes départ/arrivée des exercices déjà préparés, seulement après validation des fichiers et URLs de la démo ; métadonnées remplacées par le catalogue courant. Nouveaux exercices : images principales disponibles homme/femme, pas de vidéos lourdes importées. Ne pas inventer une phase si la source ne la renseigne pas. QA revue ciblée avant apply.

D4.5 — Correction après recette : primary non reconnu par ExerciseCard. Récupérer la vraie clé depart/arrivee du média source courant et prouver le lien avec le fichier local par hash MD5 (HEAD média/source), puis réimporter uniquement le catalogue. Même périmètre et garde-fous, pas de modification frontend.

D5 v1 — Démo fonctionnelle / génération automatique (2 décembre). Cause confirmée par développeur/architecte : router programs absent, route POST /api/programs/generate tombe sur503demo-route-unavailable. Activer le vrai router après coachProgramRead, copier explicitement les quatre JSON de tags utilisés par l’algorithme local. Conserver auth, autorisations, quotas et isolation réseau. Aucun mock de succès.

Revue croisée : architecte recommande export Auth+Firestore vérifié avant arrêt du cluster supervisé emulators:exec ; développeur et QA accord sous conditions. Relancer en mode reprise sur le snapshot existant, sans seed ni réimport du catalogue, avec import d’un export valide (échec fermé si absent/corrompu). Comparer empreintes des documents/comptes avant/après, puis tester création3séances/4sections/photos/enregistrement/ouverture. Les changements attendus du test seront distincts de la conservation initiale.

GO développement runner/support/tests démo uniquement (logo_pdf). Root export/activation/UI/docs. Architecte lecture seule et QA indépendant. Pas de modification des règles ou métier production, ni mails/paiements réels. Revue ciblée de correction configuration ; pas de décision graphique à modifier.

## D7 v1 — Enrichissement client ciblé

Décision : réutiliser Auth video-account-01 et client01 Léa, préserver les programmes, neuf historiques et quatre mesures. Deux merges uniquement hasNutrition et union des modules sport/nutrition, sans changement de rôle ou identité. Créer un bilan dédié à identité et mensurations de Léa, besoins calculés avec le moteur existant, ration/menu sept jours, partage enabled et sections summary/ration/menu ; créer trois journaux alimentaires avec totaux réels. Écritures create-only et idempotentes, noAuth/noNotify, garde projet et ports exacts, assert liens client/compte/coach avant écriture. Dry-run par défaut, allowlist bornée, preuve préservation hors scope. Aucun événement terminé inventé pour remplir les compteurs récents.

Avis : développeur propose ce lot minimal ; root ACCORD ; QA revue croisée ACCORD SOUS CONDITIONS ci-dessus, aucune objection bloquante conception. Développement autorisé uniquement scripts dédiés ; application réelle après tests et GO QA. Pas de modification frontend, backend, règles, runner ou accès production.


D8 v1 : conversation canonique video-client-01__video-coach ; 7 messages texte. Transaction create-only, refuse tout parent/message existant. Identités et rôles vérifiés, garde projet et ports exacts. Hash hors conversation avant/après. Aucun email, Auth, permission ou donnée réelle.


D9 statut : conception en cours, aucune écriture de seed autorisée. Référence HEAD b5fb01e7e7e2702e94ab4a36cf0c9a576d2e9e88, branche codex/firebase-performance-audit, modifications existantes conservées. Données exclusivement émulateurs demo-byl-video, port8186/9196 et web5180. Aucun changement de règles Firebase ni contournement de permissions.

### D9 v1 — décision de réalisation
Accords architecte, développeur, designer et QA reçus, revue croisée acceptée. Nouveau club Atelier Mouvement ; 1 propriétaire, 3 pros, 12 clients, tous namespace video-club-*. 4 templates illustrés et 12 programmes affectés, 99 historiques, 48 mesures, 2 bilans nutrition, 24 rendez-vous individuels et 4 collectifs, 6 conversations club de 4 messages, objectifs mensuels. Client11 fil conducteur sport/nutrition/conversation. Dates visibles semaine courante avec passé et avenir.
Droits techniques club selon contrats réels ; aucun contrat d’abonnement, facture, impayé ni pack. Blocage des paiements conservé. Pas d’upload Storage, email ou connexion calendrier externe. Aucun contournement de permissions ni modification UI.
Seed validé entièrement avant Auth ; collisions contrôlées ; nouvelles données create-only et transaction Firestore unique <500 opérations. Auth nouveaux comptes uniquement, jamais reset ni modification anciens. Préservation par empreinte Firestore et Auth avant/après. Scripts bornés exact demo-byl-video/8186/9196. Recette propriétaire routes et photos, planning et conversations, isolation Léa hors club, desktop/mobile.
Version référence HEAD b5fb01e7 avec arbre sale préservé. Empreintes avant : runner9817d6a0a9a9482dd8c0db54c8c563af46936ab620c50a7bb18c57de7f40a1ff, seedcoach e14fdd478263fc017291b87a12b868530df1d6bf990566b42a30a55449d3ea90 ; nouveaux scripts absents. Seuls prepareClubVideoDemo.cjs/testClubVideoDemo.cjs attribués au développeur. Root possède tous documents communs. QA indépendante avant application.

D9 v1.1 revue ciblée : liste club lit completionPercent dénormalisé absent, alors que fiche globale calcule75% correctement. Autorisé après QA : calculer ce champ pour12nouveauxclients depuis historiques validés/totalprévu, renommer cours18h en Mobilité et respiration, actualiser seulfingerprint du manifeste interne. Transactionbornée14docsD9 avecassertionsétatavant. Aucunanciencompte/programme/historique changé.

### D10 — participants des cours, correction ciblée
API annuaire observée : 200, 12 clients, 26 ms. Ajout Thomas au cours Mobilité testé par UI puis réouverture : 5/10 persisté. Défaut principal de lisibilité : deux zones de défilement et rafraîchissement focus masquant la liste. Correction isolée, pas de refonte : inscrits présentés en premier, un seul défilement de dialogue, participants avant les réglages du cours ; dédupliquer les rafraîchissements et conserver la liste uniquement dans le même contexte autorisé. Aucun contrat serveur/permissions/paiement changé. QA logo_qa consulté : accord sous conditions isolation stricte, erreurs finies, PATCH expectedReservations conservé. Recette : ajout/retrait, réouverture, 12 clients, tests club et revue indépendante.

### D11 v1 — validation du lot offres/priorités
Accords architecture/développeur/QA sur contrats et garde ; designer ACCORD SOUS CONDITIONS sur scénarios. Conditions retenues : trois offres ponctuelles (coaching10séances390€, collectif10séances150€, bilan1séance75€), frequency once, aucune récurrence. Échéances aujourd'hui : payé390€, partiel50/150€, pending75€, aucun retard ni état impayé. Trois nouveaux dossiers offline (aucunAuth), sans programme ; deux bilans brouillons nonvalidés/nonpartagés ; un référent explicitement vide. Trois packs miroirs et historiques via helpers réels. Application create-only avec manifeste ; aucun document antérieur modifié.
Runner root : garde existante conservée, exceptions exactes GET /clubs/payment-dues et POST /clubs/client-administration/:clientId/payment-checks/:dueId ; unpaid exige sendReminder===false avant handler, sinon503 sans effet. Réseau externe/SMTP/Stripe restent bloqués ; règles et contrôle propriétaire inchangés. Tester régression garde, API owner/outsider, paiements et priorités UI, empreintes avant/après. Redémarrage local seulement depuis export vérifié, jamais seed initial.

### D12 — calendrier et packs entamés
D12 v1 : revue ciblée pour fixture additive isolée, pas de changement architectural/UI. QA accord sous conditions intégré : packs D11 Marion(individual)/Bastien(group) inchangés début2décembre, 1séance passée +2futures chacun ; compteurs dérivés métier, aucun compteur stocké. Create-only transaction manifeste, collisions refusées, environnement exact local. Miroirs sessions/calendarEvents individuels conformes D9 ; collectif participant unique. Critères used1/remaining9/reserved2/available7, accès owner et outsider403, tous documents préexistants inchangés. HEAD b5fb01e7 avec arbre sale préservé ; nouveaux fichiers absents avant travail.

### D13 — packs individuels dans calendrier
D13 v1 : évolution ciblée de présentation, revue ciblée adaptée (pas refonte ni architecture). Encarts compact sous titre ; nom, restant/total, réservé/disponible, aucunprix. Fetch ownerAPIscoped à ouverture uniquement, ignoreanciennesréponses et effacecontexteuidclubclientevent ; paspolling ; fermer/réouvrir actualise après sauvegarde. Filtre type/validitéParis/annulé/supprimé ; épuisé visible. Adminpreview masqué, API réservée propriétaire sansbypass. Groupinchangé. Libellés7langues existants. HEADb5fb01e7 dirtypréservé ; hashesavantDialog e0cedc942dc69c7d413fe7c94f789dc8c6dbb5ea5e7c70ef9ee8ae5e2f14655d ; Dashboard e7edaf1f1094ede8b6b110e29c9f2704f6f7d27327490b14edc74552d09b40c1.

### D14 — résumé survol
D14 v1 proposition : réutiliser clients/packs déjàpréchargés par calendrier (inclut clientIdindividuel), helperappointmentPacks D13, aucunfetchsupplémentaire. Encarts nom+restant+réservé/dispo sousclientName, seulement sport/nutrition, chargement/erreur existants prioritaires. Pasdepack absentinventé, pasaffichagefinancier. Correctifisolé revueciblée. Hashavantpreview dc50098de676663ad858cbbfa3d68203a82803c3fc7452b5da5f3d827aed7b98. Autresmodificationspréservées.

### D15 — accès au pack depuis le rendez-vous
Correction ciblée de navigation, revue QA indépendante (logo_qa) : ACCORD SOUS CONDITIONS. Root réalise trois fichiers, sans API ni mutation supplémentaire. Nom du pack = lien accessible vers le client, onglet Offres et packs. Propriétaire du même club uniquement, ni coach ni admin. tab=packs sélectionne 3, sinon 0 ; clé incluant onglet initial pour changement URL sur même client, navigation manuelle préservée. Vue globale prioritaire. Vérifier ouverture, historique et formulaire sans attribution. HEAD b5fb01e7, branche codex/firebase-performance-audit ; arbre sale préservé. Empreintes avant : ClubAppointmentPacks bcaf2915ad6fa01f247a1c416d130c399b4564cdc920894344fff38e2852daff ; ClubClientAdministration 3e209a9e0c7abe44400223a05b6265f1e42b9514905baa6fd9625bd4320b5bbb ; ClientView 4350dff2f8198bb141714a87b44a52b5c2a4be151edb802a4ceaaba9651647d2. Snapshot local identique avant modification.
