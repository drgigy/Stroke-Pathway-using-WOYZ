"""Import the three owner-supplied procedure PDFs without changing their artwork."""
import hashlib,json,re,shutil,subprocess,xml.etree.ElementTree as ET,argparse
from pathlib import Path
import pdfplumber
parser=argparse.ArgumentParser();parser.add_argument('source_dir',type=Path);parser.add_argument('--pdftocairo',default=shutil.which('pdftocairo') or '/Users/gigy/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/poppler/bin/pdftocairo');args=parser.parse_args()
root=Path(__file__).resolve().parents[1];schemas={}
sources=[('carotid-stenting','Carotid stenting','Carotid_stenting_A4_proforma_v1 (1).pdf'),('radial-angiography','Radial cerebral angiography','Radial_cerebral_angiography_A4_proforma_v1 (1).pdf'),('mechanical-thrombectomy','Mechanical thrombectomy','Mechanical_thrombectomy_A4_proforma_v1 (1).pdf')]
clean=lambda s:re.sub(r'\s+',' ',s or '').strip()
slug=lambda s:re.sub(r'[^a-z0-9]+','_',s.lower()).strip('_')[:70]
for kind,title,filename in sources:
 source=args.source_dir/filename;dest=root/'procedures'/kind;dest.mkdir(parents=True,exist_ok=True);shutil.copyfile(source,dest/'proforma.pdf');fields=[];pages=[]
 with pdfplumber.open(source) as doc:
  def add(id,label,n,box):
   p=doc.pages[n-1];x,y,x2,y2=box;assert x2>x and y2>y
   fields.append({'id':id,'label':label,'placements':[{'page':n,'rect':[round(x/p.width*100,5),round(y/p.height*100,5),round((x2-x)/p.width*100,5),round((y2-y)/p.height*100,5)]}]})
  for n,page in enumerate(doc.pages,1):
   svg=dest/f'page-{n}.svg';subprocess.run([args.pdftocairo,'-svg','-f',str(n),'-l',str(n),str(source),str(svg)],check=True,capture_output=True)
   for e in ET.fromstring(svg.read_text()).iter():
    assert e.tag.rsplit('}',1)[-1] not in ['script','foreignObject']
    for k,v in e.attrib.items():
     assert not k.lower().startswith('on')
     if k.rsplit('}',1)[-1]=='href':assert v.startswith(('#','data:image/'))
   pages.append({'number':n,'title':['Clinical assessment and selection','Procedure record','Outcomes and follow-up'][n-1],'src':f'procedures/{kind}/page-{n}.svg','width':page.width,'height':page.height,'reference':page.extract_text()})
   for ti,table in enumerate(page.find_tables()):
    extracted=table.extract();headers=[clean(h) for h in extracted[0]]
    paired=len(headers)==4 and headers[0]==headers[2] # timings / KPI intervals
    event=headers[0]=='Event date'
    for ri,row in enumerate(table.rows[1:],1):
     vals=extracted[ri];rowlabel=clean(vals[0]);rowlabel=('Pass '+rowlabel) if headers[0]=='Pass' else rowlabel;cells=row.cells
     indices=[1,3] if paired else range(0 if event else 1,len(cells))
     for ci in indices:
      box=cells[ci]
      if box is None:continue
      label=clean(vals[ci-1]) if paired else (f'Event {ri}: {headers[ci]}' if event else f'{rowlabel}: {headers[ci]}')
      cues=clean(vals[ci]).replace('_','').strip()
      if cues:label+=' | Printed component cues: '+cues
      fieldid=f'p{n}_t{ti}_r{ri}_'+slug(clean(vals[ci-1]) if paired else headers[ci])
      add(fieldid,label,n,(box[0]+1,box[1]+1,box[2]-1,box[3]-1))
  for id,label,box in [('name','Patient name',(99,28,556,41)),('uhid','UHID',(64,45,556,59)),('age','Age',(58,63,145,77)),('dob','Date of birth',(207,63,333,77)),('sex','Sex',(363,63,556,77)),('contact','Contact number',(111,81,556,95)),('admission_date','Date of admission',(120,98,556,112))]:add(id,label,1,box)
  dateblank=next(w for w in doc.pages[0].extract_words() if 110<w['top']<128 and '_' in w['text']);add('procedure_date',title+' procedure date',1,(dateblank['x0'],115,556,129))
 schemas[kind]={'type':kind,'title':title,'source':hashlib.sha256(source.read_bytes()).hexdigest(),'version':1,'pdf':f'procedures/{kind}/proforma.pdf','pages':pages,'fields':fields}
 print(kind,len(pages),'pages',len(fields),'field cells')
(root/'procedure-schemas.js').write_text('// Generated from the unchanged owner-supplied blank PDFs.\nexport const procedureSchemas='+json.dumps(schemas,ensure_ascii=False,indent=2)+';\n')
