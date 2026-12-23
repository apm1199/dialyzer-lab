const {test}=require('node:test'),assert=require('node:assert/strict');
const D=require('../docs/design'),C=require('../docs/catalog-water'),S=require('../docs/species');
const reference=(id,qb=100)=>S.properties(C.properties(D,'baxter-prismaflex-hf1000',qb),id);
test('missing housing bores derive from explicit 50% packing; documented bores are never fitted',()=>{
 for(const id of ['baxter-prismaflex-hf1000','baxter-prismaflex-hf1400','medica-smartflux-hfp120','b-braun-xevonta-hi-18']){
  const p=C.properties(D,id);assert.ok(Math.abs(D.geometry(p).packing-.5)<1e-12);assert.ok(C.geometryProfile(D,id,p).moduleDiameterAssumed);
 }
 for(const [id,bore]of [['bellco-phylther-hf-17-sd',39.5],['fresenius-fx-60',34]])assert.equal(C.properties(D,id).shellDiameter_mm,bore);
 const p=C.properties(D,'baxter-prismaflex-hf1000'),q={...p,length_mm:p.length_mm*2};assert.ok(Math.abs(C.estimatedDiameter(q)/p.shellDiameter_mm-1/Math.sqrt(2))<1e-12);
});
test('creatinine reference reconstructs four calibration observations without negative resistance',()=>{
 for(const b of S.benchmarks('baxter-prismaflex-hf1000','creatinine')){
  const r=S.predict(reference('creatinine'),'water',b.qd,.885,{species:'creatinine'});
  assert.ok(Math.abs(r.kWater-b.k)<1e-7);assert.equal(r.evidenceClass,'calibrated');assert.ok(r.additionalSoluteResistance_s_m>=0);
 }
});
test('B12 constrained calibration retains the infeasible nominal residual instead of inventing negative resistance',()=>{
 const a=S.calibration('vitamin-b12'),last=a.nodes.at(-1);
 assert.equal(last.resistance_s_m,0);assert.ok(last.constraint);assert.ok(last.fittedClearance<last.k);assert.ok(Math.abs(last.relativeErrorPct)<20);
 for(const b of a.nodes.slice(0,3))assert.ok(Math.abs(b.fittedClearance-b.k)<1e-7);
});
test('species conserve solute, preserve hydraulic results and distinguish interpolation, extrapolation and transfer',()=>{
 for(const id of Object.keys(S.solutes)){
  const p=reference(id),base=D.predict(p,'water',100),r=S.predict(p,'water',100,.885,{species:id}),high=S.predict(p,'water',1000,.885,{species:id});
  assert.ok(r.hydraulics.massBalanceRelative<1e-8);assert.ok(Math.abs(r.kWater*.885-r.qd*r.cDialysateOut)<1e-10);
  assert.equal(r.hydraulics.forward_mLmin,base.hydraulics.forward_mLmin);assert.ok(r.kWater>0&&r.kWater<100);assert.ok(high.kWater<=100);
  assert.equal(r.evidenceClass,'interpolated');assert.equal(high.evidenceClass,'extrapolated');
  assert.equal(S.predict(reference(id,200),'water',100,.885,{species:id}).evidenceClass,'unvalidated transfer');
  const zero=S.predict(p,'water',0,.885,{species:id});assert.equal(zero.kWater,0);assert.equal(zero.cDialysateOut,null);
  assert.throws(()=>S.predict(p,'blood',100,.885,{species:id}),/water/);assert.throws(()=>S.predict(p,'water',100,.885,{species:id,model:'bundle'}),/equivalent-fibre/);
  assert.throws(()=>S.predict(p,'water',100,.885,{species:id,uf:10}),/zero net UF/);
 }
});
test('HF1400 is not a calibration target; no other-filter observation enters physical prediction',()=>{
 const id='baxter-prismaflex-hf1400',filter=C.find(id),before=filter.benchmarks,p=S.properties(C.properties(D,id,200),'creatinine');
 const value=S.predict(p,'water',133).kWater;
 try{filter.benchmarks=[{qb:200,qd:133,qf:0,k:1}];assert.equal(S.predict(p,'water',133).kWater,value);}finally{filter.benchmarks=before;}
 assert.ok(S.benchmarks(id).every(p=>p.role==='external-device comparison'));
 assert.equal(S.benchmarks('nipro-elisio-17h').length,5);
});
test('new-solute resistance tails are continuous and concentration only scales removal',()=>{
 for(const id of Object.keys(S.solutes)){
  assert.ok(Math.abs(S.resistance(133+1e-6,id)-S.resistance(133,id))<.01);
  const p=reference(id),a=S.predict(p,'water',80,.5,{species:id}),b=S.predict(p,'water',80,1,{species:id});
  assert.equal(a.kWater,b.kWater);assert.equal(b.removal_mgmin,2*a.removal_mgmin);
 }
});

test('manufacturer species observations preserve protocol, uncertainty provenance and device identity',()=>{
 const DATA=require('../docs/species-data');
 for(const d of DATA.datasets)for(const id of d.filterIds){assert.ok(C.find(id),id);for(const species of Object.keys(S.solutes))for(const b of S.observations(id,species)){assert.ok(b.k>0&&b.k<=Math.min(b.qb,b.qd)+b.qf);assert.ok(b.source.url.startsWith('https://'));assert.ok(b.lower<b.k&&b.upper>b.k);}}
 assert.equal(S.benchmarks('b-braun-xevonta-hi-15','vitamin-b12').find(b=>b.qb===300).k,171);
 assert.equal(S.benchmarks('b-braun-diacap-pro-19h','vitamin-b12').find(b=>b.qb===400).k,202);
 assert.equal(S.benchmarks('nipro-elisio-17h','creatinine').find(b=>b.qb===300).k,259);
 assert.equal(S.benchmarks('fresenius-fx-classix-50','vitamin-b12').length,1);
 assert.equal(S.benchmarks('baxter-theranova-400','vitamin-b12').length,15);
 assert.ok(S.benchmarks('baxter-theranova-400').every(b=>b.uncertaintyKind==='manufacturer-tolerance'));
 assert.ok(S.benchmarks('nipro-elisio-17h').every(b=>b.uncertaintyKind==='assumed-comparison-band'));
 for(const id of ['nipro-elisio-17hx','medica-smartflux-hfp120']){assert.equal(S.benchmarks(id).length,0);assert.ok(S.observations(id).every(b=>b.qf===10));assert.match(S.dataNote(id),/UF = 10/);}
});
test('imported comparison data cannot recalibrate a species prediction',()=>{
 const DATA=require('../docs/species-data'),d=DATA.datasets.find(d=>d.filterIds.includes('b-braun-xevonta-hi-15'));
 const p=S.properties(C.properties(D,'b-braun-xevonta-hi-15',300),'vitamin-b12'),before=S.predict(p,'water',500,.885,{species:'vitamin-b12'}).kWater,old=d['vitamin-b12'][0][0];
 try{d['vitamin-b12'][0][0]=1;assert.equal(S.benchmarks('b-braun-xevonta-hi-15','vitamin-b12')[0].k,1);assert.equal(S.predict(p,'water',500,.885,{species:'vitamin-b12'}).kWater,before);}finally{d['vitamin-b12'][0][0]=old;}
});
test('B12 bound is conditional on the fluid-film closure and is transferred rather than fitted on HF1400',()=>{
 assert.ok(S.resistance(100,'vitamin-b12')>26000);assert.equal(S.resistance(133,'vitamin-b12'),0);
 const p=reference('vitamin-b12'),maximum=D.raw(p,'water',133,{resistance:0}).solute.k;
 assert.ok(maximum<63&&maximum>62.7);
 const higherSh=D.raw({...p,ShDialysate:9.85},'water',133,{resistance:0}).solute.k;
 assert.ok(higherSh>65.9);assert.equal(S.predict(S.properties(C.properties(D,'baxter-prismaflex-hf1400',200),'vitamin-b12'),'water',133,.885,{species:'vitamin-b12'}).additionalSoluteResistance_s_m,0);
});
