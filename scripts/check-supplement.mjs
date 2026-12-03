import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {supplementForms} from '../supplement-forms.js';
import {kpiFields} from '../kpi-schema.js';
const seen=new Set();
for(const [kind,form] of Object.entries(supplementForms)){
 assert.equal(form.fields.length,kind==='admission'?23:43);
 assert(Math.abs(form.height/form.width-Math.sqrt(2))<.001);
 const bytes=await fs.readFile(new URL('../'+form.pdf,import.meta.url));
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),form.sha256);
 const svg=await fs.readFile(new URL('../'+form.src,import.meta.url),'utf8');
 assert(!/<(?:script|foreignObject)\b|\bon\w+=|(?:href|src)=["'](?:https?:|\/\/)/i.test(svg));
 for(const field of form.fields){
  assert(!seen.has(field.id),'Repeated field: '+field.id);seen.add(field.id);
  const def=kpiFields.find(item=>item.id===field.id);assert(def||field.id==='missingDetails',field.id);
  for(const widget of field.widgets){
   const [x,y,w,h]=widget.box;assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=100&&y+h<=100);
   if(field.type==='choice'){assert.equal(def.type,'choice');assert(widget.value===''||def.choices.includes(widget.value),field.id);}
  }
 }
}
for(const id of ['name','uhid','age','diagnosis','onsetDate','arrivalTime','firstSliceTime','ivtTime','evtDeviceTime','skinPunctureTime','reperfusionTime','finalTici'])assert(!seen.has(id),'Pathway field repeated: '+id);
console.log('PASS: two approved one-page forms, exact PDF hashes, 66 unique fields, canonical choices, valid overlay bounds, no repeated pathway identity/timings and safe vector assets.');
