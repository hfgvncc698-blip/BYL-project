import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import { performance } from 'node:perf_hooks';
const base = 'a1b8f1d935dd9fc9e656859e5b7c9d7d871a30fe';
const read = name => readFileSync(`src/${name}`, 'utf8');
const before = name => execFileSync('git', ['show', `${base}:src/${name}`], { encoding: 'utf8' });
const flush = async () => { for (let i=0;i<20;i++) await Promise.resolve(); };
function profileHarness(source, coach = false) {
  const marker = coach ? '      setCoachData(null);' : '      setKind(null);';
  const start = source.lastIndexOf('  useEffect(() => {', source.indexOf(marker));
  const end = source.indexOf('  }, [id, reloadTick]);', start) + '  }, [id, reloadTick]);'.length;
  const reads = [], state = {}, pending = [];
  let cleanup;
  const setters = [...source.slice(start,end).matchAll(/\b(set\w+)\(/g)].map(m=>m[1]);
  const context = { id: 'synthetic', reloadTick: 0, db: {}, console, Promise,
    useEffect: fn => { cleanup = fn(); },
    doc: (_db, ...path) => path.join('/'),
    collection: (_db, ...path) => path.join('/'), query: (...args) => args,
    where: (...a) => a, orderBy: (...a) => a, limit: n=>n,
    getDoc: path => new Promise(resolve => reads.push({path, resolve})),
    getDocs: () => new Promise(resolve => pending.push(resolve)),
    loadClientPrograms: () => new Promise(resolve => pending.push(resolve)),
    ...Object.fromEntries(setters.map(name=>[name, value=>{state[name]=value;}])),
  };
  vm.runInNewContext(source.slice(start,end), context);
  return {reads,state,pending,stop:()=>cleanup(), resolveRead(i, exists=true) { reads[i].resolve({ exists:()=>exists, id:'synthetic', data:()=>({firstName:'Example'}) }); }};
}
for (const name of ['AdminClient','AdminCoach']) {
 const source = read(`pages/${name}.jsx`);
 const h = profileHarness(source, name==='AdminCoach');
 assert.equal(h.reads.length, 2, 'identity reads start concurrently');
 h.resolveRead(0); h.resolveRead(1); await flush();
 assert.equal(h.state.setLoading, false, 'profile visible while details unresolved');
 assert.equal(h.state.setLoadedProfileId, 'synthetic');
 assert.ok(h.pending.length);
 assert.equal(h.state[name==='AdminCoach'?'setDetailsLoading':'setProgramsLoading'],true);
 h.stop();
 const prev = JSON.stringify(h.state);
 h.pending[0]({forEach(){}}); await flush();
 assert.equal(JSON.stringify(h.state), prev, 'unmounted profile ignores late details');
 const old = profileHarness(before(`pages/${name}.jsx`),name==='AdminCoach');
 assert.equal(old.reads.length,1);
 old.resolveRead(0); await flush(); old.resolveRead(1); await flush();
 assert.equal(old.state.setLoading,true,'baseline waits for details');
 old.stop();
 assert.ok(source.includes('loading || loadedProfileId !== id'), 'route identity guard');
}
const client = read('pages/AdminClient.jsx');
const helpers = client.slice(client.indexOf('async function loadClientPrograms'), client.indexOf('export default function AdminClient'));
let sessionReads = 0;
const ctx = { db:{}, collection:(_db,...path)=>path.join('/'),
 getDocs: async path => { if(path.endsWith('sessionsEffectuees')) sessionReads++;
   return {forEach: fn=>{if(!path.endsWith('sessionsEffectuees')) for(let i=0;i<20;i++)fn({id:`p${i}`,data:()=>({})});}}; },
};
vm.createContext(ctx); vm.runInContext(helpers,ctx);
assert.equal((await ctx.loadClientPrograms('synthetic',{enrichSessions:false})).length,20);
assert.equal(sessionReads,0);
assert.equal((await ctx.loadClientPrograms('synthetic')).length,20);
assert.equal(sessionReads,20,'displayed programmes retain latest-session enrichment');
const dashboard = read('components/AdminDashboard.jsx');
assert.ok(!dashboard.includes('getCountFromServer'), 'reuse already loaded collection sizes');
function searchHarness(source, current) {
 const start=source.indexOf(current?'  const quickSearchIndex =':'  const quickSearchResults =');
 const code=source.slice(start,source.indexOf('  const displayedSearchResults',start));
 let slots=[], cursor=0;
 const context={ clientsRows:Array.from({length:10000},(_,i)=>({id:`c${i}`,name:`Example ${i}`,email:`person${i}@example.test`})),coaches:[],clubRows:[],asArray:v=>Array.isArray(v)?v:[],searchTerm:'',
 useMemo(fn,deps){const i=cursor++;const old=slots[i]; if(old && deps.every((d,j)=>d===old.deps[j]))return old.value;const value=fn();slots[i]={deps,value};return value;}};
 vm.createContext(context);
 const run=vm.runInContext(`(function(){${code};return quickSearchResults;})`,context);
 return term=>{context.searchTerm=term;cursor=0;return run();};
}
const oldSearch=searchHarness(before('components/AdminDashboard.jsx'),false), newSearch=searchHarness(dashboard,true);
for(const term of ['','example','example 99','missing','PERSON23',' c100 ']) assert.equal(JSON.stringify(newSearch(term)),JSON.stringify(oldSearch(term)));
const bench = fn=>{const start=performance.now();for(let i=0;i<100;i++)fn(`Example ${i}`);return performance.now()-start;};
const oldMs=bench(oldSearch),newMs=bench(newSearch);
console.log(`PASS profiles: 2 serial identity reads → 1 parallel round; details no longer block rendering.`);
console.log(`PASS unified-profile count: 20 programme session queries → 0; displayed history unchanged.`);
console.log(`PASS dashboard: 2 redundant count requests removed; search results equivalent.`);
console.log(`Synthetic search, 10,000 rows / 100 terms: ${oldMs.toFixed(1)} ms → ${newMs.toFixed(1)} ms (index built before timing; not a device/network measurement).`);
