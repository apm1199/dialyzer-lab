const {test}=require('node:test'),assert=require('node:assert/strict'),D=require('../docs/design.js'),C=require('../docs/catalog-water.js');
test('source water permeance converts using source geometry and temperature viscosity, not blood KUF',()=>{for(const id of ['baxter-polyflux-210-h','baxter-theranova-500']){const s=C.sourceFor(id),p=C.applyWaterProfile(D,C.properties(D,id),s.id),ri=s.diameter_um*1e-6/2,lc=ri*Math.log1p(s.thickness_um*1e-6/ri);assert.ok(Math.abs(p.darcy_m2/(s.lp*1e-6/3600/133.322387415*s.mu_Pas*lc)-1)<1e-14);const g=D.geometry({...p,muPore:s.mu_Pas});assert.ok(Math.abs(g.lpCyl/(s.lp*1e-6/3600/133.322387415)-1)<1e-14);for(const qb of [100,300,500])assert.equal(C.applyWaterProfile(D,C.properties(D,id,qb),s.id).darcy_m2,p.darcy_m2);}});
test('shared module conductance uses the declared effective area when a reported count is available',()=>{const p=C.properties(D,'baxter-prismaflex-hf1000');assert.equal(p.fiberCount,0);assert.ok(C.find('baxter-prismaflex-hf1000').properties.fiberCount>0);assert.ok(Math.abs(p.Lp*D.geometry(p).area-35)<1e-10);});
test('product-matched water measurements expose unresolved temperature; family-only profiles require explicit Research application',()=>{const p=C.properties(D,'nipro-elisio-19h');assert.equal(C.sourceFor('nipro-elisio-19h').temperature_C,null);const out=C.applyWaterProfile(D,p,'elisio19h-water');assert.equal(out.Lp,C.waterProfiles.find(s=>s.id==='elisio19h-water').lp);assert.equal(out.hydraulicMode,'Lp');assert.throws(()=>C.applyWaterProfile(D,p,'xevonta-hi-water-family'),/area basis/);const scenario=C.applyWaterProfile(D,p,'xevonta-hi-water-family','inner-area');assert.ok(scenario.Lp>217&&scenario.Lp<218);assert.equal(C.properties(D,'nipro-elisio-19h').Lp,p.Lp);assert.ok(out.Lp>124);});
test('literature profiles do not change geometry or manufacturer clearance targets',()=>{const p=C.properties(D,'b-braun-xevonta-hi-18'),out=C.applyWaterProfile(D,p,'xevonta-hi-water-family','inner-area');for(const key of ['length_mm','fiberCount','area_m2','diameter_um','thickness_um','shellDiameter_mm'])assert.equal(out[key],p[key]);});
test('historical normalisation remains identifiable and is never promoted to a water measurement',()=>{const h=C.hydraulicProfile(D,'reference',D.designDefaults);assert.equal(h.state,'historical-reference');assert.match(h.referenceNote,/not an independently verified/);assert.equal(C.sourceFor('baxter-prismaflex-hf1000'),null);assert.equal(D.defaults.Lp,32);});
test('changing retained device KUF metadata cannot affect active water inputs',()=>{for(const id of ['b-braun-xevonta-hi-18','baxter-polyflux-210-h']){const f=C.find(id),old=f.derived,before=C.properties(D,id,300);try{f.derived={KUF_mL_h_mmHg:1e12,LpDerivation:'not a water measurement'};assert.deepEqual(C.properties(D,id,300),before);}finally{f.derived=old;}}});

test('project CFD drops identify axial resistance scales and the coupled solve conserves urea',()=>{
 const s=C.pressureCalibration(D),p=C.properties(D,s.filterId,300),h=D.hydraulics(p,'water',500);
 assert.ok(Math.abs((h.pb[0]-h.pb.at(-1))/2715.852-1)<1e-9);
 assert.ok(Math.abs((h.pd.at(-1)-h.pd[0])/4227.946-1)<1e-9);
 assert.ok(Math.abs(h.net)<1e-15);
 for(let i=0;i<p.cells;i++)assert.ok(Math.abs(h.tmp[i]-h.jv[i]/h.g.lpCyl)<1e-10);
 const result=D.predict(p,'water',500);
 assert.ok(result.hydraulics.massBalanceRelative<1e-8);
 assert.ok(result.hydraulics.minTMP_mmHg<0&&result.hydraulics.maxTMP_mmHg>0);
 const custom=D.predict({...p,axialScaleDialysate:1},'water',500);
 assert.notEqual(result.kWater,custom.kWater);
});
