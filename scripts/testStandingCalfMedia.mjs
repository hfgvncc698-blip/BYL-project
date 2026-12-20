import assert from "node:assert/strict";
import { createStandingMediaLoader, needsStandingCalfMedia, isStandingCalfSource } from "../src/utils/standingCalfMedia.js";

const source = { id: "T031", media: { homme: { video: { url: "standing" } } } };
const seated = { id: "T380", nom: "Mollets assis machine", media: { homme: { video: { url: "seated" } } } };
const target = { id: "T379", media: seated.media };
assert.equal([seated, target, source].find(isStandingCalfSource), source);
for (const item of [target, { exerciseId: "T379" }, { nom: "Mollets debout machine" }, { docId: "Mollets_debout_machine" }]) {
  assert.ok(needsStandingCalfMedia(item));
}
for (const item of [source, seated, { id: "T032" }, { ...target, __collection: "warmup" }, { nom: "Mollets debout haltères" }]) {
  assert.ok(!needsStandingCalfMedia(item));
}
let reads = 0;
const load = createStandingMediaLoader(async id => {
  reads++;
  assert.equal(id, "Extension_Mollets_Debout");
  if (reads === 1) throw Error("offline");
  return source;
});
assert.equal(await load(), null);
assert.deepEqual(await Promise.all([load(), load()]), [source.media, source.media]);
assert.equal(await load(), source.media);
assert.equal(reads, 2);
