import assert from "node:assert/strict";
import { isCycleSessionStarted } from "../src/utils/cycleActivity.js";
import { decodeCheckpoint, encodeCheckpoint, saveCheckpoint } from "../src/utils/playerCheckpoint.js";
import { admitPrivateSession, lockPrivateSession } from "../src/utils/privateSession.js";

const state = {
  checkpointUpdatedAt: 10, exerciseIndex: 2, currentSet: 3, phase: "rest",
  restTimer: { seconds: 13, running: false },
  performanceDrafts: [["2-3", { charge: 24 }]],
  performedSets: [["2-2", { reps: 12 }]],
  sessionDraft: { exercises: [{ sets: [[12, 24]] }] },
};
const data = (at = 10) => ({
  runId: "test-run", sessionIndex: 1, isPartial: true, status: "en_cours",
  resumeState: encodeCheckpoint({ ...state, checkpointUpdatedAt: at }),
});
const started = patch => isCycleSessionStarted({ ...data(), startedAt: 1,
  resumeState: encodeCheckpoint({ checkpointUpdatedAt: 10, phase: "ready", ...patch }) });
assert.equal(started({ performanceDrafts: state.performanceDrafts }), false);
assert.equal(started({ performedSets: state.performedSets }), true);
assert.equal(started({ phase: "effort" }), true);
assert.equal(started({ sessionElapsed: { startedAt: 5 } }), true);
assert.deepEqual(decodeCheckpoint(data().resumeState), state);
assert.deepEqual(decodeCheckpoint(state), state);
assert.equal(decodeCheckpoint({ ...data().resumeState, payload: "{" }), null);
assert.equal(decodeCheckpoint({ ...data().resumeState, checkpointUpdatedAt: 9 }), null);
assert.equal(decodeCheckpoint({ performedSets: [null] }), null);

const ref = { id: "test-run" };
let current;
let writes = 0;
const transact = (_, callback) => callback({
  get: async () => ({ data: () => current }),
  set(target, update, options) {
    assert.equal(target, ref);
    assert.deepEqual(options.mergeFields, Object.keys(update));
    current = { ...current, ...update };
    writes++;
  },
});
const save = (at, expectedAt, overrides = {}) =>
  saveCheckpoint(null, ref, { ...data(at), ...overrides }, expectedAt, transact);
assert.equal(await save(10, 0), "stale");
admitPrivateSession("test-coach", "test-scope");
assert.equal(await save(10, 0), "saved");
assert.equal(await save(20, 10), "saved");
assert.equal(await save(30, 10), "stale");
assert.equal(await save(15, 20), "stale");
assert.equal(await save(30, 20, {calendarEventId: "unrelated"}), "stale");
assert.equal(await save(30, 20, {sessionIndex: 2}), "stale");
assert.equal(await save(30, 20, {runId: "wrong"}), "stale");
const pending = save(30, 20);
lockPrivateSession();
await assert.rejects(pending, {code: "private-session-ended"});
admitPrivateSession("test-coach", "test-scope");
current = { ...current, validatedAt: 25 };
assert.equal(await save(30, 20), "completed");
current = { status: "validée", sessionIndex: 1 };
assert.equal(await save(30, 20), "completed");
current = undefined;
assert.equal(await save(30, 20), "stale");
assert.equal(writes, 2);
console.log("PASS checkpoint serialization, ownership, stale retries and completion");

if (process.env.FIRESTORE_EMULATOR_HOST) {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  assert.match(host, /^(127\.0\.0\.1|localhost):\d+$/);
  const { readFileSync } = await import("node:fs");
  const { initializeTestEnvironment } = await import("@firebase/rules-unit-testing");
  const { doc, getDoc, setDoc } = await import("firebase/firestore");
  const [address, port] = host.split(":");
  const env = await initializeTestEnvironment({ projectId: "demo-byl-security", firestore: {
    host: address, port: Number(port), rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"),
  } });
  try {
    const path = "clients/checkpoint-client/programmes/program/sessionsEffectuees/test-run";
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await setDoc(doc(db, "users/test-coach"), {
        role: "coach", modules: ["sport"], subscriptionStatus: "active", clubId: null, emailVerificationRequired: false,
      });
      await setDoc(doc(db, "clients/checkpoint-client"), {
        uid: "checkpoint-client", coachId: "test-coach", createdBy: "test-coach", coachIds: ["test-coach"],
      });
      await setDoc(doc(db, path), { ...data(), resumeState: { checkpointUpdatedAt: 5, oldField: true } });
    });
    const [a, b] = [1,2].map(() => env.authenticatedContext("test-coach", { email_verified: true }).firestore());
    const outsider = env.authenticatedContext("unrelated-user", { email_verified: true }).firestore();
    await assert.rejects(getDoc(doc(outsider, path)), {code: "permission-denied"});
    assert.equal(await saveCheckpoint(a, doc(a, path), data(), 5), "saved");
    assert.deepEqual((await getDoc(doc(b, path))).data().resumeState, data().resumeState);
    const results = await Promise.all([a,b].map((db, i) => saveCheckpoint(db, doc(db, path), data(20 + i), 10)));
    assert.deepEqual(results.sort(), ["saved", "stale"]);
    await setDoc(doc(b, path), { sessionIndex: 1, status: "validée", isPartial: false });
    assert.equal(await saveCheckpoint(a, doc(a, path), data(30), 21), "completed");
    assert.equal((await getDoc(doc(a, path))).data().status, "validée");
    console.log("PASS Firestore checkpoint migration, concurrent devices and terminal validation");
  } finally {
    await env.cleanup();
  }
}
