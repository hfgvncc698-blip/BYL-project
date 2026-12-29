import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

// Execute the real hook with a small deterministic React/browser harness.
// No network, real location, Firebase writes, or browser permission changes.
const source = (await readFile(new URL("../src/hooks/useGeolocation.js", import.meta.url), "utf8"))
  .replace(/^import .*;\n/gm, "")
  .replace("export const GEO_PERMISSION_DECISION_KEY", "const GEO_PERMISSION_DECISION_KEY")
  .replace("export default function useGeolocation", "function useGeolocation");

const PAGE_LOAD_KEY = "BYL_GEO_PAGE_LOAD_ID";
const DECISION_KEY = "BYL_GEO_PERMISSION_DECISION_V1";
const pageLoadId = "current-test-page";
const sample = {
  coords: { latitude: 43.552, longitude: 7.017, accuracy: 15 },
  timestamp: Date.now(),
};

function createHarness({ permission = "granted", permissionsSupported = true, stored = {}, geocode = async () => null } = {}) {
  let cursor = 0;
  let pendingEffects = [];
  let props = { enabled: true, watch: true, saveAnalytics: true, uid: null, sessionKey: "user:login-1" };
  const slots = [];
  const storage = new Map(Object.entries(stored));
  const events = [];
  const watches = [];
  const permissionStatus = { state: permission, onchange: null };
  const context = {
    console, Date, Number, Math, JSON, Infinity, Error, Event,
    GEO_PAGE_LOAD_ID: pageLoadId,
    GEO_PAGE_LOAD_STORAGE_KEY: PAGE_LOAD_KEY,
    sessionStorage: {
      setItem: (key, value) => storage.set(key, String(value)),
    },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: (key) => storage.delete(key),
    },
    window: { dispatchEvent: (event) => event.type === "BYL_GEO_READY" && events.push(event.type) },
    navigator: {
      ...(permissionsSupported ? { permissions: { query: async () => permissionStatus } } : {}),
      geolocation: {
        watchPosition(success, fail, options) {
          watches.push({ success, fail, options });
          return watches.length - 1;
        },
        getCurrentPosition(success, fail) { watches.push({ success, fail }); },
        clearWatch(id) { watches[id].cleared = true; },
      },
    },
    resolveCityCountry: geocode,
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [slots[index], (value) => {
        slots[index] = typeof value === "function" ? value(slots[index]) : value;
      }];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    useEffect(effect, dependencies) {
      const index = cursor++;
      const previous = slots[index];
      if (!previous || dependencies.some((value, i) => !Object.is(value, previous.dependencies[i]))) {
        pendingEffects.push(() => {
          previous?.cleanup?.();
          slots[index] = { dependencies, cleanup: effect() };
        });
      }
    },
  };
  context.window.sessionStorage = context.localStorage;
  context.localSessionStorage = context.localStorage;
  context.tabSessionStorage = context.sessionStorage;
  vm.createContext(context);
  vm.runInContext(`${source}\nglobalThis.runHook = useGeolocation;`, context);

  const render = (nextProps = {}) => {
    props = { ...props, ...nextProps };
    cursor = 0;
    pendingEffects = [];
    const result = context.runHook(props);
    pendingEffects.forEach((effect) => effect());
    return result;
  };

  return {
    storage, events, watches, render,
    async start() { render(); await Promise.resolve(); return render(); },
    changePermission(state) {
      permissionStatus.state = state;
      permissionStatus.onchange?.();
      return render();
    },
    async publish(position = sample) { await watches.at(-1).success(position); },
    fail(code) { watches.at(-1).fail({ code }); },
  };
}

let passed = 0;
async function test(name, run) {
  await run();
  passed += 1;
  console.log(`PASS ${name}`);
}

await test("a previous refusal is retried once when prompting is allowed", async () => {
  const h = createHarness({ permission: "prompt", stored: { [DECISION_KEY]: "denied" } });
  await h.start();
  h.render();
  assert.equal(h.watches.length, 1);
  await h.publish();
  h.changePermission("granted");
  assert.equal(h.watches.length, 1);
  assert.equal(h.storage.get(DECISION_KEY), "granted");
});

await test("retry cannot bypass a browser-level denial", async () => {
  const h = createHarness({ permission: "denied", stored: { [DECISION_KEY]: "denied" } });
  await h.start();
  assert.equal(h.render().permissionBlocked, true);
  h.render().retryPermission();
  h.render();
  assert.equal(h.watches.length, 0);
  assert.equal(h.storage.get(DECISION_KEY), "denied");
  h.changePermission("granted");
  assert.equal(h.watches.length, 1, "changing browser settings resumes location");
});

await test("retry supports browsers without Permissions API and respects consent", async () => {
  const h = createHarness({ permissionsSupported: false, stored: { [DECISION_KEY]: "granted" } });
  await h.start();
  h.render({ enabled: false }).retryPermission();
  h.render({ enabled: true });
  assert.equal(h.watches.length, 0);
  h.render().retryPermission();
  h.render();
  assert.equal(h.watches.length, 1);
  h.render({ sessionKey: "other:login" });
  assert.equal(h.watches.length, 1, "retry does not carry over to another login");
});

await test("remounting while a native prompt is pending never asks twice", async () => {
  for (const permissionsSupported of [true, false]) {
    const h = createHarness({ permission: "prompt", permissionsSupported });
    h.render({ watch: false });
    await h.start();
    assert.equal(h.watches.length, 1);
    h.render({ enabled: false });
    h.render({ enabled: true });
    await h.start();
    assert.equal(h.watches.length, 1);
    await h.publish();
    assert.equal(h.storage.has("BYL_LAT"), false, "expired callback stays invalid");
    h.render().retryPermission();
    h.render();
    assert.equal(h.watches.length, 2);
  }
});

await test("a new page immediately discards coordinates from an older opening", async () => {
  const h = createHarness({ stored: { [PAGE_LOAD_KEY]: "old-page", BYL_LAT: "44", BYL_LNG: "8" } });
  h.render();
  assert.equal(h.storage.has("BYL_LAT"), false);
  assert.equal(h.storage.get(PAGE_LOAD_KEY), pageLoadId);
  await Promise.resolve();
  h.render();
  await h.publish();
  assert.equal(h.storage.get("BYL_LAT"), "43.552");
  assert.equal(h.storage.get(PAGE_LOAD_KEY), pageLoadId);
});

await test("authentication resolving preserves fresh same-page coordinates", async () => {
  const h = createHarness();
  await h.start();
  await h.publish();
  h.render({ uid: "authenticated-user", saveUserLocation: true });
  assert.equal(h.watches.length, 1, "authentication must not request permission again");
  assert.equal(h.watches[0].cleared, undefined);
  await h.publish();
  assert.equal(h.storage.get("BYL_LAT"), "43.552");
  assert.equal(h.storage.get(PAGE_LOAD_KEY), pageLoadId);
  assert.equal(h.events.length, 1, "same location must not generate duplicate notifications");
});

await test("prompt becoming granted preserves a position already received", async () => {
  const h = createHarness({ permission: "prompt" });
  await h.start();
  await h.publish();
  h.changePermission("granted");
  assert.equal(h.watches.length, 1, "accepting permission must retain the original request");
  assert.equal(h.watches[0].cleared, undefined);
  await h.publish();
  assert.equal(h.storage.get("BYL_LAT"), "43.552");
  assert.equal(h.storage.get(PAGE_LOAD_KEY), pageLoadId);
  assert.equal(h.events.length, 1);
});

await test("accepting permission before the GPS callback keeps that callback active", async () => {
  const h = createHarness({ permission: "prompt" });
  await h.start();
  const original = h.watches[0];
  h.changePermission("granted");
  await original.success(sample);
  assert.equal(h.watches.length, 1);
  assert.equal(h.storage.get("BYL_LAT"), "43.552");
  assert.equal(h.storage.get(DECISION_KEY), "granted");
});

await test("remembering a grant still requests fresh coordinates at each opening", async () => {
  for (let opening = 0; opening < 2; opening += 1) {
    const h = createHarness({ stored: { [DECISION_KEY]: "granted" } });
    await h.start();
    assert.equal(h.watches.length, 1);
    assert.equal(h.watches[0].options.maximumAge, 0);
    await h.publish();
    assert.equal(h.storage.get(DECISION_KEY), "granted");
  }
});

await test("expired grants renew once, unknown permissions wait for manual retry", async () => {
  for (const permissionsSupported of [true, false]) {
    const h = createHarness({ permission: 'prompt', permissionsSupported, stored: { [DECISION_KEY]: 'granted' } });
    await h.start();
    assert.equal(h.watches.length, permissionsSupported ? 1 : 0);
    assert.equal(h.render().permissionRenewalRequired, !permissionsSupported);
    if (!permissionsSupported) h.render().retryPermission();
    h.render();
    assert.equal(h.watches.length, 1);
    await h.publish();
    h.render();
    assert.equal(h.storage.get('BYL_LAT'), '43.552');
    assert.equal(h.watches.length, 1, 'success must not restart the native request');
  }
});

await test("account preference cannot override native expiry or trigger a mid-page prompt", async () => {
  for (const permissionsSupported of [true, false]) {
    const h = createHarness({ permission: "prompt", permissionsSupported });
    h.render({ rememberedConsent: true, watch: false });
    await h.start();
    assert.equal(h.watches.length, permissionsSupported ? 1 : 0);
    if (!permissionsSupported) continue;
    h.changePermission("granted");
    assert.equal(h.watches.length, 1);
    await h.publish();
    h.changePermission("prompt");
    assert.equal(h.watches.length, 1);
    assert.equal(h.storage.has("BYL_LAT"), false);
    await h.publish();
    assert.equal(h.storage.has("BYL_LAT"), false);
  }
});

await test("renewal after refusal waits for reopening even with the same login", async () => {
  const first = createHarness({ permission: 'prompt', stored: { [DECISION_KEY]: 'granted' } });
  await first.start();
  first.fail(1);
  first.render({ enabled: false });
  first.render({ enabled: true });
  await first.start();
  assert.equal(first.watches.length, 1);
  const reload = createHarness({ permission: 'prompt', stored: Object.fromEntries(first.storage) });
  await reload.start();
  assert.equal(reload.watches.length, 1);
});

await test("without Permissions API, identity changes do not restart GPS either", async () => {
  const h = createHarness({ permissionsSupported: false });
  await h.start();
  h.render({ uid: "authenticated-user", saveUserLocation: true });
  assert.equal(h.watches.length, 1);
  assert.equal(h.watches[0].cleared, undefined);
});

await test("permission revocation clears coordinates and invalidates old callbacks", async () => {
  const h = createHarness();
  await h.start();
  await h.publish();
  const oldWatch = h.watches.at(-1);
  h.changePermission("denied");
  assert.equal(h.storage.has("BYL_LAT"), false);
  assert.equal(h.storage.get(DECISION_KEY), "denied");
  await oldWatch.success(sample);
  assert.equal(h.storage.has("BYL_LAT"), false);
  h.changePermission("prompt");
  assert.equal(h.watches.length, 1, "permission changes must not retry a refusal in the same login");
  h.render({ sessionKey: "user:next-login" });
  assert.equal(h.watches.length, 2, "a new login can renew permission");
});

await test("a native refusal takes priority over an old grant without Permissions API", async () => {
  const h = createHarness({ permissionsSupported: false, stored: { [DECISION_KEY]: "denied" } });
  h.render({ rememberedConsent: true });
  await h.start();
  assert.equal(h.watches.length, 1);
});

await test("an explicit browser grant can supersede a remembered refusal", async () => {
  const h = createHarness({ stored: { [DECISION_KEY]: "denied" } });
  await h.start();
  await h.publish();
  assert.equal(h.storage.get(DECISION_KEY), "granted");
  assert.equal(h.storage.get("BYL_LAT"), "43.552");
});

await test("permission errors clear the cache even without Permissions API", async () => {
  const h = createHarness({ permissionsSupported: false });
  await h.start();
  await h.publish();
  h.fail(1);
  assert.equal(h.storage.has("BYL_LAT"), false);
  assert.equal(h.storage.get(DECISION_KEY), "denied");
  await h.publish();
  assert.equal(h.storage.has("BYL_LAT"), false);
});

await test("a permitted measurement is published without an external geocoding request", async () => {
  let calls = 0;
  const h = createHarness({ geocode: () => { calls++; throw Error("external lookup unexpected"); } });
  await h.start();
  await h.publish();
  assert.equal(h.storage.get("BYL_LAT"), "43.552");
  assert.equal(h.storage.has("BYL_CITY"), false);
  assert.equal(calls, 0);
});

for (const option of ["saveAnalytics", "enabled"]) {
  await test(`turning ${option} off clears cached coordinates and stops publication`, async () => {
    const h = createHarness();
    await h.start();
    await h.publish();
    const previousWatch = h.watches.at(-1);
    h.render({ [option]: false });
    assert.equal(h.storage.has("BYL_LAT"), false);
    assert.equal(h.storage.has(PAGE_LOAD_KEY), false);
    await previousWatch.success(sample);
    if (option === "saveAnalytics") await h.publish();
    assert.equal(h.storage.has("BYL_LAT"), false);
    assert.equal(h.events.length, 1);
  });


}


await test("diagnostics distinguish blocked permission from a renewal", async () => {
  const blocked = createHarness({ permission: 'denied' });
  await blocked.start();
  assert.equal(blocked.storage.get('BYL_GEO_STATUS'), 'browser_denied');
  const remembered = createHarness({ permission: 'prompt', stored: { [DECISION_KEY]: 'denied' } });
  await remembered.start();
  assert.ok(['pending','requesting'].includes(remembered.storage.get('BYL_GEO_STATUS')));
  assert.equal(remembered.watches.length, 1);
});

await test("a refusal can be renewed once per opening and login", async () => {
  for (const permissionsSupported of [true, false]) {
    const first = createHarness({ permission: "prompt", permissionsSupported });
    first.render({ sessionKey: "user:login-1" });
    await first.start();
    first.fail(1);
    first.render();
    const reload = createHarness({ permission: "prompt", permissionsSupported, stored: Object.fromEntries(first.storage) });
    reload.render({ sessionKey: "user:login-1" });
    await reload.start();
    assert.equal(reload.watches.length, 1, "new opening can ask again");
    reload.render({ sessionKey: "user:login-2" });
    assert.equal(reload.watches.length, 2, "new login can ask again");
  }
});

await test("a persisted grant overrides the refusal marker without a new prompt", async () => {
  const h = createHarness({ stored: { [DECISION_KEY]: "denied", BYL_GEO_REFUSED_SESSION_V1: "user:login-1" } });
  await h.start();
  assert.equal(h.watches.length, 1);
  await h.publish();
  assert.equal(h.storage.get(DECISION_KEY), "granted");
});

await test("blocked browsers never receive a native request, even at a new login", async () => {
  const h = createHarness({ permission: "denied" });
  await h.start();
  h.render({ sessionKey: "user:next-login" });
  assert.equal(h.watches.length, 0);
  assert.equal(h.render().permissionBlocked, true);
});

await test("browser-block help is shown once per login, including after a reload", async () => {
  const source = (await readFile(new URL("../src/utils/geolocationSession.js", import.meta.url), "utf8"))
    .replace(/^import .*;\n/gm, "").replace(/export /g, "");
  const stored = new Map();
  const context = vm.createContext({ Date, Math, localStorage: {
    getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value),
  } });
  const claim = () => vm.runInContext(`${source}; claimGeolocationHelp`, vm.createContext({ Date, Math, window: { sessionStorage: context.localStorage } }));
  assert.equal(claim()("user:login-1"), true);
  assert.equal(claim()("user:login-1"), false);
  assert.equal(claim()("user:login-2"), true);
});

await test("logging out after refusing does not reopen the native prompt", async () => {
  const h = createHarness({ permission: "prompt" });
  await h.start();
  h.fail(1);
  h.render({ sessionKey: "anonymous" });
  assert.equal(h.watches.length, 1);
  h.render({ sessionKey: "user:login-2" });
  assert.equal(h.watches.length, 2);
});
await test("one-shot location can retry after timeout even with browser permission granted", async () => {
  const h = createHarness();
  h.render({ watch: false });
  await h.start();
  assert.equal(h.watches.length, 1);
  h.fail(3);
  h.render().retryPermission();
  h.render();
  assert.equal(h.watches.length, 2);
  await h.publish();
  assert.equal(h.storage.get('BYL_LAT'), '43.552');
});
await test("late callbacks cannot publish coordinates across login sessions", async () => {
  const h = createHarness();
  h.render({ watch: false });
  await h.start();
  const oldRequest = h.watches[0];
  h.render({ sessionKey: "another-user:login-2" });
  const eventsBefore = h.events.length;
  await oldRequest.success(sample);
  assert.equal(h.storage.has("BYL_LAT"), false);
  assert.equal(h.events.length, eventsBefore);
  await h.publish();
  assert.equal(h.render().requestSessionKey, "another-user:login-2");
});
console.log(`${passed} geolocation lifecycle checks passed.`);
