import {compareEntries} from './entry-order.js';
import {doc,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js';
import {isReviewPage} from './page-mode.js';
import {getProforma} from './procedure-data.js';
let form=getProforma('mmae'),mmaeSchema=form.schema,mmaeSource=form.source,mmaeVersion=form.version;
const mmaeValues=data=>getProforma(data.noteType||'mmae').values(data),captureMmaeBaseline=data=>form.capture(data),validateMmaeFields=(fields,options)=>form.validateFields(fields,options);
import {mountProtocolZoom} from './protocol-zoom.js';
import {setProtocolDictationContext,cancelProtocolDictation,protocolDictationBusy,onProtocolDictationChange,protocolDictationState,parkProtocolDictation,restoreProtocolDictation} from './protocol-dictation.js';
let config,host,note={},caseId,page=1,active=false,bar,sheet,disposeZoom,picker,status,pending=null,saving=false,dialog,parkedVoice=null;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
export const mmaeBusy=()=>saving||!!pending||!!parkedVoice;
export const mmaeRecovery=()=>pending?{id:pending.caseId,uid:pending.uid}:parkedVoice?{id:parkedVoice.caseId,uid:parkedVoice.uid}:null;
const button=(label,fn)=>{const b=el('button','',label);b.type='button';b.addEventListener('click',fn);return b;};
function context(){if(isReviewPage||!active)return;setProtocolDictationContext({kind:form.type,caseId,pageNumber:page,title:mmaeSchema.pages[page-1].title,mmaeBaseline:captureMmaeBaseline(note),onSaved(id,entry){if(!active||entry.source!==mmaeSource)return;note={...note,[form.entriesKey]:{...note[form.entriesKey],[id]:entry}};refresh();}});}
function notify(){if(status)status.textContent=saving?'Saving…':pending?'Edit not saved. Choose Retry save.':'';if(bar)for(const b of bar.querySelectorAll('button'))b.disabled=mmaeBusy();window.dispatchEvent(new Event('case-workspace-state'));}
export function configureMmae(value){config=value;onProtocolDictationChange(()=>{if(active)notify();});window.addEventListener('beforeunload',e=>{if(mmaeBusy()){e.preventDefault();e.returnValue='';}});}
function canPage(){return !mmaeBusy()&&(!protocolDictationBusy()||['recording','paused'].includes(protocolDictationState().phase));}
function choose(n){if(!canPage()||n<1||n>mmaeSchema.pages.length)return;page=n;picker.hidden=true;build();}
function ensureBar(){
 if(bar&&bar.dataset.formType===form.type)return;bar?.remove();picker?.remove();status?.remove();bar=el('nav','mmae-toolbar');bar.hidden=true;bar.dataset.formType=form.type;bar.setAttribute('aria-label',form.title+' proforma pages');
 bar.append(button('‹',()=>choose(page-1)));const title=el('span','mmae-page-title');bar.append(title,button('›',()=>choose(page+1)));
 const pages=button('Pages',()=>{picker.hidden=!picker.hidden;pages.setAttribute('aria-expanded',String(!picker.hidden));});pages.setAttribute('aria-expanded','false');bar.append(pages);
 picker=el('div','mmae-page-picker');picker.hidden=true;
 for(const p of mmaeSchema.pages)picker.append(button(p.number+'. '+p.title,()=>choose(p.number)));
 if(isReviewPage)picker.append(button('Review dictation',()=>{picker.hidden=true;const d=el('dialog','mmae-edit-dialog'),head=el('header');head.append(el('h2','',form.title+' dictation history'),button('Close',()=>d.close()));d.append(head);for(const [id,entry]of Object.entries(note[form.entriesKey]||{}).filter(([,v])=>v.source===mmaeSource&&v.version===mmaeVersion&&v.text).sort(([a,x],[b,y])=>compareEntries(x,y,a,b))){const block=el('section');block.append(el('strong','',entry.recordedAt||'Saved dictation'),el('p','mmae-narrative',entry.text));for(const warning of entry.warnings||[])block.append(el('p','mmae-edit-error',warning));d.append(block);}d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();}));
 const panel=document.getElementById('reviewPanel');panel.prepend(bar);panel.append(picker);status=el('p','mmae-save-status');status.setAttribute('role','status');bar.after(status);
 const link=el('link');link.rel='stylesheet';link.href=new URL('./mmae.css',import.meta.url).href;document.head.append(link);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')picker.hidden=true;});
}
function position(node,rect){node.style.left=rect[0]+'%';node.style.top=rect[1]+'%';node.style.width=rect[2]+'%';node.style.height=rect[3]+'%';}
function gradeTick(){const n=el('div','mmae-grade-tick'),s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 16 16');s.setAttribute('aria-label','Selected grade');const p=document.createElementNS(s.namespaceURI,'path');for(const[k,v]of Object.entries({d:'M2 8l4 4L14 3',fill:'none',stroke:'#174873','stroke-width':'2.5'}))p.setAttribute(k,v);s.append(p);n.append(s);return n;}
export function fitMmaeValues(root){for(const n of root.querySelectorAll('.mmae-field.has-value'))fit(n);}
function fit(node){node.style.fontSize='1.32cqw';let size=1.32;while((node.scrollHeight>node.clientHeight+1||node.scrollWidth>node.clientWidth+1)&&size>.45){size-=.06;node.style.fontSize=size+'cqw';}}
export function renderMmaeSheet(parent,number,data,{print=false}={}){
 const view=getProforma(data.noteType||'mmae'),p=view.schema.pages[number-1],canvas=el('div','mmae-canvas');canvas.style.aspectRatio=p.width+'/'+p.height;const image=el('img','mmae-source');image.src=new URL(p.src,import.meta.url).href;image.alt=view.title+' proforma - '+p.title;image.width=Math.round(p.width);image.height=Math.round(p.height);canvas.append(image);
 if(number===1){const title=view.type==='mmae'?'Middle meningeal artery embolization (MMAE)':view.type==='radial-angiography'?'Radial cerebral angiography (DSA)':view.title;canvas.append(el('h2','proforma-first-page-title',title));}
 const values=view.values(data);
 for(const field of view.schema.fields){
  for(const place of field.placements.filter(p=>p.page===number)){
   const value=values[field.id]||'',node=el(print?'div':'button','mmae-field',value);node.dataset.mmaeField=field.id;position(node,place.rect);node.classList.toggle('has-value',!!value);
   if(!print){node.type='button';node.title=field.label+(value?'\n'+value:'');node.setAttribute('aria-label',field.label+(value?': '+value:': Not recorded'));node.addEventListener('click',()=>openField(field));}
   if(print&&!value)continue;canvas.append(node);
  }
  for(const tick of field.ticks||[])if(tick.page===number&&values[field.id]===tick.value){const n=gradeTick();position(n,tick.rect);canvas.append(n);}
 }
 parent.append(canvas);requestAnimationFrame(()=>{for(const n of canvas.querySelectorAll('.mmae-field.has-value'))fit(n);});return canvas;
}
function build(){
 disposeZoom?.();host.classList.remove('kpi-scroll');host.classList.add('protocol-scroll','mmae-scroll');host.replaceChildren();sheet=el('section','mmae-sheet');host.append(sheet);renderMmaeSheet(sheet,page,note);disposeZoom=mountProtocolZoom(host,sheet,{onSwipe:delta=>choose(page+delta)});host.scrollTop=0;host.scrollLeft=0;bar.querySelector('.mmae-page-title').textContent=page+' / '+mmaeSchema.pages.length+' · '+mmaeSchema.pages[page-1].title;context();notify();
}
function refresh(){
 if(!active||!sheet)return;const values=mmaeValues(note);
 for(const n of sheet.querySelectorAll('[data-mmae-field]')){n.textContent=values[n.dataset.mmaeField]||'';n.classList.toggle('has-value',!!n.textContent);fit(n);}
 for(const n of sheet.querySelectorAll('.mmae-grade-tick'))n.remove();
 const f=mmaeSchema.fields.find(f=>f.id==='markwalder_grade');for(const t of f?.ticks||[])if(t.page===page&&values.markwalder_grade===t.value){const n=gradeTick();position(n,t.rect);sheet.querySelector('.mmae-canvas').append(n);}
 context();notify();
}
export function showMmae(container,id,data){
 const next=getProforma(data.noteType||'mmae');if(!next)throw new Error('unknown-proforma');const opening=!active||caseId!==id||form.type!==next.type;form=next;mmaeSchema=form.schema;mmaeSource=form.source;mmaeVersion=form.version;ensureBar();active=true;host=container;caseId=id;note=data;bar.hidden=false;status.hidden=false;document.querySelector('.main-topbar').hidden=true;document.body.classList.add('mmae-case-open');
 if(opening){page=1;build();}else refresh();
 if(parkedVoice&&parkedVoice.caseId===id&&parkedVoice.uid===config.auth.currentUser?.uid){const recovery=parkedVoice;recovery.recording.ready.then(()=>{if(parkedVoice!==recovery||!active||caseId!==id||config.auth.currentUser?.uid!==recovery.uid)return;parkedVoice=null;context();restoreProtocolDictation(recovery.recording);notify();});}
 if(pending&&pending.caseId===id&&pending.uid===config.auth.currentUser?.uid&&!dialog)openField(mmaeSchema.fields.find(f=>f.id===pending.field),true);
}
export function hideMmae({discard=false,park=false}={}){
 if(park&&active&&protocolDictationBusy()){const recording=parkProtocolDictation();if(recording)parkedVoice={caseId,uid:config.auth.currentUser?.uid,recording};}
 active=false;disposeZoom?.();disposeZoom=null;if(bar)bar.hidden=true;if(status)status.hidden=true;if(picker)picker.hidden=true;host?.classList.remove('mmae-scroll');document.body.classList.remove('mmae-case-open');dialog?.close();dialog?.remove();dialog=null;
 if(discard){pending=null;parkedVoice?.recording.active.abort?.abort();parkedVoice=null;note={};caseId=null;cancelProtocolDictation();}notify();
}
function openField(field,recover=false){
 if(!active||mmaeBusy()&&!recover||protocolDictationBusy())return;
 dialog=el('dialog','mmae-edit-dialog');const head=el('header'),close=button('Close',()=>{if(saving)return;if(pending) return;dialog.close();});head.append(el('h2','',field.label),close);dialog.append(head);
 const input=el('textarea');input.value=recover?pending.value:mmaeValues(note)[field.id]||'';input.readOnly=!isReviewPage;input.setAttribute('aria-label',field.label);dialog.append(input);
 if(isReviewPage){const save=button(recover?'Retry save':'Save correction',async()=>{if(saving)return;try{validateMmaeFields([{id:field.id,value:input.value}],{allowEmpty:true});}catch{error.textContent='Use a permitted value for this field.';return;}
  pending=pending||{id:'mmae_edit_'+crypto.randomUUID().replaceAll('-',''),caseId,uid:config.auth.currentUser?.uid,type:form.type,field:field.id,value:input.value};pending.value=input.value;saving=true;input.disabled=true;notify();
  try{const operation=pending,ref=doc(config.db,'workspaces','stroke','notes',operation.caseId);const entry=await runTransaction(config.db,async tx=>{const s=await tx.get(ref);if(!s.exists()||s.data().noteType!==form.type||s.data().deleted)throw Error('case-unavailable');if(config.auth.currentUser?.uid!==operation.uid)throw Error('access-changed');const existing=s.data()[form.entriesKey]?.[operation.id];if(existing){if(existing.createdBy!==operation.uid||existing.fields?.[operation.field]!==operation.value.trim())throw Error('edit-conflict');return existing;}const entry={source:mmaeSource,version:mmaeVersion,kind:'manual-edit',text:'',fields:{[operation.field]:operation.value.trim()},createdBy:operation.uid,createdAt:serverTimestamp()};tx.update(ref,{[form.entriesKey+'.'+operation.id]:entry,updatedBy:operation.uid,updatedAt:serverTimestamp()});return entry;});
   if(pending===operation)pending=null;if(active&&caseId===operation.caseId){note={...note,[form.entriesKey]:{...note[form.entriesKey],[operation.id]:entry}};dialog?.close();dialog?.remove();dialog=null;refresh();}
  }catch{error.textContent='Save failed. Your edit is retained; choose Retry save.';save.textContent='Retry save';}finally{saving=false;input.disabled=false;notify();}
 });const error=el('p','mmae-edit-error');error.setAttribute('role','alert');dialog.append(save,error);input.addEventListener('input',()=>{if(pending){/* committed retry text is pinned once submitted */input.value=pending.value;}});}
 dialog.addEventListener('cancel',e=>{if(pending||saving)e.preventDefault();});const opened=dialog;dialog.addEventListener('close',()=>{opened.remove();if(dialog===opened)dialog=null;},{once:true});document.body.append(dialog);dialog.showModal();
}
