import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { transformWithOxc } from 'vite';

const source = (await readFile(new URL('../src/components/GeolocationBootstrap.jsx', import.meta.url), 'utf8'))
  .replace(/^import .*;\n/gm, '').replace('export default function', 'function');
const { code } = await transformWithOxc(source, 'bootstrap-test.jsx', { jsx: { runtime: 'classic' } });
function harness(overrides = {}) {
  const data = { user: { uid: 'synthetic' }, loading: false, loaded: true, analytics: true,
    preference: null, stored: null, status: 'requesting', requestSessionKey: null, blocked: false,
    ...overrides };
  const states = [], effects = [], claims = new Set(), saves = [];
  let cursor = 0, options;
  const context = {
    React: { createElement: (type, props, ...children) => ({ type, props, children }) },
    Box: 'Box', Button: 'Button', Flex: 'Flex', Text: 'Text',
    useTranslation: () => ({ t: key => key }), useColorModeValue: value => value,
    useState(initial) { const i = cursor++; if (!(i in states)) states[i] = initial;
      return [states[i], v => { states[i] = typeof v === 'function' ? v(states[i]) : v; }]; },
    useEffect: fn => effects.push(fn),
    useAuth: () => ({ user: data.user, loading: data.loading }),
    useConsent: () => ({ loaded: data.loaded, prefs: { analytics: data.analytics } }),
    auth: { currentUser: { uid: 'synthetic', metadata: { lastSignInTime: 'login-1' } } },
    useLocationPreference: () => [data.preference, value => { saves.push(value); data.stored = value; data.preference = value; }],
    readLocationConsent: () => data.stored,
    useLocationSettingsReport() {},
    useGeolocation: args => { options = args; return { status: data.status, requestSessionKey: data.requestSessionKey, permissionBlocked: data.blocked }; },
    claimGeolocationHelp: key => { if (claims.has(key)) return false; claims.add(key); return true; },
  };
  vm.createContext(context);
  vm.runInContext(`${code}; globalThis.component = GeolocationBootstrap;`, context);
  return { data, saves, context, get options() { return options; }, render() {
    cursor = 0; effects.length = 0;
    const tree = context.component(); effects.forEach(fn => fn()); return tree;
  } };
}
const first = harness();
assert.equal(first.render(), null, 'no site authorization popup');
assert.equal(first.options.enabled, true);
assert.equal(first.options.watch, false);
first.data.status = 'granted'; first.data.requestSessionKey = 'synthetic:login-1';
first.render(); first.render();
assert.equal(first.options.rememberedConsent, true);
assert.deepEqual(first.saves, [true], 'native success remembers consent once');
for (const overrides of [{ analytics: false }, { loaded: false }, { loading: true }, { preference: false }, { user: null }]) {
  const h = harness(overrides); assert.equal(h.render(), null); assert.equal(h.options.enabled, false);
}
for (const overrides of [{ requestSessionKey: 'old-user:login' }, { stored: false }, { analytics: false }]) {
  const h = harness({ status: 'granted', requestSessionKey: 'synthetic:login-1', ...overrides });
  h.render(); assert.equal(h.saves.length, 0, 'late/stale grant cannot override identity or opt-out');
}
const blocked = harness({ blocked: true, status: 'denied' });
blocked.render(); const tree = blocked.render();
assert.ok(tree); assert.ok(JSON.stringify(tree).includes('reactivateHelp'));
assert.ok(!JSON.stringify(tree).includes('reminderTitle'));
const buttons = tree.children.at(-1).children;
buttons.at(-1).props.onClick();
assert.equal(blocked.render(), null, 'dismissed help stays hidden');
blocked.data.blocked = false;
assert.equal(blocked.render(), null);
const temporary = harness({ status: 'denied', blocked: false });
assert.equal(temporary.render(), null, 'unconfirmed denial does not claim browser settings are blocked');
console.log('PASS native-only authorization, remembered acceptance, identity/consent guards, blocked help and dismissal.');
