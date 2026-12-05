import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse} from '@babel/parser';
import {nutritionDecimalDraft,nutritionVigilanceItems} from '../src/utils/nutritionInputPresentation.js';
const source=readFileSync('src/components/NutritionAssessmentEditor.jsx','utf8');
const start=source.indexOf('function DecimalQuantityInput('),end=source.indexOf('\nfunction MultiSelectTags',start);
const componentSource=source.slice(start,end);
const ast=parse(componentSource,{sourceType:'module',plugins:['jsx']});
const returned=ast.program.body[0].body.body.find(node=>node.type==='ReturnStatement');
const props=returned.argument.openingElement.attributes.filter(node=>node.type==='JSXAttribute'&&node.value?.type==='JSXExpressionContainer').map(node=>`${node.name.name}:(${componentSource.slice(node.value.expression.start,node.value.expression.end)})`);
const code=componentSource.slice(0,returned.start)+`return {props:{${props.join(',')}}};}`;
function instance(initial) {
 let draft=null,value=initial;const changes=[];
 const React={createElement:(type,props)=>({type,props})};
 const component=new Function('React','Input','useState','nutritionDecimalDraft',code+';return DecimalQuantityInput;')(React,'input',()=>[draft,next=>{draft=next;}],nutritionDecimalDraft);
 const render=()=>component({value,onChange:next=>{value=next;changes.push(next);}});
 return {render,changes,value:()=>value};
}
for(const separator of [',','.']) {
 const field=instance(15);field.render().props.onFocus();
 field.render().props.onChange({target:{value:`15${separator}`}});
 assert.equal(field.render().props.value,`15${separator}`);
 field.render().props.onChange({target:{value:`15${separator}5`}});
 assert.equal(field.render().props.value,`15${separator}5`);assert.equal(field.value(),15.5,'number is already saved before blur');
 field.render().props.onBlur();assert.equal(field.render().props.value,15.5);
 field.render().props.onChange({target:{value:'0'}});assert.equal(field.value(),0);
 field.render().props.onChange({target:{value:''}});assert.equal(field.value(),null);
 field.render().props.onChange({target:{value:'oops'}});assert.equal(field.value(),null);
}
assert.deepEqual(nutritionDecimalDraft(','),{accepted:true,value:null});
assert.deepEqual(nutritionDecimalDraft('9'.repeat(400)),{accepted:false});
assert(source.includes('<Box key={scope}'));
assert.equal(instance(3.75).render().props.value,3.75);
assert.deepEqual(nutritionVigilanceItems({pathologies:['Aucune'],allergies:' None ',foodExclusions:['Aucune']}),{conditions:[],allergy:'',exclusions:[],count:0});
const full=nutritionVigilanceItems({pathologies:['A','B','C','D','Aucune'],allergies:'Lait, arachides',foodExclusions:['X','Y','Z','W','Aucune']});
assert.equal(full.count,9);assert.equal(full.conditions.length,4);assert.equal(full.exclusions.length,4);
assert.equal(nutritionVigilanceItems({allergies:'Aucune réaction à ce jour sauf au lait'}).count,1,'real free text is not discarded');
const summary=source.slice(source.indexOf('{vigilanceCount}'),source.indexOf('</SimpleGrid>',source.indexOf('{vigilanceCount}')));
assert(!summary.includes('noOfLines'));assert(!summary.includes('.slice('));
assert.equal((source.match(/<DecimalQuantityInput\b/g)||[]).length,13,'all measurements, imperial parts, composition and NAP use the same editor');
assert(source.includes('key={form?.poids?.unit || "kg"}'));assert(source.includes('key={form?.eauParJour?.unit || "L"}'));assert(source.includes('key={form?.poidsCible?.unit || "kg"}'));
for(const language of ['fr','en','de','it','es','ru','ar']) {
 const copy=JSON.parse(readFileSync(`src/i18n/locales/${language}/common.json`,'utf8')).auto.NutritionAssessmentEditor;
 for(const key of ['points_de_vigilance','element_s','aucune_pathologie_selectionnee','allergies_value'])assert.equal(typeof copy[key],'string');
}
console.log('PASS actual decimal input comma/point intermediate drafts, immediate numeric storage, zero/clear, all 13 bindings, complete vigilance list/count and seven-language labels.');
