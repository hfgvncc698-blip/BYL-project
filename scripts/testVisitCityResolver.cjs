const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { createCityResolver, enrichRecordedCity, canResolveRecordedCity } = require('../backend/utils/visitCityResolver');
(async () => {
 let calls=0, clock=0;
 const resolver=createCityResolver(async input=>{calls++;assert.deepEqual(Object.keys(input).sort(),['lat','lng']);return {city:'Paris',country:'fr',provider:'mock',address:'must not escape'};}, {now:()=>clock,pause:async ms=>{clock+=ms;}});
 const [a,b]=await Promise.all([resolver({lat:48.85,lng:2.35}),resolver({lat:48.85,lng:2.35})]);
 assert.equal(calls,1);assert.deepEqual(a,b);assert.equal(a.address,undefined);
 await resolver({lat:48.85,lng:2.35}); assert.equal(calls,1);
 assert.equal(await resolver({lat:0,lng:0}),null);assert.equal(await resolver({lat:NaN,lng:2}),null);
 let release;
 const slow=createCityResolver(()=>new Promise(r=>{release=r;}),{maxPending:1,pause:async()=>{},deadlineMs:10});
 const pending=slow({lat:1,lng:2}); await Promise.resolve();await Promise.resolve();
 assert.equal(await slow({lat:3,lng:4}),null,'queue bounded');
 assert.equal(await pending,null,'caller deadline bounded');release(null);
 const event={uid:'synthetic',visitorId:'uid:synthetic',analyticsAllowed:true,locationConsentVersion:2,geoSource:'browser',geoStatus:'granted',lat:48.85,lng:2.35,geoCapturedAt:new Date(1000),city:'unknown',country:'UN'};
 const writes=[];let current={...event};const db={runTransaction:async fn=>fn({get:async()=>({data:()=>current}),set:(_ref,patch)=>{writes.push(patch);current={...current,...patch};}})};
 for(const patch of [{analyticsAllowed:false},{locationConsentVersion:null},{uid:'other'},{geoSource:'network'},{lat:0,lng:0}])assert.equal(canResolveRecordedCity({...event,...patch}),false);
 assert.equal(await enrichRecordedCity(db,{}, {...event,analyticsAllowed:false},()=>{throw Error('must not call');}),null);
 await enrichRecordedCity(db,{},event,resolver);assert.equal(writes.length,1);
 assert.deepEqual(Object.keys(writes[0]).sort(),['city','country','reverseGeocodingProvider']);
 for(const patch of [{lat:49},{uid:'other',visitorId:'uid:other'},{geoCapturedAt:new Date(2000)},{analyticsAllowed:false}]) {
  current={...event,...patch}; assert.equal(await enrichRecordedCity(db,{},event,resolver),null);
 }
 assert.equal(writes.length,1,'no stale writes');
 const source=fs.readFileSync('backend/routes/analytics.js','utf8');
 const start=source.indexOf('    const resolvedCity =');const end=source.indexOf('    const requestedVisitorId',start);
 for(const flags of [[true,true,true],[false,true,true],[true,false,true],[true,true,false]]) {
  let hits=0;const ctx={hasUsableCoords:flags[0],locationConsent:flags[1],analyticsAllowed:flags[2],lat:48.85,lng:2.35,resolveVisitCity:async()=>{hits++;return a;}};
  const result=await vm.runInNewContext(`(async()=>{${source.slice(start,end)};return {city,country};})()`,ctx);
  assert.equal(hits,flags.every(Boolean)?1:0);assert.equal(result.city,hits?'Paris':'unknown');
 }
 const reverse=source.slice(source.indexOf('async function reverseGeocode'),source.indexOf('async function geocodeCity'));
 let network=0;
 const ctx={process:{env:{}},AbortController,setTimeout,clearTimeout,fetch:()=>{network++;throw Error('no public fallback');}};
 await vm.runInNewContext(`${reverse};reverseGeocode({lat:48.85,lng:2.35,allowPublicFallback:false})`,ctx);
 assert.equal(network,0);
 console.log('PASS city resolution: consent/freshness guards, shared cache, bounded queue/deadline, city-only result, no public fallback, transactional stale-result isolation.');
})().catch(error=>{console.error(error);process.exitCode=1;});
