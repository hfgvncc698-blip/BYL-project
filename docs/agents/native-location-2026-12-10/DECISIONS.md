# Décisions v2
1. Suppression du popup de consentement du site ; demande native lorsque utilisateur authentifié, consentement analytics actif et aucune désactivation explicite.
2. Enregistrement de l'accord après succès de la session courante, vérifié par requestSessionKey et relecture de préférence. Pas de transfert entre comptes.
3. Refus et aide mémorisés dans sessionStorage natif, qui survit au rechargement ; le cache privé ne persistait pas ces marqueurs. Aucune coordonnée dans ce stockage.
4. Demande utilisateur complémentaire : conserver l'aide existante uniquement pour permission navigateur denied confirmée. Fermeture locale et présentation une fois par connexion. Pas de contournement du blocage navigateur.
5. Correction ciblée dans architecture existante : exécution directe avec revue indépendante confidentialité, sans refonte ni nouveau listener réseau.
