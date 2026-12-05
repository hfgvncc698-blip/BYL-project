import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('calendar dashboard pacing, hidden tabs, calendar edits and quota recovery', async () => {
  const url = new URL('../src/utils/useClubCalendarPeriod.js', import.meta.url);
  const encode = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
  const stubs = {
    react: 'export const useRef=v=>({current:v});export const useState=v=>{const cell={value:v};globalThis.__calendarStates.push(cell);return [v,next=>{cell.value=typeof next==="function"?next(cell.value):next}];};export function useEffect(fn){globalThis.__calendarCleanups.push(fn());}',
    './api': 'export const apiFetch=(...args)=>globalThis.__calendarRead(...args);',
  };
  const src = (await readFile(url,'utf8')).replace(/(from\s*)(['"])([^'"]+)\2/g,
    (_, prefix, quote, path) => prefix + JSON.stringify(stubs[path] ? encode(stubs[path]) : new URL(path,url).href));

  let now=1000, sequence=0;
  let quotaUntil=0;
  const timers=new Map();
  const calls=[];
  const old={window:globalThis.window,document:globalThis.document,setTimeout,clearTimeout,now:Date.now};
  const page = Object.assign(new EventTarget(),{visibilityState:'visible'});
  const browser = Object.assign(new EventTarget(),{navigator:{onLine:true}});
  globalThis.window=browser;globalThis.document=page;globalThis.__calendarCleanups=[];globalThis.__calendarStates=[];
  Date.now=()=>now;
  globalThis.setTimeout=(fn,ms)=>{timers.set(++sequence,{fn,at:now+ms});return sequence;};
  globalThis.clearTimeout=id=>timers.delete(id);
  globalThis.__calendarRead=async(path,{signal})=>{
    calls.push({path,signal,at:now});
    if(now<quotaUntil)throw Object.assign(Error('quota'),{status:429,retryAt:quotaUntil});
    return {revision:'stable',appointments:[]};
  };
  async function advance(to){
    for(;;){
      await Promise.resolve();
      const entry=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      if(!entry||entry[1].at>to)break;
      timers.delete(entry[0]);now=entry[1].at;entry[1].fn();await Promise.resolve();
    }
    now=to;await Promise.resolve();
  }
  try{
    const {useClubCalendarPeriod}=await import(encode(src));
    const date=new Date(2026,11,5);
    const week=useClubCalendarPeriod(true,x=>x,date,'week','demo','dashboard');
    const upcoming=useClubCalendarPeriod(true,x=>x,date,'upcoming','demo','upcoming');
    browser.dispatchEvent(new Event('focus'));browser.dispatchEvent(new Event('online'));
    await advance(61_000);
    assert.equal(calls.length,3, 'two initial reads and one new week read');
    assert(calls.every(r=>r.path.includes('immediate=1')), 'dashboard reads do not create long polls');
    await advance(121_000);
    assert.equal(calls.length,5,'week twice and upcoming once after initial pair');

    page.visibilityState='hidden';page.dispatchEvent(new Event('visibilitychange'));
    browser.dispatchEvent(new Event('focus'));browser.dispatchEvent(new Event('online'));
    await advance(420_000);
    assert.equal(calls.length,5,'zero hidden requests');
    page.visibilityState='visible';page.dispatchEvent(new Event('visibilitychange'));
    browser.dispatchEvent(new Event('focus'));browser.dispatchEvent(new Event('online'));
    await advance(420_000);
    assert.equal(calls.length,7,'one refresh per snapshot when returning');
    week.refresh();upcoming.refresh();await advance(420_000);
    assert.equal(calls.length,9,'one read per snapshot after a confirmed edit');

    quotaUntil=600_000;
    week.refresh();await advance(420_000);
    assert.equal(calls.length,10);
    const paused = globalThis.__calendarStates[0].value;
    assert.equal(paused.paused,true);
    assert.equal(paused.confirmed,true,'a quota pause keeps the confirmed week');
    assert.equal(paused.error,undefined,'quota is an automatic pause, not a calendar error');
    browser.dispatchEvent(new Event('focus'));browser.dispatchEvent(new Event('online'));
    await advance(599_999);
    // The upcoming refresh may independently discover the same test throttle.
    assert.equal(calls.filter(r=>!r.path.includes('upcoming=1')).length,6);
    await advance(600_000);
    assert.equal(calls.filter(r=>!r.path.includes('upcoming=1')).length,7,'week retries only when allowed');
    assert.equal(globalThis.__calendarStates[0].value.paused,undefined,'the calendar resumes with no stale pause');
    quotaUntil=750_000;
    useClubCalendarPeriod(true,x=>x,new Date(2026,11,12),'week','demo','dashboard');
    await advance(600_000);
    const cold = globalThis.__calendarStates[2].value;
    assert.equal(cold.paused,true);
    assert.equal(cold.confirmed,false,'a blocked first load is not an empty calendar');
    quotaUntil=0;

    for(const cleanup of globalThis.__calendarCleanups.splice(0))cleanup?.();
    const beforeLive=calls.length;
    let pendingSignal;
    globalThis.__calendarRead=(path,{signal})=>{
      calls.push({path,signal,at:now});
      if(path.includes('immediate=1'))return Promise.resolve({revision:'stable',appointments:[]});
      pendingSignal=signal;
      return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}));
    };
    useClubCalendarPeriod(true,x=>x,date,'week','demo','live');
    await advance(604_000);
    assert.equal(calls.length,beforeLive+2,'dedicated calendar still uses live long polling');
    assert(calls.at(-1).path.includes('revision=stable'));
    assert(!calls.at(-1).path.includes('immediate=1'));
    browser.dispatchEvent(new Event('focus'));browser.dispatchEvent(new Event('online'));
    assert.equal(calls.length,beforeLive+2,'focus cannot replace a live request');
    page.visibilityState='hidden';page.dispatchEvent(new Event('visibilitychange'));
    assert.equal(pendingSignal.aborted,true,'in-flight poll is cancelled as the tab hides');
    await advance(664_000);
    assert.equal(calls.length,beforeLive+2);
  }finally{
    for(const cleanup of globalThis.__calendarCleanups)cleanup?.();
    delete globalThis.__calendarCleanups;delete globalThis.__calendarStates;delete globalThis.__calendarRead;
    for(const name of ['window','document','setTimeout','clearTimeout']) {
      if(old[name]===undefined)delete globalThis[name];else globalThis[name]=old[name];
    }
    Date.now=old.now;
  }
});
