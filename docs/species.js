/* Species-specific, explicitly calibrated scalar branch. Other-filter targets never enter prediction. */
(function(root){'use strict';
const M=typeof module==='undefined'?root.DialyzerModel:require('./model.js');
const D=typeof module==='undefined'?root.DialyzerDesign:require('./design.js');
const C=typeof module==='undefined'?root.DialyzerCatalog:require('./catalog-water.js');
const DATA=typeof module==='undefined'?root.DialyzerSpeciesData:require('./species-data.js');
const F=1e-6/60,MMHG=133.322387415;
const source={label:'Baxter PRISMAFLEX HF series, USMP/MG120/14-0004(2), 03/16',url:'https://mea.baxter.com/sites/g/files/ebysai2416/files/2018-11/USMP_MG120_14-0004%283%29_Prismaflex%2BHF%2BSeries%2BSpec%2BSheet_FINAL.pdf',page:3,medium:'saline at 37 °C',netUF:0};
const diffusionSource={label:'A. Broek, thesis, Chapter 5, Table 1, p.107',url:'https://ris.utwente.nl/ws/portalfiles/portal/279876616/thesis_A_Broek.pdf',temperature_C:37,value_m2_s:1.171e-9,uncertainty_m2_s:.005e-9};
const solutes={
 creatinine:{name:'Creatinine',diffusivity:1.171e-9,uncertainty:.005e-9,tolerance:.1,values:[[16.5,41,61,84],[16.6,41,65,114]]},
 'vitamin-b12':{name:'Vitamin B12',diffusivity:.419e-9,uncertainty:.011e-9,tolerance:.2,values:[[16.2,36,48,63],[16.5,38,55,84]]}
};
const bindingSource={label:'Obeid et al., Clinical Chemistry 2006, PMID 16384893',url:'https://pubmed.ncbi.nlm.nih.gov/16384893/',note:'B12 is carried by haptocorrin and transcobalamin. The transcobalamin-bound fraction is not free B12. No fixed free fraction or blood-clearance correction is inferred from these carrier percentages.'};
const qNodes=[17,42,67,133];
function properties(p,id='creatinine'){const d=solutes[id];if(!d)throw Error('Unknown solute.');return {...p,waterDiffusivity:d.diffusivity,dialysateDiffusivity:d.diffusivity,membraneDiffusivity:d.diffusivity};}
function observations(filterId,id='creatinine'){
 const d=solutes[id],index=['baxter-prismaflex-hf1000','baxter-prismaflex-hf1400'].indexOf(filterId);
 return d&&index>=0?qNodes.map((qd,i)=>({qb:index?200:100,qd,qf:0,k:d.values[index][i],lower:d.values[index][i]*(1-d.tolerance),upper:d.values[index][i]*(1+d.tolerance),uncertaintyKind:'manufacturer-tolerance',role:index?'external-device comparison':'calibration',source})):DATA.observations(filterId,id);
}
function benchmarks(filterId,id='creatinine'){return observations(filterId,id).filter(b=>b.qf===0);}
function dataNote(filterId,id='creatinine'){const all=observations(filterId,id);return all.length&&!all.some(b=>b.qf===0)?'Published '+solutes[id]?.name+' observations found at net UF = '+[...new Set(all.map(b=>b.qf))].join(', ')+' mL/min; excluded from zero-UF comparison. '+all[0].source.label+'.':'';}
const identified=new Map();
function calibration(id='creatinine'){
 if(identified.has(id))return identified.get(id);const spec=solutes[id];if(!spec)throw Error('Unknown solute.');
 const p=properties(C.properties(D,'baxter-prismaflex-hf1000',100),id),g=D.geometry(p),material=p.membraneDiffusivity*p.porosity/p.tortuosity*p.hindrance;
 const intrinsic=g.lc/material;
 const nodes=benchmarks('baxter-prismaflex-hf1000',id).map(b=>{
  const maximum=D.raw(p,'water',b.qd,{resistance:0}).solute.k;
  if(maximum<b.k)return {...b,resistance_s_m:0,permeability_m_s:1/intrinsic,fittedClearance:maximum,relativeErrorPct:100*(maximum/b.k-1),constraint:'nonnegative resistance bound; exact nominal target infeasible'};
  let lo=0,hi=1e5;
  while(D.raw(p,'water',b.qd,{resistance:hi}).solute.k>b.k&&hi<1e14)hi*=2;
  if(hi>=1e14)throw Error('Creatinine calibration could not bracket a nonnegative resistance.');
  for(let i=0;i<48;i++){const mid=(lo+hi)/2,k=D.raw(p,'water',b.qd,{resistance:mid}).solute.k;if(k>b.k)lo=mid;else hi=mid;}
  const resistance=(lo+hi)/2;
  return {...b,resistance_s_m:resistance,permeability_m_s:1/(intrinsic+resistance),fittedClearance:D.raw(p,'water',b.qd,{resistance}).solute.k,relativeErrorPct:0,constraint:null};
 });
 const x=[0,...qNodes],y=[0,...nodes.map(n=>n.permeability_m_s)],slopes=M.pchipSlopes(x,y);
 slopes[slopes.length-1]=(y.at(-1)-y.at(-2))/(x.at(-1)-x.at(-2));
 const r0=nodes.at(-1).resistance_s_m,rSlope=-slopes.at(-1)/(y.at(-1)**2);
 const result={referenceFilter:'baxter-prismaflex-hf1000',species:id,source,diffusionSource:{...diffusionSource,value_m2_s:spec.diffusivity,uncertainty_m2_s:spec.uncertainty},referenceProperties:p,intrinsic,nodes,x,y,slopes,
  tailScale_mLmin:rSlope<0&&r0>0?-r0/rSlope:null};
 identified.set(id,result);return result;
}
function resistance(qd,id='creatinine'){
 if(!Number.isFinite(qd)||qd<0)throw Error('Select a finite nonnegative dialysate flow.');
 if(qd===0)return Infinity;
 const a=calibration(id);
 if(qd<=133){const permeability=M.interpolate(a.x,a.y,qd,a.slopes);return Math.max(0,1/permeability-a.intrinsic);}
 // Same exponential-tail hypothesis as the urea branch, newly identified from creatinine nodes.
 // It is an extrapolation, not a validated high-flow law.
 return a.tailScale_mLmin===null?a.nodes.at(-1).resistance_s_m:a.nodes.at(-1).resistance_s_m*Math.exp(-(qd-133)/a.tailScale_mLmin);
}
function predict(input,fluid,qd,cin=.885,{model='fibre',uf=0,species='creatinine'}={}){
 if(fluid!=='water'||model!=='fibre'||uf!==0)throw Error('This solute currently supports water, equivalent-fibre transport and zero net UF only.');
 const p=D.validate(input);if(!(cin>0&&Number.isFinite(cin)))throw Error('Enter a positive inlet concentration.');
 const g=D.geometry(p),qb=p.feedFlow_mLmin,material=p.membraneDiffusivity*p.porosity/p.tortuosity*p.hindrance;
 if(qd===0)return {species,qd,qb,qw:qb,netUF:0,koa:0,kWater:0,kBulk:0,cWaterIn:cin,cWaterOut:cin,cBulkOut:cin,cDialysateOut:null,removal_mgmin:0,dapp:0,additionalSoluteResistance_s_m:null,design:p,conductanceRatio:1,materialDiffusivity:material,hydraulicDarcy:g.k,moduleConductance_mL_h_mmHg:g.moduleConductance_mL_h_mmHg,hydraulics:null,filtrationFraction:null,filtrationFractionPct:null,evidenceClass:'zero-flow limit',status:'Zero-flow limit',model:'Species-specific scalar model'};
 const rAdd=resistance(qd,species),raw=D.raw(p,'water',qd,{resistance:rAdd}),h=raw.flow,s=raw.solute,k=s.k;
 const cap=Math.min(qb,qd),koa=M.koaFromK(Math.max(cap*1e-12,Math.min(k,cap*(1-1e-10))),qb,qd);
 const reference=calibration(species).referenceProperties;
 const exactReference=Object.keys(reference).every(key=>p[key]===reference[key]);
 const evidenceClass=exactReference?(qNodes.includes(qd)?(calibration(species).nodes.find(n=>n.qd===qd)?.constraint?'calibrated at nonnegative bound':'calibrated'):qd<17||qd>133?'extrapolated':'interpolated'):'unvalidated transfer';
 return {species,qd,qb,qw:qb,netUF:0,koa,kWater:k,kBulk:k,cWaterIn:cin,cWaterOut:cin*(1-k/qb),cBulkOut:cin*(1-k/qb),cDialysateOut:k*cin/qd,removal_mgmin:k*cin,dapp:g.lc/s.rm,additionalSoluteResistance_s_m:rAdd,design:p,conductanceRatio:1,materialDiffusivity:s.material,hydraulicDarcy:g.k,moduleConductance_mL_h_mmHg:g.moduleConductance_mL_h_mmHg,rawDesignClearance:k,rawReferenceClearance:null,extrapolated:qd>133||qd<17,evidenceClass,calibrationSource:source,calibrationRange:{qb:100,qd:[17,133],netUF:0},status:evidenceClass,model:solutes[species].name+' · conservative 1D scalar model · HF1000 calibrated',filtrationFraction:h.forward/(qb*F),filtrationFractionPct:100*h.forward/(qb*F),
 hydraulics:{forward_mLmin:h.forward/F,back_mLmin:h.back/F,net_mLmin:h.net/F,bloodPressureDrop_mmHg:(h.pb[0]-h.pb.at(-1))/MMHG,dialysatePressureDrop_mmHg:(h.pd.at(-1)-h.pd[0])/MMHG,minTMP_mmHg:Math.min(...h.tmp)/MMHG,maxTMP_mmHg:Math.max(...h.tmp)/MMHG,meanTMP_mmHg:h.tmp.reduce((a,b)=>a+b,0)/h.tmp.length/MMHG,peakTMP_mmHg:Math.max(...h.tmp.map(Math.abs))/MMHG,axialReversal:h.axialReversal,fibers:g.nf,massBalanceRelative:s.balance,x_m:Array.from({length:p.cells},(_,i)=>(i+.5)*g.dx),Jv_ms:h.jv,PeBarrier:s.barrierPe,barrierPermeability_ms:s.barrierPermeability,rawCb:s.cb,rawCd:s.cd,waterFraction:h.fwMid,bloodPressureFace_Pa:h.pb,dialysatePressureFace_Pa:h.pd}};
}
const api={solutes,properties,observations,benchmarks,dataNote,calibration,resistance,predict,source,diffusionSource,bindingSource};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DialyzerSpecies=api;
})(typeof window==='undefined'?globalThis:window);
