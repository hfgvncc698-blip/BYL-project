import assert from 'node:assert/strict';
import { createCheckpointQueue } from '../src/utils/playerCheckpointQueue.js';
import { admitPrivateSession, lockPrivateSession } from '../src/utils/privateSession.js';

admitPrivateSession('fixture', 'coach');
const sent = [];
let release;
const queue = createCheckpointQueue(async (state, expectedAt) => {
  sent.push([state.checkpointUpdatedAt, expectedAt]);
  if (sent.length === 1) await new Promise(resolve => { release = resolve; });
  if (sent.length === 2) throw Error('offline');
  return 'saved';
}, assert.fail);
const add = at => queue.add({ checkpointUpdatedAt: at }, { exIndex: at });
add(1);
const flight = queue.flush();
await Promise.resolve();
add(2);
add(3);
release();
await flight;
await queue.flush();
await queue.flush();
assert.deepEqual(sent, [[1,0],[3,1],[3,1]]);
add(4);
lockPrivateSession();
await queue.flush();
assert.equal(sent.length, 3);

admitPrivateSession('fixture', 'coach');
const drained = [];
const exiting = createCheckpointQueue(async snapshot => {
  drained.push(snapshot.checkpointUpdatedAt);
  return 'saved';
}, assert.fail, 50);
exiting.add({checkpointUpdatedAt:10}, {});
exiting.flush();
exiting.add({checkpointUpdatedAt:11}, {});
await exiting.finish();
assert.deepEqual(drained, [51,52]);

let conflicts = 0;
const other = createCheckpointQueue(async () => 'completed', () => conflicts++);
other.add({checkpointUpdatedAt:1}, {});
await other.flush();
other.add({checkpointUpdatedAt:2}, {});
await other.flush();
assert.equal(conflicts, 1);
console.log('PASS checkpoint queue, latest pending, retry, private session change and completion');
