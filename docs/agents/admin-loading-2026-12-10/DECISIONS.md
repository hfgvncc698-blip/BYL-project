# Décisions v1
Correction ciblée ; développement direct root et QA données indépendant conformément aux instructions, sans refonte.
- Identités lues en parallèle ; profil affiché avant programmes et séances. Compteurs et listes indiquent attente.
- loadedProfileId et mounted protègent changement route/résultats tardifs.
- loadUnifiedProfile conserve comptage et sources mais saute historique des séances ; affichage programmes conserve enrichissement.
- Recherche : index recalculé seulement quand données changent ; même ordre, dédoublonnage et limite 12.
- Dashboard : deux agrégations supprimées car collections correspondantes déjà intégralement chargées ; tailles des mêmes snapshots utilisées.
Aucun cache persistant, nouvelle requête, modification permissions/API ni déploiement.
