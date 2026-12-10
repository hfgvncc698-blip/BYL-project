import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync('src/pages/AdminGeo.jsx','utf8');
const code=source.slice(source.indexOf('  const aggByGeoId ='),source.indexOf('  // KPI (global)'));
const visit=(id,person,day='2026-12-10')=>({id,visitorId:person,source:'event',city:'Paris',country:'FR',lat:48.85,lng:2.35,lastSeenAt:`${day}T12:00:00Z`});
function run(metric,windowKey='today',extra={}) {
 const context={windowKey,metric,citiesBase:[],geoDaily:[],recentVisitors:[visit('a','one'),visit('a','one'),visit('b','one'),visit('c','two'),visit('d','one','2026-12-09')],
 daySet:windowKey==='all'?null:new Set(windowKey==='today'?['2026-12-10']:['2026-12-09','2026-12-10']),
 toDate:value=>new Date(value),fmtDay:date=>date.toISOString().slice(0,10),useMemo:fn=>fn(),
 cleanText:(v,_max,f)=>String(v||f),isKnownGeo:(country,city)=>country!=='UN'&&city!=='unknown',makeGeoId:()=> 'FR-paris',isNullIsland:(a,b)=>a===0&&b===0,...extra};
 return vm.runInNewContext(`${code};cities`,context);
}
assert.equal(run('uv')[0].value,2);assert.equal(run('pv')[0].value,3);
assert.equal(run('uv','7d')[0].value,3,'daily uniques summed over days');
assert.equal(run('uv','all')[0].value,2,'all-time visitor deduplication');
assert.equal(run('pv','all')[0].value,4);
assert.equal(run('uv')[0].city,'Paris');
assert.equal(run('uv','today',{geoDaily:[{geoId:'FR-paris',day:'2026-12-10',uniqueVisitors:10} ]})[0].value,10,'never double add existing aggregate');
assert.equal(run('uv','today',{recentVisitors:[{...visit('x','one'),city:'unknown',country:'UN'}]}).length,0);
for(const path of ['index.html','nginx/boostyourlife-security-headers.conf']) {
 const csp=readFileSync(path,'utf8');assert.ok(csp.includes('https://tile.openstreetmap.org'));assert.ok(!csp.includes('https://*.tile.openstreetmap.org'));
}
const map=readFileSync('src/components/admin/LocalMapBackground.jsx','utf8');
assert.ok(map.includes('<TileLayer'));assert.ok(map.includes('OpenStreetMap</a>'));assert.ok(!map.includes('GeoJSON'));
console.log('PASS city table: historical named visits, PV/UV identity deduplication, period filters, canonical counts not doubled, detailed tiles and exact CSP.');
