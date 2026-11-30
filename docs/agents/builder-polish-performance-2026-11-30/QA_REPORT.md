# Rapport QA — constructeur, 30 novembre 2026
## Verdict
PASS ciblé implémentation/lifecycle vidéo/finition visuelle. Incident utilisateur de latence2secondes NON REPRODUIT : résolution complète non certifiée.
QA indépendant programs_finish_qa a inspecté les diffs réels et exécuté VideoPlayback, BuilderInteractionCaching, BuilderResponsiveness, BuilderSaveConfirmation. Designer programs_finish_design a inspecté captures360/768/1280 et options mobiles +diff. Root a exécuté les contrôles navigateur sur données synthétiques uniquement.
## Changements
ProgramBuilder : surfaces22px, ombre légère, champs identité44px et statut flexible. Composition et fonctions inchangées.
ExerciseCard : effet lecture stable par source/typecontrôles, callbacksrefs ; util videoPlayback suspend horszonevisible/documentinactif. Preloadmetadata, pasautoplay natif contournantvisibilité. Position conservée, interruptionspolicy/AbortError distinctes erreursmédia. Aucuncomparateur,draft,route,permission,API/cacheFirestore modifié.
## Corrections demandées par QA
1. Lecture visible bloquée par readyState<2 avec preloadmetadata : gate retiré.
2. Sortie/réentrée pendant playpending avorté : reprise bornée parrévisionvisibilité, pasbouclepolicy.
3. Fallback sansIO metadataonly : syncinitial ajouté.
Tests dédiés passés et revérifiés indépendamment. Voir scripts/testVideoPlayback.mjs.
## Mesures
Même previewVite localhost5174, fixture3séancesx12exercices, vidéo synthétique640x360/24fps2secondes, catalogue86cartes dont80vidéos. Pas de données réelles. Chronométrage temporaire clickcapture→double requestAnimationFrame (proxy retouraffichage, pas mesure réseau ni INPcertifié),5clics parcondition.
- Avant,catalogue8cartes sansvidéo : mode remplacement27,28,29,30,31ms ; médiane29.
- Avant,catalogue86cartes sansvidéo :90,94,95,95,109ms ; médiane95.
- Avant,catalogue86cartes/80vidéos :164,182,191,206,260ms ; médiane191.
- Après,catalogue86cartes/80vidéos :126,127,128,131,142ms ; médiane128 (environ33% de moins). Ce résultat court n'est pas un benchmark production.
Avant80vidéos jouaient simultanément. Vérification finale sessionfraîche :80montées,0enlecture àl’extrémité sansvidéo ; retourHome2enlecture auxcoordonnées231/715, autrespausées. Traces réelles video-visibility.json. Modale vidéo observée readyState4/pausedfalse.
Incréments répétés après :55–57ms en séance3, remplacement effectif51ms (unessai), valeursconservées/changementonglets. Le délai2s n'estpasreproduit. Ne pas attribuer toutleproblème àcettecause.
## Preuves et limites navigateur
before-perf.json contient les3conditionsavant identifiéesci-dessus ; after-perf.json condition80vidéosaprès. Captures après desktop/tablet/mobile/mobile-options. DOMscrollWidth=viewport360/768/1280 sansdébordement. Console finale0erreur capturée.
Un ancienongletHMR/viewport a montré un étatvidéo incohérent et une sentinelleinactive : exclu de la recette, remplacé parsessionfraîche et tracesIO corroborées. Les anciennesmesures issues du codeavantnonrechargé ne sontpasrapportéescommeaprès.
Le lecteur modal existant n'exposepas decontrôles : pausemanuelle/seek du modecontrolled couverts par tests utilitaire, pas prétendus validés enUI. Mode sombre/clavier mobile réel, profilageproduction, chiffrementpermissions, écritures de publication réelles, compteurFirestore comparatif nonexécutés. Aucun nouveaufetch/listenerFirebase dansdiff. Pasdecharge serveur testée.
## Commandes exécutées
Root : node scripts/testVideoPlayback.mjs ; testBuilderResponsiveness.mjs ; testBuilderInteractionCaching.mjs ; testBuilderCardioOptions.mjs ; testBuilderPublication.mjs ; testBuilderSaveConfirmation.mjs — PASS.
ESLint fichiers3 :0erreur,1warningpréexistant setActiveWeeksSaving.
npm run build — PASS, budgets tousrespectés.
## Suite
Validation humaine de la finition ; retest du programme réel oùles2secondesétaientobservées si symptômepersiste. Aucunpush/merge/déploiement.
