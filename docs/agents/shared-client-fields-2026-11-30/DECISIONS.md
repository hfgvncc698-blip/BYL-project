# D0 — Propositions

Attente accord croisé avant code. Droits, identité liée et collisionemail inchangés. Seulement modifications intentionnelles des huit champs propagées ; zéro/null/vide distincts ; historique non réécrit.

## D1 — Socle et e-mail séparé

Accords explicites QA/architecte/dev/root : sept champs profil traités atomiquement client+utilisateurlié avec comparaison par champ, aucune opération Auth ni email pourprofilseul. Canonical unique backend/utils/sharedClientFields.mjs pur importablefrontend et packagedbackend. Nutrition conserve rawbilan, afficheprofilactuel, seules saisiesutilisateur deviennentdirty ; pasréécritureprofilhistorique/autosave. RemplacergetDocclient parlistenerdirect borné, supprimerlectureusersclientId pourceschamps.

E-mail exclusivement action explicite aprèsprofil7, opérationserveur idempotente et sérialisée parUIDlié : réservationavecCAS, receiptactor/client/expected/target, vérificationAuthavantchangement, finaltransactionclient+users+receipt, échecpartiel503retrypasmensongesuccès. AucunAuthdanscallbacktransaction ni compensationaveugle. GETrecovery autoriséacteur/clientpourreprendreaprèsreload, passecret/tokenstocké, permissionsrevérifiées. QA accordconditionnel protocole ettests ; validationimplémentationindispensable.

Fichierspropriétaires : architecte editor+canonical+tests ; root ClientView/Clients/saveSharedClientFields helper ; dev routesbackend/emailop/tests ; QAlectureseule.

## D2 — Profil personnel et résumé corporel

Découverte : le formulaire personnel écrivait les alias historiques sans mettre à jour les champs canoniques, et le résumé corporel donnait priorité à une ancienne mesure. Architecte et QA ont donné leur accord explicite.

- Développeur : aligner ProfilePageClient avec sept champs différenciés depuis la référence chargée, comparaison par champ en transaction client/utilisateur, aliases synchronisés. Garder le parcours existant de vérification email ; aucun changement de permissions ni création d'identité.
- Root : poids/taille courants prioritaires pour le résumé, présence de clé et effacement explicite respectés. IMC calculé seulement avec valeurs valides. Courbes et mesures historiques inchangées.
- Tests : conflit même champ, champs disjoints, UID utilisateur distinct, zéro et effacement ; QA indépendant obligatoire.

## D3 — Reprise visible de l'e-mail

Objection architecte : l'endpoint de reprise ne suffit pas si l'interface perd l'adresse cible après rechargement. Résolution : une lecture bornée à l'ouverture du formulaire, affichage de la cible en attente, confirmation explicite pour reprendre le même identifiant. Aucun polling ni reprise automatique d'Auth. QA informé.
