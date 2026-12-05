import {useEffect,useRef,useState} from 'react';
import {apiFetch} from './api';
import {calendarWindow} from './calendarWindow.mjs';
import {calendarPollDelay,calendarRetryDelay,retryDeadline} from './apiRateLimit.mjs';

const empty=[];
export const clubCalendarRefreshMs={dashboard:60_000,upcoming:120_000};
export function useClubCalendarPeriod(enabled,urlFor,date,view,scope,mode='live'){
  const [from,to]=calendarWindow(date,view);
  const path=urlFor('/clubs/calendar-period?from='+from+'&to='+to+(view==='upcoming'?'&upcoming=1':''));
  const key=JSON.stringify([scope,path]);
  const cache=useRef(new Map());
  const refresh=useRef(null);
  const [state,setState]=useState(null);

  useEffect(()=>{
    if(!enabled)return;
    let active=true,denied=false,controller=null,timer=null,attempt=0,lastConfirmation=null,retryAt=0;
    const interval=clubCalendarRefreshMs[mode]||null;
    const canRead=()=>active&&!denied&&document.visibilityState!=='hidden'&&window.navigator.onLine!==false;
    function clearPending(){if(timer!==null)clearTimeout(timer);timer=null;}
    function pause(){
      clearPending();
      const request=controller;controller=null;request?.abort();
    }
    function schedule(delay,immediate){
      clearPending();
      if(canRead())timer=setTimeout(()=>{timer=null;void load(immediate);},delay);
    }
    async function load(immediate){
      if(!canRead()||controller)return;
      const started=Date.now();
      if(retryAt>started){schedule(calendarRetryDelay({retryAt,now:started}),true);return;}
      const request=new AbortController();controller=request;
      const known=cache.current.get(key);
      try{
        const data=await apiFetch(path+(known?'&revision='+encodeURIComponent(known.revision):'')+((immediate||interval)?'&immediate=1':''),{signal:request.signal});
        if(!active||request!==controller)return;
        const row={key,revision:data.revision,appointments:data.unchanged?known?.appointments||empty:data.appointments};
        cache.current.delete(key);cache.current.set(key,row);
        if(cache.current.size>8)cache.current.delete(cache.current.keys().next().value);
        // Keep the dashboard still when the server confirms the same items.
        setState(prev=>data.unchanged&&prev?.key===key&&!prev.error&&!prev.paused&&prev.revision===data.revision?prev:row);
        attempt=0;retryAt=0;lastConfirmation=Date.now();
        schedule(interval??calendarPollDelay(started),false);
      }catch(e){
        if(!active||request!==controller)return;
        if([401,403,404].includes(e.status)){
          denied=true;cache.current.clear();setState({key,error:true,denied:true,appointments:empty});return;
        }
        if(e.status===429){
          retryAt=Number.isFinite(e.retryAt)?e.retryAt:retryDeadline(null);
          setState({key,paused:true,confirmed:Boolean(known),appointments:known?.appointments??empty});
        } else {
          setState({key,error:true,appointments:known?.appointments??empty});
        }
        schedule(calendarRetryDelay({retryAt,attempt:attempt++}),true);
      }finally{if(controller===request)controller=null;}
    }
    // Focus, visibility and online often fire together. Never interrupt a read
    // or an existing timer on focus alone, and never wake the hidden tab.
    function resume(){
      if(!canRead()){pause();return;}
      if(controller||timer!==null)return;
      const age=lastConfirmation===null?Infinity:Date.now()-lastConfirmation;
      const remaining=(interval??24_000)-age;
      if(remaining>0)schedule(remaining,false);
      else void load(true);
    }
    function visibility(){
      if(document.visibilityState==='hidden'){pause();return;}
      if(lastConfirmation!==null&&Date.now()-lastConfirmation>=15_000){
        lastConfirmation=null;
      }
      resume();
    }
    function invalidate(){
      lastConfirmation=null;
      pause();
      if(canRead())void load(true);
    }
    refresh.current=invalidate;
    resume();
    window.addEventListener('online',resume);
    window.addEventListener('offline',pause);
    window.addEventListener('focus',resume);
    document.addEventListener('visibilitychange',visibility);
    return ()=>{
      active=false;refresh.current=null;pause();
      window.removeEventListener('online',resume);
      window.removeEventListener('offline',pause);
      window.removeEventListener('focus',resume);
      document.removeEventListener('visibilitychange',visibility);
    };
  },[enabled,path,key,mode]);

  const result=enabled&&state?.key===key?state:{appointments:empty,loading:enabled};
  return {...result,refresh:()=>refresh.current?.()};
}
