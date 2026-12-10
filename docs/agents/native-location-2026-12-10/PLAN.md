# Localisation native — 10 décembre 2026
Objectif : autorisation native seule, accord mémorisé par compte, refus retenté à la connexion suivante si navigateur le permet. Dernière demande : conserver aide lorsque blocage navigateur confirmé.
Référence : HEAD 3e848aa7ec4b7b2b57dc67f208d3af9127c20a9c, branche codex/firebase-performance-audit, arbre propre au début. Empreintes avant modification : BASELINE.sha256. Travail dans checkout principal, aucun déploiement.
Périmètre : Bootstrap, hook géolocalisation, préférence et marqueur aide, tests synthétiques. Pas de modification backend ni règles Firebase.
Critères : aucun popup initial site ; aide uniquement denied confirmé ; refus persistant au reload ; nouvelle connexion retente ; consentement analytics et désactivation manuelle respectés ; succès tardif isolé par session.
