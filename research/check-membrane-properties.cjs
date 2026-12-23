// Reproduce with: node research/check-membrane-properties.cjs
// No datum is fitted. The main calculator's calibration is held fixed.
const D=require('../docs/design'),C=require('../docs/catalog-water'),S=require('../docs/species'),P=require('../docs/membrane-study');
console.log('filter,solute,Qb_mLmin,Qd_mLmin,scenario,Lp_mL_h_mmHg_m2,porosity,tortuosity,hdiff,clearance_mLmin,manufacturer_mLmin,error_pct,Deff_m2_s,Radd_s_m');
const filterId='nipro-elisio-19h';
for(const species of ['urea','creatinine','vitamin-b12']){
 const points=species==='urea'?C.comparable(C.find(filterId)):S.benchmarks(filterId,species);
 for(const b of points){
  const base=C.properties(D,filterId,b.qb),properties=species==='urea'?base:S.properties(base,species);
  const study=P.run({properties,filterId,species,qd:b.qd});
  for(const r of study.rows)if(r.available)console.log([filterId,species,b.qb,b.qd,r.label,r.properties.Lp,r.properties.porosity,r.properties.tortuosity,r.properties.hindrance,r.clearance_mLmin,r.manufacturerClearance_mLmin,r.errorPct,r.effectiveDiffusivity_m2_s,r.additionalResistance_s_m].join(','));
 }
}
