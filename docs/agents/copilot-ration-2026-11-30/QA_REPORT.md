# PASS ciblé
QA indépendant diffexact3expressions, aucunhandlers/source/calculchangé. TestsNutritionShare/NutritionDailyLogPASS ; lint0error4warningspréexistants.
Root navigateur : Copilot2colonnes1067, pasoverflow768. Ration page utilisateur consultéelectureseule : catégories sansnoms spécifiques correctement affichées. Aucunedonnéeutilisateur copiée enfixture ou capturemissionnutrition. Quantités inchangées. Fallbacknom si catégoriemanquante. Capturecopilotfictive jointe. Pasmerge/push/déploiement.

## Complément — catégories du journal alimentaire

Correction demandée après recette : la ration affichait les groupes mais le journal conservait les aliments précis. Mapping traduit dérivé de rationByMeal, appliqué seulement aux entrées source plan d’une ration sans menu rédigé, dans journal complet et popup compact. Noms, calculs et données persistées inchangés ; extras et menus gardent leurs noms.

QA indépendant programs_finish_qa : PASS, comparaison aux deux fichiers /tmp/byl-{journal,shared}-group-before.jsx, JournalEditing et DailyLog PASS, ESLint sans anomalie, VPO traduit dans sept langues. Vérification navigateur lecture seule sur /nutrition/journal : déjeuner affiche VPO, Produits céréaliers, Matières grasses, Pain, Produits laitiers, Fruits, Boissons. Aucun repas coché ni enregistré pendant cette observation.

## Préférence finale — VPO uniquement

À la demande explicite de l’utilisateur, seule la catégorie VPO remplace le nom précis. Les autres aliments retrouvent leurs noms dans la ration, le journal et le popup (fromage, pain complet, huile, etc.). Filtre du mapping limité à VPO ; calculs et sauvegardes inchangés. ESLint ciblé et tests NutritionDailyLog/JournalEditing passent. Cette préférence remplace la généralisation des groupes décrite plus haut.

## Dernière demande — rétablissement des catégories pour comparaison

L’utilisateur demande de revoir les intitulés de catégories seuls. Rétablissement du mapping de toutes les catégories dans ration, journal et popup, remplaçant la préférence VPO uniquement ci-dessus. Aliments ajoutés personnellement et menus rédigés préservés. ESLint ciblé et tests NutritionDailyLog/JournalEditing réussis.
