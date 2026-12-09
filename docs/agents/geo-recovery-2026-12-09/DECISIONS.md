# Décisions V1

Proposer activation explicite uniquement connecté + analytics autorisé + préférence null. Ne jamais migrer automatiquement choix global ancien. Préférence false respectée. Réactivation volontaire efface marqueur refus session ; refus navigateur reste autorité. Retry disponible même granted (timeout possible). Pas nouveau listener géographique ni polling.

Empreintes avant : Bootstrap f82759e509714d86204a7788518d57238263b157c962c065584847bb8e429fbb ; carte 2980d81bdba9829ba6bdc02c00ec993a9f207709f1077395dc4863aa93afa230 ; hook a0039f5af10fc388af9e0d9537f9dcfe375cf52b000baa6a496a76e29d79f75d ; test préférence 3e7fdf28f6fab0e2c77c71457d6af4bd97020a90f83c901c2b491283ae684aa7.

V2 revue QA : Pas maintenant conservé pour la session authentifiée dans cet onglet (sessionStorage, sans coordonnées), fallback mémoire. Nouvelle invitation explicite la finalité carte admin. Helper locationConsent.js ajouté au périmètre. Empreinte avant helper : df18e98c70db20fdcfa1983437b987281b044307c4bf3f51387b7dbfea2787f2.
