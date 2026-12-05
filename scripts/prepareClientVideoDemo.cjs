// D7 v1: enrich one existing synthetic client, never seed or overwrite history.
'use strict';
const assert=require('node:assert/strict');
const CLIENT='video-client-01',ACCOUNT='video-account-01',COACH='video-coach',ASSESSMENT='video-client-nutrition';
function guard(env=process.env){assert.equal(env.GCLOUD_PROJECT,'demo-byl-video');if(env.GOOGLE_CLOUD_PROJECT)assert.equal(env.GOOGLE_CLOUD_PROJECT,'demo-byl-video');assert.equal(env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8186');assert.equal(env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9196');}
function identity(client,user){assert.equal(client.linkedUserId,ACCOUNT);assert.equal(client.createdBy,COACH);assert.equal(client.coachId,COACH);assert.equal(user.linkedClientId,CLIENT);assert.equal(user.role,'particulier');assert.equal(client.firstName,'Léa');assert.equal(client.lastName,'Moreau');assert.equal(user.firstName,client.firstName);assert.equal(user.lastName,client.lastName);assert.equal(client.email,user.email);assert.ok(client.email.endsWith('@example.test'));}
const profilePatch=data=>({hasNutrition:true,modules:[...new Set([...(Array.isArray(data.modules)?data.modules:[]),'sport','nutrition'])]});
async function buildPlan(client,user,anchor=new Date()){
 identity(client,user);assert.ok(Number.isFinite(anchor.getTime()));
 const [{computeNutritionNeeds},{manualRationNutritionPer100,manualRationDefaultQuantity},{extractRationLines,buildRationFingerprint},{buildNutritionLogEntries,calculateNutritionLogTotals,roundNutritionTotals,nutritionDateKey}]=await Promise.all([import('../src/utils/nutritionContext.js'),import('../src/utils/manualRationNutrition.js'),import('../src/utils/rationMenu.js'),import('../src/utils/nutritionDailyLog.js')]);
 const dataset=await require('./seedCoachVideoDemo.cjs').buildPreparedDataset(anchor);
 const assessment=structuredClone(dataset.docs.find(d=>d.path==='clients/video-client-07/nutrition_assessments/video-assessment').value);
 const birthday=new Date(client.birthDate);const age=anchor.getFullYear()-birthday.getFullYear()-((anchor.getMonth()<birthday.getMonth()||(anchor.getMonth()===birthday.getMonth()&&anchor.getDate()<birthday.getDate()))?1:0);
 const dateAt=offset=>{const d=new Date(anchor);d.setDate(d.getDate()+offset);d.setHours(12,0,0,0);return d;};
 assessment.clientId=CLIENT;Object.assign(assessment.inputs,{prenom:client.firstName,nom:client.lastName,email:client.email,sexe:client.sexe,dateNaissance:client.birthDate,age,langue:'fr',taille:{unit:'cm',value:client.heightCm},poids:{unit:'kg',value:client.weightKg},poidsCible:{unit:'kg',value:client.weightKg},objectif:'Rééquilibrage alimentaire'});
 const needs=computeNutritionNeeds({inputs:assessment.inputs,objectiveRaw:assessment.inputs.objectif});assert.ok(needs.kcalTarget>0);
 assessment.computed={...needs,imc:Math.round(client.weightKg/((client.heightCm/100)**2)*10)/10};
 const selected=assessment.ration.selected,ratio=needs.kcalTarget/selected.computed.day.kcal;
 for(const row of Object.values(selected.values))for(const meal of Object.keys(row.meals))row.meals[meal]=Math.round(row.meals[meal]*ratio*10)/10;
 const perMeal={};for(const item of selected.items){item.qty=Math.round(item.qty*ratio*10)/10;const macro=manualRationNutritionPer100(item.label);assert.ok(macro);perMeal[item.mealKey]||={kcal:0,prot:0,lip:0,glu:0,micros:{}};for(const [target,key]of [['kcal','kcal'],['prot','p'],['lip','f'],['glu','c']])perMeal[item.mealKey][target]+=macro[key]*item.qty/100;}
 const day={kcal:0,prot:0,lip:0,glu:0,micros:{}};for(const meal of Object.values(perMeal))for(const key of ['kcal','prot','lip','glu'])day[key]+=meal[key];
 selected.ctx=needs;selected.computed={totals:{perMeal,day},day,macroPct:{prot:day.prot*4/day.kcal*100,lip:day.lip*9/day.kcal*100,glu:day.glu*4/day.kcal*100}};assessment.ration.pro=selected;
 assessment.ration.manualMenu.sourceFingerprint=buildRationFingerprint(extractRationLines(assessment));
 const meals=Object.keys(perMeal).map(mealKey=>({mealKey,label:selected.items.find(i=>i.mealKey===mealKey).meal,items:selected.items.filter(i=>i.mealKey===mealKey).map(i=>{const n=manualRationNutritionPer100(i.label),unit=i.unit||manualRationDefaultQuantity(i.label)?.unit;assert.ok(unit);return {name:i.label,qty:`${String(i.qty).replace('.',',')} ${unit}`,unit,kcal:n.kcal*i.qty/100,p:n.p*i.qty/100,f:n.f*i.qty/100,c:n.c*i.qty/100};})}));
 const totals={kcal:day.kcal,p:day.prot,f:day.lip,c:day.glu};const menuDays=Array.from({length:7},(_,i)=>({day:i+1,label:`Jour ${i+1}`,meals:structuredClone(meals),totals:{...totals}}));
 const sharedAt=dateAt(-3);assessment.ration.selectedAt=sharedAt;Object.assign(assessment,{createdAt:sharedAt,updatedAt:sharedAt,validatedAt:sharedAt,validated:true,status:'shared',clientShare:{enabled:true,noNotify:true,sharedAt,sharedBy:COACH,coachName:'Alexandre Martin',sections:{summary:true,ration:true,menu:true,foodSurvey:false,recipes:false,shoppingList:false,adviceSheets:false},snapshot:{menuDays}}});
 const assessmentPath=`clients/${CLIENT}/nutrition_assessments/${ASSESSMENT}`;
 const documents=[{path:assessmentPath,data:assessment}];
 for(const offset of [-2,-1,0]){const when=dateAt(offset),dateKey=nutritionDateKey(when),entries=buildNutritionLogEntries(menuDays[0]).map((entry,index)=>({...entry,eaten:offset<0||entry.mealKey==='petit_dej',actualQuantity:Math.round(entry.plannedQuantity*(offset===-2&&index%4===0?0.9:1)*10)/10}));documents.push({path:`clients/${CLIENT}/nutrition_daily_logs/${dateKey}`,data:{dateKey,clientId:CLIENT,userUid:ACCOUNT,assessmentId:ASSESSMENT,menuDayIndex:0,menuDayLabel:'Équilibre quotidien',entries,reflection:{hunger:'comfortable',energy:'ok',digestion:'good',note:offset===0?'Petit-déjeuner pris avant de commencer la journée.':'Repas réguliers et bonne énergie dans la journée.'},targetKcal:day.kcal,targetMacros:{p:day.prot,f:day.lip,c:day.glu},summary:roundNutritionTotals(calculateNutritionLogTotals(entries)),updatedAt:when,updatedAtIso:when.toISOString()}});}
 return {assessmentPath,documents,profiles:[{path:`clients/${CLIENT}`,data:profilePatch(client)},{path:`users/${ACCOUNT}`,data:profilePatch(user)}],summary:{documents:documents.length,profileFields:['hasNutrition','modules'],mealCount:meals.length,menuDays:7,kcal:Math.round(day.kcal),targetKcal:Math.round(needs.kcalTarget)}};
}
async function apply(db,plan){guard(); assert.equal(plan.documents[0].path,`clients/${CLIENT}/nutrition_assessments/${ASSESSMENT}`);assert.equal(plan.documents.length,4);for(const d of plan.documents.slice(1))assert.match(d.path,/^clients\/video-client-01\/nutrition_daily_logs\/\d{4}-\d{2}-\d{2}$/);assert.equal(new Set(plan.documents.map(d=>d.path)).size,4);return db.runTransaction(async tx=>{const profileRefs=[db.doc(`clients/${CLIENT}`),db.doc(`users/${ACCOUNT}`)];const snapshots=await tx.getAll(...profileRefs,...plan.documents.map(d=>db.doc(d.path)));identity(snapshots[0].data(),snapshots[1].data());

 const assessmentExists=snapshots[2].exists;let created=0;
 for(let i=0;i<2;i++)tx.update(profileRefs[i],profilePatch(snapshots[i].data()));
 // If the coach has already edited the assessment, do not manufacture new logs
 // against the old prepared ration on later runs.
 if(!assessmentExists)for(let i=0;i<plan.documents.length;i++)if(!snapshots[i+2].exists){tx.create(db.doc(plan.documents[i].path),plan.documents[i].data);created++;}
 return {created,assessmentAlreadyPresent:assessmentExists,profileFields:['hasNutrition','modules']};});}
async function main(){guard();const admin=require('../backend/firebaseAdmin');admin.initializeApp({projectId:'demo-byl-video'});try{const db=admin.firestore();const [client,user]=await db.getAll(db.doc(`clients/${CLIENT}`),db.doc(`users/${ACCOUNT}`));assert.ok(client.exists&&user.exists);const date=process.argv.find(x=>x.startsWith('--date='));const plan=await buildPlan(client.data(),user.data(),date?new Date(date.slice(7)+'T12:00:00'):new Date());console.log(JSON.stringify({mode:process.argv.includes('--apply')?'apply':'dry-run',...plan.summary,paths:plan.documents.map(x=>x.path),...(process.argv.includes('--apply')?await apply(db,plan):{})},null,2));}finally{await admin.deleteApp(admin.app());}}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={guard,identity,profilePatch,buildPlan,apply};
