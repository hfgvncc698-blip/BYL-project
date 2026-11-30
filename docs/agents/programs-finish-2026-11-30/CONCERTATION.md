# Concertation réelle
Tour1 : designer propose alignement Clients, cartes jusqu’à1024, lisibilité ; dev confirme faisabilité et identifie résumé10px/clamps, filtres et tableau ; QA exige maintien handlers/guards/cache et revue baseline arbre sale.
Tour2 : échanges directs dev/designer/QA, puis root transmet D1. Designer ACCORD maintien résumé mobile. QA ACCORD SOUS CONDITIONS responsive, actions et invariants. Dev ACCORD, accuse GO D1. Correction référence : breakpoint initial md et non lg.
Tour3 : root retient résumé mobile seulement, aucun ajout métier. Développeur propriétaire unique ProgramsPage ; designer et QA lecture seule.

Recette : D2 objection root sur hauteur résumé confirmée designer ; revue croisée explicite et correction par dev. Designer PASS final360/390/768/1280. QA AST pré-return identique sauf breakpoint,60 attributs comportementaux identiques ; lint et diff-check PASS. Root effectue navigateur sur données synthétiques, preuves transmises au QA. Limite commune : variante programme client absente de la fixture, inspection statique seulement.
