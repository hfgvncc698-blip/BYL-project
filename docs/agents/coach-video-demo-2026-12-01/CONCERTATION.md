# Concertation réelle

Architecte : approche Lot8B adaptée à une copie autonome ; avertissement que le serveur 5174 existant n'est pas prouvé isolé ; routes API nutrition à compléter.

Développeur : proposition de dataset cohérent avec identités naturelles et domaines réservés ; absence de médias locaux d'exercices utilisables signalée ; seed reproductible protégé.

QA : accord sous conditions. Objection à réutiliser 5174 sans preuve, résolue par serveur 5180 et nouveaux émulateurs dédiés. Exige observation des destinations réseau, aucun email/paiement, pas de faux succès pour routes absentes, vérification du profil client et de la nutrition.

Root : validation des décisions v1 et transmission explicite aux deux implémenteurs. Architecture et données seules : pas de refonte ni de décision graphique à soumettre au designer.

## Concertation enrichissement sport

Développeur et QA ont retenu des historiques déterministes correspondant aux exercices des programmes existants. Objection QA : des statuts terminés seuls ne nourrissent pas le comparateur ; réponse : snapshots par exercice et série au format réel du lecteur. Objection orchestrateur : réimport complet écraserait nutrition/planning ; réponse : filtre positif sport-only, validé par QA avant import. Aucun changement de code applicatif.

## V3 — catalogue et photos

Développeur a identifié les quatre catalogues racine et les dossiers photos Downloads. QA a soulevé le masquage des sections par exercises ; accord sur suppression du tableau plat et indices global/local. Architecte a retenu un staging copié par allowlist dans la démo, sans exposer Downloads ni élargir le réseau. Root accepte cette approche locale et la composition proposée (échauffement 2, corps musculation 5, bonus 1, retour 2 ; cardio adapté). Les avis sont explicitement transmis entre spécialistes ; D7 autorise les scopes distincts.

D8 revue ciblée : propositions difficulté/cycle rejetées pour sources non chargées ou priorité inférieure. Accord root/dev/QA sur rendez-vous manqué et séance incomplète ; aucune nouvelle logique du Copilote. Conditions consignées D8.

D4 : root constate 25 cartes DOM dans banque, catalogue limité au seed. QA demande import ciblé sans réensemencement, isolation loopback et preuve de préservation des dossiers. Petite correction de fixtures, revue ciblée développeur/QA, sans changement architecture applicative.

D5 : développeur/architecte identifient router absent. Root reproduit questionnaire3étapes puis retour sans programme. Architecte signale risque arrêt émulateurs si killchild ; QA/dev approuvent export/import validé + mode reprise sans seed. Conditions inscrites D5v1, GO code configuration locale.


## D7 — Espace client (2 décembre)

D7 tour ciblé : QA accord sous conditions, compte Auth existant, allowlist bornée, garde projet/ports, nutrition cohérente identité, partage réel sans modifier règles, dry-run par défaut, conservation hors scope. Proposition développeur attendue. Correction isolée de fixtures, aucune refonte ou changement architectural ; pas de designer requis.

## D7 v1 — Enrichissement client ciblé

Décision : réutiliser Auth video-account-01 et client01 Léa, préserver les programmes, neuf historiques et quatre mesures. Deux merges uniquement hasNutrition et union des modules sport/nutrition, sans changement de rôle ou identité. Créer un bilan dédié à identité et mensurations de Léa, besoins calculés avec le moteur existant, ration/menu sept jours, partage enabled et sections summary/ration/menu ; créer trois journaux alimentaires avec totaux réels. Écritures create-only et idempotentes, noAuth/noNotify, garde projet et ports exacts, assert liens client/compte/coach avant écriture. Dry-run par défaut, allowlist bornée, preuve préservation hors scope. Aucun événement terminé inventé pour remplir les compteurs récents.

Avis : développeur propose ce lot minimal ; root ACCORD ; QA revue croisée ACCORD SOUS CONDITIONS ci-dessus, aucune objection bloquante conception. Développement autorisé uniquement scripts dédiés ; application réelle après tests et GO QA. Pas de modification frontend, backend, règles, runner ou accès production.


D8 : QA accord sous conditions de destination/identités/schéma/préservation. Root adopte refus intégral si conversation existe (plus strict que fusion), empreinte hors périmètre et transaction create-only. Référence HEAD b5fb01e7e7e2702e94ab4a36cf0c9a576d2e9e88, branche codex/firebase-performance-audit ; arbre sale préservé.


D9 tour1 demandé aux architecte, développeur, QA : propositions indépendantes lecture seule. Pas de refonte UI ; revue parcours à compléter avant décision.

D9 tours1–3 : architecte contrats/tiersclub ; développeur 306 documents estimés, transaction unique et16Auth ; QA namespace neuf etpréservation ; designer filconducteurclient11 etrecetteparcours. Corrections : tierclub etnonpremium, aucunclubIddansusersclients, guardbillingmaintenu. DevetQA acceptent conditionsdesigner etcontrats finaux. Aucunblocage restant pourdéveloppement.

### D11 — propositions et revue croisée
Architecte : nouveaux dossiers et offres/contrats/packs via schémas existants ; helpers installments/billingOptions ; rôle propriétaire inchangé. Développeur : environ25documents nouveaux, zéroAuth, transaction create-only et manifeste idempotent. QA : ACCORD SOUS CONDITIONS, route payment-checks doit rejeter unpaid sans sendReminder===false avant handler ; sauvegarde/reprise, tests préservation et403 obligatoires. Architecte confirme accords croisés avec développeur/QA. Root demande offres one-off uniquement pour préserver préférence sans abonnement récurrent. Designer consulté pour lisibilité des scénarios, sans refonte.

### D12 — calendrier et packs entamés
D12 : QA logo_qa propose séances dans validité réelle du pack (à partir du2déc), miroirs individuels et collectiveAttendance natif, compteurs dérivés, gardes et préservation. Root retient1passée+2futures par pack existant. Alternative nouveauxpacks avec historique plus ancien écartée pour garder le scénario simple. Pas de modification métier ni refonte.

### D13 — packs individuels dans calendrier
D13 QA propose conditions auth/contexte/fermeture/erreurs/filtretypevalidité etpasprix ; développeurACCORD etcomposantcompact/proprehelpertest. RootACCORD ; alternative modifierCoachClubAppointment nongroupécartée car appelant seulementgroup. Pasnouvellepermission ni pagination/polling.

D14 : QAaccordréutilisationpréchargement/strictclientId/type/chargementerreur ; rootimplémenteunfichier ; QArelitdiffetdonnePASS, UIrootconfirmeaperçu.

### D15 — accès au pack depuis le rendez-vous
Correction ciblée de navigation, revue QA indépendante (logo_qa) : ACCORD SOUS CONDITIONS. Root réalise trois fichiers, sans API ni mutation supplémentaire. Nom du pack = lien accessible vers le client, onglet Offres et packs. Propriétaire du même club uniquement, ni coach ni admin. tab=packs sélectionne 3, sinon 0 ; clé incluant onglet initial pour changement URL sur même client, navigation manuelle préservée. Vue globale prioritaire. Vérifier ouverture, historique et formulaire sans attribution. HEAD b5fb01e7, branche codex/firebase-performance-audit ; arbre sale préservé. Empreintes avant : ClubAppointmentPacks bcaf2915ad6fa01f247a1c416d130c399b4564cdc920894344fff38e2852daff ; ClubClientAdministration 3e209a9e0c7abe44400223a05b6265f1e42b9514905baa6fd9625bd4320b5bbb ; ClientView 4350dff2f8198bb141714a87b44a52b5c2a4be151edb802a4ceaaba9651647d2. Snapshot local identique avant modification.

### D15 — validation
PASS revue indépendante logo_qa : lien accessible, propriétaire même club, exclusion coach/admin, client encodé, onglet 3 whitelist, clé réactive, vue globale prioritaire. ESLint des trois fichiers PASS ; node scripts/testClubAppointmentPacks.mjs PASS root et QA (régression D13). Navigateur local : clic rendez-vous → lien pack → bon client, Offres et packs sélectionné ; 9/10, 2 réservées, 7 disponibles. Historique déplié : séance passée visible. Attribuer un pack ouvre le formulaire avec offres ; fermé sans attribution ni écriture. Trois fichiers synchronisés après comparaison des empreintes. Aucun déploiement. Build global et matrice des rôles en navigateur non relancés pour ce changement ciblé ; permissions contrôlées par revue.
