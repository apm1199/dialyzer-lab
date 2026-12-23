/* Diagnostics only: these functions never alter solver inputs or fitted coefficients. */
(function(root){'use strict';
function effectiveness(ntu,r){if(!Number.isFinite(ntu)||ntu<0||!Number.isFinite(r)||r<0||r>1)throw Error('Invalid exchanger groups.');if(Math.abs(1-r)<1e-8)return ntu/(1+ntu);const a=ntu*(1-r);return -Math.expm1(-a)/(1-r*Math.exp(-a));}
function fromResult(result){const qw=result.qw,qd=result.qd+(result.netUF??0),qmin=Math.min(qw,qd),qmax=Math.max(qw,qd),pe=result.hydraulics?.PeBarrier?.filter(Number.isFinite)||[];return {grossFiltration_mLmin:result.hydraulics?.forward_mLmin??null,backfiltration_mLmin:result.hydraulics?.back_mLmin??null,netUltrafiltration_mLmin:result.hydraulics?.net_mLmin??null,species:result.species||'urea',apparentMembraneDiffusivity_m2_s:result.dapp??null,additionalSoluteResistance_s_m:result.additionalSoluteResistance_s_m??null,equivalentKoa_mLmin:result.koa,moduleConductance_mL_h_mmHg:result.moduleConductance_mL_h_mmHg??null,qmin_mLmin:qmin,capacityRatio:qmax>0?qmin/qmax:null,ntu:qmin>0?result.koa/qmin:null,effectiveness:qmin>0?result.kWater/qmin:null,extraction:qw>0?result.kWater/qw:null,barrierPe:pe.length?{min:Math.min(...pe),max:Math.max(...pe),maxAbs:Math.max(...pe.map(Math.abs)),values:pe}:null,convectiveSievingAssumption:1,localDiagnosticsBasis:'Local 1D equivalent barrier, including film and membrane resistances, before global reference normalisation'};}
// Arithmetic cell means of local resistances, not an inverse global K0A.
function resistanceBreakdown(result,fluid='water'){
 const p=result.design,h=result.hydraulics;
 if(!p||!h||!Number.isFinite(result.additionalSoluteResistance_s_m))return null;
 const ri=p.diameter_um*1e-6/2,ro=ri+p.thickness_um*1e-6,lc=ri*Math.log(ro/ri);
 const n=h.fibers,rd=p.shellDiameter_mm>0?p.shellDiameter_mm/2000/Math.sqrt(n):ro/Math.sqrt(p.packing);
 const intrinsic=lc/result.materialDiffusivity,added=result.additionalSoluteResistance_s_m;
 const feed=h.waterFraction.map(fw=>2*ri/(p.ShBlood*(fluid==='water'?p.waterDiffusivity:fw*p.bloodDiffusivity)));
 const dialysate=2*(rd-ro)/(p.ShDialysate*p.dialysateDiffusivity);
 const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
 const total=h.barrierPermeability_ms.map(v=>1/v),feedMean=mean(feed),totalMean=mean(total);
 return {intrinsicMembrane_s_m:intrinsic,additional_s_m:added,membraneWithAdditional_s_m:intrinsic+added,
  feedFilm_s_m:{min:Math.min(...feed),max:Math.max(...feed),mean:feedMean},dialysateFilm_s_m:dialysate,
  totalLocalBarrier_s_m:{min:Math.min(...total),max:Math.max(...total),mean:totalMean},
  reconstructionResidual_s_m:Math.max(...total.map((r,i)=>Math.abs(r-(feed[i]+intrinsic+added+dialysate)))),
  basis:'Arithmetic cell means of local inner-area resistances before urea global normalisation; not global K0A inversion.'};
}
function compareKoa(result,observed,test,fluid){if(observed===''||observed===null||observed===undefined)return null;const k=Number(observed);if(!Number.isFinite(k)||k<=0)return {matched:false,reason:'Enter a positive manufacturer K0A.'};let reason='';if(fluid!=='water'||!['water','saline'].includes(test.medium))reason='Select a documented aqueous test and calculate in water mode.';else if(![test.qb,test.qd,test.qf].every(Number.isFinite))reason='Enter the manufacturer test flows.';else if(Math.abs(test.qf)>1e-9)reason='Manufacturer test UF must be zero for this comparison.';else if(Math.abs(test.qb-result.qb)>1e-6||Math.abs(test.qd-result.qd)>1e-6)reason='Manufacturer and model inlet/dialysate flows do not match.';else if(result.qd<=0)reason='K0A comparison requires positive dialysate flow.';return {observed_mLmin:k,predicted_mLmin:result.koa,test:{...test},matched:!reason,reason,differencePct:reason?null:100*(result.koa/k-1),usedForPrediction:false};}
const api={effectiveness,fromResult,resistanceBreakdown,compareKoa};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.DialyzerTransportMetrics=api;
})(typeof window!=='undefined'?window:globalThis);

