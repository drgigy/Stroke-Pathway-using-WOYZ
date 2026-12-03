import { supplementForms } from './supplement-forms.js';
const place=(node,box)=>Object.assign(node.style,{left:box[0]+'%',top:box[1]+'%',width:box[2]+'%',height:box[3]+'%'});
/** Keep the approved paper layout; controls use the existing shared-field save pipeline. */
export function createSupplementSheet(kind,createField){
 const form=supplementForms[kind],sheet=document.createElement('div');sheet.className='supplement-sheet';sheet.style.aspectRatio=`${form.width} / ${form.height}`;sheet.setAttribute('aria-label',kind==='admission'?'Stroke admission form':'KPI parameters form');
 const image=document.createElement('img');image.src=form.src;image.alt='';image.draggable=false;sheet.append(image);
 for(const field of form.fields){
  const wrap=createField(field),control=wrap.querySelector('[data-kpi-field]');wrap.classList.add('kpi-sheet-field');wrap.querySelector('.kpi-binary')?.remove();
  if(field.type==='choice'){
   control.hidden=true;
   for(const widget of field.widgets){
    const button=document.createElement('button');button.type='button';button.className='supplement-check';button.dataset.kpiChoice=widget.value;button.setAttribute('aria-label',`${field.label}: ${widget.value||'Unknown'}`);button.setAttribute('aria-pressed','false');
    button.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10l4 5L17 4" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    place(button,widget.box);button.addEventListener('click',()=>{if(control.disabled)return;for(const choice of wrap.querySelectorAll('[data-kpi-choice]'))choice.setAttribute('aria-pressed',String(choice===button));control.value=widget.value;control.dispatchEvent(new Event('input',{bubbles:true}));control.dispatchEvent(new Event('change',{bubbles:true}));});wrap.append(button);
   }
  }else{control.hidden=false;place(control,field.widgets[0].box);control.classList.add('supplement-input');}
  sheet.append(wrap);
 }
 return sheet;
}
