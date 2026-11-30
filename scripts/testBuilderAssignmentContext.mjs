import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { parse } from '@babel/parser';

// Execute actual source handlers without React, Firebase, or real client data.
const source = fs.readFileSync('src/components/ProgramBuilder.jsx', 'utf8');
const nodes = [];
function walk(node) {
  if (!node || typeof node !== 'object') return;
  if (node.type) nodes.push(node);
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') walk(value);
  }
}
walk(parse(source, { sourceType: 'module', plugins: ['jsx'] }));
const code = node => source.slice(node.start, node.end);
const open = nodes.find(n => n.type === 'VariableDeclarator' && n.id.name === 'openPublicationDialog').init;
const deferred = nodes.find(n => n.type === 'CallExpression' && n.callee.name === 'useEffect' && code(n).includes('requested.clientId')).arguments[0];
const manual = nodes.find(n => n.type === 'JSXAttribute' && n.name.name === 'onClick' && code(n).includes('setSelectedClient(c)')).value.expression;
function fixture(state = {}, overrides = {}) {
  const box = { selected: null, placement: 'separate', mode: 'library', opened: 0 };
  const context = vm.createContext({
    location: { state }, clients: [{ id: 'synthetic-a' }, { id: 'synthetic-b' }],
    programId: null, loadingClients: false, selectedClient: null,
    savingRef: { current: false }, assignmentBusyRef: { current: false }, publicationBusyRef: { current: false },
    pendingContextClientRef: { current: null },
    assignModal: { isOpen: false, onOpen() { box.opened++; context.assignModal.isOpen = true; } },
    setSelectedClient(value) { box.selected = value; context.selectedClient = value; },
    setAssignmentPlacement(value) { box.placement = value; },
    setPublicationMode(value) { box.mode = value; }, setSearchTerm() {}, setPublicationError() {},
    ...overrides,
  });
  return { box, context, open: () => vm.runInContext(`(${code(open)})()`, context), deferred: () => vm.runInContext(`(${code(deferred)})()`, context), manual: () => vm.runInContext(`(${code(manual)})()`, context) };
}
for (const placement of ['separate', 'current', 'next', 'auto', 'invalid', undefined]) {
  const f = fixture({ assignmentClientId: 'synthetic-a', assignmentPlacement: placement });
  f.open();
  assert.equal(f.box.selected.id, 'synthetic-a');
  assert.equal(f.box.mode, 'assign');
  assert.equal(f.box.placement, ['current', 'next'].includes(placement) ? placement : 'separate');
  assert.equal(f.box.opened, 1);
}
for (const state of [{}, { assignmentClientId: 'unauthorized' }]) {
  const f = fixture(state); f.open(); assert.equal(f.box.selected, null); assert.equal(f.box.mode, 'library');
}
const late = fixture({ assignmentClientId: 'synthetic-a', assignmentPlacement: 'next' }, { clients: [], loadingClients: true });
late.open(); assert.equal(late.context.pendingContextClientRef.current.placement, 'next');
late.deferred(); assert.equal(late.box.selected, null);
late.context.loadingClients = false; late.context.clients = [{ id: 'synthetic-a' }];
late.context.assignModal.isOpen = false; late.deferred(); assert.equal(late.box.selected, null);
late.context.assignModal.isOpen = true; late.deferred();
assert.equal(late.box.selected.id, 'synthetic-a'); assert.equal(late.box.placement, 'next'); assert.equal(late.context.pendingContextClientRef.current, null);
const existing = fixture({ assignmentClientId: 'synthetic-a', assignmentPlacement: 'next' }, { programId: 'existing' });
existing.open(); assert.equal(existing.box.mode, 'library'); assert.equal(existing.box.placement, 'separate'); assert.equal(existing.context.pendingContextClientRef.current, null);
for (const key of ['savingRef', 'assignmentBusyRef', 'publicationBusyRef']) {
  const f = fixture({}, { [key]: { current: true } }); f.open(); assert.equal(f.box.opened, 0);
}
const changed = fixture({ assignmentClientId: 'synthetic-a', assignmentPlacement: 'next' });
changed.open(); changed.context.c = { id: 'synthetic-b' }; changed.manual();
assert.equal(changed.box.selected.id, 'synthetic-b'); assert.equal(changed.box.placement, 'separate'); assert.equal(changed.context.pendingContextClientRef.current, null);
const same = fixture({ assignmentClientId: 'synthetic-a', assignmentPlacement: 'next' });
same.open(); same.context.c = same.box.selected; same.manual();
assert.equal(same.box.placement, 'next', 'reselecting the same client must preserve the requested placement');
console.log('PASS builder assignment context: immediate/deferred authorization, placement whitelist, manual selection, existing program and busy guards.');
