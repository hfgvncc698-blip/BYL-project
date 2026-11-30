# Tour1

Architecte propose profilcanonique+overlay affichage, dirtyset et CAS. Dev propose batch client/users lié autorisé, aucun Auth pour profilseul, transaction sûre hors Auth. QA exige pas réécriture ancienbilan ni email implicite. Risque Auth externe transaction signalé, arbitrage en cours.

## Revue de réalisation

- Architecte : accord résumé corporel courant ; accord conditionnel profil personnel avec différences intentionnelles et CAS. Objection reprise email après reload corrigée par lecture bornée et action explicite.
- QA : accord D2 et résumé courant. Tests indépendants PASS pour services, normalisation et transactions concurrentes ; règles Firestore testées réellement pour refuser accès client aux reçus email.
- QA a demandé l'invalidation des réponses tardives lors de fermeture/changement d'acteur/client, et l'utilisation de expectedEmail du reçu. Root a ajouté les gardes de contexte et invalidation ; le helper reprend aussi un reçu pending lorsque le profil contient déjà l'adresse cible. Nouvelle vérification QA attendue.
- Développeur : ancienne route accepte les extras téléphone/objectif/niveau sans Auth ni SMTP. Root les conserve dans une requête séparée, les huit champs communs utilisent le protocole sécurisé.
