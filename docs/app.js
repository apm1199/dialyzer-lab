'use strict';
const D=window.DialyzerDesign,M=window.DialyzerModel,V=window.DialyzerChecks,C=window.DialyzerCatalog,$=id=>document.getElementById(id);
let last=null,lastComparison=null,mode='standard',validationKey=null,validationAxis='qb',geometryOrigin='baxter-prismaflex-hf1000',activeHydraulicProfileId=null;
const T=window.DialyzerTransportMetrics,S=window.DialyzerSpecies;
let activeSolute='urea';
const diffusionKeys=['waterDiffusivity','dialysateDiffusivity','membraneDiffusivity'];
const soluteEdits={};
let lastSoluteComparison=[];
const soluteColours={urea:'#123b5a',creatinine:'#2b8a78','vitamin-b12':'#8b4cab'};
function nameForSolute(id){return id==='urea'?'Urea':S.solutes[id].name;}
function parametersForSolute(p,id){
 if(id===soluteId())return {...p};
 const defaults=id==='urea'?D.defaults:S.properties(D.defaults,id),values=soluteEdits[id]||defaults;
 return {...p,...Object.fromEntries(diffusionKeys.map(key=>[key,values[key]]))};
}
function syncPlotSolutes(){
 const selected=[soluteId()];
 for(const id of ['plotSolute2','plotSolute3']){const select=$(id);if(selected.includes(select.value))select.value=['urea','creatinine','vitamin-b12'].find(key=>!selected.includes(key));for(const option of select.options)option.disabled=selected.includes(option.value);selected.push(select.value);}
 const count=Number($('plotSoluteCount').value);$('plotSolute2Label').hidden=count<2;$('plotSolute3Label').hidden=count<3;
 return selected.slice(0,count);
}
function updateSoluteSummary(result,fluid){
 const p=result.design,b=T.resistanceBreakdown(result,fluid),sci=value=>Number.isFinite(value)?value.toExponential(3)+' m²/s':'—';
 set('summaryBulkD',sci(p.waterDiffusivity));set('summaryMembraneD',sci(result.materialDiffusivity));set('summaryApparentD',sci(result.dapp));set('summaryRadd',result.qd===0?'∞ · zero-flow limit':Number.isFinite(result.additionalSoluteResistance_s_m)?f(result.additionalSoluteResistance_s_m,0)+' s/m':'—');
 const show=value=>b?f(value,0)+' s/m':'N/A · zero-flow limit';
 set('resistanceFeedFilm',show(b?.feedFilm_s_m.mean));set('resistanceIntrinsic',show(b?.intrinsicMembrane_s_m));set('resistanceAdditional',show(b?.additional_s_m));set('resistanceDialysateFilm',show(b?.dialysateFilm_s_m));set('resistanceTotal',show(b?.totalLocalBarrier_s_m.mean));
 set('resistanceMeaning',b&&b.additional_s_m===0?'Radd = 0 leaves a dialysate film of '+f(b.dialysateFilm_s_m,0)+' s/m, plus the feed film and intrinsic membrane resistance.'+(soluteId()==='vitamin-b12'?' The HF1000 B12 fit reaches its nonnegative bound at Qd = 133 mL/min and transfers that bound to other devices; this is not evidence that bundle effects vanish.':'')+' Deff and Dapp are not bulk-fluid diffusivities.':'Radd is the calibrated residual added to the intrinsic membrane and fluid-film resistances. It is not the whole resistance of the bundle.');
}
function soluteOverlay(p,fluid,qd,cin,qValues,comparison){
 const selected=syncPlotSolutes(),entries=[],extras=[],points=[];
 const add=(id,tag,properties,known=null)=>{
  const label=tag+' · '+nameForSolute(id),values=parametersForSolute(properties,id);let result=known,reason=null,samples;
  try{result=result||predictForSolute(id,$('transportModel').value,values,fluid,qd,cin,usesBundleCalibration()?$('bundleUf').valueAsNumber:0);samples=known?[]:qValues.map(q=>{try{const r=predictForSolute(id,$('transportModel').value,values,fluid,q,cin,usesBundleCalibration()?$('bundleUf').valueAsNumber:0);return[q,$('chartMetric').value==='filtration'?r.filtrationFractionPct:r.kWater];}catch{return[q,null];}});}catch(e){reason=e.message;samples=qValues.map(q=>[q,null]);}
  const b=result?T.resistanceBreakdown(result,fluid):null;
  entries.push({species:id,filter:tag,label,available:!!result,reason,clearance_mLmin:result?.kWater??null,properties:{waterDiffusivity:values.waterDiffusivity,membraneDiffusivity:values.membraneDiffusivity},effectiveDiffusivity_m2_s:result?.materialDiffusivity??null,dapp_m2_s:result?.dapp??null,additionalResistance_s_m:result?.additionalSoluteResistance_s_m??null,resistances:b});
  return {label:label+(reason?' · unavailable':''),color:soluteColours[id],dash:tag.startsWith('B')?'6 4':null,points:samples,id:tag.charAt(0)+'-'+id};
 };
 const primaryName='A · '+(C.find(geometryOrigin)?.name||'Custom filter');
 points.push(add(selected[0],primaryName,p,last));
 if(comparison)points.push(add(selected[0],'B · '+C.find(comparison.filterId).name,comparison.properties,comparison.result));
 for(const id of selected.slice(1)){
  extras.push(add(id,primaryName,p));if(comparison)extras.push(add(id,'B · '+C.find(comparison.filterId).name,comparison.properties));
 }
 const all=[...points,...extras];lastSoluteComparison=entries;
 $('plotSoluteNotice').hidden=selected.length===1;
 set('plotSoluteNotice',($('chartMetric').value==='filtration'?'Filtration fraction is hydraulic: solutes on the same filter share the same FF curve. ':'')+'Primary results and sidebar refer to '+soluteName()+'. Other solutes use their own diffusivities and calibration. Urea has a different global normalisation; the overlay is exploratory. '+entries.filter(e=>!e.available).map(e=>e.label+': '+e.reason).join(' '));
 $('soluteComparisonDetails').hidden=selected.length===1;
 tableRows('soluteComparisonRows',entries.map(e=>[e.label,e.available?f(e.clearance_mLmin):'Unavailable',e.properties.waterDiffusivity.toExponential(3),e.available?e.effectiveDiffusivity_m2_s.toExponential(3):'—',e.additionalResistance_s_m===null?'—':f(e.additionalResistance_s_m,0),e.resistances?f(e.resistances.dialysateFilm_s_m,0):'—']));
 return {extras,legend:all.length>1?all:[],count:selected.length};
}

let lastMembraneStudy=null;
function invalidateMembraneStudy(message='Inputs changed. Run the property check for the current values.'){
 lastMembraneStudy=null;tableRows('membranePropertyRows',[]);set('membranePropertyStatus',message);$('exportMembraneStudy').disabled=true;
}
function updateMembraneEvidence(p){
 invalidateMembraneStudy();
 const profile=C.hydraulicProfile(D,geometryOrigin,p,activeHydraulicProfileId),sc=window.DialyzerMembraneStudy.sieving(geometryOrigin,soluteId());
 set('membranePropertyInputs','Entered Lp = '+f(p.Lp,3)+' mL/(h·mmHg·m²); ε = '+f(p.porosity,4)+'; τ = '+f(p.tortuosity,4)+'; diffusive hindrance = '+f(p.hindrance,3)+'. Porosity and tortuosity are independent scenario assumptions.');
 const container=$('membranePropertySource');container.replaceChildren(document.createTextNode('Hydraulic input: '+profile.scope));
 if(profile.source?.url){const link=document.createElement('a');link.href=profile.source.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=' Source ↗';container.append(link);}
 const target=$('membraneSievingEvidence');target.replaceChildren(document.createTextNode(sc?'Reported B12 SC = '+sc.value+' at Qb = '+sc.source.qb+' and UF = '+sc.source.qf+' mL/min. '+sc.scope+'. '+sc.source.medium+'. This is not a measured diffusive hindrance.':'No product-matched sieving value imported for this filter/solute. No SC is inferred from clearance.'));
 if(sc){const link=document.createElement('a');link.href=sc.source.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=' Manufacturer source ↗';target.append(link);}
 $('runMembraneStudy').disabled=$('fluid').value!=='water'||$('transportModel').value!=='fibre'||p.hydraulicMode!=='Lp';
 if($('runMembraneStudy').disabled)set('membranePropertyStatus','This controlled check requires water, equivalent-fibre model and an Lp input. Other modes keep their existing solver.');
}
function runMembraneStudy(){
 try{
  if(mode!=='research')throw Error('Open Research mode to run this check.');
  if($('fluid').value!=='water'||$('transportModel').value!=='fibre'||readDesign().hydraulicMode!=='Lp')throw Error('Use water, equivalent fibre and an Lp hydraulic input.');
  const filterId=$('filterPreset').value==='custom'?null:geometryOrigin;
  const study=window.DialyzerMembraneStudy.run({properties:readDesign(),filterId,species:soluteId(),qd:$('qd').valueAsNumber,trialH:$('membraneTrialH').valueAsNumber});
  tableRows('membranePropertyRows',study.rows.map(r=>r.available?[r.label,f(r.properties.Lp,3),f(r.properties.porosity,4)+' / '+f(r.properties.tortuosity,4)+' / '+f(r.properties.hindrance,3),r.effectiveDiffusivity_m2_s.toExponential(3),f(r.clearance_mLmin),f(r.delta_mLmin),r.manufacturerClearance_mLmin===null?'No exact flow match':f(r.manufacturerClearance_mLmin),r.errorPct===null?'—':f(r.errorPct)]:[r.label,'—','—','—','Unavailable: '+r.reason,'—','—','—']));
  lastMembraneStudy=study;$('exportMembraneStudy').disabled=false;
  set('membranePropertyStatus',study.assumptions+' All rows use the same reference Radd curve. Reported SC is not used as hdiff. '+(filterId?'Source observations refer to the unmodified preset at exactly matching flows.':'Custom inputs: no matched manufacturer comparison is asserted.')+' Main calculator inputs are unchanged.');
 }catch(e){invalidateMembraneStudy(e.message);}
}
function soluteId(){return $('solute').value;}
function soluteName(){return soluteId()==='urea'?'Urea':S.solutes[soluteId()].name;}
function speciesProperties(p){return soluteId()==='urea'?p:S.properties(p,soluteId());}
function comparisonPoints(filter){return soluteId()==='urea'?C.comparable(filter):S.benchmarks(filter.id,soluteId());}
function speciesInputs(){const values=soluteEdits[soluteId()]||speciesProperties({...D.designDefaults});for(const key of diffusionKeys)$('design_'+key).value=values[key];}
function syncSpeciesScope(){
 const extra=soluteId()!=='urea';$('speciesBindingNote').hidden=soluteId()!=='vitamin-b12';
 $('fluid').querySelector('option[value="blood"]').disabled=extra;
 $('transportModel').querySelector('option[value="bundle"]').disabled=extra;
 $('speciesScope').textContent=extra?soluteName()+' · exploratory water-only model. HF1000 manufacturer calibration; other filters use an unvalidated physical-property transfer. Blood/protein binding and homogenized calibration are unavailable.':'Urea · Hematica reference-normalised model. Other-filter predictions inherit geometry and membrane assumptions.';
}
function populateSpeciesValidation(){
 const select=$('validationFilter'),before=select.value;
 select.replaceChildren(...C.filters.filter(f=>comparisonPoints(f).length).map(filter=>{const o=new Option(filter.manufacturer+' · '+filter.name+' · '+soluteName()+' · net UF 0',filter.id);return o;}));
 if([...select.options].some(o=>o.value===before))select.value=before;
 else select.value=soluteId()==='urea'?'baxter-prismaflex-st100':'baxter-prismaflex-hf1400';
 validationKey=null;tableRows('excludedValidationRows',C.filters.filter(f=>C.applicable(f)&&!comparisonPoints(f).length).map(f=>[f.manufacturer+' · '+f.name,soluteId()==='urea'?C.exclusionReasons(f).join('; '):S.dataNote(f.id,soluteId())||'No imported '+soluteName()+' zero-UF comparison dataset. This does not establish that published data are absent.']));
}

const statusByModel={fibre:window.DialyzerFilterStatus.build(C,D)};
let filterStatuses=statusByModel.fibre;
function predictCalibration(model,p,fluid,qd,cin=.885,uf=0){return predictForSolute(soluteId(),model,p,fluid,qd,cin,uf);}
function predictForSolute(id,model,p,fluid,qd,cin=.885,uf=0){
 if(id!=='urea')return S.predict(p,fluid,qd,cin,{model,uf,species:id});
 if(model==='fibre')return D.predict(p,fluid,qd,cin);
 if(!Number.isFinite(uf)||uf<0)throw Error('Enter a nonnegative net ultrafiltration flow.');
 return D.predict(p,fluid,qd,cin,{uf,resistance:window.DialyzerHomogenized.resistance(p.feedFlow_mLmin,qd,uf)});
}
function refreshCalibrationAudit(){
 const model=$('transportModel').value,key=soluteId()+'|'+model;
 filterStatuses=statusByModel[key]??=window.DialyzerFilterStatus.build({...C,comparable:comparisonPoints},{
  ...D,predict:(p,fluid,qd)=>predictCalibration(model,speciesProperties(p),fluid,qd)
 });
 decorateFilterMenus();
 updateHydraulicAudit();
}
function syncSelectedFilterStyles(){for(const id of ['filterPreset','comparisonFilter','validationFilter']){const select=$(id),status=filterStatuses[select.value];select.dataset.auditState=status?.state||'unassessed';select.title=status?`${status.label}; ${status.within}/${status.total} points within ±10%; ${status.missing} not calculable. Catalog preset audit.`:'Reference or custom case; no manufacturer audit classification.';}}
function decorateFilterMenus(){for(const id of ['filterPreset','comparisonFilter','validationFilter'])for(const option of $(id).options){const status=filterStatuses[option.value];if(!status)continue;if(!option.dataset.baseLabel)option.dataset.baseLabel=option.textContent;option.textContent=status.marker+option.dataset.baseLabel+' · '+status.label;option.style.color=status.color;option.dataset.auditState=status.state;option.title=`${status.within}/${status.total} points within ±10%; ${status.missing} not calculable. Catalog defaults, water, zero net UF.`;}syncSelectedFilterStyles();}

const f=(x,n=2)=>Number(x).toLocaleString('en-GB',{minimumFractionDigits:n,maximumFractionDigits:n});
function chart(target,series,points,{xLabel='Qd · mL/min',yLabel='Clearance · mL/min',split=null,secondary=[],extraSeries=[],legendEntries=[],secondaryColor='#b43535',secondaryDash=null}={}){
 const all=[...series,...secondary,...extraSeries.flatMap(curve=>curve.points),...points].filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]));if(!all.length){$(target).replaceChildren(document.createTextNode('No calculable points for the current geometry and operating conditions.'));return;}
 const w=700,h=300,l=65,r=22,t=legendEntries.length?38+16*Math.ceil(legendEntries.length/2):25,b=52;
 let xmin=Math.min(...all.map(p=>p[0]),...(split!==null?[split]:[])),xmax=Math.max(...all.map(p=>p[0])),ymin=Math.min(0,...all.map(p=>p[2]??p[1])),ymax=Math.max(...all.map(p=>p[3]??p[1]));
 if(xmax===xmin)xmax=xmin+1;if(ymax===ymin)ymax=ymin+1;const pad=(ymax-ymin)*.1;ymax+=pad;if(ymin<0)ymin-=pad;
 const sx=x=>l+(x-xmin)/(xmax-xmin)*(w-l-r),sy=y=>h-b-(y-ymin)/(ymax-ymin)*(h-t-b);
 const el=(tag,attrs,text)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;};
 const svg=el('svg',{viewBox:`0 0 ${w} ${h}`,role:'img','aria-label':`${yLabel} versus ${xLabel}`});
 for(let i=0;i<=4;i++){const y=ymin+(ymax-ymin)*i/4;svg.append(el('line',{x1:l,y1:sy(y),x2:w-r,y2:sy(y),stroke:'#d7e1df'}));svg.append(el('text',{x:l-12,y:sy(y)+4,'text-anchor':'end'},f(y,1)));const x=xmin+(xmax-xmin)*i/4;svg.append(el('text',{x:sx(x),y:h-b+24,'text-anchor':'middle'},f(x,1)));}
 if(split!==null){svg.append(el('line',{x1:sx(split),x2:sx(split),y1:t,y2:h-b,stroke:'#35776f','stroke-dasharray':'5 4','data-selected-qd':split}));svg.append(el('text',{x:Math.max(l+4,Math.min(w-r-4,sx(split)-6)),y:t+16,'text-anchor':sx(split)<l+130?'start':'end',fill:'#35776f'},'Qd = '+f(split)+' mL/min'));}
 svg.append(el('path',{d:series.map((p,i)=>Number.isFinite(p[1])?`${i&&Number.isFinite(series[i-1][1])?'L':'M'}${sx(p[0])},${sy(p[1])}`:'').join(' '),fill:'none',stroke:legendEntries[0]?.color||'#123b5a','stroke-width':2.7,'data-curve':'primary'}));
 if(secondary.length)svg.append(el('path',{d:secondary.map((p,i)=>Number.isFinite(p[1])?`${i&&Number.isFinite(secondary[i-1][1])?'L':'M'}${sx(p[0])},${sy(p[1])}`:'').join(' '),fill:'none',stroke:secondaryColor,'stroke-dasharray':secondaryDash||'none','stroke-width':2.7,'data-curve':'comparison'}));
 for(const curve of extraSeries){svg.append(el('path',{d:curve.points.map((p,i)=>Number.isFinite(p[1])?`${i&&Number.isFinite(curve.points[i-1][1])?'L':'M'}${sx(p[0])},${sy(p[1])}`:'').join(' '),fill:'none',stroke:curve.color,'stroke-dasharray':curve.dash||'none','stroke-width':2.7,'data-curve':curve.id}));}
 for(const [i,entry]of legendEntries.entries()){
  const x=l+(i%2)*310,y=30+Math.floor(i/2)*16;svg.append(el('line',{x1:x,x2:x+19,y1:y-4,y2:y-4,stroke:entry.color,'stroke-dasharray':entry.dash||'none','stroke-width':2.5}));svg.append(el('text',{x:x+25,y,'font-size':9},entry.label));
 }
 points.forEach(p=>{const color=p[4]==='assumed-comparison-band'?'#b43535':'#35776f';if(Number.isFinite(p[2])&&Number.isFinite(p[3])){svg.append(el('line',{x1:sx(p[0]),x2:sx(p[0]),y1:sy(p[2]),y2:sy(p[3]),stroke:color,'stroke-width':1.7}));for(const y of [p[2],p[3]])svg.append(el('line',{x1:sx(p[0])-5,x2:sx(p[0])+5,y1:sy(y),y2:sy(y),stroke:color,'stroke-width':1.7}));}svg.append(el('circle',{cx:sx(p[0]),cy:sy(p[1]),r:4,fill:color,stroke:'#003153','stroke-width':1.5}));});
 svg.append(el('text',{x:l,y:13},yLabel));svg.append(el('text',{x:(l+w-r)/2,y:h-6,'text-anchor':'middle'},xLabel));
 window.DialyzerNotation?.format(svg);$(target).classList.remove('placeholder');$(target).replaceChildren(svg);
}
function safe(fn){return(...args)=>{try{$('status').hidden=true;return fn(...args);}catch(e){last=null;invalidateMembraneStudy('A valid filter and operating point are required.');$('fieldMapChart').replaceChildren();tableRows('sherwoodStudyRows',[]);set('sherwoodStudyStatus','A valid filter and operating point are required.');$('bloodComparison').hidden=true;$('transportDapp').value='';$('transportRadd').value='';for(const id of ['pressureBlood','pressureDialysate','pressureTmp','pressureBloodSI','pressureDialysateSI','pressureTmpSI','filtrationFlows','summaryBulkD','summaryMembraneD','summaryApparentD','summaryRadd','resistanceFeedFilm','resistanceIntrinsic','resistanceAdditional','resistanceDialysateFilm','resistanceTotal','k','ff','exchangeEfficiency','koa','removal','cb','cd','kbulk','transportKoa','transportNtu','transportEffectiveness','transportExtraction','transportRatio','transportPe','transportGross','transportBack','transportNet'])$(id).textContent='—';tableRows('soluteComparisonRows',[]);lastSoluteComparison=[];$('comparisonResult').textContent='A valid prediction is required.';$('transportPeChart').replaceChildren(document.createTextNode('A valid prediction is required.'));$('staticChart').replaceChildren(document.createTextNode('A valid hydraulic input and geometry are required.'));$('manufacturerKoaResult').textContent='A valid prediction is required.';$('status').textContent=e.message;$('status').hidden=false;}};}
function set(id,value){$(id).textContent=value;}
function tableRows(id,rows){$(id).replaceChildren(...rows.map(values=>{const tr=document.createElement('tr');values.forEach(value=>{const td=document.createElement('td');td.textContent=value;tr.append(td);});return tr;}));}
function updateGeometryEvidence(p){const g=C.geometryProfile(D,$('filterPreset').value==='custom'?geometryOrigin:$('filterPreset').value,p);$('geometryEvidence').replaceChildren(...g.rows.map(r=>{const line=document.createElement('p');line.textContent=`${r.label}: ${r.value===null?'not supplied':f(r.value,r.key==='fiberCount'?0:3)+' '+r.unit} · ${r.state}`;if(r.source?.url){const a=document.createElement('a');a.href=r.source.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=' · '+r.source.label+' · '+r.source.location;line.append(a);}else if(r.source){line.append(' · '+r.source.label+' · '+r.source.location);}return line;}));set('geometryWarning',g.missingActive?'The active fibre length is not supplied. Enter a value supported by the source; the total module length is only an upper bound.':g.warning+(g.moduleDiameterAssumed?' The internal module diameter is estimated or user supplied; it is not a manufacturer measurement.':' The source-reported internal module diameter is used as an equivalent bore.'));return g;}
function readDesign(){const p={...D.designDefaults};document.querySelectorAll('[data-property]').forEach(e=>p[e.dataset.property]=e.dataset.property==='fiberCount'&&!$('useFiberCount').checked?0:e.tagName==='SELECT'?e.value:e.value===''?NaN:Number(e.value));if($('autoDiameter').checked){const estimate=C.estimatedDiameter(p);if(estimate!==null){p.shellDiameter_mm=estimate;$('design_shellDiameter_mm').value=estimate;}}updateGeometryEvidence(p);updateHydraulicEvidence(p);if(p.length_mm<=0)throw Error('Enter the active fibre length in the left-hand panel.');return D.validate(p);}
const primaryKeys=['feedFlow_mLmin','length_mm','area_m2','Lp'];
function isReference(p){return Object.entries(D.defaults).every(([key,val])=>key==='cells'||p[key]===val);}
function updateControls(){$('detailedInputs').hidden=mode!=='research';const blood=$('fluid').value==='blood',carreau=$('design_rheology').value==='carreau',darcy=$('design_hydraulicMode').value==='darcy';
 set('feedFlowLabel',blood?'Blood inlet flow Qb':'Water inlet flow Qb');
 const active={darcy_m2:darcy,hydraulicBasis:!darcy,rheology:blood,hematocrit:blood,plasmaWater:blood,rbcWater:blood,muBlood:blood&&!carreau,waterDiffusivity:!blood,bloodDiffusivity:blood,mu0:blood&&carreau,muInf:blood&&carreau,carreauTime:blood&&carreau,carreauN:blood&&carreau,carreauA:blood&&carreau};
 for(const [key,on]of Object.entries(active)){const e=$('design_'+key);e.disabled=!on;e.closest('label').hidden=!on;}
 $('design_fiberCount').disabled=!$('useFiberCount').checked;$('design_area_m2').disabled=$('useFiberCount').checked;$('design_packing').disabled=Number($('design_shellDiameter_mm').value)>0;$('design_Lp').disabled=darcy;$('darcyModeNotice').hidden=!darcy;
 $('customFilterInputs').hidden=mode!=='research'&&$('filterPreset').value!=='custom';updatePresetMaterial($('filterPreset').value);
 const advancedBaseline=C.find(geometryOrigin)?C.properties(D,geometryOrigin):D.designDefaults;
 const advancedChanged=Object.keys(D.defaults).some(key=>!primaryKeys.includes(key)&&(key!=='fiberCount'||$('useFiberCount').checked)&&$('design_'+key)&&($('design_'+key).tagName==='SELECT'?$('design_'+key).value:Number($('design_'+key).value))!==advancedBaseline[key]);
 $('overrideNotice').hidden=mode==='research'||!advancedChanged;set('overrideNotice','Detailed settings differ from the loaded preset and remain active. Open Research mode to inspect or reset them.');
}
function setMode(next){if(next==='research'&&!window.DialyzerAccess?.researchUnlocked())return;mode=next;$('detailedInputs').hidden=mode!=='research';$('researchPanel').hidden=mode!=='research';if(mode==='research')updateReference();for(const name of ['standard','research']){const b=$(name+'Mode');b.classList.toggle('active',mode===name);b.setAttribute('aria-pressed',String(mode===name));}set('modeHint',mode==='standard'?'Select a filter and adjust its fibre length and inlet flows.':'The same model, with detailed membrane, module, fluid, film-transfer and numerical parameters exposed.');if(mode==='standard'&&!$('data').hidden)showTab('steady');updateControls();refreshSherwoodStudy();updateAxialFieldMaps();}
function showTab(name){document.querySelectorAll('.tab').forEach(e=>e.hidden=e.id!==name);document.querySelectorAll('[data-tab]').forEach(e=>{e.classList.toggle('active',e.dataset.tab===name);if(e.dataset.tab===name)e.setAttribute('aria-current','page');else e.removeAttribute('aria-current');});if(name==='data')updateReference();}
function syncFlow(){const q=Number($('qd').value),max=Math.max(1000,Number.isFinite(q)?q:0);$('qdRange').max=max;$('qdRange').value=q;set('minQ','0');set('maxQ',f(max));}
function updateKoaComparison(){if(!last)return null;if(last.netUF>0){set('manufacturerKoaResult','Manufacturer K₀A comparison requires zero net UF.');return null;}const readFlow=id=>$(id).value.trim()===''?NaN:Number($(id).value);const comparison=T.compareKoa(last,$('manufacturerKoa').value,{qb:readFlow('manufacturerKoaQb'),qd:readFlow('manufacturerKoaQd'),qf:readFlow('manufacturerKoaQf'),medium:$('manufacturerKoaMedium').value},$('fluid').value);set('manufacturerKoaResult',!comparison?'Enter a manufacturer K₀A to compare matched test conditions.':comparison.matched?`Predicted K₀A ${f(comparison.predicted_mLmin)} versus manufacturer ${f(comparison.observed_mLmin)} mL/min · difference ${f(comparison.differencePct)}%. No fitting to this value.`:comparison.reason);return comparison;}
for(const id of ['transportDapp','transportRadd'])$(id).addEventListener('focus',event=>event.currentTarget.select());
function updateTransportMetrics(result){const m=T.fromResult(result);set('exchangeEfficiency',m.effectiveness===null?'N/A':f(100*m.effectiveness,1)+'%');$('transportDapp').value=m.apparentMembraneDiffusivity_m2_s?.toExponential(12)??'';$('transportRadd').value=m.additionalSoluteResistance_s_m?.toExponential(12)??(result.qd===0?'∞':'');for(const [id,key]of [['transportGross','grossFiltration_mLmin'],['transportBack','backfiltration_mLmin'],['transportNet','netUltrafiltration_mLmin']])set(id,m[key]===null?'N/A':f(m[key])+' mL/min');set('transportKoa',f(m.equivalentKoa_mLmin)+' mL/min');set('transportKuf',m.moduleConductance_mL_h_mmHg===null?'N/A':f(m.moduleConductance_mL_h_mmHg,2)+' mL/(h·mmHg)');for(const [id,key]of [['transportNtu','ntu'],['transportEffectiveness','effectiveness'],['transportExtraction','extraction'],['transportRatio','capacityRatio']])set(id,m[key]===null?'N/A':f(m[key],4));set('transportPe',m.barrierPe?f(m.barrierPe.min,4)+' / '+f(m.barrierPe.max,4):'N/A · zero dialysate flow');if(m.barrierPe)chart('transportPeChart',result.hydraulics.x_m.map((x,i)=>[x*1000,m.barrierPe.values[i]]),[],{xLabel:'Axial position x · mm',yLabel:'Signed equivalent-barrier Pe'});else $('transportPeChart').replaceChildren(document.createTextNode('No local transport calculation at Qd = 0.'));updateKoaComparison();}
function headerPressureTotals(){
 const read=id=>$(id).value.trim()===''?null:$(id).valueAsNumber;
 const blood=read('headerLossBlood'),dialysate=read('headerLossDialysate');
 return {blood_mmHg:blood,dialysate_mmHg:dialysate,
  totalBlood_mmHg:blood!==null&&Number.isFinite(blood)&&blood>=0&&last?.hydraulics?last.hydraulics.bloodPressureDrop_mmHg+blood:null,
  totalDialysate_mmHg:dialysate!==null&&Number.isFinite(dialysate)&&dialysate>=0&&last?.hydraulics?last.hydraulics.dialysatePressureDrop_mmHg+dialysate:null};
}
function pressureKPa(mmHg){return f(mmHg*133.322387415/1000,3)+' kPa';}
function pressureBoth(mmHg){return f(mmHg)+' mmHg ('+pressureKPa(mmHg)+')';}
function updateHeaderPressure(){
 const h=headerPressureTotals();
 set('totalPortPressure','Port-to-port Δp · feed: '+(h.totalBlood_mmHg===null?'header loss not supplied':pressureBoth(h.totalBlood_mmHg))+
  ' · dialysate: '+(h.totalDialysate_mmHg===null?'header loss not supplied':pressureBoth(h.totalDialysate_mmHg))+'.');
}
function updatePressureResults(result){
 const h=result.hydraulics,p=result.design,source=C.pressureCalibration(D);
 set('pressureBlood',h?f(h.bloodPressureDrop_mmHg):'—');
 set('pressureDialysate',h?f(h.dialysatePressureDrop_mmHg):'—');
 set('pressureTmp',h?f(h.minTMP_mmHg)+' / '+f(h.maxTMP_mmHg):'—');
 set('filtrationFlows',h?f(h.forward_mLmin)+' / '+f(h.back_mLmin):'N/A');
 set('pressureBloodSI',h?pressureKPa(h.bloodPressureDrop_mmHg):'—');
 set('pressureDialysateSI',h?pressureKPa(h.dialysatePressureDrop_mmHg):'—');
 set('pressureTmpSI',h?f(h.minTMP_mmHg*133.322387415/1000,3)+' / '+pressureKPa(h.maxTMP_mmHg):'—');
 set('pressureBasis','Axial-resistance scales · feed '+f(p.axialScaleBlood,4)+' · dialysate '+f(p.axialScaleDialysate,4)+'. Reference-based 1D estimate; headers excluded.');
 set('pressureCalibrationDetails',`Reference identification: Phylther HF17SD · water · Qb/Qd 300/500 mL/min · active length 241 mm · model bore ${source.shellDiameter_mm} mm. Target active-fibre Δp: 2715.852 / 4227.946 Pa. Default scales ${f(source.blood,6)} / ${f(source.dialysate,6)}. Transfer to other devices and conditions is assumed. The scaled resistances enter the hydraulic solve and the clearance calculation.`);
 set('summaryArea',f(D.geometry(p).area,3)+' m²');
 set('summaryLp',p.hydraulicMode==='Lp'?f(p.Lp,2)+' mL/(h·mmHg·m²)':'Darcy input · Research');
 const evidence=C.hydraulicProfile(D,geometryOrigin,p,activeHydraulicProfileId);
 set('summaryHydraulicBasis',evidence.source?(evidence.sourceValueMatches?'Lp · '+evidence.source.label:'Lp modified · inspect source in Research'):
  evidence.state==='shared-module-assumption'?'Lp assumed from a 35 mL/(h·mmHg) module conductance.':'User-defined membrane hydraulic input.');
 updateHeaderPressure();
}
function usesBundleCalibration(){return $('transportModel').value==='bundle';}
function predictDesign(p,fluid,qd,cin,uf=usesBundleCalibration()?$('bundleUf').valueAsNumber:0){
 return predictCalibration($('transportModel').value,p,fluid,qd,cin,uf);
}
function updateBloodComparison(p){if(soluteId()!=='urea'){$('bloodComparison').hidden=true;return;}
 const comparison=C.find(geometryOrigin)?.bloodComparison;
 $('bloodComparison').hidden=!comparison;
 if(!comparison)return;
 const condition=$('bloodComparisonCondition');
 condition.textContent=comparison.condition+' Qb = '+comparison.qb+' mL/min. Site estimates use the active properties, with net UF set to zero. ';
 const link=document.createElement('a');
 link.href=comparison.source.url;link.target='_blank';link.rel='noopener noreferrer';
 link.textContent=comparison.source.label+' ↗';condition.append(link);
 tableRows('bloodComparisonRows',comparison.points.map(point=>{
  let estimate='Not calculable';
  try{estimate=f(predictDesign({...p,feedFlow_mLmin:comparison.qb},'blood',point.qd,.885,0).kBulk,2);}catch{}
  return [point.qd,f(point.k,0)+' ± '+f(point.sd,1),estimate];
 }));
}
function updateSherwoodStudy(p,fluid,qd){if(soluteId()!=='urea'){tableRows('sherwoodStudyRows',[]);set('sherwoodStudyStatus','This residual study is available for the urea calibration only.');return;}
 if(mode!=='research'||!$('sherwoodStudy').open)return;
 tableRows('sherwoodStudyRows',[]);
 const sides=['Feed','Dialysate'];
 const isProfile=side=>$('study'+side+'Mode').value==='profile';
 for(const side of sides){
  $('study'+side+'Value').closest('label').hidden=isProfile(side);
  $('study'+side+'Profile').closest('label').hidden=!isProfile(side);
 }
 $('sherwoodProfileHelp').hidden=!sides.some(isProfile);
 try{
  const read=side=>{
   if(!isProfile(side))return $('study'+side+'Value').valueAsNumber;
   return $('study'+side+'Profile').value.trim().split(/\r?\n/).filter(line=>line.trim()).map(line=>{
    const pair=line.split(',').map(value=>value.trim());
    if(pair.length!==2||pair.some(value=>!value))throw Error('Use two comma-separated numbers on each profile line.');
    return pair.map(Number);
   });
  };
  const result=D.compareSherwood(p,fluid,qd,{feed:read('Feed'),dialysate:read('Dialysate')});
  const {baseline,zero,fit,deviationPct,reason}=result;
  const row=(name,point,deviation)=>[name,f(point.clearance,4),f(deviation,3)+'%',point.resistance.toExponential(6),point.dapp.toExponential(6)];
  tableRows('sherwoodStudyRows',[
   row('Equivalent-fibre baseline',baseline,0),
   row('Selected Sherwood · zero added resistance',zero,deviationPct),
   fit?row('Selected Sherwood · matched clearance',fit,100*(fit.clearance/baseline.clearance-1)):
    ['Selected Sherwood · matched clearance','—','—','—','—']
  ]);
  const agreement=Math.abs(deviationPct)<10?'within ±10% of the baseline':'outside ±10% of the baseline';
  set('sherwoodStudyStatus',`Qb = ${f(p.feedFlow_mLmin)} mL/min · Qd = ${f(qd)} mL/min · ${fluid} · zero net UF. With zero added resistance the clearance is ${agreement}. `+
   (reason||'The matched resistance is identified at these operating conditions. Agreement with the baseline is a model comparison.'));
 }catch(e){set('sherwoodStudyStatus',e.message);}
}
function updateAxialFieldMaps(){
 if(!$('axialFieldMaps').open)return;
 const container=$('fieldMapChart'),h=last?.hydraulics;
 container.replaceChildren();
 if(!h){container.textContent='Select a valid case with local solver fields.';return;}
 const pressure=$('fieldMapVariable').value==='pressure';
 const midpoint=faces=>faces.slice(0,-1).map((value,i)=>(value+faces[i+1])/2/133.322387415);
 const fields=pressure?[midpoint(h.bloodPressureFace_Pa),midpoint(h.dialysatePressureFace_Pa)]:[h.rawCb,h.rawCd];
 const values=fields.flat(),min=pressure?Math.min(...values):0,max=pressure?Math.max(...values):Math.max(1,...values);
 const svgNS='http://www.w3.org/2000/svg';
 const element=(tag,attributes,text)=>{
  const node=document.createElementNS(svgNS,tag);
  for(const [key,value]of Object.entries(attributes))node.setAttribute(key,value);
  if(text!==undefined)node.textContent=text;
  return node;
 };
 const svg=element('svg',{xmlns:svgNS,viewBox:'0 0 700 380',role:'img','aria-label':'Schematic axial fields from the one-dimensional solver'});
 svg.append(element('rect',{width:700,height:380,fill:'#ffffff'}));
 const label=(x,y,text,size=12)=>svg.append(element('text',{x,y,fill:'#123b5a','font-size':size,'font-family':'Arial, sans-serif'},text));
 const palette=[[36,65,154],[46,175,209],[249,224,91],[190,48,57]];
 const colour=value=>{
  const position=Math.max(0,Math.min(1,(value-min)/(max-min||1)))*3;
  const segment=Math.min(2,Math.floor(position)),weight=position-segment;
  return 'rgb('+palette[segment].map((c,i)=>Math.round(c+(palette[segment+1][i]-c)*weight)).join(',')+')';
 };
 label(30,25,'DIALYZER LAB · '+(C.find(geometryOrigin)?.name||'Custom membrane')+' · 1D',15);
 label(30,47,pressure?'Active-fibre pressure · mmHg · relative to lumen outlet':'Raw solver solute concentration · C/Cin');
 label(30,68,'Qb = '+f(last.qb)+' · Qd = '+f(last.qd)+' · net UF = '+f(last.netUF)+' mL/min · '+$('fluid').value);
 for(let side=0;side<2;side++){
  const top=side===0?102:204,field=fields[side],width=620/field.length;
  label(30,top-10,side===0?'Lumen flow →':'← Dialysate flow');
  field.forEach((value,i)=>svg.append(element('rect',{x:30+i*width,y:top,width:width+.05,height:65,fill:colour(value)})));
  svg.append(element('rect',{x:30,y:top,width:620,height:65,fill:'none',stroke:'#c8ddeb'}));
 }
 label(30,290,'x = 0');
 label(515,290,'x = '+f(last.design.length_mm)+' mm');
 for(let i=0;i<100;i++)svg.append(element('rect',{x:30+i*4,y:305,width:4.05,height:12,fill:colour(min+(max-min)*i/99)}));
 label(30,333,f(min,3));label(388,333,f(max,3));
 label(30,354,'Uniform across the displayed width. No resolved radial field.');
 label(30,373,pressure?'Axial resistance corrected to a CFD reference. Header losses excluded.':soluteId()==='urea'?'Raw profiles precede the global clearance normalisation.':'Direct scalar profiles; no global clearance normalisation.');
 window.DialyzerNotation?.format(svg);container.append(svg);
}
function updateStatic(){updateControls();syncSelectedFilterStyles();const p=readDesign(),qd=Number($('qd').value),cin=Number($('cin').value),fluid=$('fluid').value;syncFlow();const geometry=D.geometry(p);updateFiberDisplay(p,geometry);const result=predictDesign(p,fluid,qd,cin);last=result;updatePressureResults(result);updateTransportMetrics(result);updateSoluteSummary(result,fluid);updateBloodComparison(p);updateMembraneEvidence(p);
 updateSherwoodStudy(p,fluid,qd);
 if(mode==='research')updateReference();
 updateAxialFieldMaps();
 set('k',f(result.kWater));set('ff',result.filtrationFractionPct===null?'N/A':f(result.filtrationFractionPct));set('kbulk',f(result.kBulk));set('koa',f(result.koa,1)+' mL/min');set('removal',f(result.removal_mgmin)+' mg/min');set('cb',f(result.cBulkOut,4)+' kg/m³');set('cd',result.cDialysateOut===null?'N/A · no effluent':f(result.cDialysateOut,4)+' kg/m³');set('qw',f(result.qw)+' mL/min');set('sourceTag',soluteId()!=='urea'?soluteName().toUpperCase()+' · HF1000 CALIBRATION':usesBundleCalibration()?'PHYLTHER HF 17SD · CFD RESISTANCE':'HEMATICA · IN-VITRO CVVHD');
 const regime=result.qd===0&&result.netUF===0?'Zero-flow limit':usesBundleCalibration()?(result.qd===500&&[200,300,400].includes(result.qb)&&[0,10].includes(result.netUF)?'CFD resistance anchor':result.qd!==500||result.qb<200||result.qb>400||result.netUF>10?'Resistance transferred outside CFD anchor conditions':'Resistance interpolated between CFD anchors'):(result.extrapolated?'Extrapolated beyond the Hematica flow range':fluid==='blood'&&result.qd<41.67||fluid==='water'&&result.qd<17.5?'Low-flow continuation below first clearance datum':'Within the Hematica reference flow range');
 set('predictionNotice',soluteId()!=='urea'?soluteName()+' · '+result.evidenceClass+'. HF1000 saline calibration at Qb = 100 and Qd = 17–133 mL/min. Transfer to other devices/flows is unvalidated; no target-filter clearance is used. '+(soluteId()==='vitamin-b12'?'At Qd = 133 the HF1000 fit reaches Radd = 0; its small residual is retained. Plasma binding is not modelled.':''):regime+'. '+(isReference(p)&&!usesBundleCalibration()?'Hematica reference reconstruction.':'Reference-normalised transfer to the selected geometry.'));
 set('summaryDiameter',f(2*geometry.shellRadius*1000,2)+' mm');set('summaryPacking',f(100*geometry.packing,1)+'%');const diameterRow=C.geometryProfile(D,geometryOrigin,p).rows.find(r=>r.key==='shellDiameter_mm');set('diameterBasis','Module diameter: '+diameterRow.state+'. '+(geometry.packing<.45||geometry.packing>.55?'Packing is outside the exploratory 45–55% band; source dimensions are not forced to fit that band.':''));
 const g=D.geometry(p),h=result.hydraulics;if(p.fiberCount>0)$('design_area_m2').value=g.area;set('darcy',g.k.toExponential(4)+' m²');set('deff',result.materialDiffusivity.toExponential(4)+' m²/s');set('fiberCount',f(g.nf,0));set('effectiveArea',f(g.area,4)+' m²');set('dialysateRadius',f(g.rd*1e6,2)+' μm');set('moduleGeometry',f(2*g.shellRadius*1000,2)+' mm / '+f(g.packing,4));set('grossUF',h?f(h.forward_mLmin,3)+' / '+f(h.back_mLmin,3)+' mL/min':'N/A · zero dialysate flow');set('netUF',h?f(h.net_mLmin,6)+' mL/min':'0 mL/min · imposed');set('pressureDrops',h?pressureBoth(h.bloodPressureDrop_mmHg)+' / '+pressureBoth(h.dialysatePressureDrop_mmHg):'N/A');set('massBalance',h?h.massBalanceRelative.toExponential(2):'N/A');set('designRatio',f(result.conductanceRatio||1,4));
 const metric=$('chartMetric').value,isFF=metric==='filtration',xmax=Math.max(usesBundleCalibration()?1000:133.33,qd*1.15),curve=Array.from({length:41},(_,i)=>{const q=i===40?xmax:xmax*i/40;try{const r=predictDesign(p,fluid,q,cin);return[q,isFF?r.filtrationFractionPct:r.kWater];}catch(e){return[q,null];}}),points=soluteId()==='urea'&&!$('compareEnabled').checked&&!isFF&&!usesBundleCalibration()&&isReference(p)?M.presets[fluid].rows:[];
 const comparison=updateDesignComparison(p,fluid,qd,cin,curve.map(row=>row[0])),secondary=comparison?comparison.samples.map(s=>[s.qd,isFF?s.result.filtrationFractionPct:s.result.kWater]):[];
 const overlay=soluteOverlay(p,fluid,qd,cin,curve.map(row=>row[0]),comparison);
 $('comparisonChartLegend').hidden=!comparison;if(comparison)set('comparisonChartLegend',`Solid · Filter A: ${$('filterPreset').selectedOptions[0].textContent}. Dashed · Filter B: ${C.find(comparison.filterId).manufacturer} ${C.find(comparison.filterId).name}.`);
 chart('staticChart',curve,points,{split:qd,secondary,extraSeries:overlay.extras,legendEntries:overlay.legend,secondaryColor:soluteColours[soluteId()],secondaryDash:'6 4',yLabel:isFF?'Gross filtration fraction · %':'Clearance · mL/min'});set('responseHeading',(isFF?'Filtration fraction':'Clearance')+' versus dialysate flow');$('referenceLegend').hidden=!points.length;
 set('chartNote',(isFF?'FF = gross forward filtration / total inlet flow. Net UF follows the selected model. ':points.length?'Reference response shown at Qb = 100 mL/min. ':'Prediction for the entered properties. ')+`Dashed line: selected Qd = ${f(qd)} mL/min. ${curve.some(row=>row[1]===null)?'Uncalculable flow points are omitted; gaps are not interpolated.':''}`);
}

function updateFiberDisplay(p,g){
 const filter=C.find(geometryOrigin),ref=geometryOrigin==='reference'&&Math.abs(g.nf-C.referenceFiberCount.count)<1e-6;
 if(!$('useFiberCount').checked)$('design_fiberCount').value=Math.round(g.nf);
 const reported=$('useFiberCount').checked&&filter?.properties.fiberCount>0&&Math.abs(g.nf-filter.properties.fiberCount)<1e-6,source=filter?.fiberCountProvenance;
 const origin=ref?'Reported reference count':reported?'Reported model-specific count':$('useFiberCount').checked?'User-specified count':'Calculated from area, inner diameter and active length';
 const comparison=!$('useFiberCount').checked&&filter?.properties.fiberCount>0?
  ` Source-reported count for comparison: ${f(filter.properties.fiberCount,0)} fibres. Effective area governs this calculation.`:'';

 set('fiberCountOrigin',origin);set('fiberCountSummary',`${origin}: ${f(g.nf,0)} fibres.${comparison} ${reported&&source?(source.label||'Technical source')+' · '+(source.location||source.source||''):''} ${!ref&&filter&&!filter.properties.length_mm&&!$('useFiberCount').checked?'Active length is assumed; this count inherits that assumption.':''}`);
}
function updateHydraulicEvidence(p){const h=C.hydraulicProfile(D,geometryOrigin,p,activeHydraulicProfileId),parts=[h.scope||'',h.referenceNote||''];
 if(h.source)parts.push(`Source Lp = ${f(h.source.lp,4)} mL/(h·mmHg·m²); temperature ${h.source.temperature_C===null?'not resolved':h.source.temperature_C+' °C'}. ${h.source.location}. ${h.source.scope}`);
 parts.push(h.available?(h.inputMode==='darcy'?`Entered equivalent Darcy k = ${h.enteredDarcy.toExponential(4)} m². Runtime pore viscosity = ${f(p.muPore,7)} Pa·s; the source conversion uses its stated temperature and viscosity assumption.`:`Entered Lp = ${f(h.enteredLp,4)} mL/(h·mmHg·m²). Basis: ${h.hydraulicBasis}.`):'Hydraulic input required.');
 if(h.source&&!h.sourceValueMatches)parts.push('The entered hydraulic value differs from this source; the source is retained as a reference only.');
 if(h.source&&h.source.temperature_C===null)parts.push('Applying this profile assumes its reported Lp at the model conditions; temperature equivalence is unresolved.');
 parts.push(geometryOrigin==='reference'?'Historical reference reconstruction uses its original hydraulic assumption; independent water permeability remains unverified.':'Presets using the shared conductance calculate Lp from the inner area. Geometry edits retain the entered Lp.');
 const el=$('hydraulicEvidence');el.replaceChildren(document.createTextNode(parts.filter(Boolean).join(' ')));if(h.source?.url){const a=document.createElement('a');a.href=h.source.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=' Open hydraulic source ↗';el.append(a);}return h;
}
function updateDesignComparison(p,fluid,qd,cin,qValues){lastComparison=null;$('comparisonFilter').disabled=!$('compareEnabled').checked;if(!$('compareEnabled').checked){set('comparisonResult','Enable the comparison to show both curves.');set('comparisonDetails','');return null;}
 try{const c=V.designComparison({...D,predict:predictDesign},{...C,properties:(D,id,qb)=>speciesProperties(C.properties(D,id,qb))},p,$('comparisonFilter').value,fluid,qd,cin,qValues),filter=C.find(c.filterId),isFF=$('chartMetric').value==='filtration',a=isFF?last.filtrationFractionPct:last.kWater,b=isFF?c.result.filtrationFractionPct:c.result.kWater,unit=isFF?'%':'mL/min';set('comparisonResult',a===null||b===null?'Filtration fraction is unavailable at Qd = 0.':`At Qd = ${f(qd)} mL/min: Filter A ${f(a)} ${unit} · Filter B ${f(b)} ${unit}. ${a>0?'B versus A: '+f(100*(b/a-1))+'%.':''}`);const g=D.geometry(c.properties);set('comparisonDetails',`Filter B: ${filter.manufacturer} ${filter.name}. Same ${fluid} properties and Qb = ${f(p.feedFlow_mLmin)} mL/min; net UF = ${f(last.netUF)} mL/min. Area ${f(g.area,3)} m²; ${f(g.nf,0)} fibres (${c.properties.fiberCount>0?'specified count':'derived from effective area'}; active length ${filter.id==='reference'?'reference geometry':filter.properties.length_mm?'documented':'assumed'}). `+presetDescription(filter));lastComparison=c;return c;}catch(e){set('comparisonResult','Second filter could not be calculated: '+e.message);set('comparisonDetails','Primary result unchanged.');return null;}}

function updateReference(){if(soluteId()!=='urea'){
 const a=S.calibration(soluteId());set('referenceHeading',soluteName()+' · reference calibration');set('datasetName',soluteName()+' · Prismaflex HF1000 · manufacturer calibration (saline)');
 tableRows('dataRows',a.nodes.map(n=>[f(n.qd),f(n.k),f(n.fittedClearance),f(M.koaFromK(n.fittedClearance,100,n.qd),1)]));
 tableRows('cvRows',[]);set('cv','Four calibration observations. No leave-one-out validation is claimed.');set('lowCheck','At a nonnegative-resistance bound the nominal residual is retained: '+a.nodes.map(n=>'Qd '+n.qd+': '+f(n.relativeErrorPct,3)+'%').join('; ')+'. Manufacturer tolerance: ±'+(100*S.solutes[soluteId()].tolerance)+'%.');return;
 }set('referenceHeading','Hematica reference reconstruction');const d=M.presets[$('fluid').value];set('datasetName',d.name);tableRows('dataRows',d.rows.map(([q,k])=>{const r=M.predict(d,q);return[f(q),f(k),f(r.kWater),f(r.koa,1)];}));const cv=M.crossValidate(d);set('cv',`Held-out RMSE: ${f(cv.rmse,3)} mL/min. Internal reduction check; not independent experimental validation.`);tableRows('cvRows',cv.points.map(r=>[f(r.qd),f(r.observed),f(r.predicted),f(r.error,3)]));set('lowCheck',d.fluid==='water'?`Non-fitted numerical check at Qd = 5: reduced prediction ${f(M.predict(d,5).kWater,3)} mL/min versus approximately 4.66 mL/min. This compares numerical models.`:'The blood reference response begins at Qd = 41.67 mL/min and is numerical, not experimental blood validation.');}
function updateValidation(){
 syncSelectedFilterStyles();
 const key=$('validationFilter').value,filter=C.find(key);
 if(!filter||!comparisonPoints(filter).length)throw Error('Select an aqueous zero-UF comparison dataset.');
 const benchmarks=comparisonPoints(filter);
 const qds=[...new Set(benchmarks.map(b=>b.qd))].sort((a,b)=>a-b);
 const qbs=[...new Set(benchmarks.map(b=>b.qb))].sort((a,b)=>a-b);
 const versusQd=qbs.length===1&&qds.length>1;
 validationAxis=versusQd?'qd':'qb';
 const fixedFlows=versusQd?qbs:qds;
 if(validationKey!==key)$('validationQd').replaceChildren(...fixedFlows.map(q=>new Option(q+' mL/min',q)));
 validationKey=key;
 $('validationQdLabel').hidden=fixedFlows.length<2;
 set('validationFlowLabel',versusQd?'Manufacturer test inlet flow Qb':'Manufacturer test dialysate flow Qd');
 const fixed=Number($('validationQd').value);
 const selected=benchmarks.filter(b=>(versusQd?b.qb:b.qd)===fixed).sort((a,b)=>a[validationAxis]-b[validationAxis]);
 if(!selected.length)throw Error('No matching comparison points.');
 const active=$('transportModel').value,alternate=active==='fibre'?'bundle':'fibre';
 const names={fibre:'Equivalent fibre',bundle:'Homogenized'};
 function evaluate(model,qb,qd){
  try{return predictCalibration(model,speciesProperties(C.properties(D,key,qb)),'water',qd).kWater;}
  catch{return null;}
 }
 const rows=selected.map(b=>({...b,predicted:evaluate(active,b.qb,b.qd),alternate:evaluate(alternate,b.qb,b.qd)}));
 const min=rows[0][validationAxis],max=rows.at(-1)[validationAxis];
 const curve=model=>Array.from({length:min===max?1:41},(_,i)=>{
  const x=min+(max-min)*i/40;
  return [x,evaluate(model,versusQd?fixed:x,versusQd?x:fixed)];
 });
 chart('validationChart',curve(active),rows.map(r=>[r[validationAxis],r.k,r.lower,r.upper,r.uncertaintyKind]),{
  xLabel:versusQd?'Dialysate flow Qd · mL/min':'Feed flow Qb · mL/min',secondary:curve(alternate)
 });
 const cell=(predicted,observed)=>predicted===null?'Not calculable':f(predicted)+' ('+f(100*(predicted/observed-1))+'%)';
 tableRows('validationRows',rows.map(r=>[f(r.qb,0),f(r.qd,0),f(r.k)+' ['+f(r.lower)+'–'+f(r.upper)+']',cell(r.predicted,r.k),cell(r.alternate,r.k)]));
 set('validationActiveHeader',names[active]+' · mL/min (error %)');
 set('validationAlternateHeader',names[alternate]+' · mL/min (error %)');
 set('validationCurveLegend','Blue · '+names[active]+' / Red · '+names[alternate]);
 set('validationChartHeading',versusQd?'Clearance versus dialysate flow':'Clearance versus feed flow');
 set('validationPointLabel',' Manufacturer · comparison bands');
 set('validationBadge',soluteId()==='urea'?'AQUEOUS · ZERO NET UF':key==='baxter-prismaflex-hf1000'?'CALIBRATION DATA · '+soluteName().toUpperCase():'EXTERNAL-DEVICE CHECK · '+soluteName().toUpperCase());
 set('validationConditions',(soluteId()==='urea'?'':soluteName()+' · '+(key==='baxter-prismaflex-hf1000'?'Calibration reconstruction, not independent validation. ':'Device not used to fit the resistance. '))+filter.manufacturer+' '+filter.name+(soluteId()==='urea'?' · manufacturer test and both predictions':' · manufacturer test and available prediction')+' at matched flows, water model and zero net UF.');

 const source=soluteId()!=='urea'?(selected[0]?.source||S.source):filter.protocol.verifiedClearanceSource||{medium:filter.protocol.clearanceTestFluid||'not reported',label:filter.source.file,page:filter.source.page,url:filter.source.url};const sourceText=document.createTextNode('Clearance-test medium: '+source.medium+'; QF = 0. '+source.label+(source.page?' · p. '+source.page:''));$('validationProtocolSource').replaceChildren(sourceText);if(source.url){const link=document.createElement('a');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=' Source ↗';$('validationProtocolSource').append(link);}
 set('uncertaintyNote','Teal whiskers: manufacturer-reported tolerances. Red whiskers: assumed ±10% comparison bands. Neither is a statistical confidence interval.');const p=C.properties(D,key,rows[0].qb),gp=C.geometryProfile(D,key,p);set('validationAssumptions',gp.rows.map(r=>r.label+': '+(r.value===null?'not supplied':f(r.value,r.key==='fiberCount'?0:3)+' '+r.unit)+' ['+r.state+']').join('; ')+'. '+gp.warning+' '+presetDescription(filter)+' Protocol: '+(filter.protocol.evidence||[]).map(e=>e.file+' · p. '+e.page).join('; '));const summary=(name,field)=>{
 const valid=rows.filter(r=>Number.isFinite(r[field]));
 const within=valid.filter(r=>Math.abs(100*(r[field]/r.k-1))<=10).length;
 const rmse=valid.length?Math.sqrt(valid.reduce((sum,r)=>sum+(r[field]-r.k)**2,0)/valid.length):null;
 return name+': '+within+'/'+rows.length+' points within ±10%, '+(rows.length-valid.length)+' not calculable'+(rmse===null?'':', RMSE '+f(rmse)+' mL/min')+'.';
 };
 set('validationSummary',summary(names[active],'predicted')+' '+(soluteId()==='urea'?summary(names[alternate],'alternate'):'Homogenized calibration unavailable for this solute.'));
 $('externalValidationNotes').hidden=true;}

function updateModelDataComparison(){
 const key=$('modelDataFilter').value,filter=C.find(key);if(!filter)return;
 const ids=['urea','creatinine','vitamin-b12'];
 const datasets=Object.fromEntries(ids.map(id=>[id,id==='urea'?C.comparable(filter):S.benchmarks(key,id)]));
 const all=Object.values(datasets).flat(),qbs=[...new Set(all.map(b=>b.qb))],qds=[...new Set(all.map(b=>b.qd))];
 const versusQd=qbs.length===1&&qds.length>1||!all.length;
 const fixedValues=(versusQd?qbs:qds).sort((a,b)=>a-b);
 if(!fixedValues.length)fixedValues.push(100);
 const previous=$('modelDataFlow').value;
 $('modelDataFlow').replaceChildren(...fixedValues.map(q=>new Option(q+' mL/min',q)));
 if(fixedValues.some(q=>String(q)===previous))$('modelDataFlow').value=previous;
 $('modelDataFlowLabel').hidden=fixedValues.length<2;
 set('modelDataFlowTitle',versusQd?'Fixed inlet flow Qb':'Fixed dialysate flow Qd');
 const fixed=Number($('modelDataFlow').value),selected=Object.fromEntries(ids.map(id=>[id,datasets[id].filter(b=>(versusQd?b.qb:b.qd)===fixed)]));
 const observations=Object.values(selected).flat(),xmax=observations.length?Math.max(...observations.map(b=>versusQd?b.qd:b.qb)):1000;
 set('modelDataConditions',filter.manufacturer+' · '+filter.name+' · water · equivalent-fibre model · net UF = 0 · '+(versusQd?'Qb':'Qd')+' = '+f(fixed)+' mL/min. Source-specific whiskers are reported tolerances or stated comparison bands, not confidence intervals.');
 for(const id of ids){
  const rows=selected[id];let lastError='';
  const evaluate=x=>{try{
   const p=C.properties(D,key,versusQd?fixed:Math.max(x,1)),params=id==='urea'?p:S.properties(p,id);D.validate(params);
   if(x===0)return 0;
   return predictForSolute(id,'fibre',params,'water',versusQd?x:fixed).kWater;
  }catch(e){lastError=e.message;return null;}};
  const curve=Array.from({length:41},(_,i)=>{const x=xmax*i/40;return[x,evaluate(x)];});
  chart('modelDataChart-'+id,curve,rows.map(b=>[versusQd?b.qd:b.qb,b.k,b.lower,b.upper,b.uncertaintyKind]),{xLabel:versusQd?'Dialysate flow Qd · mL/min':'Inlet flow Qb · mL/min',legendEntries:[{label:nameForSolute(id)+' · prediction',color:soluteColours[id]}]});
  const role=id!=='urea'&&key==='baxter-prismaflex-hf1000'?'Calibration reconstruction, not independent validation. ':id!=='urea'&&rows.length?'External-device comparison; these points were not fitted. ':'Exploratory property transfer. ';
  const bands=rows.length?[...new Set(rows.map(b=>b.uncertaintyKind==='manufacturer-tolerance'?'manufacturer tolerance':'assumed comparison band'))].join(' / '):'';
  set('modelDataStatus-'+id,role+(rows.length?rows.length+' zero-UF observations · '+bands+'. ':S.dataNote(key,id)||'No imported zero-UF '+nameForSolute(id)+' data for this model; this does not establish that published data are absent. ')+(rows.length?' Source: '+[...new Set(rows.map(b=>b.source?.label).filter(Boolean))].join('; ')+'. ':'')+(lastError?'Some predictions unavailable: '+lastError:'')+(id==='urea'?' Urea retains global reference normalisation.':' This species uses its direct scalar fit.'));
 }
}
function presetDescription(filter){if(filter.id==='reference')return 'Historical reference reconstruction: Lp32 is an implemented assumption, not an independently verified pristine-water measurement. HF1000 fibre and membrane reference properties; a 40 mm internal module diameter is assumed for design calculations. Original calibration geometry is retained internally. Calibration data were provided by Hematica in in-vitro CVVHD experiments.';const labels={area_m2:'area',length_mm:'fibre length',diameter_um:'inner diameter',thickness_um:'wall thickness',Lp:'hydraulic permeability',sharedModuleConductance:'shared 35 mL/(h·mmHg) module conductance',porosity:'porosity',tortuosity:'tortuosity',packing:'packing',shellDiameter_mm:'module internal diameter (estimated from 50% packing)',membraneDiffusivity:'pore-fluid diffusivity',hindrance:'hindrance'};return `${filter.material}. Source: ${filter.source.file}${filter.source.page?' · p. '+filter.source.page:''}. Reference assumptions retained for: ${C.assumptions(filter).map(k=>labels[k]||k).join(', ')||'none'}. ${filter.properties.fiberCount?'Fibre count supplied.':'Fibre count derived from area, diameter and fibre length.'} ${filter.notes.join(' ')}`;}
function populatePresets(){const select=$('filterPreset'),before=select.value;select.replaceChildren();
 for(const [value,label]of [['custom','Custom filter / modified preset']]){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}
 const groups={};for(const filter of C.filters.filter(C.applicable)){const label=filter.category==='acute-crrt'?'Acute AKI / CRRT':filter.category==='chronic-hd'?'Chronic / intermittent HD':'Specialised hollow-fibre dialyzers';if(!groups[label]){groups[label]=document.createElement('optgroup');groups[label].label=label;select.append(groups[label]);}const o=document.createElement('option');o.value=filter.id;o.textContent=filter.manufacturer+' · '+filter.name;o.disabled=!C.applicable(filter);if(o.disabled)o.textContent+=' · outside the urea dialyzer model';groups[label].append(o);}
 if([...select.options].some(o=>o.value===before))select.value=before;else select.value='baxter-prismaflex-hf1000';decorateFilterMenus();
}
function updatePresetMaterial(id){
 const filter=C.find(id==='custom'?geometryOrigin:id),element=$('presetMaterial');
 element.textContent=filter?.material==='Not stated'?'Membrane material: source confirmation required':filter?.material||'Custom membrane';
 if(filter?.materialSource){
  const link=document.createElement('a');
  link.href=filter.materialSource.url;link.target='_blank';link.rel='noopener noreferrer';
  link.textContent=' · Material source ↗';element.append(link);
 }
}
function applyPreset(){activeHydraulicProfileId=null;const id=$('filterPreset').value;if(id!=='custom')geometryOrigin=id;$('detailedInputs').hidden=mode!=='research';updatePresetMaterial(id);if(id==='custom'){set('presetNotes','Custom properties inherit the previous preset. Edit effective area and Lp below; verify assumed properties.');updateControls();updateStatic();return;}const qb=Number($('design_feedFlow_mLmin').value),filter=id==='reference'?null:C.find(id),p=filter?C.properties(D,id,qb):{...D.designDefaults,feedFlow_mLmin:qb};$('useFiberCount').checked=p.fiberCount>0;document.querySelectorAll('[data-property]').forEach(e=>e.value=e.type==='number'&&(!Number.isFinite(p[e.dataset.property])||(e.dataset.property==='length_mm'&&p.length_mm===0))?'':p[e.dataset.property]);$('autoDiameter').checked=!filter?.properties.shellDiameter_mm;speciesInputs();set('presetNotes',filter?presetDescription(filter):'Historical Hematica reference reconstruction. The original hydraulic parameter is retained for normalisation, not independently verified as pristine-water permeability.');updateStatic();}
function updateHydraulicAudit(){const brands=[...new Set(C.filters.filter(C.applicable).map(f=>f.manufacturer))];tableRows('hydraulicAuditRows',brands.map(brand=>{const fs=C.filters.filter(f=>C.applicable(f)&&f.manufacturer===brand),ss=fs.map(f=>filterStatuses[f.id]);return [brand,fs.length,fs.filter(f=>C.sourceFor(f.id)).length,ss.reduce((n,s)=>n+s.total,0),ss.reduce((n,s)=>n+s.calculated,0),ss.reduce((n,s)=>n+s.within,0),ss.reduce((n,s)=>n+s.outside,0),ss.reduce((n,s)=>n+s.missing,0)];}));}
function initCatalog(){updateHydraulicAudit();const wp=$('waterProfile');wp.replaceChildren(...[null,...C.waterProfiles].map(s=>{const o=document.createElement('option');o.value=s?s.id:'';o.textContent=s?s.label:'Select a measured water profile';return o;}));populatePresets();tableRows('reportedCountRows',C.reportedCounts.map(r=>[r.name,f(r.count,0),r.source+'. '+r.scope]));const select=$('validationFilter');select.replaceChildren(...C.filters.filter(f=>C.comparable(f).length).map(filter=>{const o=document.createElement('option');o.value=filter.id;o.textContent=filter.manufacturer+' · '+filter.name+' · Water · net UF 0';return o;}));select.value='baxter-prismaflex-st100';$('comparisonFilter').replaceChildren(...C.filters.filter(C.applicable).map(filter=>{const o=document.createElement('option');o.value=filter.id;o.textContent=filter.manufacturer+' · '+filter.name;return o;}));$('comparisonFilter').value='baxter-prismaflex-st150';tableRows('excludedValidationRows',C.filters.filter(f=>f.benchmarks.length&&!C.comparable(f).length).map(f=>[f.manufacturer+' · '+f.name,C.exclusionReasons(f).join('; ')]));decorateFilterMenus();}


function saveBlob(name,blob){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function predictionFigure(panel='validation'){
 const main=panel==='prediction';if(main)updateStatic();else updateValidation();const plot=$(main?'staticChart':'validationChart').querySelector('svg');if(!plot)throw Error('Calculate a comparison before exporting.');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),el=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;};
 svg.setAttribute('xmlns',ns);svg.setAttribute('width','1400');svg.setAttribute('height','940');svg.setAttribute('viewBox','0 0 700 470');svg.setAttribute('role','img');svg.setAttribute('aria-label','Dialyzer Lab prediction and manufacturer comparison');
 svg.append(el('rect',{width:700,height:470,fill:'#ffffff'}));
 const text=(x,y,value,size=12,color='#123b5a')=>svg.append(el('text',{x,y,fill:color,'font-family':'Arial, Helvetica, sans-serif','font-size':size},value));
 const key=$(main?'filterPreset':'validationFilter').value,filter=C.find(key),title=filter?filter.manufacturer+' · '+filter.name:main?'Custom / reference membrane':$('validationFilter').selectedOptions[0].textContent;
 text(24,29,'DIALYZER LAB · '+title,18);text(24,51,main?soluteName()+' · '+$('fluid').value+' · Qb = '+$('design_feedFlow_mLmin').value+' · selected Qd = '+$('qd').value+' mL/min':filter?soluteName()+' · water calculation · zero net UF · '+(validationAxis==='qd'?'Qb':'Qd')+' = '+$('validationQd').value+' mL/min':'Reference reconstruction · urea · zero net UF');
 text(24,70,main?$('chartMetric').selectedOptions[0].textContent+' versus Qd · zero net UF · dashed line: selected Qd':'Solid curve: model prediction. Points: '+(filter?'manufacturer nominal values.':'reference response.'));
 const group=el('g',{transform:'translate(0 88)','font-family':'Arial, Helvetica, sans-serif','font-size':12,fill:'#123b5a'});for(const child of plot.childNodes)group.append(child.cloneNode(true));svg.append(group);
 if(main){text(24,409,soluteId()==='urea'?'Calibration data provided by Hematica · in-vitro CVVHD experiments.':soluteName()+' · HF1000 manufacturer calibration; other-filter transfer is unvalidated.');text(24,428,lastComparison?'Solid: Filter A. Dashed: '+C.find(lastComparison.filterId).name+' (Filter B).':'Prediction for the entered physical properties and flows.');text(24,447,'Unknown membrane properties retain reference assumptions.');}
 else if(filter){text(24,409,'Teal whiskers: manufacturer-reported tolerance.');text(24,428,'Red whiskers: assumed ±10% comparison band.',12,'#b43535');text(24,447,'Bands are not statistical confidence intervals. Unknown physical inputs retain reference assumptions.');}
 else{text(24,416,'Numerical reference reconstruction; this is not independent experimental validation.');}
 window.DialyzerNotation?.format(svg);return {svg,name:'dialyzer-lab-'+soluteId()+'-'+panel+'-'+key+'-'+(!main&&validationAxis==='qd'?'qb':'qd')+'-'+(main?$('qd').value:filter?$('validationQd').value:'reference')};
}
function exportSvgLink(event,panel){try{const figure=predictionFigure(panel),blob=new Blob([new XMLSerializer().serializeToString(figure.svg)],{type:'image/svg+xml;charset=utf-8'}),url=URL.createObjectURL(blob);event.currentTarget.href=url;event.currentTarget.download=figure.name+'.svg';setTimeout(()=>URL.revokeObjectURL(url),60000);}catch(e){event.preventDefault();$('status').textContent=e.message;$('status').hidden=false;}}

async function exportFigure(format,panel='validation'){const button=$('download'+(panel==='prediction'?'Prediction':'Validation')+(format==='png'?'Png':'Svg'));button.disabled=true;try{
 const figure=predictionFigure(panel),serialized=new XMLSerializer().serializeToString(figure.svg),blob=new Blob([serialized],{type:'image/svg+xml;charset=utf-8'});
 if(format==='svg'){saveBlob(figure.name+'.svg',blob);return;}
 const url=URL.createObjectURL(blob);try{const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Could not render the comparison image. Try SVG export.'));img.src=url;});const canvas=document.createElement('canvas');canvas.width=2100;canvas.height=1410;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!png)throw Error('PNG export failed. Try SVG export.');saveBlob(figure.name+'.png',png);}finally{URL.revokeObjectURL(url);}
 }catch(e){$('status').textContent=e.message;$('status').hidden=false;}finally{button.disabled=false;}
}

function download(name,content){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([content],{type:'application/json'}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),500);}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tab)));
document.querySelectorAll('[data-method]').forEach(b=>b.addEventListener('click',safe(()=>{document.querySelectorAll('.methodPage').forEach(e=>e.hidden=e.id!==b.dataset.method);document.querySelectorAll('[data-method]').forEach(e=>{e.classList.toggle('active',e===b);e.setAttribute('aria-pressed',String(e===b));});if(b.dataset.method==='methodValidation')updateValidation();if(b.dataset.method==='methodModelData')updateModelDataComparison();})));
for(const id of ['manufacturerKoa','manufacturerKoaQb','manufacturerKoaQd','manufacturerKoaQf','manufacturerKoaMedium'])$(id).addEventListener('input',safe(updateKoaComparison));
$('runMembraneStudy').addEventListener('click',runMembraneStudy);
$('membraneTrialH').addEventListener('input',()=>invalidateMembraneStudy());
$('exportMembraneStudy').addEventListener('click',()=>{if(lastMembraneStudy)download('membrane-property-check.json',JSON.stringify(lastMembraneStudy,null,2));});
$('standardMode').addEventListener('click',()=>setMode('standard'));$('researchMode').addEventListener('click',async()=>{if(await window.DialyzerAccess.requestResearch()){setMode('research');$('researchPanel').scrollIntoView?.({behavior:'smooth',block:'start'});}});
function refreshSherwoodStudy(){
 if(mode!=='research'||!$('sherwoodStudy').open)return;
 try{updateSherwoodStudy(readDesign(),$('fluid').value,$('qd').valueAsNumber);}
 catch(e){tableRows('sherwoodStudyRows',[]);set('sherwoodStudyStatus',e.message);}
}
$('sherwoodStudy').addEventListener('toggle',refreshSherwoodStudy);
$('axialFieldMaps').addEventListener('toggle',updateAxialFieldMaps);
$('fieldMapVariable').addEventListener('change',updateAxialFieldMaps);
$('downloadFieldMap').addEventListener('click',()=>{
 updateAxialFieldMaps();
 const svg=$('fieldMapChart').querySelector('svg');
 if(svg)saveBlob('dialyzer-lab-schematic-1d-'+$('fieldMapVariable').value+'.svg',new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}));
});
for(const side of ['Feed','Dialysate'])for(const field of ['Mode','Value','Profile'])
 $('study'+side+field).addEventListener('input',refreshSherwoodStudy);
document.querySelectorAll('[data-property]').forEach(e=>e.addEventListener('input',safe(()=>{if(e.dataset.property==='shellDiameter_mm')$('autoDiameter').checked=false;if(e.dataset.property!=='feedFlow_mLmin'){$('filterPreset').value='custom';set('presetNotes','Modified preset / custom membrane. Previously loaded assumptions remain active.');}updateStatic();})));
$('fluid').addEventListener('change',safe(updateStatic));$('qd').addEventListener('input',safe(updateStatic));$('qdRange').addEventListener('input',safe(()=>{$('qd').value=$('qdRange').value;updateStatic();}));$('cin').addEventListener('input',safe(updateStatic));
document.querySelectorAll('[data-flow]').forEach(b=>b.addEventListener('click',safe(()=>{$('qd').value=b.dataset.flow;updateStatic();})));
$('compareEnabled').addEventListener('change',safe(updateStatic));$('comparisonFilter').addEventListener('change',safe(updateStatic));$('useFiberCount').addEventListener('change',safe(()=>{
 const count=C.find(geometryOrigin)?.properties.fiberCount;
 if($('useFiberCount').checked&&count>0)$('design_fiberCount').value=count;
 $('filterPreset').value='custom';updateStatic();
}));
$('downloadPredictionPng').addEventListener('click',()=>exportFigure('png','prediction'));$('downloadPredictionSvg').addEventListener('click',e=>exportSvgLink(e,'prediction'));
$('downloadValidationPng').addEventListener('click',()=>exportFigure('png'));$('downloadValidationSvg').addEventListener('click',e=>exportSvgLink(e,'validation'));
for(const id of ['plotSoluteCount','plotSolute2','plotSolute3'])$(id).addEventListener('change',safe(updateStatic));
$('chartMetric').addEventListener('change',safe(updateStatic));$('filterPreset').addEventListener('change',safe(applyPreset));$('validationQd').addEventListener('change',safe(updateValidation));
$('validationFilter').addEventListener('change',safe(()=>{validationKey=null;updateValidation();}));
$('resetResearch').addEventListener('click',safe(()=>{const defaults=speciesProperties(C.find(geometryOrigin)?C.properties(D,geometryOrigin):D.designDefaults);delete soluteEdits[soluteId()];$('autoDiameter').checked=!C.find(geometryOrigin)?.properties.shellDiameter_mm;$('useFiberCount').checked=defaults.fiberCount>0;$('headerLossBlood').value='';$('headerLossDialysate').value='';document.querySelectorAll('[data-property]').forEach(e=>{if(!primaryKeys.includes(e.dataset.property))e.value=e.type==='number'&&!Number.isFinite(defaults[e.dataset.property])?'':defaults[e.dataset.property];});updateStatic();}));
$('resetDesign').addEventListener('click',safe(()=>{$('filterPreset').value=C.find(geometryOrigin)?geometryOrigin:'baxter-prismaflex-hf1000';applyPreset();}));
$('export').addEventListener('click',safe(()=>{updateStatic();download('dialyzer-result.json',JSON.stringify({version:'0.16.0',created:new Date().toISOString(),scope:soluteName()+' · pristine membrane · steady state',species:soluteId(),speciesCalibration:soluteId()==='urea'?null:S.calibration(soluteId()),calibration:$('transportModel').value,netUF_mLmin:last.netUF,developmentData:soluteId()==='urea'?'Hematica · in-vitro CVVHD experiments':S.source.label,filterPreset:$('filterPreset').value,properties:readDesign(),hydraulicReference:C.pressureCalibration(D),headerLosses:headerPressureTotals(),geometryProvenance:C.geometryProfile(D,geometryOrigin,readDesign()),hydraulicProvenance:C.hydraulicProfile(D,geometryOrigin,readDesign(),activeHydraulicProfileId),result:last,transportMetrics:T.fromResult(last),manufacturerKoaComparison:updateKoaComparison(),soluteComparison:lastSoluteComparison,localResistanceBreakdown:T.resistanceBreakdown(last,$('fluid').value),filterComparison:lastComparison?{filterId:lastComparison.filterId,properties:lastComparison.properties,result:lastComparison.result}:null},null,2));}));
$('applyWaterProfile').addEventListener('click',safe(()=>{const p={...D.designDefaults};document.querySelectorAll('[data-property]').forEach(e=>p[e.dataset.property]=e.tagName==='SELECT'?e.value:e.value===''?NaN:Number(e.value));const next=C.applyWaterProfile(D,p,$('waterProfile').value,$('waterProfileBasis').value);for(const key of ['Lp','hydraulicMode','hydraulicBasis','darcy_m2'])$('design_'+key).value=next[key];activeHydraulicProfileId=$('waterProfile').value;$('filterPreset').value='custom';set('presetNotes','Research water-measurement profile applied. Review model/geometry/temperature compatibility in Hydraulic input details.');updateStatic();}));
$('autoDiameter').addEventListener('change',safe(updateStatic));
$('solute').addEventListener('change',safe(()=>{
 soluteEdits[activeSolute]=Object.fromEntries(diffusionKeys.map(key=>[key,Number($('design_'+key).value)]));activeSolute=soluteId();speciesInputs();
 if(activeSolute!=='urea'){$('fluid').value='water';$('transportModel').value='fibre';$('bundleUfControls').hidden=true;}
 $('manufacturerKoa').value='';syncSpeciesScope();populateSpeciesValidation();refreshCalibrationAudit();updateStatic();if(!$('methodValidation').hidden)updateValidation();
}));
document.querySelectorAll('[data-property]').forEach(e=>e.value=D.designDefaults[e.dataset.property]);syncSpeciesScope();initCatalog();setMode('standard');safe(applyPreset)();


$('transportModel').addEventListener('change',safe(()=>{
 $('bundleUfControls').hidden=!usesBundleCalibration();
 refreshCalibrationAudit();
 if($('validationFilter').value)updateValidation();
 updateStatic();

}));
$('bundleUf').addEventListener('input',safe(updateStatic));
$('estimate50packing').addEventListener('click',safe(()=>{
 $('autoDiameter').checked=true;
 $('filterPreset').value='custom';
 updateStatic();
}));


for(const id of ['headerLossBlood','headerLossDialysate'])$(id).addEventListener('input',updateHeaderPressure);

$('closeResearch').addEventListener('click',()=>{setMode('standard');$('steady').scrollIntoView?.({behavior:'smooth',block:'start'});});

// Keep the full brand names at the top and use smaller marks while scrolling.
const brandHeader=document.querySelector('header');
function updateHeaderBrand(){
 const compact=brandHeader.classList.contains('compactBrand');
 brandHeader.classList.toggle('compactBrand',window.scrollY>(compact?24:96));
}
window.addEventListener('scroll',updateHeaderBrand,{passive:true});
window.addEventListener('pageshow',updateHeaderBrand);
updateHeaderBrand();

for(const [id,label]of [['filterPreset','Search filter · e.g. Prismaflex'],['comparisonFilter','Search comparison filter'],['validationFilter','Search data for a filter'],['solute','Search solute · e.g. vitamin'],['plotSolute2','Search second solute'],['plotSolute3','Search third solute']])window.DialyzerSearch.attach($(id),label);
window.DialyzerNotation.observe($('appRoot'));

$('modelDataFilter').replaceChildren(...C.filters.filter(C.applicable).map(filter=>new Option(filter.manufacturer+' · '+filter.name,filter.id)));
$('modelDataFilter').value='baxter-prismaflex-hf1000';
window.DialyzerSearch.attach($('modelDataFilter'),'Search model · e.g. Prismaflex');
$('modelDataFilter').addEventListener('change',safe(updateModelDataComparison));
$('modelDataFlow').addEventListener('change',safe(updateModelDataComparison));
for(const button of document.querySelectorAll('.downloadModelData'))button.addEventListener('click',()=>{
 const svg=$('modelDataChart-'+button.dataset.solute).querySelector('svg');if(!svg)return;
 const copy=svg.cloneNode(true),ns='http://www.w3.org/2000/svg',description=document.createElementNS(ns,'desc');
 description.textContent=$('modelDataConditions').textContent+' '+$('modelDataStatus-'+button.dataset.solute).textContent;copy.prepend(description);copy.setAttribute('xmlns',ns);
 saveBlob('dialyzer-lab-'+$('modelDataFilter').value+'-'+button.dataset.solute+'-model-data.svg',new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml;charset=utf-8'}));
});
