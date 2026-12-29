// Isolated real media-panel benchmark. No app, Firebase, account or remote media.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {execFileSync, spawn} from 'node:child_process';
import {once} from 'node:events';
import {build} from 'vite';
const root=process.cwd(), folder=fs.mkdtempSync(path.join(os.tmpdir(),'byl-media-bench-'));
fs.symlinkSync(path.join(root,'node_modules'),path.join(folder,'node_modules'),'dir');
fs.mkdirSync(path.join(folder,'public'));
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=960x540:rate=24','-t','2','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',path.join(folder,'public/demo.mp4')]);
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=960x540','-frames:v','1',path.join(folder,'public/demo.jpg')]);
fs.copyFileSync('src/utils/visibleVideoPlayback.js',path.join(folder,'visibleVideoPlayback.js'));
const cases=[];
for(const page of ['ProgramView','AutoProgramPreview'])for(const version of ['before','after']){
 const file=`src/components/${page}.jsx`;
 const source=version==='before'?execFileSync('git',['show',`ccc4d725:${file}`],{encoding:'utf8'}):fs.readFileSync(file,'utf8');
 const helpers=version==='before'?source.slice(source.indexOf('function preloadImage('),source.indexOf('/* ---------------- media helpers')):'';
 const media=source.slice(source.indexOf('function MediaThumb('),source.indexOf('function ExerciseDetailsContent('));
 const spec=`${page}-${version}`;cases.push(spec);
 fs.writeFileSync(path.join(folder,spec+'.jsx'),`import React,{useEffect,useRef,useState,useMemo} from 'react';
import {Box,Flex,Image as ChakraImage,VStack,HStack,Heading,Text,useColorModeValue} from '@chakra-ui/react';
import {observeVisibleVideo} from './visibleVideoPlayback.js';
const useTranslation=()=>({t:(key,fallback)=>fallback||key});
const catalogPresentation=exercise=>exercise;
const extractExerciseMedia=exercise=>exercise.testMedia;
const resolveExerciseMediaReferences=async exercise=>exercise;
const resolveStorageUrl=async x=>x;
${helpers}\n${media}\nexport function Panel(props){return <ExerciseMediaPanel {...props} mini/>;}
export function SessionPreloads({exercises}){useEffect(()=>{${version==='before'?`exercises.slice(0,8).forEach(ex=>ex.testMedia.slice(0,3).forEach(m=>m.type==='image'?preloadImage(m.url):preloadVideo(m.url)));`:''}},[exercises]);return null;}`);
}
const imports=cases.map((c,i)=>`import {Panel as Panel${i},SessionPreloads as Preload${i}} from './${c}.jsx';`).join('\n');
fs.writeFileSync(path.join(folder,'index.html'),'<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="root"></div><script type="module" src="/entry.jsx"></script></body></html>');
fs.writeFileSync(path.join(folder,'entry.jsx'),`import React,{useLayoutEffect} from 'react';import{createRoot}from'react-dom/client';import{ChakraProvider,Box}from'@chakra-ui/react';
${imports}
const cases=${JSON.stringify(cases)}, panels=[${cases.map((_,i)=>'Panel'+i)}],preloads=[${cases.map((_,i)=>'Preload'+i)}];
const run=Number(new URLSearchParams(location.search).get('run')||0), index=run%4, Panel=panels[index],Preloads=preloads[index];
const exercises=Array.from({length:24},(_,i)=>({id:String(i),nom:'Exercice fictif '+i,media:{},testMedia:[0,1,2].map(j=>({type:i%2===0&&j===0?'video':'image',url:'/demo.'+(i%2===0&&j===0?'mp4':'jpg')+'?run='+run+'&i='+i+'&j='+j}))}));
const tasks=[];new PerformanceObserver(list=>tasks.push(...list.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:true});
const started=performance.now();let mountMs;
function App(){useLayoutEffect(()=>{mountMs=performance.now()-started;},[]);return <ChakraProvider><Preloads exercises={exercises}/><Box p="16px">{exercises.map(e=><Box key={e.id} height="280px" border="1px solid #ddd" p="16px" mb="12px"><Panel exercise={e} preferredSex="homme"/><b>{e.nom}</b><p>3 séries · 12 répétitions · 60 secondes de repos</p></Box>)}</Box></ChakraProvider>}
createRoot(document.getElementById('root')).render(<App/>);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function measure(){await sleep(1800);const initial={playing:[...document.querySelectorAll('video')].filter(v=>!v.paused).length,loadedImages:[...document.images].filter(i=>i.complete&&i.naturalWidth).length,resources:performance.getEntriesByType('resource').filter(e=>e.name.includes('/demo.')).length};
const frames=[];const begin=performance.now();let last=begin;await new Promise(resolve=>{function tick(now){frames.push(now-last);last=now;window.scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*Math.min(1,(now-begin)/2500));if(now-begin<2500)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});
await sleep(200);const long=tasks.filter(t=>t.start>=started);const sorted=frames.sort((a,b)=>a-b);const result={case:cases[index],run,mountMs,initial,scrollFrameP95:sorted[Math.floor(sorted.length*.95)],framesOver50ms:frames.filter(x=>x>50).length,frames:frames.length,longTaskCount:long.length,longTaskMs:long.reduce((s,t)=>s+t.duration,0),resources:performance.getEntriesByType('resource').filter(e=>e.name.includes('/demo.')).length};
await fetch('/result',{method:'POST',body:JSON.stringify(result)});if(run+1<20)location.href='/?run='+(run+1);}
measure().catch(e=>fetch('/result',{method:'POST',body:JSON.stringify({error:String(e),run})}));`);
await build({root:folder,configFile:false,logLevel:'error',build:{outDir:'dist',minify:true}});
const results=[];let finish;const done=new Promise(r=>finish=r);
const server=http.createServer((req,res)=>{
 if(req.url==='/result'){let body='';req.on('data',x=>body+=x);req.on('end',()=>{const result=JSON.parse(body);results.push(result);console.log(JSON.stringify(result));res.end('ok');if(results.length===20||result.error)finish();});return;}
 const relative=new URL(req.url,'http://local').pathname;const file=path.join(folder,'dist',relative==='/'?'index.html':relative);if(!fs.existsSync(file)){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'self'");
 res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.js')?'text/javascript':file.endsWith('.mp4')?'video/mp4':file.endsWith('.jpg')?'image/jpeg':'text/css');
 res.setHeader('Cache-Control',relative.startsWith('/demo.')?'public,max-age=3600':'no-store');
 const size=fs.statSync(file).size;let start=0,end=size-1;
 if(req.headers.range){const m=/bytes=(\d+)-(\d*)/.exec(req.headers.range);if(m){start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),end):end;res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);}}
 res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Length',end-start+1);fs.createReadStream(file,{start,end}).pipe(res);
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--no-first-run','--disable-sync','--disable-background-networking','--autoplay-policy=no-user-gesture-required','--window-size=540,900','--user-data-dir='+path.join(folder,'profile'),'http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
const timer=setTimeout(()=>finish(),150000);
try {await done;fs.writeFileSync(path.join(root,'docs/agents/program-media-benchmark-2026-12-09/results.json'),JSON.stringify({environment:'macOS headless Chrome 540x900; local synthetic media; real extracted media panels; 5 runs per variant; not iPad or full app',baseline:'ccc4d725',samples:results},null,2));if(results.length!==20)throw Error('Incomplete benchmark: '+results.length);}finally{clearTimeout(timer);chrome.kill();server.closeAllConnections();server.close();}
