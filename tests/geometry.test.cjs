const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../docs/catalog-water.js'),D=require('../docs/design.js');
test('total module length bounds active length without changing transport',()=>{const p={length_mm:120,totalLength_mm:128};assert.equal(D.validate(p).length_mm,120);for(const length_mm of [128,218])assert.throws(()=>D.validate({...p,length_mm}),/shorter than the total/);assert.throws(()=>D.validate({...p,totalLength_mm:-1}),/not be negative/);assert.equal(D.predict({length_mm:120},'water',100).kWater,D.predict(p,'water',100).kWater);});
test('HCD remains selectable but requires active length instead of impossible reference geometry',()=>{for(const [id,bound]of [['medtronic-hcd-015',128],['medtronic-hcd-025',140]]){const f=C.find(id),p=C.properties(D,id),g=C.geometryProfile(D,id,p);assert.ok(C.applicable(f));assert.equal(p.length_mm,0);assert.equal(p.totalLength_mm,bound);assert.equal(g.missingActive,true);assert.equal(g.rows.find(r=>r.key==='length_mm').value,null);assert.throws(()=>D.predict({...p,Lp:32},'water',10),/length_mm/);assert.throws(()=>D.predict({...p,Lp:32,length_mm:218},'water',10),/shorter than the total/);}});
test('Clearum total module lengths never become active fibre lengths',()=>{for(const [size,bound]of [[13,306],[15,306],[17,306],[20,366],[22,366]]){const id='medtronic-clearum-hs-'+size,p=C.properties(D,id),g=C.geometryProfile(D,id,p);assert.equal(p.totalLength_mm,bound);assert.equal(p.length_mm,size<20?246:308);assert.equal(g.rows.find(r=>r.key==='length_mm').state,'catalog value');assert.ok(!g.missingCore.includes('length_mm'));assert.match(g.rows.find(r=>r.key==='length_mm').source.url,/K193542/);}});
test('reported active lengths survive loading; editing does not rewrite catalog',()=>{const id='nipro-elisio-17h',p=C.properties(D,id),before=JSON.stringify(C.find(id));assert.equal(p.length_mm,271);assert.equal(C.geometryProfile(D,id,p).rows.find(r=>r.key==='length_mm').state,'catalog value');const modified=C.geometryProfile(D,id,{...p,length_mm:260});assert.equal(modified.rows.find(r=>r.key==='length_mm').state,'modified input');assert.equal(JSON.stringify(C.find(id)),before);});
test('area-based counts inherit geometry assumptions and remain distinguishable from reported counts',()=>{const id='b-braun-xevonta-lo-20',p=C.properties(D,id),g=C.geometryProfile(D,id,p),row=g.rows.find(r=>r.key==='fiberCount');assert.equal(g.moduleDiameterAssumed,true);assert.equal(row.state,'derived; inherits input assumptions');assert.ok(Math.abs(row.value-D.geometry(p).nf)<1e-9);assert.ok(g.missingCore.includes('length_mm'));assert.ok(g.warning.includes('reference assumptions'));});
test('FX60 uses the coherent manufacturer comparison specimen rather than a reference active length',()=>{const p=C.properties(D,'fresenius-fx-60');assert.equal(p.length_mm,228);assert.equal(p.fiberCount,0);assert.equal(C.find('fresenius-fx-60').properties.fiberCount,10752);assert.equal(p.diameter_um,184);assert.equal(p.thickness_um,37);assert.equal(p.shellDiameter_mm,34);assert.match(C.find('fresenius-fx-60').geometryFieldSources.length_mm.url,/US20240286082/);assert.ok(p.Lp>0);});
test('xevonta Hi dimensional specifications apply to the four listed sizes only',()=>{
 for(const [size,length,count,total] of [[15,237,10750,300],[18,277,10750,340],[20,277,12250,340],[23,277,13820,340]]){
  const id='b-braun-xevonta-hi-'+size,p=C.properties(D,id),g=C.geometryProfile(D,id,p);
  assert.deepEqual([p.length_mm,C.find(id).properties.fiberCount,p.totalLength_mm],[length,count,total]);
  assert.equal(g.rows.find(r=>r.key==='length_mm').source.location,'§5.4');
  assert.equal(p.Lp,217);
 }
 for(const f of C.filters.filter(f=>/xevonta (Lo|Hi 10|Hi 12)/i.test(f.name)))assert.equal(f.geometryFieldSources?.length_mm,undefined);
});

test('commercial presets preserve effective area and derive counts while retaining documented counts as metadata',()=>{
 for(const filter of C.filters.filter(C.applicable)){
  const p=C.properties(D,filter.id,300);
  if(filter.id==='reference'||!(p.length_mm>0))continue;
  assert.equal(p.fiberCount,0,filter.id);
  const g=D.geometry(p);
  assert.ok(Math.abs(g.area-p.area_m2)<1e-12,filter.id);
  assert.ok(Math.abs(g.nf-p.area_m2/(Math.PI*p.diameter_um*1e-6*p.length_mm/1000))<1e-8,filter.id);
 }
 const id='bellco-phylther-hf-17-sd',p=C.properties(D,id);
 assert.equal(C.find(id).properties.fiberCount,11200);
 assert.ok(Math.abs(D.geometry(p).nf-11200)>1);
 assert.throws(()=>D.validate({...C.properties(D,'baxter-polyflux-21-l'),shellDiameter_mm:33}),/too small/);
});
