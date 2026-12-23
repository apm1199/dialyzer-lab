/* Property sensitivity; no observation is fitted and no input object is mutated. */
(function(root){'use strict';
const D=typeof module==='undefined'?root.DialyzerDesign:require('./design.js');
const C=typeof module==='undefined'?root.DialyzerCatalog:require('./catalog-water.js');
const S=typeof module==='undefined'?root.DialyzerSpecies:require('./species.js');
const niproSource={label:'Nipro ELISIO MM-1764 IT, 27Apr2022, pp.14–15, note 7',url:'https://www.nipro-group.com/sites/default/files/2023-11/ELISIO%20-%20MM-1764%20-%20IT%20-%2027Apr2022%20-%20Approved.pdf',qb:300,qf:60,medium:'SC measurement medium not specified in the cited note'};
function sieving(filterId,species){
 if(species!=='vitamin-b12')return null;
 if(/^baxter-theranova-(400|500)$/.test(filterId))return {value:1,scope:'Theranova 400/500 manufacturer table',source:{label:'Baxter Theranova datasheet, 2019, p.2',url:'https://www.baxter.ca/sites/g/files/ebysai1431/files/2021-09/KAL1573%20CAMP-G82-19-0002h%20Theranova_datasheet_2019_ne_8.5x11%20EN%20V7_0.pdf',qb:300,qf:60,medium:'Measured with human plasma'}};
 if(/^baxter-polyflux-(140|170|210)-h$/.test(filterId))return {value:1,scope:'Polyflux H manufacturer table',source:{label:'Baxter Polyflux H UK brochure, p.2',url:'https://renalcare.baxterhealthcare.co.uk/sites/g/files/ebysai3556/files/2023-02/Polyflux_H_Dialyse_Brochure.pdf',qb:300,qf:60,medium:'Measured with bovine plasma'}};
 if(/^nipro-elisio-\d+h$/.test(filterId))return {value:.989,source:niproSource,scope:'H family; not an individual-device measurement'};
 if(/^nipro-elisio-\d+m$/.test(filterId))return {value:.880,source:niproSource,scope:'M family; not an individual-device measurement'};
 return null;
}
function run({properties:p,filterId,species='urea',qd,trialH=.75}){
 if(!Number.isFinite(trialH)||trialH<=0||trialH>1)throw Error('Diffusive hindrance trial must be greater than 0 and at most 1.');
 const g=D.geometry(p),shared={...p,Lp:35/g.area,darcy_m2:0,hydraulicMode:'Lp',hydraulicBasis:'inner-area'};
 const scenarios=[['Entered properties',p],['Shared 35 mL/(h·mmHg) module assumption',shared],['Porosity 0.50; tortuosity √2',{...p,porosity:.5,tortuosity:Math.SQRT2}],['Trial diffusive hindrance '+trialH,{...p,hindrance:trialH}]];
 const filter=C.find(filterId);
 const observation=(species==='urea'?(filter?C.comparable(filter):[]):S.benchmarks(filterId,species)).find(b=>Math.abs(b.qb-p.feedFlow_mLmin)<1e-6&&Math.abs(b.qd-qd)<1e-6);
 let baseline=null;
 const rows=scenarios.map(([label,params])=>{
  try{
   const result=species==='urea'?D.predict(params,'water',qd):S.predict(params,'water',qd,.885,{species});
   if(baseline===null)baseline=result.kWater;
   return {label,available:true,properties:{Lp:params.Lp,porosity:params.porosity,tortuosity:params.tortuosity,hindrance:params.hindrance},clearance_mLmin:result.kWater,delta_mLmin:result.kWater-baseline,effectiveDiffusivity_m2_s:result.materialDiffusivity,additionalResistance_s_m:result.additionalSoluteResistance_s_m,filtrationFractionPct:result.filtrationFractionPct,massBalanceRelative:result.hydraulics?.massBalanceRelative??null,manufacturerClearance_mLmin:observation?.k??null,errorPct:observation?100*(result.kWater/observation.k-1):null};
  }catch(e){return {label,available:false,reason:e.message};}
 });
 return {filterId,species,qd,qb:p.feedFlow_mLmin,netUF:0,rows,sieving:sieving(filterId,species),source:C.hydraulicProfile(D,filterId,p).source,assumptions:'Exploratory water, equivalent-fibre, zero-net-UF sensitivity. Calibration, Sherwood and bulk diffusivities are held fixed. SC is a separate reported convective measurement and is not substituted for diffusive hindrance. Benchmark residuals do not independently identify an adsorption or pore mechanism.'};
}
const api={sieving,run};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DialyzerMembraneStudy=api;
})(typeof window==='undefined'?globalThis:window);
