import assert from "node:assert/strict";
import { copyPlayerExercise, createResumeWriter } from "../src/utils/playerParameterDraft.js";
import { lockPrivateSession } from "../src/utils/privateSession.js";

const current = Object.freeze({ id: "A", "Séries": 3, notes: "Note" });
const other = Object.freeze({ id: "B" });
for (const session of [[current, other], { corps: [current, other] }, { corps: { 0: current, 1: other } }]) {
  const draft = copyPlayerExercise(session, { sectionKey: "corps", index: 0 });
  draft.exercise["Séries"] = 4;
  const list = draft.session.corps ?? draft.session;
  assert.equal(list[0]["Séries"], 4);
  assert.equal(list[0].notes, "Note");
  assert.equal(list[1], other);
  assert.equal(current["Séries"], 3);
}
assert.equal(copyPlayerExercise({ corps: [] }, { sectionKey: "corps", index: 0 }), null);

const writes = [];
const writer = createResumeWriter("mock", (key, snapshot) => writes.push([key, snapshot]));
for (let i = 1; i <= 30; i++) writer.add(i);
assert.equal(writes.length, 0);
await new Promise(resolve => setTimeout(resolve, 150));
assert.deepEqual(writes, [["mock", 30]]);
writer.add(31);
writer.flush();
writer.add(32);
writer.cancel();
writer.flush();
writer.add(33);
lockPrivateSession();
writer.flush();
assert.deepEqual(writes, [["mock", 30], ["mock", 31]]);
console.log("PASS player parameter drafts, flush, cancellation and account isolation");
