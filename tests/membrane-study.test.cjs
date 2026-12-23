const {test}=require('node:test'),assert=require('node:assert/strict'),D=require('../docs/design'),C=require('../docs/catalog-water'),S=require('../docs/species'),P=require('../docs/membrane-study');
test('Elisio 19H uses its matched clean-water measurement; neighbouring families keep explicit assumptions',()=>{
 const p=C.properties(D,'nipro-elisio-19h',300),h=C.hydraulicProfile(D,'nipro-elisio-19h',p);
 assert.ok(Math.abs(p.Lp-124.78975462044)<1e-10);assert.equal(h.sourceValueMatches,true);assert.equal(h.source.temperature_C,null);
 for(const id of ['nipro-elisio-17h','nipro-elisio-19m','nipro-elisio-19l']){const other=C.properties(D,id);assert.ok(Math.abs(other.Lp*D.geometry(other).area-35)<1e-10);}
 assert.equal(p.porosity,.5205);assert.equal(p.tortuosity,Math.SQRT2);
});
test('property trials conserve species and keep calibration fixed without mutating input',()=>{
 for(const species of ['urea','creatinine','vitamin-b12']){
  const base=C.properties(D,'nipro-elisio-19h',300),p=species==='urea'?base:S.properties(base,species),before={...p};
  const out=P.run({properties:p,filterId:'nipro-elisio-19h',species,qd:500});assert.equal(out.rows.length,4);assert.deepEqual(p,before);
  assert.ok(out.rows.every(r=>r.available&&r.massBalanceRelative<1e-8));
  const [entered,shared,porosity,hindrance]=out.rows;
  assert.ok(entered.clearance_mLmin>shared.clearance_mLmin);assert.ok(hindrance.clearance_mLmin<entered.clearance_mLmin);
  assert.equal(porosity.properties.porosity,.5);assert.equal(porosity.properties.tortuosity,Math.SQRT2);
  assert.ok(out.rows.every(r=>r.additionalResistance_s_m===entered.additionalResistance_s_m));
  assert.equal(hindrance.effectiveDiffusivity_m2_s,entered.effectiveDiffusivity_m2_s*.75);
 }
});
test('reported sieving is separate from diffusive sensitivity and never inferred for missing filters',()=>{
 assert.equal(P.sieving('nipro-elisio-17h','vitamin-b12').value,.989);assert.equal(P.sieving('nipro-elisio-17m','vitamin-b12').value,.88);
 assert.equal(P.sieving('nipro-elisio-17l','vitamin-b12'),null);assert.equal(P.sieving('nipro-elisio-17h','creatinine'),null);
 const p=S.properties(C.properties(D,'nipro-elisio-19h',300),'vitamin-b12');
 const out=P.run({properties:p,filterId:'nipro-elisio-19h',species:'vitamin-b12',qd:500});
 assert.equal(out.rows[0].manufacturerClearance_mLmin,195);assert.equal(out.rows[3].properties.hindrance,.75);assert.equal(out.rows[0].properties.hindrance,1);
 assert.throws(()=>P.run({properties:p,qd:500,trialH:0}),/hindrance/);
 const custom=P.run({properties:p,filterId:null,species:'vitamin-b12',qd:501});assert.ok(custom.rows.every(r=>r.manufacturerClearance_mLmin===null));
});
