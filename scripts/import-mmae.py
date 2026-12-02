"""Import the supplied blank MMAE proforma as unchanged PDF + vector pages and cell map."""
import argparse,hashlib,json,re,shutil,subprocess,sys,xml.etree.ElementTree as ET
from pathlib import Path
import pdfplumber
parser=argparse.ArgumentParser();parser.add_argument('source',type=Path);parser.add_argument('--pdftocairo',default=shutil.which('pdftocairo') or '/Users/gigy/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/poppler/bin/pdftocairo');args=parser.parse_args();
root=Path(__file__).resolve().parents[1];source=args.source;dest=root/'mmae';dest.mkdir(exist_ok=True)
hash=hashlib.sha256(source.read_bytes()).hexdigest();shutil.copyfile(source,dest/'mmae-proforma.pdf')
cairo=args.pdftocairo
if not Path(cairo).is_file():parser.error('pdftocairo is required; supply --pdftocairo /path/to/pdftocairo')
fields=[];pages=[]
titles=['Clinical assessment and selection','Procedure and angiographic record','Outcomes and follow-up','Markwalder grading']
with pdfplumber.open(source) as doc:
 def add(id,label,page,box,**extra):
  p=doc.pages[page-1];placement={'page':page,'rect':[round(box[0]/p.width*100,5),round(box[1]/p.height*100,5),round((box[2]-box[0])/p.width*100,5),round((box[3]-box[1])/p.height*100,5)]}
  existing=next((f for f in fields if f['id']==id),None)
  if existing:existing['placements'].append(placement)
  else:fields.append({'id':id,'label':label,'placements':[placement],**extra})
 def rows(pi,ti):return [[z for z in r.cells if z] for r in doc.pages[pi-1].find_tables()[ti].rows]
 def val(pi,box):return re.sub(r'\s+',' ',doc.pages[pi-1].crop(box).extract_text() or '').strip()
 def cell(pi,ti,ri,ci,id,label=None):
  row=rows(pi,ti)[ri];box=row[ci];prompt=val(pi,box).replace('□','').strip();label=label or val(pi,row[0]);label+=(' | Printed component cues: '+prompt if prompt and prompt not in ['/','/ /'] else '')
  add(id,label,pi,[box[0]+1,box[1]+1,box[2]-1,box[3]-1])
 for i,p in enumerate(doc.pages,1):
  svg=dest/f'page-{i}.svg';subprocess.run([cairo,'-svg','-f',str(i),'-l',str(i),str(source),str(svg)],check=True,capture_output=True)
  data=svg.read_text();tree=ET.fromstring(data)
  for e in tree.iter():
   assert e.tag.rsplit('}',1)[-1] not in ['script','foreignObject']
   for k,v in e.attrib.items():
    assert not k.lower().startswith('on')
    if k.rsplit('}',1)[-1]=='href':assert v.startswith(('#','data:image/'))
  pages.append({'number':i,'title':titles[i-1],'src':f'mmae/page-{i}.svg','width':p.width,'height':p.height,'reference':p.extract_text()})
 # Outside-table blanks; signatures are not generated.
 for id,label,box in [('name','Patient name',(99,28,556,41)),('uhid','UHID',(64,45,556,59)),('age','Age',(58,63,145,77)),('dob','Date of birth',(207,63,333,77)),('sex','Sex',(363,63,556,77)),('contact','Contact number',(111,81,556,95)),('admission_date','Date of admission',(120,98,556,112)),('procedure_date','MMAE procedure date',(140,115,556,129)),('other_therapy_allergies','Steroid / other cSDH therapy and allergies',(229,422,556,435)),('ct_method_reader','Baseline CT volume method / reader',(136,599,556,611)),('completed_by','Completed by (name only, not signature)',(178,774,307,788)),('completion_date','Assessment completion date',(344,774,455,788))]:add(id,label,1,box)
 for ri,id in enumerate(['symptoms_onset','headache_pain','pre_mmae_assessment','selection_rationale','relevant_history','trauma_alcohol_history','intent_sides'],1):cell(1,0,ri,1,id)
 for ri,drug in [(9,'antiplatelet'),(10,'anticoagulant')]:
  for ci,part in [(1,'drug_dose_indication'),(2,'last_dose'),(3,'held_reversed_continued')]:cell(1,0,ri,ci,f'{drug}_{part}',drug+' '+part.replace('_',' '))
 for ri,scan in [(1,'diagnostic_ct'),(2,'pre_mmae_ct')]:
  for ci,part in enumerate(['date_reference','thickness_r_l_mm','volume_r_l_ml','shift_mm_direction'],1):cell(1,1,ri,ci,scan+'_'+part,scan.replace('_',' ')+' '+part.replace('_',' '))
 for ri,item in [(4,'density_acute_component'),(5,'membranes_septa_number'),(6,'cisterns_compression')]:
  for ci,side in [(1,'right'),(2,'left')]:cell(1,1,ri,ci,'baseline_'+side+'_'+item,'Baseline CT '+side+' '+item.replace('_',' '))
 for ri,id in [(1,'surgery_type_side_time'),(2,'surgery_timing_interval'),(3,'drain_type_dates_duration')]:cell(1,2,ri,1,id)
 for ri,names in [(5,['platelets','hemoglobin','inr']),(6,['aptt','creatinine','renal_function_method'])]:
  for ci,id in zip([1,3,5],names):cell(1,2,ri,ci,id,val(1,rows(1,2)[ri][ci-1]))
 for ri,ci,id in [(1,1,'room_in_puncture'),(1,3,'embolization_start_end'),(2,1,'closure_room_out'),(2,3,'attempt_cancel_reason'),(4,1,'anaesthesia_access_sheath'),(4,3,'puncture_closure_fluoro_minutes'),(5,1,'contrast_ml_runs'),(5,3,'air_kerma_dap')]:cell(2,0,ri,ci,id,val(2,rows(2,0)[ri][ci-1]))
 for id,label,box in [('catheters_drugs_closure','Catheters / drugs / closure device',(192,180,556,193)),('consumables_cost','Consumables / total cost INR',(203,193,371,205)),('operator','Operator name (not signature)',(131,697,307,711))]:add(id,label,2,box)
 add('procedure_date','MMAE procedure date',2,(366,697,455,711))
 angle_ids=['treatment_status','origin_calibre_tortuosity','branches_count','membrane_territory_pattern','cross_midline_supply','pre_blush','ophthalmic_connection','ica_pial_posterior_connections','facial_sta_connection','hazard_strategy','microcatheter_branches','embolic_agent','concentration_particle_coils','volume_injections_time','penetration','post_blush','residual_endpoint','complete_devascularization','targets_completed_reason','non_target_injury','image_reference_reader']
 for ri,id in enumerate(angle_ids,1):
  for ci,side in [(1,'right'),(2,'left')]:cell(2,1,ri,ci,side+'_'+id,side+' MMA: '+val(2,rows(2,1)[ri][0]))
 for id,label,box in [('name','Patient name',(99,47,286,60)),('uhid','UHID',(329,47,472,60)),('procedure_date','MMAE procedure date',(140,61,244,74)),('record_followup_date','Record / follow-up date',(359,61,455,74)),('followup_ct_method_reason','CT method / reader and missing scan reason',(258,476,556,489)),('last_residual_ct_right','Last residual CT date Right',(143,489,224,503)),('last_residual_ct_left','Last residual CT date Left',(232,489,310,503)),('first_resolved_ct_right','First resolved CT date Right',(417,489,500,503)),('first_resolved_ct_left','First resolved CT date Left',(34,502,140,511)),('outcome_doctor','Outcome doctor name (not signature)',(123,792,303,806)),('outcome_assessor_date','Outcome assessor / date',(391,792,455,806))]:add(id,label,3,box)
 for ri,id in [(1,'early_neurological_access'),(2,'discharge_date_destination_stay'),(3,'discharge_scores_antithrombotic_restart')]:cell(3,0,ri,1,id)
 for ri,day in [(5,30),(6,90),(7,180)]:
  for ci,part in enumerate(['visit_date_actual_day','status_mrs_gcs','symptoms_function_events','headache_improvement'],1):cell(3,0,ri,ci,f'day{day}_{part}',f'{day}-day clinical visit '+part.replace('_',' '))
 for ri,day in [(1,'30'),(2,'90'),(3,'180_other')]:
  for ci,part in enumerate(['date_reference','thickness_r_l_mm','volume_r_l_ml','shift_mm_direction','density_septa_r_l'],1):cell(3,1,ri,ci,f'ct_day{day}_{part}',f'{day}-day CT '+part.replace('_',' '))
 for ri in [1,2]:
  for ci,part in enumerate(['date_side','event_evidence','action_planned_unplanned','severity_attribution_outcome']):cell(3,2,ri,ci,f'event{ri}_{part}',f'Adverse event {ri}: '+part.replace('_',' '))
 for ri,id in [(1,'local_failure_90d'),(2,'failure_evidence_observed_through'),(3,'unplanned_surgery_repeat_readmission'),(4,'death_cause_last_alive'),(5,'current_medication_next_review')]:cell(3,3,ri,1,id)
 add('markwalder_stage','Assessment stage (Before MMAE / Discharge / 30 days / 90 days / 180 days / Other)',4,(128,456,558,472))
 add('markwalder_grade','Explicitly assessed Markwalder grade (0-4), never infer from symptoms or GCS',4,(180,479,236,494),choices=['0','1','2','3','4'])
 # Tick the corresponding source reference row as well as showing the recorded grade.
 grade=next(f for f in fields if f['id']=='markwalder_grade');grade['ticks']=[]
 for ri in range(1,6):
  glyph=[c for c in doc.pages[3].chars if c['text']=='□' and c['x0']>500][ri-1];grade['ticks'].append({'page':4,'value':str(ri-1),'rect':[round(glyph['x0']/doc.pages[3].width*100,5),round(glyph['top']/doc.pages[3].height*100,5),round((glyph['x1']-glyph['x0'])/doc.pages[3].width*100,5),round((glyph['bottom']-glyph['top'])/doc.pages[3].height*100,5)]})
 add('markwalder_assessment_status','Markwalder assessment status: Not assessed / Assessment limited (only if explicitly stated)',4,(266,479,558,494))
manifest={'source':hash,'version':1,'pages':pages,'fields':fields}
(root/'mmae-schema.js').write_text('export const mmaeSchema = '+json.dumps(manifest,ensure_ascii=False,indent=2)+';\nexport const mmaeSource=mmaeSchema.source;\nexport const mmaeVersion=mmaeSchema.version;\n')
print('MMAE source',hash,'pages',len(pages),'fields',len(fields))
