import assert from "node:assert/strict";
import { builderClientChoices, builderClientLabel } from "../src/utils/builderClientLabel.js";

const clients = [
  { id: "blank", prenom: " ", nom: "\t", email: "" },
  { id: "display", displayName: " Léa Test ", emailLower: "lea@example.test" },
  { id: "email", email: " demo@example.test " },
  { id: "mixed", prenom: " ", firstName: "Jo", nom: "Exemple" },
  { id: "full", fullName: "Nom complet" },
  { id: "empty" },
];
assert.deepEqual(builderClientChoices(clients, "").map(row => row.label), [
  "Léa Test (lea@example.test)", "demo@example.test", "Jo Exemple", "Nom complet",
]);
assert.equal(builderClientChoices(clients, "lea test")[0].client, clients[1]);
assert.equal(builderClientChoices(clients, "LEA@")[0].client, clients[1]);
assert.equal(builderClientChoices(clients, "blank").length, 0);
assert.equal(builderClientLabel({ name: "test@example.test", email: "test@example.test" }), "test@example.test");
console.log("PASS builder assignment labels, blank profiles, names, email, search and identity");
