import assert from "node:assert/strict";
import { replaceAt, usableVariant } from "../src/utils/previewReplacement.js";

const stub = { id: "E034", nom: "Fentes arrière", collection: "warmup", docId: "Fentes_arrière" };
const empty = { ...stub, __docId: stub.docId, groupe_musculaire: "Jambes", media: { homme: { video: null, images: [] } } };
const source = { ...empty, consignes: { execution: ["Revenir au départ"] }, variantes: ["Exercice B"] };
assert.equal(usableVariant(stub), false);
assert.equal(usableVariant(empty), false);
assert.equal(usableVariant({ ...empty, consignes: { fr: ["  "] } }), false);
assert.equal(usableVariant(empty, [{ type: "video", url: "https://example.test/clip" }]), true);
assert.equal(usableVariant(source), true);
const old = { id: "E001", nom: "Exercice A", series: 2, duree: 45, repos: 45, notes: "Test", sets: [{ reps: 12 }] };
for (const key of ["echauffement", "corps", "bonus", "retourCalme", "exercises"]) {
  const sessions = [{ corps: [old] }, { [key]: [old, old] }];
  const next = replaceAt(sessions, { sessionIndex: 1, sectionKey: key === "exercises" ? "corps" : key, exerciseIndex: 1 }, source);
  assert.equal(next[0], sessions[0]);
  assert.equal(next[1][key][0], old);
  assert.equal(sessions[1][key][1], old);
  assert.deepEqual(next[1][key][1], { ...old, ...source, name: source.nom });
}
assert.throws(() => replaceAt([], { sessionIndex: 1, sectionKey: "bonus", exerciseIndex: 0 }, source));
