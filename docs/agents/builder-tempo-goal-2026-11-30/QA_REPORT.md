# QA final — PASS ciblé
## Réalisation
TempoInput4phases aller/pause/retour/pause, secondes etXexplosif, grille2x2, champs44px. Valeurstockée souschaîne Tempo, sets.tempo, seriesDetails.Tempo sansnouveauschéma. Legacypréservé sansédition. Ponts chargement/remplissage/sauvegarde/pruning complétés.
ObjectifSelect :6optionscanoniques réutilisées via programGoals.js (AutoQuestionnaire importidentique), optionlegacyexacte. objectifUI/programmeGoal changent ensembleseulementchoixexplicite.
Bandeauremote supprimé ; actionheader/Modalreprise manuelle. Conflit/échec restentvisiblesdansheader. useProgramDraft etguardsprivés/publicationinchangés. Textes7langues ;6libellésobjectifsconfirmésdanschaquecommon.json.
## Concertation et QA indépendant
Architecte/designer/developer avisréelsavantcode, QAindépendant programs_finish_qa tests/diffs/images. Designer PASS mobile360/desktop1067/dialoguestable, header1280capturéroot.
QA a signalé saisiesincomplètesdécimales ; correction normalisationusable dèsinput et miseàjourTempo synchrone (autresparamètresgardentRAF). Root a corrigé blur automatique potentiellementréécrivantlegacy : blur finalstrictementcosmétique, onChange seulécrit. QA v4 PASS.
## Tests réellement exécutés
- testBuilderTempo : ASTvraiesfonctions global/sets/serialize/reload/pruning,0/3/'3010'/'3-0-1'/'3-0-1-0'/'3-1-X-0'/vide/textelegacy ; helpersdécimales ;copy7langues — PASS.
- testBuilderCardioOptions, testBuilderPublication, testBuilderSaveConfirmation, testBuilderInteractionCaching — PASS.
- ESLint7fichiers :0erreur,1warningpréexistantsetActiveWeeksSaving.
- npm run build :PASS budgetsrespectés (avantdernièrecorrectioncosmétiqueblur, dernièreversionlint+teststempoPASS).
## Navigateur et stockage synthétique
Émulateur demo-byl-performance uniquement, aucune donnée réelle.
1. visual-builder-controls-demo : sélectionForce, saisies .5/2/3./1 puisSave ; RESTconfirme objectif=objectifUI='force',Tempo='0.5-2-3-1'.
2. visual-builder-sets-demo frais : objectifcustom visible exact, set1Aller4. puisSave ; RESTconfirme seriesDetails[0].Tempo='4-1-1-0',set2='2-0-2-0',objectifcustominchangé.
3. Reprisebrouillon : boutonheadervisible, ouverture/fermetureModal vérifiées sansrestaurer. Bandeauabsent. Captures draft-dialog/header-draft.
4. Mobile360 : scrollWidth360,quatrechampslisibles ; desktop1067tempo/header1280. Consolefinaleaucuneerreurcapturée.
## Limites
La synchronisation des programmesclients aprèsSave n'estpasconfirmée dansfixturebackend. Une secondeSave surfixturemodifiée a étérefusée parguardfingerprint, noncontournée ; testpersistanceadvanced réalisé surfixturefraîche. Pasdevalidationpublication/assignationproduction.
Focus/blurlegacy sansédition vérifiéparcode, pasrejoué dansfixturebrowser dédiée. Repriseeffective/conflitserveur nonmutés ; guards inchangés. Claviermobilephysique/modesombre noninspectés ; Xauclaviernumérique dépendappareil.
Moteurdurée existant prendtempoglobal composé, pastempoindividuel par série ; calculinchangé. Aucunpush/merge/déploiement.

## Finition compacte — demande suivante
Quatrechamps alignés, h44, parentminW200 ; libelléscompletsvisuallyhidden+title ; aidecliquableh44 avecPortal (éviteclippingtables), septtraductions. Aucunhandler/persistancechangé. TestBuilderTempo etlintciblé PASS. QAindépendant a demandé44/Portal, corrigés. Capturescompact-desktop1280/mobile360. DOMmobile360scrollWidth360 ; popovergauche29droite309dansviewport360, contenu4phases+secondes/X ; Escapevérifié. Aucune nouvellepublication/donnée.
