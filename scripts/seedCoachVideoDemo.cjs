// Local video workspace only. The names and all records below are invented.
// No application module, SMTP transport, production credential or dotenv is loaded.
const assert = require('node:assert/strict');
const PROJECT = 'demo-byl-video';
const UID = 'video-coach';
const EMAIL = 'alexandre.martin@example.test';
const PASSWORD = 'BylVideo-Local-2026!';
function guard() {
  assert.equal(process.env.GCLOUD_PROJECT, PROJECT, 'Only the dedicated video demo project is permitted');
  for (const key of ['FIRESTORE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST']) assert.match(process.env[key] || '', /^127\.0\.0\.1:\d+$/, 'Both loopback emulators are mandatory');
}
const PEOPLE = [
 ['Léa','Moreau','Femme',168,64,'1994-04-12'],['Hugo','Laurent','Homme',180,79,'1991-09-21'],
 ['Camille','Bernard','Femme',165,61,'1997-02-08'],['Nathan','Petit','Homme',176,75,'1989-06-17'],
 ['Chloé','Robert','Femme',170,67,'1995-11-03'],['Lucas','Morel','Homme',183,84,'1992-03-26'],
 ['Emma','Durand','Femme',166,65,'1990-07-14'],['Jules','Simon','Homme',178,81,'1987-05-09'],
 ['Manon','Roux','Femme',163,59,'1996-12-19'],['Arthur','Lefèvre','Homme',182,86,'1985-08-23'],
 ['Inès','Garnier','Femme',169,68,'1993-10-06'],['Thomas','Leroy','Homme',175,77,'1988-01-30'],
];
const slug = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-');
const fs = require('node:fs');
const path = require('node:path');
const LIBRARY = {
 training:require('../training.json').exercices,warmup:require('../warmup.json').echauffement,
 cooldown:require('../cooldown.json').cooldown,ergometre:require('../ergometre.json'),
};
// Reviewed explicit matches; normalization handles macOS Unicode filenames only.
const CATALOG = [
 ['squat','training','T005','squat goblet'],['press','training','T036','développé couché haltères'],
 ['row','training','T212','rowing poulie basse'],['hinge','training','T267','romanian deadlift'],
 ['pull','training','T195','tirage vertical pronation poulie'],['lunge','training','T006','Fentes'],
 ['shoulder','training','T141','développé militaire haltères assis'],['bridge','training','T012','hip thrust'],
 ['plank','training','T243','gainage ventrale sur coude'],['deadbug','training','T247','gainage latéral sur coude'],
 ['curl','training','T103','curl alternés haltères'],['triceps','training','T089','extension triceps à la corde'],
 ['legpress','training','T026','presse à jambes'],['legcurl','training','T019','leg curl assis'],
 ['bike','ergometre','ER010','vélo'],['walk','ergometre','ER017','marche inclinée'],['rowing','ergometre','ER001','rameur'],
 ['jacks','warmup','E001','jumping jacks'],['arms','warmup','E007','rotations avant'],['trunk','warmup','E018','rotation du tronc'],
 ['child','cooldown','C001',"Posture de l'enfant"],['quadstretch','cooldown','C049','stretching quadriceps en tirant le pied'],
 ['hamstretch','cooldown','C060','Stretching ischio-jambiers assis jambes tendues'],['cheststretch','cooldown','C112','Stretching pectoraux debout bras contre un mur'],
];
let mediaManifestCache;
function buildMediaManifest() {
 if(mediaManifestCache)return mediaManifestCache.map(entry=>({...entry}));
 const downloads=path.join(require('node:os').homedir(),'Downloads'),directories=fs.readdirSync(downloads);
 mediaManifestCache=CATALOG.flatMap(([,collection,id,folder])=>{
  const name=directories.find(dir=>dir.normalize('NFC')===folder.normalize('NFC'));assert(name,`Missing media folder: ${folder}`);
  const source=LIBRARY[collection].find(ex=>ex.id===id);assert(source,id);
  const entries=['homme','femme'].flatMap(gender=>['depart','arrivee'].flatMap(position=>{
   const filename=`${gender}-${position}.png`,sourcePath=path.join(downloads,name,filename);
   return fs.existsSync(sourcePath)?[{exerciseId:id,collection,nom:source.nom,filename,sourcePath,url:`/demo-exercises/${id}/${filename}`}]:[];
  }));
  assert(entries.some(entry=>entry.filename==='homme-depart.png'),id);
  assert(entries.some(entry=>entry.filename==='femme-depart.png'),id);
  return entries;
 });return mediaManifestCache.map(entry=>({...entry}));
}
function exercise(key, {sets=3,reps=10,rest=75,weight=0,duration=0}={}) {
 const entry=CATALOG.find(row=>row[0]===key);assert(entry,key);
 const [,collection,id]=entry,source=LIBRARY[collection].find(ex=>ex.id===id);assert(source,id);
 if(['plank','deadbug'].includes(key)&&!duration)duration=30;
 const timed=duration>0;
 const optionsOrder=timed?['Séries','Durée (min:sec)','Repos (min:sec)']:['Séries','Répétitions','Charge (kg)','Repos (min:sec)','Tempo'];
 const details=Array.from({length:sets},()=>({'Répétitions':timed?0:reps,'Charge (kg)':weight,'Repos (min:sec)':rest,'Durée (min:sec)':duration,Tempo:'2-0-1-0'}));
 const stagedMedia=require('../docs/agents/coach-video-demo-2026-12-01/media/manifest.json').media;
 const media=Object.fromEntries(['homme','femme'].map(gender=>[gender,{images:stagedMedia.filter(item=>item.exerciseId===id&&path.basename(item.file).startsWith(gender+'-')).map(item=>({key:item.file.includes('-depart')?'depart':'arrivee',url:`http://127.0.0.1:5180/demo-exercises/${id}/${path.basename(item.file)}`}))}]));
 assert(media.homme.images.length&&media.femme.images.length,`Missing staged images: ${id}`);
 return {...source,id,exerciseId:id,sourceId:id,collection,sourceCollection:collection,media,optionsOrder,series:sets,'Séries':sets,repetitions:timed?0:reps,'Répétitions':timed?0:reps,charge:weight,'Charge (kg)':weight,
  repos:rest,'Repos (min:sec)':rest,duree:duration,'Durée (min:sec)':duration,tempo:'2-0-1-0',Tempo:'2-0-1-0',
  sets:details.map(row=>({reps:row['Répétitions'],weight,rest,duration,tempo:row.Tempo})),seriesDetails:details};
}
const SECTION_KEYS=['echauffement','corps','bonus','retourCalme'];
function flattenDemoSession(session){return SECTION_KEYS.flatMap(sectionKey=>(session[sectionKey]||[]).map((exercise,index)=>({exercise,sectionKey,index})));}
function session(name, items) {
 const cardio=/Endurance régulière|Cardio varié/.test(name),lower=/Bas du corps/.test(name),upper=/Haut du corps/.test(name);
 const bonusItems=items.filter(ex=>['T243','T247'].includes(ex.id));
 const body=items.filter(ex=>!['T243','T247'].includes(ex.id));
 if(!cardio){
  const extras=lower?['legpress','legcurl','bridge','lunge']:upper?['pull','shoulder','curl','triceps']:['pull','legcurl','shoulder','legpress'];
  for(const key of extras){if(body.length>=5)break;const ex=exercise(key,{weight:key==='legpress'?35:key==='legcurl'?15:8});if(!body.some(item=>item.id===ex.id))body.push(ex);}
 }
 const restart=/Bouger en confiance|Mobilité et tonus/.test(name);
 const sections={echauffement:[exercise(cardio||restart?'walk':upper?'rowing':'bike',{sets:1,duration:300,rest:30}),exercise(lower?'trunk':'arms',{sets:1,duration:60,rest:20})],corps:body,
  bonus:bonusItems.length?bonusItems:[exercise('plank',{sets:2,duration:30,rest:30})],
  retourCalme:[exercise(lower?'quadstretch':'cheststretch',{sets:1,duration:30,rest:10}),exercise(lower?'hamstretch':'child',{sets:1,duration:40,rest:0})]};
 return {name,title:name,useSections:true,...Object.fromEntries(SECTION_KEYS.map(sectionKey=>[sectionKey,sections[sectionKey].map((ex,index)=>({...ex,instanceId:`${slug(name)}-${sectionKey}-${index}`,notes:sectionKey==='corps'?'Conserver une exécution contrôlée et régulière.':'Respirer régulièrement et respecter une amplitude confortable.'}))]))};
}
function performanceSnapshots(session, passage) {
 return flattenDemoSession(session).map(({exercise:ex,sectionKey,index:sectionIndex},exerciseIndex)=>{
  const sets=ex.sets.map((planned,index)=>{
   const timed=planned.duration>0,reps=timed?null:Math.max(1,planned.reps-2+passage-(index===ex.sets.length-1?1:0));
   const chargeKg=timed?null:(planned.weight>0?Math.max(1,planned.weight-2+passage):0);
   const durationSec=timed?Math.round(planned.duration*(0.9+passage*0.05)):0;
   const restSec=planned.rest,values={};
   const metric=(label,raw,time=false)=>{values[label]={label,raw,display:time?`${Math.floor(raw/60)}:${String(raw%60).padStart(2,'0')}`:String(raw)};};
   if(reps!==null){metric('Répétitions',reps);metric('Charge (kg)',chargeKg);metric('Tempo',planned.tempo);}
   if(durationSec)metric('Durée (min:sec)',durationSec,true);
   if(restSec)metric('Repos (min:sec)',restSec,true);
   return {setIndex:index+1,values,...(reps!==null?{reps,chargeKg,tempo:planned.tempo}:{}),...(durationSec?{durationSec}:{}),...(restSec?{restSec,plannedRestSec:restSec}:{})};
  });
  const actualSeconds=sets.reduce((sum,set,index)=>sum+(set.durationSec||set.reps*3)+(index<sets.length-1?(set.restSec||0):0),0);
  const plannedSeconds=ex.sets.reduce((sum,set,index)=>sum+(set.duration||set.reps*3)+(index<ex.sets.length-1?set.rest:0),0);
  const totalReps=sets.reduce((sum,set)=>sum+(set.reps||0),0),totalVolumeKg=sets.reduce((sum,set)=>sum+(set.reps||0)*(set.chargeKg||0),0);
  const topSet=sets.reduce((best,set)=>!best||(set.chargeKg||0)>(best.chargeKg||0)||((set.chargeKg||0)===(best.chargeKg||0)&&(set.reps||0)>(best.reps||0))?set:best,null);
  return {exerciseIndex,sectionKey,sectionIndex,exerciseId:ex.id,exerciseIds:[ex.id],instanceId:ex.instanceId,exerciseName:ex.nom,exerciseNames:[ex.nom],optionsOrder:ex.optionsOrder,configuredSeriesDiff:false,seriesDiff:false,performedSetsAreDifferent:sets.some(set=>set.reps!==sets[0].reps),sets,
   summary:{totalSets:sets.length,...(totalReps?{totalReps}:{}),...(totalVolumeKg?{totalVolumeKg}:{}),topSet},timing:{exerciseIndex,plannedSeconds,actualSeconds}};
 });
}
function buildDataset(anchor = new Date()) {
 const day=new Date(anchor);assert(Number.isFinite(day.getTime()));day.setHours(0,0,0,0);
 const at=(offset,hour=9,minute=0)=>{const d=new Date(day);d.setDate(d.getDate()+offset);d.setHours(hour,minute,0,0);return d;};
 const createdAt=at(-35),now=at(0,8);
 const docs=[];const put=(path,value)=>{docs.push({path,value});};
 const templates=[
  {id:'video-fullbody',name:'Force & équilibre — 3 séances',goal:'prise_de_masse',sessions:[
   session('Full body A — Fondations',[exercise('squat',{weight:12}),exercise('press',{weight:8}),exercise('row',{weight:20}),exercise('plank',{sets:3,duration:30,rest:45})]),
   session('Full body B — Chaîne postérieure',[exercise('hinge',{weight:16}),exercise('pull',{weight:25}),exercise('shoulder',{weight:6}),exercise('deadbug',{reps:10,rest:45})]),
   session('Full body C — Stabilité',[exercise('lunge',{weight:6,reps:10}),exercise('press',{weight:8}),exercise('row',{weight:20}),exercise('bridge',{reps:15,rest:45})])]},
  {id:'video-upper-lower',name:'Haut / Bas — 4 séances',goal:'force',sessions:[
   session('Haut du corps A',[exercise('press',{reps:8,weight:14,rest:90}),exercise('row',{weight:30}),exercise('shoulder',{weight:8}),exercise('curl',{weight:6,reps:12})]),
   session('Bas du corps A',[exercise('squat',{weight:20,reps:8,rest:90}),exercise('hinge',{weight:24}),exercise('lunge',{weight:8}),exercise('plank',{duration:40,rest:45})]),
   session('Haut du corps B',[exercise('pull',{weight:35}),exercise('press',{weight:12}),exercise('row',{weight:25}),exercise('triceps',{weight:15,reps:12})]),
   session('Bas du corps B',[exercise('hinge',{weight:24,reps:8,rest:90}),exercise('squat',{weight:16}),exercise('bridge',{reps:15}),exercise('deadbug',{rest:45})])]},
  {id:'video-cardio',name:'Endurance progressive — 2 séances',goal:'endurance',sessions:[
   session('Endurance régulière',[exercise('walk',{sets:1,duration:300,rest:30}),exercise('bike',{sets:1,duration:1200,rest:60}),exercise('walk',{sets:1,duration:300,rest:0})]),
   session('Cardio varié',[exercise('bike',{sets:1,duration:300,rest:30}),exercise('rowing',{sets:4,duration:120,rest:60}),exercise('walk',{sets:1,duration:300,rest:0})])]},
  {id:'video-restart',name:'Reprise active — 2 séances',goal:'remise_au_sport',sessions:[
   session('Bouger en confiance',[exercise('walk',{sets:1,duration:480,rest:45}),exercise('squat',{sets:2,reps:10,weight:4}),exercise('row',{sets:2,reps:12,weight:15}),exercise('deadbug',{sets:2,rest:45})]),
   session('Mobilité et tonus',[exercise('bike',{sets:1,duration:480,rest:45}),exercise('bridge',{sets:2,reps:12}),exercise('press',{sets:2,weight:4}),exercise('plank',{sets:2,duration:20,rest:45})])]},
 ];
 const account={role:'coach',firstName:'Alexandre',lastName:'Martin',prenom:'Alexandre',nom:'Martin',displayName:'Alexandre Martin',email:EMAIL,emailLower:EMAIL,
  preferredLang:'fr',langue:'fr',emailVerified:true,passwordSetupRequired:false,subscriptionStatus:'active',hasActiveSubscription:true,packageKey:'complete',packageTier:'premium',modules:['sport','nutrition'],proAccess:{modules:['sport','nutrition'],clientLimit:null},settings:{langCode:'fr',defaultLanguage:'fr'},createdAt,updatedAt:now};
 put(`users/${UID}`,account);
 const programs=templates.map(template=>({id:template.id,createdBy:UID,coachId:UID,nomProgramme:template.name,name:template.name,goal:template.goal,objectif:template.goal,activeWeeks:4,programActiveWeeks:4,weeks:4,origine:'manual',sessions:template.sessions,createdAt,updatedAt:now}));
 for(const program of programs)put(`programmes/${program.id}`,program);
 for(const row of CATALOG){const ex=exercise(row[0]);put(`${row[1]}/${ex.id}`,{...ex,createdBy:UID,validated:true,status:'validated',createdAt,updatedAt:now});}
 const accounts=[{uid:UID,email:EMAIL,password:PASSWORD}];
 PEOPLE.forEach(([firstName,lastName,gender,heightCm,weightKg,birthDate],index)=>{
  const id=`video-client-${String(index+1).padStart(2,'0')}`,uid=`video-account-${String(index+1).padStart(2,'0')}`;
  const email=`${slug(firstName)}.${slug(lastName)}@example.test`,nutrition=index>=6;
  const goalLabel={prise_de_masse:'Prise de masse',force:'Force',endurance:'Endurance',remise_au_sport:'Remise au sport'}[programs[index%4].goal];
  const client={id,firstName,lastName,prenom:firstName,nom:lastName,displayName:`${firstName} ${lastName}`,email,emailLower:email,gender,sexe:gender,birthDate,dateNaissance:birthDate,
   heightCm,taille:heightCm,height:heightCm,weightKg,poids:weightKg,weight:weightKg,preferredLang:'fr',langue:'fr',settings:{langCode:'fr',defaultLanguage:'fr',units:{height:'cm',weight:'kg'}},
   createdBy:UID,coachId:UID,coachIds:[UID],linkedUserId:uid,accountUid:uid,authUid:uid,uid,hasNutrition:nutrition,modules:nutrition?['nutrition']:['sport'],
   niveauSportif:'Intermédiaire',level:'Intermédiaire',objectif:nutrition?'Rééquilibrage alimentaire':goalLabel,goal:nutrition?'Rééquilibrage alimentaire':goalLabel,
   passwordSetupRequired:false,status:'active',createdAt,updatedAt:at(-index,10)};
  put(`clients/${id}`,client);put(`users/${uid}`,{...client,id:uid,role:'particulier',linkedClientId:id,emailVerified:true,hasActiveSubscription:false});accounts.push({uid,email,password:PASSWORD});
  if(!nutrition){
   const template=programs[index%4],program={...template,id:'video-plan',programId:'video-plan',programmeId:'video-plan',templateId:template.id,sourceProgramId:template.id,baseId:template.id,clientId:id,assignedAt:at(-21),updatedAt:at(-1),startDate:at(-21)};
   put(`clients/${id}/programmes/video-plan`,program);
   for(let passage=0;passage<3;passage++)for(let sessionIndex=0;sessionIndex<program.sessions.length;sessionIndex++){
    const n=passage*program.sessions.length+sessionIndex,runId=`video-completion-${n}`,sessionData=program.sessions[sessionIndex];
    const exerciseSnapshots=performanceSnapshots(sessionData,passage),exerciseTimings=exerciseSnapshots.map(ex=>ex.timing);
    const actualDurationSec=exerciseTimings.reduce((sum,t)=>sum+t.actualSeconds,0),plannedDurationSec=exerciseTimings.reduce((sum,t)=>sum+t.plannedSeconds,0);
    const startedAt=at(-21+passage*7+sessionIndex*2,9+index%3),end=new Date(startedAt.getTime()+actualDurationSec*1000);
    put(`clients/${id}/programmes/video-plan/sessionsEffectuees/${runId}`,{runId,clientId:id,coachId:UID,programmeId:'video-plan',programId:'video-plan',sessionIndex,seanceIndex:sessionIndex,sessionTitle:sessionData.name,sessionName:sessionData.name,
     status:'validée',isPartial:false,completed:true,validated:true,completedAt:end,validatedAt:end,dateEffectuee:end,updatedAt:end,pourcentageTermine:100,completionPercent:100,startedAt,actualDurationSec,plannedDurationSec,basePlannedDurationSec:plannedDurationSec,durationSec:actualDurationSec,durationDeltaSec:actualDurationSec-plannedDurationSec,durationRatio:Number((actualDurationSec/plannedDurationSec).toFixed(3)),
     exerciseSnapshots,exerciseTimings,difficultyRating:4-passage,rating:4-passage,coachVisible:true,launchedFrom:'coach',launchedByRole:'coach',notes:['Première semaine : repères techniques et rythme régulier.','Deuxième semaine : meilleure maîtrise des dernières séries.','Troisième semaine : progression régulière avec une exécution stable.'][passage]});
   }
  } else {
   const inputs={prenom:firstName,nom:lastName,email,telephone:'',sexe:gender,dateNaissance:birthDate,langue:'fr',objectif:'Rééquilibrage alimentaire',regimes:['Normal'],taille:{unit:'cm',value:heightCm},poids:{unit:'kg',value:weightKg},poidsCible:{unit:'kg',value:weightKg-2},eauParJour:{unit:'L',value:2},nap:{label:'Normal',value:1.4},
    body:{fatMassPct:gender==='Femme'?27:21,muscleMassKg:gender==='Femme'?43:59,waterMassPct:55,boneMassKg:2.8,metabolicAge:32,visceralFatScore:5},
    medical:{pathologies:['Aucune'],allergies:'',foodExclusions:[],antecedentsMedicaux:'',antecedentsNutritionnels:'Horaires de repas variables pendant la semaine.',commentaire:'Structurer les repas et prévoir une collation selon les journées.',details:{},reglee:gender==='Femme'?'Oui':''},notes:'Préparer les déjeuners à l’avance et garder un rythme régulier.'};
   const assessmentId='video-assessment',imc=Math.round(weightKg/((heightCm/100)**2)*10)/10;
   put(`clients/${id}/nutrition_assessments/${assessmentId}`,{createdBy:UID,coachId:UID,clientId:id,inputs,computed:{imc},validated:true,validatedAt:at(-2),status:'completed',clientShare:{noNotify:true},units:{height:'cm',weight:'kg'},createdAt:at(-21),updatedAt:at(-2)});
  }
  for(let n=0;n<4;n++)put(`clients/${id}/measurements/video-measure-${n}`,{date:at(-21+7*n).toISOString().slice(0,10),taille:heightCm,poids:weightKg+(3-n)*0.4,bmi:Math.round((weightKg+(3-n)*0.4)/((heightCm/100)**2)*10)/10,createdAt:at(-21+7*n),updatedAt:at(-21+7*n)});
  for(let n=0;n<2;n++){
   const start=at(n===0?index%5:8+index%5,9+(index%4)*2),end=new Date(start.getTime()+(nutrition?45:60)*60000);
   const template=programs[index%4];
   put(`sessions/video-event-${index}-${n}`,{createdBy:UID,coachId:UID,userId:uid,clientId:id,clientName:`${firstName} ${lastName}`,_clientName:`${firstName} ${lastName}`,start,end,date:start,startsAt:start,durationMin:nutrition?45:60,
    title:nutrition?'Suivi nutrition':template.sessions[n%template.sessions.length].name,type:nutrition?'nutrition':'sport',visibility:'both',status:'à venir',...(nutrition?{assessmentId:'video-assessment'}:{programId:'video-plan',programmeId:'video-plan',sessionIndex:n%template.sessions.length,seanceIndex:n%template.sessions.length})});
  }
 });
 for(const [clientId,userId,clientName,hour] of [['video-client-03','video-account-03','Camille Bernard',16],['video-client-04','video-account-04','Nathan Petit',10]]){
  const missedProgram=docs.find(doc=>doc.path===`clients/${clientId}/programmes/video-plan`).value;
  const missedStart=at(-1,hour),missedEnd=at(-1,hour+1);
  put(`sessions/video-copilot-missed-client-${clientId.slice(-2)}`,{createdBy:UID,coachId:UID,userId,clientId,
   clientName,_clientName:clientName,programId:'video-plan',programmeId:'video-plan',sessionIndex:0,seanceIndex:0,
   title:missedProgram.sessions[0].name,start:missedStart,end:missedEnd,date:missedStart,startsAt:missedStart,durationMin:60,
   type:'sport',visibility:'both',status:'manquée',validated:false,noNotify:true,createdAt:at(-4),updatedAt:missedEnd});
 }

 return {docs,accounts,summary:{coach:'Alexandre Martin',clients:12,nutritionPatients:6,programs:4,exerciseDefinitions:CATALOG.length,scheduledSessions:24,anchor:day.toISOString(),documents:docs.length}};
}
// Application calculations are pure; importing these never initializes Firebase.
async function buildPreparedDataset(anchor = new Date()) {
 const [{computeNutritionNeeds}, {manualRationMacrosPer100}, {EXCEL_GROUPS,MEALS}, {extractRationLines,buildRationFingerprint}] = await Promise.all([
  import('../src/utils/nutritionContext.js'),import('../src/utils/manualRationNutrition.js'),
  import('../src/utils/foodSurveyCatalog.js'),import('../src/utils/rationMenu.js')]);
 const dataset=buildDataset(anchor);
 const ciqual=require('../public/ciqual_2025_min.json');
 const codeFor=(pattern)=>{const row=ciqual.find(row=>pattern.test(row.name));assert(row,pattern.toString());return row.code;};
 const codes={'Lait 1/2 écrémé':19033,'Pain complet':7110,Beurre:codeFor(/^Beurre à 80% MG minimum, doux$/),'Fruits':codeFor(/^Pomme, chair et peau, crue/),
  'Viande maigre':codeFor(/^Poulet, filet sans peau grillé/),'Féculents cuits':9811,Légumes:codeFor(/^Haricot vert, cuit/),Huile:codeFor(/^Huile d'olive/),
  'Yaourt nature':19593,Fromage:codeFor(/^Emmental ou emmenthal/),'Poissons blanc':26249,'Pain blanc':7001};
 const base=[['petit_dej','Lait 1/2 écrémé',200],['petit_dej','Pain complet',70],['petit_dej','Beurre',10],['petit_dej','Fruits',150],
  ['dejeuner','Viande maigre',140],['dejeuner','Féculents cuits',180],['dejeuner','Légumes',200],['dejeuner','Huile',12],
  ['collation_2','Yaourt nature',125],['collation_2','Fruits',150],['collation_2','Fromage',30],
  ['diner','Poissons blanc',160],['diner','Féculents cuits',160],['diner','Légumes',200],['diner','Huile',12],['diner','Pain blanc',40]];
 const energy=(m)=>m.prot*4+m.glu*4+m.lip*9;
 const baseEnergy=base.reduce((sum,[,label,qty])=>sum+energy(manualRationMacrosPer100(label))*qty/100,0);
 const token=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ').replace(/[^a-z0-9]+/g,'_');
 for(const doc of dataset.docs.filter(doc=>doc.path.includes('/nutrition_assessments/'))){
  const assessment=doc.value,inputs=assessment.inputs;
  const dob=new Date(inputs.dateNaissance),date=new Date(anchor);
  inputs.age=date.getFullYear()-dob.getFullYear()-((date.getMonth()<dob.getMonth()||(date.getMonth()===dob.getMonth()&&date.getDate()<dob.getDate()))?1:0);
  const needs=computeNutritionNeeds({inputs,objectiveRaw:inputs.objectif});
  assert(needs.kcalTarget>0);
  assessment.computed={...assessment.computed,...needs};
  // Solve the three adjustable food families against the actual engine targets.
  // Dairy, fruit, vegetables and butter retain their proportional base quantities.
  const family=label=>['Viande maigre','Poissons blanc'].includes(label)?0:['Féculents cuits','Pain complet','Pain blanc'].includes(label)?1:label==='Huile'?2:-1;
  const protein=(needs.protG.min+needs.protG.max)/2,lipid=(needs.lipG.min+needs.lipG.max)/2;
  const target=[protein,(needs.kcalTarget-4*protein-9*lipid)/4,lipid];
  assert(target[1]>=needs.glucG.min&&target[1]<=needs.glucG.max);
  const scale=needs.kcalTarget/baseEnergy;
  const matrix=['prot','glu','lip'].map((key,i)=>{
   const row=[0,0,0,target[i]];
   for(const [,label,qty] of base){const contribution=manualRationMacrosPer100(label)[key]*qty*scale/100;const f=family(label);if(f<0)row[3]-=contribution;else row[f]+=contribution;}
   return row;
  });
  for(let col=0;col<3;col++){
   const pivot=matrix[col][col];assert(Math.abs(pivot)>1e-8);
   for(let j=col;j<4;j++)matrix[col][j]/=pivot;
   for(let row=0;row<3;row++)if(row!==col){const factor=matrix[row][col];for(let j=col;j<4;j++)matrix[row][j]-=factor*matrix[col][j];}
  }
  const factors=matrix.map(row=>row[3]);assert(factors.every(value=>value>0&&Number.isFinite(value)));
  const values={},items=[],perMeal=Object.fromEntries(MEALS.map(m=>[m.key,{kcal:0,prot:0,lip:0,glu:0,micros:{}}]));
  const mapping={};
  for(const [mealKey,label,baseQty] of base){
   const group=EXCEL_GROUPS.find(g=>g.items.some(i=>i.label===label));assert(group,label);
   const food=group.items.find(i=>i.label===label),id=`${token(group.group)}__${token(label)}`;
   const f=family(label),qty=Math.round(baseQty*scale*(f<0?1:factors[f])*10)/10,unit=food.defaultUnit;
   values[id] ||= {unit,meals:{}};values[id].meals[mealKey]=qty;
   const macro=manualRationMacrosPer100(label);for(const key of ['prot','lip','glu'])perMeal[mealKey][key]+=macro[key]*qty/100;
   perMeal[mealKey].kcal+=energy(macro)*qty/100;
   items.push({mealKey,meal:MEALS.find(m=>m.key===mealKey).label,category:group.group,label,qty,unit});
   assert(ciqual.some(row=>row.code===codes[label]),`Missing CIQUAL ${label}`);mapping[id]=String(codes[label]);
  }
  const day={kcal:0,prot:0,lip:0,glu:0,micros:{}};
  for(const total of Object.values(perMeal))for(const key of ['kcal','prot','lip','glu'])day[key]+=total[key];
  const selected={version:6,mode:'pro_manual_spreadsheet',title:'Équilibre quotidien',selectedMeals:['petit_dej','dejeuner','collation_apm','diner'],selectedMicros:{},values,items,openCats:{},
   computed:{totals:{perMeal,day},day,macroPct:{prot:day.prot*4/day.kcal*100,lip:day.lip*9/day.kcal*100,glu:day.glu*4/day.kcal*100}},ctx:needs};
  assessment.ration={menuTab:'manual',mode:'pro',pro:selected,selectedType:'pro',selected,selectedAt:assessment.updatedAt};
  assessment.ration.manualMenu={daysCount:7,mappingByDay:Object.fromEntries(Array.from({length:7},(_,i)=>[String(i+1),{...mapping}])),sourceFingerprint:buildRationFingerprint(extractRationLines(assessment))};
  const body=inputs.body;
  for(const measure of dataset.docs.filter(d=>d.path.startsWith(`clients/${assessment.clientId}/measurements/`))){
   Object.assign(measure.value,{fatMass:body.fatMassPct,muscleMass:body.muscleMassKg,waterMass:body.waterMassPct,boneMass:body.boneMassKg,metabolicAge:body.metabolicAge,visceralFatScore:body.visceralFatScore});
  }
 }
 return dataset;
}
const COPILOT_PATHS=new Set(['sessions/video-copilot-missed-client-04','sessions/video-copilot-missed-client-03']);
const isSportDocument = path => /^(programmes|training|ergometre|warmup|cooldown)\//.test(path) || /^clients\/[^/]+\/programmes\//.test(path);
async function seed(db,admin,{anchor=new Date(),sportOnly=false,copilotOnly=false}={}) {
 guard();assert.equal(admin.app().options.projectId,PROJECT);
 const dataset=await buildPreparedDataset(anchor);
 for(const account of sportOnly||copilotOnly?[]:dataset.accounts){
  try {const existing=await admin.auth().getUser(account.uid);assert.equal(existing.email,account.email,'Existing demo account must match fixture identity');assert.equal(existing.disabled,false,'Existing demo account must remain active');}
  catch(error){if(error.code!=='auth/user-not-found')throw error;await admin.auth().createUser({...account,emailVerified:true});}
 }
 const documents=copilotOnly?dataset.docs.filter(doc=>COPILOT_PATHS.has(doc.path)):sportOnly?dataset.docs.filter(doc=>isSportDocument(doc.path)):dataset.docs;
 for(let offset=0;offset<documents.length;offset+=350){const batch=db.batch();for(const {path,value} of documents.slice(offset,offset+350))batch.set(db.doc(path),value);await batch.commit();}
 return {uid:UID,email:EMAIL,password:PASSWORD,route:'/coach-dashboard',summary:{...dataset.summary,scope:copilotOnly?'copilot-only':sportOnly?'sport-only':'all',writtenDocuments:documents.length}};
}
module.exports={seed,buildDataset,buildPreparedDataset,buildMediaManifest,flattenDemoSession,COPILOT_PATHS,isSportDocument,guard,PROJECT};
if(require.main===module){
 (async()=>{
  const sportOnly=process.argv.includes('--sport-only'),copilotOnly=process.argv.includes('--copilot-only');
  assert(!(sportOnly&&copilotOnly),'Choose one scope only');
  const anchorArg=process.argv.find(arg=>arg.startsWith('--date='));const anchor=anchorArg?new Date(anchorArg.slice(7)+'T12:00:00'):new Date();
  if(!process.argv.includes('--apply')){const dataset=await buildPreparedDataset(anchor);console.log(JSON.stringify({mode:'dry-run',project:PROJECT,...dataset.summary,scope:copilotOnly?'copilot-only':sportOnly?'sport-only':'all',paths:dataset.docs.filter(d=>copilotOnly?COPILOT_PATHS.has(d.path):!sportOnly||isSportDocument(d.path)).map(d=>d.path)},null,2));return;}
  guard();const admin=require('../backend/firebaseAdmin');admin.initializeApp({projectId:PROJECT});
  const result=await seed(admin.firestore(),admin,{anchor,sportOnly,copilotOnly});console.log(JSON.stringify(result,null,2));await admin.deleteApp(admin.app());
 })().catch(error=>{console.error(error.message);process.exitCode=1;});
}
