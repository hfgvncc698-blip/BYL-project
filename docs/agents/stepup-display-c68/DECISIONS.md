# C68
Le SDK signale storage/unauthorized pour le chemin de la variante exacte. Les règles publiées sont identiques au dépôt. Leur contrôle signedIn dépend de firestore.get. Le rôle interservices prévu par firebase-tools/src/rulesDeploy.ts manque sur le projet.
QA initial bloqué sur la cause du refus. Exclusion des URL administrateur, de l’accès public et de tout assouplissement des règles. Proposition limitée à la liaison IAM standard sous réserve d’autorisation explicite. Diagnostic local temporaire retiré.
QA v2 — accord sous conditions. Rôle officiel uniquement après autorisation, contrôle agent et projet, conservation de toutes les autres liaisons et conditions, comparaison après intervention et contrôle du refus anonyme.

Accord explicite reçu. Ajout effectué avec gcloud projects add-iam-policy-binding du seul rôle roles/firebaserules.firestoreServiceAgent sur le compte de service Storage vérifié. Aucune modification des règles ou du catalogue.
