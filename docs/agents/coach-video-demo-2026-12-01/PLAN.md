# Démonstration vidéo — 1 décembre 2026

Créer un coach et un jeu de données entièrement synthétique, avec noms naturels à l'écran, dans une copie locale de BYL accessible au navigateur. Aucun changement de design ni de logique applicative. Aucun compte réel, email, paiement ou déploiement.

Référence : `b5fb01e7e7e2702e94ab4a36cf0c9a576d2e9e88`, branche `codex/firebase-performance-audit`. Préserver les modifications locales NutritionAssessmentEditor, Login, cinq traductions, helper/test nutrition et rapport de la mission précédente. Worktree pilote existant conservé.

Empreintes initiales SHA256 : NutritionAssessmentEditor `2cd83cb9e8bf4daf82a3e4ea8818498a89a8362a27ea35e71db674694ea1385c`, Login `5d1f6d4db59c318c329ad3a285db4cfcb6674ff2d3f6e8dea2985ad8fdb2fdb0`, firebaseConfig `ba5a9171020a6fe93454ebf9a808f4324ac766c57ab043f8c2a23bef8f02156c`.

Acceptation : compte connecté, tableau de bord peuplé, programmes structurés, six bilans complets, navigation client/programme/nutrition, données conservées au rechargement, isolation vérifiée et QA indépendant.

V3 : reprendre les quatre programmes depuis les catalogues réels, quatre sections remplies par séance, médias locaux correspondants, résultats de trois passages compatibles comparateur. Recette : programmes illustrés visibles et indices des historiques conformes, aucun impact nutrition ni production.

D4 — Objectif complémentaire : banque complète actuelle avec médias dans la démo, par import isolé du catalogue sans modifier clients, programmes, séances ou nutrition. Acceptation : nombre de documents, images locales, recherche navigateur, isolation de l’import et empreintes des données hors catalogue.


## D7 — Espace client (2 décembre)

D7 : préparer un espace client navigable avec données fictives et intitulés naturels. Réutiliser Léa Moreau (compte existant), préserver les programmes, résultats et données des autres comptes. Enrichissement local ciblé après revue QA, recette navigateur et sauvegarde. Aucun changement graphique ou métier de production.


D8 : ajouter uniquement une conversation de présentation entre Léa et Alexandre, émulateur demo-byl-video. Petite fixture isolée : root réalise, QA indépendant revoit. Aucun changement applicatif.


D9 — Espace club : nouvelle structure indépendante riche pour vidéo, comptes coachs et clients fictifs, programmes illustrés, résultats, nutrition, planning individuel/collectif, conversations et activité. Aucun abonnement client, aucun impayé, aucune opération financière externe. Préserver D1–D8 et travail utilisateur. Architecte/dev/QA concertation préalable ; revue parcours designer sans refonte.

## D11 — offres et priorités du club (2 décembre 2026)
Demande : offres, packs et paiements de démonstration ; clients sans programme, bilans à finaliser, référents à clarifier. Préserver les données antérieures. Pas d'abonnement récurrent : packs à paiement unique. Aucune opération financière ou communication externe réelle. HEAD b5fb01e7e7e2702e94ab4a36cf0c9a576d2e9e88, branche codex/firebase-performance-audit, arbre sale inventorié. Sauvegarde d11-before vérifiée : 29 comptes, 1154 documents ; empreinte export49f328cd4d120a52fbcf09d28df1d36667179135180e79602ebdf6a1d7cdc915. Empreintes individuelles sous /private/tmp/byl-d11-before.json.paths.

### D12 — calendrier et packs entamés
D12 : rendre les packs D11 existants visibles au calendrier avec une séance consommée le2décembre et deux réservations futures les3et7décembre2026. Aucune modification app, Auth, profils ou paiements.

### D13 — packs individuels dans calendrier
Afficher en lecture seule le pack coaching individuel dans le dialogue calendrier club. Réutiliser soldes serveur et UI/i18n existants ; aucune mutation des données ni modification de permissions.

### D14 — résumé survol
D14 : ajouter soldepack dans aperçu survol coaching privé calendrierclub.

### D15 — accès au pack depuis le rendez-vous
Correction ciblée de navigation, revue QA indépendante (logo_qa) : ACCORD SOUS CONDITIONS. Root réalise trois fichiers, sans API ni mutation supplémentaire. Nom du pack = lien accessible vers le client, onglet Offres et packs. Propriétaire du même club uniquement, ni coach ni admin. tab=packs sélectionne 3, sinon 0 ; clé incluant onglet initial pour changement URL sur même client, navigation manuelle préservée. Vue globale prioritaire. Vérifier ouverture, historique et formulaire sans attribution. HEAD b5fb01e7, branche codex/firebase-performance-audit ; arbre sale préservé. Empreintes avant : ClubAppointmentPacks bcaf2915ad6fa01f247a1c416d130c399b4564cdc920894344fff38e2852daff ; ClubClientAdministration 3e209a9e0c7abe44400223a05b6265f1e42b9514905baa6fd9625bd4320b5bbb ; ClientView 4350dff2f8198bb141714a87b44a52b5c2a4be151edb802a4ceaaba9651647d2. Snapshot local identique avant modification.
