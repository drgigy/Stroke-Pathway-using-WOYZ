import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {getProforma,procedureDefinitions,proformaForRevision} from '../procedure-data.js';
const apply=(note,patch)=>{for(const [path,value]of Object.entries(patch)){let t=note;const keys=path.split('.');for(const k of keys.slice(0,-1))t=t[k]??={};t[keys.at(-1)]=value;}};
const stamp=seconds=>({seconds,nanoseconds:0}),job=(id,seconds,baseline)=>({id,baseline,createdAt:stamp(seconds),recordedAt:new Date(seconds*1000).toISOString(),createdBy:'synthetic'});
for(const {type}of procedureDefinitions){
 const form=getProforma(type),schema=form.schema;assert.equal(schema.pages.length,3);assert.equal(proformaForRevision(form.source,form.version),form);
 if(type==='mechanical-thrombectomy'){assert(schema.fields.some(f=>f.label==='Pass 1: Vessel and technique'));assert(schema.fields.some(f=>f.label==='Pass 2: Vessel and technique'));assert(form.instruction('2026-12-03T00:00:00Z').includes('first thrombectomy attempt'));}
 if(type==='radial-angiography')for(const side of ['Right','Left']){assert(schema.fields.some(f=>f.label===side+' ICA: Completed Y N'));assert(schema.fields.some(f=>f.label===side+' ICA: Planned Y N'));}
 const pdf=await fs.readFile(new URL('../'+schema.pdf,import.meta.url));assert.equal(crypto.createHash('sha256').update(pdf).digest('hex'),schema.source);
 assert.equal(new Set(schema.fields.map(f=>f.id)).size,schema.fields.length);
 for(const p of schema.pages){assert(p.reference.length>500);const svg=await fs.readFile(new URL('../'+p.src,import.meta.url),'utf8');assert(!/<(?:script|foreignObject)\b|\bon\w+=|(?:href|src)=["'](?:https?:|\/\/)/i.test(svg));}
 for(const f of schema.fields)for(const p of f.placements){const[x,y,w,h]=p.rect;assert(p.page>=1&&p.page<=3&&x>=0&&y>=0&&w>0&&h>0&&x+w<=100&&y+h<=100);}
 assert.equal(form.validateOutput({speechDetected:false,text:'',fields:[]}).noSpeech,true);assert.throws(()=>form.validateOutput({speechDetected:false,text:'Speech',fields:[]}));assert.throws(()=>form.validateFields([{id:'not_a_field',value:'x'}]));assert.throws(()=>form.validateFields([{id:'name',value:'A'},{id:'name',value:'B'}]));
 for(const order of [[0,1],[1,0]]){const note={noteType:type},baseline=form.capture(note),jobs=[job('older',100,baseline),job('newer',200,baseline)];for(const i of order)apply(note,form.merge(note,jobs[i],{text:'Synthetic',fields:{name:i?'Newer':'Older'},warnings:[]},stamp(500+i)).patch);assert.equal(form.values(note).name,'Newer');}
 const note={noteType:type},baseline=form.capture(note);note.procedureEntries={manual:{source:form.source,version:form.version,kind:'manual-edit',createdAt:stamp(150),fields:{name:''}}};const plan=form.merge(note,job('take',100,baseline),{text:'Synthetic',fields:{name:'Should be skipped'},warnings:[]},stamp(200));assert.equal(plan.skipped.length,1);apply(note,plan.patch);assert.equal(form.values(note).name,'');assert.deepEqual(form.values({...note,noteType:'code7'}),{});assert.throws(()=>form.merge({noteType:'code7'},job('x',1,{}),{fields:{name:'x'}},stamp(2)));
 console.log(`PASS: ${type}: 3 unchanged vector pages, ${schema.fields.length} cell mappings, validation, chronology, manual clears and case isolation.`);
}
